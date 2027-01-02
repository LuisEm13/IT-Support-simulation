import { stageDevices, signature } from './devices.js'
import { createWorld } from './world.js'
import { invalidateVerification } from './desk.js'
import { rememberPorts } from './ios.js'
import { machine } from './network.js'
import { changePatch } from './infrastructure.js'

// Each learner owns a persistent office per training mode. Exam computers and
// submitted reports are snapshots. Work orders own their evidence and UI.
const directory = [
  'roles',
  'domain',
  'scope',
  'users',
  'ous',
  'groups',
  'share',
  'records',
  'zone',
  'noDns',
  'noZone',
  'noForward',
  'dhcp',
  'policy',
  'lockMinutes',
  'backup',
  'stopped',
]
const common = [
  ...directory,
  'min',
  'limit',
  'least',
  'links',
  'plant',
  'rack',
  'provisioned',
  'printer',
]
const personal = new Set([
  'powerState',
  'elevated',
  'running',
  'adminSession',
  'installer',
  'browserTabs',
  'bookmarks',
  'ssid',
  'openCounts',
  'terminal',
  'ios',
  'history',
  'cwd',
  'shutdown',
  'cache',
  'browser',
  'view',
])
const copy = structuredClone
const changed = (a, b) => a !== b && (typeof a !== 'object' || JSON.stringify(a) !== JSON.stringify(b))
export function office(data, mode = 'Guided') {
  const sites = (data.offices ??= {})
  if (!sites[mode]) {
    const w = createWorld('office')
    w.version = 2
    w.rack = { ups: true, storage: true }
    sites[mode] = { key: 'office-' + mode, mode, started: Date.now(), w }
  }
  return sites[mode]
}
export const currentSession = (data, key) =>
  key?.startsWith('office-') ? data.offices?.[key.slice(7)] : data.sessions[key]
