import { probe, linked, SITE, internet, reachable, validIP, LAN } from './network.js'
import { appliance, config, ios, prompt } from './ios.js'
import { transition } from './devices.js'
import { printerOf } from './peripherals.js'
export const sites = {
  'helpdesk.training.local': 'Help desk',
  'mail.training.local': 'Webmail',
  'payroll.training.local': 'Payroll',
  'intranet.training.local': 'Intranet',
}
export function printerOnline(w, d) {
  const printer = printerOf(w)
  return !!(printer.on && printer.ac && printer.cable && reachable(w, d, w.nodes.DC01))
}
export function managementAllowed(w, d, target) {
  const session = d.adminSession
  return !!(
    target &&
    session &&
    session.id === target.id &&
    session.ip === target.ip &&
    session.boot === (target.bootId || 0) &&
    reachable(w, d, target)
  )
}
export function administer(w, d, p, fail) {
  const target = w.nodes[p.id]
  if (p.op === 'logout') {
    delete d.adminSession
    return ''
  }
  if (p.id === 'PR01') {
    const page = d.browser?.pages[d.browser.index]
    if (!printerOnline(w, d) || !page?.ok || !page.printer || p.method !== 'web')
      return fail('Printer management connection lost.')
    const printer = (w.printer ??= { ...printerOf(w) })
    if (p.op === 'login') {
      if (p.pin !== '9600' || p.user !== 'admin') return fail('Incorrect training account or PIN.')
      d.adminSession = { id: p.id, method: 'web', boot: printer.bootId || 0 }
      return ''
    }
    if (d.adminSession?.id !== p.id || d.adminSession.boot !== (printer.bootId || 0))
      return fail('Sign in again.')
    if (p.op === 'pause') {
      printer.paused = !printer.paused
      return printer.paused ? 'PR01 printing paused.' : 'PR01 printing resumed.'
    }
    if (p.op === 'restart') {
      printer.bootId = (printer.bootId || 0) + 1
      printer.on = false
      printer.due = Date.now() + 1800
      delete d.adminSession
      return 'Restarting PR01.'
    }
    return fail('Unsupported printer operation.')
  }
  if (!target || !appliance(target) || !reachable(w, d, target))
    return fail('Management connection lost.')
  const t = d.browser,
    page = t?.pages[t.index]
  if (p.op === 'login') {
    if (p.method === 'web' && (!page?.ok || page.ip !== target.ip || page.device !== target.id))
      return fail('Open the device management address first.')
    if (p.pin !== '9600' || p.user !== 'admin') return fail('Incorrect training account or PIN.')
    d.adminSession = { id: target.id, ip: target.ip, boot: target.bootId || 0, method: p.method }
    target.initialConfig ??= config(target)
    target.ios = { mode: 'user' }
    return ''
  }
  if (!managementAllowed(w, d, target)) return fail('Sign in again.')
  if (p.op === 'line') {
    const prefix = prompt(target),
      output = ios(w, target, p.line)
    target.terminal = [...(target.terminal || []), { line: p.line, prefix, output }].slice(-90)
    return ''
  }
  if (d.adminSession.method !== 'web' || page?.device !== target.id)
    return fail('Open the authenticated administration page.')
  if (p.op === 'save') {
    target.startup = config(target)
    return 'Startup configuration saved.'
  }
  if (p.op === 'restart') {
    target.powerState ??= { ac: true }
    transition(target, 'restarting', 1000)
    delete d.adminSession
    return 'Restarting ' + target.host
  }
  if (p.op === 'lan' && target.kind === 'Router') {
    const { dns, ssid, dhcp, wireless } = p
    if (!validIP(dns) || !ssid.trim() || ssid.length > 32)
      return fail('Check the DNS address and wireless network name.')
    target.lan = { dhcp: !!dhcp, wireless: !!wireless, ssid: ssid.trim() }
    target.dns = dns
    return 'Running configuration changed. Save to keep changes after restart.'
  }
  return fail('Unsupported management operation.')
}
export function tabs(d, p, fail) {
  const state = (d.browserTabs ??= { index: 0, items: [d.browser || { pages: [], index: -1 }] })
  state.items[state.index] = d.browser || state.items[state.index]
  if (p.op === 'new') {
    if (state.items.length >= 6) return fail('Close a tab first.')
    state.index = state.items.push({ pages: [], index: -1 }) - 1
  } else if (p.op === 'select' && state.items[p.index]) state.index = p.index
  else if (p.op === 'close') {
    state.items.splice(state.index, 1)
    if (!state.items.length) state.items.push({ pages: [], index: -1 })
    state.index = Math.min(state.index, state.items.length - 1)
  } else if (p.op === 'bookmark') {
    const url = d.browser?.pages[d.browser.index]?.url
    if (url)
      d.bookmarks = d.bookmarks?.includes(url)
        ? d.bookmarks.filter((b) => b !== url)
        : [...(d.bookmarks || []), url].slice(-12)
  } else return fail('Invalid tab.')
  d.browser = state.items[state.index]
  return ''
}
export function browse(w, d, p, fail) {
  let url
  try {
    url = new URL(/^https?:\/\//i.test(p.url) ? p.url : 'https://' + p.url)
  } catch {
    return fail('Enter a site address.')
  }
  if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password)
    return fail('Only simulated website addresses are accepted.')
  const tab = (d.browser ??= { pages: [], index: -1 })
  const host = url.hostname,
    route = probe(w, d, host)
  const device = route.peer && appliance(route.peer) ? route.peer.id : null
  const printer = host === LAN + 30
  const local = route.peer === w.nodes.DC01
  const site = sites[host] || (local ? 'Local web server' : null)
  const connected = printer
    ? printerOnline(w, d)
    : device || local
      ? reachable(w, d, route.peer)
      : route.ok
  const reason = url.port
    ? 'ERR_CONNECTION_REFUSED'
    : !linked(w, d)
      ? 'ERR_INTERNET_DISCONNECTED'
      : !route.ip
        ? 'DNS_PROBE_FINISHED_NXDOMAIN'
        : !connected
          ? 'ERR_CONNECTION_TIMED_OUT'
          : !printer && !device && !site && route.ip !== internet
            ? 'ERR_CONNECTION_REFUSED'
            : ''
  const entry = {
    host,
    device,
    printer,
    site,
    url: url.origin,
    ip: route.ip,
    ok: !reason,
    reason,
    time: Date.now(),
  }
  if (p.move && tab.pages[tab.index + p.move]) tab.index += p.move
  else if (tab.pages[tab.index]?.url !== entry.url) {
    tab.pages.splice(tab.index + 1)
    tab.index++
  }
  tab.pages[tab.index] = entry
  if (d.browserTabs) d.browserTabs.items[d.browserTabs.index] = tab
  if (tab.pages.length > 20) {
    tab.pages.shift()
    tab.index--
  }
  if (host === SITE && d.id === 'PC01') {
    w.evidence.web = entry.ok
    if (w.lab === 'desk' && reason === 'DNS_PROBE_FINISHED_NXDOMAIN') w.evidence.diagnosed = true
    if (entry.ok) {
      w.evidence.site = true
      if (w.lab === 'desk' && w.evidence.diagnosed) w.evidence.retest = true
      if (w.evidence.retest) w.evidence.verified = true
    }
  }
  w.logs.unshift(d.host + ' · ' + host + ' · ' + (reason || 'HTTP 200'))
  return ''
}
