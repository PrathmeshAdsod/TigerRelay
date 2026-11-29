// Production acceptance on the project's public origin, using a disposable browser profile.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { proofWalk } from './proof-browser.mjs'
import { changeWalk } from './change-browser.mjs'
import { deployedReaderWalk } from './deployed-reader-browser.mjs'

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
  await deployedReaderWalk(page, origin, { liveManifests: true })
  console.log(
    'PASS real release manifests, deployment gap, verified reader bytes and persisted human review.',
  )
  await changeWalk(browser, origin, { checkFolder: true })
  console.log(
    'PASS signed-out two-profile change room and linked working folder lifecycle.',
  )
  const proofContext = await browser.newContext()
  const proofPage = await proofContext.newPage()
  proofPage.on('pageerror', (e) => errors.push(e.name))
  await proofWalk(proofPage, origin)
  await proofContext.close()
  console.log(
    'PASS signed-out monitored handoff, fresh ZIP and receipt, late-edit hold, private case and reload.',
  )
  await open('')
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
  await button('Open synthetic AWS case →').click()
  await page.getByRole('heading', { name: 'Scope mismatch' }).first().waitFor()
  await button('Cloud-visible evidence').click()
  await page
    .getByRole('heading', { name: 'Can this record establish approval?' })
    .waitFor()
  await button('Full local case').click()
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
  await open('investigate/ST-OFFER')
  await button('Open example').click()
  const board = page.getByRole('region', { name: 'Source comparison' })
  await board.getByText('Different values', { exact: true }).waitFor()
  if (liveCloud) {
    await button('Inspect relay').click()
    await dialog.locator('summary').click()
    const approved = JSON.parse(await dialog.locator('pre').innerText())
    for (const excluded of [
      'Client approval',
      '₹999',
      'Revised flyer proof',
      'ST-OFFER-S1',
    ])
      assert(!JSON.stringify(approved).includes(excluded))
    assert(JSON.stringify(approved).includes('ST-OFFER-S2'))
    assert.equal(generations.length, 0)
    await page.getByLabel('I approve this exact synthetic request.').check()
    const started = Date.now()
    await button('Continue with cloud review').click()
    const feedback = dialog.locator('.feedback')
    await feedback
      .filter({ hasText: /^(?!Waiting for the cloud response).+/ })
      .waitFor({ timeout: 75000 })
    assert.equal(
      await feedback.innerText(),
      'Validated interpretation saved to the case file.',
    )
    const elapsed = Date.now() - started
    assert.equal(generations.length, 1)
    assert.deepEqual(generations[0].postDataJSON(), approved)
    assert(await generations[0].headerValue('x-firebase-appcheck'))
    await button('Close dialog').click()
    const displayed = page.locator('section.section').filter({
      has: text('cloud interpretation · SDK source in_cloud · v1'),
    })
    await displayed
      .getByRole('button', { name: 'ST-OFFER-S2', exact: true })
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
      'PASS ST-OFFER: one attested synthetic generation matched the approved body; SDK in_cloud; E01 cited. Click to saved result: ' +
        elapsed +
        ' ms.',
    )
  }
  await button('Record next step').click()
  await button('Draft a question from these sources').click()
  assert((await page.getByLabel('Rationale').inputValue()).includes('₹1,499'))
  await button('Save decision').click()
  await button('Reveal follow-up source').click()
  await board.getByText('Same values', { exact: true }).first().waitFor()
  await open('')
  const beforePrivate = generations.length
  const privateQuestion = 'Which access level did the security owner approve?'
  await button('Start with my evidence').click()
  await page.getByLabel('What do you need to find out?').fill(privateQuestion)
  const assetPage = await browser.newPage({
    viewport: { width: 850, height: 140 },
  })
  await assetPage.setContent(
    '<p style="font:34px Arial">Owner approved viewer access until 14:00.</p>',
  )
  const pdf = await assetPage.pdf()
  await assetPage.setContent(
    '<p style="font:34px Arial">Audit log shows editor access at 15:00.</p>',
  )
  const png = await assetPage.screenshot()
  await assetPage.close()
  await page.getByLabel('Read source 1 file').setInputFiles({
    name: 'notice.pdf',
    mimeType: 'application/pdf',
    buffer: pdf,
  })
  await page
    .getByRole('status')
    .filter({ hasText: 'Extracted embedded text' })
    .waitFor({ timeout: 45000 })
  await button('Add another source').click()
  await page
    .getByLabel('Read source 2 file')
    .setInputFiles({ name: 'sign.png', mimeType: 'image/png', buffer: png })
  await page
    .getByRole('status')
    .filter({ hasText: 'Read with English OCR' })
    .waitFor({ timeout: 90000 })
  assert(
    (await page.getByLabel('Source 2 excerpt').inputValue()).includes(
      'editor access',
    ),
  )
  await button('Open my case').click()
  await page.getByText('Compare specific wording', { exact: true }).click()
  await page.getByLabel('Detail to track').fill('Access level')
  await page.getByLabel('Passage from notice.pdf').fill('viewer access')
  await page.getByLabel('Passage from sign.png').fill('editor access')
  await button('Pin both passages').click()
  await board.getByRole('heading', { name: 'Access level' }).waitFor()
  await button('Inspect AI evidence').click()
  assert.equal(await button('Continue with cloud review').count(), 0)
  await button('Close dialog').click()
  await button('Record next step').click()
  await page
    .getByLabel('Rationale')
    .fill('Request a fresh role export from the owner.')
  await button('Save decision').click()
  await dialog.waitFor({ state: 'hidden' })
  const caseUrl = page.url()
  await open('')
  await page.reload()
  const ownCase = page
    .locator('.watch-case')
    .filter({ hasText: privateQuestion })
  await ownCase.getByText('Private sources · Awaiting evidence').waitFor()
  await ownCase.click()
  assert.equal(page.url(), caseUrl)
  await board.getByRole('heading', { name: 'Access level' }).waitFor()
  assert.equal(generations.length, beforePrivate)
  console.log(
    'PASS signed-out private investigation from Security Watch: PDF and screenshot OCR, pinned quotes, human decision, persisted case reopened from Watch, no cloud generation.',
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
