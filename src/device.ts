type DeviceCapability = {
  availability: () => Promise<string>
  create: (...args: unknown[]) => unknown
}
export function deviceCapability(value: unknown): value is DeviceCapability {
  const v = value as Partial<DeviceCapability> | undefined
  return (
    typeof v?.availability === 'function' && typeof v?.create === 'function'
  )
}
// A single model instance must demonstrate device provenance before it receives case content.
export async function qualifyDevice<T>(
  capability: unknown,
  build: () => T,
  initialize: (model: T) => Promise<void>,
  probe: (model: T) => Promise<string | undefined>,
): Promise<T> {
  if (!deviceCapability(capability))
    throw Error('Chrome device model unavailable.')
  const model = build()
  await initialize(model)
  if ((await probe(model)) !== 'on_device')
    throw Error('Device provenance could not be verified.')
  return model
}
