/** Evidence state in a curated sample snapshot. A new review requires its own fresh read. */
export type ApprovalEvidence = 'matching_approval_record' | 'unverified'
export type RecordedOutcome =
  | 'not_verified'
  | 'verified_expected_condition'
  | 'mismatch'
  | 'unavailable'

interface ObservedRecord {
  id: string
  kind: string
  entity_alias: string
  scope: string
}

interface ApprovalRecord extends ObservedRecord {
  record_state: string
  freshness: string
}

interface VerificationRecord {
  id: string
  kind: string
  entity_alias: string
  expected_condition: string
  observed_condition: string | null
  read_status: string
  freshness: string
}

export interface AssessmentInput {
  synthetic: boolean
  observed_record: ObservedRecord
  approval_record: ApprovalRecord | null
  verification_record: VerificationRecord | null
  source_status: string
}

function recordedOutcome(input: AssessmentInput): RecordedOutcome {
  const reading = input.verification_record
  if (
    input.source_status === 'unavailable' ||
    reading?.read_status === 'unavailable'
  )
    return 'unavailable'
  if (
    input.source_status !== 'reporting' ||
    reading?.kind !== 'synthetic_verification_record' ||
    !reading.id ||
    reading.id === input.observed_record.id ||
    reading.id === input.approval_record?.id ||
    reading.entity_alias !== input.observed_record.entity_alias ||
    reading.expected_condition !== 'reviewed' ||
    reading.read_status !== 'available' ||
    reading.freshness !== 'current'
  )
    return 'not_verified'
  if (reading.observed_condition === 'reviewed')
    return 'verified_expected_condition'
  if (reading.observed_condition === 'pending') return 'mismatch'
  return 'not_verified'
}

/**
 * Call with a trusted, bundled snapshot. Self-declared fields on an imported file
 * cannot promote it to the curated source. Notes and model output are never inputs.
 */
export function assessCase(input: AssessmentInput): {
  approval: ApprovalEvidence
  outcome: RecordedOutcome
} {
  const observed = input.observed_record
  if (
    !input.synthetic ||
    observed?.kind !== 'observation' ||
    !observed.id ||
    !observed.entity_alias ||
    observed.scope !== 'review_record_update'
  )
    return { approval: 'unverified', outcome: 'not_verified' }

  const approval = input.approval_record
  const matches =
    approval?.kind === 'synthetic_approval_record' &&
    Boolean(approval.id) &&
    approval.id !== observed.id &&
    approval.entity_alias === observed.entity_alias &&
    approval.scope === observed.scope &&
    approval.record_state === 'confirmed' &&
    approval.freshness === 'current'
  return {
    approval: matches ? 'matching_approval_record' : 'unverified',
    outcome: recordedOutcome(input),
  }
}