function targets(data, source) {
  const site = office(data, source.mode)
  return [site, ...Object.values(data.sessions)].filter(
    (s) =>
      s.key !== source.key &&
      !s.result &&
      s.mode === source.mode &&
      !s.w.rig &&
      !s.w.cable.physical &&
      !s.w.support.closed,
  )
}
function updateRecord(dest, from, fields) {
  for (const k of fields) {
    if (from[k] === undefined) delete dest[k]
    else dest[k] = copy(from[k])
  }
}
function deviceFields(d) {
  return Object.keys(d).filter((k) => !personal.has(k))
}
function inherit(w, site) {
  updateRecord(w, site, common)
  for (const [id, d] of Object.entries(site.nodes)) {
    w.nodes[id] ??= machine(id, d.kind, 1)
    updateRecord(w.nodes[id], d, deviceFields(d))
  }
}
// Introduce the work order's fault only on a new attempt. Merely resuming
// a session must never re-seed an error or replace the learner's desktop.
function stageTopology(w) {
  const s = w.nodes.SW01
  w.nodes.PC02.vlan = 1
  const n = s.portMap.PC02
  s.ports = { ...s.ports, [n]: { mode: 'access', vlan: 20, on: true } }
  s.vlans = { 1: 'default', ...s.vlans, 20: 'staging' }
  // Preserve saved NVRAM, including custom interface and VLAN settings.
}
// Upgrade only unsubmitted attempts that predate per-device power and port-level faults.
export function restoreDevices(data) {
  for (const session of Object.values(data.sessions || {})) {
    const w = session.w
    if (session.result || !w || !w.nodes?.PC01) continue
    const { PC01: pc, PC02: other, SW01: sw } = w.nodes
    if (w.lab === 'topology' && other?.vlan === 20 && sw?.portMap?.PC02 && w.version === 2)
      stageTopology(w)
    if (w.room && !pc.powerState) stageDevices(w, true)
    if (w.rig && !pc.powerState)
      pc.powerState = {
        phase: w.rig.live ? (w.rig.down || w.rig.bios ? 'running' : 'boot failed') : 'off',
      }
    if (w.lab === 'os' && w.install?.step === 1 && !pc.powerState) {
      pc.powerState = { ac: true, phase: 'standby' }
      pc.on = false
    }
  }
  return data
}
export function startWorld(data, lab, mode, ticket = 'dns', restart = false) {
  const w = createWorld(lab, ticket, true)
  if (lab === 'desk')
    w.support.created =
      mode === 'Guided' && !restart
        ? Date.parse(data.inbox?.[ticket]?.created_at) || data.created || Date.now()
        : Date.now()
  w.version = 2
  if (lab === 'ad' || lab === 'server') {
    const dc = w.nodes.DC01
    dc.on = false
    dc.powerState = { phase: 'standby', ac: true, media: true }
    dc.firmware = { boot: 'USB', secure: true, virtualization: false }
  }
  if (lab === 'topology' && mode === 'Assessment') stageTopology(w)
  if (mode === 'Assessment' || w.cable.physical || w.rig || w.room) return w
  const site = office(data, mode).w,
    initial = copy(w)
  inherit(w, site)
  const pc = w.nodes.PC01
  if (lab === 'os') {
    w.nodes.PC01 = {
      ...initial.nodes.PC01,
      hardware: pc.hardware,
      host: pc.host,
      mac: pc.mac,
      ip: pc.ip,
      dns: pc.dns,
      auto: pc.auto,
      gateway: pc.gateway,
      vlan: pc.vlan,
      prefix: pc.prefix,
    }
  } else if (lab === 'ad' || lab === 'server') {
    if (site.provisioned && !restart) delete w.nodes.DC01.powerState
    if (!site.provisioned || restart) {
      updateRecord(w, initial, directory)
      w.nodes.DC01 = initial.nodes.DC01
      for (const id of ['PC01', 'PC02'])
        Object.assign(
          w.nodes[id],
          { domain: '', login: '', policy: false, opened: '' },
          w.nodes[id].auto
            ? { ip: initial.nodes[id].ip, prefix: 16, dns: '0.0.0.0', gateway: '0.0.0.0' }
            : {},
        )
      w.provisioned = false
    }
  } else if (lab === 'network') pc.dns = '192.168.50.99'
  else if (lab === 'topology') {
    if (w.links.some((e) => e.includes('PC01') && e.includes('SW01'))) changePatch(w, 'PC01', 'SW01')
    stageTopology(w)
  } else if (lab === 'security') {
    Object.assign(pc, { firewall: false, infected: true, quarantine: false, backup: null })
    pc.events = [...(initial.nodes.PC01.events || []), ...(pc.events || [])]
    w.least = false
  } else if (lab === 'desk') {
    // Only the affected fields are seeded. Other work orders keep independent histories.
    const source = initial.nodes.PC01
    const fault = {
      dns: ['dns'],
      printer: ['spool', 'queue'],
      gateway: ['gateway'],
      windows: ['updater', 'updates'],
      software: ['apps'],
      threat: ['infected', 'firewall', 'quarantine'],
      dhcp: ['ip', 'prefix', 'gateway', 'dns', 'auto'],
    }
    updateRecord(pc, source, fault[ticket] || [])
    if (ticket === 'cable' && w.links.some((e) => e.includes('PC01') && e.includes('SW01')))
      changePatch(w, 'PC01', 'SW01')
    if (ticket === 'dhcp') w.scope.active = false
    if (ticket === 'windows') pc.pendingRestart = false
    if (['account', 'login'].includes(ticket)) {
      const identity = initial.users[0]
      w.users = [...w.users.filter((u) => u.name.toLowerCase() !== 'mia'), identity]
      if (!w.groups.includes('Staff')) w.groups.push('Staff')
      if (!w.ous.includes('Office')) w.ous.push('Office')
      if (ticket === 'account') {
        w.share = initial.share
        if (w.nodes.DC01.files && !w.nodes.DC01.files.some((f) => f.name === 'Team' && f.folder))
          w.nodes.DC01.files.push(
            { name: 'Team', parent: 'Local Disk (D:)', folder: true },
            { name: 'Readme.txt', parent: 'Local Disk (D:)/Team', text: 'Welcome to the team.' },
          )
      }
      pc.domain = w.domain
      pc.login = source.login
      pc.opened = ''
    }
    if (ticket === 'threat') pc.events = [...(source.events || []), ...(pc.events || [])]
  }
  if (pc.infected && (lab === 'security' || (lab === 'desk' && ticket === 'threat'))) {
    pc.scan = null
    if (pc.files && !pc.files.some((f) => f.threat))
      pc.files.push({ name: 'Invoice.pdf.exe', parent: 'Downloads', threat: true, protected: true })
  }
  for (const d of Object.values(w.nodes)) rememberPorts(w, d)
  return w
}

