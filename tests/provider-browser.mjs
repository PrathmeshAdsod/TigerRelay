// Configured-path integration with the real JS SDK and in-process test doubles.
// Neither browser context is allowed to send traffic to an external service.
import { chromium } from 'playwright'
import { build, preview as serveBuild } from 'vite'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import assert from 'node:assert/strict'
const dir = mkdtempSync(join(tmpdir(), 'tigerrelay-adapter-'))
// Vite gives shell variables precedence over its env file. This standalone
// process must compile only the test project, even on a configured machine.
for (const key of Object.keys(process.env)) {
  if (key.toUpperCase().startsWith('VITE_')) delete process.env[key]
}
writeFileSync(
  join(dir, '.env'),
  [
    'VITE_FIREBASE_PROJECT_ID=demo-tigerrelay-qa',
    'VITE_FIREBASE_API_KEY=offline-test-only',
    'VITE_FIREBASE_APP_ID=1:123:web:aabbcc',
    'VITE_APP_CHECK_SITE_KEY=offline-test-only',
    'VITE_CLOUD_ANONYMOUS_AUTH=false',
  ].join('\n'),
)
const config = {
  envDir: dir,
  cacheDir: join(dir, 'cache'),
  build: { outDir: join(dir, 'dist') },
  preview: { host: '127.0.0.1', port: 0 },
  logLevel: 'error',
}
let server, browser, page
try {
  await build(config)
  server = await serveBuild(config)
  const origin = 'http://127.0.0.1:' + server.httpServer.address().port
  browser = await chromium.launch({
    channel: process.env.TIGERRELAY_BROWSER_CHANNEL || 'chrome',
    headless: true,
  })
  const ctx = await browser.newContext({ serviceWorkers: 'block' })
  const wire = [],
    unhandled = []
  let mode = 'quota',
    checkCount = 0,
    captchaRequests = 0
  const result = {
    category: 'insufficient',
    evidenceIds: ['TR-001-E01'],
    explanation: 'Fixture response for the permitted observation.',
    questions: ['Is there matching approval?'],
  }
  let denyAttestation = false
  const interceptProvider = async (route) => {
    const req = route.request(),
      url = new URL(req.url())
    if (url.origin === origin) return route.continue()
    if (url.href === 'https://api.github.com/advisories/GHSA-wgrm-67xf-hhpq')
      return route.fulfill({
        json: {
          ghsa_id: 'GHSA-wgrm-67xf-hhpq',
          updated_at: '2026-05-13T15:25:02Z',
          withdrawn_at: null,
          vulnerabilities: [
            {
              package: { name: 'pdfjs-dist', ecosystem: 'npm' },
              vulnerable_version_range: '<= 4.1.392',
            },
          ],
        },
      })
    if (
      url.origin === 'https://www.google.com' &&
      url.pathname === '/recaptcha/enterprise.js'
    ) {
      captchaRequests++
      return route.abort()
    }
    if (
      url.hostname === 'content-firebaseappcheck.googleapis.com' &&
      url.pathname.endsWith(':exchangeDebugToken')
    ) {
      checkCount++
      if (denyAttestation)
        return route.fulfill({
          status: 403,
          json: { error: { code: 403, message: 'Fixture attestation denied' } },
        })
      return route.fulfill({ json: { token: 'fixture-only', ttl: '3600s' } })
    }
    if (
      url.hostname.endsWith('.googleapis.com') &&
      url.pathname.endsWith(':generateContent')
    ) {
      assert.equal(req.headers()['x-firebase-appcheck'], 'fixture-only')
      wire.push(req.postData())
      if (mode === 'quota')
        return route.fulfill({
          status: 429,
          json: {
            error: {
              code: 429,
              message: 'Fixture quota reached',
              status: 'RESOURCE_EXHAUSTED',
            },
          },
        })
      const r =
        mode === 'invalid'
          ? { ...result, evidenceIds: ['introduced-id'] }
          : req.postData().includes('public-reader-notices-v1')
            ? {
                ...result,
                evidenceIds: ['MOZILLA', 'WRAPPER'],
                explanation:
                  'A wrapper fix and a library update cover different integrations.',
                questions: ['Which reader path serves the deployment?'],
              }
            : req.postData().includes('ST-CHANGE-VENDOR-S2')
              ? {
                  ...result,
                  evidenceIds: ['ST-CHANGE-VENDOR-S2'],
                  explanation:
                    'Supplier sheet alone cannot establish the protected exception.',
                }
              : result
      return route.fulfill({
        json: {
          candidates: [
            {
              content: { role: 'model', parts: [{ text: JSON.stringify(r) }] },
              finishReason: 'STOP',
            },
          ],
        },
      })
    }
    unhandled.push(url.origin)
    return route.abort()
  }
  await ctx.route('**/*', interceptProvider)
  await ctx.addInitScript(() => {
    window.FIREBASE_APPCHECK_DEBUG_TOKEN = true
    // Test-only replacement. No profile settings or installed models are changed.
    Object.defineProperty(window, 'LanguageModel', {
      configurable: true,
      value: undefined,
    })
  })
  page = await ctx.newPage()
  page.setDefaultTimeout(12000)
  await page.goto(origin + '/#/investigate/TR-001')
  await page.getByRole('button', { name: 'Load practice case' }).click()
  const button = (name) => page.getByRole('button', { name, exact: true })
  await button('Inspect relay').click()
  await button('Prepare device model').click()
  await page.getByText(/On-device inference is unavailable/).waitFor()
  await button('Review cloud alternative').click()
  assert(await page.getByRole('dialog').locator('pre').isVisible())
  assert(!(await button('Continue with cloud review').isEnabled()))
  await page.getByText('Exact outgoing request body', { exact: true }).click()
  assert.equal(wire.length, 0)
  async function installDeviceFixture() {
    await page.evaluate(() => {
      Object.defineProperty(window, 'LanguageModel', {
        configurable: true,
        value: {
          availability: async () => 'available',
          create: async () => ({
            destroy() {},
            prompt: async (input) => {
              const matched = JSON.stringify(input).match(
                /(ST-CHANGE-VENDOR|DOCVIEW-DOC-[12])-S1/,
              )
              if (matched)
                return JSON.stringify({
                  category: matched[1].endsWith('DOC-1')
                    ? 'conflicting'
                    : 'consistent',
                  evidenceIds: [matched[1] + '-S1', matched[1] + '-S2'],
                  explanation:
                    'Device fixture compared the instruction and audience.',
                  questions: [],
                })
              if (JSON.stringify(input).includes('ST-PREFLIGHT-S1'))
                return JSON.stringify({
                  category: 'conflicting',
                  evidenceIds: ['ST-PREFLIGHT-S1', 'ST-PREFLIGHT-S2'],
                  explanation: 'Fixture comparison of both flyer prices.',
                  questions: [],
                })
              const privateInput = JSON.stringify(input).includes(
                'I scheduled this maintenance.',
              )
              return JSON.stringify({
                category: privateInput ? 'planned' : 'insufficient',
                evidenceIds: [privateInput ? 'TR-001-E02' : 'SAMPLE'],
                explanation: privateInput
                  ? 'Fixture local note interpretation.'
                  : 'Synthetic readiness probe.',
                questions: [],
              })
            },
          }),
        },
      })
    })
  }
  await installDeviceFixture()
  await button('Prepare device model').click()
  await page.getByText('Device model initialized.', { exact: true }).waitFor()
  await button('Interpret locally').click()
  await page
    .getByText('Validated interpretation saved to the case file.', {
      exact: true,
    })
    .waitFor()
  assert.equal(wire.length, 0)
  assert.equal(captchaRequests, 0)
  assert.equal(checkCount, 0)
  assert.deepEqual(unhandled, [])
  const dlg = page.getByRole('dialog')
  await dlg.locator('summary').click()
  const preview = JSON.parse(await dlg.locator('pre').innerText())
  await page.getByLabel('I approve this exact synthetic request.').check()
  await button('Continue with cloud review').click()
  await page.getByText(/Provider quota reached/).waitFor()
  mode = 'invalid'
  await button('Continue with cloud review').click()
  await page
    .getByText(/could not provide a valid evidence-linked result/)
    .waitFor()
  mode = 'valid'
  await button('Continue with cloud review').click()
  await page
    .getByText('Validated interpretation saved to the case file.', {
      exact: true,
    })
    .waitFor()
  assert.equal(wire.length, 3)
  for (const raw of wire) {
    assert.deepEqual(JSON.parse(raw), preview)
    assert(!raw.includes('scheduled this maintenance'))
  }
  await page.keyboard.press('Escape')
  await page
    .getByText('Fixture local note interpretation.', { exact: true })
    .waitFor()
  await page.getByText(result.explanation, { exact: true }).waitFor()
  assert.match(await page.locator('main').innerText(), /on_device/i)
  assert.match(await page.locator('main').innerText(), /in_cloud/i)
  assert.equal(await page.locator('.decision .pill').innerText(), 'Not checked')
  assert(checkCount > 0)
  assert.deepEqual(unhandled, [])
  await page.goto(origin + '/#/proofs')
  await button('Try a practice handoff').click()
  await button('Enable on-device briefs').click()
  await page
    .getByText(/Fixture comparison of both flyer prices.*Approved flyer/)
    .waitFor()
  await button('Inspect changed copies').click()
  await page
    .getByText('Fixture comparison of both flyer prices.', { exact: true })
    .first()
    .waitFor()
  await page.reload()
  await page
    .getByText('Fixture comparison of both flyer prices.', { exact: true })
    .first()
    .waitFor()
  assert.equal(wire.length, 3, 'The automatic brief must stay on the device')
  // A fresh context has no cached App Check token from the successful review.
  denyAttestation = true
  const denied = await browser.newContext({ serviceWorkers: 'block' })
  await denied.route('**/*', interceptProvider)
  await denied.addInitScript(() => {
    window.FIREBASE_APPCHECK_DEBUG_TOKEN = true
  })
  const deniedPage = await denied.newPage()
  await deniedPage.goto(origin + '/#/investigate/TR-001')
  await deniedPage.getByRole('button', { name: 'Load practice case' }).click()
  await deniedPage
    .getByRole('button', { name: 'Inspect relay', exact: true })
    .click()
  await deniedPage.getByLabel('I approve this exact synthetic request.').check()
  const checksBeforeDenial = checkCount
  await deniedPage
    .getByRole('button', { name: 'Continue with cloud review', exact: true })
    .click()
  await deniedPage.getByText(/Provider access unavailable/).waitFor()
  assert(checkCount > checksBeforeDenial)
  assert.equal(wire.length, 3, 'Denied attestation must stop before generation')
  assert.deepEqual(unhandled, [])
  await denied.close()
  await page.goto(origin + '/#/changes')
  await installDeviceFixture()
  await button('Try the venue change').click()
  await button('Triage on device').click()
  await page.getByText(/3 device readings saved/).waitFor()
  assert.equal(wire.length, 3)
  await page
    .getByRole('button', { name: /Vendor liaison.*Supplier instructions/ })
    .click()
  await page.getByText('Device reading · consistent', { exact: true }).waitFor()
  await button('Compare cloud view').click()
  await page.getByText('Exact outgoing request', { exact: true }).click()
  const supplierPreview = JSON.parse(
    await page.getByRole('dialog').locator('pre').innerText(),
  )
  assert(!(await button('Run cloud reading').isEnabled()))
  assert(
    !JSON.stringify(supplierPreview).includes(
      'Keep vendor unloading at North Hall',
    ),
  )
  await page.getByLabel('I approve this exact synthetic request.').check()
  await button('Run cloud reading').click()
  await page
    .getByText('Cloud reading · insufficient', { exact: true })
    .waitFor()
  assert.deepEqual(JSON.parse(wire.at(-1)), supplierPreview)
  assert.equal(wire.length, 4)
  assert(!(await button('Close this change').isEnabled()))
  await page
    .getByLabel('Read new material versions on device while this room is open')
    .check()
  await page
    .getByRole('button', { name: /Communications.*Attendee invitation/ })
    .click()
  await button('Read replacement').click()
  await page
    .getByLabel('Revised wording')
    .fill('Attendee registration opens in River Room.')
  await button('Save replacement').click()
  await page.getByText(/1 device readings saved/).waitFor()
  assert.equal(wire.length, 4)
  console.log(
    'PASS three device-routed change readings and byte-equivalent consented supplier payload with intercepted transport.',
  )
  await page.goto(origin)
  await button('Check PDF reader').click()
  await button('Identify deployed reader').click()
  await page.getByText(/Direct PDF\.js import · /).waitFor()
  await button('Review with hybrid AI').click()
  assert.equal(await button('Compare public guidance').isEnabled(), false)
  await dlg.getByText('Exact outgoing request body').click()
  const vendorPreview = JSON.parse(await dlg.locator('pre').innerText())
  await page
    .getByLabel('I approve sending this exact public guidance request.')
    .check()
  await button('Compare public guidance').click()
  await page
    .getByText('Validated interpretation saved to the case file.', {
      exact: true,
    })
    .waitFor()
  assert.deepEqual(JSON.parse(wire.at(-1)), vendorPreview)
  assert.doesNotMatch(wire.at(-1), /SEC-PDFJS|SHA-256|6\.5\.438|\/assets\//)
  const count = wire.length
  await button('Compare public guidance').click()
  await page.getByText(/already contains the result/).waitFor()
  assert.equal(wire.length, count)
  console.log(
    'PASS exact approved public guidance bytes, actual SDK serialization and reuse without another cloud generation (intercepted).',
  )
  console.log(
    'PASS production adapter with fixture device, App Check and cloud transport. Missing device and private inference produced zero cloud generations. Three consented request bodies matched the preview. Quota and invalid citations recovered. A denied attestation in a fresh session stopped generation. Live model calls: 0.',
  )
} catch (error) {
  console.error(await page?.locator('body').ariaSnapshot())
  throw error
} finally {
  await browser?.close()
  await server?.close()
  rmSync(dir, { recursive: true, force: true })
}
