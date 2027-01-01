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
const common = [...directory, 'min', 'limit', 'least', 'links', 'plant', 'rack', 'provisioned']
const personal = new Set([
  'running',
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
export function startWorld(data, lab, mode, ticket = 'dns', restart = false) {
  const w = createWorld(lab, ticket, true)
  if (lab === 'desk')
    w.support.created =
      mode === 'Guided' && !restart
        ? Date.parse(data.inbox?.[ticket]?.created_at) || data.created || Date.now()
        : Date.now()
  w.version = 2
  if (mode === 'Assessment' || w.cable.physical || w.rig) return w
  const site = office(data, mode).w,
    initial = copy(w)
  inherit(w, site)
  const pc = w.nodes.PC01
  if (lab === 'installation') {
    // This is a new patch field. It takes over the office uplinks on the first patch.
    w.nodes.LT01 = initial.nodes.LT01
    w.nodes.LT01.ip = '192.168.50.102'
    w.nodes.LT01.mac = '02-50-AB-10-00-66'
    w.nodes.SW01.portMap = {}
    w.links = []
    delete w.plant
    pc.ip = '0.0.0.0'
    pc.vlan = 20
  } else if (lab === 'os') {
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
    w.nodes.PC02.vlan = 20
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
  if (type === 'inspect' || type === 'running' || type === 'use' || type === 'view') return
  const deploy = type === 'serverInstall' && w.nodes.DC01.os && !before.nodes.DC01.os
  const installed = type === 'install' && w.nodes.PC01.os && !before.nodes.PC01.os
  if (deploy) w.provisioned = true
  const wiring = w.room && JSON.stringify(w.room.cables) !== JSON.stringify(before.room?.cables)
  if (w.room && (wiring || w.plant)) w.plant = copy(w.room)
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
          type === 'shop' &&
          p.op === 'configure' &&
          p.id === id &&
          ['ip', 'gateway', 'auto', 'prefix', 'vlan'].includes(k)),
    )
    if (keys.length) deltas.push({ id, d, keys, replace })
  }
  for (const { w: dest } of others) {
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
    if (dest.room && w.plant && globalFields.includes('plant') && !staging) dest.room = copy(w.plant)
    for (const { id, d, keys, replace } of deltas) {
      if (dest.lab === 'os' && id === 'PC01' && !dest.nodes.PC01.os && !installed) {
        if (d.hardware) dest.nodes.PC01.hardware = copy(d.hardware)
        continue
      }
      if (!deploy && id === 'DC01' && !dest.nodes.DC01.os) continue
      if (!dest.nodes[id] || replace) {
        const previous = dest.nodes[id]
        dest.nodes[id] = machine(id, d.kind, 1)
        if (previous)
          for (const field of ['running', 'history', 'openCounts'])
            if (previous[field]) dest.nodes[id][field] = previous[field]
      }
      updateRecord(
        dest.nodes[id],
        d,
        keys.filter((k) => !staging || k !== 'portMap'),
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
    if (
      dest.room &&
      (globalFields.includes('links') ||
        deltas.some(({ keys }) =>
          keys.some((k) => ['ip', 'vlan', 'prefix', 'adapter', 'on', 'ports'].includes(k)),
        ))
    )
      dest.room.test = null
    invalidateVerification(dest)
  }
}
