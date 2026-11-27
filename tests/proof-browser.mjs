import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { strFromU8, unzipSync } from 'fflate'
export async function proofWalk(page, base, inspect) {
  const button = (name) => page.getByRole('button', { name, exact: true })
  const heading = (name) => page.getByRole('heading', { name, exact: true })
  await page.goto(base + '/#/proofs')
  await button('Try a practice handoff').click()
  await heading('Handoff held').waitFor()
  if (inspect) await inspect()
  assert.equal(await button('Download checked ZIP').isEnabled(), false)
  await button('Inspect changed copies').click()
  await page.getByRole('region', { name: 'Source comparison' }).waitFor()
  assert.match(
    await page.getByRole('region', { name: 'Source comparison' }).innerText(),
    /₹1,499/,
  )
  await page.goto(base + '/#/proofs')
  await heading('Handoff held').waitFor()
  await button('Save corrected flyer').click()
  await heading('Ready to package').waitFor({ timeout: 12000 })
  const dl = page.waitForEvent('download')
  await button('Download checked ZIP').click()
  const archive = unzipSync(await readFile(await (await dl).path()))
  assert.match(strFromU8(archive['files/workshop-flyer.txt']), /₹999/)
  assert.equal(JSON.parse(strFromU8(archive['receipt.json'])).files.length, 2)
  await page.evaluate(async () => {
    const root = await navigator.storage.getDirectory(),
      job = await root.getDirectoryHandle('tigerrelay-proof-demo-v1')
    const dir = await job.getDirectoryHandle('outgoing'),
      file = await dir.getFileHandle('workshop-flyer.txt')
    const w = await file.createWritable()
    await w.write('Independent late edit.')
    await w.close()
  })
  if (await button('Download checked ZIP').isEnabled()) {
    await button('Download checked ZIP').click()
    await page
      .getByText('Handoff held. A fresh read found missing or changed files.', {
        exact: true,
      })
      .waitFor()
  }
  await heading('Handoff held').waitFor({ timeout: 12000 })
  await page.reload()
  await heading('Handoff held').waitFor()
  await button('Inspect changed copies').click()
  await page.getByRole('region', { name: 'Source comparison' }).waitFor()
  await button('Inspect AI evidence').click()
  assert.equal(await button('Continue with cloud review').count(), 0)
  await page
    .getByText('This case stays on this device.', { exact: false })
    .waitFor()
  await button('Close dialog').click()
  await page.goto(base + '/#/proofs')
  await button('Disconnect folder').click()
  await heading('Watch a handoff folder').waitFor()
}
