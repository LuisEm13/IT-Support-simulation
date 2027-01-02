import { contactAt, proven } from '../src/engine/devices.js'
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
const phase = process.env.LAB_CAPTURE
const out = phase ? 'docs/3d/' + phase : '.playwright'
if (phase) {
  assert.match(phase, /^(before|after)$/)
  if (phase === 'before' && fs.existsSync(out + '/hardware-assembly.json'))
    throw Error('Archived baseline already exists')
  fs.mkdirSync(out, { recursive: true })
}
try {
  browser = await chromium.launch({
    headless: true,
    ...(process.platform === 'win32' ? { channel: 'msedge' } : {}),
  })
  page = await browser.newPage({ viewport: { width: 1440, height: 920 } })
  const errors = []
  if (phase)
    await page.addInitScript(() => {
      let draws = 0,
        tri = 0,
        frame = 0
      for (const name of [
        'drawElements',
        'drawArrays',
        'drawElementsInstanced',
        'drawArraysInstanced',
      ]) {
        const proto = WebGL2RenderingContext.prototype,
          fn = proto[name]
        proto[name] = function (...a) {
          if (this.canvas.isConnected) {
            draws++
            if (a[0] === 4)
              tri +=
                ((name.startsWith('drawElements') ? a[1] : a[2]) / 3) *
                (name.endsWith('Instanced') ? a.at(-1) : 1)
          }
          return fn.apply(this, a)
        }
      }
      window.readDraw = () => ({ draws, tri, frame })
      const tick = () => {
        frame++
        requestAnimationFrame(tick)
      }
      requestAnimationFrame(tick)
    })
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
  const shot = async (name) =>
    page.screenshot(
      phase ? { path: out + '/' + name + '.jpg', quality: 91 } : { path: out + '/' + name + '.png' },
    )
  const record = async (name, load) => {
    await shot(name)
    let b = await page.locator('canvas').boundingBox(),
      x = b.x + b.width * 0.5,
      y = b.y + b.height * 0.55
    await page.mouse.move(x, y)
    await page.mouse.down({ button: 'right' })
    const sample = await page.evaluate(
      async ({ x, y }) => {
        const c = document.querySelector('canvas'),
          g = c.getContext('webgl2'),
          ext = g.getExtension('WEBGL_debug_renderer_info')
        const frame = () => new Promise((resolve) => requestAnimationFrame(resolve))
        await frame()
        const start = performance.now(),
          a = window.readDraw()
        let prev = a,
          rendered = 0
        do {
          c.dispatchEvent(
            new PointerEvent('pointermove', {
              pointerId: 1,
              pointerType: 'mouse',
              clientX: x + Math.sin((performance.now() - start) / 430) * 93,
              clientY: y,
              buttons: 2,
              button: -1,
              bubbles: true,
            }),
          )
          await frame()
          const s = window.readDraw()
          if (s.draws > prev.draws) rendered++
          prev = s
        } while (performance.now() - start < 3000)
        const ms = Math.round(performance.now() - start)
        return {
          ms,
          rendered,
          fps: +((1000 * rendered) / ms).toFixed(2),
          calls: Math.round((prev.draws - a.draws) / rendered),
          triangles: Math.round((prev.tri - a.tri) / rendered),
          pixels: [c.width, c.height],
          renderer: ext && g.getParameter(ext.UNMASKED_RENDERER_WEBGL),
        }
      },
      { x, y },
    )
    await page.mouse.up({ button: 'right' })
    await page.mouse.move(5, 5)
    console.log(name, sample)
    fs.writeFileSync(
      out + '/' + name + '.json',
      JSON.stringify({ name, load, version: browser.version(), ...sample }, null, 2) + '\n',
    )
    await page.waitForTimeout(800)
  }
  const world = () =>
    page.evaluate(() => {
      const data = JSON.parse(localStorage.getItem('labdesk.v1.guest'))
      return data.sessions[data.latest].w
    })
  const start = async (name, mode = 'Guided') => {
    if (await get('Lab menu').isVisible()) await click('Lab menu')
    await click(name)
    if (mode !== 'Guided') await click(mode)
    const at = Date.now()
    await get(mode === 'Assessment' ? 'Start assessment' : 'Start lab', page.getByRole('dialog')).click()
    await page.locator('canvas').waitFor()
    if (phase !== 'before') await page.locator('canvas[data-ready=true]').waitFor()
    await page.waitForTimeout(870)
    if (phase && mode === 'Guided') {
      await page.waitForLoadState('networkidle')
      const slug = name.toLowerCase().split(' ').join('-')
      await record(slug, Date.now() - at)
      if (phase === 'after' && name === 'PC Disassembly') {
        await click('Workbench settings')
        await page.getByLabel('Component', { exact: true }).selectOption('board')
        await page
          .locator('.workshop-drawer')
          .getByRole('button', { name: 'Close', exact: true })
          .click()
      }
      await page.keyboard.press('i')
      await page.waitForTimeout(900)
      await shot(slug + '-inspect')
      await page.keyboard.press('i')
      await page.waitForTimeout(520)
      if (name === 'PC Disassembly') {
        await page.keyboard.press('x')
        await page.waitForTimeout(1050)
        await shot('exploded')
        await page.keyboard.press('x')
        await page.waitForTimeout(700)
      }
    }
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
  const finish = async (capture) => {
    assert.deepEqual((await world()).errors, [])
    await click('Finish lab')
    await page.getByText(/Lab passed/).waitFor()
    if (capture) await capture('13-result')
    await click('Back to dashboard')
  }
  await page.goto(server?.resolvedUrls.local[0] || 'http://127.0.0.1:5173/')
  if ((await page.locator('meta[name="labdesk-mode"]').getAttribute('content')) !== 'offline')
    await click('Continue as guest')
  await get('Lab menu').waitFor()
  const run = (lab) => !process.env.LAB_TARGET || process.env.LAB_TARGET.includes(lab)
  if (run('build')) {
    await start('Hardware Assembly')
    if (phase !== 'before') {
      await page.mouse.move(...(await point([-7.44, 0.164, 0.144])))
      await page.locator('.hover-tip').getByText('Motherboard · screw').waitFor()
    }
    const before = await world()
    await page.mouse.click(...(await point(position('panel'))))
    assert.deepEqual((await world()).rig, before.rig)
    await grip('driver', 'panel:0', { cancel: true })
    await open()
    if (phase !== 'before') {
      await page.mouse.move(...(await point([-7.94, 0.164, 0.144])))
      await page.locator('.hover-tip').getByText('Side panel · screw').waitFor()
    }
    for (let i = 0; i < 6; i++) await grip('stud:' + i, 'stud:' + i)
    for (const id of fit.slice(1)) {
      if (id === 'cpu') await grip('lever', 'lever')
      await grip(id, id, {
        rotate: id === 'cpu',
        capture: id === 'ram1' ? 'press-ram' : null,
      })
      if (id === 'cpu') await grip('lever', 'lever')
      await drive(id)
    }
    await shot('assembled')
    if (phase === 'after') {
      await page.getByLabel('Camera view').selectOption('inside')
      await page.waitForTimeout(600)
      await shot('detail')
      await page.keyboard.press('1')
      await page.waitForTimeout(440)
    }
    await grip('glass', 'audit')
    await grip('panel', 'panel')
    await drive('panel')
    await grip('ac', 'ac')
    await grip('switch', 'press')
    await page.mouse.click(...(await point([-1, 1.24, -4.46])))
    await page.locator('.deviceBoot h1').waitFor()
    await page.waitForTimeout(510)
    await page.keyboard.press('F2')
    await page.getByLabel('Boot priority').selectOption('NVMe SSD')
    await click('Save and Exit')
    await page.locator('.unlock').waitFor()
    if (phase) await shot('post')
    await finish()
    console.log('Direct assembly and POST passed')
  }
  if (run('tear')) {
    await start('PC Disassembly')
    const fanFrame = async () => {
      const [x, y] = await point(position('cooler'))
      return page.screenshot({ clip: { x: x - 38, y: y - 38, width: 76, height: 76 } })
    }
    if (
      phase !== 'before' &&
      !(await page.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches))
    ) {
      const first = await fanFrame()
      await page.waitForTimeout(183)
      assert.ok(!first.equals(await fanFrame()), 'Powered CPU fan should move')
    }
    await grip('switch', 'press', {
      capture: phase === 'after' ? 'power-switch' : null,
    })
    if (phase !== 'before') {
      await page.waitForTimeout(290)
      const stopped = await fanFrame()
      await page.waitForTimeout(160)
      assert.ok(stopped.equals(await fanFrame()), 'Fans stop after shutdown')
    }
    await grip('ac', 'ac')
    await open()
    if (phase) await shot('internal')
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
    if (phase) await shot('tray')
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
      if (phase && !n) await shot('wires')
      await grip('cutter', 'trim')
      await grip('plug', 'insert')
      await grip('crimper', 'crimp', {
        capture: phase === 'after' && !n ? 'crimp' : null,
      })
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
      await grip('cord:loose', b, {
        capture: phase === 'after' && b === 'LT01:1' ? 'plug-in' : null,
      })
    }
    if (run('wire')) assert.equal((await world()).room.cables[0].lead, 'custom')
    await grip('connected:PP:2', 'out')
    assert.equal(
      (await world()).links.some((e) => e.includes('PC01')),
      false,
    )
    await grip('cord:loose', 'PP:2')
    const save = async (name) => {
      await page.waitForTimeout(180)
      fs.mkdirSync('docs/devices', { recursive: true })
      await page.screenshot({ path: 'docs/devices/' + name + '.jpg', quality: 88 })
    }
    const press = async (id, k) => {
      step = [id, k]
      const coords = await point(contactAt((await world()).room, id, k))
      await page.mouse.move(...coords)
      if (k === 'power' && id === 'PC01') await save('02-power')
      await page.mouse.click(...coords)
      await page.waitForTimeout(162)
    }
    const back = async () => {
      await click('Back to Bench')
      await page.waitForTimeout(850)
      await page.keyboard.press('1')
      await page.waitForTimeout(360)
    }
    const field = (name) => page.getByLabel(name, { exact: true }).first()
    const terminal = async (line) => {
      step = ['command', line]
      await field('Command line').fill(line)
      await field('Command line').press('Enter')
      await page.waitForTimeout(225)
    }
    const login = async (pin) => {
      await field('Training PIN').fill(pin)
      await click('Sign in')
      await page.waitForTimeout(880)
    }
    assert.ok(Object.values((await world()).nodes).every((d) => !d.on))
    assert.equal(await get('Configure').count(), 0)
    await save('01-off')
    for (const name of ['SW01:ac', 'R01:ac', 'DC01:ac', 'PC01:monitorAC', 'PC01:ac'])
      await grip('lead:AC', name)
    await grip('lead:HDMI', 'PC01:hdmi')
    await grip('lead:COM', 'SW01:serial')
    await press('LT01', 'lid')
    for (const id of ['R01', 'DC01', 'LT01']) await press(id, 'power')
    await press('PC01', 'psu')
    await press('PC01', 'monitor')
    await press('PC01', 'display')
    await page
      .getByText(/No signal · HDMI/)
      .first()
      .waitFor()
    assert.equal(await get('Start menu').count(), 0)
    await back()
    await press('PC01', 'power')
    await press('PC01', 'display')
    await page.locator('.deviceBoot h1').waitFor()
    await page.keyboard.press('F2')
    await field('Boot priority').waitFor()
    await page.waitForTimeout(510)
    await save('03-bios')
    await click('Save and Exit')
    await page.locator('.bootRing').waitFor()
    await save('04-boot')
    await page.locator('.unlock').click()
    await save('05-login')
    await login('2468')
    await get('Start menu').waitFor()
    await save('06-desktop')
    await click('Start menu')
    await get('Settings', page.locator('.startgrid')).click()
    await click('Network & Internet')
    await save('07-settings')
    await click('Ethernet')
    await click('Edit')
    await field('IP assignment').selectOption('Manual')
    await field('IPv4').check()
    assert.ok(!(await world()).room.configured)
    for (const [name, value] of Object.entries({
      'IPv4 address': '192.168.50.100',
      'Subnet prefix or mask': '24',
      'Default gateway': '192.168.50.1',
      'Preferred DNS server': '192.168.50.10',
    }))
      await field(name).fill(value)
    await save('08-ipv4')
    await click('Save')
    await click('Close Settings')
    await click('Command Prompt')
    await terminal('ipconfig /all')
    await page
      .locator('.console')
      .getByText(/IPv4 Address.*192.168.50.100/)
      .first()
      .waitFor()
    await save('09-command')
    await terminal('ping 192.168.50.1')
    assert.match(await page.locator('.console').innerText(), /timed out/)
    await back()
    await grip('jack:PC01:hdmi', 'out')
    assert.ok((await world()).nodes.PC01.on)
    await press('PC01', 'display')
    await page
      .getByText(/No signal · HDMI/)
      .first()
      .waitFor()
    assert.equal(await get('Start menu').count(), 0)
    await back()
    await grip('lead:HDMI', 'PC01:hdmi')
    await press('LT01', 'display')
    await page.locator('.unlock').click()
    await login('2468')
    await click('Command Prompt')
    await terminal('hostname')
    assert.match(await page.locator('.console').innerText(), /LT01/)
    assert.doesNotMatch(await page.locator('.console').innerText(), /timed out/)
    await back()
    await press('SW01', 'serial')
    await login('9600')
    for (const line of [
      'show vlan brief',
      'enable',
      'configure terminal',
      'interface gi0/1',
      'switchport mode access',
      'switchport access vlan 1',
      'end',
      'copy running-config startup-config',
      'show vlan brief',
    ])
      await terminal(line)
    await save('10-switch')
    await back()
    await grip('connected:PP:2', 'out')
    await press('PC01', 'display')
    await terminal('ipconfig /all')
    assert.match(await page.locator('.console').innerText(), /Media disconnected/)
    await back()
    await grip('cord:loose', 'PP:2')
    await press('PC01', 'display')
    await field('Command line').waitFor()
    await page.reload()
    await field('Command line').waitFor()
    assert.match(await page.locator('.console').innerText(), /timed out/)
    await click('Maximize Command Prompt')
    await terminal('ipconfig /all')
    const targets = (await world()).nodes
    assert.match(targets.PC01.history.at(-1).output, /Ethernet adapter : Connected/)
    for (const id of ['SW01', 'R01', 'DC01', 'LT01']) await terminal('ping ' + targets[id].ip)
    await terminal('nslookup portal.example.com')
    await save('11-verified')
    await terminal('cd Documents')
    await terminal('echo 192.168.50.100/24 192.168.50.1 192.168.50.10 VLAN 1 > install.txt')
    assert.ok(proven(await world()), JSON.stringify((await world()).room))
    await save('12-complete')
    await back()
    await shot('patched')
    if (phase === 'after') {
      await click('Reset camera')
      await page.waitForTimeout(550)
      await shot('installed')
    }
    await finish(save)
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
    await page.getByLabel('Render quality').selectOption(phase === 'before' ? 'Eco' : 'Low')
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
