import type { Case } from './domain.ts'
// Only these editorial summaries of public maintainer records are eligible for this request.
// The factory deliberately takes no case, project identifier, note or model output.
export function publicReaderGuidance() {
  return {
    policy: 'public-reader-notices-v1',
    records: [
      {
        id: 'MOZILLA',
        source:
          'https://github.com/mozilla/pdf.js/security/advisories/GHSA-wgrm-67xf-hhpq',
        text: 'Mozilla lists pdfjs-dist through 4.1.392 as affected and 4.2.67 as patched. Its advisory also describes a configuration workaround.',
      },
      {
        id: 'WRAPPER',
        source: 'https://github.com/wojtekmaj/react-pdf/releases/tag/v7.7.3',
        text: 'React-PDF 7.7.3 changed the PDF reader setting in the wrapper. The 7.7.2 and 7.7.3 release manifests both declare pdfjs-dist 3.11.174. A project using PDF.js directly has a different integration path.',
      },
    ],
  }
}
export const wrapperAdvisoryUrl =
  'https://github.com/wojtekmaj/react-pdf/security/advisories/GHSA-87hq-q4gp-9wr4'
export function savedPublicGuidance(c: Case) {
  return c.analyses.findLast(
    (a) =>
      a.route === 'cloud' &&
      a.source === 'in_cloud' &&
      a.input === JSON.stringify(publicReaderGuidance()),
  )
}
export const wrapperReleases = ['7.7.2', '7.7.3'] as const
export const wrapperManifestUrl = (version: (typeof wrapperReleases)[number]) =>
  'https://raw.githubusercontent.com/wojtekmaj/react-pdf/v' +
  version +
  '/packages/react-pdf/package.json'
export async function readWrapperManifests() {
  return Promise.all(
    wrapperReleases.map(async (version) => {
      try {
        const r = await fetch(wrapperManifestUrl(version), {
          credentials: 'omit',
          cache: 'no-store',
          redirect: 'error',
          referrerPolicy: 'no-referrer',
          signal: AbortSignal.timeout(8000),
        })
        if (!r.ok) return null
        const m = await r.json()
        const pdf = m?.dependencies?.['pdfjs-dist']
        return m?.name === 'react-pdf' &&
          m.version === version &&
          typeof pdf === 'string' &&
          /^\d+\.\d+\.\d+$/.test(pdf)
          ? pdf
          : null
      } catch {
        return null
      }
    }),
  )
}
export const guidancePrompt =
  'Compare these two public maintainer records. Return JSON with category, evidenceIds, explanation and questions. Cite MOZILLA and WRAPPER in evidenceIds. In at most two sentences explain why the dependency version alone does not establish whether the wrapper fix applies. Ask one short question about the deployed reader path or package that a local reviewer can answer. You have no customer or deployment information. Do not assert a deployment verdict, give remediation commands, or infer a local fact.'

export function hasPublicReaderGuidance(c: Case) {
  return (
    c.origin === 'advisory' &&
    Boolean(c.exposure) &&
    (c.id === 'SEC-PDFJS' || /^SEC-FILE-[0-9a-f-]{36}$/.test(c.id))
  )
}
