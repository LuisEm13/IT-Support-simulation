import { fileSystem } from './system.js'
import { linkUp, carries } from './ios.js'
import { serviceQuery, commandExtension } from './services.js'
export const LAN = '192.168.50.'
export const SITE = 'portal.example.com'
export const internet = '203.0.113.8'
export const machine = (id, kind, last) => ({
  id,
  kind,
  host: id,
  ip: LAN + last,
  prefix: 24,
  dns: LAN + 10,
  gateway: LAN + 1,
  mac: '02-50-AB-10-00-' + last.toString(16).padStart(2, '0').toUpperCase(),
  vlan: 1,
  on: true,
  adapter: true,
  auto: ['PC', 'Laptop'].includes(kind),
  nat: true,
  trunk: false,
  routing: false,
  route: '',
  os:
    kind === 'Server'
      ? 'Windows Server 2022'
      : kind === 'PC' || kind === 'Laptop'
        ? 'Windows 11'
        : kind + ' OS',
  domain: '',
  login: '',
  policy: false,
  rdp: false,
  opened: '',
  history: [],
  cache: {},
  apps: [],
  spool: true,
  queue: 0,
  driver: true,
  firewall: true,
  infected: false,
  quarantine: false,
  updates: false,
  shutdown: false,
  volume: 128,
  account: 'Student',
  backup: null,
})
export const validIP = (s) =>
  typeof s === 'string' &&
  s.split('.').length === 4 &&
  s.split('.').every((x) => /^(0|[1-9]\d{0,2})$/.test(x) && +x < 256)
const number = (s) => s.split('.').reduce((v, p) => v * 256 + Number(p), 0)
export const subnet = (a, b, bits) =>
  validIP(a) &&
  validIP(b) &&
  Math.floor(number(a) / 2 ** (32 - bits)) === Math.floor(number(b) / 2 ** (32 - bits))
export const mask = (bits) =>
  [0, 8, 16, 24].map((n) => 256 - 2 ** (8 - Math.max(0, Math.min(bits - n, 8)))).join('.')
export const ipv6 = (d) => 'fe80::' + d.mac.slice(-5).replace('-', '').toLowerCase()
export const devices = (w) => Object.values(w.nodes)
export const powered = (d) => !!(d?.on && d.adapter)
export const linked = (w, d) =>
  powered(d) && w.links.some((pair) => pair.includes(d.id) && linkUp(w, ...pair))
export function wire(w, a, b, vlan = a?.vlan) {
  if (!powered(a) || !powered(b)) return false
  const queue = [a.id],
    seen = new Set(queue)
  while (queue.length) {
    const id = queue.shift()
    if (id === b.id) return true
    for (const edge of w.links) {
      if (!edge.includes(id) || !linkUp(w, ...edge)) continue
      const peer = edge.find((x) => x !== id),
        node = w.nodes[peer]
      if (!powered(node) || seen.has(peer)) continue
      if (!carries(w, w.nodes[id], node, vlan) || !carries(w, node, w.nodes[id], vlan)) continue
      if (peer === b.id || node.kind === 'Switch') {
        queue.push(peer)
        seen.add(peer)
      }
    }
  }
  return false
}
export const conflict = (w, a) => devices(w).some((b) => b !== a && a.ip === b.ip && wire(w, a, b))
const router = (w, a) =>
  devices(w).find(
    (r) => r.kind === 'Router' && r.ip === a.gateway && subnet(a.ip, r.ip, a.prefix) && wire(w, a, r),
  )
