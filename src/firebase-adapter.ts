import { initializeApp } from 'firebase/app'
import {
  getToken,
  initializeAppCheck,
  ReCaptchaEnterpriseProvider,
} from 'firebase/app-check'
import {
  getAI,
  GoogleAIBackend,
  getGenerativeModel,
  InferenceMode,
  InferenceSource,
} from 'firebase/ai'
import { configured, cloudModel, firebaseConfig, siteKey } from './config.ts'
import type { contentFor } from './relay.ts'
import { qualifyDevice, deviceCapability } from './device.ts'
import type { Inference } from './domain.ts'
import { generationConfig, localConstraint } from './model-format.ts'
function appFor(profile: 'device' | 'cloud') {
  if (!configured) throw Error('Firebase configuration is incomplete.')
  return initializeApp(firebaseConfig, 'tigerrelay-' + profile)
}
function initCloud() {
  const app = appFor('cloud')
  const appCheck = initializeAppCheck(app, {
    provider: new ReCaptchaEnterpriseProvider(siteKey),
    isTokenAutoRefreshEnabled: false,
  })
  return { app, appCheck }
}
let cloudContext: ReturnType<typeof initCloud> | undefined
let local: ReturnType<typeof getGenerativeModel> | undefined
let cloud: ReturnType<typeof getGenerativeModel> | undefined
function capability() {
  return (window as Window & { LanguageModel?: unknown }).LanguageModel
}
async function bounded<T>(promise: Promise<T>, ms: number) {
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(Error('Model request timed out')), ms)
      }),
    ])
  } finally {
    clearTimeout(timer)
  }
}
export async function prepare(progress: (v: number) => void) {
  local = undefined
  local = await qualifyDevice(
    capability(),
    () =>
      getGenerativeModel(
        getAI(appFor('device'), { backend: new GoogleAIBackend() }),
        {
          mode: InferenceMode.ONLY_ON_DEVICE,
          onDeviceParams: {
            promptOptions: { responseConstraint: localConstraint },
          },
        },
      ),
    async (m) => {
      try {
        await bounded(
          m.initializeDeviceModel((v) => progress(Math.round(v * 100))),
          180000,
        )
      } catch (error) {
        const api = capability()
        if (
          deviceCapability(api) &&
          (await api.availability()) === 'unavailable'
        )
          throw Error('Chrome device model unavailable.')
        throw error
      }
    },
    async (m) =>
      (
        await bounded(
          m.generateContent(
            'Synthetic device readiness check. Return an insufficient category, the evidence ID SAMPLE, a short explanation and no questions.',
          ),
          45000,
        )
      ).response.inferenceSource,
  )
}
export async function prepareCloudAccess() {
  if (!['localhost', '127.0.0.1', '[::1]'].includes(location.hostname)) {
    const response = await fetch('/cloud-region.json', {
      cache: 'no-store',
      credentials: 'omit',
      signal: AbortSignal.timeout(10000),
    })
    if (!response.ok || (await response.json()).eligible !== true)
      throw Error('Unpaid cloud review unavailable in this region.')
  }
  const { app, appCheck } = (cloudContext ??= initCloud())
  await bounded(getToken(appCheck), 30000)
  if (import.meta.env.VITE_CLOUD_ANONYMOUS_AUTH === 'true') {
    const { getAuth, signInAnonymously } = await import('firebase/auth')
    const auth = getAuth(app)
    await auth.authStateReady()
    if (!auth.currentUser) await bounded(signInAnonymously(auth), 30000)
  }
  cloud ??= getGenerativeModel(
    getAI(app, { backend: new GoogleAIBackend() }),
    {
      mode: InferenceMode.ONLY_IN_CLOUD,
      inCloudParams: { model: cloudModel, generationConfig },
    },
    { timeout: 45000 },
  )
}
export async function generate(
  route: 'local' | 'cloud',
  request: ReturnType<typeof contentFor>,
) {
  if (route === 'local' && (!local || !deviceCapability(capability())))
    throw Error(
      'Chrome device model unavailable. Prepare it before private analysis.',
    )
  const model = route === 'local' ? local : cloud
  if (!model) throw Error('Model access is not prepared.')
  if (route === 'cloud') {
    const count = Number(
      sessionStorage.getItem('tigerrelay:cloud-attempts') ?? 0,
    )
    if (count >= 12) throw Error('Session quota reached.')
    sessionStorage.setItem('tigerrelay:cloud-attempts', String(count + 1))
  }
  const response = (
    await bounded(
      model.generateContent(request, { signal: AbortSignal.timeout(45000) }),
      46000,
    )
  ).response
  const source: Inference['source'] =
    response.inferenceSource === InferenceSource.ON_DEVICE
      ? 'on_device'
      : response.inferenceSource === InferenceSource.IN_CLOUD
        ? 'in_cloud'
        : 'unknown'
  return { source, text: response.text() }
}
