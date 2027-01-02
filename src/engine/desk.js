import { printerStatus } from './peripherals.js'
import { tickets } from './catalog.js'
import { SITE, probe, serviceOn, reachable, access, linked, domainOK, internet } from './network.js'
export const targets = { Critical: 1, High: 4, Medium: 8, Low: 24 }
export function sla(id, s, opened, now = Date.now()) {
  const hours = targets[s?.triage || tickets[id][3]]
  const deadline = (s?.created || opened) + hours * 3600000
  const gap = deadline - (s?.closedAt || now)
  const minutes = Math.ceil(Math.abs(gap) / 60000)
  return {
    deadline,
    late: gap < 0,
    label: s?.closed
      ? s.closedAt
        ? gap < 0
          ? 'Breached'
          : 'Met'
        : 'Closed'
      : Math.floor(minutes / 60) + 'h ' + (minutes % 60) + 'm ' + (gap < 0 ? 'overdue' : 'remaining'),
  }
}

export const priorities = Object.keys(targets)
export const categories = [...new Set(Object.values(tickets).map((t) => t[5]))]
export const impacts = ['Individual', 'Team', 'Organization']
export const urgencies = ['Routine', 'Time sensitive', 'Immediate']
const matrix = [
  ['Low', 'Medium', 'High'],
  ['Medium', 'High', 'Critical'],
  ['High', 'Critical', 'Critical'],
]
export const calculatePriority = (impact, urgency) =>
  matrix[impacts.indexOf(impact)]?.[urgencies.indexOf(urgency)]
export function classification(id, s = {}) {
  const priority = s.triage || tickets[id][3]
  const impact = s.impact || (priority === 'Critical' ? 'Organization' : 'Individual')
  const urgency =
    s.urgency || urgencies[priority === 'Critical' ? 2 : Math.max(0, matrix[0].indexOf(priority))]
  return { impact, urgency, category: s.category || tickets[id][5], priority }
}
export const statusOf = (s) =>
  s.closed ? 'Closed' : s.escalated ? 'Escalated' : s.claimed ? 'In progress' : 'Open'
