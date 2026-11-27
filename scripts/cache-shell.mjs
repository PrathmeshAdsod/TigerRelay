import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
const files = readdirSync('dist', { recursive: true, withFileTypes: true })
  .filter((e) => e.isFile() && !['sw.js', 'cloud-region.json'].includes(e.name))
  .map((e) =>
    (e.parentPath + '/' + e.name)
      .replaceAll('\\', '/')
      .replace(/^.*?dist\//, '/'),
  )
  .sort()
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
  `const key=${JSON.stringify(key)},assets=${JSON.stringify(files)};
self.addEventListener('install',e=>e.waitUntil(caches.open(key).then(cache=>cache.addAll(assets)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('tigerrelay-shell-')&&k!==key).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==self.location.origin)return;if(e.request.mode==='navigate'&&u.pathname==='/'){e.respondWith(caches.open(key).then(c=>c.match('/index.html')).then(r=>r||fetch(e.request)));return}if(assets.includes(u.pathname))e.respondWith(caches.open(key).then(c=>c.match(u.pathname)).then(r=>r||fetch(e.request)));});`,
)
console.log(
  'Prepared offline shell with ' + files.length + ' application assets.',
)
