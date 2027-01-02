import { fileSystem, fileAction, key, services, processes } from './system.js'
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
export function prefixOf(s) {
  const value = String(s).replace(/^\//, '')
  if (/^([1-9]|[12]\d|3[0-2])$/.test(value)) return +value
  for (let i = 1; i <= 32; i++) if (mask(i) === value) return i
  return 0
}
export function addressError(w, d, v) {
  const { ip, prefix, gateway, dns, altDns } = v
  if (
    ![ip, dns, gateway].every(validIP) ||
    (altDns && !validIP(altDns)) ||
    !Number.isInteger(prefix) ||
    prefix < 1 ||
    prefix > 32
  )
    return 'Check IPv4 addresses and subnet mask or prefix (1–32).'
  const block = 2 ** (32 - prefix)
  if (
    !v.auto &&
    (+ip.split('.')[0] === 0 ||
      +ip.split('.')[0] >= 224 ||
      ip.startsWith('127.') ||
      (prefix < 31 && [0, block - 1].includes(number(ip) % block)))
  )
    return 'Use a unicast host address within the subnet.'
  if (
    !v.auto &&
    gateway !== '0.0.0.0' &&
    (gateway === ip ||
      !subnet(ip, gateway, prefix) ||
      (prefix < 31 && [0, block - 1].includes(number(gateway) % block)))
  )
    return 'Gateway must be another host on this subnet.'
  if (!v.auto && ip === LAN + 30 && w.printer) return 'Duplicate IP address on this network.'
  if (!v.auto && devices(w).some((other) => other !== d && other.ip === ip && wire(w, d, other)))
    return 'Duplicate IP address on this network.'
  return ''
}
export const ipv6 = (d) => 'fe80::' + d.mac.slice(-5).replace('-', '').toLowerCase()
export const devices = (w) => Object.values(w.nodes)
export const powered = (d) => !!(d?.on && d.adapter)
export function wireless(w, d) {
  const ap = w.nodes.R01
  return !!(
    d?.kind === 'Laptop' &&
    d.on &&
    d.prefs?.wifi &&
    d.ssid &&
    ap?.on &&
    ap.adapter &&
    ap.lan?.wireless &&
    ap.lan.ssid === d.ssid
  )
}
export const ethernet = (w, d) =>
  powered(d) && w.links.some((pair) => pair.includes(d.id) && linkUp(w, ...pair))
export const linked = (w, d) => ethernet(w, d) || wireless(w, d)
export function pathBetween(w, a, b, vlan = a?.vlan) {
  if (!a || !b) return []
  const online = (d) => powered(d) || wireless(w, d)
  if (!online(a) || !online(b)) return []
  const queue = [[a.id]],
    seen = new Set([a.id])
  while (queue.length) {
    const path = queue.shift(),
      id = path.at(-1)
    if (id === b.id) return path
    const peers = w.links
      .filter((edge) => edge.includes(id) && linkUp(w, ...edge))
      .map((edge) => edge.find((k) => k !== id))
    if (wireless(w, w.nodes[id])) peers.push('R01')
    if (id === 'R01') for (const n of devices(w)) if (wireless(w, n)) peers.push(n.id)
    for (const peer of peers) {
      const node = w.nodes[peer]
      if (
        !online(node) ||
        seen.has(peer) ||
        !carries(w, w.nodes[id], node, vlan) ||
        !carries(w, node, w.nodes[id], vlan)
      )
        continue
      if (
        peer === b.id ||
        node.kind === 'Switch' ||
        (peer === 'R01' && (wireless(w, a) || wireless(w, b)))
      ) {
        queue.push([...path, peer])
        seen.add(peer)
      }
    }
  }
  return []
}
export const wire = (w, a, b, vlan = a?.vlan) => pathBetween(w, a, b, vlan).length > 0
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
    !(powered(a) || wireless(w, a)) ||
    !(powered(b) || wireless(w, b)) ||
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
  if (!reachable(w, d, w.nodes.DC01) || ![d.dns, d.altDns].includes(w.nodes.DC01.ip) || !dnsOK(w))
    return ''
  if (!w.noZone && /^(helpdesk|mail|payroll|intranet)\.training\.local$/.test(name))
    return w.nodes.DC01.ip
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
  const edge = devices(w).find((n) => n.kind === 'Router' && n.lan?.dhcp && wire(w, d, n))
  if (edge && !(serviceOn(w, 'DHCP') && wire(w, d, dc) && w.scope.active)) {
    for (let i = 200; i <= 230; i++) {
      const ip = edge.ip.slice(0, edge.ip.lastIndexOf('.') + 1) + i
      if (devices(w).some((n) => n !== d && n.ip === ip) || !subnet(edge.ip, ip, edge.prefix)) continue
      Object.assign(d, { ip, dns: edge.dns, prefix: edge.prefix, gateway: edge.ip })
      return 'Lease obtained from ' + edge.host + ' · ' + ip
    }
  }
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
    (cmd === 'ipconfig' && !/^ipconfig( \/(all|release|renew|flushdns|displaydns))?$/.test(raw)) ||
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
  if (raw === 'ipconfig /flushdns') {
    d.resolverCache = {}
    return 'Successfully flushed the DNS Resolver Cache.'
  }
  if (raw === 'getmac') return 'Physical Address       Transport Name\n' + d.mac + '      Ethernet'
  if (raw === 'route print')
    return [
      'IPv4 Route Table',
      'Network Destination     Netmask         Gateway         Interface',
      ...(linked(w, d)
        ? [
            ...(d.gateway !== '0.0.0.0'
              ? ['0.0.0.0                 0.0.0.0         ' + d.gateway + '    ' + d.ip]
              : []),
            [0, 8, 16, 24]
              .map(
                (n) =>
                  (Math.floor(number(d.ip) / 2 ** (24 - n)) % 256) & +mask(d.prefix).split('.')[n / 8],
              )
              .join('.') +
              '    ' +
              mask(d.prefix) +
              '    On-link     ' +
              d.ip,
          ]
        : []),
    ].join('\n')
  if (cmd === 'dir' || cmd === 'mkdir' || (cmd === 'echo' && raw.includes('>'))) {
    const cwd = d.cwd || 'C:\\Users\\' + (d.login || d.account)
    const root = 'C:\\Users\\' + (d.login || d.account)
    const dest =
      cwd === root
        ? 'This PC'
        : cwd
            .replace(root + '\\', '')
            .replace(/^([CD]:)/, 'Local Disk ($1)')
            .replaceAll('\\', '/')
            .replace(/\/$/, '')
    if (cmd === 'dir')
      return [
        'Directory of ' + cwd,
        ...fileSystem(d)
          .filter((f) => f.parent === dest)
          .map((f) => (f.folder ? '<DIR>    ' : '         ') + f.name),
      ].join('\n')
    const m = /^echo\s+([^>]+)>\s*([^>]+\.txt)$/i.exec(input.trim())
    if (cmd === 'echo' && !m) return 'Use echo text > name.txt in a writable folder.'
    const name = m ? m[2].trim() : input.trim().slice(6).trim()
    const path = dest + '/' + name
    if (!m || !fileSystem(d).some((f) => key(f) === path)) {
      let err = ''
      fileAction(d, { op: 'new', dest, name, folder: !m }, (reason) => (err = reason))
      if (err || !m) return err
    }
    if (fileSystem(d).some((f) => key(f) === path && f.folder)) return 'Access is denied.'
    return fileAction(d, { op: 'write', path, text: m[1].trim() }, (msg) => msg)
  }
  if (raw === 'get-netadapter')
    return (
      'Name       Status         LinkSpeed   MacAddress\nEthernet   ' +
      (!d.adapter ? 'Disabled' : ethernet(w, d) ? 'Up' : 'Disconnected') +
      '      ' +
      (ethernet(w, d) ? '1 Gbps' : '0 bps') +
      '     ' +
      d.mac
    )
  if (raw === 'get-netipaddress')
    return 'InterfaceAlias : Ethernet\nIPAddress : ' + d.ip + '\nPrefixLength : ' + d.prefix
  if (
    cmd === 'new-netipaddress' ||
    cmd === 'set-dnsclientserveraddress' ||
    /^(start|stop|restart)-service$/.test(cmd)
  ) {
    if (shell !== 'PowerShell') return 'Command not recognized. Use PowerShell.'
    if (!d.elevated) return 'Access denied. Run PowerShell as administrator.'
    const match =
      /^new-netipaddress -interfacealias ["']?ethernet["']? -ipaddress (\S+) -prefixlength (\d+)(?: -defaultgateway (\S+))?$/.exec(
        raw,
      )
    const names =
      /^set-dnsclientserveraddress -interfacealias ["']?ethernet["']? -serveraddresses (["'\d., ]+)$/.exec(
        raw,
      )
    const service = /^(start|stop|restart)-service (?:-name )?(\w+)$/.exec(raw)
    if (service) {
      const row = services(w, d).find(([k]) => k.toLowerCase() === service[2])
      if (!row) return 'Cannot find service.'
      const on = service[1] !== 'stop'
      const k = { spooler: 'spool', wuauserv: 'updater', mpssvc: 'firewall', termservice: 'rdp' }[
        service[2]
      ]
      if (k) {
        d[k] = on
        if (k === 'spool' && service[1] === 'restart') d.queue = 0
      } else if (d.id === 'DC01' && w.roles.includes(row[1])) {
        ;(w.stopped ??= {})[row[1]] = !on
        if (row[1] === 'DNS') w.noDns = !on
      } else return 'Service control is unavailable for this service.'
      return row[0] + ' ' + (on ? 'Running' : 'Stopped')
    }
    if (!match && !names)
      return 'Invalid parameter. Specify -InterfaceAlias Ethernet and address parameters.'
    const servers = names?.[1].replace(/['" ]/g, '').split(',')
    if (servers?.length > 2) return 'Specify up to two DNS servers.'
    const settings = match
      ? { ip: match[1], prefix: +match[2], gateway: match[3] || '0.0.0.0', auto: false }
      : { dns: servers[0], altDns: servers[1] || '' }
    const reason = addressError(w, d, { ...d, ...settings })
    if (reason) return reason
    Object.assign(d, settings)
    return 'Ethernet   ' + d.ip + '/' + d.prefix + '   DNS ' + d.dns
  }
  if (cmd === 'taskkill') {
    const target = /^taskkill (?:\/f )?\/(pid|im) (\S+)(?: \/f)?$/.exec(raw)
    if (!target) return 'Usage: taskkill /PID number or /IM image.exe'
    const proc = processes(w, d).find(([n, id]) =>
      target[1] === 'pid' ? id === +target[2] : n.toLowerCase() === target[2],
    )
    if (!proc) return 'Process not found.'
    if (proc[1] === 1152) d.shutdown = true
    else if (proc[1] >= 4000) d.running.splice(proc[1] - 4000, 1)
    else return 'Access denied.'
    return 'Process ' + proc[0] + ' terminated.'
  }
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
      'Ethernet adapter : ' + (ethernet(w, d) ? 'Connected' : 'Media disconnected'),
      ...(d.kind === 'Laptop'
        ? ['Wireless LAN adapter Wi-Fi : ' + (wireless(w, d) ? d.ssid : 'Media disconnected')]
        : []),
      'IPv4 Address . . : ' + d.ip,
      'Subnet Mask  . . : ' + mask(d.prefix),
      'Default Gateway  : ' + d.gateway,
      ...(arg === '/all' || cmd !== 'ipconfig'
        ? [
            'Link-local IPv6  : ' + ipv6(d) + (d.ip6 ? '\nIPv6 Address     : ' + d.ip6 : ''),
            'Physical Address : ' + d.mac,
            'DHCP Enabled . . : ' + (d.auto ? 'Yes' : 'No'),
            'DNS Servers  . . : ' + d.dns + (d.altDns ? '\n                   ' + d.altDns : ''),
          ]
        : []),
    ].join('\n')
  }
  if (raw === 'ipconfig /displaydns')
    return (
      Object.entries(d.resolverCache || {})
        .map(([name, ip]) => name + '    A    ' + ip)
        .join('\n') || 'No records in DNS resolver cache.'
    )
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
        (ip && d.altDns === w.nodes.DC01.ip ? d.altDns : d.dns) +
        '\n' +
        (ip ? 'Name: ' + arg + '\nAddress: ' + ip : 'DNS query failed. Check the server and record.')
      )
    }
    if (!ip) {
      if (w.lab === 'desk' && arg === SITE && linked(w, d)) mark('diagnosed')
      return 'Could not find host ' + arg + '.'
    }
    if (ok && !validIP(arg) && cmd !== 'nslookup' && /^[a-z0-9.-]+$/i.test(arg))
      (d.resolverCache ??= {})[arg] = ip
    if (ok && peer) d.cache[ip] = peer.mac
    if (ok && ['ping', 'test-connection', 'tracert'].includes(cmd)) {
      const end = peer || router(w, d)
      if (end && d !== end)
        for (const s of devices(w)) {
          if (s.kind !== 'Switch' || !wire(w, d, s) || !wire(w, end, s)) continue
          const src = s.portMap?.[d.id],
            dst = s.portMap?.[end.id]
          if (!src || !dst) continue
          for (const n of [d, end]) {
            ;(s.learned ??= {})[n.id] = { mac: n.mac, vlan: n.vlan }
            const counters = ((s.counts ??= {})[s.portMap[n.id]] ??= { rx: 0, tx: 0 })
            counters.rx += 4
            counters.tx += 4
          }
        }
    }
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
