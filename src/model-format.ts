import type { GenerationConfig } from 'firebase/ai'
export const modelCategories = [
  'consistent',
  'planned',
  'not_expected',
  'ambiguous',
  'conflicting',
  'insufficient',
]
const properties = {
  category: { type: 'string' as const, enum: modelCategories },
  evidenceIds: { type: 'array' as const, items: { type: 'string' as const } },
  explanation: { type: 'string' as const },
  questions: { type: 'array' as const, items: { type: 'string' as const } },
}
const required = Object.keys(properties)
export const localConstraint = {
  type: 'object',
  properties,
  required,
  additionalProperties: false,
}
export const generationConfig: GenerationConfig = {
  responseMimeType: 'application/json',
  responseSchema: { type: 'object', properties, required },
  maxOutputTokens: 700,
}
