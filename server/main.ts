import { dataDirectory } from './location.ts'
import { createServer } from 'node:http'
import { createHash, randomBytes } from 'node:crypto'
import { readFileSync, readdirSync } from 'node:fs'
import { join, relative, extname, resolve } from 'node:path'
import { open } from 'node:fs/promises'
import { z } from 'zod'
import { pdfInventory, readExposure } from '../src/exposure.ts'
import { measureHosting } from '../src/hosting-evidence.ts'
import { openCollector } from './service.ts'
import { openProofDesk } from './proofs.ts'
import { checkName, scanProofs, sides } from '../src/proofs.ts'
const dist = resolve('dist'),
  assets = new Map<string, string>()
function index(dir: string) {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name)
    if (e.isDirectory()) index(p)
    else if (e.isFile())
      assets.set('/' + relative(dist, p).replaceAll('\\', '/'), p)
  }
}
index(dist)
const port = Number(process.env.TIGERRELAY_PORT ?? 4317)
const origin = 'http://127.0.0.1:' + port
const token = randomBytes(32).toString('hex')
const collector = openCollector(dataDirectory())
const lockPath = resolve(process.env.TIGERRELAY_LOCKFILE || 'package-lock.json')
const inventoryScope = createHash('sha256')
  .update(lockPath)
  .digest('hex')
  .slice(0, 16)
async function localInventory() {
  const file = await open(lockPath, 'r')
  try {
    const info = await file.stat()
    if (!info.isFile() || info.size > 8_000_000)
      throw Error('Inventory unavailable.')
    return pdfInventory(JSON.parse(await file.readFile('utf8')))
  } finally {
    await file.close()
  }
}
let sourceRead: Promise<unknown> | undefined
async function readLocalExposure() {
  return { ...(await readExposure(localInventory)), scope: inventoryScope }
}
function observeSources() {
  if (sourceRead) return
  sourceRead = Promise.allSettled([
    readLocalExposure().then((r) => collector.saveExposure(r, null, 0)),
    measureHosting().then((r) => collector.observeHosting(r)),
  ]).finally(() => {
    sourceRead = undefined
  })
}
observeSources()
const securityTimer = setInterval(observeSources, 15 * 60 * 1000)
const desk = await openProofDesk(dataDirectory())
await desk.collect()
const proofTimer = setInterval(() => {
  void desk.collect().catch(() => {})
}, 4000)
collector.collect()
const timer = setInterval(collector.collect, 1500)
const mime: Record<string, string> = {
  '.html': 'text/html',
  '.js': 'application/javascript',
  '.mjs': 'application/javascript',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.json': 'application/json',
  '.txt': 'text/plain',
  '.png': 'image/png',
}
const app = createServer(async (req, res) => {
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.setHeader('Referrer-Policy', 'no-referrer')
  res.setHeader('X-Frame-Options', 'DENY')
  res.setHeader('Cache-Control', 'no-store')
  function json(status: number, data: unknown) {
    res.writeHead(status, { 'Content-Type': 'application/json' })
    res.end(JSON.stringify(data))
  }
  if (
    req.headers.host !== '127.0.0.1:' + port ||
    (req.headers.origin && req.headers.origin !== origin)
  )
    return json(403, { error: 'Use the installed loopback origin.' })
  const path = new URL(req.url ?? '/', origin).pathname
  try {
    if (path.startsWith('/api/')) {
      if (
        req.headers['x-tigerrelay-session'] !== token ||
        req.headers['sec-fetch-site'] === 'cross-site'
      )
        return json(403, { error: 'Reopen the installed workspace.' })
      if (req.method === 'GET' && path === '/api/workspace')
        return json(200, collector.state())
      if (req.method === 'GET' && path === '/api/health')
        return json(200, collector.health())
      if (req.method === 'GET' && path === '/api/proofs')
        return json(200, desk.status())
      if (
        req.method !== 'POST' ||
        req.headers.origin !== origin ||
        req.headers['content-type'] !== 'application/json'
      )
        return json(403, { error: 'A same-origin JSON request is required.' })
      let size = 0
      const pieces: Buffer[] = []
      for await (const chunk of req) {
        size += chunk.length
        if (size > 131072)
          return json(413, { error: 'Request exceeds 128 KB.' })
        pieces.push(chunk)
      }
      const data = JSON.parse(Buffer.concat(pieces).toString())
      if (path === '/api/exposure/read') {
        const input = z
          .strictObject({
            reviewId: z.uuid().nullable(),
            revision: z.number().int().nonnegative(),
          })
          .parse(data)
        return json(
          200,
          collector.saveExposure(
            await readLocalExposure(),
            input.reviewId,
            input.revision,
          ),
        )
      }
      if (path === '/api/proofs/check' && data && !Object.keys(data).length) {
        await desk.collect()
        return json(200, desk.status())
      }
      if (path === '/api/proofs/package' && data && !Object.keys(data).length) {
        const { archive } = await scanProofs(desk.reader, true)
        if (!archive)
          return json(409, {
            error: 'Handoff held. Recheck the approved and outgoing files.',
          })
        res.writeHead(200, { 'Content-Type': 'application/zip' })
        return res.end(archive)
      }
      if (path === '/api/proofs/pair' && typeof data?.name === 'string') {
        const name = checkName(data.name)
        const files = await Promise.all(
          sides.map(async (side) =>
            Buffer.from(await desk.reader.read(side, name)).toString('base64'),
          ),
        )
        return json(200, { files })
      }
      if (path === '/api/proofs/outgoing' && typeof data?.name === 'string') {
        const bytes = await desk.reader.read('outgoing', checkName(data.name))
        res.writeHead(200, { 'Content-Type': 'application/octet-stream' })
        return res.end(bytes)
      }
      if (
        path === '/api/sample-event' &&
        data &&
        Object.keys(data).length === 0
      )
        return json(201, { id: collector.emit() })
      if (path === '/api/workspace') {
        if (data?.operation?.action?.type === 'exposure-read')
          return json(400, { error: 'Use the installed source reader.' })
        return json(200, collector.run(data))
      }
      return json(404, { error: 'Unknown operation.' })
    }
    if (req.method !== 'GET' && req.method !== 'HEAD')
      return json(405, { error: 'Unsupported method.' })
    const target = assets.get(path === '/' ? '/index.html' : path)
    if (!target || path === '/sw.js')
      return json(404, { error: 'Asset unavailable.' })
    const content = readFileSync(target)
    res.setHeader(
      'Content-Type',
      mime[extname(target)] ?? 'application/octet-stream',
    )
    if (extname(target) === '.html')
      res.end(
        content
          .toString()
          .replace(
            '<head>',
            '<head><meta name="tigerrelay-session" content="' + token + '">',
          ),
      )
    else res.end(content)
  } catch (e) {
    const msg = e instanceof Error ? e.message : ''
    json(400, {
      error:
        msg.length < 200 && !msg.includes('SQL')
          ? msg
          : 'Invalid request or unavailable local record.',
    })
  }
})
app.listen(port, '127.0.0.1', () =>
  console.log('TigerRelay installed workspace ' + origin),
)
function stop() {
  clearInterval(securityTimer)
  clearInterval(timer)
  clearInterval(proofTimer)
  app.close(async () => {
    await sourceRead
    collector.close()
    void desk.close().then(() => process.exit(0))
  })
}
process.on('SIGINT', stop)
process.on('SIGTERM', stop)