export function triageHint(id, s) {
  if (s.closed) return ''
  if (s.escalated) return 'Reclaim the incident from Tier 2 to resume.'
  if (!s.claimed)
    return 'Claim the ticket to accept the reported priority, or adjust impact and urgency.'
  const { impact, urgency, category, priority } = classification(id, s)
  if (category !== tickets[id][5]) return 'Review the category against the reported symptoms.'
  if (priority !== tickets[id][3] || calculatePriority(impact, urgency) !== priority)
    return 'Review impact and urgency. The reported priority is ' + tickets[id][3] + '.'
  return ''
}
export function classify(id, s, field, value) {
  const c = classification(id, s)
  if (field === 'priority') {
    if (!priorities.includes(value)) return false
    const factors = calculatePriority(c.impact, c.urgency) === value ? c : pickFactors(value, c.impact)
    Object.assign(s, { triage: value, impact: factors.impact, urgency: factors.urgency })
  } else {
    const choices = { category: categories, impact: impacts, urgency: urgencies }
    if (!Object.hasOwn(choices, field) || !choices[field].includes(value)) return false
    c[field] = value
    Object.assign(s, {
      impact: c.impact,
      urgency: c.urgency,
      category: c.category,
      triage: calculatePriority(c.impact, c.urgency),
    })
  }
  s.category ??= c.category
  return true
}
function pickFactors(priority, previous) {
  const impact = matrix[impacts.indexOf(previous)]?.includes(priority)
    ? previous
    : priority === 'Critical'
      ? 'Organization'
      : 'Individual'
  const index = priority === 'Critical' ? 2 : matrix[impacts.indexOf(impact)].indexOf(priority)
  return { impact, urgency: urgencies[index] }
}
export function solved(w) {
  const d = w.nodes.PC01,
    dc = w.nodes.DC01,
    e = w.evidence
  if (!d.on || !d.os) return false
  const portal = () => {
    const r = probe(w, d, SITE)
    return r.ok && r.ip === internet
  }
  switch (w.ticket) {
    case 'dns':
      return !!(portal() && e.retest && e.verified && (!w.version || e.web))
    case 'login':
      return !!(
        d.login === 'mia' &&
        domainOK(w, d) &&
        w.users.some((u) => u.name === 'mia' && !u.locked && !u.disabled)
      )
    case 'printer':
      return !!(printerStatus(w) === 'Ready' && d.spool && !d.queue && e.print && reachable(w, d, dc))
    case 'dhcp':
      return !!(
        d.auto &&
        e.renew &&
        w.scope.active &&
        serviceOn(w, 'DHCP') &&
        probe(w, d, d.gateway).ok &&
        e.gateway
      )
    case 'cable':
      return !!(linked(w, d) && probe(w, d, d.gateway).ok && e.gateway)
    case 'software':
      return !!(d.apps.includes('PDF Reader') && e.pdf)
    case 'windows':
      return !!(
        d.updater &&
        d.updates &&
        !d.pendingRestart &&
        (!w.support.workflow || e.installedUpdate || e.checkedUpdate)
      )
    case 'gateway':
      return !!(portal() && e.site)
    case 'account':
      return !!(access(w, d) && d.opened === w.share.name)
    case 'threat':
      return !!(d.quarantine && !d.infected && linked(w, d) && e.isolated && (!w.version || e.scan))
    default:
      return false
  }
}
export function investigated(w) {
  const e = w.evidence
  return !!{
    dns: e.config && e.diagnosed && (!w.version || e.gateway),
    login: e.config && e.dcPing && e.Directory,
    printer: (w.version >= 2 ? e.printerPanel : e.Printers) && e.dcPing && e.Services,
    dhcp:
      e.config && (w.version >= 2 ? w.nodes.PC01.auto : e['Network Settings']) && e['Server Manager'],
    cable: e.config,
    software: e.Settings,
    windows: e.Services,
    gateway: e.config,
    account: e.Directory,
    threat: e['Event Viewer'],
  }[w.ticket]
}
export function invalidateVerification(w) {
  if (w.lab !== 'desk' || w.support.closed || solved(w)) return
  const s = w.support,
    e = w.evidence
  s.confirmed = false
  if (w.ticket === 'windows' && !w.nodes.PC01.updates) e.checkedUpdate = e.installedUpdate = false
  if (w.ticket === 'printer') e.print = false
  if (w.ticket === 'software') e.pdf = false
  if (w.ticket === 'gateway') e.site = false
  if (w.ticket === 'cable' || w.ticket === 'dhcp') e.gateway = false
  if (w.ticket === 'dns') {
    const route = probe(w, w.nodes.PC01, SITE)
    if (!w.nodes.PC01.on || !route.ok || route.ip !== internet)
      e.web = e.site = e.retest = e.verified = false
  }
}
export const documented = (text) =>
  typeof text === 'string' &&
  text.trim().length >= 25 &&
  new Set(text.toLowerCase().match(/[\p{L}\p{N}]+/gu)).size >= 4
export const resolutionDocumented = (s) => documented(s.resolutionNote?.trim() || s.notes)
export function closureHint(w) {
  const s = w.support,
    t = tickets[w.ticket]
  if (s.closed) return ''
  return (
    triageHint(w.ticket, s) ||
    (!w.evidence.asked
      ? 'Ask the customer about the symptoms.'
      : !investigated(w)
        ? 'Complete the diagnostic checks in the lab guide.'
        : s.cause !== t[7]
          ? 'Review the root cause against your findings.'
          : !solved(w)
            ? 'Repair and test the affected service.'
            : !s.confirmed
              ? 'Ask the customer to retry the affected task.'
              : !resolutionDocumented(s)
                ? 'Document the repair and verification in the resolution summary or leave it blank to use your work notes (25 characters, four distinct words).'
                : '')
  )
}
export function deskGoals(w) {
  const s = w.support,
    t = tickets[w.ticket],
    tested = solved(w)
  return [
    [
      'Claim and prioritize the incident',
      s.claimed && !s.escalated && !triageHint(w.ticket, s),
      triageHint(w.ticket, s),
    ],
    [
      'Ask about symptoms',
      !!w.evidence.asked,
      'Ask what fails, what appears on screen, or when the problem began.',
    ],
    ['Investigate with the relevant tools', investigated(w), t[9]],
    [
      'Identify the root cause',
      s.cause === t[7],
      'Choose the root cause in Resolution using your findings.',
    ],
    ['Repair and test service', tested, t[9]],
    [
      'Obtain customer confirmation',
      s.confirmed && tested,
      'Ask the requester to retry the affected task after testing.',
    ],
    [
      'Document and close the ticket',
      s.closed && (!s.workflow || resolutionDocumented(s)),
      closureHint(w) || 'Close the ticket in Resolution.',
    ],
  ]
}
