import { chromium } from 'playwright'
import { pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'
import fs from 'node:fs'

fs.mkdirSync('.playwright', { recursive: true })
const browser = await chromium.launch({
  headless: true,
  ...(process.platform === 'win32' ? { channel: 'msedge' } : {}),
})
try {
  const page = await browser.newPage({ viewport: { width: 1024, height: 900 } })
  await page.goto(pathToFileURL('docs/3d/index.html').href)
  assert.equal(await page.locator('img').count(), 41)
  assert.deepEqual(
    await page
      .locator('img')
      .evaluateAll((imgs) => imgs.filter((img) => !img.naturalWidth).map((img) => img.src)),
    [],
  )
  for (const [i, lab] of [
    'Hardware Assembly',
    'PC Disassembly',
    'LAN Crimping',
    'Network Installation',
  ].entries()) {
    await page.getByRole('button', { name: lab, exact: true }).click()
    const count = await page.locator('article:visible').count()
    assert.ok(count >= 4)
    await page.locator('main').screenshot({ path: '.playwright/review' + i + '.png' })
  }
  console.log('All 41 screenshots loaded. Four comparison sheets ready for visual inspection.')
} finally {
  await browser.close()
}
