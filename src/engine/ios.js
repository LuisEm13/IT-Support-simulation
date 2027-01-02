export const appliance = (d) => ['Switch', 'Router'].includes(d.kind)
export const ports = (w, d) =>
  w.links.filter((edge) => edge.includes(d.id)).map((edge) => edge.find((id) => id !== d.id))
export function port(w, d, id) {
  const n = d.portMap?.[id] ?? ports(w, d).indexOf(id) + 1
  return { n, mode: d.trunk ? 'trunk' : 'access', vlan: d.vlan, on: true, ...d.ports?.[n] }
}
export function rememberPorts(w, d) {
  if (!appliance(d)) return
  const map = (d.portMap ??= {})
  for (const id of ports(w, d)) {
    if (map[id]) continue
    let n = 1
    while (Object.values(map).includes(n)) n++
    map[id] = n
  }
}
export function linkUp(w, x, y) {
  const a = w.nodes[x],
    b = w.nodes[y]
  return !!(a?.on && b?.on && a.adapter && b.adapter && port(w, a, y).on && port(w, b, x).on)
}
export function carries(w, a, b, vlan) {
  const config = port(w, a, b.id)
  return config.mode === 'trunk' || config.vlan === vlan
}
export const config = (d) =>
  structuredClone({
    host: d.host,
    lan: d.lan || null,
    dns: d.dns,
    ip: d.ip,
    prefix: d.prefix,
    vlan: d.vlan,
    vlans: d.vlans,
    ports: d.ports,
    trunk: d.trunk,
    route: d.route,
    routeMask: d.routeMask,
    routes: d.routes || [],
    nat: d.nat,
    nextHop: d.nextHop || '',
    routing: d.routing,
  })
