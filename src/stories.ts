import { z } from 'zod'
import type { Case, Evidence } from './domain.ts'
import { approvedCopy, outgoingCopy } from './proofs.ts'
import { venueNotice, vendorCopy } from './change-room.ts'

export const sourceInput = z.strictObject({
  name: z.string().trim().min(1).max(100),
  text: z.string().trim().min(1).max(5500),
})
export const caseQuestion = z.string().trim().min(1).max(120)
export type SourceInput = z.infer<typeof sourceInput>
type Scenario = {
  id: string
  audience: string
  title: string
  question: string
  sources: [SourceInput, SourceInput]
  update: SourceInput
}
export const scenarios: Scenario[] = [
  {
    id: 'ST-OFFER',
    audience: 'Creative work',
    title: 'The launch price',
    question: 'Is the flyer ready to publish?',
    sources: [
      {
        name: 'Client approval',
        text: 'For Friday’s launch, the approved price for the introductory workshop is ₹999. Please keep that price on the public flyer.',
      },
      {
        name: 'Flyer proof',
        text: 'Friday workshop · Introductory offer ₹1,499 per person. Book your seat.',
      },
    ],
    update: {
      name: 'Revised flyer proof',
      text: 'Friday workshop · Introductory offer ₹999 per person. Book your seat.',
    },
  },
  {
    id: 'ST-PICKUP',
    audience: 'Family plans',
    title: 'Two pickup times',
    question: 'What time should we meet for pickup?',
    sources: [
      {
        name: 'Family message',
        text: 'I can collect Maya at the library on Saturday at 4:00 PM. Please meet me by the front desk.',
      },
      {
        name: 'Club bulletin',
        text: 'Saturday library club finishes at 5:30 PM. Collection is at the front desk.',
      },
    ],
    update: {
      name: 'Coordinator reply',
      text: 'We agreed an early collection for Maya on Saturday at 4:00 PM, at the library front desk.',
    },
  },
  {
    id: 'ST-REFUND',
    audience: 'Customer support',
    title: 'The missing refund',
    question: 'Did the customer receive the full promised refund?',
    sources: [
      {
        name: 'Support promise',
        text: 'We will refund $48.00 for your returned order, including the delivery charge.',
      },
      {
        name: 'Refund receipt',
        text: 'Refund processed for your returned order. Amount sent to your original payment method: $40.00.',
      },
    ],
    update: {
      name: 'Reconciliation note',
      text: 'A separate delivery credit was issued. Total refunded for this return is now $48.00. Please confirm receipt with the customer.',
    },
  },
]
export const proofExample: Scenario = {
  id: 'ST-PREFLIGHT',
  audience: 'Production teams',
  title: 'Workshop flyer exception',
  question:
    'Identify what changed between the approved copy and the outgoing flyer.',
  sources: [
    { name: 'Approved flyer', text: approvedCopy },
    { name: 'Outgoing flyer', text: outgoingCopy },
  ],
  update: { name: 'Corrected flyer', text: approvedCopy },
}
export const vendorScenario: Scenario = {
  id: 'ST-CHANGE-VENDOR',
  audience: 'Event operations',
  title: 'Supplier unloading instructions',
  question:
    'Do these supplier unloading instructions agree with the current operations notice for this audience?',
  sources: [
    { name: venueNotice.source, text: venueNotice.text },
    { name: 'Supplier instructions', text: vendorCopy },
  ],
  update: {
    name: 'Supplier acknowledgement',
    text: 'The supplier has the loading instructions.',
  },
}
export const storyFor = (id: string) =>
  [proofExample, vendorScenario, ...scenarios].find((s) => s.id === id)