// Publish only fields changed by the action. This avoids copying a staged
// workstation, a ticket's injected fault or a stale window over the live site.
export function commitWorld(data, source, w, type, p = {}) {
  const before = source.w
  source.w = w
  source.lastActive = Date.now()
  if (source.mode === 'Assessment' || w.cable.physical) return
  const others = targets(data, source)
  if (w.rig) {
    if (!w.rig.down && w.rig.post && !before.rig.post) {
      for (const { w: dest } of others) dest.nodes.PC01.hardware = copy(w.nodes.PC01.hardware)
    }
    return
  }
  if (type === 'install' && !w.nodes.PC01.os) return
  if (
    ((w.lab === 'os' && !w.nodes.PC01.os) || (['server', 'ad'].includes(w.lab) && !w.nodes.DC01.os)) &&
    type === 'device'
  )
    return
  if (type === 'inspect' || type === 'running' || type === 'use' || type === 'view') return
  const deploy = type === 'serverInstall' && w.nodes.DC01.os && !before.nodes.DC01.os
  const installed = type === 'install' && w.nodes.PC01.os && !before.nodes.PC01.os
  if (deploy) w.provisioned = true
  const wiring = w.room && JSON.stringify(w.room.cables) !== JSON.stringify(before.room?.cables)
  if (w.room && (wiring || w.plant)) {
    // Share physical wiring only. Test evidence belongs to the individual attempt.
    const { placed, cables, partial } = w.room
    w.plant = copy({ placed, cables, partial })
  }
  const globalFields = common.filter(
    (k) => changed(w[k], before[k]) || (deploy && directory.includes(k)) || (wiring && k === 'links'),
  )
  const deltas = []
  for (const [id, d] of Object.entries(w.nodes)) {
    const old = before.nodes[id]
    const replace = !old || (deploy && id === 'DC01') || (installed && id === 'PC01')
    const keys = deviceFields(d).filter(
      (k) =>
        replace ||
        changed(d[k], old[k]) ||
        (deploy &&
          ['domain', 'login', 'policy', 'opened', 'dns', 'ip', 'prefix', 'gateway'].includes(k)) ||
        (wiring && ((id === 'SW01' && k === 'portMap') || id === 'LT01')) ||
        (w.room &&
          type === 'network' &&
          w.device === id &&
          ['ip', 'gateway', 'auto', 'prefix', 'dns', 'vlan'].includes(k)),
    )
    if (keys.length) deltas.push({ id, d, keys, replace })
  }
  for (const { w: dest } of others) {
    const networkBefore = dest.room && signature(dest)
    const extraLinks =
      wiring && !dest.room
        ? dest.links.filter((edge) =>
            edge.some((id) => !['DC01', 'SW01', 'PC01', 'LT01', 'R01', 'PC02'].includes(id)),
          )
        : []
    const staging = dest.room && !dest.plant && !dest.room.cables.length
    updateRecord(
      dest,
      w,
      globalFields.filter((k) => !staging || !['plant', 'links'].includes(k)),
    )
    if (dest.room && w.plant && globalFields.includes('plant') && !staging)
      updateRecord(dest.room, w.plant, ['placed', 'cables', 'partial'])
    for (const { id, d, keys, replace } of deltas) {
      if (dest.lab === 'os' && id === 'PC01' && !dest.nodes.PC01.os && !installed) {
        if (d.hardware) dest.nodes.PC01.hardware = copy(d.hardware)
        continue
      }
      if (!deploy && id === 'DC01' && !dest.nodes.DC01.os) continue
      if (deploy && id === 'DC01') delete dest.nodes.DC01.powerState
      if (!dest.nodes[id] || replace) {
        const previous = dest.nodes[id]
        dest.nodes[id] = machine(id, d.kind, 1)
        if (previous)
          for (const field of ['running', 'history', 'openCounts'])
            if (previous[field]) dest.nodes[id][field] = previous[field]
      }
      if (!dest.room && keys.includes('on') && dest.nodes[id].powerState && dest.nodes[id].os)
        delete dest.nodes[id].powerState
      updateRecord(
        dest.nodes[id],
        d,
        keys.filter(
          (k) => (!dest.room || !['on', 'login', 'opened'].includes(k)) && (!staging || k !== 'portMap'),
        ),
      )
    }
    if (wiring && !dest.room) {
      // Retain links to extra endpoints the user added in the topology.
      for (const edge of extraLinks)
        if (
          edge.every((id) => dest.nodes[id]) &&
          !dest.links.some((link) => edge.every((id) => link.includes(id)))
        )
          dest.links.push(edge)
      // PC02 is an existing office endpoint outside the four-port workbench.
      if (dest.nodes.PC02 && !dest.links.some((edge) => edge.includes('PC02')))
        dest.links.push(['PC02', 'SW01'])
      for (const d of Object.values(dest.nodes)) rememberPorts(dest, d)
    }
    if (dest.room && (signature(dest) !== networkBefore || globalFields.includes('plant'))) {
      dest.room.test = null
      dest.room.proof = {}
    }
    invalidateVerification(dest)
  }
}
