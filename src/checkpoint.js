import { percent } from './engine/grading.js'
import { port, ports, appliance } from './engine/ios.js'

export const sessionId = (s) => s.key + '-' + s.started
export function checkpoint(data) {
  // Terminal transcripts can contain pasted credentials. They are ephemeral.
  const snapshot = JSON.parse(
    JSON.stringify(data, (k, v) => {
      if (
        /^(access_token|refresh_token|service_role|password|passcode|client_secret|authorization|secret)$/i.test(
          k,
        )
      )
        return undefined
      // Only command transcripts are ephemeral. A customer fact named
      // "history" is a short observation, never a shell transcript.
      if ((k === 'history' && Array.isArray(v)) || k === 'terminal') return []
      if (typeof v === 'string')
        return v.replace(
          /\b(?:sbp_|sb_secret_|sk-(?:proj-)?)[\w-]{10,}|Bearer\s+\S+|eyJ[\w-]+\.[\w-]+\.[\w-]+|\b(?:password|passcode|api key|secret|token)\s*(?:is\s+|[:=]\s*)\S+/gi,
          '[redacted]',
        )
      return v
    }),
  )
  delete snapshot.certs
  delete snapshot.inbox
  delete snapshot.awards
  return snapshot
}
export function track(s, type, p, w, failed) {
  if (['running', 'use', 'view', 'notes', 'resolutionNote'].includes(type)) return
  const entry = { id: crypto.randomUUID(), time: Date.now(), type, device: w.device, failed }
  if (type === 'inspect') entry.tool = p.name
  if (type === 'triage' || type === 'classify') entry.priority = w.support.triage
  if (type === 'shop') {
    entry.action = p.op
    if (typeof p.key === 'string') entry.part = p.key
    if (typeof p.target === 'string') entry.target = p.target
  }
  if (type === 'claim' || type === 'escalate') entry.assignment = w.support.escalated ? 'Tier 2' : 'Self'
  s.events = [...(s.events || []).slice(-149), entry]
}
function project(s) {
  const w = s.w,
    m = { percent: percent(w) }
  const add = (table, id, details) => {
    ;(m[table] ??= Object.create(null))[id] = details
  }
  add('laboratory_events', 'started', { time: s.started, mode: s.mode })
  if (s.result) add('laboratory_events', 'submitted', { time: s.result.date, attempt: s.result.key })
  for (const event of s.events || []) {
    add('simulation_events', event.id, event)
    if (event.type === 'shop' && w.rig) add('assembly_actions', event.id, event)
    if (w.lab === 'desk' && event.assignment && !event.failed) add('ticket_assignments', event.id, event)
  }
  for (const d of Object.values(w.nodes)) {
    const {
      id,
      kind,
      host,
      os,
      on,
      hardware,
      ip,
      prefix,
      dns,
      gateway,
      vlan,
      auto,
      mac,
      adapter,
      domain,
    } = d
    add('network_devices', id, { kind, host, on, routing: d.routing, routes: d.routes })
    add('network_interfaces', id, { device: id, mac, adapter, vlan })
    add('ip_configurations', id, { ip, prefix, dns, gateway, auto })
    if (vlan) add('vlans', id + '/' + vlan, { device: id, vlan, label: d.vlans?.[vlan] })
    for (const [vid, label] of Object.entries(d.vlans || {}))
      add('vlans', id + '/' + vid, { device: id, vlan: vid, label })
    if (appliance(d)) {
      for (const peer of ports(w, d)) {
        const config = port(w, d, peer)
        add('network_interfaces', id + '/' + config.n, { device: id, peer, ...config })
      }
      continue
    }
    add('virtual_computers', id, { host, os, hardware, kind, on, volume: d.volume, account: d.account })
    if (domain) add('domain_join_records', id, { domain, host, disabled: d.disabled })
    if (kind === 'Server')
      add('virtual_servers', id, {
        host,
        domain,
        roles: w.roles,
        share: w.share,
        scope: w.scope,
        records: w.records,
      })
  }
  for (const role of w.roles)
    add('server_services', role, { server: 'DC01', role, stopped: !!w.stopped?.[role] })
  if (w.domain) {
    add('domains', w.domain, { name: w.domain, controller: 'DC01' })
    for (const user of w.users) add('active_directory_users', user.name, user)
    for (const name of w.groups) add('active_directory_groups', name, { name, domain: w.domain })
    for (const ou of w.ous) add('organizational_units', ou, { name: ou, domain: w.domain })
    add('group_policies', 'domain', {
      domain: w.domain,
      lock: w.policy,
      min: w.min,
      limit: w.limit,
      minutes: w.lockMinutes,
    })
  }
  const plant = w.room || w.plant
  add('network_topologies', 'site', { links: w.links, placed: plant?.placed, rack: w.rack })
  add('network_simulation_sessions', 'site', {
    test: plant?.test,
    device: w.device,
    scope: w.scope,
    cable: w.cable,
  })
  for (const [a, b] of w.links) add('network_connections', a + '-' + b, { a, b })
  for (const cable of plant?.cables || []) add('network_connections', cable.a + '-' + cable.b, cable)
  if (w.rig) {
    add('assembly_sessions', 'PC01', w.rig)
    for (const component of [...w.rig.installed, ...w.rig.tray])
      add('computer_components', component, {
        computer: 'PC01',
        component,
        installed: w.rig.installed.includes(component),
      })
  }
  if (w.lab === 'desk') {
    const t = w.support
    t.chat.forEach(([request, response, meta], i) =>
      add('ticket_comments', i, { request, response, meta }),
    )
    if (t.customer) add('ticket_work_logs', 'customer', { profile: t.customer })
    t.previousResolutions?.forEach((r, i) => add('ticket_work_logs', 'resolution-' + i, r))
    if (t.notes) add('ticket_work_logs', 'notes', { notes: t.notes })
    if (t.resolution) add('ticket_work_logs', 'resolution', t.resolution)
    for (const log of t.timeline || [])
      add('ticket_work_logs', log.time + '-' + log.msg.slice(0, 36), log)
  }
  return m
}
export function payload(data, revision, browserSession) {
  const snapshot = checkpoint(data)
  const sessions = [...Object.values(snapshot.sessions), ...Object.values(snapshot.offices || {})]
  return {
    snapshot,
    expected_revision: revision,
    browser_session: browserSession,
    models: Object.fromEntries(sessions.map((s) => [sessionId(s), project(s)])),
  }
}