export function sourceRecord(
  id: string,
  n: number,
  source: SourceInput,
  at: string,
  eligible = false,
): Evidence {
  return {
    id: id + '-S' + n,
    kind: 'source_excerpt',
    source: source.name,
    text: source.text,
    time: null,
    ingested: at,
    classification: eligible ? 'Sample eligible' : 'Local only',
  }
}
export function makeStory(
  id: string,
  question: string,
  sources: SourceInput[],
  at: string,
  sample = false,
): Case {
  return {
    id,
    title: question,
    question,
    origin: sample ? 'sample' : 'imported',
    health: sample ? 'Synthetic exercise' : 'Private sources',
    revision: 1,
    records: sources.map((source, i) =>
      sourceRecord(id, i + 1, source, at, sample && i === 1),
    ),
    activity: [
      {
        at,
        text: sample ? 'Opened a synthetic example' : 'Opened a private case',
      },
    ],
    reviews: [],
    checks: [],
    analyses: [],
    exports: [],
    accepted: [],
    lastChanged: at,
  }
}

// Compare literal details in two sources. Different values may refer to different things.
const rules = [
  {
    label: 'Amount',
    pattern:
      /(?:[$€£₹]\s*\d[\d,]*(?:\.\d{1,2})?|\b(?:USD|EUR|GBP|INR)\s+\d[\d,]*(?:\.\d{1,2})?)/giu,
  },
  {
    label: 'Time',
    pattern:
      /\b(?:1[0-2]|0?[1-9])(?::[0-5]\d)?\s*[ap]\.?m\.?(?!\w)|\b(?:[01]?\d|2[0-3]):[0-5]\d\b/giu,
  },
  {
    label: 'Day',
    pattern:
      /\b(?:Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday)\b/giu,
  },
  {
    label: 'Date',
    pattern:
      /\b(?:\d{4}-\d{2}-\d{2}|(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\s+\d{1,2}(?:,\s*\d{4})?)\b/giu,
  },
]
function key(label: string, value: string) {
  const v = value.toLowerCase().replace(/\s/g, '')
  if (label === 'Amount') {
    const currency = v.match(/^[$€£₹]|^(?:usd|eur|gbp|inr)/)?.[0] ?? ''
    const [whole, fraction = ''] = v
      .slice(currency.length)
      .replaceAll(',', '')
      .split('.')
    return (
      currency + whole.replace(/^0+(?=\d)/, '') + '.' + fraction.padEnd(2, '0')
    )
  }
  if (label === 'Time') {
    const match = /^(\d{1,2})(?::(\d{2}))?([ap])m$/.exec(v.replaceAll('.', ''))
    if (match)
      return (
        (Number(match[1]) % 12) +
        (match[3] === 'p' ? 12 : 0) +
        ':' +
        (match[2] ?? '00')
      )
    return v.replace(/^0(?=\d:)/, '')
  }
  return v
}
export function compareSources(a: Evidence, b: Evidence) {
  return rules.flatMap(({ label, pattern }) => {
    const collect = (s: string) =>
      Array.from(
        new Map(
          [...s.matchAll(pattern)].map((m) => [key(label, m[0]), m[0]]),
        ).entries(),
      )
    const left = collect(a.text),
      right = collect(b.text)
    if (!left.length && !right.length) return []
    const different =
      left.length !== right.length ||
      left.some(([k]) => !right.some(([v]) => v === k))
    return [
      {
        label,
        left: left.map(([, v]) => v),
        right: right.map(([, v]) => v),
        state:
          !left.length || !right.length
            ? 'One source'
            : different
              ? 'Different values'
              : 'Same values',
      },
    ]
  })
}
export const storySources = (c: Case) =>
  c.records.filter((r) => r.kind === 'source_excerpt')
export function storyRequest(c: Case, left: Evidence, right?: Evidence) {
  const differences = right
    ? compareSources(left, right).filter((x) => x.state === 'Different values')
    : []
  const detail = differences
    .slice(0, 2)
    .map(
      (d) =>
        d.label +
        ' in ' +
        left.source +
        ' (' +
        d.left.slice(0, 3).join(', ') +
        ') and ' +
        right!.source +
        ' (' +
        d.right.slice(0, 3).join(', ') +
        ')',
    )
    .join('. ')
  return (
    c.question +
    ' ' +
    (detail
      ? detail + '. Which value applies, and what confirms it?'
      : 'Please confirm which source answers this question and provide the supporting record.') +
    ' Sources: ' +
    [left.id, right?.id].filter(Boolean).join(', ') +
    '.'
  ).slice(0, 1600)
}
