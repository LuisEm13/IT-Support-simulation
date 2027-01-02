import { roles as availableRoles } from './catalog.js'
export function fileSystem(d) {
  const parent = 'This PC',
    C = 'Local Disk (C:)',
    D = 'Local Disk (D:)'
  return (
    d.files || [
      ...['Desktop', 'Downloads', 'Documents', C, ...(d.disks ? [] : [D])].map((name) => ({
        name,
        parent,
        folder: true,
      })),
      ...['Windows', 'Users', 'Program Files'].map((name) => ({
        name,
        parent: C,
        folder: true,
        protected: true,
      })),
      { name: 'Invoice.pdf', parent: 'Documents' },
      ...(d.infected
        ? [{ name: 'Invoice.pdf.exe', parent: 'Downloads', protected: true, threat: true }]
        : []),
      {
        name: 'Readme.txt',
        parent: 'Desktop',
        text: 'IT Operations\nFor network incidents, record the affected host, gateway and DNS server in the incident notes.',
      },
      ...(d.id === 'DC01'
        ? [
            { name: 'Team', parent: D, folder: true },
            { name: 'Readme.txt', parent: D + '/Team', text: 'Welcome to the team.' },
          ]
        : []),
      ...(!d.disks ? [{ name: 'Support', parent: D, folder: true }] : []),
    ]
  )
}
export const folders = ['Desktop', 'Downloads', 'Documents', 'Local Disk (C:)', 'Local Disk (D:)']
export const key = (f) => (f.parent === 'This PC' ? f.name : f.parent + '/' + f.name)
export function fileAction(d, p, fail) {
  const files = (d.files ??= structuredClone(fileSystem(d)))
  const item = files.find((f) => key(f) === p.path),
    parent = p.dest
  const canRead = (f) => !f?.owner || f.owner === (d.login || d.account)
  if (
    files.some(
      (f) =>
        f.folder &&
        !canRead(f) &&
        ((p.path || '').startsWith(key(f) + '/') || (p.dest || '').startsWith(key(f) + '/')),
    )
  )
    return fail('Access is denied.')
  if (!canRead(item))
    return fail('Access is denied. The current account does not have permission to access this item.')
  const target = files.find((f) => key(f) === parent)
  if (['new', 'paste'].includes(p.op) && (!target?.folder || !canRead(target) || target?.readOnly))
    return fail('Access is denied. Choose a writable folder.')
  if (p.op !== 'new' && (!item || item.parent === 'This PC' || item.protected))
    return fail('This system item cannot be changed.')
  if (p.op === 'permissions') {
    item.readOnly = p.readOnly
    item.owner = p.private ? d.login || d.account : ''
    return 'Security settings applied.'
  }
  if (item?.readOnly && p.op !== 'paste') return fail('Access is denied. The item is read-only.')
  const name = (p.name || '').trim()
  if (['new', 'rename'].includes(p.op) && (!name || /[\\/:*?"<>|]/.test(name) || /^[.]+$/.test(name)))
    return fail('A file name cannot contain any of the following characters: \\ / : * ? " < > |')
  const taken = (at, n) => files.some((f) => f.parent === at && f.name.toLowerCase() === n.toLowerCase())
  if (p.op === 'new') {
    if (taken(parent, name)) return fail('A file with this name already exists.')
    files.push({ name, parent, folder: p.folder, text: '' })
    return name + ' created.'
  }
  const children = files.filter((f) => f.parent === p.path || f.parent.startsWith(p.path + '/'))
  if (p.op === 'remove') {
    d.bin ??= []
    d.bin.push([item, ...children])
    d.files = files.filter((f) => f !== item && !children.includes(f))
    return 'Moved ' + item.name + ' to Recycle Bin.'
  }
  if (p.op === 'write') {
    item.text = p.text
    return 'Saved ' + item.name + '.'
  }
  const paste = p.op === 'paste'
  if (paste && (parent === p.path || parent.startsWith(p.path + '/')))
    return fail('The destination folder is inside the source folder.')
  let label = paste ? item.name : name
  if (!paste && taken(item.parent, label) && item.name !== label)
    return fail('An item with this name already exists.')
  if (paste) {
    let i = 1
    while (taken(parent, label)) label = item.name + ' - Copy ' + i++
  }
  const next = { ...item, name: label, parent: paste ? parent : item.parent }
  const copies = children.map((f) => ({ ...f, parent: key(next) + f.parent.slice(p.path.length) }))
  if (paste) files.push(next, ...copies)
  else {
    Object.assign(item, next)
    children.forEach((f, i) => Object.assign(f, copies[i]))
  }
  return label + (paste ? ' copied.' : ' renamed.')
}
export const services = (w, d) => [
  ['Dnscache', 'DNS Client', d.adapter],
  ['Dhcp', 'DHCP Client', d.auto && d.adapter],
  ['Spooler', 'Print Spooler', d.spool],
  ['wuauserv', 'Windows Update', d.updater],
  ['MpsSvc', 'Defender Firewall', d.firewall],
  ['TermService', 'Remote Desktop Services', d.rdp],
  ...(d.id === 'DC01'
    ? w.roles.map((role) => [
        { 'AD DS': 'NTDS', DHCP: 'DHCPServer', DNS: 'DNS' }[role] || role.replaceAll(' ', ''),
        role,
        d.on && !w.stopped?.[role] && !(role === 'DNS' && w.noDns),
      ])
    : []),
]
export function processes(w, d) {
  const list = [
    ['System', 4, 2, 182],
    ['svchost.exe', 528, services(w, d).filter((x) => x[2]).length * 0.4, 358],
  ]
  if (!d.securityStopped) list.push(['SecurityHealthSystray.exe', 844, 0.2, 23])
  if (!d.shutdown) list.push(['explorer.exe', 1152, 1.2, 114])
  if (d.spool) list.push(['spoolsv.exe', 1464, d.queue ? 3 : 0, 16 + d.queue * 5])
  if (d.rdp) list.push(['TermService', 2076, 1, 64])
  if (d.infected) list.push(['Invoice.pdf.exe', 3896, 24, 356])
  if (d.id === 'DC01')
    for (const [i, role] of w.roles.entries())
      if (!w.stopped?.[role] && !(role === 'DNS' && w.noDns))
        list.push([role + '.exe', 2100 + i, 0.5, 84])
  for (const [i, name] of (d.running || []).entries())
    list.push([
      { 'Command Prompt': 'cmd.exe', PowerShell: 'powershell.exe', 'Task Manager': 'Taskmgr.exe' }[
        name
      ] || name,
      4000 + i,
      name === 'Task Manager' ? 2 : 1,
      45 + name.length * 3,
    ])
  return list
}
export function usage(w, d) {
  const jobs = processes(w, d),
    recent = d.history.slice(-6),
    traffic = d.adapter
      ? recent.filter((x) => /^(ping|nslookup|tracert|ipconfig \/renew)/i.test(x.line)).length
      : 0
  return {
    CPU: Math.min(100, Math.round(jobs.reduce((a, r) => a + r[2], 0))),
    Memory: Math.min(
      100,
      Math.round(jobs.reduce((a, r) => a + r[3], 0) / ((d.hardware?.ramGB || 8) * 10.24)),
    ),
    Disk: Math.min(100, Math.round(jobs.length / 3) + d.queue * 3 + (d.backup ? 5 : 0)),
    Network: Math.min(100, traffic * 4 + (d.login ? 3 : 0)),
  }
}
export const eventIds = {
  login: [4624, 'Security'],
  lock: [4740, 'Security'],
  resetPassword: [4724, 'Security'],
  user: [4720, 'Security'],
  permissions: [4670, 'Security'],
  quarantine: [1117, 'Security'],
  driver: [20001, 'Setup'],
  role: [7045, 'Setup'],
  roles: [7045, 'Setup'],
  serverInstall: [2, 'Setup'],
  install: [1, 'Setup'],
  service: [7036, 'System'],
  rack: [41, 'System'],
  link: [27, 'System'],
  spool: [7036, 'System'],
  adapter: [27, 'System'],
  network: [4201, 'System'],
  command: [1014, 'System'],
  power: [1074, 'System'],
  ios: [4202, 'System'],
  report: [1116, 'Security'],
  scan: [1001, 'Security'],
  firewallRules: [4947, 'Security'],
  firewall: [2004, 'Security'],
  join: [4097, 'System'],
}
export function logEvent(w, d, type, text, failed = false) {
  const [id, log] = eventIds[type] || [1000, 'Application']
  const row = {
    id: failed && type === 'login' ? 4625 : id,
    log,
    source: type,
    time: Date.now(),
    host: d.host,
    text,
    level: failed
      ? 'Error'
      : type === 'report' || type === 'command' || type === 'lock'
        ? 'Warning'
        : 'Information',
  }
  d.events = [row, ...(d.events || [])].slice(0, 160)
  return row
}
export function administrative(w, d, type, p, fail) {
  const dc = w.nodes.DC01
  if (type === 'file') return fileAction(d, p, fail)
  if (type === 'restoreFile') {
    const files = d.bin[p.i]
    if (d.files.some((f) => key(f) === key(files[0])))
      return fail('A file with this name already exists.')
    if (!d.files.some((f) => key(f) === files[0].parent)) return fail('Restore the parent folder first.')
    d.files.push(...d.bin.splice(p.i, 1)[0])
    return 'Restored ' + files[0].name + '.'
  }
  if (type === 'emptyBin') {
    d.bin = []
    return 'Recycle Bin emptied.'
  }
  if (type === 'pref') {
    d.prefs ??= {}
    d.prefs[p.name] = p.value
    if (p.name === 'wifi' && !p.value) delete d.ssid
    return ''
  }
  if (type === 'running') {
    d.running = p.names
    if (!p.names.includes('PowerShell')) delete d.elevated
    if (p.launched) {
      d.openCounts ??= {}
      d.openCounts[p.launched] = (d.openCounts[p.launched] || 0) + 1
    }
    return ''
  }
  if (type === 'service' && p.role) {
    if (d !== dc || !d.on || !w.roles.includes(p.role))
      return fail('Service unavailable on this computer.')
    w.stopped ??= {}
    if (p.role === 'DHCP') w.evidence.dhcpVerified = false
    const stop = p.role === 'DNS' ? !w.noDns : !w.stopped[p.role]
    if (p.role === 'DNS') w.noDns = stop
    else w.stopped[p.role] = stop
    if (stop && p.role === 'File Services') for (const n of Object.values(w.nodes)) n.opened = ''
    return p.role + (stop ? ' service stopped.' : ' service started.')
  }
  if (type === 'service') {
    if (['spool', 'updater', 'firewall', 'rdp'].includes(p.name)) d[p.name] = !d[p.name]
    return p.label + (d[p.name] ? ' started.' : ' stopped.')
  }
  if (type === 'uninstall') {
    d.apps = d.apps.filter((name) => name !== 'PDF Reader')
    delete d.reader
    return 'PDF Reader uninstalled.'
  }
  if (type === 'deviceDriver') {
    const units = (d.units ??= {})
    const u = (units[p.name] ??= { version: p.network && !d.driver ? 0 : 1, enabled: true })
    if (p.op === 'toggle') u.enabled = !u.enabled
    else if (p.op === 'rollback') {
      if (!u.version) return fail('No previous driver available.')
      u.version--
    } else u.version++
    if (p.network) {
      d.driver = u.version > 0
      d.adapter = u.enabled && d.driver
    }
    return u.enabled && u.version
      ? 'This device is working properly.'
      : u.enabled
        ? 'The drivers for this device are not installed. (Code 28)'
        : 'This device is disabled. (Code 22)'
  }
  if (type === 'mountM2') {
    if (!w.kit.placed.includes(0)) return fail('Install the motherboard first.')
    w.kit.m2 = !w.kit.m2
    return w.kit.m2 ? 'NVMe drive installed.' : 'NVMe drive removed.'
  }
  if (type === 'ticketNote') {
    if (!p.value?.trim()) return fail('Enter a work note.')
    w.support.notes = [w.support.notes, p.value.trim()].filter(Boolean).join('\n')
    return 'Internal work note added.'
  }
  if (!['manageServer', 'roles', 'computer', 'resetPassword', 'disable', 'move', 'gpo'].includes(type))
    return
  if (d !== dc) return fail('The requested operation requires access to DC01.')
  if (type === 'manageServer') {
    dc.managed ??= []
    dc.managed = dc.managed.includes(p.id)
      ? dc.managed.filter((id) => id !== p.id)
      : [...dc.managed, p.id]
    return 'Server pool updated.'
  }
  if (type === 'roles') {
    if (!d.on || !d.os || !Array.isArray(p.roles) || p.roles.some((r) => !availableRoles.includes(r)))
      return fail('Check the destination and select supported server roles.')
    if (!p.roles.includes('DHCP')) {
      w.scope.active = false
      w.evidence.dhcpVerified = false
    }
    for (const name of p.roles) if (!w.roles.includes(name) && w.stopped) delete w.stopped[name]
    w.roles = [...new Set(p.roles)]
    return 'Server roles and features updated.'
  }
  if (type === 'computer') {
    const pc = w.nodes[p.id]
    if (!pc || pc === dc) return fail('Select a computer account.')
    if (p.remove) pc.domain = ''
    else pc.disabled = !pc.disabled
    pc.opened = pc.login = ''
    pc.policy = false
    return (
      pc.host + ' computer account ' + (p.remove ? 'removed.' : pc.disabled ? 'disabled.' : 'enabled.')
    )
  }
  if (['resetPassword', 'disable', 'move'].includes(type)) {
    const u = w.users.find((u) => u.name === p.name)
    if (!u) return fail('This object no longer exists.')
    if (type === 'disable') u.disabled = !u.disabled
    if (type === 'move') u.ou = p.ou
    if (type === 'resetPassword') {
      if (typeof p.code !== 'string' || p.code.length < w.min)
        return fail('The lab password must contain at least ' + w.min + ' characters.')
      u.passcode = p.code
      u.locked = false
      u.attempts = 0
    }
    if (type !== 'move')
      for (const node of Object.values(w.nodes))
        if (node.login === u.name) {
          node.login = ''
          node.opened = ''
        }
    return type === 'move'
      ? 'Account moved to ' + p.ou + '.'
      : type === 'disable'
        ? 'Account ' + (u.disabled ? 'disabled.' : 'enabled.')
        : 'Temporary lab password assigned.'
  }
  if (type === 'gpo') {
    if (!w.roles.includes('Group Policy') || !w.domain)
      return fail('A domain and Group Policy Management are required.')
    w.lockMinutes = p.minutes
    w.policy = p.enabled
    if (!w.policy) for (const node of Object.values(w.nodes)) node.policy = false
    return 'Domain policy saved. Refresh policy on the clients.'
  }
}
