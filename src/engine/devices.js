import { install } from './setup.js'
import { appliance, port, rememberPorts } from './ios.js'
import { LAN, linked, probe, resolve, SITE } from './network.js'
import { fileSystem } from './system.js'

// The appliance's data plane is available only after firmware initialization.
// A running OS may continue serving clients while its screen is locked or dark.
export const rackPlugs = { AC: [-7.81, 0.38, 3.5], HDMI: [-7.02, 0.38, 3.5], COM: [-6.23, 0.38, 3.5] }
export const panelParts = {
  PC01: {
    monitorAC: ['AC', -1, 0.36, -0.08],
    hdmi: ['HDMI', -0.48, 0.36, -0.08],
    ac: ['AC', 1.01, 0.91, -0.1],
    psu: ['PSU', 1.01, 0.91, 0.255],
    power: ['PWR', 1.01, 0.91, 0.606],
    monitor: ['LCD', 0.48, 0.38, -0.08],
    input: ['IN', 0.0, 0.38, -0.08],
    display: ['SCREEN', 0, 1.53, -0.42],
  },
  LT01: {
    ac: ['AC', -0.94, 0.28, 0.48],
    lid: ['LID', 0.94, 0.28, 0.48],
    power: ['PWR', 0.94, 0.28, -0.03],
    display: ['SCREEN', 0, 0.85, -0.42],
  },
  DC01: { ac: ['AC', -0.43, 3.0, -0.67], power: ['PWR', 0.43, 3.0, 0.7], display: ['KVM', 0, 3.0, 0] },
  SW01: {
    ac: ['AC', -1.26, 0.68, -0.26],
    serial: ['COM', -0.58, 0.68, -0.26],
    reset: ['RST', 0.12, 0.68, -0.26],
  },
  R01: {
    ac: ['AC', -0.8, 0.55, -0.27],
    power: ['PWR', -0.28, 0.55, -0.27],
    serial: ['COM', 0.25, 0.55, -0.27],
    reset: ['RST', 0.8, 0.55, -0.27],
  },
}
export function contactAt(r, id, part) {
  const pos = r.placed[id],
    info = panelParts[id]?.[part]
  if (!pos || !info) return
  const [, x, y, z] = info
  return [pos[0] + x, 0.05 + y, pos[1] + z]
}
export const phaseOf = (d) => d?.powerState?.phase || (d?.on ? 'running' : 'off')
export const operating = (d) => phaseOf(d) === 'running' && d.on
export function signal(w, id) {
  const d = w.nodes[id],
    b = d.powerState
  if (!b) return d.on ? 'running' : 'off'
  if (w.room && id === 'PC01') {
    if (!b.monitorAC || !b.monitor) return 'off'
    if (!b.hdmi || b.input !== 'HDMI') return 'no signal'
  }
  if (w.room && id === 'LT01' && !b.lid) return 'off'
  return ['off', 'standby', 'sleeping'].includes(b.phase)
    ? id === 'PC01' && w.room
      ? 'no signal'
      : 'off'
    : b.phase
}
export function transition(d, phase, ms = 0) {
  const b = (d.powerState ??= {})
  b.phase = phase
  if (ms) b.due = Date.now() + ms
  else delete b.due
  d.on = ['locked', 'login', 'running', 'welcome'].includes(phase)
  if (['off', 'standby', 'restarting', 'shutting down'].includes(phase)) {
    d.running = []
    d.login = ''
    d.opened = ''
    d.cwd = ''
    d.cache = {}
    d.ios = { mode: 'user' }
    delete b.user
    delete b.authorized
    delete b.override
    delete d.elevated
    delete d.adminSession
    delete d.installer
    if (appliance(d)) {
      d.learned = {}
      d.counts = {}
      d.bootId = (d.bootId || 0) + 1
    }
    if (appliance(d)) d.terminal = []
  }
}
export function stageDevices(w, restoring = false) {
  for (const d of Object.values(w.nodes)) {
    if (!panelParts[d.id] || (restoring && d.powerState)) continue
    d.powerState = { input: 'HDMI', battery: d.kind === 'Laptop' ? 86 : 0 }
    transition(d, 'off')
  }
  const { SW01, PC01, LT01, DC01 } = w.nodes
  if (LT01?.account === 'Student') LT01.account = 'Mobile User'
  if (DC01?.account === 'Student') DC01.account = 'Administrator'
  if (restoring) {
    // In early saves the access VLAN was stored on the workstation.
    const n = SW01.portMap?.PC01 || 1
    SW01.ports ??= {}
    SW01.ports[n] ??= { mode: 'access', vlan: PC01.vlan || 20, on: true }
    SW01.vlans = { 1: 'default', 20: 'staging', ...SW01.vlans }
    PC01.vlan = 1
    if (LT01?.auto && LT01.ip === LAN + 101 && LT01.mac === '02-50-AB-10-00-65') {
      LT01.ip = LAN + 102
      LT01.mac = '02-50-AB-10-00-66'
    }
    w.room.test = null
    w.room.proof = {}
    if (w.room.configured) return
  } else {
    SW01.ports = { 1: { mode: 'access', vlan: 20, on: true } }
    SW01.vlans = { 1: 'default', 20: 'staging' }
    SW01.portMap = {}
  }
  Object.assign(PC01, {
    vlan: 1,
    auto: true,
    ip: '0.0.0.0',
    gateway: '0.0.0.0',
    dns: '0.0.0.0',
    prefix: 16,
  })
}
function loadFirmware(w, d) {
  const saved = d.startup || d.initialConfig
  if (saved) Object.assign(d, structuredClone(saved))
  rememberPorts(w, d)
  d.ios = { mode: 'user' }
}
export function advance(w) {
  if (w.printer?.due <= Date.now()) {
    delete w.printer.due
    w.printer.on = w.printer.ac
  }
  for (const d of Object.values(w.nodes)) {
    if (d.installer?.due <= Date.now()) {
      delete d.installer.due
      d.installer.stage = 'complete'
    }
    const b = d.powerState
    if (!b?.due || b.due > Date.now()) continue
    switch (b.phase) {
      case 'restarting':
      case 'starting':
        if (appliance(d)) transition(d, 'initializing', 1100)
        else if (d.hardware && (!d.hardware.ramGB || !d.hardware.storageGB))
          transition(d, 'hardware failure')
        else {
          if (w.rig) {
            w.rig.post = true
            w.kit.post = true
          }
          transition(d, 'POST', w.rig ? 5800 : 3500)
        }
        break
      case 'initializing':
        loadFirmware(w, d)
        transition(d, 'running')
        break
      case 'POST':
        bootVolume(w, d)
        break
      case 'booting':
        transition(d, 'locked')
        break
      case 'welcome':
        transition(d, 'running')
        break
      case 'shutting down':
        transition(d, 'standby')
        if (w.rig) {
          w.rig.live = false
          w.rig.shutdown = 'os'
          w.rig.post = w.kit.post = false
          w.rig.bios = false
          delete w.screen
        }
        break
    }
  }
}
export const firmwareDefaults = { boot: 'NVMe SSD', secure: true, virtualization: false }
function bootVolume(w, d, once) {
  const media = once || d.firmware?.boot || (w.rig && !w.rig.down ? 'USB' : firmwareDefaults.boot)
  if (!d.os && d.kind === 'Server' && d.powerState.media && media === 'USB') {
    transition(d, 'running')
    return
  }
  if (
    !d.os &&
    w.lab === 'os' &&
    d.id === 'PC01' &&
    media === 'USB' &&
    d.powerState.media &&
    w.install.step === 1
  ) {
    install(w, { boot: 'USB' }, () => {})
    transition(d, 'running')
    return
  }
  if (d.os && d.powerState.media && d.kind !== 'Server') delete d.powerState.media
  if (!d.os || media !== 'NVMe SSD') return transition(d, 'boot failed')
  transition(d, 'booting', 2200)
}
export function plug(w, id, key, connected, fail) {
  const d = w.nodes[id],
    b = d?.powerState
  if (!b || !w.room.placed[id] || !rackPlugs[panelParts[id]?.[key]?.[0]] || !!b[key] === connected)
    return fail('No compatible socket available.')
  b[key] = connected
  if (key === 'monitorAC' && !connected) b.monitor = false
  if (key === 'serial') {
    b.authorized = false
    d.ios = { mode: 'user' }
  }
  if (key === 'ac') {
    if (!connected && !b.battery) transition(d, 'off')
    if (connected && id === 'SW01') transition(d, 'starting', 450)
    else if (connected && b.phase === 'off') transition(d, 'standby')
  }
  return id + ' · ' + panelParts[id][key][0] + (connected ? ' connected' : ' disconnected')
}
export function deviceAction(w, p, fail) {
  const { id, op } = p,
    d = w.nodes[id],
    b = d?.powerState
  if (op === 'tick') {
    advance(w)
    return ''
  }
  if (op === 'back') {
    delete w.screen
    return ''
  }
  if (!b || (w.room && !w.room.placed[id])) return fail('Mount the device first.')
  const net = appliance(d)
  if (
    op === 'media' &&
    !d.os &&
    w.lab === 'os' &&
    w.install.step === 1 &&
    id === 'PC01' &&
    ['standby', 'off'].includes(b.phase)
  ) {
    b.media = !b.media
    return ''
  }
  if (op === 'display') {
    if (!w.room && !w.rig) return fail('No bench display.')
    if (net ? !b.serial || !d.on : signal(w, id) === 'off')
      return fail(net ? 'Check power and the console cable.' : 'Display off. Check its power or lid.')
    w.device = id
    w.screen = id
    if (p.pose) w.returnPose = p.pose
    return ''
  }
  if (op === 'monitor' && id === 'PC01' && w.room) {
    if (!b.monitorAC) return fail('Connect the monitor AC supply.')
    b.monitor = !b.monitor
  } else if (op === 'input' && id === 'PC01' && w.room) {
    if (!b.monitor) return fail('Turn on the monitor first.')
    b.input = b.input === 'HDMI' ? 'DisplayPort' : 'HDMI'
    return 'Input · ' + b.input
  } else if (op === 'psu' && id === 'PC01' && w.room) {
    b.psu = !b.psu
    if (!b.psu) transition(d, b.ac ? 'standby' : 'off')
    return 'PSU · ' + (b.psu ? 'I' : 'O')
  } else if (op === 'lid' && id === 'LT01') {
    b.lid = !b.lid
    if (!b.lid && (d.on || b.due)) transition(d, 'sleeping')
    if (b.lid && b.phase === 'sleeping') transition(d, 'locked')
  } else if (op === 'power' && id !== 'SW01' && !w.rig) {
    if (!b.ac && !b.battery) return fail('No power. Connect the supply.')
    if (w.room && id === 'PC01' && !b.psu) return fail('Set the power supply rocker to I.')
    if (w.room && id === 'LT01' && !b.lid) return fail('Open the laptop lid.')
    if (['off', 'standby'].includes(b.phase)) transition(d, 'starting', 450)
    else if (b.phase === 'sleeping') transition(d, 'locked')
    else if (net || ['boot failed', 'hardware failure', 'firmware', 'boot menu'].includes(b.phase))
      transition(d, 'standby')
    else if (d.on) transition(d, 'shutting down', 900)
    else return fail('Power transition in progress.')
  } else if (op === 'reset' && net && d.on && w.room) {
    if (p.ms < 2000 || !Number.isFinite(p.ms))
      return fail('Hold RESET for 2 seconds to erase this simulated startup configuration.')
    delete d.startup
    transition(d, 'restarting', 1300)
  } else if (w.device === id && ((!w.room && !w.rig) || w.screen === id)) {
    if (net) {
      if (op !== 'signin' || !d.on || !b.serial || p.pin !== '9600') return fail('Console login failed.')
      b.authorized = true
    } else if (['off', 'no signal'].includes(signal(w, id))) return fail('No display signal.')
    else if (op === 'unlock' && b.phase === 'locked') transition(d, 'login')
    else if (op === 'signin' && b.phase === 'login') {
      if (p.pin !== '2468') return fail('Incorrect training PIN.')
      b.user = d.account
      transition(d, 'welcome', 650)
    } else if (op === 'key' && b.phase === 'POST' && ['F2', 'Delete', 'F12'].includes(p.key)) {
      transition(d, p.key === 'F12' ? 'boot menu' : 'firmware')
    } else if (op === 'exit' && ['firmware', 'boot menu'].includes(b.phase)) {
      if (p.settings && b.phase === 'firmware') {
        const { boot, secure, virtualization } = p.settings
        if (!['NVMe SSD', 'USB', 'PXE'].includes(boot)) return fail('Invalid boot device.')
        d.firmware = { boot, secure: !!secure, virtualization: !!virtualization }
        if (w.rig) {
          w.rig.bios = boot === 'NVMe SSD' && w.rig.post
          w.kit.boot = boot
        }
      }
      bootVolume(w, d, b.phase === 'boot menu' ? p.once : null)
    } else if (op === 'restart' && (d.on || ['boot failed', 'hardware failure'].includes(b.phase)))
      transition(d, 'restarting', 800)
    else if (op === 'sleep' && operating(d)) transition(d, 'sleeping')
    else if (op === 'lock' && operating(d)) transition(d, 'locked')
    else return fail('Device control unavailable in this state.')
  } else return fail('Use the device display.')
  return ''
}
export const peers = ['SW01', 'DC01', 'LT01', 'R01']
export function ipv4Ready(w) {
  const d = w.nodes.PC01
  return !!(
    w.room.configured &&
    !d.auto &&
    d.ip === LAN + 100 &&
    d.gateway === LAN + 1 &&
    d.dns === LAN + 10 &&
    d.prefix === 24
  )
}
export function accessReady(w) {
  const { SW01: s, PC01: p } = w.nodes,
    i = port(w, s, p.id)
  return s.on && s.portMap?.PC01 === 1 && i.mode === 'access' && i.vlan === 1 && i.on && linked(w, p)
}
export function signature(w) {
  return JSON.stringify([
    w.links,
    w.stopped,
    w.noDns,
    w.noForward,
    w.records,
    ...Object.values(w.nodes).map((d) => [
      d.on,
      d.driver,
      d.adapter,
      d.lan,
      d.ssid,
      d.prefs?.wifi,
      d.ip,
      d.dns,
      d.altDns,
      d.prefix,
      d.auto,
      d.gateway,
      d.vlan,
      d.ports,
      d.portMap,
      d.rules,
      d.firewall,
      d.nat,
      d.route,
      d.routing,
      d.routes,
      d.trunk,
    ]),
  ])
}
export function verification(w, type, p, previous) {
  const r = w.room,
    pc = w.nodes.PC01
  if (signature(w) !== previous) {
    r.proof = {}
    r.test = null
  }
  if (w.device !== 'PC01' || !operating(pc)) return
  const proof = (r.proof ??= {})
  if (
    type === 'network' ||
    (type === 'command' &&
      /^new-netipaddress\b/i.test(p.line.trim()) &&
      pc.history.at(-1)?.output?.startsWith('Ethernet '))
  )
    r.configured = true
  if (type !== 'command' || !ipv4Ready(w)) return
  const line = p.line.trim().toLowerCase()
  const row = pc.history.at(-1)
  if (
    row?.line !== p.line ||
    /not recognized|timed out|could not find|failed|syntax of the command/i.test(row.output)
  )
    return
  if (['ipconfig /all', 'get-netipconfiguration'].includes(line) && row.output.includes(pc.ip))
    proof.address = true
  if (!accessReady(w)) return
  if (
    ['nslookup ' + SITE, 'resolve-dnsname ' + SITE].includes(line) &&
    row.output.includes('Address: ') &&
    resolve(w, pc, SITE)
  )
    proof.dns = true
  const target = /^(ping|test-connection) (\S+)$/.exec(line)?.[2]
  if (target) {
    const check = probe(w, pc, target)
    if (check.ok && row.output.includes('Reply from ') && peers.includes(check.peer?.id))
      proof[check.peer.id] = true
  }
  if (peers.every((id) => proof[id])) r.test = peers.map((id) => ({ id, ok: true }))
}
export function documented(w) {
  return fileSystem(w.nodes.PC01).some(
    (f) =>
      !f.folder &&
      /\.txt$/i.test(f.name) &&
      [LAN + 100 + ' ', LAN + 1 + ' ', LAN + 10 + ' ', 'vlan 1 '].every((token) =>
        (' ' + (f.text || '').toLowerCase().replace(/[,;\s/]+/g, ' ') + ' ').includes(token),
      ),
  )
}
export function proven(w) {
  const pc = w.nodes.PC01,
    r = w.room
  return !!(
    ipv4Ready(w) &&
    accessReady(w) &&
    r.proof?.address &&
    r.proof.dns &&
    r.test?.length === 4 &&
    peers.every((id) => r.proof[id] && probe(w, pc, w.nodes[id].ip).ok) &&
    resolve(w, pc, SITE) &&
    documented(w)
  )
}
export function nextControl(w) {
  const r = w.room,
    pc = w.nodes.PC01
  const cue = (text, key = null, target = null) => ({ text, key, target })
  for (const id of ['SW01', 'R01', 'DC01', 'LT01', 'PC01']) {
    const d = w.nodes[id],
      b = d.powerState || {}
    const click = (part, text) => cue(id + ' · ' + text, 'panel:' + id + ':' + part)
    const lead = (kind, part, label) =>
      cue(
        'Drag ' + kind + ' from the lower left to ' + id + ' ' + label + ' and press down.',
        'lead:' + kind,
        id + ':' + part,
      )
    if (!b.ac && !b.battery) return lead('AC', 'ac', 'AC')
    if (id === 'LT01' && !b.lid) return click('lid', 'Open the lid with LID.')
    if (id === 'PC01') {
      if (!b.monitorAC) return lead('AC', 'monitorAC', 'monitor AC on the left')
      if (!b.hdmi) return lead('HDMI', 'hdmi', 'HDMI')
      if (!b.psu) return click('psu', 'Set the PSU rocker to I.')
      if (!b.monitor) return click('monitor', 'Press LCD to turn on the monitor.')
      if (b.input !== 'HDMI') return click('input', 'Press IN to select HDMI.')
    }
    if (!d.on && !b.due && id !== 'SW01' && !['boot failed', 'firmware', 'boot menu'].includes(b.phase))
      return click('power', 'Press PWR on the chassis.')
  }
  const display = () =>
    cue('Click the PC01 monitor. Sign in with the training PIN.', 'panel:PC01:display')
  if (w.screen === 'PC01' && !operating(pc))
    return cue('Wait for POST and startup. Click the lock screen and use the displayed training PIN.')
  if (!ipv4Ready(w))
    return w.screen === 'PC01'
      ? cue(
          'Start › Settings › Network & Internet › Ethernet › Edit › Manual › IPv4. Use 192.168.50.100/24, gateway 192.168.50.1 and DNS 192.168.50.10.',
        )
      : display()
  if (!accessReady(w)) {
    if (w.screen === 'SW01')
      return cue(
        'Check show vlan brief. Enter enable, configure terminal, interface gi0/1, switchport mode access, switchport access vlan 1, end. Save with copy running-config startup-config.',
      )
    if (!w.nodes.SW01.powerState?.serial)
      return cue(
        'Return to the bench. Drag the portable terminal COM lead to SW01 COM and press down.',
        'lead:COM',
        'SW01:serial',
      )
    return cue('Click the seated COM plug on SW01 to use the serial terminal.', 'jack:SW01:serial')
  }
  if (w.screen !== 'PC01' && !proven(w)) return display()
  if (!r.proof?.address) return cue('In Command Prompt on PC01, run ipconfig /all.')
  for (const id of peers)
    if (!r.proof[id]) return cue('On PC01 run ping ' + w.nodes[id].ip + ' to check ' + id + '.')
  if (!r.proof.dns) return cue('Run nslookup ' + SITE + ' on PC01 to check DNS.')
  if (!documented(w))
    return cue(
      'Save a .txt file with IP, gateway, DNS and VLAN. In Command Prompt use cd Documents then echo 192.168.50.100/24 192.168.50.1 192.168.50.10 VLAN 1 > install.txt',
    )
  return cue('Work order verified. Review the results and finish the lab.')
}
