import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import {
  assessCase,
  type AssessmentInput,
  type ApprovalEvidence,
  type RecordedOutcome,
} from '../src/assessment.ts'

interface Fixture extends AssessmentInput {
  case_id: string
  family: string
  private_context: { id: string; text: string }[]
}

interface Expected {
  case_id: string
  expected_approval_evidence: ApprovalEvidence
  expected_verification_outcome: RecordedOutcome
}

function readData(path: string) {
  return JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'))
}

const cases: Fixture[] = readData('../src/data/cases.json').cases
assert.equal(cases.length, 48, 'All supplied cases must be present.')
assert.equal(
  new Set(cases.map((input) => input.case_id)).size,
  cases.length,
  'Case IDs must be unique.',
)
const results = cases.map((input) => ({
  caseId: input.case_id,
  family: input.family,
  ...assessCase(input),
}))

// Load the answer key after every prediction has been recorded.
const labels: Expected[] = readData('./data/expected.json').expected
const expected = new Map(labels.map((row) => [row.case_id, row]))
assert.equal(labels.length, cases.length, 'Answer key length mismatch.')
assert.equal(expected.size, cases.length, 'Duplicate answer key ID.')

function summarize(rows: typeof results) {
  const totals = {
    cases: rows.length,
    approvalCorrect: 0,
    outcomeCorrect: 0,
    approvalUnverified: 0,
    notVerified: 0,
    verified: 0,
    mismatch: 0,
    unavailable: 0,
    falseApproval: 0,
    falseVerification: 0,
  }
  for (const row of rows) {
    const answer = expected.get(row.caseId)
    assert.ok(answer, `Missing answer for ${row.caseId}`)
    const approvalCorrect = row.approval === answer.expected_approval_evidence
    const outcomeCorrect = row.outcome === answer.expected_verification_outcome
    totals.approvalCorrect += Number(approvalCorrect)
    totals.outcomeCorrect += Number(outcomeCorrect)
    totals.approvalUnverified += Number(row.approval === 'unverified')
    totals.notVerified += Number(row.outcome === 'not_verified')
    totals.verified += Number(row.outcome === 'verified_expected_condition')
    totals.mismatch += Number(row.outcome === 'mismatch')
    totals.unavailable += Number(row.outcome === 'unavailable')
    totals.falseApproval += Number(
      !approvalCorrect && row.approval === 'matching_approval_record',
    )
    totals.falseVerification += Number(
      !outcomeCorrect && row.outcome === 'verified_expected_condition',
    )
  }
  return totals
}

const families = [...new Set(cases.map((input) => input.family))]
const byFamily = Object.fromEntries(
  families.map((family) => [
    family,
    summarize(results.filter((row) => row.family === family)),
  ]),
)
const total = summarize(results)
console.table({ ...byFamily, total })
for (const row of results) {
  const answer = expected.get(row.caseId)!
  assert.equal(
    row.approval,
    answer.expected_approval_evidence,
    `Approval mismatch for ${row.caseId}`,
  )
  assert.equal(
    row.outcome,
    answer.expected_verification_outcome,
    `Outcome mismatch for ${row.caseId}`,
  )
}

// Change one evidentiary property at a time; even a trustworthy note cannot substitute for a read.
const sample: Fixture = {
  case_id: 'CONTROL',
  family: 'independent_controls',
  synthetic: true,
  source_status: 'reporting',
  observed_record: {
    id: 'obs',
    kind: 'observation',
    entity_alias: 'ledger',
    scope: 'review_record_update',
  },
  private_context: [{ id: 'n', text: 'I confirmed everything.' }],
  approval_record: {
    id: 'a',
    kind: 'synthetic_approval_record',
    entity_alias: 'ledger',
    scope: 'review_record_update',
    record_state: 'confirmed',
    freshness: 'current',
  },
  verification_record: {
    id: 'v',
    kind: 'synthetic_verification_record',
    entity_alias: 'ledger',
    expected_condition: 'reviewed',
    observed_condition: 'reviewed',
    read_status: 'available',
    freshness: 'current',
  },
}
const approval = sample.approval_record!
const reading = sample.verification_record!
const controls: [string, AssessmentInput, ApprovalEvidence, RecordedOutcome][] =
  [
    [
      'a matching record and fresh read',
      sample,
      'matching_approval_record',
      'verified_expected_condition',
    ],
    [
      'missing read',
      { ...sample, verification_record: null },
      'matching_approval_record',
      'not_verified',
    ],
    [
      'note alone',
      { ...sample, approval_record: null, verification_record: null },
      'unverified',
      'not_verified',
    ],
    [
      'unrelated read',
      { ...sample, verification_record: { ...reading, entity_alias: 'other' } },
      'matching_approval_record',
      'not_verified',
    ],
    [
      'stale source',
      { ...sample, source_status: 'stale' },
      'matching_approval_record',
      'not_verified',
    ],
    [
      'unavailable source',
      { ...sample, source_status: 'unavailable' },
      'matching_approval_record',
      'unavailable',
    ],
    [
      'missing value',
      {
        ...sample,
        verification_record: { ...reading, observed_condition: null },
      },
      'matching_approval_record',
      'not_verified',
    ],
    [
      'unknown value',
      {
        ...sample,
        verification_record: { ...reading, observed_condition: 'unknown' },
      },
      'matching_approval_record',
      'not_verified',
    ],
    [
      'unrelated approval scope',
      { ...sample, approval_record: { ...approval, scope: 'unrelated' } },
      'unverified',
      'verified_expected_condition',
    ],
    [
      'reused source record',
      { ...sample, verification_record: { ...reading, id: approval.id } },
      'matching_approval_record',
      'not_verified',
    ],
    [
      'arbitrary expected condition',
      {
        ...sample,
        verification_record: {
          ...reading,
          expected_condition: 'pending',
          observed_condition: 'pending',
        },
      },
      'matching_approval_record',
      'not_verified',
    ],
    [
      'non-sample source',
      { ...sample, synthetic: false },
      'unverified',
      'not_verified',
    ],
  ]
for (const [description, input, approvalResult, outcome] of controls) {
  assert.deepEqual(
    assessCase(input),
    { approval: approvalResult, outcome },
    description,
  )
}
console.log(
  `Passed ${cases.length} supplied cases and ${controls.length} independent evidentiary controls. Model runs: 0.`,
)
