import { printerControl, printerStatus, printerDefaults, installer } from './peripherals.js'
import { browse, administer, tabs } from './browser.js'
import { install } from './setup.js'
import { changePatch, rackAction, inspectRack } from './infrastructure.js'
import { manipulate } from './direct.js'
import { prepareRig, rigAction } from './rig.js'
import {
  deviceAction,
  operating,
  signal,
  signature,
  verification,
  stageDevices,
  transition,
} from './devices.js'
import { prepareRoom, terminate } from './wiring.js'
import { ios, prompt, rememberPorts, appliance } from './ios.js'
import { administrative, logEvent, fileAction, fileSystem } from './system.js'
import { configServices } from './services.js'
import { respond, profileFor } from './customer.js'
import {
  classification,
  classify,
  closureHint,
  documented,
  invalidateVerification,
  solved,
} from './desk.js'
export { solved, investigated } from './desk.js'
import {
  addressError,
  machine,
  LAN,
  SITE,
  command,
  probe,
  reachable,
  domainOK,
  dnsOK,
  serviceOn,
  hasRole,
  devices,
  access,
  sharedFolder,
  sharedFiles,
  renew,
  validIP,
  linked,
} from './network.js'
import { roles, tickets, parts, standards } from './catalog.js'

const end = () => ({ stage: 0, wires: [6, 3, 4, 1, 5, 7, 2, 0], fault: 'None' })
export function createWorld(lab, ticket = 'dns', workshop = false) {
  const build = lab === 'server' || lab === 'ad',
    dc = machine('DC01', 'Server', 10),
    pc = machine('PC01', 'PC', 100),
    second = machine('PC02', 'PC', 101)
  const w = {
    lab,
    ticket,
    device: build ? 'DC01' : 'PC01',
    nodes: {
      DC01: dc,
      PC01: pc,
      PC02: second,
      SW01: machine('SW01', 'Switch', 2),
      R01: machine('R01', 'Router', 1),
    },
    links: ['PC01', 'PC02', 'DC01', 'R01'].map((i) => [i, 'SW01']),
    roles: build ? [] : [...roles],
    domain: build ? '' : 'training.local',
    scope: { start: 100, end: 199, active: !build },
    users: build ? [] : [{ name: 'mia', ou: 'Office', group: 'Staff', locked: false }],
    ous: build ? [] : ['Office'],
    groups: build ? [] : ['Staff'],
    share: build ? { name: '', group: '' } : { name: 'Team', group: 'Staff' },
    policy: false,
    min: 8,
    limit: 5,
    least: false,
    backup: false,
    reported: false,
    logs: [],
    errors: [],
    evidence: {},
    kit: { placed: [], boot: 'USB', post: false },
    cable: { type: 'Straight-through', standard: 'T568B', ends: [end(), end()], result: null },
    install: { step: 0, os: 'Windows 11', scheme: 'GPT' },
    support: {
      claimed: false,
      triage: '',
      chat: [],
      cause: '',
      notes: '',
      closed: false,
      escalated: false,
      confirmed: false,
    },
  }
  for (const d of devices(w)) {
    d.domain = ['PC', 'Server'].includes(d.kind) ? w.domain : ''
    d.updater = true
  }
  if (build) {
    dc.os = ''
    dc.ip = dc.dns = '0.0.0.0'
    dc.auto = true
    for (const d of [pc, second]) renew(w, d)
  }
  if (lab === 'os') {
    pc.os = ''
    pc.driver = pc.adapter = false
    pc.volume = 0
  }
  if (lab === 'network' || (lab === 'desk' && ticket === 'dns')) pc.dns = LAN + 99
  if (lab === 'topology' || (lab === 'desk' && ticket === 'cable')) w.links.shift()
  if (lab === 'topology') second.vlan = 20
  if (lab === 'security' || (lab === 'desk' && ticket === 'threat')) {
    pc.infected = true
    pc.firewall = false
    w.logs.push('Security alert · PC01 · Invoice.pdf.exe detected in Downloads')
  }
  if (lab === 'desk') {
    w.support.customer = profileFor(ticket)
    w.support.workflow = 2
    w.support.created = Date.now()
    if (ticket === 'dns') w.evidence.reportedResolver = pc.dns
    if (ticket === 'login') w.users[0].locked = true
    if (ticket === 'account') {
      w.users[0].group = ''
      pc.login = 'mia'
    }
    if (ticket === 'dhcp') {
      w.scope.active = false
      renew(w, pc)
    }
    if (ticket === 'printer') {
      pc.spool = false
      pc.queue = 3
    }
    if (ticket === 'gateway') pc.gateway = LAN + 254
    if (ticket === 'windows') pc.updater = false
  }
  devices(w).forEach((n) => rememberPorts(w, n))
  if (pc.infected) logEvent(w, pc, 'report', w.logs[0])
  if ((lab === 'hardware' && workshop) || lab === 'teardown') prepareRig(w)
  if (lab === 'cable' && workshop) w.cable.physical = true
  if (lab === 'installation') prepareRoom(w)
  return w
}
export function cableMap(c) {
  const [a, b] = c.ends
  if (a.stage < 8 || b.stage < 8) return null
  return a.wires.map((wire, i) => {
    const pin = b.wires.indexOf(wire)
    if (a.fault === 'Open' || b.fault === 'Open') {
      if (i === 2) return 'Open'
    }
    if ((a.fault === 'Short' || b.fault === 'Short') && i < 2) return 'Short'
    return pin + 1
  })
}
export const correctEnd = (c, i) =>
  standards[
    i === 0 || c.type === 'Straight-through' ? c.standard : c.standard === 'T568A' ? 'T568B' : 'T568A'
  ]
