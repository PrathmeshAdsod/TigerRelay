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
  await page.getByRole('link', { name: 'Inspect live case' }).click()
  await page
    .getByRole('heading', { name: 'Regional AI cache policy' })
    .waitFor()
  const headRead = () =>
    page.waitForResponse(
      (r) => r.url() === region && r.request().method() === 'HEAD',
    )
  const firstRead = headRead()
  await button('Capture live response').click()
  const measured = await firstRead
  assert.equal(measured.status(), 200)
  assert.match(await measured.headerValue('cache-control'), /no-store/)
  await text('Evidence v2').waitFor()
  assert.match(await page.locator('#evidence-detail').innerText(), /HTTP 200/)
  console.log(
    'PASS signed-out first-party production case and fresh Hosting response.',
  )
  await button('Inspect relay').click()
  assert.equal(await button('Continue with cloud review').count(), 0)
  await button('Close dialog').click()
  await open('')
  await button('Investigate example').click()
  await page.getByRole('heading', { name: 'Scope mismatch' }).first().waitFor()
  await button('Cloud-visible evidence').click()
  await page
    .getByRole('heading', { name: 'Can this record establish approval?' })
    .waitFor()
  await button('Full local case').click()
  if (liveCloud) {
    await button('Inspect relay').click()
    await dialog.locator('summary').click()
    const approved = JSON.parse(await dialog.locator('pre').innerText())
    for (const excluded of [
      'CHG-1842',
      'billing-export-stage',
      'maintenance window',
      'AR-1842-N00',
    ])
      assert(!JSON.stringify(approved).includes(excluded))
    assert(JSON.stringify(approved).includes('AR-1842-E01'))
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
      .getByRole('button', { name: 'AR-1842-E01', exact: true })
      .waitFor()
    assert.equal(
      await page.locator('.decision .pill').innerText(),
      'Not checked',
    )
    console.log(
      'Synthetic cloud interpretation: ' +
        (await displayed.innerText())
          .split('\n')
          .slice(0, 7)
          .join(' ')
          .slice(0, 650),
    )
    console.log(
      'PASS AR-1842: one attested synthetic generation matched the approved body; SDK in_cloud; E01 cited. Click to saved result: ' +
        elapsed +
        ' ms.',
    )
  }
  await button('Prepare a decision').click()
  await button('Draft request from evidence').click()
  assert.match(
    await page.getByLabel('Rationale').inputValue(),
    /billing-export-prod/,
  )
  await button('Save decision').click()
  await button('Receive the follow-up ticket (synthetic) →').click()
  await page
    .getByRole('heading', { name: 'Outside approval window' })
    .first()
    .waitFor()
  await text('Evidence v2').waitFor()
  console.log(
    'PASS scope mismatch, cited human request, later ticket and reopened decision.',
  )
  await open('settings')
  await text('Offline shell ready').waitFor()
  await context.setOffline(true)
  await page.reload()
  await page.getByRole('heading', { name: 'Workspace settings' }).waitFor()
  await open('investigate/DEP-001')
  await button('Add private annotation').click()
  await page
    .getByLabel('Private annotation', { exact: true })
    .fill('Review the local evidence while disconnected.')
  await button('Save annotation').click()
  await text('Evidence v3').waitFor()
  await button('Inspect relay').click()
  const beforeOffline = generations.length
  assert.equal(await button('Continue with cloud review').count(), 0)
  await button('Close dialog').click()
  await button('Review case').first().click()
  await page
    .getByRole('combobox', { name: 'Decision', exact: true })
    .selectOption('Record review')
  await page
    .getByLabel('Rationale')
    .fill(
      'Reviewing the committed policy against the public response seen on this device.',
    )
  await button('Save decision').click()
  const state = page.locator('.decision .pill')
  await button('Check live policy').click()
  await state.filter({ hasText: 'Unavailable' }).waitFor()
  await context.setOffline(false)
  await page.reload()
  await state.filter({ hasText: 'Unavailable' }).waitFor()
  const finalRead = headRead()
  await button('Check live policy').click()
  assert.equal((await finalRead).status(), 200)
  await state.filter({ hasText: 'Verified' }).waitFor()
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
