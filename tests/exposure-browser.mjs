import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { deployedReaderWalk } from './deployed-reader-browser.mjs'

export async function exposureWalk(browser, origin) {
  const context = await browser.newContext()
  const api = 'https://api.github.com/advisories/GHSA-wgrm-67xf-hhpq'
  const requests = []
  await context.route(api, async (route) => {
    requests.push([route.request().method(), route.request().postData()])
    await route.fulfill({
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
  })
  // Substitute only the OS picker. Chrome supplies the actual, persistent file handle.
  await context.addInitScript(() => {
    window.showOpenFilePicker = async () => {
      const root = await navigator.storage.getDirectory()
      return [await root.getFileHandle('package-lock.json')]
    }
  })
  const page = await context.newPage()
  const button = (name) => page.getByRole('button', { name, exact: true })
  async function writeLock(content) {
    await page.evaluate(async (data) => {
      const handle = await (
        await navigator.storage.getDirectory()
      ).getFileHandle('package-lock.json', { create: true })
      const writer = await handle.createWritable()
      await writer.write(data)
      await writer.close()
    }, content)
  }
  try {
    await page.goto(origin)
    await writeLock(readFileSync('package-lock.json', 'utf8'))
    await button('Check my project’s lockfile').click()
    await page
      .getByRole('heading', { name: 'Your project’s PDF reader' })
      .waitFor()
    await page
      .getByRole('heading', { name: 'Outside the affected range' })
      .first()
      .waitFor()
    await button('Review case').first().click()
    await page
      .getByRole('combobox', { name: 'Decision', exact: true })
      .selectOption('Record review')
    await page
      .getByLabel('Rationale')
      .fill('Review only the selected project inventory.')
    await button('Save decision').click()
    await button('Verify against fresh sources').waitFor()
    await page.reload()
    await button('Verify against fresh sources').click()
    await page
      .locator('.verifybox [role="status"]')
      .filter({ hasText: 'Verified' })
      .waitFor()
    const version = '4.1.392'
    await writeLock(
      JSON.stringify({
        lockfileVersion: 3,
        packages: {
          'node_modules/pdfjs-dist': {
            version,
            resolved:
              'https://registry.npmjs.org/pdfjs-dist/-/pdfjs-dist-' +
              version +
              '.tgz',
          },
        },
      }),
    )
    await button('Verify against fresh sources').click()
    await page
      .getByRole('heading', { name: 'Affected version found' })
      .first()
      .waitFor()
    assert.equal(await button('Verify against fresh sources').count(), 0)
    await page.goto(origin)
    await page.getByRole('link', { name: 'Continue investigation' }).click()
    await page
      .getByRole('heading', { name: 'Affected version found' })
      .first()
      .waitFor()
    assert.equal(requests.length, 3)
    assert(
      requests.every(([method, body]) => method === 'GET' && body === null),
    )
    await deployedReaderWalk(page, origin, { corruptManifest: true })
    console.log(
      'PASS unchanged dependency inventory held without deployment evidence; fresh digest verified; altered evidence reopened the case.',
    )
  } catch (error) {
    console.error(await page.locator('body').ariaSnapshot())
    throw error
  } finally {
    await context.close()
  }
}