export const cablePass = (c) =>
  !!c.result &&
  c.ends.every(
    (side, i) =>
      side.stage === 8 && side.fault === 'None' && side.wires.every((v, j) => correctEnd(c, i)[j] === v),
  )

const properName = (s) => typeof s === 'string' && /^[\w-][\w -]{0,30}$/.test(s)
export function act(w, type, p = {}) {
  const s = w.support
  if (w.lab === 'desk') {
    if (
      !(type === 'device' && p.op === 'tick') &&
      !['view', 'use', 'running', 'inspect'].includes(type)
    ) {
      if (s.closed && type !== 'reopen')
        return 'This incident is closed. Reopen it before making changes.'
      if (s.escalated && type !== 'claim')
        return 'Reclaim this incident from Tier 2 before making changes.'
      if (!s.claimed && !['claim', 'triage', 'classify'].includes(type))
        return 'Claim this ticket before making changes.'
    }
    if (type === 'claim' && s.claimed && !s.escalated) return ''
    if (
      type === 'chat' &&
      (!p.value?.trim() || p.value.length > 600 || s.chat.some((row) => p.id && row[2]?.id === p.id))
    )
      return ''
  }
  const before = w.errors.length,
    d = w.nodes[w.device]
  if (w.room && !w.nodes.PC01.powerState) stageDevices(w, true)
  const beforeNetwork = w.room && signature(w)
  if (w.rig && !w.nodes.PC01.powerState)
    w.nodes.PC01.powerState = {
      phase: w.rig.live ? (w.rig.down || w.rig.bios ? 'running' : 'boot failed') : 'off',
    }
  const msg = perform(w, type, p),
    error = w.errors.length > before
  if (w.room) verification(w, error ? 'error' : type, p, beforeNetwork)
  if (w.lab === 'desk') {
    invalidateVerification(w)
    if (
      !error &&
      ((type === 'power' && d.id === 'PC01' && d.on) ||
        (type === 'device' &&
          p.op === 'tick' &&
          w.nodes.PC01.powerState?.phase === 'locked' &&
          w.nodes.PC01.pendingRestart))
    ) {
      s.restarts = (s.restarts || 0) + 1
      w.nodes.PC01.pendingRestart = false
    }
    // Customer memory records visible actions, never commands, usernames or private notes.
    if (
      d.id === 'PC01' &&
      [
        'power',
        'update',
        'print',
        'app',
        'pdf',
        'browse',
        'login',
        'quarantine',
        'adapter',
        'scan',
      ].includes(type)
    ) {
      const action = type === 'power' ? (d.on ? 'restart' : 'shutdown') : type
      s.attempts = [...(s.attempts || []), action].slice(-6)
    }
    if (type === 'command') recordTicket(w, 'Diagnostic command on ' + d.host)
    if (type === 'inspect' && p.name) recordTicket(w, 'Inspected ' + p.name + ' on ' + d.host)
    if (type === 'browse')
      recordTicket(
        w,
        d.host + ' · Browser test ' + (d.browser?.pages[d.browser.index]?.ok ? 'succeeded' : 'failed'),
      )
  }
  if (msg) {
    logEvent(w, d, type, msg, error)
    if (w.lab === 'desk' && type !== 'running') recordTicket(w, msg)
  }
  if (type === 'chat' || type === 'triage' || type === 'cause')
    recordTicket(
      w,
      type === 'chat'
        ? 'Requester conversation updated'
        : type === 'triage'
          ? 'Priority changed to ' + p.value
          : 'Diagnosis updated',
    )
  return msg
}
function recordTicket(w, msg) {
  w.support.timeline = [{ time: Date.now(), msg }, ...(w.support.timeline || [])].slice(0, 100)
}
function perform(w, type, p = {}) {
  const d = w.nodes[w.device],
    dc = w.nodes.DC01,
    pc = w.nodes.PC01,
    e = w.evidence,
    s = w.support,
    c = w.cable,
    k = w.kit,
    t = tickets[w.ticket]
  const fail = (msg) => {
    w.errors.push(msg)
    return msg
  }
  let msg = ''
  const physical = w.rig || w.room || c.physical
  if (
    physical &&
    ['part', 'post', 'boot', 'cableType', 'swap', 'nextWire', 'cut', 'fault', 'tester', 'link'].includes(
      type,
    )
  )
    return fail('Physical interaction required. Grab the object in the 3D workspace.')
  if (type === 'printer' && !physical) return printerControl(w, p.op, fail)
  if (type === 'device') {
    if (p.op === 'tick' || p.op === 'back' || w.room || w.rig) return deviceAction(w, p, fail)
    if (p.id !== d.id) return fail('Select the device first.')
    if (p.op === 'power' && w.rack?.ups === false && (d.kind === 'Server' || appliance(d)))
      return fail('Restore UPS output.')
    if (['lock', 'sleep'].includes(p.op) && d.os && d.on && !appliance(d))
      d.powerState ??= { ac: true, phase: 'running', user: d.login || d.account }
    return deviceAction(w, p, fail)
  }
  if (w.rig && !['view', 'shop'].includes(type) && (w.screen !== d.id || !operating(d)))
    return fail('Use the bench monitor after startup.')
  if (
    !physical &&
    d.powerState &&
    !operating(d) &&
    ![
      'view',
      'use',
      'power',
      'rack',
      'rackInspect',
      'link',
      'add',
      'claim',
      'triage',
      'classify',
      'chat',
      'resolutionNote',
      'notes',
      'cause',
      'reopen',
      'escalate',
      'close',
    ].includes(type)
  )
    return fail('Start the device and sign in first.')
  if (!physical && !d.on && ['network', 'command', 'adapter', 'inspect', 'browse', 'ios'].includes(type))
    return fail('Power on the device first.')
  if (w.room && !['view', 'shop'].includes(type)) {
    if (
      w.screen !== d.id ||
      !operating(d) ||
      (appliance(d)
        ? !d.powerState?.serial || !d.powerState.authorized || type !== 'ios'
        : signal(w, d.id) !== 'running')
    )
      return fail('Use the powered device and sign in first.')
    if (['use', 'add', 'link', 'route', 'rack', 'connect'].includes(type))
      return fail('Use the bench connections.')
  }
  if (type === 'shop') {
    if (physical && p.op === 'gesture') msg = manipulate(w, p, fail)
    else if (w.cable.physical && ['standard', 'fault'].includes(p.op)) msg = terminate(w, p, fail)
    else return fail('Physical interaction required. Grab the object in the 3D workspace.')
    if (msg && msg !== w.errors.at(-1)) w.logs.unshift(msg)
    return msg
  }
  if (
    [
      'dnsAdd',
      'dnsDelete',
      'dnsConfig',
      'reserve',
      'exclude',
      'leaseDelete',
      'dhcpRemove',
      'dhcpOptions',
      'dhcpV6',
    ].includes(type)
  )
    return configServices(w, d, type, p, fail)
  const handled = administrative(w, d, type, p, fail)
  if (handled !== undefined) return handled
  switch (type) {
    case 'tabs':
      return tabs(d, p, fail)
    case 'adminDevice':
      return administer(w, d, p, fail)
    case 'remoteIOS':
      return administer(w, d, { ...p, op: 'line' }, fail)
    case 'browse':
      return browse(w, d, p, fail)
    case 'firewallRules':
      d.rules = { echo: !!p.echo, shares: !!p.shares, remote: !!p.remote }
      if (d === dc && d.firewall && !d.rules.shares) for (const n of devices(w)) n.opened = ''
      msg = 'Inbound firewall rules saved.'
      break
    case 'scan':
      d.scan = {
        time: Date.now(),
        path: d.infected ? 'Downloads/Invoice.pdf.exe' : '',
        count: d.infected ? 1 : 0,
      }
      if (d === pc) e.scan = true
      msg = d.infected
        ? 'Security scan · threat found in Downloads/Invoice.pdf.exe.'
        : 'Security scan · no active threats.'
      break
    case 'ios': {
      if (!appliance(d) || !d.on) return fail('Console connection refused.')
      const prefix = prompt(d),
        output =
          /^ping \S+$/i.test(p.line.trim()) && ['priv', 'user'].includes(d.ios?.mode || 'user')
            ? probe(w, d, p.line.trim().split(/\s+/)[1]).ok
              ? '!!!!!\nSuccess rate is 100 percent (5/5)'
              : '.....\nSuccess rate is 0 percent (0/5)'
            : ios(w, d, p.line)
      d.terminal = [...(d.terminal || []), { prefix, line: p.line, output }].slice(-90)
      if (!output && prefix.includes('config')) logEvent(w, d, type, p.line)
      return ''
    }
    case 'view':
      w.view = { ...w.view, ...p }
      return ''
    case 'use':
      if (p.surface) w.view = { ...w.view, surface: p.surface }
      if (w.nodes[p.id]) w.device = p.id
      break
    case 'review':
      if (d === pc && p.page === 'Services') {
        e.Services = true
        return (
          'Print Spooler · ' +
          (d.spool ? 'Running' : 'Stopped') +
          '　Windows Update · ' +
          (d.updater ? 'Running' : 'Stopped')
        )
      }
      if (
        d === dc &&
        p.page === 'Directory' &&
        p.user === 'mia' &&
        hasRole(w, 'AD DS') &&
        w.users.some((user) => user.name === p.user)
      )
        e.Directory = true
      if (
        d === pc &&
        p.page === 'Security' &&
        p.event === 1116 &&
        d.events?.some((event) => event.log === 'Security' && event.id === p.event)
      )
        e['Event Viewer'] = true
      if (d === dc && p.page === 'DHCPServer' && serviceOn(w, 'DHCP') && w.scope.active)
        e.dhcpVerified = true
      if (d === pc && p.page === 'Apps') e.Settings = e.reviewedApps = true
      if (d === pc && p.page === 'Windows Update' && d.updates && d.updater) e.checkedUpdate = true
      if (d === pc && p.page === 'Ethernet') e.config = true
      return ''
    case 'inspect':
      if (p.running) {
        d.running = p.running
        d.openCounts ??= {}
        d.openCounts[p.name] = (d.openCounts[p.name] || 0) + 1
      }
      if (w.version >= 2 && w.lab === 'desk') return ''
      if (
        [
          'Network Settings',
          'Settings',
          'Services',
          'Event Viewer',
          'Printers',
          'Directory',
          'Server Manager',
          'Task Manager',
          'Device Manager',
          'Disk Management',
        ].includes(p.name)
      ) {
        if (w.lab !== 'desk' || (['Directory', 'Server Manager'].includes(p.name) ? d === dc : d === pc))
          e[p.name] = true
        if (d === pc && p.name === 'Network Settings' && w.lab === 'desk') e.config = true
        if (w.version >= 2 && w.ticket === 'software' && p.name === 'Settings' && !p.page)
          e.Settings = !!e.reviewedApps
      }
      break
    case 'elevate':
      if (w.least && d.kind !== 'Server') return fail('Administrator privileges are required.')
      d.elevated = !!p.value
      return ''
    case 'command': {
      const shutdown = /^shutdown\s+\/([sr])(?:\s+\/t\s+0)?$/i.exec(p.line.trim())
      if (shutdown) {
        d.powerState ??= { ac: true }
        transition(d, shutdown[1].toLowerCase() === 's' ? 'shutting down' : 'restarting', 900)
        return ''
      }
      const output = command(w, d, p.line, p.shell)
      if (w.lab === 'desk' && p.shell === 'PowerShell') {
        if (
          d === pc &&
          /^get-service\b/i.test(p.line.trim()) &&
          new RegExp(
            '(?:Running|Stopped)\\s+' + (w.ticket === 'windows' ? 'wuauserv' : 'Spooler') + '\\b',
            'i',
          ).test(output)
        )
          e.Services = true
        if (/^get-aduser\b/i.test(p.line.trim()) && /SamAccountName\s*:\s*mia\b/i.test(output))
          e.Directory = true
        if (d === dc && /^get-service\b/i.test(p.line.trim()) && /Running\s+DHCPServer/i.test(output))
          e['Server Manager'] = true
      }
      if (
        d === dc &&
        p.shell === 'PowerShell' &&
        /get-service/i.test(p.line) &&
        /Running\s+DHCPServer\b/i.test(output) &&
        w.scope.active
      )
        e.dhcpVerified = true
      if (/failed|timed out|No DHCP|could not find|not recognized/i.test(output))
        logEvent(
          w,
          d,
          type,
          /not recognized/i.test(output)
            ? 'Unsupported simulation command.'
            : 'Network diagnostic failed.',
        )
      if (/^ipconfig \/renew$/i.test(p.line.trim())) logEvent(w, d, 'network', output)
      if (d === pc && p.line.toLowerCase().trim() === 'ping ' + SITE && probe(w, d, SITE).ok)
        e.site = true
      if (
        p.line.toLowerCase().trim() === 'cls' ||
        (p.shell === 'PowerShell' && ['clear', 'clear-host'].includes(p.line.toLowerCase().trim()))
      )
        d.history = d.history.filter((row) => row.shell !== p.shell)
      else
        d.history = [...d.history, { line: p.line, output, shell: p.shell, prefix: p.prefix }].slice(-55)
      return ''
    }
    case 'network': {
      const { host, ip, prefix, dns, gateway, auto, altDns = '' } = p
      const vlan = w.room || w.version >= 2 ? d.vlan : (p.vlan ?? d.vlan)
      if ((w.room || w.version >= 2) && p.vlan !== undefined && p.vlan !== d.vlan)
        return fail('Configure the access port on SW01.')
      if (appliance(d)) return fail('Use the device CLI.')
      const reason = addressError(w, d, p)
      if (reason) return fail(reason)
      if (
        !/^[a-zA-Z][a-zA-Z0-9-]{0,14}$/.test(host) ||
        devices(w).some((x) => x !== d && x.host.toLowerCase() === host.toLowerCase())
      )
        return fail('Use a unique computer name.')
      if (
        ![ip, dns, gateway].every(validIP) ||
        !Number.isInteger(prefix) ||
        prefix < 1 ||
        prefix > 32 ||
        !Number.isInteger(vlan) ||
        vlan < 1 ||
        vlan > 4094
      )
        return fail('Check IPv4 addresses and subnet prefix (1–32).')
      Object.assign(d, { host, ip, prefix, dns, gateway, vlan, auto, altDns })
      if (auto && p.request) {
        msg = renew(w, d)
        if (d === pc && msg.startsWith('Lease')) e.renew = true
      } else msg = 'Adapter settings saved.'
      if (d === pc) {
        e.web = e.retest = e.verified = e.site = false
        d.opened = ''
      }
      break
    }
    case 'power':
      if (w.rack?.ups === false && (d.kind === 'Server' || appliance(d)))
        return fail('Restore UPS output before starting rack equipment.')
      if (w.rig || w.room) {
        transition(d, 'shutting down', 900)
        return ''
      }
      if (!appliance(d) && w.version >= 2) {
        if (d.powerState?.phase === 'sleeping') {
          transition(d, 'locked')
          return ''
        }
        if (d.powerState?.due) return fail('Wait for the power transition.')
        if (d.on) {
          transition(d, 'shutting down', 900)
          return ''
        }
        d.powerState ??= { phase: 'standby', ac: true }
        d.powerState.ac = true
        return deviceAction(w, { id: d.id, op: 'power' }, fail)
      }
      if (appliance(d)) {
        d.bootId = (d.bootId || 0) + 1
        d.learned = {}
        d.counts = {}
        delete d.powerState
      }
      d.on = !d.on
      d.running = []
      d.view = {}
      d.shutdown = !!d.prefs?.['skipFile Explorer']
      d.securityStopped = !!d.prefs?.skipSecurity
      d.cwd = ''
      if (d.on && appliance(d)) {
        const saved = d.startup || d.initialConfig
        if (saved) Object.assign(d, structuredClone(saved), { portMap: d.portMap })
        rememberPorts(w, d)
        d.ios = { mode: 'user' }
        d.terminal = []
      }
      d.login = ''
      d.opened = ''
      msg = d.on ? 'Power on' : 'Powered off'
      break
    case 'wifi': {
      const r = w.nodes.R01
      if (d.kind !== 'Laptop' || !d.prefs?.wifi || !r.on || !r.lan?.wireless)
        return fail('No wireless network available.')
      d.ssid = d.ssid === r.lan.ssid ? '' : r.lan.ssid
      if (d.ssid && d.auto) return renew(w, d)
      return d.ssid ? 'Associated with ' + d.ssid : 'Wireless disconnected.'
    }
    case 'adapter':
      if (!d.driver) return fail('Install the network driver first.')
      d.adapter = !d.adapter
      if (!d.adapter && d.infected) e.isolated = true
      msg = d.adapter ? 'Adapter connected' : 'Adapter disabled'
      break
    case 'rack':
      msg = rackAction(w, p, fail)
      break
    case 'rackInspect':
      w.view = { ...w.view, unit: p.id }
      msg = inspectRack(w, p.id)
      break
    case 'link':
      msg = changePatch(w, p.a, p.b, fail)
      if (!w.errors.includes(msg)) e.patch = true
      break
    case 'add': {
      if (devices(w).length >= 14) return fail('Rack is full.')
      const id =
        { PC: 'PC', Server: 'SRV', Switch: 'SW', Router: 'R', Laptop: 'LT' }[p.kind] +
        (devices(w).length + 1)
      w.nodes[id] = machine(id, p.kind, 10 + devices(w).length)
      w.nodes[id].on = false
      w.device = id
      msg = id + ' added. Connect a cable.'
      break
    }
    case 'route':
      if (w.version >= 2) return fail('Configure routing through the router console.')
      if (p.route && !validIP(p.route)) return fail('Use the IPv4 network address.')
      if (d.kind === 'Router' && p.route && (!validIP(p.nextHop) || !p.route.endsWith('.0')))
        return fail('Enter a /24 network and an IPv4 next hop.')
      if (d.kind === 'Router')
        Object.assign(d, {
          route: p.route,
          nextHop: p.nextHop,
          routes: p.route
            ? [{ network: p.route, nextHop: p.nextHop, bits: 24, mask: '255.255.255.0' }]
            : [],
          nat: p.nat,
          routing: p.routing,
        })
      d.trunk = !!p.trunk
      msg = 'Forwarding settings applied.'
      break
    case 'serverInstall':
      if (d === dc) {
        if (dc.os) return fail('Server is already installed.')
        dc.os = 'Windows Server 2022'
        if (w.version >= 2) {
          dc.account = 'Administrator'
          dc.firmware = { boot: 'NVMe SSD', secure: true, virtualization: false }
          transition(dc, 'booting', 1500)
        }
        msg = 'Windows Server installed.'
      }
      break
    case 'role':
      if (w.version >= 2) return fail('Use the Add Roles and Features Wizard in Server Manager.')
      if (d !== dc || !dc.os || !dc.on || !roles.includes(p.role))
        return fail('Open Server Manager on DC01.')
      w.roles = w.roles.includes(p.role) ? w.roles.filter((x) => x !== p.role) : [...w.roles, p.role]
      msg = 'Roles updated.'
      break
    case 'promote':
      if (
        d !== dc ||
        !hasRole(w, 'AD DS') ||
        !hasRole(w, 'DNS') ||
        dc.auto ||
        dc.ip === '0.0.0.0' ||
        dc.dns !== dc.ip ||
        !/^([a-z0-9-]+\.)+[a-z]{2,}$/i.test(p.domain)
      )
        return fail('Check AD DS, DNS, static IP, preferred DNS and domain name.')
      w.domain = dc.domain = p.domain.toLowerCase()
      msg = 'DC01 promoted to domain controller.'
      break
    case 'scope':
      if (
        d !== dc ||
        !hasRole(w, 'DHCP') ||
        p.start < 1 ||
        p.end > 254 ||
        p.end < p.start ||
        ![p.start, p.end].every(Number.isInteger)
      )
        return fail('Install DHCP and choose a valid scope (1–254).')
      w.scope = { start: p.start, end: p.end, active: p.active }
      if (w.lab === 'desk' && p.active) e['Server Manager'] = true
      e.scope = true
      e.dhcpVerified = false
      msg = 'DHCP scope saved.'
      break
    case 'ou':
    case 'group':
    case 'user': {
      if (!w.domain || d !== dc || !hasRole(w, 'AD DS') || !properName(p.name))
        return fail('A domain and a valid name are required.')
      const items = type === 'ou' ? w.ous : type === 'group' ? w.groups : w.users
      if (items.some((x) => (x.name || x).toLowerCase() === p.name.toLowerCase()))
        return fail('That name already exists.')
      if (type === 'user' && !w.ous.includes(p.ou)) return fail('Choose an organizational unit.')
      items.push(type === 'user' ? { name: p.name, ou: p.ou, locked: false, group: '' } : p.name)
      msg = 'Directory object created.'
      break
    }
    case 'membership':
    case 'lock': {
      const u = w.users.find((u) => u.name === p.name)
      if (!u || d !== dc) return fail('Select an existing account on DC01.')
      if (w.lab === 'desk' && u.name === 'mia') e.Directory = true
      if (type === 'lock') {
        u.locked = !u.locked
        u.attempts = 0
      } else if (w.groups.includes(p.group) || !p.group) u.group = p.group
      for (const node of devices(w))
        if (node.login === u.name) {
          node.opened = ''
          if (u.locked) node.login = ''
        }
      msg = 'Account updated.'
      break
    }
    case 'share':
      if (d !== dc || !hasRole(w, 'File Services') || !w.groups.includes(p.group) || !properName(p.name))
        return fail('Check the folder name, group and File Services role.')
      if (w.rack?.storage === false) return fail('Storage array offline.')
      dc.files ??= structuredClone(fileSystem(dc))
      {
        const parent = 'Local Disk (D:)'
        const current = dc.files.find(
          (f) => f.parent === parent && f.name.toLowerCase() === p.name.toLowerCase(),
        )
        if (current && !current.folder) return fail('A file with this name already exists.')
        if (!current)
          dc.files.push(
            { name: p.name, parent, folder: true },
            { name: 'Readme.txt', parent: parent + '/' + p.name, text: 'Welcome to the team.' },
          )
        w.share = { name: current?.name || p.name, group: p.group, modify: !!p.modify }
      }
      for (const node of devices(w)) node.opened = ''
      msg = (p.modify ? 'Modify' : 'Read') + ' access granted to ' + p.group + '.'
      break
    case 'policy':
      if (d !== dc || !hasRole(w, 'Group Policy')) return fail('Install Group Policy on DC01.')
      w.policy = !w.policy
      msg = 'Screen lock policy updated.'
      break
    case 'join':
      if (d.dns !== dc.ip || !dnsOK(w) || w.noZone)
        return fail(
          'Domain controller unavailable. DNS cannot locate domain records using ' + d.dns + '.',
        )
      if (!domainOK(w, d) || w.domain !== p.domain.toLowerCase())
        return fail(
          'Domain controller unavailable. The specified domain either does not exist or could not be contacted.',
        )
      d.domain = w.domain
      d.login = ''
      msg = 'Joined ' + w.domain
      break
    case 'login': {
      const u = w.users.find((u) => u.name.toLowerCase() === p.name.toLowerCase())
      if (!domainOK(w, d) || d.domain !== w.domain) return fail('Cannot contact the domain controller.')
      if (!u || u.locked || u.disabled)
        return fail(u?.disabled ? 'This user account has been disabled.' : 'Account missing or locked.')
      if (u.passcode && u.passcode !== p.passcode) {
        u.attempts = (u.attempts || 0) + 1
        if (u.attempts >= w.limit) u.locked = true
        return fail(
          u.locked
            ? 'The referenced account is currently locked out.'
            : 'The user name or password is incorrect.',
        )
      }
      u.attempts = 0
      d.cwd = ''
      d.login = u.name
      d.opened = ''
      msg = 'Signed in as ' + u.name
      break
    }
    case 'sharedWrite': {
      const root = sharedFolder(w)
      if (!access(w, d) || !w.share.modify || !root || root.readOnly)
        return fail('Access denied. Modify permission is required on this folder.')
      const file = sharedFiles(w, d).find((f) => f.name === p.name)
      if (!file || file.readOnly) return fail('The file is unavailable or read-only.')
      const status = fileAction(
        { ...dc, login: d.login, files: dc.files },
        { op: 'write', path: file.parent + '/' + file.name, text: p.text },
        fail,
      )
      if (w.errors.at(-1) !== status) logEvent(w, dc, 'file', d.login + ' · ' + status)
      return status
    }
    case 'read':
      if (!access(w, d)) return fail('Access denied or share unavailable.')
      d.opened = w.share.name
      msg = 'Opened ' + d.opened + ' · ' + sharedFiles(w, d).length + ' accessible files.'
      break
    case 'rdp':
      d.rdp = !d.rdp
      msg = 'Remote Desktop ' + (d.rdp ? 'enabled' : 'disabled')
      break
    case 'connect':
      if (
        !dc.rdp ||
        (dc.firewall && dc.rules?.remote === false) ||
        !serviceOn(w, 'Remote Desktop') ||
        !reachable(w, d, dc) ||
        !domainOK(w, d) ||
        !d.login
      )
        return fail('Remote session failed. Check the server role, permissions and network.')
      e.remote = true
      w.device = 'DC01'
      msg = 'Connected to DC01.'
      break
    case 'backup':
      if (w.rack?.storage === false || w.rack?.ups === false)
        return fail('Backup target NAS01 is offline.')
      if (!serviceOn(w, 'Backup') || !reachable(w, d, dc)) return fail('Backup service unavailable.')
      d.backup = {
        files: structuredClone(d.files || null),
        bin: structuredClone(d.bin || []),
        disks: structuredClone(d.disks || null),
        firewall: d.firewall,
        apps: [...d.apps],
        updates: d.updates,
        volume: d.volume,
      }
      if (d === dc) w.backup = true
      msg = 'Restore point created.'
      break
    case 'restore':
      if (w.rack?.storage === false || w.rack?.ups === false)
        return fail('Backup target NAS01 is offline.')
      if (!d.backup) return fail('Create a restore point first.')
      Object.assign(d, structuredClone(d.backup))
      e.restored = true
      msg = 'System settings restored.'
      break
    case 'spool':
      if (w.lab === 'desk' && d === pc) e.Services = true
      d.spool = true
      d.queue = 0
      msg = 'Print Spooler restarted. Queue cleared.'
      break
    case 'print':
      if (printerStatus(w) !== 'Ready') {
        d.queue++
        return fail('Job pending · ' + printerStatus(w))
      }
      if (!d.spool || !reachable(w, d, dc)) {
        d.queue++
        return fail('Job pending. Check spooler and print server.')
      }
      {
        const pr = (w.printer ??= { ...printerDefaults })
        pr.toner = Math.max(0, pr.toner - 1)
        pr.paper--
        pr.printed++
      }
      if (d === pc) e.print = true
      msg = 'Test page printed.'
      break
    case 'app':
      if (w.lab === 'desk' && d === pc && p.op === 'launch' && !d.apps.includes('PDF Reader'))
        e.Settings = true
      if (w.version >= 2) return installer(d, { ...p, restricted: w.least && d.kind !== 'Server' }, fail)
      if (!d.apps.includes('PDF Reader')) d.apps.push('PDF Reader')
      msg = 'PDF Reader installed.'
      break
    case 'pdf':
      if (
        !d.apps.includes('PDF Reader') ||
        (d.reader?.scope === 'Current user' && d.reader.account !== (d.login || d.account))
      )
        return fail('No PDF reader installed.')
      if (d === pc) e.pdf = true
      msg = 'Invoice.pdf opened · Balance due $0.00'
      break
    case 'updater':
      if (w.lab === 'desk' && d === pc) e.Services = true
      d.updater = !d.updater
      msg = 'Update service changed.'
      break
    case 'update':
      if (!d.updater || !probe(w, d, SITE).ok)
        return fail('Check the update service and internet connection.')
      d.updates = true
      if (d === pc) e.installedUpdate = true
      msg = 'Updates installed.'
      break
    case 'driver':
      d.driver = d.adapter = true
      msg = 'Ethernet driver installed.'
      break
    case 'disk':
      if (
        Number.isInteger(p.size) &&
        p.size >= (d.os === 'Windows 11' && d.disks ? 64 : 32) &&
        p.size <= (d.disks?.[d.diskIndex]?.capacity || 256)
      ) {
        d.volume = p.size
        if (d.disks) d.disks[d.diskIndex].parts[0].size = p.size
        msg = 'Partition resized.'
      } else return fail('Check available space and the minimum system volume size.')
      break
    case 'kill':
      d.shutdown = !d.shutdown
      msg = d.shutdown ? 'Explorer stopped.' : 'Explorer restarted.'
      break
    case 'report':
      if (p.id !== 1) return fail('Review the sender and attachment before reporting.')
      w.reported = true
      msg = 'Suspicious message reported.'
      break
    case 'quarantine':
      if (w.version >= 2 && !d.scan?.count)
        return fail('Run a security scan to identify the file first.')
      if (!d.infected) return fail('No suspicious file found.')
      if (d.adapter) return fail('Isolate the affected computer first.')
      if (d.files) d.files = d.files.filter((f) => !f.threat)
      d.quarantine = true
      d.infected = false
      msg = 'Invoice.pdf.exe quarantined.'
      break
    case 'firewall':
      d.firewall = !d.firewall
      msg = 'Firewall settings updated.'
      break
    case 'harden':
      if (
        !Number.isInteger(p.min) ||
        !Number.isInteger(p.limit) ||
        p.min < 4 ||
        p.min > 64 ||
        p.limit < 1 ||
        p.limit > 20
      )
        return fail('Use 4–64 characters and 1–20 attempts.')
      w.min = p.min
      w.limit = p.limit
      w.least = p.least
      msg = 'Local security policy saved.'
      break
    case 'part': {
      if (p.index !== p.slot || !parts[p.index])
        return fail('Incompatible connector. Check the component and slot.')
      if (k.placed.includes(p.index)) {
        if (
          (p.index === 0 && (k.m2 || k.placed.some((i) => ![0, 4, 5].includes(i)))) ||
          (p.index === 1 && k.placed.includes(3))
        )
          return fail('Remove the attached components first.')
        k.placed = k.placed.filter((i) => i !== p.index)
        e.removed = true
      } else {
        const needs = [[], [0], [0], [1], [], [], [0], [0, 5], [0, 4, 5], [0]][p.index]
        if (!needs.every((i) => k.placed.includes(i)))
          return fail('Install ' + parts[needs.find((i) => !k.placed.includes(i))][0] + ' first.')
        k.placed.push(p.index)
      }
      k.post = false
      break
    }
    case 'boot':
      k.boot = p.value
      k.post = false
      break
    case 'post':
      if (k.placed.length !== parts.length)
        return fail('POST failed · Check ' + parts.find((_, i) => !k.placed.includes(i))[0] + '.')
      if (k.boot !== 'SATA SSD') return fail('POST passed, but no boot media found.')
      k.post = true
      msg = 'POST passed. System booted from SSD.'
      break
    case 'cableType':
      if (c.ends.some((side) => side.stage)) return fail('Restart the cable to change standards.')
      c.type = p.value
      c.standard = p.standard
      break
    case 'swap': {
      const a = c.ends[p.side]
      if (a.stage !== 3) return fail('Separate the pairs before arranging.')
      const arr = a.wires
      ;[arr[p.i], arr[p.j]] = [arr[p.j], arr[p.i]]
      break
    }
    case 'nextWire': {
      const side = c.ends[p.side]
      if (side.stage < 8) side.stage++
      break
    }
    case 'cut':
      c.ends[p.side] = end()
      c.result = null
      break
    case 'fault':
      c.ends[p.side].fault = p.value
      c.result = null
      break
    case 'tester':
      c.result = cableMap(c)
      if (!c.result) return fail('Crimp both ends first.')
      if (!cablePass(c)) return fail('Cable failed. Check pin order and continuity.')
      msg = 'All eight pins passed.'
      break
    case 'install':
      if (w.version >= 2 && w.install.step === 1) return fail('Use the physical USB port and boot menu.')
      msg = install(w, p, fail)
      if (w.version >= 2 && !w.errors.includes(msg)) {
        if (w.install.step === 1) {
          d.powerState = { phase: 'standby', ac: true }
          d.on = false
        }
        if (w.install.step === 5) {
          d.firmware = { ...d.firmware, boot: 'NVMe SSD' }
          transition(d, 'booting', 1700)
        }
      }
      break
    case 'triage':
      if (!classify(w.ticket, s, 'priority', p.value)) return fail('Choose a valid priority.')
      break
    case 'classify':
      if (!classify(w.ticket, s, p.field, p.value)) return fail('Review the incident details.')
      msg = 'Incident ' + p.field + ' set to ' + p.value + ' · ' + s.triage + ' priority.'
      break
    case 'claim':
      s.assignedAt ??= Date.now()
      s.claimed = true
      s.escalated = false
      classify(w.ticket, s, 'priority', classification(w.ticket, s).priority)
      msg = 'Ticket assigned to you.'
      break
    case 'cause':
      s.cause = p.value
      break
    case 'notes':
      s.notes = p.value
      break
    case 'resolutionNote':
      s.resolutionNote = p.value.slice(0, 2000)
      break
    case 'chat':
      respond(w, p.value, solved(w), p)
      break
    case 'escalate':
      if (!documented(s.notes))
        return fail(
          'Document your investigation and escalation reason (25 characters and four distinct words).',
        )
      s.escalated = true
      msg = 'Escalated to Tier 2.'
      break
    case 'reopen':
      if (!s.closed) return ''
      s.previousResolutions = [...(s.previousResolutions || []), s.resolution].filter(Boolean)
      s.closed = false
      s.confirmed = false
      delete s.closedAt
      delete s.resolution
      s.resolutionNote = ''
      msg = 'Incident reopened. Confirm service with the customer again.'
      break
    case 'close': {
      const hint = closureHint(w)
      if (hint) return fail('Check the closure requirements. ' + hint)
      s.closedAt = Date.now()
      s.resolution = {
        diagnosis: s.cause,
        summary: s.resolutionNote?.trim() || s.notes,
        verified: s.confirmed,
        time: s.closedAt,
      }
      // The deployed assessment also checks the internal work log.
      if (!documented(s.notes))
        s.notes = [s.notes.trim(), s.resolution.summary].filter(Boolean).join('\n')
      s.closed = true
      msg = 'Ticket closed.'
      break
    }
  }
  if (msg) w.logs.unshift(d.host + ' · ' + msg)
  return msg
}
