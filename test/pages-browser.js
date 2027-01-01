import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { preview } from 'vite'

const base = '/IT-Support-simulation/'
const live = process.argv.includes('--live')
const server = live
  ? null
  : await preview({
      base,
      build: { outDir: 'dist-pages' },
      preview: { host: '127.0.0.1', port: 4276 },
    })
const site = new URL(live ? 'https://luisem13.github.io' + base : server.resolvedUrls.local[0])
let browser
try {
  browser = await chromium.launch({
    headless: true,
    ...(process.platform === 'win32' ? { channel: 'msedge' } : {}),
  })
  const page = await browser.newPage({ viewport: { width: 1440, height: 920 } })
  page.setDefaultTimeout(30000)
  const failures = []
  const models = new Set()
  page.on('pageerror', (error) => failures.push(error.message))
  page.on('console', (message) => {
    if (message.type() === 'error') failures.push(message.text().slice(0, 200))
  })
  page.on('response', (response) => {
    const url = new URL(response.url())
    if (url.origin !== site.origin) return
    if (response.status() >= 400 || !url.pathname.startsWith(base))
      failures.push(response.status() + ' ' + url.pathname)
    if (url.pathname.endsWith('.glb') && response.ok()) models.add(url.pathname)
  })
  const button = (name) => page.getByRole('button', { name, exact: true }).first()
  const response = await page.goto(site.href)
  assert.equal(response.status(), 200)
  const entry = await page.locator('script[type="module"][src]').first().getAttribute('src')
  assert.ok(entry.startsWith(base + 'assets/') && entry.endsWith('.js'), 'Unexpected entry ' + entry)
  await button('Command Prompt').waitFor()
  await button('Exit lab').click()
  await page.getByText('Welcome back, Technician!').waitFor()
  await button('Resume lab').click()
  await button('Lab menu').click()
  await button('Hardware Assembly').click()
  await Promise.all([
    page.waitForResponse((r) => new URL(r.url()).pathname.endsWith('.glb')),
    page.getByRole('dialog').getByRole('button', { name: 'Start lab' }).click(),
  ])
  await page.locator('canvas').waitFor()
  await page.waitForLoadState('networkidle')
  assert.ok(models.size > 0, 'No 3D models loaded')
  assert.deepEqual(failures, [])
  console.log(site.href, entry, 'workstation, dashboard and 3D lab passed.', models.size, 'models loaded.')
} finally {
  await browser?.close()
  server?.httpServer.close()
}
