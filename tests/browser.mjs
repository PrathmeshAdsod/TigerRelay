import { chromium } from 'playwright'
import axe from 'axe-core'
import { proofWalk } from './proof-browser.mjs'
import { exposureWalk } from './exposure-browser.mjs'
import { changeWalk } from './change-browser.mjs'
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import {
  mkdtempSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import { unzipSync, strFromU8 } from 'fflate'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { once } from 'node:events'
import { setTimeout as delay } from 'node:timers/promises'
import { createServer } from 'node:net'
const temp = mkdtempSync(join(tmpdir(), 'tigerrelay-browser-')),
  screens = 'docs/screenshots'
mkdirSync(screens, { recursive: true })
const processes = [],
  errors = [],
  outside = [],
  passes = []
let page, browser
async function localServer(installed) {
  const check = createServer()
  check.listen(0, '127.0.0.1')
  await once(check, 'listening')
  const port = check.address().port
  await new Promise((r) => check.close(r))
  const args = installed
    ? ['server/main.ts']
    : [
        'node_modules/vite/bin/vite.js',
        'preview',
        '--host',
        '127.0.0.1',
        '--port',
        String(port),
        '--strictPort',
      ]
  const p = spawn(process.execPath, args, {
    env: {
      ...process.env,
      TIGERRELAY_PORT: String(port),
      TIGERRELAY_DATA_DIR: temp,
    },
    windowsHide: true,
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  processes.push(p)
  let log = ''
  p.stderr.on('data', (v) => (log += v))
  p.stdout.on('data', (v) => (log += v))
  const url = 'http://127.0.0.1:' + port
  for (let n = 0; n < 80; n++) {
    if (p.exitCode !== null) throw Error(log)
    try {
      if ((await fetch(url)).ok) return url
    } catch {}
    await delay(100)
  }
  throw Error('Local server unavailable. ' + log)
}
function pass(label) {
  passes.push(label)
  console.log('PASS ' + label)
}
try {
  const portable = await localServer(false),
    service = await localServer(true)
  browser = await chromium.launch({
    channel: process.env.TIGERRELAY_BROWSER_CHANNEL || 'chrome',
    headless: true,
  })
  console.log('Browser ' + browser.version())
  const ctx = await browser.newContext({
    viewport: { width: 1440, height: 1000 },
  })
  ctx.on('request', (r) => {
    if (
      !r.url().startsWith(portable + '/') &&
      !r.url().startsWith(service + '/') &&
      !r.url().startsWith('blob:')
    )
      outside.push(new URL(r.url()).origin)
  })
  page = await ctx.newPage()
  page.setDefaultTimeout(6000)
  page.on('pageerror', (e) => errors.push(e.message))
  async function audit(label) {
    await page.addScriptTag({ content: axe.source })
    const result = await page.evaluate(async () =>
      window.axe.run(document, {
        runOnly: {
          type: 'tag',
          values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'],
        },
      }),
    )
    assert.deepEqual(
      result.violations.map((v) => [v.id, v.nodes.map((n) => n.target)]),
      [],
      label + ' accessibility',
    )
  }
  const button = (name) => page.getByRole('button', { name, exact: true })
  async function goto(base, path) {
    await page.goto(base + '/#/' + path)
    await page.locator('h1').waitFor()
  }
  async function noOverflow(label) {
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
      label + ' overflows viewport',
    )
  }
  async function shot(name) {
    if (
      process.env.TIGERRELAY_CAPTURE === '1' ||
      process.env.TIGERRELAY_CAPTURE?.split(',').includes(name)
    )
      await page.screenshot({
        path: join(screens, name + '.png'),
        animations: 'disabled',
      })
  }
  await page.goto(portable)
  await page.evaluate(() => document.fonts.ready)
  await page.getByRole('heading', { name: 'Security watch' }).waitFor()
  await audit('home')
  await exposureWalk(browser, portable)
  pass(
    'Connected inventory survives reload, verifies from fresh reads and reopens after the file changes (controlled advisory transport)',
  )
  await shot('landing')
  await changeWalk(browser, portable, {
    capture: process.env.TIGERRELAY_CAPTURE?.includes('change-room'),
    checkFolder: true,
  })
  pass(
    'Independent owner return, cited closure, notice revision, private working folder discovery and live invalidation',
  )
  const proofContext = await browser.newContext()
  const proofPage = await proofContext.newPage()
  proofPage.on('pageerror', (e) => errors.push(e.message))
  await proofWalk(proofPage, portable, async () => {
    if (
      process.env.TIGERRELAY_CAPTURE === '1' ||
      process.env.TIGERRELAY_CAPTURE?.split(',').includes('handoff-desk')
    )
      await proofPage.screenshot({ path: join(screens, 'handoff-desk.png') })
    await proofPage.addScriptTag({ content: axe.source })
    const violations = await proofPage.evaluate(async () =>
      (
        await window.axe.run(document, {
          runOnly: {
            type: 'tag',
            values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'],
          },
        })
      ).violations.map((v) => [v.id, v.nodes.map((n) => n.target)]),
    )
    assert.deepEqual(violations, [])
    await proofPage.setViewportSize({ width: 320, height: 760 })
    assert(
      await proofPage.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    )
    await proofPage.setViewportSize({ width: 1280, height: 800 })
  })
  await proofContext.close()
  const filename = 'dinner-menu.txt',
    proofDir = join(temp, 'proof-desk')
  writeFileSync(
    join(proofDir, 'approved', filename),
    'Dinner menus: matte stock',
  )
  writeFileSync(
    join(proofDir, 'outgoing', filename),
    'Dinner menus: glossy stock',
  )
  const observer = new DatabaseSync(join(temp, 'proof-desk.sqlite'), {
    readOnly: true,
  })
  async function collected(wanted) {
    for (let n = 0; n < 45; n++) {
      const saved = observer.prepare('SELECT data FROM desk WHERE id=1').get()
      if (
        saved &&
        JSON.parse(saved.data).scan?.rows.some(
          (r) => r.name === filename && r.status === wanted,
        )
      )
        return
      await delay(200)
    }
    assert.fail('Background service did not record ' + wanted)
  }
  try {
    await collected('Changed')
    writeFileSync(
      join(proofDir, 'outgoing', filename),
      'Dinner menus: matte stock',
    )
    await collected('Matches')
  } finally {
    observer.close()
  }
  const serviceCtx = await browser.newContext()
  const servicePage = await serviceCtx.newPage()
  await servicePage.goto(service + '/#/proofs')
  await servicePage.getByRole('heading', { name: 'Ready to package' }).waitFor()
  await servicePage.getByText(/Check history \(/).click()
  await servicePage
    .getByText(filename + ' · Changed', { exact: true })
    .waitFor()
  const zipped = servicePage.waitForEvent('download')
  await servicePage
    .getByRole('button', { name: 'Download checked ZIP' })
    .click()
  const received = unzipSync(readFileSync(await (await zipped).path()))
  assert.equal(
    strFromU8(received['files/' + filename]),
    'Dinner menus: matte stock',
  )
  await servicePage.goto(service + '/#/changes')
  const serviceButton = (name) =>
    servicePage.getByRole('button', { name, exact: true })
  await serviceButton('Try the venue change').click()
  await serviceButton('Track materials').click()
  const materials = servicePage.getByRole('dialog')
  await serviceButton('Choose from watched outgoing folder').click()
  await materials.getByLabel(filename, { exact: true }).check()
  await materials
    .getByRole('button', { name: 'Track materials', exact: true })
    .click()
  await servicePage
    .getByRole('button', { name: /Unassigned.*dinner-menu/ })
    .click()
  await servicePage
    .getByText('Dinner menus: matte stock', { exact: true })
    .waitFor()
  writeFileSync(
    join(proofDir, 'outgoing', filename),
    'Dinner menus: satin stock',
  )
  await servicePage
    .getByText('Dinner menus: satin stock', { exact: true })
    .waitFor({ timeout: 25000 })
  await servicePage.reload()
  await servicePage
    .getByRole('button', { name: /Unassigned.*dinner-menu.*v2/ })
    .click()
  await servicePage
    .getByText('Dinner menus: satin stock', { exact: true })
    .waitFor()
  pass(
    'SQLite change room persisted new wording after reading a real edited file in the installed outgoing folder',
  )
  await serviceCtx.close()
  pass(
    'Running installed service collected two external file versions with no service tab open, persisted the exception, and delivered the correct bytes after reopening',
  )
  await goto(portable, 'proofs')
  await audit('handoff desk')
  pass(
    'Real local folder edits, automatic holds, supported private inspections, fresh handoff ZIP and persistent monitoring',
  )
  await goto(portable, '')
  await page.getByRole('link', { name: 'Inspect live case' }).click()
  await page
    .getByRole('heading', { name: 'Regional AI cache policy' })
    .waitFor()
  await page.getByRole('button', { name: 'Capture live response' }).waitFor()
  await shot('release-case')
  await goto(portable, '')
  await page.setViewportSize({ width: 390, height: 844 })
  await shot('overview-mobile')
  await noOverflow('Mobile overview')
  await page.setViewportSize({ width: 1440, height: 1000 })
  await page.goto(portable + '/#/investigate/TR-001')
  await button('Load practice case').click()
  await page
    .getByRole('heading', { name: 'Administrative change', exact: true })
    .waitFor()
  await page.locator('.stop').first().focus()
  await page.keyboard.press('ArrowRight')
  assert.match(
    await page.locator('#evidence-detail').innerText(),
    /I scheduled this maintenance/,
  )
  await audit('investigation')
  await button('TR-001-E01').click()
  assert.match(
    await page.locator('#evidence-detail').innerText(),
    /access review record updated/,
  )
  await button('TR-001-E02').click()
  await shot('investigation')
  await page.locator('.comparison summary').click()
  assert.match(await page.locator('.pairgrid').innerText(), /TR-002/)
  await page.locator('.comparison summary').click()
  pass(
    'Landing, case drill-in, keyboard timeline, paired context and citations',
  )
  await button('Inspect relay').click()
  const dlg = page.getByRole('dialog')
  await dlg.waitFor()
  assert(!(await button('Continue with cloud review').isEnabled()))
  await dlg.locator('summary').click()
  const body = await dlg.locator('pre').innerText()
  assert(!body.includes('scheduled this maintenance'))
  assert(body.includes('TR-001-E01'))
  await audit('relay')
  await dlg.locator('summary').click()
  await shot('relay')
  await page.keyboard.press('Escape')
  pass(
    'Unconfigured relay, exact synthetic preview, private exclusion, modal keyboard close',
  )
  await button('Review case').first().click()
  await page
    .getByRole('combobox', { name: 'Decision', exact: true })
    .selectOption('Record review')
  await page
    .getByLabel('Rationale')
    .fill(
      'Sample operator reviewed the observation. Matching approval is still missing.',
    )
  await button('Save decision').click()
  await page.getByText('Human review recorded', { exact: true }).waitFor()
  assert.match(await page.locator('.decision').innerText(), /Not checked/)
  await button('Read register now').click()
  await page.locator('.decision .pill').filter({ hasText: 'Unknown' }).waitFor()
  await button('Update sample register').click()
  await page.getByText(/Sample register updated\. Read it/).waitFor()
  await button('Read register now').click()
  await page
    .locator('.decision .pill')
    .filter({ hasText: 'Verified' })
    .waitFor()
  await page.reload()
  await page
    .locator('.decision .pill')
    .filter({ hasText: 'Verified' })
    .waitFor()
  pass(
    'IndexedDB review, absent record, separate write/read and refresh persistence',
  )
  await button('Review handoff').click()
  const waitDownload = page.waitForEvent('download')
  await button('Export selected packet').click()
  const file = await waitDownload
  const packet = JSON.parse(readFileSync(await file.path(), 'utf8'))
  await page.keyboard.press('Escape')
  const reviewer = await browser.newContext()
  const peer = await reviewer.newPage()
  await peer.goto(portable + '/#/investigate/TR-001')
  await peer.getByRole('button', { name: 'Load practice case' }).click()
  await peer.getByRole('button', { name: 'Review handoff' }).click()
  await peer.getByLabel('Review file').setInputFiles({
    name: 'packet.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(packet)),
  })
  await peer.getByLabel('Your reviewer label').fill('Second session')
  await peer
    .getByLabel('Response note')
    .fill('Request a dated approval record.')
  const waitResponse = peer.waitForEvent('download')
  await peer.getByRole('button', { name: 'Export response' }).click()
  const response = readFileSync(await (await waitResponse).path())
  await reviewer.close()
  await button('Review handoff').click()
  await page.getByLabel('Review file').setInputFiles({
    name: 'response.json',
    mimeType: 'application/json',
    buffer: response,
  })
  await button('Accept response into case').click()
  await page.getByText('Evidence v2', { exact: true }).waitFor()
  assert.match(await page.locator('.decision').innerText(), /Not checked/)
  pass(
    'Two-session file handoff, unverified reviewer, explicit acceptance and reopened review',
  )
  await goto(portable, 'evidence')
  await button('Import observation').click()
  await page
    .getByLabel('Observation JSON')
    .setInputFiles('public/sample-import.json')
  await dlg.getByRole('button', { name: 'Import observation' }).click()
  await page
    .getByRole('heading', { name: 'Maintenance window updated' })
    .waitFor()
  await button('Inspect relay').click()
  assert.match(
    await dlg.innerText(),
    /Cloud review accepts only curated synthetic records/,
  )
  assert.equal(await button('Continue with cloud review').count(), 0)
  await page.keyboard.press('Escape')
  pass('Bounded private file import has no cloud route')
  await goto(portable, 'watch')
  await page.getByLabel('Search cases').fill('no matching case fixture')
  await page.getByRole('heading', { name: 'No matching cases' }).waitFor()
  await button('Clear filters').click()
  await audit('watch')
  await goto(portable, 'settings')
  await page.getByText('Offline shell ready', { exact: true }).waitFor()
  await ctx.setOffline(true)
  await page.reload()
  await page.getByRole('heading', { name: 'Workspace settings' }).waitFor()
  await goto(portable, 'investigate/TR-001')
  await page.getByText('Evidence v2', { exact: true }).waitFor()
  await button('Add private annotation').click()
  await page
    .getByLabel('Private annotation', { exact: true })
    .fill('Offline local annotation')
  await button('Save annotation').click()
  await page.getByText('Evidence v3', { exact: true }).waitFor()
  await ctx.setOffline(false)
  pass('Prepared shell reload and local case edits offline, then reconnect')
  for (const width of [1440, 1024, 390, 320]) {
    await page.setViewportSize({ width, height: width >= 1024 ? 900 : 840 })
    for (const route of [
      '',
      'watch',
      'proofs',
      'investigate/DEP-001',
      'investigate/TR-001',
      'evidence',
      'connections',
      'settings',
    ]) {
      await goto(portable, route)
      await noOverflow(width + ' ' + route)
      if (width === 390 && route === 'investigate/TR-001') {
        await shot('mobile')
        await audit('mobile case')
      }
    }
    if (width === 320) {
      await button('Open navigation').click()
      await page.getByRole('link', { name: 'Case queue', exact: true }).click()
      await page
        .getByRole('heading', { name: 'What needs your attention?' })
        .waitFor()
    }
  }
  pass(
    'All workspace views, including the desk and investigation cases, fit four widths; compact menu navigates',
  )
  await page.setViewportSize({ width: 1440, height: 900 })
  await goto(portable, 'connections')
  await page.getByLabel(/Browse all synthetic cases/).selectOption('TR-046')
  await button('Open sample').click()
  await page.getByText('TR-046', { exact: true }).first().waitFor()
  await goto(portable, 'settings')
  await button('Delete TR-046').click()
  await button('Keep data').click()
  await button('Delete TR-046').click()
  await button('Delete case').click()
  assert.equal(
    await page.getByText('TR-046 · Sample library', { exact: true }).count(),
    0,
  )
  await goto(portable, 'settings')
  await button('Reset workspace').click()
  await dlg.getByRole('button', { name: 'Reset workspace' }).click()
  await page
    .getByRole('heading', { name: 'What needs your attention?' })
    .waitFor()
  assert.equal(await page.locator('.caserow').count(), 1)
  pass(
    'Open a catalog case, cancel and confirm deletion, restore initial workspace',
  )
  await page.setViewportSize({ width: 1440, height: 900 })
  await goto(service, 'connections')
  await page.getByText('Reporting', { exact: true }).waitFor()
  await button('Produce sample event').click()
  await page.getByText(/Collected event \d+\. Open Watch/).waitFor()
  await goto(service, 'watch')
  await page.getByLabel('Include practice cases').check()
  assert(
    (await page
      .getByText('Sandbox review register', { exact: true })
      .count()) === 1,
  )
  pass(
    'Installed profile, genuine SQLite journal write and independent collector ingestion',
  )
  await page.goto(service + '/#/investigate/TR-043')
  await button('Load practice case').click()
  await button('Review case').first().click()
  await page
    .getByRole('combobox', { name: 'Decision', exact: true })
    .selectOption('Record review')
  await page.getByLabel('Rationale').fill('The source is unavailable.')
  await button('Save decision').click()
  await button('Read register now').click()
  await page
    .locator('.decision .pill')
    .filter({ hasText: 'Unavailable' })
    .waitFor()
  pass('Installed source unavailable stays unresolved after a human decision')
  const unauth = await fetch(service + '/api/workspace')
  assert.equal(unauth.status, 403)
  const foreign = await fetch(service + '/api/health', {
    headers: { Origin: portable },
  })
  assert.equal(foreign.status, 403)
  pass('Installed API enforces its origin and per-process access boundary')
  await goto(portable, '')
  await button('Open synthetic AWS case →').click()
  const comparison = page.getByRole('region', { name: 'Approval comparison' })
  await comparison.getByRole('heading', { name: 'Scope mismatch' }).waitFor()
  await shot('access-review')
  await comparison.getByLabel('Differences only').check()
  assert.equal(await comparison.locator('.access-row').count(), 1)
  await button('Cloud-visible evidence').click()
  await comparison
    .getByRole('heading', { name: 'Can this record establish approval?' })
    .waitFor()
  await button('Full local case').click()
  await button('Prepare a decision').click()
  await button('Draft request from evidence').click()
  assert.match(await page.getByLabel('Rationale').inputValue(), /CHG-1842/)
  await button('Save decision').click()
  await button('Receive the follow-up ticket (synthetic) →').click()
  await comparison
    .getByRole('heading', { name: 'Outside approval window' })
    .waitFor()
  await audit('access review')
  await page.setViewportSize({ width: 320, height: 800 })
  await noOverflow('Access comparison at 320')
  await goto(portable, '')
  await button('Compare AWS files').click()
  const attach = {
    eventID: 'bb1e1a91-a6b4-4ea3-89ca-ed96ca31e9ae',
    eventSource: 'iam.amazonaws.com',
    eventName: 'AttachRolePolicy',
    recipientAccountId: '111122223333',
    eventTime: '2026-11-27T08:41:00Z',
    requestParameters: {
      roleName: 'quarterly-review',
      policyArn: 'arn:aws:iam::aws:policy/ReadOnlyAccess',
    },
  }
  const jsonAttachment = (o) => ({
    name: 'review.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(o)),
  })
  await page
    .getByLabel('CloudTrail log (.json)')
    .setInputFiles(jsonAttachment({ Records: [attach] }))
  await button('Save private comparison').click()
  await comparison
    .getByRole('heading', { name: 'No ticket supplied' })
    .waitFor()
  await button('Inspect AI evidence').click()
  assert.equal(await button('Continue with cloud review').count(), 0)
  await button('Close dialog').click()
  await button('Compare a new ticket →').click()
  await page.getByLabel('New approval ticket (.json)').setInputFiles(
    jsonAttachment({
      id: 'APP-73',
      account: attach.recipientAccountId,
      role: attach.requestParameters.roleName,
      policy: attach.requestParameters.policyArn,
      status: 'approved',
      approvedAt: '2026-11-27T08:00:00Z',
      expiresAt: '2026-11-27T10:00:00Z',
    }),
  )
  await button('Save private comparison').click()
  await comparison
    .getByRole('heading', { name: 'Supplied fields match' })
    .waitFor()
  await page.reload()
  await comparison
    .getByRole('heading', { name: 'Supplied fields match' })
    .waitFor()
  pass(
    'Access mismatch, late approval, private file import and new ticket persisted; no cloud control for real records',
  )
  await page.setViewportSize({ width: 1440, height: 980 })
  for (const [audience, expected] of [
    ['Creative work', '₹1,499'],
    ['Family plans', '5:30 PM'],
    ['Customer support', '$40.00'],
  ]) {
    await goto(portable, 'tools')
    await button(audience).click()
    await button('Open example').click()
    const board = page.getByRole('region', { name: 'Source comparison' })
    await board.getByText('Different values', { exact: true }).waitFor()
    assert((await board.innerText()).includes(expected))
    await button('Record next step').click()
    await button('Draft a question from these sources').click()
    assert((await page.getByLabel('Rationale').inputValue()).includes(expected))
    await button('Save decision').click()
    await button('Reveal follow-up source').click()
    await board.getByText('Same values', { exact: true }).first().waitFor()
    assert.equal(
      await board.getByText('Different values', { exact: true }).count(),
      0,
    )
  }
  pass(
    'Three different audiences reviewed, requested evidence and compared a later source',
  )
  await goto(portable, 'tools')
  await button('Start with my evidence').click()
  await page
    .getByLabel('What do you need to find out?')
    .fill('Which delivery fee did we agree?')
  const mediaPage = await browser.newPage({
    viewport: { width: 850, height: 130 },
  })
  await mediaPage.setContent(
    '<p style="font:32px Arial">Written quote. Delivery fee is $17.</p>',
  )
  const pdf = await mediaPage.pdf()
  await mediaPage.setContent(
    '<p style="font:36px Arial">Receipt: delivery fee is $29.</p>',
  )
  const png = await mediaPage.screenshot()
  await mediaPage.close()
  await page.getByLabel('Read source 1 file').setInputFiles({
    name: 'quote.pdf',
    mimeType: 'application/pdf',
    buffer: pdf,
  })
  await page
    .getByRole('status')
    .filter({ hasText: 'Extracted embedded text' })
    .waitFor({ timeout: 45000 })
  assert(
    (await page.getByLabel('Source 1 excerpt').inputValue()).includes('$17'),
  )
  await button('Add another source').click()
  await page
    .getByLabel('Read source 2 file')
    .setInputFiles({ name: 'receipt.png', mimeType: 'image/png', buffer: png })
  await page
    .getByRole('status')
    .filter({ hasText: 'Read with English OCR' })
    .waitFor({ timeout: 90000 })
  assert(
    (await page.getByLabel('Source 2 excerpt').inputValue()).includes('$29'),
  )
  await button('Open my case').click()
  const privateBoard = page.getByRole('region', { name: 'Source comparison' })
  await privateBoard.getByText('Different values', { exact: true }).waitFor()
  await page.getByText('Compare specific wording', { exact: true }).click()
  await page.getByLabel('Detail to track').fill('Delivery terms')
  await page.getByLabel('Passage from quote.pdf').fill('Delivery fee')
  await page.getByLabel('Passage from receipt.png').fill('delivery fee')
  await button('Pin both passages').click()
  await privateBoard.getByRole('heading', { name: 'Delivery terms' }).waitFor()
  await page.evaluate(() => window.scrollTo(0, 0))
  await shot('source-review')
  await audit('general source comparison')
  await button('Inspect AI evidence').click()
  assert.equal(await button('Continue with cloud review').count(), 0)
  await button('Close dialog').click()
  await page.setViewportSize({ width: 320, height: 800 })
  await noOverflow('Private source review at 320px')
  await ctx.setOffline(true)
  await page.reload()
  await privateBoard.getByText('Different values', { exact: true }).waitFor()
  await button('Add evidence').click()
  await page.getByLabel('Read source 1 file').setInputFiles({
    name: 'follow-up.png',
    mimeType: 'image/png',
    buffer: png,
  })
  await page
    .getByRole('status')
    .filter({ hasText: 'Read with English OCR' })
    .waitFor({ timeout: 90000 })
  await page.getByLabel('Source 1 excerpt').fill('Final delivery fee is $17.')
  await button('Save source').click()
  await privateBoard.getByText('Same values', { exact: true }).waitFor()
  await ctx.setOffline(false)
  pass(
    'Fresh PDF and screenshot read locally, corrected text accepted offline, persisted case, no real-data cloud route',
  )
  assert.deepEqual(errors, [])
  assert.deepEqual(outside, [])
  pass(
    'No browser exceptions or off-origin page requests observed in manual flow',
  )
  console.log(passes.length + ' browser groups passed')
} catch (error) {
  console.error(await page?.locator('body').ariaSnapshot())
  throw error
} finally {
  await browser?.close()
  for (const p of processes) {
    if (p.exitCode === null) {
      const completed = once(p, 'exit')
      p.kill()
      await completed
    }
  }
  rmSync(temp, { recursive: true, force: true })
}
