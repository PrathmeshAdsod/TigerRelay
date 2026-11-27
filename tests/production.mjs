// Production acceptance on the project's public origin, using a disposable browser profile.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'

const origin = 'https://tigerrelay.web.app'
const liveCloud = process.argv.includes('--cloud')
const browser = await chromium.launch({ channel: 'chrome', headless: true })
try {
  const context = await browser.newContext()
  const page = await context.newPage()
  const errors = []
  const generations = []
  page.on('pageerror', (error) => errors.push(error.name))
  context.on('request', (request) => {
    const url = new URL(request.url())
    if (
      request.method() === 'POST' &&
      url.hostname.endsWith('.googleapis.com') &&
      url.pathname.endsWith(':generateContent')
    )
      generations.push(request)
  })
  const button = (name) => page.getByRole('button', { name, exact: true })
  const text = (value) => page.getByText(value, { exact: true })
  const open = (route) => page.goto(origin + '/#/' + route)
  const dialog = page.getByRole('dialog')
  console.log('Production browser: Chrome ' + browser.version())
  // Firebase's documented Hosting test cookie exercises a restricted response.
  const region = origin + '/cloud-region.json'
  const restricted = await context.request.get(region, {
    headers: { Cookie: 'firebase-country-override=gb' },
  })
  assert.equal(restricted.status(), 200)
  assert.deepEqual(await restricted.json(), { eligible: false })
  assert.match(restricted.headers()['cache-control'], /no-store/)
  if (liveCloud) {
    const current = await context.request.get(region)
    assert.equal(
      (await current.json()).eligible,
      true,
      'Cloud testing requires a free-tier eligible location.',
    )
  }
  await open('')
  await page.getByRole('heading', { name: 'Investigation workspace' }).waitFor()
  const chartCase = page.getByRole('link', { name: /TR-002 .*Unexpected access review .*sample eligible/ })
  await chartCase.click()
  await page.getByRole('heading', { name: 'Unexpected access review' }).waitFor()
  await open('')
  console.log('PASS public overview and evidence chart navigation.')
  await page.getByRole('link', { name: 'Explore demo', exact: true }).click()
  await page.getByRole('heading', { name: 'Administrative change' }).waitFor()
  if (liveCloud) {
    await button('Inspect relay').click()
    await dialog.locator('summary').click()
    const approved = JSON.parse(await dialog.locator('pre').innerText())
    assert(!JSON.stringify(approved).includes('I scheduled this maintenance.'))
    assert.equal(generations.length, 0)
    await page.getByLabel('I approve this exact synthetic request.').check()
    const started = Date.now()
    await button('Continue with cloud review').click()
    await text('Validated interpretation saved to the case file.').waitFor({
      timeout: 75000,
    })
    const elapsed = Date.now() - started
    assert.equal(generations.length, 1)
    assert.deepEqual(generations[0].postDataJSON(), approved)
    assert(await generations[0].headerValue('x-firebase-appcheck'))
    await button('Close dialog').click()
    const displayed = page.locator('section.section').filter({
      has: text('cloud interpretation · SDK source in_cloud · v1'),
    })
    await displayed
      .getByRole('button', { name: 'TR-001-E01', exact: true })
      .waitFor()
    assert.equal(
      await page.locator('.decision .pill').innerText(),
      'Not checked',
    )
    console.log(
      'PASS TR-001 v1: one attested generation matched the approved body; SDK in_cloud; E01 cited. Click to saved result: ' +
        elapsed +
        ' ms.',
    )
  }
  await open('settings')
  await text('Offline shell ready').waitFor()
  await context.setOffline(true)
  await page.reload()
  await page.getByRole('heading', { name: 'Workspace settings' }).waitFor()
  await open('investigate/TR-002')
  await page
    .getByRole('heading', { name: 'Unexpected access review' })
    .waitFor()
  await button('Inspect relay').click()
  await page.getByLabel('I approve this exact synthetic request.').check()
  const beforeOffline = generations.length
  await button('Continue with cloud review').click()
  await text('Connection unavailable. Your case is saved locally.').waitFor()
  await button('Close dialog').click()
  await button('Review case').first().click()
  await page
    .getByRole('combobox', { name: 'Decision', exact: true })
    .selectOption('Record review')
  await page
    .getByLabel('Rationale')
    .fill('Synthetic release check. An approval record is still needed.')
  await button('Save decision').click()
  const state = page.locator('.decision .pill')
  await button('Read register now').click()
  await state.filter({ hasText: 'Unknown' }).waitFor()
  await button('Update sample register').click()
  await page.getByText(/Sample register updated/).waitFor()
  await button('Read register now').click()
  await state.filter({ hasText: 'Verified' }).waitFor()
  await page.reload()
  await state.filter({ hasText: 'Verified' }).waitFor()
  await context.setOffline(false)
  await page.reload()
  await state.filter({ hasText: 'Verified' }).waitFor()
  assert.equal(generations.length, beforeOffline)
  assert.deepEqual(errors, [])
  console.log(
    'PASS signed-out production deep link, cached offline reload, local review and independent read, persistent outcome, and reconnect without automatic cloud replay.',
  )
} finally {
  await browser.close()
}
