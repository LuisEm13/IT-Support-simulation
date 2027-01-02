import { operator } from './device-fixture.js'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { office, startWorld, commitWorld, currentSession } from '../src/engine/office.js'
import { act } from '../src/engine/world.js'
import { grade } from '../src/engine/grading.js'
import { command, domainOK, probe, access, linked, SITE } from '../src/engine/network.js'
import { volumes } from '../src/engine/setup.js'
import { sla } from '../src/engine/desk.js'
import { taskFor } from '../src/physical/procedure.js'
import { anchor, travel } from '../src/engine/direct.js'
import { contacts } from '../src/engine/mounts.js'
const lab = () => {
  const data = { sessions: {} }
  function session(id = 'office', mode = 'Guided', ticket = 'dns') {
    const key = id + mode + ticket
    const s =
      id === 'office'
        ? office(data, mode)
        : (data.sessions[key] = { key, mode, w: startWorld(data, id, mode, ticket) })
    function run(type, p) {
      const w = structuredClone(s.w)
      const msg = act(w, type, p)
      commitWorld(data, s, w, type, p)
      return msg
    }
    const device = (id) => run('use', { id })
    const cmd = (line) => {
      run('command', { line })
      return s.w.nodes[s.w.device].history.at(-1).output
    }
    const advance = () => {
      for (let i = 0; i < 150; i++) {
        const { key, target } = taskFor(s.w)
        if (!key) return
        const t = contacts(s.w, key).find((t) => t.name === target)
        assert.ok(t)
        const msg = run('shop', {
          op: 'gesture',
          key,
          target,
          at: t.at,
          start: anchor(s.w, key),
          motion: t.motion,
          stroke: travel[t.motion] + 2,
          path: 150,
          angle: 0,
        })
        assert.equal(s.w.errors.length, 0, msg)
      }
      assert.fail('Guide did not finish')
    }
    return {
      get w() {
        return s.w
      },
      run,
      device,
      cmd,
      s,
      advance,
    }
  }
  return { session, data }
}
test('network state crosses workspaces, but submitted scores and exams stay independent', () => {
  const { session, data } = lab(),
    a = session(),
    net = session('network'),
    practice = session('office', 'Practice'),
    exam = session('network', 'Assessment')
  a.run('link', { a: 'SW01', b: 'PC01' })
  assert.match(net.cmd('ipconfig'), /disconnected/)
  assert.match(practice.cmd('ipconfig'), /Connected/)
  assert.match(exam.cmd('ipconfig'), /Connected/)
  a.run('link', { a: 'PC01', b: 'SW01' })
  net.run('network', { ...net.w.nodes.PC01, dns: '192.168.50.10', ip: '192.168.50.123', auto: false })
  assert.match(a.cmd('ipconfig /all'), /192.168.50.123/)
  net.s.result = grade(net.w)
  a.run('adapter')
  assert.equal(net.w.nodes.PC01.adapter, true)
  const restored = JSON.parse(JSON.stringify(data))
  assert.equal(currentSession(restored, 'office-Guided').w.nodes.PC01.adapter, false)
})
test('server provisioning, service status and actual lease affect the domain and office clients', () => {
  const { session } = lab(),
    a = session(),
    server = session('server')
  const operatorServer = operator(server)
  server.run('power')
  operatorServer.settle()
  server.run('serverInstall')
  operatorServer.settle()
  operatorServer.panel('DC01', 'unlock')
  operatorServer.panel('DC01', 'signin', { pin: '2468' })
  operatorServer.settle()
  server.run('network', {
    ...server.w.nodes.DC01,
    auto: false,
    ip: '192.168.50.10',
    dns: '192.168.50.10',
  })
  server.run('roles', { roles: ['DNS', 'DHCP', 'AD DS', 'File Services', 'Backup'] })
  server.run('scope', { start: 114, end: 140, active: true })
  const ad = session('ad')
  assert.equal(ad.w.nodes.DC01.os, 'Windows Server 2022')
  assert.deepEqual(ad.w.scope, server.w.scope)
  ad.run('promote', { domain: 'office.test' })
  ad.run('ou', { name: 'Support' })
  ad.run('user', { name: 'Faye', ou: 'Support' })
  ad.run('group', { name: 'Help' })
  ad.run('membership', { name: 'Faye', group: 'Help' })
  ad.run('share', { name: 'Resources', group: 'Help' })
  assert.match(a.cmd('ipconfig /renew'), /114/)
  a.run('join', { domain: 'office.test' })
  a.run('login', { name: 'Faye' })
  assert.equal(access(a.w, a.w.nodes.PC01), true)
  server.run('service', { role: 'DNS' })
  assert.equal(domainOK(a.w, a.w.nodes.PC01), false)
  server.run('service', { role: 'DNS' })
  assert.equal(domainOK(a.w, a.w.nodes.PC01), true)
  server.run('service', { role: 'DHCP' })
  assert.match(a.cmd('ipconfig /renew'), /No DHCP/)
  assert.match(command(server.w, server.w.nodes.DC01, 'Get-Service DHCPServer', 'PowerShell'), /Stopped/)
  server.run('service', { role: 'DHCP' })
  assert.match(a.cmd('ipconfig /renew'), /114/)
})
test('UPS, storage, firewall, cable and switch CLI affect the same device graph', () => {
  const { session } = lab(),
    a = session(),
    svc = session('topology')
  svc.run('rackInspect', { id: 'PP' })
  svc.run('link', { a: 'PC01', b: 'SW01' })
  a.run('login', { name: 'mia' })
  assert.equal(access(a.w, a.w.nodes.PC01), true)
  svc.run('rack', { unit: 'NAS' })
  assert.equal(access(a.w, a.w.nodes.PC01), false)
  assert.match(a.run('backup'), /offline/)
  svc.run('rack', { unit: 'NAS' })
  svc.device('DC01')
  svc.run('firewallRules', { echo: false, shares: false, remote: false })
  assert.match(a.cmd('ping 192.168.50.10'), /timed out/)
  assert.equal(access(a.w, a.w.nodes.PC01), false)
  svc.run('firewallRules', { echo: true, shares: true, remote: true })
  assert.match(a.cmd('ping 192.168.50.10'), /Reply/)
  svc.run('rack', { unit: 'UPS' })
  assert.equal(a.w.nodes.SW01.on, false)
  assert.equal(linked(a.w, a.w.nodes.PC01), false)
  svc.run('rack', { unit: 'UPS' })
  assert.equal(a.w.nodes.SW01.on, true)
  svc.device('SW01')
  for (const line of ['enable', 'conf t', 'int gi0/1', 'shutdown']) svc.run('ios', { line })
  assert.equal(linked(a.w, a.w.nodes.PC01), false)
})
test('physical inventory, OS disk and installed Ethernet driver survive a switch of workspace', () => {
  const { session } = lab(),
    a = session(),
    rig = session('hardware')
  rig.advance()
  operator(rig).settle()
  assert.match(a.cmd('systeminfo'), /16,384 MB/)
  const setup = session('os')
  setup.run('install', { os: 'Windows 11' })
  const op = operator(setup)
  op.panel('PC01', 'media')
  setup.run('power')
  setup.w.nodes.PC01.powerState.due = 1
  op.panel('PC01', 'tick')
  op.panel('PC01', 'key', { key: 'F12' })
  op.panel('PC01', 'exit', { once: 'USB' })
  setup.run('install', { op: 'selectDisk', index: 1 })
  assert.match(setup.run('install', { scheme: 'MBR', size: 180 }), /GPT/)
  assert.match(setup.run('install', { scheme: 'GPT', size: 800 }), /fit/)
  setup.run('install', { scheme: 'GPT', size: 180 })
  setup.run('install', { op: 'deletePartition' })
  setup.run('install', { scheme: 'GPT', size: 240 })
  assert.match(setup.run('install', { format: 'ext4' }), /Incompatible/)
  setup.run('install', { format: 'NTFS' })
  assert.match(setup.run('install', { name: 'User' }), /Wait/)
  for (let i = 0; i < 10; i++) setup.run('install', { op: 'copy' })
  setup.run('install', { name: 'User' })
  op.settle()
  op.panel('PC01', 'unlock')
  op.panel('PC01', 'signin', { pin: '2468' })
  op.settle()
  assert.equal(a.w.nodes.PC01.account, 'User')
  assert.equal(a.w.nodes.PC01.volume, 240)
  assert.match(JSON.stringify(volumes(a.w.nodes.PC01)), /Disk 1 · C:/)
  assert.match(a.cmd('ipconfig'), /disconnected/)
  setup.run('deviceDriver', { op: 'update', network: true, name: 'Ethernet Controller' })
  assert.match(a.cmd('ipconfig'), /Connected/)
})
test('physical patch, pull, and reconnect work from rack and installation views', () => {
  const { session } = lab(),
    a = session(),
    r = session('installation')
  const op = operator(r)
  op.mount()
  op.power()
  op.open()
  op.configure()
  op.serial()
  op.open()
  assert.equal(a.w.nodes.LT01.ip, '192.168.50.102')
  assert.equal(a.w.plant.cables.length, 6)
  op.verify()
  assert.equal(grade(r.w).passed, true)
  assert.ok(!('proof' in a.w.plant))
  assert.ok(!('configured' in a.w.plant))
  assert.equal(linked(a.w, a.w.nodes.PC01), true)
  assert.equal(probe(a.w, a.w.nodes.PC01, 'LT01').ok, true)
  a.run('link', { a: 'PC01', b: 'SW01' })
  assert.equal(r.w.room.cables.length, 5)
  assert.deepEqual(r.w.room.proof, {})
  assert.equal(r.w.room.configured, true)
  assert.equal(grade(r.w).passed, false)
  assert.equal(linked(r.w, r.w.nodes.PC01), false)
  a.run('link', { a: 'PC01', b: 'SW01' })
  assert.equal(r.w.room.cables.length, 6)
  assert.equal(linked(r.w, r.w.nodes.PC01), true)
})
test('ITSM checks the actual website, customer response and timed SLA before closing', () => {
  const { session } = lab(),
    help = session('desk')
  help.run('claim')
  help.run('triage', { value: 'High' })
  help.run('chat', { value: 'What error did you see?' })
  help.run('browse', { url: SITE })
  assert.match(help.w.nodes.PC01.browser.pages[0].reason, /DNS/)
  for (const line of [
    'ipconfig /all',
    'ping 192.168.50.1',
    'nslookup ' + SITE,
    'ipconfig /renew',
    'nslookup ' + SITE,
    'ping ' + SITE,
  ])
    help.cmd(line)
  help.run('cause', { value: 'Wrong DNS server' })
  help.run('ticketNote', { value: 'Renewed the DHCP lease and checked that the site loads.' })
  assert.match(help.run('close'), /Check/)
  help.run('browse', { url: SITE })
  assert.equal(help.w.nodes.PC01.browser.pages[0].ok, true)
  help.run('chat', { value: 'Can you try again?' })
  help.run('close')
  assert.ok(help.w.support.closed)
  assert.equal(sla('dns', help.w.support, 0).label, 'Met')
})
test('malware scan, containment, file changes and recovery affect other windows', () => {
  const { session } = lab(),
    sec = session('security')
  assert.match(sec.run('quarantine'), /scan/)
  sec.run('scan')
  sec.run('adapter')
  sec.run('quarantine')
  sec.run('adapter')
  assert.equal(sec.w.nodes.PC01.infected, false)
  sec.run('file', { op: 'new', folder: false, dest: 'Documents', name: 'Work.txt' })
  sec.run('backup')
  sec.run('file', { op: 'remove', path: 'Documents/Work.txt' })
  sec.run('restore')
  assert.equal(
    sec.w.nodes.PC01.files.some((f) => f.name === 'Work.txt'),
    true,
  )
})

