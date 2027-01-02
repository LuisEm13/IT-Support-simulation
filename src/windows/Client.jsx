import { Reader } from './Reader'
import { printerStatus } from '../engine/peripherals'
import { Browser, ManagementTerminal } from './Browser'
import { usePanel } from './usePanel'
import { volumes } from '../engine/setup'
import React, { useState } from 'react'
import {
  Activity,
  Bluetooth,
  Globe,
  Monitor,
  Settings,
  UserRound,
  ShieldCheck,
  LayoutGrid,
  Palette,
  Clock,
  RefreshCw,
  ChevronRight,
  Info,
  Printer,
  Server,
  HardDrive,
  Network,
  Users,
  LockKeyhole,
} from 'lucide-react'
import { Action, Field, Form, NetworkSettings, Security } from '../Controls'
import { useLab } from '../ui'
import { Mmc, Dialog, Grid, Glyph } from './Chrome'
import { processes, services, usage } from '../engine/system'
import { ethernet, linked, reachable, wireless } from '../engine/network'
import { Packet } from '../Packet'
const sections = {
  System: Monitor,
  'Bluetooth & devices': Bluetooth,
  'Network & Internet': Globe,
  Personalization: Palette,
  Apps: LayoutGrid,
  Accounts: UserRound,
  'Time & language': Clock,
  'Privacy & security': ShieldCheck,
  'Windows Update': RefreshCw,
}
function SettingsApp({ open, initial }) {
  const {
      session: { w },
      dispatch,
    } = useLab(),
    d = w.nodes[w.device],
    prefs = d.prefs || {},
    [page, set] = usePanel('settings', initial || 'System'),
    [q, filter] = useState('')
  const pref = (name, value) => dispatch('pref', { name, value })
  const link = (title, fn, I = ChevronRight) => (
    <button className="settingrow" key={title} onClick={fn}>
      <I size={18} />
      {title}
      <ChevronRight size={15} />
    </button>
  )
  const check = (label, k) => (
    <Field type="checkbox" label={label} value={!!prefs[k]} onChange={(v) => pref(k, v)} />
  )
  return (
    <div className="settingsapp split">
      <aside>
        <div className="identity">
          <UserRound size={29} />
          <span>
            <b>{d.login || d.account}</b>
            <small>{d.login ? d.domain : 'Local account'}</small>
          </span>
        </div>
        <input placeholder="Find a setting" value={q} onChange={(e) => filter(e.target.value)} />
        {Object.entries(sections)
          .filter(([k]) => k.toLowerCase().includes(q.toLowerCase()))
          .map(([k, I]) => (
            <button
              key={k}
              className={page === k ? 'sel' : ''}
              onClick={() => {
                set(k)
                dispatch('review', { page: k })
              }}
            >
              <I size={16} />
              {k}
            </button>
          ))}
      </aside>
      <section className="appsheet">
        <h2>{page}</h2>
        {page === 'System' && (
          <>
            <div className="identity">
              <Glyph name="This PC" size={46} />
              <span>
                <b>{d.host}</b>
                <small>
                  {d.os} · x64 · {d.hardware?.ramGB ?? 8} GB RAM
                </small>
              </span>
            </div>
            <label>
              Display brightness
              <input
                type="range"
                min={25}
                value={prefs.light ?? 100}
                onChange={(e) => pref('light', +e.target.value)}
              />
            </label>
            <label>
              Sound volume{' '}
              <input
                type="range"
                value={prefs.sound ?? 60}
                onChange={(e) => pref('sound', +e.target.value)}
              />
            </label>
            {d.kind === 'Laptop' && (
              <>
                <div>
                  Power & battery · {d.powerState?.battery ?? 86}%{' '}
                  {d.powerState?.ac ? 'Charging' : 'Battery'}
                </div>
                {check('Battery saver', 'saver')}
              </>
            )}
            {!w.rig && (
              <button onClick={() => dispatch('device', { id: d.id, op: 'sleep' })}>Sleep</button>
            )}
            <Action type="rdp">{d.rdp ? 'Disable' : 'Enable'} Remote Desktop</Action>
            {!w.room && !w.rig && d.id !== 'DC01' && <Action type="connect">Connect to DC01</Action>}
            {link('Storage', () => open('Disk Management'), HardDrive)}
            {link('Recovery', () => open('System Restore'), RefreshCw)}
            {link('Network adapter', () => open('Network Settings'), Network)}
            {link('Control Panel', () => open('Control Panel'), Settings)}
          </>
        )}
        {page === 'Bluetooth & devices' && (
          <>
            {check('Bluetooth', 'bluetooth')}
            {link('Printers & scanners', () => open('Printers'), Printer)}
            {link('Device Manager', () => open('Device Manager'), Monitor)}
          </>
        )}
        {page === 'Network & Internet' && (
          <>
            <p>{ethernet(w, d) ? 'Connected' : 'Disconnected'} · Ethernet</p>
            {d.kind === 'Laptop' ? (
              <>
                {check('Wi-Fi', 'wifi')}
                <p>Wi-Fi · {wireless(w, d) ? d.ssid : prefs.wifi ? 'Not connected' : 'Off'}</p>
                {prefs.wifi && w.nodes.R01.on && w.nodes.R01.lan?.wireless && (
                  <Action type="wifi">
                    {wireless(w, d) ? 'Disconnect' : 'Connect to'} {w.nodes.R01.lan.ssid}
                  </Action>
                )}
              </>
            ) : (
              <p>Wi-Fi adapter not installed</p>
            )}
            <p>VPN · No VPN service in this scenario</p>
            {link(
              'Ethernet',
              () => {
                set('Ethernet')
                dispatch('review', { page: 'Ethernet' })
              },
              Network,
            )}
            {link('Advanced network settings', () => open('Network Settings', 'connections'), Network)}
            {link('Packet Monitor', () => open('Packet Monitor'), Activity)}
          </>
        )}
        {page === 'Ethernet' && (
          <NetworkSettings key={[d.ip, d.prefix, d.dns, d.altDns, d.auto, d.gateway].join('-')} />
        )}
        {page === 'Personalization' && (
          <>
            <div className={'wallpreview ' + (prefs.wallpaper || '')} />
            <Field
              label="Background"
              choices={['Glacier', 'Midnight', 'Slate']}
              value={prefs.wallpaper || 'Glacier'}
              onChange={(v) => pref('wallpaper', v)}
            />
            {check('Night light', 'warm')}
          </>
        )}
        {page === 'Apps' && (
          <>
            <b>Installed apps</b>
            <p>Windows system applications</p>
            <Reader />
            {link('Startup', () => open('Task Manager', 'Startup apps'), Activity)}
          </>
        )}
        {page === 'Accounts' && (
          <>
            <b>{d.login || d.account}</b>
            <p>
              {d.domain || 'WORKGROUP'} · {w.least ? 'Standard user' : 'Administrator'}
            </p>
            {link(
              d.kind === 'Server' ? 'Active Directory Users and Computers' : 'Domain settings',
              () => open('Directory'),
              Users,
            )}
          </>
        )}
        {page === 'Time & language' && (
          <>
            <h3>{new Date().toLocaleTimeString('en-US', { hour12: !prefs.h24 })}</h3>
            {check('Use 24-hour clock', 'h24')}
            <Field
              label="Regional format"
              value={prefs.locale || 'en-US'}
              choices={['en-US', 'en-GB', 'en-PH']}
              onChange={(v) => pref('locale', v)}
            />
          </>
        )}
        {page === 'Privacy & security' && (
          <>
            {check('Do not disturb', 'quiet')}
            {link('Windows Security', () => open('Security'), ShieldCheck)}
            {link('Firewall & network protection', () => open('Windows Defender Firewall'), LockKeyhole)}
          </>
        )}
        {page === 'Windows Update' && (
          <>
            <RefreshCw size={34} color="#1977c1" />
            <p>
              {d.updates
                ? 'You’re up to date'
                : d.updater
                  ? 'Updates available'
                  : 'The update service is disabled.'}
            </p>
            <Action type="update" disabled={d.updates}>
              {d.updates
                ? 'Up to date'
                : d.os === 'Ubuntu'
                  ? 'Update packages'
                  : 'Install Windows updates'}
            </Action>
            {link('Update service', () => open('Services'), Settings)}
          </>
        )}
      </section>
    </div>
  )
}
function Control({ open }) {
  const [step, go] = useState(0)
  if (step)
    return (
      <div className="appsheet stack">
        <button onClick={() => go(0)}>Control Panel › Network and Internet</button>
        {step === 1 ? (
          <button onClick={() => go(2)}>Network and Sharing Center</button>
        ) : (
          <>
            <h2>Network and Sharing Center</h2>
            <button onClick={() => open('Network Settings', 'connections')}>
              Change adapter settings
            </button>
          </>
        )}
      </div>
    )
  const items = [
    ['Power Options', 'Settings', ['Settings']],
    ['System Properties', 'Directory', ['Device Manager']],
    ['System and Security', 'Security', ['Windows Defender Firewall', 'System Restore', 'Event Viewer']],
    ['Network and Internet', 'Network Settings', ['Network Settings', 'Packet Monitor']],
    ['Programs and Features', 'Settings', ['Settings']],
    ['Devices and Printers', 'Printers', ['Printers', 'Device Manager']],
    ['User Accounts', 'Directory', ['Directory']],
    [
      'Administrative Tools',
      'Computer Management',
      ['Computer Management', 'Services', 'Disk Management', 'Task Manager', 'PowerShell'],
    ],
  ]
  return (
    <div className="appsheet panelapp">
      <div>Control Panel　›　All Control Panel Items</div>
      <h2>Adjust your computer’s settings</h2>
      <div className="cpitems">
        {items.map(([name, app, links]) => (
          <section key={name}>
            <Glyph name={app} size={38} />
            <div>
              <button
                onClick={() =>
                  app === 'Network Settings'
                    ? go(1)
                    : open(
                        app,
                        name === 'Power Options' ? 'System' : app === 'Settings' ? 'Apps' : undefined,
                      )
                }
              >
                {name}
              </button>
              {links.map((k) => (
                <button key={k} onClick={() => open(k, k === 'Settings' ? 'Apps' : undefined)}>
                  {k === 'Settings' ? 'Install or remove a program' : k}
                </button>
              ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  )
}
function TaskManager({ initial, end, open }) {
  const {
      session: { w },
      dispatch,
    } = useLab(),
    d = w.nodes[w.device],
    [page, set] = useState(initial || 'Processes'),
    jobs = processes(w, d),
    metrics = usage(w, d)
  const [i, select] = useState(0),
    [run, ask] = useState(false),
    tabs = ['Processes', 'Performance', 'App history', 'Startup apps', 'Users', 'Details', 'Services'],
    service = page === 'Services'
  const selected = jobs[i],
    closable = selected && d.running?.[selected[1] - 4000]
  return (
    <div className="split tasks">
      <aside>
        {tabs.map((k) => (
          <button
            key={k}
            className={page === k ? 'sel' : ''}
            onClick={() => {
              set(k)
              select(0)
            }}
          >
            <Activity size={15} />
            {k}
          </button>
        ))}
      </aside>
      <section>
        <div className="tmheading">
          <b>{page}</b>
          <button onClick={() => ask(true)}>Run new task</button>
        </div>
        {['Processes', 'Details'].includes(page) && (
          <>
            <Grid
              head={['Name', 'PID', 'CPU', 'Memory']}
              rows={jobs.map(([n, id, c, m]) => [n, id, c.toFixed(1) + '%', m + ' MB'])}
              selected={i}
              select={select}
            />
            <div className="mmctools">
              <button
                disabled={!closable && selected?.[0] !== 'explorer.exe'}
                onClick={() => (closable ? end(closable) : dispatch('kill'))}
              >
                End task
              </button>
              <button onClick={() => dispatch('kill')}>{d.shutdown ? 'Restart' : 'End'} Explorer</button>
            </div>
          </>
        )}
        {page === 'Performance' && (
          <div className="appsheet">
            {Object.entries(metrics).map(([k, v]) => (
              <section key={k}>
                <div className="line">
                  <b>{k}</b>
                  <span>{v}%</span>
                </div>
                <div className="meter">
                  <div style={{ width: v + '%' }} />
                </div>
              </section>
            ))}
            <small>
              {jobs.length} processes · {d.hardware?.ramGB ?? 8} GB RAM · {d.volume} GB volume ·{' '}
              {linked(w, d) ? 'Link up' : 'Link down'}
            </small>
          </div>
        )}
        {page === 'App history' && (
          <Grid head={['Application', 'Launches']} rows={Object.entries(d.openCounts || {})} />
        )}
        {page === 'Startup apps' && (
          <Grid
            head={['Application', 'Status', 'Action']}
            rows={['File Explorer', 'Security'].map((n) => [
              n,
              d.prefs?.['skip' + n] ? 'Disabled' : 'Enabled',
              <Action type="pref" p={{ name: 'skip' + n, value: !d.prefs?.['skip' + n] }}>
                {d.prefs?.['skip' + n] ? 'Enable' : 'Disable'}
              </Action>,
            ])}
          />
        )}
        {page === 'Users' && (
          <Grid
            head={['User', 'Status', 'Domain']}
            rows={[[d.login || d.account, 'Active', d.login ? d.domain : d.host]]}
          />
        )}
        {service && <Services />}
      </section>
      {run && (
        <Dialog
          title="Run new task"
          cancel={() => ask(false)}
          fields={[
            [
              'name',
              'Open',
              'Command Prompt',
              ['Command Prompt', 'PowerShell', 'Services', 'File Explorer', 'Control Panel'],
            ],
          ]}
          save={({ name }) => open(name)}
        />
      )}
    </div>
  )
}
function Services() {
  const {
      session: { w },
      dispatch,
    } = useLab(),
    d = w.nodes[w.device]
  return (
    <>
      {d.id === 'PC01' && (
        <button onClick={() => dispatch('review', { page: 'Services' })}>Refresh services</button>
      )}
      {d.id === 'DC01' && w.roles.includes('DHCP') && (
        <button onClick={() => dispatch('review', { page: 'DHCPServer' })}>Refresh DHCP status</button>
      )}
      <Grid
        head={['Name', 'Status', 'Control']}
        rows={services(w, d).map(([key, label, on]) => {
          const name = { Spooler: 'spool', wuauserv: 'updater', MpsSvc: 'firewall', TermService: 'rdp' }[
            key
          ]
          return [
            label,
            on ? 'Running' : 'Stopped',
            d.id === 'DC01' && w.roles.includes(label) ? (
              <button
                aria-label={(on ? 'Stop ' : 'Start ') + label}
                onClick={() => dispatch('service', { role: label })}
              >
                {on ? 'Stop' : 'Start'}
              </button>
            ) : name ? (
              <button onClick={() => dispatch('service', { name, label })}>
                {on ? 'Stop' : 'Start'}
              </button>
            ) : (
              'Automatic'
            ),
          ]
        })}
      />
      <div className="mmctools">
        <button onClick={() => dispatch('spool')}>Restart Print Spooler</button>
        <button onClick={() => dispatch('updater')}>
          {d.updater ? 'Disable' : 'Enable'} Windows Update
        </button>
      </div>
    </>
  )
}
function Device() {
  const {
      session: { w },
      dispatch,
    } = useLab(),
    d = w.nodes[w.device],
    cats = {
      'Network adapters': 'Ethernet Controller',
      'Display adapters': d.hardware?.gpu || 'Basic Display Adapter',
      'Disk drives': d.hardware?.storageGB
        ? 'NVMe + SATA · ' + d.hardware.storageGB + ' GB'
        : 'SATA SSD',
      Keyboards: 'HID Keyboard Device',
      'Mice and other pointing devices': 'HID-compliant mouse',
      'Sound, video and game controllers': 'High Definition Audio Device',
    }
  const [page, set] = useState('Network adapters'),
    [dialog, ask] = useState(false),
    name = cats[page],
    network = page === 'Network adapters',
    unit = d.units?.[name] || { enabled: true, version: network && !d.driver ? 0 : 1 }
  const status = !unit.version
    ? 'The drivers for this device are not installed. (Code 28)'
    : !unit.enabled
      ? 'This device is disabled. (Code 22)'
      : 'This device is working properly.'
  const run = (op) => dispatch('deviceDriver', { op, name, network })
  return (
    <Mmc
      title="Device Manager"
      page={page}
      set={set}
      tree={Object.keys(cats)}
      tools={[['Properties', () => ask(true), Info]]}
    >
      <div className="appsheet">
        <b>{name}</b>
        <p>{status}</p>
        <small>
          Driver version {unit.version}.0 · {d.host}
        </small>
        <button onClick={() => run('update')}>
          {!unit.version && network ? 'Install Ethernet driver' : 'Update driver'}
        </button>
        <button disabled={!unit.version} onClick={() => run('rollback')}>
          Roll back driver
        </button>
        <button onClick={() => run('toggle')}>{unit.enabled ? 'Disable' : 'Enable'} device</button>
      </div>
      {dialog && (
        <Dialog title={name + ' Properties'} cancel={() => ask(false)}>
          {page} · {name}
          <p>{status}</p>
        </Dialog>
      )}
    </Mmc>
  )
}
function Events() {
  const {
      session: { w },
      dispatch,
    } = useLab(),
    d = w.nodes[w.device],
    [page, set] = usePanel('eventViewer', 'Windows Logs'),
    [i, select] = useState(0)
  const rows = (d.events || []).filter(
    (e) =>
      page === 'Windows Logs' || (page === 'Custom Views' ? e.level !== 'Information' : e.log === page),
  )
  return (
    <Mmc
      title="Event Viewer"
      tree={['Custom Views', 'Windows Logs', 'Application', 'Security', 'Setup', 'System']}
      page={page}
      set={(n) => {
        set(n)
        select(0)
        if (n === 'Security') {
          const event = d.events?.find((item) => item.log === n)
          if (event) dispatch('review', { page: n, event: event.id })
        }
      }}
    >
      <Grid
        head={['Level', 'Date and Time', 'Source', 'Event ID', 'Log']}
        rows={rows.map((r) => [r.level, new Date(r.time).toLocaleString(), r.source, r.id, r.log])}
        selected={i}
        select={(index) => {
          select(index)
          const event = rows[index]
          if (event) dispatch('review', { page: event.log, event: event.id })
        }}
      />
      {rows[i] && (
        <div className="appsheet">
          <b>
            General · Event {rows[i].id}, {rows[i].source}
          </b>
          <p>{rows[i].text}</p>
          <small>Computer · {rows[i].host}</small>
        </div>
      )}
    </Mmc>
  )
}
export function Client({ name, open, initial, end }) {
  const {
      session: { w },
    } = useLab(),
    d = w.nodes[w.device]
  const [page, set] = useState('System Tools')
  switch (name) {
    case 'Control Panel':
      return <Control open={open} />
    case 'Settings':
      return <SettingsApp {...{ open, initial }} />
    case 'Task Manager':
      return <TaskManager {...{ open, end, initial }} />
    case 'Event Viewer':
      return <Events />
    case 'Device Manager':
      return <Device />
    case 'Computer Management':
      return (
        <Mmc
          title={name}
          tree={['System Tools', 'Storage', 'Services and Applications']}
          page={page}
          set={set}
        >
          <div className="appsheet">
            {(page === 'System Tools'
              ? ['Event Viewer', 'Task Manager', 'Device Manager']
              : page === 'Storage'
                ? ['Disk Management', 'System Restore']
                : ['Services', 'PowerShell']
            ).map((k) => (
              <button key={k} onClick={() => open(k)}>
                {k}
              </button>
            ))}
          </div>
        </Mmc>
      )
    case 'Services':
      return (
        <Mmc title={name} tree={['Services (Local)']} page="Services (Local)" set={() => {}}>
          <Services />
        </Mmc>
      )
    case 'Disk Management':
      return (
        <Mmc title={name} tree={['Disk 0']} page="Disk 0" set={() => {}}>
          <Grid head={['Volume', 'Layout', 'Capacity', 'Status']} rows={volumes(d)} />
          <div className="appsheet">
            <div className="meter">
              <div
                style={{ width: (d.volume / (d.disks?.[d.diskIndex]?.capacity || 256)) * 100 + '%' }}
              />
            </div>
            <Form
              type="disk"
              fields={[['size', 'Partition size (GB)', d.volume]]}
              submit="Resize volume"
            />
          </div>
        </Mmc>
      )
    case 'Printers':
      return (
        <div className="appsheet">
          <Printer size={42} />
          <h2>Office Laser Printer on DC01</h2>
          <p>
            {reachable(w, d, w.nodes.DC01) ? printerStatus(w) : 'Print server offline'} · {d.queue}{' '}
            pending jobs
          </p>
          <Grid
            head={['Document', 'Status']}
            rows={Array.from({ length: d.queue }, (_, i) => ['Print job ' + (i + 1), 'Pending'])}
          />
          <Action type="print">Print test page</Action>
          <button onClick={() => open('Services')}>Manage print service</button>
        </div>
      )
    case 'Directory':
      return (
        <div className="appsheet">
          <h2>Computer name and domain</h2>
          <p>
            {d.host} · {d.domain || 'WORKGROUP'}
          </p>
          <Form type="join" fields={[['domain', 'Domain name', d.domain]]} submit="Join domain" />
          <h3>Sign in to Windows</h3>
          <Form
            type="login"
            fields={[
              ['name', 'Domain username', ''],
              ...(w.users.some((u) => u.passcode) ? [['passcode', 'Temporary lab password', '']] : []),
            ]}
            submit="Sign in"
          />
          <p>
            {d.login ? 'Signed in as ' + d.login : 'Local session'} ·{' '}
            {d.policy ? 'Screen lock enabled' : 'No active policy'}
          </p>
        </div>
      )
    case 'Network Settings':
      return (
        <div className="appsheet">
          <h2>Network & Internet　›　Ethernet</h2>
          <NetworkSettings
            classic={initial === 'connections'}
            key={[d.ip, d.auto, d.altDns, d.dns, d.gateway, d.prefix, d.host, d.vlan].join('-')}
          />
          <button onClick={() => open('Packet Monitor')}>Packet Monitor</button>
        </div>
      )
    case 'SSH Terminal':
      return <ManagementTerminal />
    case 'Web Browser':
      return <Browser />
    case 'Security':
      return (
        <div className="appsheet">
          <h2>Virus & threat protection</h2>
          <Security />
        </div>
      )
    case 'Windows Defender Firewall':
      return (
        <div className="appsheet">
          <ShieldCheck size={32} />
          <h2>Firewall & network protection</h2>
          <b>{d.domain || 'Private network'}</b>
          <p>Firewall state · {d.firewall ? 'On' : 'Off'}</p>
          <Action type="firewall">{d.firewall ? 'Disable' : 'Enable'} firewall</Action>
          <h3>Inbound rules</h3>
          <Form
            type="firewallRules"
            fields={[
              ['echo', 'Allow ICMPv4 echo requests', d.rules?.echo ?? true],
              ['shares', 'Allow file and printer sharing', d.rules?.shares ?? true],
              ['remote', 'Allow Remote Desktop', d.rules?.remote ?? true],
            ]}
            submit="Apply inbound rules"
          />
        </div>
      )
    case 'System Restore':
      return (
        <div className="appsheet">
          <h2>Restore system files and settings</h2>
          <p>
            {d.backup
              ? 'Restore point available for ' + d.host
              : 'No restore point found on this computer.'}
          </p>
          <Action type="backup">Create restore point</Action>
          <Action type="restore" disabled={!d.backup}>
            Restore system settings
          </Action>
        </div>
      )
    case 'Packet Monitor':
      return (
        <div className="appsheet">
          <Packet />
        </div>
      )
  }
}
