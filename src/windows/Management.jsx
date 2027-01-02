import { usePanel } from './usePanel'
import React, { useEffect, useState } from 'react'
import {
  Server,
  Plus,
  Minus,
  Settings,
  ChevronDown,
  KeyRound,
  Users,
  FolderPlus,
  UserPlus,
  Trash2,
  Info,
  Folder,
  Power,
  Router,
} from 'lucide-react'
import { useLab } from '../ui'
import { Action, Field, Form } from '../Controls'
import { roles } from '../engine/catalog'
import { devices, linked, hasRole, reachable } from '../engine/network'
import { usage } from '../engine/system'
import { records } from '../engine/services'
import { Dialog, Mmc, Grid, Popup, point, Glyph } from './Chrome'
function Wizard({ cancel }) {
  const {
      session: { w },
      dispatch,
    } = useLab(),
    [chosen, pick] = usePanel('wizardSelection', [...w.roles]),
    [step, set] = usePanel('wizardStage', 0),
    [progress, tick] = useState(0)
  const changed = roles.filter((k) => chosen.includes(k) !== w.roles.includes(k))
  useEffect(() => {
    if (step !== 2) return
    if (progress >= 100) {
      if (dispatch('roles', { roles: chosen })) set(3)
      else set(0)
      return
    }
    const timer = setTimeout(() => tick(progress + 10), 100)
    return () => clearTimeout(timer)
  }, [progress, step])
  return (
    <div className="osveil">
      <section className="osdialog wizard" role="dialog" aria-label="Add Roles and Features Wizard">
        <div className="dialogtitle">Add Roles and Features Wizard</div>
        <section>
          <small>DESTINATION SERVER · DC01</small>
          <h2>
            {
              [
                'Select server roles',
                'Confirm installation selections',
                'Installation progress',
                'Results',
              ][step]
            }
          </h2>
          {!step && (
            <>
              <p>Select roles to install. Clear a role to remove it.</p>
              {roles.map((r) => (
                <Field
                  key={r}
                  type="checkbox"
                  label={r}
                  value={chosen.includes(r)}
                  onChange={(v) => pick(v ? [...chosen, r] : chosen.filter((k) => k !== r))}
                />
              ))}
            </>
          )}
          {step === 1 &&
            changed.map((r) => (
              <p key={r}>
                {chosen.includes(r) ? 'Install' : 'Remove'} · {r}
              </p>
            ))}
          {step === 2 && (
            <>
              <progress value={progress} max={100} />
              <p>Configuring selected roles on DC01… {progress}%</p>
            </>
          )}
          {step === 3 && (
            <>
              <strong>Configuration completed on DC01.</strong>
              {chosen.includes('AD DS') && !w.domain && (
                <p>
                  Post-deployment configuration required. Promote this server to a domain controller.
                </p>
              )}
            </>
          )}
        </section>
        <footer>
          {step === 1 && <button onClick={() => set(0)}>Back</button>}
          {step < 2 && (
            <button className="ok" disabled={!changed.length} onClick={() => set(step + 1)}>
              {step ? 'Install' : 'Next'}
            </button>
          )}
          {step !== 2 && (
            <button
              onClick={() => {
                pick(null)
                set(0)
                cancel()
              }}
            >
              {step === 3 ? 'Close' : 'Cancel'}
            </button>
          )}
        </footer>
      </section>
    </div>
  )
}
function Manager({ open }) {
  const {
      session: { w },
      dispatch,
    } = useLab(),
    d = w.nodes[w.device],
    dc = w.nodes.DC01,
    [page, set] = usePanel('Dashboard', 'Dashboard'),
    [dialog, ask] = usePanel('managerDialog', ''),
    [menu, show] = useState(null)
  const local = d === dc,
    servers = devices(w).filter((n) => n.kind === 'Server'),
    pool = servers.filter((n) => n === dc || dc.managed?.includes(n.id))
  const manage = [
    ['Add Roles and Features', () => ask('roles'), Plus],
    ['Remove Roles and Features', () => ask('roles'), Minus],
    ['Add Servers', () => ask('Add Servers'), Server],
  ]
  const tools = [
    'Directory',
    'DNS Manager',
    'DHCP',
    'Group Policy Management',
    'Windows Defender Firewall',
    'Computer Management',
    'Services',
    'Event Viewer',
    'PowerShell',
  ]
  const links = {
    DNS: 'DNS Manager',
    DHCP: 'DHCP',
    'AD DS': 'Directory',
    'Group Policy': 'Group Policy Management',
    'Remote Desktop': 'Settings',
    Backup: 'System Restore',
  }
  const jump = (n) => {
    if (links[n]) open(links[n])
    else set(n)
  }
  const pages = [
    'Dashboard',
    'Local Server',
    'All Servers',
    'File Services',
    ...w.roles.filter((k) => k !== 'File Services'),
  ]
  return (
    <div className="manager">
      <div className="managerbar">
        <Server size={19} />
        <b>Server Manager　›　{page}</b>
        <button onClick={(e) => show({ at: point(e), items: manage })}>
          Manage <ChevronDown size={13} />
        </button>
        <button onClick={(e) => show({ at: point(e), items: tools.map((k) => [k, () => open(k)]) })}>
          Tools <ChevronDown size={13} />
        </button>
      </div>
      <div className="split">
        <aside>
          {pages.map((n) => (
            <button className={page === n ? 'sel' : ''} key={n} onClick={() => jump(n)}>
              <Server size={15} />
              {n === 'File Services' ? 'File and Storage Services' : n}
            </button>
          ))}
        </aside>
        <section className="serverpage">
          {!local ? (
            <p>Manage the server pool from DC01. This is the local console for {d.host}.</p>
          ) : page === 'Dashboard' ? (
            <>
              <h3>Welcome to Server Manager</h3>
              <div className="quickstart">
                <b>QUICK START</b>
                <div>
                  {[
                    ['Configure this local server', () => set('Local Server')],
                    ...manage.filter((_, i) => i !== 1),
                  ].map(([name, fn], i) => (
                    <button key={name} onClick={fn}>
                      <span aria-hidden="true">{i + 1}</span>
                      {name}
                    </button>
                  ))}
                </div>
              </div>
              {hasRole(w, 'AD DS') && !w.domain && (
                <div className="warnline">
                  <b>Post-deployment configuration required</b>
                  <Form
                    type="promote"
                    fields={[['domain', 'Forest root domain', 'training.local']]}
                    submit="Promote DC01"
                  />
                </div>
              )}
              {hasRole(w, 'DHCP') && !w.scope.active && (
                <button className="warnline" onClick={() => open('DHCP')}>
                  DHCP requires an active address scope. Open DHCP Manager
                </button>
              )}
              <h3>Roles and server groups</h3>
              <div className="rolegrid">
                {['Local Server', 'All Servers', ...w.roles].map((n) => (
                  <button key={n} onClick={() => jump(n)}>
                    <span>
                      <Server size={18} />
                      {n}
                    </span>
                    <small>
                      {(n === 'DHCP' && !w.scope.active) ||
                      (n === 'AD DS' && !w.domain) ||
                      (n === 'DNS' && (d.dns !== d.ip || w.noDns))
                        ? '⚠ Configuration required'
                        : linked(w, d)
                          ? '✓ Manageable'
                          : 'Offline'}
                    </small>
                  </button>
                ))}
              </div>
            </>
          ) : page === 'File Services' ? (
            <>
              <h3>Shares</h3>
              {hasRole(w, 'File Services') ? (
                <Shares />
              ) : (
                <button onClick={() => ask('roles')}>Open Add Roles and Features</button>
              )}
            </>
          ) : (
            <>
              <h3>{page} · Properties</h3>
              <Grid
                head={['Server name', 'IPv4', 'Manageability', 'OS']}
                rows={(page === 'Local Server' ? [d] : pool).map((n) => [
                  n.host,
                  n.ip,
                  reachable(w, d, n) ? 'Online' : 'Offline',
                  n.os,
                ])}
              />
              <div className="serverlinks">
                <button onClick={() => open('Network Settings')}>Ethernet · {d.ip}</button>
                <button onClick={() => open('Settings')}>
                  Remote Desktop · {d.rdp ? 'Enabled' : 'Disabled'}
                </button>
                <button onClick={() => open('Windows Defender Firewall')}>
                  Defender Firewall · {d.firewall ? 'On' : 'Off'}
                </button>
                <button onClick={() => ask('Add Servers')}>Add Servers</button>
              </div>
              <h3>Performance</h3>
              <Grid
                head={['Server', 'CPU', 'Memory', 'Disk', 'Network']}
                rows={pool.map((n) => [n.host, ...Object.values(usage(w, n)).map((v) => v + '%')])}
              />
              <h3>Events</h3>
              <Grid
                head={['ID', 'Source', 'Level', 'Description']}
                rows={(d.events || []).map((e) => [e.id, e.source, e.level, e.text])}
              />
            </>
          )}
        </section>
      </div>
      {menu && <Popup {...menu} onClose={() => show(null)} />}
      {dialog === 'roles' && <Wizard cancel={() => ask('')} />}
      {dialog === 'Add Servers' && (
        <Dialog title={dialog} cancel={() => ask('')}>
          <p>Discover servers connected to this LAN. Add another server from Topology.</p>
          {servers
            .filter((n) => n !== dc)
            .map((n) => (
              <Action key={n.id} type="manageServer" disabled={!reachable(w, dc, n)} p={{ id: n.id }}>
                {pool.includes(n) ? 'Remove' : 'Add'} {n.host} · {n.ip}
              </Action>
            ))}
        </Dialog>
      )}
    </div>
  )
}
function Shares() {
  const {
    session: { w },
  } = useLab()
  return (
    <>
      <Grid
        head={['Share', 'Path', 'Access group']}
        rows={w.share.name ? [[w.share.name, 'D:/' + w.share.name, w.share.group]] : []}
      />
      <Form
        key={w.groups.join()}
        type="share"
        fields={[
          ['name', 'Folder', w.share.name],
          ['group', 'Read access', w.share.group || w.groups[0] || '', w.groups],
          ['modify', 'Allow group to modify shared files', !!w.share.modify],
        ]}
        submit="Share folder"
      />
    </>
  )
}
function Directory() {
  const {
      session: { w },
      dispatch,
    } = useLab(),
    [page, set] = usePanel('Domain Users', 'Domain Users'),
    [i, select] = useState(0),
    [dialog, ask] = useState(''),
    [menu, show] = useState(null)
  const tree = ['Builtin', 'Domain Users', 'Computers', 'Domain Controllers', 'Groups', ...w.ous]
  const clients = devices(w).filter((n) => n.domain === w.domain && n.kind !== 'Server')
  const groups = page === 'Groups' || page === 'Builtin',
    computers = page === 'Computers' || page === 'Domain Controllers'
  const objects = computers
    ? page === 'Computers'
      ? clients
      : [w.nodes.DC01]
    : groups
      ? (page === 'Groups' ? w.groups : ['Administrators', 'Users', 'Remote Desktop Users']).map(
          (name) => ({ name }),
        )
      : w.users.filter((u) => page === 'Domain Users' || u.ou === page)
  const obj = objects[i],
    user = !groups && !computers && obj
  const inspectUser = (index) => {
    if (!groups && !computers && objects[index])
      dispatch('review', { page: 'Directory', user: objects[index].name })
  }
  const create = [
    ['New user', () => ask('New user'), UserPlus],
    ['New group', () => ask('New group'), Users],
    ['New OU', () => ask('New OU'), FolderPlus],
  ]
  const controls = (n) => {
    const item = objects[n]
    return item
      ? [
          [
            'Properties',
            () => {
              inspectUser(n)
              ask('Properties')
            },
            Info,
          ],
          ...(!groups && !computers
            ? [
                ['Move', () => ask('Move')],
                ['Reset password', () => ask('Reset password'), KeyRound],
                [item.disabled ? 'Enable account' : 'Disable account', () => ask('Change status')],
                ...(item.locked
                  ? [['Unlock account', () => dispatch('lock', { name: item.name })]]
                  : []),
              ]
            : page === 'Computers'
              ? [
                  [item.disabled ? 'Enable' : 'Disable', () => ask('Change status')],
                  ['Remove computer', () => ask('Remove computer')],
                ]
              : []),
        ]
      : []
  }
  const forms = {
    'New OU': ['ou', [['name', 'Organizational unit', '']]],
    'New group': ['group', [['name', 'Security group', '']]],
    'New user': [
      'user',
      [
        ['name', 'Username', ''],
        ['ou', 'OU', w.ous.includes(page) ? page : w.ous[0] || '', w.ous],
      ],
    ],
    Move: ['move', [['ou', 'Destination OU', obj?.ou, w.ous]]],
    Properties: ['membership', user ? [['group', 'Security group', obj.group, ['', ...w.groups]]] : []],
  }
  const [code, generate] = useState('')
  function save(v) {
    if (dialog === 'Properties' && !user) return
    if (dialog === 'Reset password') return dispatch('resetPassword', { name: obj.name, code })
    if (['Change status', 'Remove computer'].includes(dialog))
      return computers
        ? dispatch('computer', { id: obj.id, remove: dialog === 'Remove computer' })
        : dispatch('disable', { name: obj.name })
    const ok = dispatch(forms[dialog][0], { name: obj?.name, ...v })
    if (ok && dialog.startsWith('New')) {
      set(dialog === 'New group' ? 'Groups' : dialog === 'New OU' ? v.name : 'Domain Users')
      select(0)
    }
    return ok
  }
  useEffect(() => {
    if (dialog === 'Reset password')
      generate(('Lab-' + crypto.randomUUID() + crypto.randomUUID()).slice(0, Math.max(12, w.min)))
  }, [dialog])
  return (
    <Mmc
      title="Directory"
      root={w.domain}
      page={page}
      set={(n) => {
        set(n)
        select(0)
      }}
      tree={tree}
      tools={[...create, ...controls(i)]}
      context={() => create}
    >
      <div
        onContextMenu={(e) => {
          if (!e.target.closest('tr')) show({ at: point(e), items: create })
        }}
      >
        <Grid
          head={['Name', 'Type', 'Location', 'Status']}
          rows={objects.map((o) => [
            <span className="inline-flex gap-1">
              <Glyph name={computers ? 'This PC' : 'Directory'} size={17} />
              {o.host || o.name}
            </span>,
            computers ? 'Computer' : groups ? 'Security group' : 'User',
            o.ou || page,
            o.locked ? 'Locked' : o.disabled ? 'Disabled' : 'Enabled',
          ])}
          selected={i}
          select={(index) => {
            select(index)
            inspectUser(index)
          }}
          activate={() => ask('Properties')}
          context={(at, n) => show({ at, items: controls(n) })}
        />
      </div>
      {obj && (
        <div className="details">
          <b>{obj.host || obj.name}</b>
          <p>
            {groups
              ? 'Members · ' +
                (w.users
                  .filter((u) => u.group === obj.name)
                  .map((u) => u.name)
                  .join(', ') || 'None')
              : computers
                ? obj.os + ' · ' + obj.ip
                : 'Member of · ' + (obj.group || 'Domain Users') + '　|　OU · ' + obj.ou}
          </p>
          {user && obj.passcode && <small>Temporary lab password set for this session</small>}
        </div>
      )}
      {menu && <Popup {...menu} onClose={() => show(null)} />}
      {dialog && (
        <Dialog
          title={dialog}
          fields={forms[dialog]?.[1]}
          label={dialog.startsWith('New') ? 'Create ' + dialog.slice(4) : 'OK'}
          cancel={() => ask('')}
          save={save}
        >
          {dialog === 'New user' && !w.ous.length && <p>Create an organizational unit first.</p>}
          {dialog === 'Reset password' && (
            <>
              <p>Assign this simulation-only password to {obj.name} and unlock the account?</p>
              <b>{code}</b>
            </>
          )}
          {dialog === 'Properties' && (
            <p>
              {obj.host || obj.name} · {page} · {w.domain}
            </p>
          )}
          {dialog === 'Change status' && (
            <p>
              {obj.disabled ? 'Enable' : 'Disable'} {obj.host || obj.name}?
            </p>
          )}
          {dialog === 'Remove computer' && (
            <p>
              Remove {obj.host} from {w.domain}?
            </p>
          )}
        </Dialog>
      )}
    </Mmc>
  )
}
function DNS() {
  const {
      session: { w },
      dispatch,
    } = useLab(),
    [page, set] = usePanel('Forward Lookup Zones', 'Forward Lookup Zones'),
    [i, select] = useState(0),
    [dialog, ask] = useState(''),
    [menu, show] = useState(null)
  const reverse = page === 'Reverse Lookup Zones',
    zone = w.zone || w.domain || 'training.local'
  const rows = records(w).filter((r) => (reverse ? r.kind === 'PTR' : r.kind !== 'PTR'))
  const auto = devices(w)
    .filter((n) => n.domain === w.domain && w.domain)
    .map((n) => ({
      name: reverse ? n.ip : n.host,
      kind: reverse ? 'PTR' : 'A',
      value: reverse ? n.host + '.' + zone : n.ip,
      auto: true,
    }))
  const items = [...rows, ...auto]
  const tools = [
    ['New record', () => ask('New resource record'), Plus],
    ['Properties', () => ask(page + ' properties'), Settings],
    ['Delete', rows[i] && (() => ask('Delete')), Trash2],
  ]
  return (
    <Mmc
      title="DNS Manager"
      page={page}
      set={(n) => {
        set(n)
        select(0)
      }}
      tree={['Forward Lookup Zones', 'Reverse Lookup Zones', 'Server properties', 'Zone properties']}
      tools={tools}
      context={() => tools}
    >
      <div className="details">
        <b>{zone}</b>
        <p>
          DNS Server · {w.nodes.DC01.ip}　{w.noDns ? 'Stopped' : 'Running'}　
          {w.noZone ? 'Zone paused' : 'Zone active'}
        </p>
      </div>
      <Grid
        head={['Name', 'Type', 'Data', 'Source']}
        rows={items.map((r) => [
          r.name,
          r.kind,
          (r.kind === 'MX' ? r.priority + ' ' : '') + r.value,
          r.auto ? 'Dynamic' : 'Static',
        ])}
        select={select}
        selected={i}
        context={(at, n) => show({ at, n })}
      />
      {page.includes('properties') && (
        <button className="openitem" onClick={() => ask(page)}>
          Edit properties
        </button>
      )}
      {menu && <Popup at={menu.at} items={tools} onClose={() => show(null)} />}
      {dialog && (
        <Dialog
          title={dialog}
          cancel={() => ask('')}
          fields={
            dialog === 'Delete'
              ? []
              : dialog.startsWith('New')
                ? [
                    ['kind', 'Record type', reverse ? 'PTR' : 'A', ['A', 'PTR', 'CNAME', 'MX']],
                    ['name', 'Host name or IPv4 for PTR', ''],
                    ['target', 'Record data', ''],
                    ['priority', 'MX preference', 10],
                  ]
                : [
                    ['zone', 'Zone name', zone],
                    ['active', 'Enable zone', !w.noZone],
                    ['online', 'Run DNS server', !w.noDns],
                    ['forward', 'Allow external resolution', !w.noForward],
                  ]
          }
          save={(v) =>
            dispatch(
              dialog === 'Delete' ? 'dnsDelete' : dialog.startsWith('New') ? 'dnsAdd' : 'dnsConfig',
              { ...v, i: records(w).indexOf(rows[i]) },
            )
          }
        >
          {dialog === 'Delete' && 'Delete this DNS record?'}
        </Dialog>
      )}
    </Mmc>
  )
}
function DHCP() {
  const {
      session: { w },
      dispatch,
    } = useLab(),
    [page, set] = usePanel('IPv4', 'IPv4'),
    [dialog, ask] = useState('')
  const opts = w.dhcp || {},
    pool = w.scope,
    level = page === 'Scope Options' ? 'scope' : 'server',
    clients = devices(w).filter((n) => ['PC', 'Laptop'].includes(n.kind)),
    macs = clients.map((n) => n.mac)
  const network = w.nodes.DC01.ip.split('.').slice(0, 3).join('.') + '.'
  return (
    <Mmc
      title="DHCP"
      page={page}
      set={set}
      tree={[
        'IPv4',
        'Address Pool',
        'Address Leases',
        'Reservations',
        'Exclusions',
        'Scope Options',
        'Server Options',
        'IPv6',
      ]}
      tools={[
        [
          pool.active ? 'Deactivate' : 'Activate',
          () => dispatch('scope', { ...pool, active: !pool.active }),
          Power,
        ],
        ['Properties', () => set('IPv4'), Settings],
      ]}
    >
      <div className="details">
        <b>
          {network}0 · {pool.active ? 'Active' : 'Inactive'} · DHCP service{' '}
          {w.stopped?.DHCP ? 'stopped' : 'running'}
        </b>
        <p>
          Address pool · {network + pool.start} – {network + pool.end}
        </p>
      </div>
      <div className="appsheet" key={page}>
        {['IPv4', 'Address Pool'].includes(page) && (
          <Form
            key={JSON.stringify(pool)}
            type="scope"
            fields={[
              ['start', 'First host', pool.start],
              ['end', 'Last host', pool.end],
              ['active', 'Activate scope', pool.active],
            ]}
            submit="Save scope"
          />
        )}
        {page === 'IPv6' && (
          <Form
            type="dhcpV6"
            fields={[
              ['prefix', 'IPv6 prefix', opts.v6 || 'fd50::'],
              ['active', 'Activate IPv6 scope', !!opts.v6],
            ]}
            submit="Apply IPv6 scope"
          />
        )}
        {page === 'Address Leases' && (
          <Grid
            head={['Address', 'Name', 'MAC', 'Action']}
            rows={clients
              .filter((n) => n.auto && n.ip.startsWith(network))
              .map((n) => [
                n.ip,
                n.host,
                n.mac,
                <Action type="leaseDelete" p={{ id: n.id }}>
                  Release
                </Action>,
              ])}
          />
        )}
        {page === 'Reservations' && (
          <>
            <Grid
              head={['Client MAC', 'Address', 'Action']}
              rows={Object.entries(opts.reserved || {}).map(([mac, n]) => [
                mac,
                network + n,
                <Action type="dhcpRemove" p={{ mac }}>
                  Remove
                </Action>,
              ])}
            />
            <p>{clients.map((n) => n.host + ' · ' + n.mac).join(' / ')}</p>
            <Form
              type="reserve"
              fields={[
                ['mac', 'Client MAC', macs[0], macs],
                ['num', 'Host number', pool.start],
              ]}
              submit="Reserve address"
            />
          </>
        )}
        {page === 'Exclusions' && (
          <>
            <Grid
              head={['Excluded IP', 'Action']}
              rows={(opts.excluded || []).map((num) => [
                network + num,
                <Action type="dhcpRemove" p={{ num }}>
                  Remove
                </Action>,
              ])}
            />
            <Form
              type="exclude"
              fields={[['num', 'Host number', pool.start]]}
              submit="Exclude address"
            />
          </>
        )}
        {page.endsWith('Options') && (
          <>
            <Form
              type="dhcpOptions"
              extra={{ level }}
              fields={[
                ['gateway', '003 Router', opts[level]?.gateway || ''],
                ['dns', '006 DNS Servers', opts[level]?.dns || ''],
              ]}
              submit="Apply options"
            />
            <p>Blank values inherit server defaults. Renew the client lease to apply changes.</p>
          </>
        )}
      </div>
    </Mmc>
  )
}
export function Management({ name, open }) {
  const {
      session: { w },
    } = useLab(),
    d = w.nodes[w.device]
  const need = {
    Directory: 'AD DS',
    'DNS Manager': 'DNS',
    DHCP: 'DHCP',
    'Group Policy Management': 'Group Policy',
  }[name]
  if (name === 'Server Manager') return <Manager open={open} />
  if (
    d.id !== 'DC01' ||
    !hasRole(w, need) ||
    (!w.domain && ['Directory', 'Group Policy Management'].includes(name))
  )
    return (
      <div className="appsheet">
        <h2>{name}</h2>
        <p>
          {d.id !== 'DC01'
            ? 'Connect to DC01 for domain administration.'
            : !hasRole(w, need)
              ? 'The ' + need + ' role is not installed.'
              : 'Promote this server to a domain controller first.'}
        </p>
        <button onClick={() => open('Server Manager')}>Open Server Manager</button>
      </div>
    )
  if (name === 'Directory') return <Directory />
  if (name === 'DNS Manager') return <DNS />
  if (name === 'DHCP') return <DHCP />
  return (
    <Mmc
      title={name}
      root={w.domain}
      page="Default Domain Policy"
      set={() => {}}
      tree={['Default Domain Policy']}
    >
      <div className="appsheet">
        <h3>Security settings · Screen lock</h3>
        <Form
          type="gpo"
          fields={[
            ['minutes', 'Inactivity timeout (minutes)', w.lockMinutes || 15],
            ['enabled', 'Enable screen lock policy', w.policy],
          ]}
          submit="Apply policy"
        />
        <Grid
          head={['Computer', 'Domain', 'Policy applied']}
          rows={devices(w)
            .filter((n) => n.kind === 'PC')
            .map((n) => [n.host, n.domain, n.policy ? 'Yes' : 'No'])}
        />
      </div>
    </Mmc>
  )
}
