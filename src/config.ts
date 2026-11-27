const env = import.meta.env
export const firebaseConfig = {
  apiKey: env.VITE_FIREBASE_API_KEY ?? '',
  appId: env.VITE_FIREBASE_APP_ID ?? '',
  projectId: env.VITE_FIREBASE_PROJECT_ID ?? '',
}
export const siteKey = env.VITE_APP_CHECK_SITE_KEY ?? ''
export const cloudModel = 'gemini-3.5-flash-lite'
export const configured = Boolean(
  firebaseConfig.apiKey &&
  firebaseConfig.appId &&
  firebaseConfig.projectId &&
  siteKey &&
  (!env.VITE_CLOUD_MODEL || env.VITE_CLOUD_MODEL === cloudModel),
)
