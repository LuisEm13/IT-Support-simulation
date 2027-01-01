import { probe, linked, SITE, internet } from './network.js'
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
  const reason = !linked(w, d)
    ? 'ERR_INTERNET_DISCONNECTED'
    : !route.ip
      ? 'DNS_PROBE_FINISHED_NXDOMAIN'
      : !route.ok
        ? 'ERR_CONNECTION_TIMED_OUT'
        : route.ip !== internet
          ? 'ERR_CONNECTION_REFUSED'
          : ''
  const entry = { host, url: url.origin, ip: route.ip, ok: !reason, reason, time: Date.now() }
  if (p.move && tab.pages[tab.index + p.move]) tab.index += p.move
  else if (tab.pages[tab.index]?.url !== entry.url) {
    tab.pages.splice(tab.index + 1)
    tab.index++
  }
  tab.pages[tab.index] = entry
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
