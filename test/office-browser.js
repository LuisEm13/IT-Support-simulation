import { chromium } from 'playwright'
import { preview } from 'vite'
import assert from 'node:assert/strict'
import fs from 'node:fs'
fs.mkdirSync('.playwright', { recursive: true })
const server = await preview({ preview: { host: '127.0.0.1', port: 4276 } })
const browser = await chromium.launch({
  headless: true,
  ...(process.platform === 'win32' ? { channel: 'msedge' } : {}),
})
const page = await browser.newPage({ viewport: { width: 1440, height: 920 } })
const errors = []
page.on('pageerror', (e) => errors.push(e.message))
page.setDefaultTimeout(8000)
const btn = (name, where = page) => where.getByRole('button', { name, exact: true }).first()
const click = async (name) =>
  btn(name, (await page.getByRole('dialog').count()) ? page.getByRole('dialog').last() : page).click()
const command = async (text) => {
  const field = page.getByLabel('Command line')
  await field.fill(text)
  await field.press('Enter')
}
const shot = async (name) => page.screenshot({ path: '.playwright/' + name + '.png' })
const patch = async (plug, up) => {
  const el = page.locator('[data-plug="' + plug + '"]')
  const box = await el.boundingBox()
  const x = box.x + box.width / 2,
    y = box.y + box.height / 2,
    scale = await el.evaluate((el) => el.getScreenCTM().a)
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x, y + (up ? -51 : 51) * scale, { steps: 10 })
  await page.mouse.up()
}
try {
  await page.goto(server.resolvedUrls.local[0])
  await click('Continue as guest')
  await click('Walk me through it')
  await click('Next cue')
  await page.locator('.desktopicons .locate').waitFor()
  await click('Exit lab')
  await click('Server Room')
  await click('Start lab')
  await click('Inspect PP')
  await patch('PC01', true)
  await page.getByText('Ethernet cable attached.').first().waitFor()
  await shot('rack')
  await click('Inspect UPS')
  await click('Turn off rack output')
  await page.getByText('Output off', { exact: true }).waitFor()
  await click('Restore rack output')
  await click('PC01')
  await click('Command Prompt')
  await command('ping 192.168.50.1')
  await page
    .getByText(/Reply from 192.168.50.1/)
    .first()
    .waitFor()
  await click('Rack view')
  await patch('PC01', false)
  await click('Exit lab')
  await click('Virtual Lab')
  await click('Command Prompt')
  await command('ipconfig')
  await page
    .getByText(/Media disconnected/)
    .first()
    .waitFor()
  await click('Rack view')
  await patch('PC01', true)
  await click('DC01')
  await click('DHCP')
  await click('Reservations')
  await page.getByLabel('Host number').waitFor()
  await page.reload()
  await page.getByLabel('Host number').waitFor()
  await shot('office-resume')
  await click('Close DHCP')
  await click('Start menu')
  await click('Services')
  await click('Stop DHCP')
  await click('PC01')
  await command('ipconfig /renew')
  await page
    .getByText(/No DHCP offer/)
    .first()
    .waitFor()
  await click('DC01')
  await click('Start DHCP')
  await click('PC01')
  await command('ipconfig /renew')
  await page
    .getByText(/Lease obtained/)
    .first()
    .waitFor()
  await click('Web Browser')
  await click('Go')
  await page.getByText(/HTTP 200/).waitFor()
  await shot('office-site')
  await click('Exit lab')
  await click('Cybersecurity')
  await click('Start lab')
  await click('Start menu')
  await click('Windows Security')
  await click('Quick scan')
  await page.getByText(/1 detection/).waitFor()
  await click('Isolate device')
  await click('Quarantine file')
  await click('Reconnect')
  await shot('security-scan')
  assert.deepEqual(errors, [])
  console.log(
    'Guidance, rack, UPS, shared connectivity, DHCP console resume, portal and containment passed',
  )
} catch (err) {
  await shot('office-failed')
  console.error(errors)
  throw err
} finally {
  await browser.close()
  server.httpServer.close()
}
