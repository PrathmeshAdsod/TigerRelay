import { z } from 'zod'

const asset = z.string().regex(/^\/assets\/[a-zA-Z0-9_.-]+\.js$/)
export const readerManifest = z.strictObject({
  entry: asset,
  reader: asset,
  library: asset,
  librarySha256: z.string().regex(/^[0-9a-f]{64}$/),
  sha256: z.string().regex(/^[0-9a-f]{64}$/),
  integration: z.literal('direct PDF.js import'),
  version: z.string().regex(/^\d+\.\d+\.\d+$/),
})
export const readerObservation = z.discriminatedUnion('status', [
  z.strictObject({ status: z.literal('pending') }),
  z.strictObject({ status: z.literal('unavailable') }),
  z.strictObject({ status: z.literal('different') }),
  z.strictObject({ status: z.literal('matched'), manifest: readerManifest }),
])
export type ReaderObservation = z.infer<typeof readerObservation>

async function fetchFresh(path: string) {
  const res = await fetch(path, {
    cache: 'no-store',
    credentials: 'omit',
    redirect: 'error',
    signal: AbortSignal.timeout(8000),
  })
  if (!res.ok) throw Error('Release evidence unavailable.')
  return res
}
async function digestOf(path: string) {
  const bytes = await (await fetchFresh(path)).arrayBuffer()
  return Array.from(
    new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)),
    (n) => n.toString(16).padStart(2, '0'),
  ).join('')
}
export async function observeDeployedReader(): Promise<ReaderObservation> {
  try {
    const [manifest, html] = await Promise.all([
      fetchFresh('/reader-build.json').then(async (r) =>
        readerManifest.parse(await r.json()),
      ),
      fetchFresh('/index.html').then((r) => r.text()),
    ])
    const page = new DOMParser().parseFromString(html, 'text/html')
    if (
      !Array.from(page.querySelectorAll('script[type="module"][src]')).some(
        (el) => el.getAttribute('src') === manifest.entry,
      )
    )
      return { status: 'different' }
    const [readerHash, libraryHash] = await Promise.all([
      digestOf(manifest.reader),
      digestOf(manifest.library),
    ])
    return readerHash === manifest.sha256 &&
      libraryHash === manifest.librarySha256
      ? { status: 'matched', manifest }
      : { status: 'different' }
  } catch {
    return { status: 'unavailable' }
  }
}
