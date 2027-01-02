import { chromium } from 'playwright'
import { preview } from 'vite'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { kit } from '../src/engine/mounts.js'
fs.mkdirSync('.playwright', { recursive: true })
const server = await preview({
  preview: { host: '127.0.0.1', port: 4283, strictPort: true },
})
let browser, page
try {
  browser = await chromium.launch({
    headless: true,
    ...(process.platform === 'win32' ? { channel: 'msedge' } : {}),
  })
  page = await browser.newPage({ viewport: { width: 1440, height: 920 } })
  page.setDefaultTimeout(14000)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text().slice(0, 120))
  })
  await page.addInitScript(() => {
    const orig = HTMLCanvasElement.prototype.getContext
    window.retired = 0
    const known = new WeakSet()
    HTMLCanvasElement.prototype.getContext = function (...args) {
      const ctx = orig.apply(this, args)
      if (args[0] === 'webgl2' && ctx && !known.has(ctx)) {
        known.add(ctx)
        this.addEventListener('webglcontextlost', () => {
          if (this.width > 350) window.retired++
        })
      }
      return ctx
    }
  })
  const btn = (name) => page.getByRole('button', { name, exact: true }).first()
  const click = (name) => btn(name).click()
  const field = (name) => page.getByLabel(name, { exact: true })
  const wait = async () => {
    await page.locator('canvas[data-ready=true]').waitFor()
    await page.waitForTimeout(520)
  }
  const shot = (name) => page.screenshot({ path: '.playwright/' + name + '.png' })
  const world = () =>
    page.evaluate(() => {
      const d = JSON.parse(localStorage.getItem('labdesk.v1.guest'))
      return d.sessions[d.latest].w
    })
  const enter = async (name) => {
    await click('Lab menu')
    await click(name)
    await page.getByRole('dialog').getByRole('button', { name: 'Start lab', exact: true }).click()
  }
  const settings = () => click('Workbench settings')
  const top = async () => {
    await page.keyboard.press('1')
    await page.waitForTimeout(420)
  }
  const at = async ([x, , z]) => {
    const b = await page.locator('canvas').boundingBox(),
      k = Math.min(b.width / 17.7, b.height / (17.7 * 0.655))
    return [b.x + b.width / 2 + x * k, b.y + b.height / 2 + z * k]
  }
  const press = async () => {
    const [x, y] = await at(kit.switch)
    await page.mouse.move(x, y)
    await page.mouse.down()
    await page.mouse.move(x, y + 26, { steps: 3 })
    await page.mouse.up()
    await page.waitForTimeout(330)
  }
  await page.goto(server.resolvedUrls.local[0])
  if ((await page.locator('meta[name="labdesk-mode"]').getAttribute('content')) !== 'offline')
    await click('Continue as guest')
  await enter('PC Disassembly')
  await wait()
  const before = (await world()).rig
  await top()
  await page.mouse.move(...(await at(kit.switch)))
  await page.locator('.hover-tip').getByText('Power switch').waitFor()
  await page.mouse.dblclick(...(await at(kit.switch)))
  assert.equal(await field('Camera view').inputValue(), 'focus')
  assert.deepEqual((await world()).rig, before)
  await click('Switch projection')
  for (const nav of ['front', 'rear', 'right', 'left', 'bottom', 'inside', 'eye', 'fit', 'home']) {
    await field('Camera view').selectOption(nav)
    await page.waitForTimeout(360)
    assert.equal(await field('Camera view').inputValue(), nav)
  }
  await top()
  await settings()
  await click('Save view')
  assert.ok((await world()).view.pose.zoom > 0)
  await click('Reset camera')
  await settings()
  await click('Recall')
  await page.waitForTimeout(450)
  assert.equal(await field('Camera view').inputValue(), 'saved')
  await click('Exploded view')
  await page.waitForTimeout(480)
  await field('Separation').press('ArrowRight')
  await page.getByLabel('Guides', { exact: true }).uncheck()
  await settings()
  await field('Component').selectOption('gpu')
  await click('Examine')
  await page.getByText('PCIe x16 · 8-pin auxiliary').waitFor()
  await click('Rotate')
  await click('Return to bench')
  await click('Exploded view')
  assert.deepEqual((await world()).rig, before)
  const canvas = await page.locator('canvas').elementHandle()
  for (const quality of ['Low', 'Medium', 'High', 'Ultra', 'Auto']) {
    await field('Render quality').selectOption(quality)
    await page.waitForTimeout(260)
    assert.equal(await canvas.evaluate((c) => c.isConnected), true)
    assert.equal((await world()).view.bench.quality, quality)
  }
  await settings()
  await field('Object labels').selectOption('Show all')
  await page.getByLabel('Inspection light').check()
  await page.getByLabel('Reduce motion').check()
  await page.getByLabel('Mute audio').uncheck()
  await page.getByLabel('Mute audio').check()
  await shot('workbench-settings')
  await field('Object labels').selectOption('Hide all')
  await click('Free exploration')
  await top()
  await press()
  await page.getByText(/OS shutdown complete/).waitFor()
  assert.deepEqual((await world()).rig, before)
  await settings()
  await click('Step back')
  await click('Exit exploration')
  await top()
  await press()
  assert.equal((await world()).rig.live, false)
  await click('Fullscreen')
  await btn('Exit fullscreen').waitFor()
  assert.ok(await page.evaluate(() => !!document.fullscreenElement))
  await click('Exit fullscreen')
  await btn('Fullscreen').waitFor()
  await click('Toggle workspace size')
  await page.waitForTimeout(410)
  assert.equal(await page.locator('.labguide').count(), 0)
  await shot('focus-workspace')
  await click('Toggle workspace size')
  await click('Exit lab')
  await click('Resume lab')
  await wait()
  assert.equal((await world()).rig.live, false)
  await settings()
  assert.equal(await field('Object labels').inputValue(), 'Hide all')
  await click('Close')
  for (const name of ['LAN Crimping', 'Network Installation', 'Hardware Assembly']) {
    await enter(name)
    await wait()
    assert.equal(await page.locator('canvas').count(), 1)
  }
  await page.waitForFunction(() => window.retired >= 3)
  console.log('Released previous WebGL contexts', await page.evaluate(() => window.retired))
  for (const width of [1024, 820, 390]) {
    await page.setViewportSize({ width, height: 900 })
    await page.waitForTimeout(380)
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
    await shot('workbench-' + width)
  }
  assert.deepEqual(errors, [])
  await page.setViewportSize({ width: 1366, height: 900 })
  const old = await world()
  await page.route('**/models/board.glb', (route) => route.fulfill({ status: 404, body: '' }), {
    times: 1,
  })
  await page.reload()
  await page.getByText('Equipment unavailable').waitFor()
  await click('Retry assets')
  await wait()
  assert.deepEqual((await world()).rig, old.rig)
  console.log(
    'View presets, pointer labels, selection, graphics, exploration, workspace sizing, session restore, switching and missing-model retry passed.',
  )
} catch (e) {
  if (page) {
    await page.screenshot({ path: '.playwright/workbench-failed.png' })
    console.error(await page.locator('.shopnotice').allTextContents())
  }
  throw e
} finally {
  await browser?.close()
  server.httpServer.close()
}
