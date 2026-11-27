import { z } from 'zod'
import { changeCommand, changeWorkspace } from './change-room.ts'
import {
  actionSchema,
  applyAction,
  applyCheck,
  initialState,
  reviewTarget,
} from './domain.ts'
import type { Workspace, SourceRecord } from './domain.ts'

const number = z.number().int().nonnegative()
export const operationSchema = z.strictObject({
  generation: number,
  caseId: z.string().max(110),
  revision: number,
  operation: z.discriminatedUnion('kind', [
    z.strictObject({ kind: z.literal('change'), command: changeCommand }),
    z.strictObject({ kind: z.literal('action'), action: actionSchema }),
    z.strictObject({ kind: z.literal('write-sample'), reviewId: z.uuid() }),
    z.strictObject({ kind: z.literal('read-sample'), reviewId: z.uuid() }),
    z.strictObject({ kind: z.literal('reset') }),
  ]),
})
export type RequestData = z.infer<typeof operationSchema>
export type Op = RequestData['operation']
export type SourceIO = {
  read: (key: string) => SourceRecord | null
  write: (r: SourceRecord) => void
  remove: (key: string) => void
  clear: () => void
}
export function execute(
  state: Workspace,
  req: RequestData,
  source: SourceIO,
  at = new Date().toISOString(),
): Workspace {
  if (req.generation !== state.generation)
    throw Error('Workspace changed. Refresh and review the latest version.')
  const op = req.operation
  if (op.kind === 'change') {
    changeWorkspace(state, op.command, at)
    return state
  }
  if (op.kind === 'reset') {
    source.clear()
    return { ...initialState(), generation: state.generation + 1 }
  }
  if (op.kind === 'action') {
    applyAction(state, req.caseId, req.revision, op.action, at)
    if (op.action.type === 'delete') source.remove(req.caseId)
    return state
  }
  const c = state.cases.find((v) => v.id === req.caseId)
  if (!c || c.revision !== req.revision) throw Error('Case revision changed.')
  reviewTarget(c, op.reviewId)
  if (op.kind === 'write-sample') {
    if (c.health === 'unavailable')
      throw Error('The sample register is unavailable.')
    source.write({
      caseId: c.id,
      revision: c.revision,
      reviewId: op.reviewId,
      condition: 'reviewed',
      updatedAt: at,
    })
    c.activity.push({ at, text: 'Synthetic register updated by operator' })
    state.generation++
  } else {
    let available = c.health !== 'unavailable',
      record: SourceRecord | null = null
    if (available) {
      try {
        record = source.read(c.id)
      } catch {
        available = false
      }
    }
    applyCheck(state, c, op.reviewId, record, available, at)
  }
  return state
}
