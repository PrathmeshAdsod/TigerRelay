import { z } from 'zod'
import type { Case } from './domain.ts'

export const hostingId = 'DEP-001'
export const hostingUrl = 'https://tigerrelay.web.app/cloud-region.json'
export const changeRecord = {
  id: 'DEP-001-E01',
  kind: 'configuration',
  scope: '/cloud-region.json',
  description:
    'The regional AI availability response must be private and must not be stored by caches.',
  expectedHeader: 'Cache-Control: private, no-store',
  commit: '3d8416bdbfd4971aa34b2b58733a82fe90827563',
  observedAt: '2026-11-27T05:06:46.000Z',
}
export const hostingRead = z.strictObject({
  at: z.iso.datetime(),
  status: z.number().int().min(100).max(599).nullable(),
  cacheControl: z.string().max(512),
  jsonResponse: z.boolean(),
})
export type HostingRead = z.infer<typeof hostingRead>

export function hostingOutcome(read: HostingRead) {
  if (read.status !== 200 || !read.jsonResponse) return 'Unavailable'
  const directives = read.cacheControl
    .toLowerCase()
    .split(',')
    .map((s) => s.trim())
  return directives.includes('private') &&
    directives.includes('no-store') &&
    !directives.includes('public')
    ? 'Verified'
    : 'Mismatch'
}
export function readDescription(read: HostingRead) {
  if (read.status === null)
    return 'No network response. The live policy could not be checked.'
  return (
    'HTTP ' +
    read.status +
    (read.jsonResponse ? ' · JSON' : ' · unexpected content type') +
    ' · Cache-Control: ' +
    (read.cacheControl || '(absent)')
  )
}
export async function measureHosting(): Promise<HostingRead> {
  // This fixed first-party URL is outside the offline shell. No credentials or case data accompany the request.
  try {
    const response = await fetch(hostingUrl, {
      method: 'HEAD',
      credentials: 'omit',
      cache: 'no-store',
      referrerPolicy: 'no-referrer',
      redirect: 'error',
      signal: AbortSignal.timeout(8000),
    })
    const cacheControl = response.headers.get('cache-control') ?? ''
    return {
      at: new Date().toISOString(),
      status: response.status,
      cacheControl:
        cacheControl.length <= 512
          ? cacheControl
          : '(header exceeds capture limit)',
      jsonResponse:
        response.headers
          .get('content-type')
          ?.split(';')[0]
          .trim()
          .toLowerCase() === 'application/json',
    }
  } catch {
    return {
      at: new Date().toISOString(),
      status: null,
      cacheControl: '',
      jsonResponse: false,
    }
  }
}
export function hostingCase(at = new Date().toISOString()): Case {
  return {
    id: hostingId,
    title: 'Regional AI cache policy',
    origin: 'deployment',
    health: 'Recorded configuration',
    revision: 1,
    records: [
      {
        id: changeRecord.id,
        kind: 'configuration',
        text: changeRecord.expectedHeader + '. ' + changeRecord.description,
        source: 'firebase.json · Git ' + changeRecord.commit.slice(0, 7),
        time: changeRecord.observedAt,
        ingested: at,
        classification: 'Release eligible',
      },
      {
        id: 'DEP-001-E02',
        kind: 'recorded_hosting_read',
        text: 'HTTP 200 · JSON · Cache-Control: no-store, private',
        source: hostingUrl,
        time: '2026-11-27T05:35:50.104Z',
        ingested: at,
        classification: 'Local only',
      },
    ],
    activity: [
      {
        at,
        text: 'Versioned hosting configuration opened from the project source',
      },
    ],
    reviews: [],
    checks: [],
    analyses: [],
    exports: [],
    accepted: [],
    lastChanged: '2026-11-27T05:35:50.104Z',
  }
}
