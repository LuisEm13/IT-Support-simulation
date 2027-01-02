import { test } from 'node:test'
import assert from 'node:assert/strict'
import { restoreDevices, startWorld } from '../src/engine/office.js'
import { investigated, solved } from '../src/engine/desk.js'
import { grade } from '../src/engine/grading.js'
import { signal, accessReady, proven } from '../src/engine/devices.js'
import { probe, linked, LAN, SITE, prefixOf, wireless, ethernet, renew } from '../src/engine/network.js'
import { checkpoint } from '../src/checkpoint.js'
import { operator } from './device-fixture.js'
function lab() {
  const w = startWorld({ sessions: {} }, 'installation', 'Assessment')
  const op = operator({ w })
  op.mount()
  return { ...op, w, pc: w.nodes.PC01 }
}
test('power, source, monitor AC, video, login and the network have distinct physical gates', () => {
  const { w, pc, panel, drag, power, open, run } = lab()
  assert.equal(pc.on, false)
  assert.match(panel('PC01', 'display'), /off/)
  assert.match(panel('PC01', 'power'), /power/)
  assert.match(run('command', { line: 'ipconfig' }), /powered/)
  assert.equal(pc.history.length, 0)
  power()
  assert.equal(signal(w, 'PC01'), 'locked')
  assert.equal(signal(w, 'DC01'), 'locked')
  panel('PC01', 'display')
  panel('PC01', 'unlock')
  assert.match(panel('PC01', 'signin', { pin: 'fake' }), /Incorrect/)
  assert.equal(signal(w, 'PC01'), 'login')
  panel('PC01', 'back')
  panel('PC01', 'monitor')
  assert.equal(signal(w, 'PC01'), 'off')
  assert.ok(pc.on)
  panel('PC01', 'monitor')
  panel('PC01', 'input')
  assert.equal(signal(w, 'PC01'), 'no signal')
  panel('PC01', 'input')
  drag('jack:PC01:hdmi', 'out')
  assert.equal(signal(w, 'PC01'), 'no signal')
  assert.ok(pc.on)
  drag('lead:HDMI', 'PC01:hdmi')
  assert.equal(signal(w, 'PC01'), 'login')
  drag('jack:PC01:monitorAC', 'out')
  assert.equal(signal(w, 'PC01'), 'off')
  assert.ok(pc.on)
  open('LT01')
  assert.equal(w.device, 'LT01')
  assert.equal(signal(w, 'LT01'), 'running')
  panel('LT01', 'lid')
  assert.equal(w.nodes.LT01.on, false)
})
test('assessment rejects shortcuts, cosmetic opens, unsupported commands, invalid addresses and spoofed VLANs', () => {
  const { w, run, power, open, configure, pc, cmd } = lab()
  for (const op of ['configure', 'test']) assert.match(run('shop', { op, id: 'PC01' }), /Physical/)
  assert.match(run('use', { id: 'SW01' }), /powered/)
  power()
  open()
  run('inspect', { name: 'Network Settings', running: ['Network Settings'] })
  assert.equal(grade(w).checks[13].done, false)
  for (const v of [
    { prefix: 33 },
    { ip: LAN + 255 },
    { ip: 'invalid' },
    { gateway: '192.168.20.1' },
    { gateway: LAN + 255 },
    { altDns: 'invalid' },
    { vlan: 20 },
  ]) {
    assert.ok(configure(v))
    assert.equal(pc.ip, '0.0.0.0')
  }
  cmd('connect-everything')
  assert.match(pc.history.at(-1).output, /not recognized/)
  assert.equal(grade(w).passed, false)
  assert.ok(w.errors.length >= 9)
})
test('live tests and documentation are required again after topology or resolver changes', () => {
  const { w, pc, drag, power, configure, serial, open, verify, cmd } = lab()
  power()
  open()
  configure()
  assert.equal(accessReady(w), false)
  assert.equal(probe(w, pc, LAN + 1).ok, false)
  serial()
  open()
  assert.ok(probe(w, pc, LAN + 1).ok)
  assert.match(configure({ ip: LAN + 10 }), /Duplicate/)
  assert.ok(!proven(w))
  verify()
  assert.ok(proven(w))
  drag('connected:WA:2', 'out')
  assert.equal(linked(w, pc), false)
  assert.equal(proven(w), false)
  drag('cord:loose', 'WA:2')
  assert.ok(linked(w, pc))
  assert.equal(proven(w), false)
  verify()
  assert.ok(proven(w))
  serial(20)
  open()
  assert.equal(probe(w, pc, LAN + 1).ok, false)
  assert.equal(proven(w), false)
  serial()
  open()
  configure({ dns: LAN + 99 })
  assert.ok(probe(w, pc, LAN + 1).ok)
  assert.equal(probe(w, pc, SITE).ok, false)
  cmd('ipconfig /all')
  assert.match(pc.history.at(-1).output, /192\.168\.50\.99/)
  drag('jack:SW01:ac', 'out')
  assert.equal(linked(w, pc), false)
})
test('device sessions survive a sanitized checkpoint without storing PINs or free-form console text', () => {
  const { w, run, panel, cmd, power, open } = lab()
  power()
  open()
  cmd('ipconfig /all')
  cmd('echo private-value')
  run('inspect', { name: 'Command Prompt', running: ['Command Prompt'] })
  panel('PC01', 'back')
  open('LT01')
  cmd('getmac')
  const saved = checkpoint({ w })
  assert.ok(!JSON.stringify(saved).includes('private-value'))
  assert.equal(saved.w.device, 'LT01')
  assert.equal(saved.w.nodes.LT01.history.length, 1)
  assert.equal(saved.w.nodes.PC01.history.length, 1)
  assert.deepEqual(saved.w.nodes.PC01.running, ['Command Prompt'])
  assert.ok(!saved.w.nodes.LT01.running.length)
  assert.equal(saved.w.nodes.PC01.powerState.user, 'Student')
})
test('PowerShell networking and service control respect elevation and affect live peers', () => {
  const { w, pc, cmd, run, power, open, serial } = lab()
  power()
  serial()
  open()
  const ps = (line) => {
    cmd(line, 'PowerShell')
    return pc.history.at(-1).output
  }
  const line =
    'New-NetIPAddress -InterfaceAlias Ethernet -IPAddress 192.168.50.100 -PrefixLength 24 -DefaultGateway 192.168.50.1'
  assert.match(ps(line), /denied/)
  run('elevate', { value: true })
  ps(line)
  ps('Set-DnsClientServerAddress -InterfaceAlias Ethernet -ServerAddresses 192.168.50.10,192.168.50.2')
  assert.equal(pc.altDns, LAN + 2)
  assert.match(ps('Get-NetAdapter'), /1 Gbps/)
  assert.match(ps('Get-NetIPAddress'), /192.168.50.100/)
  assert.match(ps('Test-Connection portal.example.com'), /Reply/)
  ps('Stop-Service Spooler')
  assert.equal(pc.spool, false)
  ps('Start-Service Spooler')
  assert.equal(pc.spool, true)
  ps('Restart-Service Spooler')
  assert.equal(pc.queue, 0)
  assert.ok(w.room.configured)
})
test('router administration verifies address and login again on every operation, saved settings survive restart', () => {
  const w = startWorld({ sessions: {} }, 'network', 'Assessment'),
    { run, settle } = operator({ w }),
    d = w.nodes.PC01,
    r = w.nodes.R01
  const admin = (op, extra = {}) => run('adminDevice', { id: 'R01', op, method: 'web', ...extra })
  const visit = (url) => run('browse', { url })
  visit('http://' + r.ip)
  assert.equal(d.browser.pages[0].device, 'R01')
  assert.match(admin('save'), /Sign in/)
  assert.match(admin('login', { user: 'wrong', pin: '123' }), /Incorrect/)
  admin('login', { user: 'admin', pin: '9600' })
  admin('lan', { ssid: 'Office 5', wireless: true, dhcp: true, dns: LAN + 10 })
  assert.equal(r.lan.ssid, 'Office 5')
  admin('save')
  admin('lan', { ssid: 'Unsaved', wireless: true, dhcp: true, dns: LAN + 10 })
  admin('restart')
  assert.equal(r.on, false)
  assert.match(admin('save'), /lost/)
  visit('http://' + r.ip)
  assert.equal(d.browser.pages[0].ok, false)
  settle()
  assert.equal(r.lan.ssid, 'Office 5')
  assert.match(admin('save'), /Sign in/)
  assert.equal(d.browser.pages.length, 1)
  visit('http://' + r.ip)
  run('tabs', { op: 'bookmark' })
  run('tabs', { op: 'new' })
  visit('https://unknown.invalid')
  assert.equal(d.browser.pages[0].reason, 'DNS_PROBE_FINISHED_NXDOMAIN')
  run('tabs', { op: 'select', index: 0 })
  assert.equal(d.browser.pages[0].ok, true)
  assert.deepEqual(d.bookmarks, ['http://' + r.ip])
  run('adminDevice', { id: 'SW01', op: 'login', method: 'ssh', user: 'admin', pin: '9600' })
  run('remoteIOS', { id: 'SW01', line: 'show interfaces' })
  assert.match(w.nodes.SW01.terminal.at(-1).output, /GigabitEthernet/)
  run('link', { a: 'PC01', b: 'SW01' })
  assert.match(run('remoteIOS', { id: 'SW01', line: 'enable' }), /lost/)
})
test('topology work order requires an actual switch access port and learns MACs from traffic', () => {
  const w = startWorld({ sessions: {} }, 'topology', 'Assessment')
  const { run, cmd } = operator({ w }),
    s = w.nodes.SW01
  run('rackInspect', { id: 'PP' })
  run('link', { a: 'PC01', b: 'SW01' })
  assert.equal(probe(w, w.nodes.PC01, LAN + 101).ok, false)
  run('use', { id: 'SW01' })
  for (const line of [
    'enable',
    'conf t',
    'interface gi0/' + s.portMap.PC02,
    'switchport mode access',
    'switchport access vlan 1',
    'end',
  ])
    run('ios', { line })
  run('use', { id: 'PC01' })
  cmd('ping ' + LAN + 101)
  cmd('ping ' + LAN + 1)
  cmd('ping ' + SITE)
  assert.ok(grade(w).passed)
  assert.equal(s.learned.PC02.mac, w.nodes.PC02.mac)
  assert.ok(s.counts[s.portMap.PC01].rx >= 4)
})
test('spooler, printer power, paper, cable and toner are all required to print', () => {
  const w = startWorld({ sessions: {} }, 'desk', 'Guided', 'printer'),
    { run } = operator({ w })
  const press = (op) => run('printer', { op })
  run('claim')
  assert.match(run('print'), /pending/)
  run('spool')
  press('lcd')
  press('ac')
  assert.match(press('power'), /Connect/)
  press('ac')
  press('power')
  assert.equal(w.printer.on, false)
  w.printer.due = 1
  run('device', { op: 'tick' })
  press('cable')
  assert.match(run('print'), /disconnected/)
  press('cable')
  press('tray')
  assert.match(run('print'), /tray/)
  press('tray')
  w.printer.paper = 0
  assert.match(run('print'), /Load paper/)
  press('tray')
  press('paper')
  press('tray')
  w.printer.toner = 0
  assert.match(run('print'), /Replace toner/)
  press('tray')
  press('toner')
  press('tray')
  run('spool')
  run('print')
  assert.equal(w.printer.printed, 1)
  assert.equal(w.printer.paper, 99)
  assert.ok(w.evidence.print)
})
test('PDF setup has ordered confirmations, cancellation, completion and independent verification', () => {
  const w = startWorld({ sessions: {} }, 'desk', 'Guided', 'software'),
    { run } = operator({ w })
  const install = (op) => run('app', { op, scope: 'Current user' })
  run('claim')
  assert.match(install('finish'), /Launch/)
  install('launch')
  install('cancel')
  assert.equal(w.nodes.PC01.installer, undefined)
  for (const op of ['launch', 'next', 'review', 'install']) install(op)
  assert.equal(w.nodes.PC01.apps.length, 0)
  w.nodes.PC01.installer.due = 1
  run('device', { op: 'tick' })
  install('finish')
  assert.equal(w.evidence.pdf, false)
  run('pdf')
  assert.ok(w.evidence.pdf)
})
test('legacy attempts preserve network settings, switch startup, port mapping and submitted history', () => {
  const { w, pc } = lab()
  for (const d of Object.values(w.nodes)) delete d.powerState
  w.room.configured = true
  w.room.test = [{ id: 'SW01', ok: true }]
  Object.assign(pc, { vlan: 1, ip: LAN + 100, auto: false, prefix: 24, gateway: LAN + 1, dns: LAN + 10 })
  const sw = w.nodes.SW01
  sw.ports = { 3: { mode: 'trunk', on: true } }
  sw.startup = { host: 'West', ports: { 3: { mode: 'trunk', on: true } } }
  Object.assign(w.nodes.LT01, { ip: LAN + 101, mac: '02-50-AB-10-00-65' })
  const submitted = structuredClone(w)
  const data = {
    sessions: { current: { w }, past: { w: structuredClone(w), result: { passed: true } } },
  }
  restoreDevices(data)
  assert.equal(sw.portMap.PC01, 1)
  assert.equal(w.room.cables.length, 6)
  assert.equal(w.room.test, null)
  assert.equal(sw.ports[1].vlan, 1)
  assert.deepEqual(sw.startup, submitted.nodes.SW01.startup)
  assert.equal(sw.ports[3].mode, 'trunk')
  assert.equal(pc.ip, LAN + 100)
  assert.equal(w.nodes.LT01.ip, LAN + 102)
  assert.deepEqual(data.sessions.past.w, submitted)
  const restored = structuredClone(data)
  restoreDevices(data)
  assert.deepEqual(data, restored)
})
test('a blank PC recovers from a missing USB through power off, insert, POST and F12', () => {
  const w = startWorld({ sessions: {} }, 'os', 'Guided')
  const { run, panel, settle } = operator({ w })
  run('install', { os: 'Windows 11' })
  const pc = w.nodes.PC01
  delete pc.powerState
  restoreDevices({ sessions: { os: { w } } })
  panel('PC01', 'power')
  settle()
  assert.equal(pc.powerState.phase, 'boot failed')
  assert.equal(w.install.step, 1)
  panel('PC01', 'power')
  panel('PC01', 'media')
  panel('PC01', 'power')
  pc.powerState.due = 1
  run('device', { op: 'tick' })
  assert.equal(pc.powerState.phase, 'POST')
  panel('PC01', 'key', { key: 'F12' })
  panel('PC01', 'exit', { once: 'USB' })
  assert.equal(w.install.step, 2)
  assert.equal(pc.powerState.phase, 'running')
})
test('wireless association and fallback DHCP operate independently of the Ethernet link', () => {
  const { w, power, drag, open, cmd } = lab()
  power()
  open('LT01')
  const lt = w.nodes.LT01,
    r = w.nodes.R01
  assert.notEqual(lt.powerState.user, w.nodes.PC01.account)
  drag('connected:LT01:1', 'out')
  assert.ok(!linked(w, lt))
  lt.prefs = { wifi: true }
  lt.ssid = 'Office'
  r.lan = { wireless: true, ssid: 'Office', dhcp: true }
  w.scope.active = false
  assert.ok(wireless(w, lt))
  assert.ok(!ethernet(w, lt))
  assert.match(renew(w, lt), /Lease obtained from R01/)
  assert.equal(lt.gateway, r.ip)
  assert.ok(probe(w, lt, r.ip).ok)
  cmd('ipconfig /all')
  assert.match(lt.history.at(-1).output, /Ethernet adapter : Media disconnected/)
  r.lan.wireless = false
  assert.ok(!wireless(w, lt))
  cmd('Test-Connection ' + r.ip, 'PowerShell')
  assert.doesNotMatch(lt.history.at(-1).output, /Reply from/)
  assert.match(renew(w, lt), /Self-assigned 169\.254/)
  assert.equal(prefixOf('255.255.254.0'), 23)
  assert.equal(prefixOf('/24'), 24)
  assert.equal(prefixOf('255.0.255.0'), 0)
})
test('Help Desk diagnostics require measured evidence on the affected device before closure', () => {
  for (const ticket of [
    'printer',
    'dhcp',
    'threat',
    'windows',
    'login',
    'account',
    'software',
    'cable',
    'gateway',
    'dns',
  ]) {
    const w = startWorld({ sessions: {} }, 'desk', 'Assessment', ticket)
    const { run, cmd } = operator({ w })
    run('claim')
    for (const id of ['DC01', 'PC01']) {
      run('use', { id })
      for (const name of [
        'Settings',
        'Services',
        'Printers',
        'Network Settings',
        'Directory',
        'Server Manager',
        'Event Viewer',
      ])
        run('inspect', { name })
    }
    assert.ok(!investigated(w), ticket)
    assert.ok(!solved(w), ticket)
    cmd('ipconfig /all')
    cmd('ping DC01')
    if (ticket === 'printer') {
      run('review', { page: 'Services' })
      assert.ok(!investigated(w))
      run('printer', { op: 'lcd' })
      run('spool')
      assert.ok(!solved(w))
      run('print')
      assert.ok(solved(w))
      run('printer', { op: 'cable' })
      assert.ok(!solved(w))
    }
    if (ticket === 'windows') run('review', { page: 'Services' })
    if (ticket === 'software') run('review', { page: 'Apps' })
    if (ticket === 'dhcp') {
      run('use', { id: 'DC01' })
      run('scope', { ...w.scope, active: true })
    }
    if (ticket === 'threat') {
      run('review', { page: 'Security', event: 404 })
      assert.ok(!investigated(w))
      run('review', { page: 'Security', event: 1116 })
    }
    if (['login', 'account'].includes(ticket)) {
      run('use', { id: 'DC01' })
      run('review', { page: 'Directory', user: 'mia' })
    }
    if (ticket === 'dns') {
      cmd('ping ' + LAN + 1)
      cmd('nslookup ' + SITE)
    }
    assert.ok(investigated(w), ticket)
  }
})
test('pre-started desktops can lock, sleep and resume without losing windows', () => {
  const w = startWorld({ sessions: {} }, 'network', 'Guided')
  const { run, panel, settle } = operator({ w })
  const d = w.nodes.PC01
  run('inspect', { name: 'Command Prompt', running: ['Command Prompt'] })
  for (const state of ['lock', 'sleep']) {
    panel(d.id, state)
    assert.match(run('command', { line: 'ipconfig' }), /sign in/)
    if (state === 'sleep') run('power')
    assert.equal(signal(w, d.id), 'locked')
    panel(d.id, 'unlock')
    panel(d.id, 'signin', { pin: '2468' })
    settle()
    assert.equal(signal(w, d.id), 'running')
    assert.deepEqual(d.running, ['Command Prompt'])
  }
})
test('printer web management requires a reachable, signed-in session that expires on reboot', () => {
  const w = startWorld({ sessions: {} }, 'desk', 'Guided', 'printer')
  const { run } = operator({ w })
  const manage = (op) =>
    run('adminDevice', { id: 'PR01', op, method: 'web', user: 'admin', pin: '9600' })
  run('claim')
  run('spool')
  assert.match(manage('login'), /connection lost/)
  run('browse', { url: 'http://192.168.50.30' })
  assert.match(manage('pause'), /Sign in/)
  manage('login')
  manage('pause')
  assert.match(run('print'), /Printing paused/)
  run('printer', { op: 'cable' })
  assert.match(manage('pause'), /connection lost/)
  run('printer', { op: 'cable' })
  manage('pause')
  run('spool')
  run('print')
  assert.ok(solved(w))
  manage('restart')
  assert.equal(w.printer.on, false)
  assert.ok(!solved(w))
  w.printer.due = 1
  run('device', { op: 'tick' })
  assert.equal(w.printer.on, true)
  assert.match(manage('pause'), /Sign in/)
})
