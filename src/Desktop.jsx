import ServerSetup from './windows/ServerSetup'
import { usePanel } from './windows/usePanel'
import React, { useEffect, useRef, useState } from 'react'
import {
  X,
  Minus,
  Square,
  Copy,
  Search,
  Power,
  Wifi,
  WifiOff,
  Volume2,
  VolumeX,
  BatteryFull,
  BatteryCharging,
  ChevronUp,
  ChevronRight,
  Monitor,
  MonitorCog,
  Settings,
  Network,
  RefreshCw,
  Bell,
  Bluetooth,
  Sun,
  UserRound,
  FilePlus2,
  FolderPlus,
  Terminal,
} from 'lucide-react'
import { apps, titles, Glyph, Popup, point, Dialog, serverApps } from './windows/Chrome'
import { useLab } from './ui'
import { Action } from './Controls'
import { Setup } from './windows/Setup'
import { linked, wireless } from './engine/network'
import { prompt } from './engine/ios'
import { fileSystem } from './engine/system'
import { Explorer } from './windows/Explorer'
import { Management } from './windows/Management'
import { Client } from './windows/Client'
export function Console({ shell, end, remote }) {
  const {
      session: { w },
      dispatch,
    } = useLab(),
    d = w.nodes[remote || w.device],
    [line, set] = useState(''),
    ref = useRef(null),
    [cursor, move] = useState(0)
  const ps = shell === 'PowerShell',
    ios = shell === 'IOS'
  const history = ios
    ? d.terminal || []
    : d.history.filter((x) => x.shell === shell || (!x.shell && !ps))
  const prefix = ios
    ? prompt(d)
    : d.os === 'Ubuntu'
      ? d.account + '@' + d.host + ':~$ '
      : (ps ? 'PS ' : '') + (d.cwd || 'C:\\Users\\' + (d.login || d.account)) + '>'
  const last = history.at(-1)
  const [waiting, delay] = useState(false)
  useEffect(() => {
    if (!waiting) return
    const timer = setTimeout(() => delay(false), 150)
    return () => clearTimeout(timer)
  }, [waiting, last?.line])
  const colored = (value) =>
    ps
      ? value.split(/(\s+)/g).map((v, i) => (
          <span
            key={i}
            style={{ color: i === 0 ? '#ffed91' : v.startsWith('-') ? '#9ae6ff' : '#caeeb1' }}
          >
            {v}
          </span>
        ))
      : value
  useEffect(() => {
    if (ref.current?.offsetWidth) {
      ref.current.focus({ preventScroll: true })
      ref.current.parentElement.parentElement.scrollTop =
        ref.current.parentElement.parentElement.scrollHeight
    }
  }, [history.length, last?.line, waiting])
  const banner = ios
    ? 'Console line 0 · ' + d.kind + ' IOS simulator\nType ? for commands.'
    : ps
      ? 'Windows PowerShell\n' + d.os + '  •  ' + d.host
      : d.os === 'Ubuntu'
        ? 'Ubuntu · ' + d.host
        : 'Microsoft Windows [Version ' +
          (d.kind === 'Server'
            ? '10.0.20348.0'
            : d.os === 'Windows 10'
              ? '10.0.19045.0'
              : '10.0.22631.0') +
          ']\n' +
          d.host +
          '   ' +
          d.os
  return (
    <div
      className={'console ' + (ps ? 'ps' : '')}
      onClick={() => {
        if (!window.getSelection().toString()) ref.current.focus()
      }}
    >
      <pre>
        {banner + '\n\n'}
        {history.map((row, i) => (
          <React.Fragment key={i}>
            {row.prefix || prefix}
            <span className="entered">{colored(row.line)}</span>
            {'\n'}
            <span
              className={
                ps && /CategoryInfo|Cannot find|Unable to contact/.test(row.output) ? 'psError' : ''
              }
            >
              {waiting && i === history.length - 1 ? '…' : row.output}
            </span>
            {row.output ? '\n\n' : ''}
          </React.Fragment>
        ))}
      </pre>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          if (line.trim().toLowerCase() === 'exit' && !ios) {
            end?.(shell)
            return
          }
          delay(/^(ping|tracert|nslookup|test-connection|resolve-dnsname) /i.test(line))
          if (line.trim())
            dispatch(remote ? 'remoteIOS' : ios ? 'ios' : 'command', { line, shell, prefix, id: remote })
          set('')
          move(0)
        }}
      >
        <span>{prefix}</span>
        <input
          ref={ref}
          autoFocus
          aria-label="Command line"
          autoComplete="off"
          spellCheck={false}
          value={line}
          onChange={(e) => set(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Tab' && line) {
              const commands = ios
                ? [
                    'show interfaces',
                    'show vlan brief',
                    'configure terminal',
                    'copy running-config startup-config',
                    'switchport access vlan ',
                    'enable',
                    'interface gi0/',
                  ]
                : [
                    'ipconfig /all',
                    'ipconfig /renew',
                    'ipconfig /release',
                    'ipconfig /flushdns',
                    'Get-NetAdapter',
                    'Get-NetIPAddress',
                    'Get-NetIPConfiguration',
                    'Get-Service',
                    'Test-Connection ',
                    'Set-DnsClientServerAddress ',
                    'New-NetIPAddress ',
                    'hostname',
                    'whoami',
                    'nslookup ',
                    'tracert ',
                    'route print',
                    'systeminfo',
                    'tasklist',
                    'taskkill',
                    'shutdown',
                    'ping ',
                  ]
              const value = commands.find((x) => x.toLowerCase().startsWith(line.toLowerCase()))
              if (value) {
                e.preventDefault()
                set(value)
              }
            }
            if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
              e.preventDefault()
              const i = Math.max(0, Math.min(history.length, cursor + (e.key === 'ArrowUp' ? 1 : -1)))
              move(i)
              set(i ? history.at(-i).line : '')
            }
            if (e.ctrlKey && e.key === 'z' && ios) {
              e.preventDefault()
              dispatch(remote ? 'remoteIOS' : 'ios', { line: 'end', id: remote })
            }
          }}
        />
      </form>
    </div>
  )
}
function Application({ name, open, initial, end }) {
  const {
      session: { w },
    } = useLab(),
    d = w.nodes[w.device]
  if (['Command Prompt', 'PowerShell'].includes(name)) return <Console shell={name} end={end} />
  if (['This PC', 'Recycle Bin', 'File Explorer'].includes(name))
    return <Explorer key={initial?.serial} initial={initial?.page || name} open={open} />
  if (serverApps.includes(name) || (name === 'Directory' && d.kind === 'Server'))
    return <Management name={name} open={open} />
  return <Client key={initial?.serial} name={name} open={open} initial={initial?.page} end={end} />
}
function Window({ name, idx, active, focus, hide, close, open, initial, end }) {
  const [savedSize, saveSize] = usePanel('bounds-' + name, null)
  const [size, change] = useState(savedSize),
    [max, toggle] = usePanel('maximize-' + name, false),
    [menu, show] = useState(null),
    el = useRef(null),
    drag = useRef(null)
  const {
      session: { w },
    } = useLab(),
    d = w.nodes[w.device]
  const title =
    name === 'Directory' && d.kind !== 'Server' ? 'System Properties · Domain' : titles[name] || name
  const shell = ['Command Prompt', 'PowerShell'].includes(name)
  function start(e, resize) {
    if (e.target.closest('button') || max || e.button !== 0) return
    e.preventDefault()
    const box = el.current.getBoundingClientRect(),
      desk = el.current.closest('.desktop').getBoundingClientRect()
    drag.current = {
      resize,
      x: e.clientX,
      y: e.clientY,
      left: box.x - desk.x,
      top: box.y - desk.y,
      width: box.width,
      height: box.height,
      maxW: desk.width,
      maxH: desk.height - 48,
    }
    e.currentTarget.setPointerCapture(e.pointerId)
  }
  function move(e) {
    const q = drag.current
    if (!q) return
    const x = e.clientX - q.x,
      y = e.clientY - q.y
    change(
      q.resize
        ? {
            left: q.left,
            top: q.top,
            width: Math.min(q.maxW - q.left, Math.max(320, q.width + x)),
            height: Math.min(q.maxH - q.top, Math.max(200, q.height + y)),
          }
        : {
            left: Math.max(0, Math.min(q.maxW - q.width, q.left + x)),
            top: Math.max(0, Math.min(q.maxH - q.height, q.top + y)),
            width: q.width,
            height: q.height,
          },
    )
  }
  useEffect(() => {
    const ro = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect
      if (width && height)
        change((old) =>
          old && (old.left + old.width > width + 1 || old.top + old.height > height) ? null : old,
        )
    })
    ro.observe(el.current.closest('.desktop'))
    return () => ro.disconnect()
  }, [])
  useEffect(() => {
    if (active && shell) el.current.querySelector('input')?.focus({ preventScroll: true })
  }, [active])
  const pointer = {
    onPointerMove: move,
    onLostPointerCapture: () => {
      if (drag.current) saveSize(size)
      drag.current = null
    },
  }
  const snap = (right) => {
    const rect = el.current.closest('.desktop').getBoundingClientRect()
    const box = {
      left: right ? rect.width / 2 : 0,
      width: rect.width / 2,
      top: 0,
      height: rect.height - 48,
    }
    toggle(false)
    change(box)
    saveSize(box)
  }
  return (
    <div
      className={
        'win ' +
        (max ? 'max ' : '') +
        (active ? 'front ' : '') +
        (shell ? 'cmdwin ' : '') +
        (name === 'Server Manager' ? 'serverwin' : '')
      }
      style={{ ...(!max && size ? size : {}), zIndex: idx + 1 }}
      ref={el}
      onPointerDown={focus}
      role="region"
      aria-label={title}
    >
      <div
        className="titlebar"
        {...pointer}
        onPointerDown={(e) => start(e, false)}
        onDoubleClick={(e) => {
          if (!e.target.closest('button')) toggle(!max)
        }}
        onContextMenu={(e) => show(point(e))}
      >
        <Glyph name={name} size={16} />
        <strong>
          {name === 'PowerShell' && d.elevated ? 'Administrator · ' : ''}
          {title}
        </strong>
        {name === 'PowerShell' && !d.elevated && (
          <button
            style={{ width: 'auto', padding: '0 10px' }}
            title="Run as administrator"
            onClick={() => open('Elevation')}
          >
            Run as administrator
          </button>
        )}
        <button aria-label={'Minimize ' + name} onClick={hide}>
          <Minus size={14} />
        </button>
        <button aria-label={'Maximize ' + name} onClick={() => toggle(!max)}>
          {max ? <Copy size={13} /> : <Square size={12} />}
        </button>
        <button aria-label={'Close ' + name} onClick={close}>
          <X size={16} />
        </button>
      </div>
      <div className="appbody">
        <Application {...{ name, open, initial, end }} />
      </div>
      {!max && (
        <div
          title="Resize window"
          className="resizer"
          {...pointer}
          onPointerDown={(e) => start(e, true)}
        />
      )}
      {menu && (
        <Popup
          at={menu}
          onClose={() => show(null)}
          items={[
            [max ? 'Restore' : 'Maximize', () => toggle(!max), Square],
            ['Snap left', () => snap(false), Square],
            ['Snap right', () => snap(true), Square],
            ['Minimize', hide, Minus],
            ['Close', close, X],
          ]}
        />
      )}
    </div>
  )
}
function Tray({ show, menu, pref, toggle, open }) {
  const {
      session: { w },
      dispatch,
    } = useLab(),
    d = w.nodes[w.device],
    p = d.prefs || {},
    [now, set] = useState(new Date())
  useEffect(() => {
    const timer = setInterval(() => set(new Date()), 15000)
    return () => clearInterval(timer)
  }, [])
  const Net = wireless(w, d) ? Wifi : linked(w, d) ? Monitor : WifiOff,
    Volume = p.sound === 0 ? VolumeX : Volume2
  const time = now.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: !p.h24 })
  return (
    <div className="tray">
      <button title="Hidden icons" onClick={() => toggle('icons')}>
        <ChevronUp size={17} />
      </button>
      <button
        className="quickbtn"
        aria-label="Quick Settings"
        title={
          (wireless(w, d)
            ? 'Wi-Fi · ' + d.ssid
            : linked(w, d)
              ? 'Ethernet connected'
              : 'Ethernet disconnected') +
          ' · Volume ' +
          (p.sound ?? 60) +
          '%'
        }
        onClick={() => toggle('quick')}
      >
        <Net />
        <Volume />
        {p.saver ? <BatteryCharging /> : <BatteryFull />}
      </button>
      <button aria-label="Notification Center" className="clockbtn" onClick={() => toggle('notices')}>
        <span>
          {time}
          <br />
          {now.toLocaleDateString(p.locale || 'en-US')}
        </span>
        <Bell size={14} />
      </button>
      {menu === 'icons' && (
        <div className="flyout trayicons">
          {['Security', 'Task Manager', 'Network Settings'].map((name) => (
            <button key={name} title={name} onClick={() => open(name)}>
              <Glyph name={name} />
            </button>
          ))}
        </div>
      )}
      {menu === 'quick' && (
        <div className="flyout quickpanel">
          <div>
            {[
              ...(d.kind === 'Laptop' ? [['Wi-Fi', Wifi, p.wifi, () => pref('wifi', !p.wifi)]] : []),
              ['Bluetooth', Bluetooth, p.bluetooth, () => pref('bluetooth', !p.bluetooth)],
              ['Ethernet', Monitor, d.adapter, () => dispatch('adapter')],
              ['Battery saver', BatteryCharging, p.saver, () => pref('saver', !p.saver)],
              ['Do not disturb', Bell, p.quiet, () => pref('quiet', !p.quiet)],
              ['Night light', Sun, p.warm, () => pref('warm', !p.warm)],
            ].map(([label, I, on, fn]) => (
              <button className={on ? 'on' : ''} key={label} onClick={fn}>
                <i>
                  <I size={19} />
                </i>
                {label}
              </button>
            ))}
          </div>
          <label>
            <Sun size={18} />
            <input
              aria-label="Brightness"
              type="range"
              min={25}
              value={p.light ?? 100}
              onChange={(e) => pref('light', +e.target.value)}
            />
          </label>
          <label>
            <Volume size={18} />
            <input
              aria-label="Volume"
              type="range"
              value={p.sound ?? 60}
              onChange={(e) => pref('sound', +e.target.value)}
            />
            {p.sound ?? 60}
          </label>
          <footer>
            <button onClick={() => open('Settings', 'System')}>
              <BatteryFull size={18} />
              {p.saver ? 'Battery saver' : 'Power settings'}
            </button>
            <button aria-label="Open Settings" onClick={() => open('Settings')}>
              <Settings size={17} />
            </button>
          </footer>
        </div>
      )}
      {menu === 'notices' && (
        <div className="flyout notices">
          <div className="line">
            <b>Notifications</b>
            <button onClick={() => pref('cleared', Date.now())}>Clear all</button>
          </div>
          {(d.events || []).filter((e) => e.time > (p.cleared || 0)).length ? (
            (d.events || [])
              .filter((e) => e.time > (p.cleared || 0))
              .map((ev, i) => (
                <button key={i} onClick={() => open('Event Viewer')}>
                  <small>
                    {ev.log} · {new Date(ev.time).toLocaleTimeString()}
                  </small>
                  {ev.text}
                </button>
              ))
          ) : (
            <p>No new notifications</p>
          )}
          <footer>
            {now.toLocaleDateString('en-US', { weekday: 'long', day: 'numeric', month: 'long' })}
          </footer>
        </div>
      )}
    </div>
  )
}
export default function Desktop({ visible: desktopVisible }) {
  const {
      session: { w },
      dispatch,
    } = useLab(),
    d = w.nodes[w.device],
    p = d.prefs || {},
    server = d.kind === 'Server'
  const [windows, set] = useState(d.running || []),
    [hidden, hide] = usePanel('minimized', []),
    [menu, show] = useState(''),
    [popup, pop] = useState(null),
    [dialog, ask] = useState(''),
    [q, search] = useState(''),
    [initial, init] = usePanel('launch', {}),
    [revision, refresh] = useState(0)
  useEffect(() => {
    if (d.running && windows.some((x) => !d.running.includes(x))) set(d.running)
  }, [d.running?.join('|')])
  const pref = (name, value) => dispatch('pref', { name, value })
  const toggle = (k) => {
    search('')
    show(menu === k ? '' : k)
  }
  const visible = windows.filter((name) => !hidden.includes(name)),
    active = visible.at(-1)
  const focus = (name) => {
    if (windows.includes(name) && name !== windows.at(-1))
      dispatch('running', { names: [...windows.filter((k) => k !== name), name] })
    set((items) => [...items.filter((k) => k !== name), name])
    hide((h) => h.filter((k) => k !== name))
    show('')
  }
  function open(name, page) {
    if (name === 'Run' || name === 'Elevation') {
      show('')
      ask(name)
      return
    }
    if (page) init((v) => ({ ...v, [name]: { page, serial: Date.now() } }))
    dispatch('inspect', { name, page, running: [...new Set([...windows, name])] })
    focus(name)
  }
  function end(name) {
    const names = windows.filter((k) => k !== name)
    set(names)
    hide((h) => h.filter((k) => k !== name))
    dispatch('running', { names })
  }
  const minimize = (name) => hide((h) => [...h, name])
  const available = Object.keys(apps).filter((k) => server || !serverApps.includes(k))
  const matches = (k) =>
    [
      k,
      titles[k],
      {
        'Command Prompt': 'cmd.exe',
        Directory: 'dsa.msc domain settings',
        'Device Manager': 'devmgmt.msc',
        'Event Viewer': 'eventvwr.msc',
        Services: 'services.msc',
        'Task Manager': 'taskmgr.exe',
        'File Explorer': 'explorer.exe',
        'Network Settings': 'ncpa.cpl',
      }[k],
    ]
      .join(' ')
      .toLowerCase()
      .includes(q.toLowerCase())
  const shortcuts = server
    ? [
        'This PC',
        'Recycle Bin',
        'Server Manager',
        'Directory',
        'DNS Manager',
        'DHCP',
        'PowerShell',
        'Network Settings',
        'Settings',
        'Group Policy Management',
      ]
    : [
        'This PC',
        'Recycle Bin',
        'Network Settings',
        'Command Prompt',
        'PowerShell',
        'Control Panel',
        'Web Browser',
        'Settings',
        'Directory',
      ]
  const pinned = [
    ...new Set([
      'File Explorer',
      server ? 'Server Manager' : 'Settings',
      'Command Prompt',
      'PowerShell',
      ...windows,
    ]),
  ]
  const context = (e, items) => {
    show('')
    pop({ at: point(e), items })
  }
  useEffect(() => {
    if (!desktopVisible || !d.on || !d.os) return
    function key(e) {
      if (e.target.closest?.('[role="dialog"]')) return
      if ((e.metaKey || e.altKey) && e.key.toLowerCase() === 'r') {
        e.preventDefault()
        open('Run')
      }
      if (e.key === 'Escape') {
        show('')
        pop(null)
      }
      if (e.altKey && e.key === 'F4' && active) {
        e.preventDefault()
        end(active)
      }
      if (e.ctrlKey && !e.shiftKey && e.key === 'Escape') {
        e.preventDefault()
        toggle('start')
      }
      if (e.altKey && e.key === 'ArrowRight' && windows.length) {
        e.preventDefault()
        focus(windows[0])
      }
      if (e.ctrlKey && e.shiftKey && e.key === 'Escape') {
        e.preventDefault()
        open('Task Manager')
      }
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  })
  if (!d.on)
    return (
      <div className="desktop center">
        <Action type="power">Power on {d.host}</Action>
      </div>
    )
  if (!d.os) return <div className="desktop center">{server ? <ServerSetup /> : <Setup />}</div>
  return (
    <div
      className={
        'desktop ' +
        (server ? 'serverdesk ' : '') +
        (d.os === 'Ubuntu' ? 'ubuntu ' : '') +
        (p.wallpaper || '')
      }
      style={{
        filter:
          p.warm || p.saver || p.light
            ? 'brightness(' +
              (p.light ?? 100) * (p.saver ? 0.85 : 1) +
              '%) sepia(' +
              (p.warm ? '.24' : '0') +
              ')'
            : undefined,
      }}
      onPointerDown={(e) => {
        if (!e.target.closest('.flyout,.taskbar')) show('')
      }}
      onContextMenu={(e) => e.preventDefault()}
    >
      <div
        className="wall"
        key={revision}
        onContextMenu={(e) =>
          context(e, [
            ['Refresh', () => refresh((n) => n + 1), RefreshCw],
            ['New folder', () => ask('folder'), FolderPlus],
            ['New text document', () => ask('file'), FilePlus2],
            ['Open in Terminal', () => open('PowerShell'), Terminal],
            ['Display settings', () => open('Settings', 'System'), MonitorCog],
            ['Personalize', () => open('Settings', 'Personalization'), Settings],
          ])
        }
      />
      {!d.shutdown && (
        <div className="desktopicons">
          {shortcuts.map((name) => (
            <button
              aria-label={name}
              key={name}
              onClick={() => open(name)}
              onContextMenu={(e) =>
                context(e, [
                  ['Open', () => open(name)],
                  ['Properties', () => ask(name)],
                ])
              }
            >
              <Glyph name={name} size={36} />
              <span>
                {name === 'Directory' ? (server ? 'AD Users and Computers' : 'Domain Settings') : name}
              </span>
            </button>
          ))}
          {fileSystem(d)
            .filter((f) => f.parent === 'Desktop' && f.name !== 'Readme.txt')
            .map((f) => (
              <button key={f.name} onClick={() => open('File Explorer', 'Desktop')}>
                <Glyph name={f.folder ? 'Folder' : 'File'} size={34} />
                {f.name}
              </button>
            ))}
        </div>
      )}
      {windows.map((name, i) => (
        <div key={name} style={{ display: hidden.includes(name) ? 'none' : 'contents' }}>
          <Window
            {...{ name, open, end, initial: initial[name] }}
            idx={i}
            active={name === active}
            focus={() => focus(name)}
            hide={() => minimize(name)}
            close={() => end(name)}
          />
        </div>
      ))}
      {['start', 'search', 'all'].includes(menu) && (
        <div className="flyout startmenu">
          <label>
            <Search size={17} />
            <input
              autoFocus
              aria-label="Windows Search"
              placeholder="Search for apps, settings, and documents"
              value={q}
              onChange={(e) => search(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  const match = available.find(matches)
                  if (match) open(match)
                }
              }}
            />
          </label>
          <div className="line">
            <b>{q ? 'Search results' : menu === 'all' ? 'All apps' : 'Pinned'}</b>
            <button onClick={() => toggle(menu === 'all' ? 'start' : 'all')}>
              {menu === 'all' ? 'Back' : 'All apps'}
              <ChevronRight size={13} />
            </button>
          </div>
          <div className={menu === 'all' || q ? 'applist' : 'startgrid'}>
            {available
              .filter(matches)
              .sort((a, b) => (menu === 'all' ? a.localeCompare(b) : 0))
              .map((k) => (
                <button key={k} onClick={() => open(k)}>
                  <Glyph name={k} size={menu === 'all' || q ? 23 : 30} />
                  {k === 'Directory' && !server ? 'Domain Settings' : titles[k] || k}
                </button>
              ))}
            {q &&
              fileSystem(d)
                .filter((f) => f.name.toLowerCase().includes(q.toLowerCase()))
                .map((f) => (
                  <button key={f.name} onClick={() => open('File Explorer', f.parent)}>
                    <Glyph name={f.folder ? 'Folder' : 'File'} />
                    {f.name}
                  </button>
                ))}
          </div>
          <footer>
            <button onClick={() => open('Settings', 'Accounts')}>
              <UserRound size={20} />
              {d.login || d.account}
            </button>
            <button onClick={() => open('Run')}>Run</button>
            <button onClick={() => dispatch('device', { id: d.id, op: 'lock' })}>Lock</button>
            <button
              onClick={() => dispatch('command', { line: 'shutdown /r /t 0', shell: 'Command Prompt' })}
            >
              Restart
            </button>
            <button title="Shut down" aria-label="Shut down" onClick={() => ask('Shut down')}>
              <Power size={17} />
            </button>
          </footer>
        </div>
      )}
      <div className="taskbar">
        <div className="taskcenter">
          <button
            onContextMenu={(e) =>
              context(e, [
                ['Run', () => open('Run')],
                ['Settings', () => open('Settings')],
                ['Device Manager', () => open('Device Manager')],
              ])
            }
            aria-label="Start menu"
            onClick={() => toggle('start')}
          >
            <span className="winlogo" />
          </button>
          <button className="tasksearch" aria-label="Search" onClick={() => toggle('search')}>
            <Search size={17} />
            <span>Search</span>
          </button>
          {pinned.map((k) => (
            <button
              key={k}
              className={(windows.includes(k) ? 'running ' : '') + (active === k ? 'focused' : '')}
              title={k}
              aria-label={(windows.includes(k) ? 'Switch to ' : 'Launch ') + k}
              onClick={() => (active === k ? minimize(k) : windows.includes(k) ? focus(k) : open(k))}
              onContextMenu={(e) =>
                context(e, [
                  ['Open', () => open(k)],
                  windows.includes(k) && ['Close window', () => end(k), X],
                ])
              }
            >
              <Glyph name={k} size={25} />
            </button>
          ))}
        </div>
        <Tray {...{ show, menu, pref, toggle, open }} />
        <button
          className="showdesktop"
          title="Show desktop"
          onClick={() => hide(visible.length ? windows : [])}
        />
      </div>
      {popup && <Popup {...popup} onClose={() => pop(null)} />}
      {dialog &&
        (dialog === 'Run' ? (
          <Dialog
            title="Run"
            fields={[['name', 'Open', '']]}
            cancel={() => ask('')}
            save={({ name }) => {
              const value = name.trim().toLowerCase()
              const target = {
                'ncpa.cpl': 'Network Settings',
                control: 'Control Panel',
                cmd: 'Command Prompt',
                powershell: 'PowerShell',
                'services.msc': 'Services',
                'devmgmt.msc': 'Device Manager',
                taskmgr: 'Task Manager',
                'eventvwr.msc': 'Event Viewer',
                'diskmgmt.msc': 'Disk Management',
                explorer: 'File Explorer',
                'ms-settings:': 'Settings',
              }[value.replace(/\.exe$/, '')]
              if (typeof target !== 'string') {
                ask('Unavailable')
                return false
              }
              open(target, value === 'ncpa.cpl' ? 'connections' : undefined)
            }}
          >
            Enter the name of a simulated Windows program.
          </Dialog>
        ) : dialog === 'Unavailable' ? (
          <Dialog title="Run" cancel={() => ask('')}>
            Windows cannot find this application in the lab.
          </Dialog>
        ) : dialog === 'Elevation' ? (
          <Dialog
            title="User Account Control"
            cancel={() => ask('')}
            label="Yes"
            save={() => dispatch('elevate', { value: true })}
          >
            Allow Windows PowerShell to make changes to this simulated device?
          </Dialog>
        ) : ['file', 'folder'].includes(dialog) ? (
          <Dialog
            title={'New ' + dialog}
            fields={[['name', 'Name', dialog === 'folder' ? 'New folder' : 'New Text Document.txt']]}
            save={(v) =>
              dispatch('file', { ...v, op: 'new', folder: dialog === 'folder', dest: 'Desktop' })
            }
            cancel={() => ask('')}
          />
        ) : dialog === 'Shut down' ? (
          <Dialog
            title="Shut down"
            cancel={() => ask('')}
            label="Shut down"
            save={() => {
              set([])
              show('')
              dispatch('power')
            }}
          >
            Shut down {d.host}?
          </Dialog>
        ) : (
          <Dialog title={dialog + ' Properties'} cancel={() => ask('')}>
            <Glyph name={dialog} size={38} />
            <p>
              {titles[dialog] || dialog} · {d.host}
            </p>
            <p>Location · {d.os} desktop</p>
          </Dialog>
        ))}
    </div>
  )
}