// A routed path needs an available first hop, an egress interface and a return path.
function interfaceIPs(r) {
  return [
    { ip: r.ip, prefix: r.prefix, n: 1 },
    ...Object.entries(r.ports || {})
      .filter(([n, p]) => p.ip && n !== '1' && p.on !== false)
      .map(([n, p]) => ({ ...p, n: +n })),
  ]
}
function viaInterface(w, r, to, iface) {
  const peer = Object.keys(r.portMap || {}).find((id) => r.portMap[id] === iface.n)
  if (!peer) return false
  const path = w.links.filter((e) => !e.includes(r.id) || e.includes(peer))
  return wire({ ...w, links: path }, to, r, to.vlan)
}
export function routeHops(w, a, b) {
  const routers = devices(w).filter((r) => r.kind === 'Router' && r.routing && powered(r))
  const gateway = routers.find((r) =>
    interfaceIPs(r).some(
      (i) => i.ip === a.gateway && subnet(a.ip, i.ip, a.prefix) && viaInterface(w, r, a, i),
    ),
  )
  if (!gateway) return null
  let r = gateway
  const seen = new Set(),
    hops = []
  while (r && !seen.has(r)) {
    seen.add(r)
    const local = interfaceIPs(r).find((i) => subnet(i.ip, b.ip, i.prefix) && viaInterface(w, r, b, i))
    if (local) {
      hops.push(r.ip)
      return hops
    }
    const route = (r.routes || [])
      .filter((x) => subnet(b.ip, x.network, x.bits))
      .sort((x, y) => y.bits - x.bits)[0]
    if (!route) return null
    const egress = interfaceIPs(r).find((i) => subnet(i.ip, route.nextHop, i.prefix))
    if (!egress) return null
    hops.push(r.ip)
    const current = r
    r = routers.find(
      (n) =>
        n !== current &&
        interfaceIPs(n).some(
          (i) =>
            i.ip === route.nextHop &&
            viaInterface(w, current, n, egress) &&
            viaInterface(w, n, current, i),
        ),
    )
  }
  return null
}
export function reachable(w, a, b) {
  if (
    !a ||
    !b ||
    !powered(a) ||
    !powered(b) ||
    !a.os ||
    !b.os ||
    a.ip === '0.0.0.0' ||
    b.ip === '0.0.0.0' ||
    conflict(w, a) ||
    conflict(w, b)
  )
    return false
  if (wire(w, a, b) && subnet(a.ip, b.ip, a.prefix) && subnet(a.ip, b.ip, b.prefix)) return true
  if (routeHops(w, a, b) && routeHops(w, b, a)) return true
  const r = router(w, a)
  return !!(
    r?.routing &&
    !r.routes?.length &&
    r.trunk &&
    wire(w, b, r) &&
    b.gateway === r.ip &&
    (a.vlan !== b.vlan || (r.route && subnet(b.ip, r.route, 24)))
  )
}
export const hasRole = (w, role) => !!(w.nodes.DC01.os && w.roles.includes(role))
export const serviceOn = (w, role) =>
  hasRole(w, role) && w.nodes.DC01.on && !w.stopped?.[role] && !(role === 'DNS' && w.noDns)
export const dnsOK = (w) => serviceOn(w, 'DNS') && w.nodes.DC01.dns === w.nodes.DC01.ip
export const domainOK = (w, d) =>
  !!(
    !d.disabled &&
    !w.noZone &&
    reachable(w, d, w.nodes.DC01) &&
    dnsOK(w) &&
    d.dns === w.nodes.DC01.ip &&
    serviceOn(w, 'AD DS') &&
    w.domain
  )
export function sharedFolder(w) {
  const path = 'Local Disk (D:)'
  return fileSystem(w.nodes.DC01).find((f) => f.parent === path && f.name === w.share.name && f.folder)
}
export function sharedFiles(w, d) {
  const root = sharedFolder(w)
  return root && access(w, d)
    ? fileSystem(w.nodes.DC01).filter(
        (f) =>
          f.parent === root.parent + '/' + root.name && !f.folder && (!f.owner || f.owner === d.login),
      )
    : []
}
export const access = (w, d) =>
  !!(
    domainOK(w, d) &&
    d.domain === w.domain &&
    w.users.some((u) => u.name === d.login && !u.disabled && !u.locked && u.group === w.share.group) &&
    w.share.name &&
    sharedFolder(w) &&
    (!sharedFolder(w).owner || sharedFolder(w).owner === d.login) &&
    (!w.nodes.DC01.firewall || w.nodes.DC01.rules?.shares !== false) &&
    w.rack?.storage !== false &&
    w.rack?.ups !== false &&
    serviceOn(w, 'File Services')
  )
