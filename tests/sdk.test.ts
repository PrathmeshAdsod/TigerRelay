import test from 'node:test'
import assert from 'node:assert/strict'
import { initializeApp, deleteApp } from 'firebase/app'
import {
  getAI,
  getGenerativeModel,
  GoogleAIBackend,
  InferenceMode,
} from 'firebase/ai'
import { initialState, eligibleIds } from '../src/domain.ts'
import { generationConfig } from '../src/model-format.ts'
import { packetFor } from '../src/domain.ts'
import { previewCloud, contentFor } from '../src/relay.ts'
import { qualifyDevice } from '../src/device.ts'
test('missing device API cannot construct a model or receive private evidence', async () => {
  let calls = 0
  const build = () => {
    calls++
    return {}
  }
  for (const api of [
    null,
    {},
    { availability: () => Promise.resolve('available') },
  ])
    await assert.rejects(
      qualifyDevice(
        api,
        build,
        async () => {},
        async () => 'on_device',
      ),
    )
  assert.equal(calls, 0)
})
test('readiness requires a successful probe on the same initialized instance', async () => {
  const api = {
      availability: async () => 'available',
      create: async () => ({}),
    },
    model = {},
    build = () => model
  for (const source of [undefined, 'in_cloud'])
    await assert.rejects(
      qualifyDevice(
        api,
        build,
        async () => {},
        async () => source,
      ),
    )
  await assert.rejects(
    qualifyDevice(
      api,
      build,
      async () => {
        throw Error('preparation failed')
      },
      async () => 'on_device',
    ),
  )
  assert.equal(
    await qualifyDevice(
      api,
      build,
      async (x) => assert.equal(x, model),
      async (x) => {
        assert.equal(x, model)
        return 'on_device'
      },
    ),
    model,
  )
})
test('pinned Firebase SDK serializes only the consented evidence into its generation request (intercepted transport)', async (t) => {
  const app = initializeApp(
    {
      apiKey: 'fixture-only',
      projectId: 'demo-tigerrelay-tests',
      appId: 'fixture-only',
    },
    'offline-sdk-test',
  )
  const c = initialState().cases[0],
    ids = eligibleIds(c),
    preview = previewCloud(c, ids)
  c.records[1].text = 'TEST_ONLY_UNSHARED_PRIVATE_STRING'
  let sent: Record<string, any> | undefined
  t.mock.method(
    globalThis,
    'fetch',
    async (input: RequestInfo | URL, init?: RequestInit) => {
      assert(
        String(input).includes(':generateContent'),
        'Only the single fixture generation is expected',
      )
      sent = JSON.parse(String(init?.body))
      return new Response(
        JSON.stringify({
          candidates: [
            {
              content: { role: 'model', parts: [{ text: '{"sample":true}' }] },
              finishReason: 'STOP',
            },
          ],
        }),
        { headers: { 'Content-Type': 'application/json' } },
      )
    },
  )
  try {
    const model = getGenerativeModel(
      getAI(app, { backend: new GoogleAIBackend() }),
      {
        mode: InferenceMode.ONLY_IN_CLOUD,
        inCloudParams: { model: 'gemini-3.5-flash-lite', generationConfig },
      },
    )
    const result = await model.generateContent(contentFor(packetFor(c, ids)))
    assert.equal(result.response.inferenceSource, 'in_cloud')
    assert.deepEqual(JSON.parse(result.response.text()), { sample: true })
    assert(sent)
    assert.deepEqual(sent, preview)
    assert.equal(JSON.stringify(sent), JSON.stringify(preview))
    assert(!JSON.stringify(sent).includes('TEST_ONLY_UNSHARED_PRIVATE_STRING'))
    assert(!JSON.stringify(sent).includes('scheduled this maintenance'))
  } finally {
    await deleteApp(app)
  }
})
