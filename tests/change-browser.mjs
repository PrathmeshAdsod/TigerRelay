import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import axe from 'axe-core'

export async function changeWalk(
  browser,
  origin,
  { capture = false, checkFolder = false } = {},
) {
  const coordinator = await browser.newContext(),
    owner = await browser.newContext()
  const errors = [],
    generations = []
  for (const c of [coordinator, owner]) {
    c.on('page', (p) => p.on('pageerror', (e) => errors.push(e.message)))
    c.on('request', (r) => {
      if (r.url().includes(':generateContent')) generations.push(r.url())
    })
  }
  const page = await coordinator.newPage(),
    recipient = await owner.newPage()
  const button = (label, p = page) =>
    p.getByRole('button', { name: label, exact: true })
  const upload = (name, buffer) => ({
    name,
    mimeType: 'application/json',
    buffer,
  })
  async function contents(p, caption) {
    const [download] = await Promise.all([
      p.waitForEvent('download'),
      button(caption, p).click(),
    ])
    return await readFile(await download.path())
  }
  async function decide(why, exception = false) {
    await button('Review wording').click()
    if (exception) {
      await page.getByLabel('Review decision').selectOption('Exception')
      await page
        .getByLabel('Supporting words from the notice')
        .selectOption('Keep vendor unloading at North Hall.')
    }
    await page.getByLabel('Reason', { exact: true }).fill(why)
    await button('Save evidence-linked decision').click()
    await page.getByRole('dialog').waitFor({ state: 'hidden' })
  }
  try {
    await page.goto(origin + '/#/changes')
    await button('Open historical replay').click()
    await page
      .getByRole('heading', { name: 'Move commencement indoors' })
      .waitFor()
    assert.match(
      await page
        .getByRole('link', { name: 'Read original publication' })
        .getAttribute('href'),
      /Campus-Memo-for-May-7/,
    )
    await page
      .getByRole('button', { name: /Unassigned.*Graduate assembly/ })
      .click()
    assert.equal(await button('Compare cloud view').count(), 0)
    await button('Review wording').click()
    await page
      .getByLabel('Review decision')
      .selectOption('Confirmed by passage')
    await page.getByLabel('Supporting words from the notice').selectOption({
      label: 'Graduates assemble separately in Darby Gym at 9:30 a.m.',
    })
    await page
      .getByLabel('Supporting words from this material')
      .fill('in Darby Gym')
    await page
      .getByLabel('Reason', { exact: true })
      .fill('Graduate assembly is a separate stop before the ceremony.')
    await button('Save evidence-linked decision').click()
    await page
      .getByText('Confirmed by passage · Unassigned', { exact: true })
      .waitFor()
    await page.goto(origin + '/#/changes')
    await button('Try the venue change').click()
    await page
      .getByRole('heading', { name: 'Move attendee check-in' })
      .waitFor()
    assert(!(await button('Close this change').isEnabled()))
    if (capture)
      await page.screenshot({
        path: 'docs/screenshots/change-room.png',
        fullPage: true,
      })
    await page.addScriptTag({ content: axe.source })
    const violations = await page.evaluate(async () =>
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
    await page.setViewportSize({ width: 320, height: 780 })
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    )
    await page.setViewportSize({ width: 1280, height: 840 })
    await button('Request correction').click()
    await page
      .getByLabel('Instructions the owner will receive')
      .fill('Update attendee badge pickup to River Room.')
    await button('Create owner request').click()
    const request = await contents(page, 'Download owner request')
    assert(!request.includes('Keep vendor unloading'))
    await recipient.goto(origin + '/#/changes/respond')
    await recipient
      .getByLabel('Owner request file')
      .setInputFiles(upload('request.json', request))
    await recipient
      .getByLabel('Revised text to return')
      .fill('Collect your attendee badge at River Room.')
    const response = await contents(recipient, 'Download correction return')
    await button('Receive correction').click()
    await page
      .getByLabel('Returned correction file')
      .setInputFiles(upload('return.json', response))
    await button('Accept as new version').click()
    await page
      .getByText('Collect your attendee badge at River Room.', { exact: true })
      .waitFor()
    await decide('The invitation directs attendees to River Room.')
    await page
      .getByRole('button', { name: /Floor lead.*Volunteer run sheet/ })
      .click()
    await decide('Volunteer instructions direct arrivals to River Room.')
    await page
      .getByRole('button', { name: /Vendor liaison.*Supplier instructions/ })
      .click()
    await decide('Unloading is explicitly excluded from the move.', true)
    await button('Close this change').click()
    await page.getByRole('heading', { name: 'Change closed' }).waitFor()
    const record = (await contents(page, 'Download change record')).toString()
    assert.match(record, /Attendee invitation v2 · Communications · Confirmed/)
    assert.match(record, /Keep vendor unloading at North Hall/)
    await page.reload()
    await page.getByRole('heading', { name: 'Change closed' }).waitFor()
    await button('Revise notice').click()
    await page
      .getByLabel('Change notice', { exact: true })
      .fill(
        'Move check-in from North Hall to River Room. All suppliers now use River Room too.',
      )
    await button('Save revised notice').click()
    await page.getByText('In progress', { exact: true }).waitFor()
    assert(!(await button('Close this change').isEnabled()))

    if (checkFolder) {
      // Use real origin-private files behind the directory picker to exercise discovery
      // and the actual FileSystemDirectoryHandle reads. Only picker selection is substituted.
      await page.evaluate(async () => {
        const folder = await (
          await navigator.storage.getDirectory()
        ).getDirectoryHandle('production-fixtures', { create: true })
        for (const [name, text] of [
          ['menu.md', 'Print the menu on matte stock.'],
          ['sample.txt', 'Keep swatches on matte stock.'],
          ['crew.txt', 'Arrive at noon.'],
        ]) {
          const w = await (
            await folder.getFileHandle(name, { create: true })
          ).createWritable()
          await w.write(text)
          await w.close()
        }
        window.showDirectoryPicker = async () => folder
      })
      await page
        .getByRole('link', { name: 'Change rooms', exact: true })
        .last()
        .click()
      await button('Start a change').click()
      for (const [label, value] of [
        ['Change name', 'Printer stock change'],
        ['Source of the decision', 'Production manager'],
        [
          'Change notice',
          'Switch menus from matte to satin. Samples stay matte.',
        ],
        ['Previous wording', 'matte'],
        ['New wording', 'satin'],
      ])
        await page.getByLabel(label, { exact: true }).fill(value)
      await button('Create change room').click()
      await page
        .getByRole('heading', { name: 'Printer stock change' })
        .waitFor()
      await button('Track materials').click()
      const dialog = page.getByRole('dialog')
      await button('Find affected files in a working folder').click()
      await dialog.getByText(/Checked 3 supported documents/).waitFor()
      assert(await dialog.getByLabel(/menu.md/).isChecked())
      assert(await dialog.getByLabel(/sample.txt/).isChecked())
      assert(!(await dialog.getByLabel(/crew.txt/).isChecked()))
      await page.getByLabel('Responsible person or team').fill('Printer')
      await dialog
        .getByRole('button', { name: 'Track materials', exact: true })
        .click()
      await page.getByRole('button', { name: /Printer.*menu.md/ }).click()
      await page.evaluate(async () => {
        const folder = await (
          await navigator.storage.getDirectory()
        ).getDirectoryHandle('production-fixtures')
        const w = await (await folder.getFileHandle('menu.md')).createWritable()
        await w.write('Print the menu on satin stock.')
        await w.close()
      })
      await page
        .getByText('Print the menu on satin stock.', { exact: true })
        .waitFor({ timeout: 25000 })
      await decide('The printer changed the menu stock.')
      await page.getByRole('button', { name: /Printer.*sample.txt/ }).click()
      await button('Review wording').click()
      await page.getByLabel('Review decision').selectOption('Exception')
      await page
        .getByLabel('Supporting words from the notice')
        .selectOption('Samples stay matte.')
      await page
        .getByLabel('Reason', { exact: true })
        .fill('The sample is excluded.')
      await button('Save evidence-linked decision').click()
      await button('Close this change').click()
      await page.getByRole('heading', { name: 'Change closed' }).waitFor()
      await page.getByRole('button', { name: /Printer.*menu.md/ }).click()
      const lateDownloads = []
      page.on('download', (d) => lateDownloads.push(d.suggestedFilename()))
      await page.evaluate(async () => {
        const folder = await (
          await navigator.storage.getDirectory()
        ).getDirectoryHandle('production-fixtures')
        await folder.removeEntry('menu.md')
      })
      if (await button('Download change record').count())
        await button('Download change record')
          .click({ timeout: 1800 })
          .catch((e) => {
            if (!e.message.includes('Timeout')) throw e
          })
      await page
        .getByText('Source missing', { exact: true })
        .waitFor({ timeout: 25000 })
      assert(!(await button('Review wording').isEnabled()))
      assert.deepEqual(lateDownloads, [])
      assert(await page.getByText('In progress', { exact: true }).isVisible())
    }
    assert.deepEqual(errors, [])
    assert.deepEqual(generations, [])
  } catch (error) {
    console.error(await page.locator('body').ariaSnapshot())
    throw error
  } finally {
    await owner.close()
    await coordinator.close()
  }
}
