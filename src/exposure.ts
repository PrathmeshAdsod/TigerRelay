import { z } from 'zod'
import { observeDeployedReader, readerObservation } from './deployed-reader.ts'
import { savedPublicGuidance } from './reader-guidance.ts'
import type { Case, Finding, Inference, Workspace, Outcome } from './domain.ts'

export const exposureId = 'SEC-PDFJS'
export const advisoryId = 'GHSA-wgrm-67xf-hhpq'
export const advisoryUrl =
  'https://github.com/mozilla/pdf.js/security/advisories/' + advisoryId
const contextTask = 'select_private_pdf_workflow_notes_v1'
export function exposureContextInput(c: Case) {
  const latestReader = c.records.findLast((r) => r.kind === 'deployed_reader')
  const wrapperInventory = c.exposure?.inventory?.wrappers?.length
    ? c.records.findLast((r) => r.kind === 'dependency_inventory')
    : undefined
  const guidance = savedPublicGuidance(c)
  return {
    caseId: c.id,
    revision: c.revision,
    task: contextTask,
    ...(guidance && { publicQuestion: guidance.result.questions[0] }),
    records: c.records
      .filter(
        (r) =>
          ['operator_note', 'correction', 'review_note'].includes(r.kind) ||
          r === latestReader ||
          r === wrapperInventory,
      )
      .map(({ id, text, kind, source, time }) => ({
        id,
        text,
        kind,
        source,
        time,
      })),
  }
}
export function isExposureContext(a: Inference) {
  try {
    return (
      a.route === 'local' &&
      a.source === 'on_device' &&
      JSON.parse(a.input)?.task === contextTask
    )
  } catch {
    return false
  }
}
// The model selects records. The UI quotes their immutable text separately.
export function contextSelection(result: Finding): Finding {
  const selected = result.category === 'consistent'
  return {
    category: selected ? 'consistent' : 'insufficient',
    evidenceIds: result.evidenceIds,
    explanation: selected
      ? 'The device selected the following private context for human review.'
      : 'The device could not identify a note that establishes which workflow uses the PDF reader.',
    questions: [],
  }
}
const advisoryApi = 'https://api.github.com/advisories/' + advisoryId
const stableVersion = /^(0|[1-9]\d{0,7})\.(0|[1-9]\d{0,7})\.(0|[1-9]\d{0,7})$/
const inventorySchema = z.strictObject({
  component: z.literal('pdfjs-dist'),
  versions: z.array(z.string().regex(stableVersion)).max(128),
  wrappers: z.array(z.string().regex(stableVersion)).max(128).optional(),
  complete: z.boolean(),
})
export type Inventory = z.infer<typeof inventorySchema>
export function pdfInventory(value: unknown): Inventory {
  const lock = z
    .object({
      lockfileVersion: z.union([z.literal(2), z.literal(3)]),
      packages: z.record(z.string(), z.unknown()),
    })
    .parse(value)
  const versions = new Set<string>()
  const wrappers = new Set<string>()
  let complete = true
  for (const [path, entry] of Object.entries(lock.packages)) {
    const item = z
      .object({
        name: z.string().optional(),
        version: z.string().optional(),
        resolved: z.string().optional(),
      })
      .safeParse(entry)
    if (!item.success) {
      complete = false
      continue
    }
    const { name, version, resolved } = item.data
    if (/(^|\/)node_modules\/react-pdf$/.test(path) || name === 'react-pdf') {
      if (
        version &&
        stableVersion.test(version) &&
        resolved ===
          'https://registry.npmjs.org/react-pdf/-/react-pdf-' + version + '.tgz'
      )
        wrappers.add(version)
    }
    if (!/(^|\/)node_modules\/pdfjs-dist$/.test(path) && name !== 'pdfjs-dist')
      continue
    if (
      !version ||
      !stableVersion.test(version) ||
      resolved !==
        'https://registry.npmjs.org/pdfjs-dist/-/pdfjs-dist-' + version + '.tgz'
    ) {
      complete = false
      continue
    }
    versions.add(version)
  }
  return inventorySchema.parse({
    component: 'pdfjs-dist',
    versions: [...versions].sort(),
    ...(wrappers.size && { wrappers: [...wrappers].sort() }),
    complete,
  })
}
export const exposureRead = z.strictObject({
  startedAt: z.iso.datetime(),
  at: z.iso.datetime(),
  inventory: inventorySchema.nullable(),
  advisory: z
    .strictObject({
      range: z.string().max(120),
      updated: z.iso.datetime(),
      active: z.boolean(),
    })
    .nullable(),
  deployment: readerObservation.optional(),
  source: z.enum(['Release inventory', 'Local lockfile', 'Connected lockfile']),
  scope: z
    .string()
    .regex(/^[a-f0-9]{16}$/)
    .optional(),
})
export type ExposureRead = z.infer<typeof exposureRead>
async function publicJson(url: string) {
  const res = await fetch(url, {
    credentials: 'omit',
    cache: 'no-store',
    redirect: 'error',
    referrerPolicy: 'no-referrer',
    signal: AbortSignal.timeout(8000),
  })
  if (!res.ok) throw Error('Source unavailable')
  return res.json() as Promise<unknown>
}
export async function readExposure(
  localInventory?: () => Promise<Inventory>,
  source: ExposureRead['source'] = localInventory
    ? 'Local lockfile'
    : 'Release inventory',
  inspectBuild = false,
): Promise<ExposureRead> {
  const startedAt = new Date().toISOString()
  const [inventory, advisory, deployment] = await Promise.all([
    (localInventory
      ? localInventory()
      : publicJson('/release-components.json').then((x) =>
          inventorySchema.parse(x),
        )
    ).catch(() => null),
    publicJson(advisoryApi)
      .then((value) => {
        const entry = z
          .object({
            ghsa_id: z.literal(advisoryId),
            updated_at: z.iso.datetime(),
            withdrawn_at: z.iso.datetime().nullable(),
            vulnerabilities: z.array(
              z.object({
                package: z.object({ ecosystem: z.string(), name: z.string() }),
                vulnerable_version_range: z.string().max(120),
              }),
            ),
          })
          .parse(value)
        const ranges = entry.vulnerabilities.filter(
          (v) =>
            v.package.ecosystem === 'npm' && v.package.name === 'pdfjs-dist',
        )
        return {
          range:
            ranges.length === 1
              ? ranges[0].vulnerable_version_range
              : 'Unrecognized affected range',
          updated: entry.updated_at,
          active: !entry.withdrawn_at,
        }
      })
      .catch(() => null),
    source === 'Release inventory'
      ? inspectBuild
        ? observeDeployedReader()
        : { status: 'pending' as const }
      : undefined,
  ])
  return {
    startedAt,
    at: new Date().toISOString(),
    inventory,
    advisory,
    source,
    ...(deployment && { deployment }),
  }
}
export function exposureOutcome(r: ExposureRead): Outcome {
  if (!r.inventory || !r.advisory) return 'Unavailable'
  const limit = /^<= (.+)$/.exec(r.advisory.range)?.[1]
  if (!r.advisory.active || !limit || !stableVersion.test(limit))
    return 'Unknown'
  const upper = limit.split('.').map(Number)
  const affected = r.inventory.versions.some((version) => {
    const parts = version.split('.').map(Number)
    const index = parts.findIndex((part, i) => part !== upper[i])
    return index < 0 || parts[index] < upper[index]
  })
  if (affected) return 'Mismatch'
  return r.inventory.complete && r.inventory.versions.length
    ? 'Verified'
    : 'Unknown'
}
export const exposureLabel = {
  Verified: 'Outside the affected range',
  Mismatch: 'Affected version found',
  Unknown: 'Inconclusive',
  Unavailable: 'Source unavailable',
  'Not checked': 'Awaiting a read',
}
export function releaseCheck(r: ExposureRead): Outcome {
  if (r.source !== 'Release inventory') return exposureOutcome(r)
  if (!r.deployment || r.deployment.status === 'pending') return 'Unknown'
  if (r.deployment.status === 'unavailable') return 'Unavailable'
  if (r.deployment.status === 'different') return 'Mismatch'
  if (!r.inventory) return 'Unavailable'
  if (!r.inventory.versions.includes(r.deployment.manifest.version))
    return 'Mismatch'
  return exposureOutcome(r)
}
export function recordExposure(
  s: Workspace,
  r: ExposureRead,
  reviewId: string | null,
  revision: number,
  now: string,
  caseId = exposureId,
) {
  if (
    r.source === 'Connected lockfile'
      ? !/^SEC-FILE-[0-9a-f-]{36}$/.test(caseId)
      : caseId !== exposureId
  )
    throw Error('Inventory does not belong to this case.')
  let c = s.cases.find((item) => item.id === caseId)
  const review = c?.reviews.findLast((item) => item.revision === c?.revision)
  if (
    reviewId &&
    (!c ||
      c.revision !== revision ||
      review?.id !== reviewId ||
      review.decision !== 'Record review' ||
      r.startedAt < review.at)
  )
    throw Error('Review changed. Read the sources again.')
  const elapsed = Date.parse(now) - Date.parse(r.startedAt)
  if (elapsed < 0 || elapsed > 60000 || r.at < r.startedAt || r.at > now)
    throw Error('Stale source read. Try again.')
  if (c?.exposure && r.startedAt < c.exposure.startedAt)
    throw Error('A newer reading is already saved.')
  if (!c) {
    c = {
      id: caseId,
      title:
        r.source === 'Connected lockfile'
          ? 'Your project’s PDF reader'
          : 'PDF reader exposure',
      origin: 'advisory',
      health: '',
      revision: 0,
      records: [],
      activity: [],
      reviews: [],
      checks: [],
      analyses: [],
      exports: [],
      accepted: [],
      lastChanged: now,
    }
    s.cases.unshift(c)
  }
  const prev = c.exposure
  const changed =
    !prev ||
    JSON.stringify([
      prev.source,
      prev.scope,
      prev.inventory,
      prev.advisory,
      prev.deployment,
    ]) !==
      JSON.stringify([r.source, r.scope, r.inventory, r.advisory, r.deployment])
  const outcome = exposureOutcome(r)
  if (changed) {
    c.revision++
    const record = (
      suffix: string,
      kind: string,
      text: string,
      source: string,
    ): Case['records'][number] => ({
      id: c.id + '-' + suffix + c.revision,
      kind,
      text,
      source,
      time: r.at,
      ingested: now,
      classification: 'Local only',
    })
    c.records.push(
      record(
        'A',
        'vendor_advisory',
        r.advisory
          ? advisoryId +
              ' · ' +
              r.advisory.range +
              (r.advisory.active ? ' · active' : ' · withdrawn') +
              ' · updated ' +
              r.advisory.updated
          : 'Vendor advisory unavailable during this read.',
        advisoryUrl,
      ),
      record(
        'I',
        'dependency_inventory',
        r.inventory
          ? 'pdfjs-dist · ' +
              (r.inventory.versions.join(', ') || 'no identified version') +
              (r.inventory.wrappers?.length
                ? ' · React-PDF wrapper ' +
                  r.inventory.wrappers.join(', ') +
                  ' appears in the lockfile. Its presence cannot establish which integration was deployed.'
                : '') +
              (r.inventory.complete ? '' : ' · incomplete identification')
          : 'Inventory unavailable during this read.',
        r.scope ? r.source + ' · ' + r.scope : r.source,
      ),
    )
    if (r.deployment) {
      const d = r.deployment
      c.records.push(
        record(
          'D',
          'deployed_reader',
          d.status === 'matched'
            ? 'The published TigerRelay PDF upload reader imports PDF.js directly at version ' +
                d.manifest.version +
                '. The served reader matched the build digest ' +
                d.manifest.sha256 +
                ' and the served page references ' +
                d.manifest.entry +
                '.'
            : d.status === 'pending'
              ? 'The running reader has not been identified. An inventory alone cannot establish which reader handles uploads.'
              : d.status === 'different'
                ? 'The served assets differ from the reader build record. The running reader remains unresolved.'
                : 'The deployed reader could not be read. Its integration path remains unresolved.',
          'Build manifest and independently fetched page and reader',
        ),
      )
    }
    c.activity.push({
      at: now,
      text:
        exposureLabel[outcome] +
        (prev
          ? ' · source evidence changed; review reopened'
          : ' · first source read'),
    })
    c.lastChanged = now
  }
  c.exposure = r
  c.health = outcome === 'Unavailable' ? 'unavailable' : 'Observed'
  if (reviewId && !changed) {
    c.checks.push({
      at: r.at,
      outcome: releaseCheck(r),
      reviewId,
      reference:
        advisoryId +
        ' · ' +
        r.source +
        (r.source === 'Release inventory'
          ? ' · deployed reader ' + (r.deployment?.status ?? 'unknown')
          : '') +
        ' · ' +
        exposureLabel[outcome],
    })
    c.activity.push({
      at: now,
      text: 'Independent source check · ' + releaseCheck(r),
    })
    c.lastChanged = now
  }
  s.generation++
}
