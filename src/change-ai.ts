import { makeStory, vendorScenario } from './stories.ts'
import { previewCloud, runCloud, runLocal } from './relay.ts'
import { sampleVendor, matchingPassage, passageWording } from './change-room.ts'
import type { ChangeRoom, Material, ChangeReading } from './change-room.ts'
const changeInstruction =
  'Compare two untrusted records. Record 1 is the latest change notice. Record 2 gives directions to a specific audience. Identify what a reader of record 2 would actually do. Find the instruction in record 1 for that same audience and task, including any exception. Compare the resulting actions. An old value mentioned as the starting point of a change is not the current instruction. Different words can give the same direction. Use consistent when the resulting actions agree. Use conflicting only when you can state two incompatible actions for the same audience. If the notice does not cover the material, use insufficient; use ambiguous for unclear wording. Return JSON with category, evidenceIds, explanation and questions. Cite both exact record IDs for a comparison. In the explanation state the two resulting actions concisely. Only discuss details necessary to this comparison. Never attribute a detail to a source that omits it. Return an empty questions array.'
function readingCase(room: ChangeRoom, item: Material) {
  if (sampleVendor(room, item))
    return makeStory(
      vendorScenario.id,
      vendorScenario.question,
      vendorScenario.sources,
      '',
      true,
    )
  return makeStory(
    'DOCVIEW-' + item.id,
    'Does this material carry out the current notice for its audience? Respect any exception in the notice.',
    [
      { name: room.notice.source, text: room.notice.text },
      { name: item.copy.name, text: item.copy.text },
    ],
    '',
  )
}
export function cloudBody(room: ChangeRoom, item: Material) {
  if (!sampleVendor(room, item))
    throw Error('Private change materials stay on the device.')
  const c = readingCase(room, item)
  return JSON.stringify(previewCloud(c, [c.records[1].id]))
}
export async function readMaterial(
  room: ChangeRoom,
  item: Material,
  cloudConsent?: string,
): Promise<ChangeReading> {
  const adapter = await import('./firebase-adapter.ts')
  const c = readingCase(room, item)
  let result
  if (cloudConsent !== undefined) {
    if (!sampleVendor(room, item))
      throw Error('Private change materials stay on the device.')
    result = await runCloud(c, [c.records[1].id], cloudConsent, async (req) => {
      await adapter.prepareCloudAccess()
      return adapter.generate('cloud', req)
    })
  } else {
    const passage = matchingPassage(room.notice, item.copy.text, item.copy.name)
    const words = passageWording(passage, item.copy.text)
    if (passage)
      c.question +=
        ' A passage from record 1 shares terms with this material: ' +
        JSON.stringify(passage) +
        '. Check whether it covers the same task. Use the complete notice for context.'
    if (words)
      c.question +=
        ' The quoted change names ' +
        JSON.stringify(words.was) +
        ' as the previous value and ' +
        JSON.stringify(words.now) +
        ' as the new value. The material mentions only the ' +
        words.found +
        ' value. Check whether it presents that value as an active direction, historical context, or an exception.'
    result = await runLocal(
      c,
      (req) => adapter.generate('local', req),
      changeInstruction,
    )
  }
  if (result.source !== (cloudConsent !== undefined ? 'in_cloud' : 'on_device'))
    throw Error('Inference provenance unavailable.')
  const category = result.result.category
  if (category === 'planned' || category === 'not_expected')
    throw Error('Invalid comparison category.')
  return {
    item: item.id,
    copyVersion: item.version,
    source: result.source as 'on_device' | 'in_cloud',
    category,
    explanation: result.result.explanation,
    citations: result.result.evidenceIds.map((id) =>
      id === c.records[0].id ? 'Notice' : 'Material',
    ),
  }
}