test('two routers forward across a transit link only with return routes and connected ports', () => {
  const { session } = lab(),
    a = session()
  const config = (id, lines) => {
    a.device(id)
    for (const line of lines) {
      a.run('ios', { line })
      assert.doesNotMatch(a.w.nodes[id].terminal.at(-1).output, /Invalid input/)
    }
  }
  a.run('add', { kind: 'Router' })
  const router = a.w.device
  a.run('power')
  a.run('link', { a: 'PC02', b: 'SW01' })
  a.run('link', { a: 'R01', b: router })
  a.run('link', { a: router, b: 'PC02' })
  a.device('PC02')
  a.run('network', { ...a.w.nodes.PC02, ip: '10.8.1.20', gateway: '10.8.1.1', auto: false })
  config('R01', [
    'enable',
    'conf t',
    'int gi0/2',
    'ip address 10.20.1.1 255.255.255.0',
    'exit',
    'ip route 10.8.1.0 255.255.255.0 10.20.1.2',
    'end',
    'show ip route',
  ])
  assert.match(a.w.nodes.R01.terminal.at(-1).output, /via 10.20.1.2/)
  config(router, [
    'enable',
    'conf t',
    'int gi0/1',
    'ip address 10.20.1.2 255.255.255.0',
    'exit',
    'int gi0/2',
    'ip address 10.8.1.1 255.255.255.0',
    'exit',
    'ip routing',
  ])
  a.device('PC01')
  assert.match(a.cmd('ping 10.8.1.20'), /timed out/)
  config(router, ['ip route 192.168.50.0 255.255.255.0 10.20.1.1', 'end'])
  a.device('PC01')
  assert.match(a.cmd('tracert 10.8.1.20'), /10.20.1.2/)
  a.run('link', { a: 'R01', b: router })
  assert.match(a.cmd('ping 10.8.1.20'), /timed out/)
})

test('a permitted client writes a server document that a second signed-in client can read', () => {
  const { session } = lab(),
    a = session()
  a.run('login', { name: 'mia' })
  assert.match(a.run('sharedWrite', { name: 'Readme.txt', text: 'Schedule' }), /denied/)
  a.device('DC01')
  a.run('share', { name: 'Team', group: 'Staff', modify: true })
  a.device('PC01')
  a.run('sharedWrite', { name: 'Readme.txt', text: 'Schedule' })
  a.device('PC02')
  a.run('login', { name: 'mia' })
  assert.match(a.run('read'), /accessible files/)
  assert.equal(a.w.nodes.DC01.files.find((f) => f.parent === 'Local Disk (D:)/Team').text, 'Schedule')
})
