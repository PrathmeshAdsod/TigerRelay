import assert from 'node:assert/strict'
import axe from 'axe-core'

export async function deployedReaderWalk(
  page,
  origin,
  { liveManifests = false, corruptManifest = false } = {},
) {
  const button = (name) => page.getByRole('button', { name, exact: true })
  async function review() {
    await button('Review case').first().click()
    await page
      .getByRole('combobox', { name: 'Decision', exact: true })
      .selectOption('Record review')
    await page
      .getByLabel('Rationale')
      .fill(
        'Check the deployed upload reader and the named public dependency advisory.',
      )
    await button('Save decision').click()
    await button('Verify against fresh sources').click()
  }
  await page.goto(origin)
  await button('Check PDF reader').click()
  await page
    .getByRole('heading', {
      name: 'Which fix applies to the reader handling uploads?',
    })
    .waitFor()
  if (liveManifests) {
    await page
      .getByText('Compare the two published releases', { exact: true })
      .click()
    await button('Read release manifests').click()
    await page
      .locator('.reader-history [role="status"]')
      .getByText(/React-PDF 7.7.3.*3\.11\.174/)
      .waitFor()
    assert.match(
      await page.locator('.reader-history [role="status"]').innerText(),
      /7\.7\.2.*3\.11\.174/,
    )
  }
  await review()
  await page
    .locator('.verifybox [role="status"]')
    .filter({ hasText: 'Unknown' })
    .waitFor()
  await button('Identify deployed reader').click()
  await page.getByText(/Direct PDF\.js import · /).waitFor()
  await button('Review case').first().waitFor()
  assert.equal(await button('Verify against fresh sources').count(), 0)
  await review()
  await page
    .locator('.verifybox [role="status"]')
    .filter({ hasText: 'Verified' })
    .waitFor()
  await page.reload()
  await page
    .locator('.verifybox [role="status"]')
    .filter({ hasText: 'Verified' })
    .waitFor()
  if (corruptManifest) {
    for (const width of [1440, 768, 390, 320]) {
      await page.setViewportSize({ width, height: 900 })
      assert(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth + 1,
        ),
        'Release investigation overflows at ' + width,
      )
    }
    await page.addScriptTag({ content: axe.source })
    const violations = await page.evaluate(async () =>
      (
        await window.axe.run('main', {
          runOnly: {
            type: 'tag',
            values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'],
          },
        })
      ).violations.map((v) => v.id),
    )
    assert.deepEqual(violations, [], 'Advisory case accessibility')
    await page.setViewportSize({ width: 1280, height: 900 })
    await page.route('**/reader-build.json', async (route) => {
      const response = await route.fetch()
      const manifest = await response.json()
      await route.fulfill({ json: { ...manifest, sha256: '0'.repeat(64) } })
    })
    await button('Verify against fresh sources').click()
    await page
      .getByText('The published build record and the served app disagree.', {
        exact: true,
      })
      .waitFor()
    assert.equal(await button('Verify against fresh sources').count(), 0)
  }
}
