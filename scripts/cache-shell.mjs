import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
const files = readdirSync('dist', { recursive: true, withFileTypes: true })
  .filter((e) => e.isFile() && !['sw.js', 'cloud-region.json', 'release-components.json', 'reader-build.json'].includes(e.name))
  .map((e) =>
    (e.parentPath + '/' + e.name)
      .replaceAll('\\', '/')
      .replace(/^.*?dist\//, '/'),
  )
  .sort()
const readers = files.filter(
  (f) =>
    f.startsWith('/readers/') ||
    /\/(?:pdf[.-]|worker\.min-|tesseract-core-)/i.test(f),
)
const shell = files.filter((f) => !readers.includes(f))
const key =
  'tigerrelay-shell-' +
  createHash('sha256')
    .update(
      files
        .map((f) => readFileSync('dist' + f))
        .reduce((a, b) => Buffer.concat([a, b]), Buffer.alloc(0)),
    )
    .digest('hex')
    .slice(0, 14)
writeFileSync(
  'dist/sw.js',
  `const key=${JSON.stringify(key)},assets=${JSON.stringify(shell)},readers=${JSON.stringify(readers)};
self.addEventListener('install',e=>e.waitUntil(caches.open(key).then(cache=>cache.addAll(assets)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('tigerrelay-shell-')&&k!==key).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin || request.cache === 'no-store') return;
  if (request.mode === 'navigate' && url.pathname === '/') {
    event.respondWith((async () => {
      const cached = await (await caches.open(key)).match('/index.html');
      try {
        const current = await fetch(request, {cache: 'no-cache', signal: AbortSignal.timeout(4000)});
        return current.ok || !cached ? current : cached;
      } catch (error) {
        if (cached) return cached;
        throw error;
      }
    })());
    return;
  }
  const optional = readers.includes(url.pathname);
  if (!optional && !assets.includes(url.pathname)) return;
  event.respondWith((async () => {
    const cache = await caches.open(key);
    const hit = await cache.match(url.pathname);
    if (hit) return hit;
    const response = await fetch(request);
    if (optional && response.ok) {
      try { await cache.put(url.pathname, response.clone()); } catch {}
    }
    return response;
  })());
});`,
)
console.log(
  'Prepared offline shell with ' +
    shell.length +
    ' assets and ' +
    readers.length +
    ' on-demand reader assets.',
)
