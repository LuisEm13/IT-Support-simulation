import { ipv4 } from './ios.js'
import { services, processes, fileSystem, key } from './system.js'
export const records = (w) => w.records || []
export function configServices(w, d, type, p, fail) {
  if (d.id !== 'DC01' || !w.roles.includes(type.startsWith('dns') ? 'DNS' : 'DHCP'))
    return fail('Install the required server role on DC01 first.')
  if (type === 'dnsAdd') {
    const name = p.name.trim().toLowerCase(),
      value = p.target.trim().toLowerCase()
    if (
      !name ||
      !value ||
      !['A', 'PTR', 'CNAME', 'MX'].includes(p.kind) ||
      !/^[\w.-]+$/.test(name) ||
      !/^[\w.-]+$/.test(value)
    )
      return fail('Enter a valid host name and record data.')
    if ((p.kind === 'A' && !ipv4(value)) || (p.kind === 'PTR' && !ipv4(name)))
      return fail('Enter a valid IPv4 address.')
    if (
      records(w).some(
        (r) => r.name === name && (r.kind === p.kind || r.kind === 'CNAME' || p.kind === 'CNAME'),
      )
    )
      return fail('A conflicting resource record already exists.')
    w.records = [...records(w), { name, value, kind: p.kind, priority: p.priority || 10 }]
    return 'Resource record created.'
  }
  if (type === 'dnsDelete') {
    w.records.splice(p.i, 1)
    return 'Resource record deleted.'
  }
  if (type === 'dnsConfig') {
    if (!/^[a-z0-9-]+(\.[a-z0-9-]+)+$/i.test(p.zone)) return fail('The zone name is invalid.')
    w.zone = p.zone.toLowerCase()
    w.noDns = !p.online
    w.noForward = !p.forward
    w.noZone = !p.active
    return 'DNS configuration saved.'
  }
  if (type === 'leaseDelete') {
    const client = w.nodes[p.id]
    if (!client || !client.auto) return fail('Lease not found.')
    client.ip = client.dns = client.gateway = '0.0.0.0'
    return 'Lease deleted. Renew the client address.'
  }
  const opts = (w.dhcp ??= { reserved: {}, excluded: [], scope: {}, server: {} })
  if (type === 'dhcpOptions') {
    if ([p.gateway, p.dns].some((s) => s && !ipv4(s)))
      return fail('Enter IPv4 addresses or leave blank to inherit settings.')
    opts[p.level] = { gateway: p.gateway, dns: p.dns }
    return 'Options saved. Clients receive changes on renewal.'
  }
  if (type === 'dhcpV6') {
    if (!/^[a-f0-9]{1,4}(:[a-f0-9]{1,4}){0,3}::$/i.test(p.prefix))
      return fail('Enter an IPv6 prefix ending in ::')
    opts.v6 = p.active ? p.prefix : ''
    return 'IPv6 scope saved.'
  }
  if (type === 'dhcpRemove') {
    if (p.mac) delete opts.reserved[p.mac]
    else opts.excluded = opts.excluded.filter((n) => n !== p.num)
    return 'Address pool updated.'
  }
  if (!Number.isInteger(p.num) || p.num < w.scope.start || p.num > w.scope.end)
    return fail('This address is outside the active scope range.')
  if (Object.values(opts.reserved).includes(p.num) || opts.excluded.includes(p.num))
    return fail('The address is already reserved or excluded.')
  if (type === 'reserve') {
    opts.reserved[p.mac] = p.num
    return 'Reservation created. Renew the client lease.'
  }
  if (type === 'exclude') {
    opts.excluded.push(p.num)
    return 'Exclusion added.'
  }
}
export function serviceQuery(w, d, name, kind) {
  if (w.noDns || w.noZone) return ''
  const suffix = '.' + (w.zone || w.domain)
  const answer = records(w).find((r) => r.kind === kind && (r.name === name || r.name + suffix === name))
  if (answer) return kind === 'MX' ? answer.priority + ' ' + answer.value : answer.value
  if (kind === 'PTR') {
    const node = Object.values(w.nodes).find((n) => n.ip === name && n.domain && n.domain === w.domain)
    if (node) return node.host + suffix
  }
  return ''
}
export function commandExtension(w, d, raw, shell, domain) {
  const [cmd, ...args] = raw.split(/\s+/)

  if (cmd === 'systeminfo')
    return (
      'Host Name:                 ' +
      d.host +
      '\nOS Name:                   ' +
      d.os +
      '\nSystem Type:               x64-based PC\nTotal Physical Memory:     ' +
      ((d.hardware?.ramGB ?? 8) * 1024).toLocaleString('en-US') +
      ' MB\nDomain:                    ' +
      (d.domain || 'WORKGROUP') +
      '\nNetwork Card(s):           Ethernet  ' +
      d.ip +
      '\nSystem drive:              C:  ' +
      d.volume +
      ' GB' +
      (d.hardware ? '\nInventory:                 ' + d.hardware.parts.join(', ') : '')
    )
  if (cmd === 'cd' || cmd === 'chdir' || raw === 'pwd') {
    const cwd = d.cwd || 'C:\\Users\\' + (d.login || d.account)
    if (!args.length) return cwd
    const to = args.join(' ').replaceAll('"', '')
    let path =
      to === '..'
        ? cwd.slice(0, cwd.lastIndexOf('\\'))
        : to.startsWith('\\')
          ? 'C:' + to
          : /^[cd]:/.test(to)
            ? to
            : cwd + '\\' + to
    const root = 'C:\\Users\\' + (d.login || d.account)
    const match = [
      'C:',
      'D:',
      root,
      'C:\\Users',
      'C:\\Windows\\System32',
      ...fileSystem(d)
        .filter((f) => f.folder)
        .map((f) =>
          key(f)
            .replace(/^Local Disk \(([CD]:)\)/, '$1')
            .replace(/^(Downloads|Documents|Desktop)/, root + '\\$1')
            .replaceAll('/', '\\'),
        ),
    ].find((v) => v.toLowerCase() === path.toLowerCase().replace(/\\$/, ''))
    if (!match) return 'The system cannot find the path specified.'
    d.cwd = match + (match.length === 2 ? '\\' : '')
    return ''
  }
  const fmt = (rows, widths) =>
    rows.map((row) => row.map((v, i) => String(v).padEnd(widths[i])).join(' ')).join('\n')
  const term = args
    .filter((s) => !s.startsWith('-'))
    .join(' ')
    .replace(/['"*]/g, '')
  if (cmd === 'get-service') {
    const rows = services(w, d).filter(([k]) => k.toLowerCase().includes(term))
    return rows.length
      ? fmt(
          [
            ['Status', 'Name', 'DisplayName'],
            ['------', '----', '-----------'],
            ...rows.map(([k, n, on]) => [on ? 'Running' : 'Stopped', k, n]),
          ],
          [10, 20, 15],
        )
      : 'Get-Service : Cannot find any service with service name ' + term + '.'
  }
  if (cmd === 'get-process' || cmd === 'tasklist') {
    const rows = processes(w, d).filter(([n]) => n.toLowerCase().includes(term))
    return rows.length
      ? fmt(
          [['Id', 'CPU %', 'WS (MB)', 'ProcessName'], ...rows.map(([n, id, c, m]) => [id, c, m, n])],
          [7, 8, 10, 20],
        )
      : 'Get-Process : Cannot find a process with the name ' + term + '.'
  }
  if (cmd === 'get-aduser' || cmd === 'get-adcomputer') {
    if (!domain || d.domain !== w.domain)
      return 'Unable to contact the server. Verify the domain controller and DNS settings.'
    const user = cmd === 'get-aduser'
    const rows = user ? w.users : Object.values(w.nodes).filter((n) => n.domain === w.domain)
    return (
      rows
        .filter((r) => !term || term === (user ? r.name : r.host).toLowerCase())
        .map((r) => {
          const name = user ? r.name : r.host
          return [
            'DistinguishedName : CN=' +
              name +
              ',' +
              (user ? 'OU=' + r.ou : 'CN=Computers') +
              ',DC=' +
              w.domain.split('.').join(',DC='),
            'Enabled           : ' + !r.disabled,
            'Name              : ' + name,
            'SamAccountName    : ' + name + (user ? '' : '$'),
            user
              ? 'LockedOut         : ' + !!r.locked
              : 'DNSHostName       : ' + r.host + '.' + w.domain,
            user ? 'MemberOf          : ' + (r.group || 'Domain Users') : 'OperatingSystem   : ' + r.os,
          ].join('\n')
        })
        .join('\n\n') || 'Cannot find an object with identity: ' + term
    )
  }
  if (cmd === 'echo') return args.join(' ')
  if (cmd === 'help' || cmd === 'get-help')
    return 'hostname, whoami, systeminfo, cd, dir, mkdir, echo, getmac, route print, ipconfig [/all | /release | /renew | /flushdns], ping <host>, tracert <host>, nslookup [-type=MX] <host>, arp -a, netstat -ano, gpupdate, tasklist, taskkill, shutdown, cls, exit\nPowerShell: Get-Service, Get-Process, Get-ADUser -Filter *, Get-ADComputer -Filter *, Get-NetIPConfiguration, Get-NetAdapter, Get-NetIPAddress, New-NetIPAddress, Set-DnsClientServerAddress, Test-Connection, Start-Service, Stop-Service, Restart-Service'
}