export function resolve(w, d, name, depth = 0) {
  if (depth > 8) return ''
  name = name.toLowerCase()
  if (validIP(name)) return name
  if (name === 'localhost') return '127.0.0.1'
  if (d.host.toLowerCase() === name || ipv6(d) === name) return d.ip
  if (!reachable(w, d, w.nodes.DC01) || d.dns !== w.nodes.DC01.ip || !dnsOK(w)) return ''
  const answer = serviceQuery(w, d, name, 'A')
  if (answer) return answer
  const alias = serviceQuery(w, d, name, 'CNAME')
  if (alias) return resolve(w, d, alias, depth + 1)
  if (name === SITE || name === 'www.example.com') return w.noForward ? '' : internet
  if (w.noZone) return ''
  if (name === w.domain && w.domain) return w.nodes.DC01.ip
  return (
    devices(w).find((n) =>
      [n.host.toLowerCase(), n.host.toLowerCase() + '.' + w.domain, ipv6(n)].includes(name),
    )?.ip || ''
  )
}
export function probe(w, d, target) {
  const ip = resolve(w, d, target),
    peer = devices(w).find((n) => n.ip === ip)
  const external = ip === internet || ip === '8.8.8.8' || ip === '1.1.1.1'
  const ok =
    ip === '127.0.0.1' || (external ? !!(router(w, d)?.nat && !conflict(w, d)) : reachable(w, d, peer))
  return { ip, peer, ok: ok && !(peer && peer !== d && peer.firewall && peer.rules?.echo === false) }
}
export function renew(w, d) {
  const dc = w.nodes.DC01
  if (!d.auto) return 'DHCP is disabled on this interface.'
  if (serviceOn(w, 'DHCP') && wire(w, d, dc) && w.scope.active && powered(dc)) {
    for (let i = w.scope.start; i <= w.scope.end; i++) {
      const opts = w.dhcp
      const reserved = opts?.reserved[d.mac]
      if (
        opts?.excluded.includes(i) ||
        (reserved ? i !== reserved : Object.values(opts?.reserved || {}).includes(i))
      )
        continue
      const ip = dc.ip.slice(0, dc.ip.lastIndexOf('.') + 1) + i
      if (devices(w).some((p) => p !== d && p.ip === ip)) continue
      Object.assign(d, {
        ip,
        dns: opts?.scope.dns || opts?.server.dns || dc.ip,
        prefix: dc.prefix,
        gateway: opts?.scope.gateway || opts?.server.gateway || dc.gateway,
        ip6: opts?.v6 ? opts.v6 + i.toString(16) : '',
      })
      return 'Lease obtained from ' + dc.host + ' · ' + ip
    }
  }
  d.ip6 = ''
  d.ip = '169.254.0.' + parseInt(d.mac.slice(-2), 16)
  d.prefix = 16
  d.gateway = d.dns = '0.0.0.0'
  return 'No DHCP offer received. Self-assigned ' + d.ip
}
export function command(w, d, input, shell = 'Command Prompt') {
  const raw = input.trim().toLowerCase(),
    [cmd, arg = ''] = raw.split(/\s+/),
    e = w.evidence
  if (
    (cmd === 'ipconfig' && !/^ipconfig( \/(all|release|renew))?$/.test(raw)) ||
    (cmd === 'netstat' && arg && !/^-[ano]+$/.test(arg))
  )
    return 'The syntax of the command is incorrect.'
  if (
    shell === 'Command Prompt' &&
    /^(?:get-|resolve-dnsname$|test-connection$|pwd$|clear-host$)/.test(cmd)
  )
    return (
      "'" +
      cmd +
      "' is not recognized as an internal or external command,\noperable program or batch file."
    )
  const extended = commandExtension(w, d, raw, shell, domainOK(w, d))
  if (extended !== undefined) return extended
  if (cmd === 'nslookup' && arg && (arg.startsWith('-type=') || validIP(arg))) {
    const kind = arg.startsWith('-type=') ? arg.slice(6).toUpperCase() : 'PTR',
      name = raw.split(/\s+/).at(-1)
    if (!dnsOK(w) || d.dns !== w.nodes.DC01.ip || !reachable(w, d, w.nodes.DC01))
      return 'DNS request timed out.'
    const record = kind === 'A' ? resolve(w, d, name) : serviceQuery(w, d, name, kind)
    return record ? name + ' ' + kind + ' = ' + record : '*** No ' + kind + ' record for ' + name
  }
  const main = d.id === 'PC01',
    mark = (k) => {
      if (main) e[k] = true
    }
  if (cmd === 'hostname') return d.host
  if (cmd === 'whoami') return d.login ? d.domain + '\\' + d.login : d.host + '\\' + d.account
  if (raw === 'ipconfig /release') {
    if (!d.auto) return 'DHCP is disabled.'
    d.ip6 = ''
    d.ip = d.dns = d.gateway = '0.0.0.0'
    return 'IPv4 address released.'
  }
  if (raw === 'ipconfig /renew' || raw === 'dhclient') {
    const result = renew(w, d)
    if (result.startsWith('Lease')) mark('renew')
    return result
  }
  if (['ipconfig', 'ifconfig', 'get-netipconfiguration'].includes(cmd) || raw === 'ip addr') {
    mark('config')
    return [
      d.os + ' IP Configuration',
      'Host Name . . . . : ' + d.host,
      'Ethernet adapter : ' + (linked(w, d) ? 'Connected' : 'Media disconnected'),
      'IPv4 Address . . : ' + d.ip,
      'Subnet Mask  . . : ' + mask(d.prefix),
      'Default Gateway  : ' + d.gateway,
      ...(arg === '/all' || cmd !== 'ipconfig'
        ? [
            'Link-local IPv6  : ' + ipv6(d) + (d.ip6 ? '\nIPv6 Address     : ' + d.ip6 : ''),
            'Physical Address : ' + d.mac,
            'DHCP Enabled . . : ' + (d.auto ? 'Yes' : 'No'),
            'DNS Servers  . . : ' + d.dns,
          ]
        : []),
    ].join('\n')
  }
  if (raw === 'arp -a')
    return (
      'Internet Address    Physical Address    Type\n' +
      Object.entries(d.cache)
        .map(([ip, mac]) => ip.padEnd(20) + mac + '   dynamic')
        .join('\n')
    )
  if (cmd === 'netstat')
    return [
      'Proto  Local address       Foreign address   State             PID',
      ...(d.auto && d.adapter
        ? ['UDP    ' + d.ip + ':68    *:*                                  528']
        : []),
      ...(d.rdp ? ['TCP    ' + d.ip + ':3389  *:*              LISTENING         2076'] : []),
      ...(d.id === 'DC01' && serviceOn(w, 'DNS')
        ? [
            'UDP    ' +
              d.ip +
              ':53    *:*                                 ' +
              (2100 + w.roles.indexOf('DNS')),
          ]
        : []),
      ...(d.login && domainOK(w, d)
        ? ['TCP    ' + d.ip + ':5000  ' + w.nodes.DC01.ip + ':389   ESTABLISHED       528']
        : []),
    ].join('\n')
  if (['ping', 'tracert', 'nslookup', 'test-connection', 'resolve-dnsname'].includes(cmd) && arg) {
    const { ip, peer, ok } = probe(w, d, arg)
    if (cmd === 'nslookup' || cmd === 'resolve-dnsname') {
      if (arg === SITE) {
        mark('lookup')
        if (!ip && (e.config || w.lab === 'desk')) mark('diagnosed')
        // A shared office or an early lease renewal may have corrected DNS
        // before the first lookup. Verify the changed resolver and the live
        // answer without asking the learner to break the connection again.
        if (
          w.lab === 'desk' &&
          w.ticket === 'dns' &&
          e.reportedResolver &&
          e.reportedResolver !== d.dns &&
          ip === internet
        ) {
          mark('diagnosed')
          if (e.web && ok) mark('verified')
        }
        if (ip && e.diagnosed) mark('retest')
      }
      return (
        'Server: ' +
        d.dns +
        '\n' +
        (ip ? 'Name: ' + arg + '\nAddress: ' + ip : 'DNS query failed. Check the server and record.')
      )
    }
    if (!ip) {
      if (w.lab === 'desk' && arg === SITE && linked(w, d)) mark('diagnosed')
      return 'Could not find host ' + arg + '.'
    }
    if (ok && peer) d.cache[ip] = peer.mac
    if (ip === d.gateway && ok) mark('gateway')
    if (ip === w.nodes.DC01.ip && ok) mark('dcPing')
    if (arg === SITE && ok) {
      mark('site')
      if (e.retest) mark('verified')
    }
    if (cmd === 'tracert' && peer && ok && !wire(w, d, peer)) {
      const hops = routeHops(w, d, peer) || [d.gateway]
      return (
        'Tracing route to ' +
        ip +
        '\n' +
        [...hops, ip].map((h, i) => i + 1 + '   ' + h).join('\n') +
        '\nTrace complete.'
      )
    }
    if (cmd === 'tracert')
      return (
        'Tracing route to ' +
        ip +
        '\n' +
        (ok
          ? (!peer && ip !== '127.0.0.1' ? '1   ' + d.gateway + '\n2   ' : '1   ') +
            ip +
            '\nTrace complete.'
          : '1   *  *  *  Request timed out.')
      )
    return (
      'Pinging ' +
      ip +
      ' with 32 bytes of data:\n' +
      Array(4)
        .fill(
          ok
            ? 'Reply from ' + ip + ': bytes=32 time<1ms TTL=' + (!peer ? 63 : 128)
            : 'Request timed out.',
        )
        .join('\n') +
      '\nPackets: Sent = 4, Received = ' +
      (ok ? '4, Lost = 0' : '0, Lost = 4')
    )
  }
  if (cmd === 'gpupdate') {
    if (d.login && domainOK(w, d) && w.policy && serviceOn(w, 'Group Policy')) {
      d.policy = true
      return 'Group Policy applied.'
    }
    return 'No policy available for this account.'
  }
  return shell === 'PowerShell'
    ? input.split(' ')[0] +
        " : The term '" +
        input.split(' ')[0] +
        "' is not recognized as the name of a cmdlet, function, script file, or operable program.\n    + CategoryInfo : ObjectNotFound\n    + FullyQualifiedErrorId : CommandNotFoundException"
    : "'" +
        cmd +
        "' is not recognized as an internal or external command,\noperable program or batch file."
}
