import { chromium } from 'playwright'
import { preview } from 'vite'
import { anchor, travel } from '../src/engine/direct.js'
import { contacts, bin, position } from '../src/engine/mounts.js'
import { fixtures, plan, reference } from '../src/engine/wiring.js'
import { fit, take, screwCount } from '../src/engine/rig.js'
import assert from 'node:assert/strict'
import fs from 'node:fs'
fs.mkdirSync('.playwright', { recursive: true })
const server = process.env.LAB_DEV ? null : await preview({ preview: { host: '127.0.0.1', port: 4275 } })
let browser, page, step
try {
  browser = await chromium.launch({
    headless: true,
    ...(process.platform === 'win32' ? { channel: 'msedge' } : {}),
  })
  page = await browser.newPage({ viewport: { width: 1440, height: 920 } })
  const errors = []
  page.on('pageerror', (err) => {
    errors.push(err.message)
    console.log('error', err.message)
  })
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text().slice(0, 200))
  })
  page.setDefaultTimeout(14000)
  const get = (name, parent = page) => parent.getByRole('button', { name, exact: true }).first()
  const click = async (name) => get(name).click()
  const shot = async (name) => page.screenshot({ path: '.playwright/' + name + '.png' })
  const world = () =>
    page.evaluate(() => {
      const data = JSON.parse(localStorage.getItem('labdesk.v1.guest'))
      return data.sessions[data.latest].w
    })
  const start = async (name, mode = 'Guided') => {
    if (await get('Lab menu').isVisible()) await click('Lab menu')
    await click(name)
    if (mode !== 'Guided') await click(mode)
    await get(mode === 'Assessment' ? 'Start assessment' : 'Start lab', page.getByRole('dialog')).click()
    await page.locator('canvas').waitFor()
    await page.waitForTimeout(870)
    await page.keyboard.press('1')
    await page.waitForTimeout(360)
    assert.equal(
      await page
        .locator('.bench3d')
        .getByRole('button', {
          name: /install|remove|connect|disconnect|undo|tighten|measure|crimp|strip|straighten|move to tray|open case|power on|test cable/i,
        })
        .count(),
      0,
    )
  }
  const point = async ([x, y, z]) => {
    const b = await page.locator('canvas').boundingBox(),
      zoom = Math.min(b.width / 17.7, b.height / (17.7 * 0.655))
    return [b.x + b.width / 2 + x * zoom, b.y + b.height / 2 + z * zoom]
  }
  const grip = async (key, target, options = {}) => {
    step = [key, target]
    const w = await world()
    const site = contacts(w, key).find((t) => t.name === target)
    if (!site && !options.end) throw new Error('No target ' + target)
    const src = [...anchor(w, key)],
      dst = options.end || site.at
    if (key === 'driver') src[2] += 0.974
    if (key === 'Cat6' || key === 'Cat5e') src[0] += 0.76
    if (key === 'glass') src[2] += 0.74
    if (key === 'stripper' || key === 'cutter' || key === 'crimper') src[2] -= 0.17
    const a = await point(src),
      b = await point(dst)
    await page.mouse.move(...a)
    await page.mouse.down()
    if (options.rotate) await page.keyboard.press('Shift+r')
    await page.mouse.move(...b, { steps: 3 })
    const m = site?.motion
    const delta = {
      undo: [-39, 0],
      drive: [39, 0],
      swipe: [39, 0],
      strip: [0, -44],
      press: [0, 24],
      push: [0, 30],
    }[m]
    if (delta && !options.partial) await page.mouse.move(b[0] + delta[0], b[1] + delta[1], { steps: 2 })
    const held = await page.locator('.gripstatus').innerText()
    if (options.capture) await shot(options.capture)
    if (options.cancel) await page.keyboard.press('Escape')
    await page.mouse.up()
    await page.waitForTimeout(81)
    if (options.cancel) {
      assert.deepEqual((await world()).rig, w.rig)
      return
    }
    const after = await world()
    if (!options.reject && after.errors.length !== w.errors.length)
      throw Error(key + ' → ' + target + ' ' + after.errors.at(-1) + ' ' + held)
    if (JSON.stringify(w) === JSON.stringify(after))
      throw Error('No change ' + key + ' → ' + target + ' ' + held)
  }
  const drive = async (id) => {
    for (let i = 0; i < screwCount(id); i++) await grip('driver', id + ':' + i)
  }
  const open = async () => {
    await drive('panel')
    await grip('panel', 'panel')
  }
  const finish = async () => {
    assert.deepEqual((await world()).errors, [])
    await click('Finish lab')
    await page.getByText(/Lab passed/).waitFor()
    await click('Back to dashboard')
  }
  await page.goto(server?.resolvedUrls.local[0] || 'http://127.0.0.1:5173/')
  if ((await page.locator('meta[name="labdesk-mode"]').getAttribute('content')) !== 'offline')
    await click('Continue as guest')
  await get('Lab menu').waitFor()
  const run = (lab) => !process.env.LAB_TARGET || process.env.LAB_TARGET.includes(lab)
  if (run('build')) {
    await start('Hardware Assembly')
    const before = await world()
    await page.mouse.click(...(await point(position('panel'))))
    assert.deepEqual((await world()).rig, before.rig)
    await grip('driver', 'panel:0', { cancel: true })
    await open()
    for (let i = 0; i < 6; i++) await grip('stud:' + i, 'stud:' + i)
    for (const id of fit.slice(1)) {
      if (id === 'cpu') await grip('lever', 'lever')
      await grip(id, id, { rotate: id === 'cpu', capture: id === 'ram1' ? 'press-ram' : null })
      if (id === 'cpu') await grip('lever', 'lever')
      await drive(id)
    }
    await shot('assembled')
    await grip('glass', 'audit')
    await grip('panel', 'panel')
    await drive('panel')
    await grip('ac', 'ac')
    await grip('switch', 'press')
    await page.getByText('POST completed successfully').waitFor()
    await page.getByLabel('BIOS boot device').selectOption('NVMe SSD')
    await click('Save BIOS')
    await finish()
    console.log('Direct assembly and POST passed')
  }
  if (run('tear')) {
    await start('PC Disassembly')
    await grip('switch', 'press')
    await grip('ac', 'ac')
    await open()
    for (const id of take) {
      if (id === 'cpu') await grip('lever', 'lever')
      await drive(id)
      if (id.startsWith('ram')) for (const n of [0, 1]) await grip('clip:' + id + ':' + n, 'release')
      if (id === 'gpu') await grip('clip:gpu:0', 'release')
      if (id === 'studs') {
        for (let i = 0; i < 6; i++) await grip('usedStud:' + i, 'tray')
      } else if (id === 'paste') await grip('sponge', 'wipe')
      else await grip(id, 'tray')
    }
    for (const id of take) await grip('glass', id)
    await finish()
    console.log('Direct disassembly, latches and inventory passed')
  }
  if (run('wire')) {
    await start('LAN Crimping')
    await grip('Cat6', 'length')
    await grip('cutter', 'cut')
    for (const n of [0, 1]) {
      if (n) await grip('spare', 'swapEnd')
      await grip('stripper', 'strip')
      for (let i = 0; i < 4; i++) await grip('pair:' + i, 'pair')
      const order = reference((await world()).cable, n)
      for (let i = 0; i < 8; i++) await grip('wire:' + order[i], 'pin:' + i)
      await grip('cutter', 'trim')
      await grip('plug', 'insert')
      await grip('crimper', 'crimp')
    }
    await grip('tester', 'dock')
    await grip('end:0', 'test')
    await grip('end:1', 'test')
    await shot('tester3')
    await finish()
    console.log('Cable drawing, both crimps, all 16 wires and tester passed')
  }
  if (run('room')) {
    await start('Network Installation')
    for (const id of Object.keys(fixtures)) await grip(id, id)
    for (const [a, b] of plan) {
      await grip(a === 'SW01:1' && run('wire') ? 'cord:custom' : 'cord:stock', a)
      await grip('cord:loose', b)
    }
    if (run('wire')) assert.equal((await world()).room.cables[0].lead, 'custom')
    await grip('connected:PP:2', 'out')
    assert.equal(
      (await world()).links.some((e) => e.includes('PC01')),
      false,
    )
    await grip('cord:loose', 'PP:2')
    await page.mouse.click(...(await point(anchor(await world(), 'PC01'))))
    await click('Configure')
    await page.getByLabel('IPv4 address').fill('192.168.50.100')
    await page.getByLabel('VLAN', { exact: true }).fill('1')
    await click('Apply settings')
    await click('Test')
    await click('Test from PC01')
    await shot('patched')
    await finish()
    console.log('Physical network mounting, plug insertion, removal and connectivity passed')
  }
  if (!process.env.LAB_TARGET) {
    await start('Hardware Assembly', 'Assessment')
    assert.equal(await page.locator('.step').count(), 0)
    await grip('driver', 'panel:0', { partial: true, reject: true })
    assert.equal((await world()).rig.screws.panel, 2)
    await click('Submit assessment')
    await page.getByText(/Needs more practice/).waitFor()
    await click('Back to dashboard')
    await start('LAN Crimping', 'Practice')
    await page.setViewportSize({ width: 820, height: 1024 })
    await click('Show hint')
    await page.getByLabel('Render quality').selectOption('Eco')
    await page.waitForTimeout(1050)
    await shot('tablet3')
    await page.locator('canvas').waitFor()
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
    await page.addInitScript(() => {
      const original = HTMLCanvasElement.prototype.getContext
      HTMLCanvasElement.prototype.getContext = function (name, ...args) {
        return name === 'webgl2' ? null : original.call(this, name, ...args)
      }
    })
    await page.reload()
    await page.getByText('3D view unavailable').waitFor()
    assert.equal(await page.locator('canvas').count(), 0)
  }
  assert.deepEqual(errors, [])
} catch (e) {
  console.log('Step', step)
  if (page) {
    await page.screenshot({
      path: '.playwright/physical-failed' + (process.env.LAB_TARGET || '') + '.png',
    })
    console.error(await page.locator('.shopnotice').allTextContents())
  }
  throw e
} finally {
  await browser?.close()
  server?.httpServer.close()
}