export function prompt(d) {
  const { mode = 'user' } = d.ios || {}
  return (
    d.host +
    { user: '>', priv: '#', config: '(config)#', port: '(config-if)#', vlan: '(config-vlan)#' }[mode]
  )
}
export function ipv4(s) {
  return (
    typeof s === 'string' &&
    s.split('.').length === 4 &&
    s.split('.').every((x) => /^(0|[1-9]\d{0,2})$/.test(x) && +x < 256)
  )
}
function prefix(mask) {
  if (!ipv4(mask)) return 0
  const bits = mask
    .split('.')
    .map((n) => (+n).toString(2).padStart(8, '0'))
    .join('')
  return /^1+0*$/.test(bits) ? (bits.indexOf('0') < 0 ? 32 : bits.indexOf('0')) : 0
}
export function ios(w, d, input) {
  const line = input.trim().replace(/\s+/g, ' '),
    raw = line.toLowerCase(),
    state = (d.ios ??= { mode: 'user' }),
    mode = state.mode
  d.vlans ??= { 1: 'default' }
  d.ports ??= {}
  // Cabling and port numbers belong to the chassis, independent of saved configuration.
  d.initialConfig ??= config(d)
  rememberPorts(w, d)
  const interfaces = Array.from(
    { length: Math.max(4, ...Object.keys(d.ports).map(Number), ...Object.values(d.portMap)) },
    (_, i) => {
      const n = i + 1,
        id = ports(w, d).find((k) => d.portMap[k] === n),
        p = port(w, d, id || '')
      return {
        n,
        id,
        mode: d.trunk ? 'trunk' : 'access',
        vlan: d.vlan,
        on: true,
        ...(id ? p : d.ports[n]),
        up: !!id && linkUp(w, d.id, id),
      }
    },
  )
  const bad = '% Invalid input detected for ' + prompt(d) + ' ' + line
  const go = (level) => {
    state.mode = level
    return ''
  }
  if (raw === '?')
    return {
      user: 'enable   show interfaces   show interfaces counters   show mac address-table   show ip interface brief   show vlan brief',
      priv: 'configure terminal   show running-config   copy running-config startup-config   disable',
      config: 'hostname   vlan   interface GigabitEthernet 0/1   ip routing   ip route   end',
      port: 'switchport mode   switchport access vlan   ip address   shutdown   no shutdown   exit',
      vlan: 'name   exit',
    }[mode]
  if (raw === 'enable' && mode === 'user') return go('priv')
  if (raw === 'disable' && mode === 'priv') return go('user')
  if (raw === 'exit')
    return go({ user: 'user', priv: 'user', config: 'priv', port: 'config', vlan: 'config' }[mode])
  if (raw === 'end' && mode !== 'user') return go('priv')
  if (['priv', 'user'].includes(mode)) {
    if (raw === 'show mac address-table' && d.kind === 'Switch') {
      return [
        'VLAN   MAC address           Type      Port',
        ...Object.entries(d.learned || {})
          .filter(([id, row]) => interfaces.some((p) => p.id === id && p.up && p.vlan === row.vlan))
          .map(([id, row]) => row.vlan + '     ' + row.mac + '   DYNAMIC   Gi0/' + d.portMap[id]),
      ].join('\n')
    }
    if (raw === 'show interfaces counters')
      return [
        'Port    InFrames    OutFrames',
        ...interfaces.map(
          (p) =>
            'Gi0/' +
            p.n +
            '    ' +
            (d.counts?.[p.n]?.rx || 0) +
            '          ' +
            (d.counts?.[p.n]?.tx || 0),
        ),
      ].join('\n')
    if (raw === 'show ip interface brief')
      return (
        'Interface              IP-Address      OK? Method Status                Protocol\n' +
        interfaces
          .map(
            (p) =>
              'GigabitEthernet0/' +
              String(p.n).padEnd(6) +
              (p.ip || (p.n === 1 ? d.ip : 'unassigned')).padEnd(16) +
              'YES manual ' +
              (p.on ? (p.up ? 'up' : 'down') : 'administratively down').padEnd(22) +
              (p.up ? 'up' : 'down'),
          )
          .join('\n')
      )
    if (raw === 'show ip route') {
      return [
        'Codes: C - connected, S - static',
        ...interfaces
          .filter((p) => p.up && (p.ip || p.n === 1))
          .map(
            (p) =>
              'C  ' +
              (p.ip || d.ip) +
              '/' +
              (p.mask ? prefix(p.mask) : d.prefix) +
              ' directly connected, Gi0/' +
              p.n,
          ),
        ...(d.routes || []).map((r) => 'S  ' + r.network + '/' + r.bits + ' via ' + r.nextHop),
      ].join('\n')
    }
    if (raw === 'show interfaces trunk')
      return [
        'Port        Mode      Status',
        ...interfaces
          .filter((p) => p.mode === 'trunk')
          .map((p) => 'Gi0/' + p.n + '       trunk     ' + (p.up ? 'trunking' : 'down')),
      ].join('\n')
    if (raw === 'show interfaces')
      return interfaces
        .map(
          (p) =>
            'GigabitEthernet0/' +
            p.n +
            ' is ' +
            (p.on ? (p.up ? 'up' : 'down') : 'administratively down') +
            ', line protocol is ' +
            (p.up ? 'up' : 'down') +
            '\n  ' +
            p.mode +
            ', VLAN ' +
            p.vlan +
            ', 1000Mb/s, connected to ' +
            (w.nodes[p.id]?.host || 'none'),
        )
        .join('\n')
    if (raw === 'show vlan brief')
      return (
        'VLAN  Name               Status    Ports\n' +
        Object.entries({ [d.vlan]: 'management', ...d.vlans })
          .map(
            ([n, name]) =>
              n.padEnd(6) +
              name.padEnd(19) +
              'active    ' +
              interfaces
                .filter((p) => p.vlan === +n && p.mode === 'access')
                .map((p) => 'Gi0/' + p.n)
                .join(', '),
          )
          .join('\n')
      )
    if (mode === 'user') return '% Privileged EXEC mode required.'
    if (raw === 'configure terminal' || raw === 'conf t') {
      go('config')
      return 'Enter configuration commands, one per line. End with CNTL/Z.'
    }
    if (raw === 'copy running-config startup-config') {
      d.startup = config(d)
      return 'Building configuration...\n[OK]'
    }
    if (['show running-config', 'show startup-config'].includes(raw)) {
      const c = raw.includes('startup') ? d.startup : d
      if (!c) return '% Non-volatile configuration memory is not present'
      return [
        'hostname ' + c.host,
        ...Object.entries(c.vlans || {}).map(([id, name]) => 'vlan ' + id + '\n name ' + name),
        ...interfaces.map(({ n }) => {
          const p = c.ports?.[n] || {}
          return [
            'interface GigabitEthernet0/' + n,
            ' switchport mode ' + (p.mode || (c.trunk ? 'trunk' : 'access')),
            ' switchport access vlan ' + (p.vlan || c.vlan),
            p.ip
              ? ' ip address ' + p.ip + ' ' + p.mask
              : n === 1
                ? ' ip address ' + c.ip + '/' + c.prefix
                : '',
            p.on === false ? ' shutdown' : ' no shutdown',
          ]
            .filter(Boolean)
            .join('\n')
        }),
        c.routing ? 'ip routing' : '',
        ...(c.routes?.length
          ? c.routes.map((r) => 'ip route ' + r.network + ' ' + r.mask + ' ' + r.nextHop)
          : c.route
            ? ['ip route ' + c.route + ' 255.255.255.0 ' + (c.nextHop || d.gateway)]
            : []),
        'end',
      ]
        .filter(Boolean)
        .join('\n')
    }
  }
  let m
  if (mode === 'config') {
    if ((m = /^hostname ([a-z][\w-]{0,30})$/i.exec(line))) {
      if (Object.values(w.nodes).some((n) => n !== d && n.host.toLowerCase() === m[1].toLowerCase()))
        return '% Duplicate hostname'
      d.host = m[1]
      return ''
    }
    if ((m = /^vlan (\d+)$/.exec(raw)) && +m[1] > 0 && +m[1] < 4095) {
      state.vlan = +m[1]
      d.vlans[state.vlan] ??= 'VLAN' + m[1]
      return go('vlan')
    }
    if (
      (m = /^(?:interface|int) (?:gigabitethernet|gi|g)\s*0\/(\d+)$/.exec(raw)) &&
      +m[1] >= 1 &&
      +m[1] <= 24
    ) {
      state.n = +m[1]
      d.ports[state.n] ??= {}
      return go('port')
    }
    if (['ip routing', 'no ip routing'].includes(raw)) {
      d.routing = raw === 'ip routing'
      return ''
    }
    if ((m = /^(no )?ip route (\S+) (\S+) (\S+)$/.exec(raw))) {
      const [, remove, network, mask, nextHop] = m
      const bits = prefix(mask)
      if (!ipv4(network) || !ipv4(nextHop) || (!bits && mask !== '0.0.0.0')) return bad
      if (network.split('.').some((n, i) => (+n & +mask.split('.')[i]) !== +n))
        return '% Inconsistent address and mask'
      const remaining = (d.routes || []).filter((r) => r.network !== network || r.mask !== mask)
      if (!remove) remaining.push({ network, bits, mask, nextHop })
      d.routes = remaining
      d.route = remaining.at(-1)?.network || ''
      d.nextHop = remaining.at(-1)?.nextHop || ''
      if (!remove) d.routing = true
      return ''
    }
  }
  if (mode === 'vlan' && /^name [\w-]+$/.test(raw)) {
    d.vlans[state.vlan] = line.slice(5)
    return ''
  }
  if (mode === 'port') {
    const p = d.ports[state.n]
    if (raw === 'shutdown' || raw === 'no shutdown') {
      p.on = raw === 'no shutdown'
      return ''
    }
    if ((m = /^switchport mode (access|trunk)$/.exec(raw))) {
      p.mode = m[1]
      return ''
    }
    if ((m = /^switchport access vlan (\d+)$/.exec(raw)) && +m[1] >= 1 && +m[1] < 4095) {
      p.vlan = +m[1]
      d.vlans[p.vlan] ??= 'VLAN' + m[1]
      return ''
    }
    if ((m = /^ip address (\S+) (\S+)$/.exec(raw)) && ipv4(m[1]) && prefix(m[2])) {
      p.ip = m[1]
      p.mask = m[2]
      p.prefix = prefix(p.mask)
      if (state.n === 1 || d.kind === 'Switch') {
        d.ip = p.ip
        d.prefix = p.prefix
      }
      return ''
    }
  }
  return bad
}
