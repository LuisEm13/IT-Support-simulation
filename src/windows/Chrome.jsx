import { createPortal } from 'react-dom'
import React, { useState, useRef, useEffect } from 'react'
import {
  Monitor,
  Network,
  Folder,
  Terminal,
  ShieldCheck,
  Settings,
  Server,
  Users,
  Printer,
  ChartNoAxesColumn,
  History,
  FileClock,
  PanelTop,
  MemoryStick,
  HardDrive,
  Globe,
  SquareTerminal,
  ScrollText,
  Trash2,
  ChevronRight,
  ArrowLeft,
  ArrowRight,
  RefreshCw,
  HelpCircle,
  X,
  ServerCog,
  Router,
  BookOpen,
  File,
  RadioTower,
} from 'lucide-react'
import { useLab } from '../ui'
import { Field } from '../Controls'
export const apps = {
  'This PC': Monitor,
  'Recycle Bin': Trash2,
  'File Explorer': Folder,
  'Network Settings': Network,
  'Web Browser': Globe,
  'SSH Terminal': SquareTerminal,
  'Command Prompt': Terminal,
  PowerShell: SquareTerminal,
  Settings,
  'Control Panel': PanelTop,
  'Task Manager': ChartNoAxesColumn,
  'Device Manager': MemoryStick,
  'Event Viewer': FileClock,
  'Disk Management': HardDrive,
  Services: Settings,
  'System Restore': History,
  Security: ShieldCheck,
  Printers: Printer,
  Directory: Users,
  'Packet Monitor': RadioTower,
  'Computer Management': ServerCog,
  'Windows Defender Firewall': ShieldCheck,
  'Server Manager': Server,
  'DNS Manager': Globe,
  DHCP: Router,
  'Group Policy Management': ScrollText,
}
export const titles = {
  Directory: 'Active Directory Users and Computers',
  Security: 'Windows Security',
  Printers: 'Devices and Printers',
  PowerShell: 'Windows PowerShell',
}
export const serverApps = ['Server Manager', 'DNS Manager', 'DHCP', 'Group Policy Management']
export function Glyph({ name, size = 24 }) {
  const I = apps[name] || File
  let art
  if (name === 'File Explorer' || name === 'Folder')
    art = (
      <>
        <path fill="#eca124" d="M2 7Q2 4 5 4h12l5 5h13q3 0 3 3v20H2Z" />
        <path fill="#f5fcff" d="M5 11h30v16H5Z" />
        <path fill="#ffc529" d="M1 15h17l4-3h17l-2 21q0 2-3 2H6q-3 0-3-3Z" />
        <path stroke="#ffe586" strokeWidth="2" d="M2 16h16l4-3h16" />
        <path stroke="#217acb" strokeWidth="3" d="M14 31h12" />
      </>
    )
  else if (['Command Prompt', 'PowerShell'].includes(name))
    art = (
      <>
        <rect x="1" y="4" width="38" height="32" fill="#e9f0f6" rx="3" />
        <rect
          x="2"
          y="6"
          width="36"
          height="29"
          fill={name === 'PowerShell' ? '#126aca' : '#151a21'}
          rx="2"
        />
        <path d="m10 13 7 6-7 6m9 1h10" fill="none" stroke="white" strokeWidth="2.7" />
      </>
    )
  else if (name === 'This PC')
    art = (
      <>
        <path fill="#738497" d="M15 25h10v8l8 3H7l8-3Z" />
        <rect x="1" y="3" width="38" height="26" rx="2" fill="#344557" stroke="#eff5ff" />
        <rect x="3" y="5" width="34" height="21" fill="#1b91de" />
        <path fill="#7bd9fa" d="M3 5h34L3 24z" />
        <path fill="#0067c6" d="M3 26l34-14v14z" />
      </>
    )
  else if (name === 'Recycle Bin')
    art = (
      <>
        <path fill="#ecfaff" stroke="#7d99ba" d="M5 7h30l-4 28q-11 5-22 0Z" />
        <ellipse cx="20" cy="7" rx="15" ry="4" fill="#cee1ee" stroke="white" strokeWidth="2" />
        <path
          fill="#28a5de"
          d="m14 18 4-7h4l3 5 3-1-2 6-6-1 2-2-2-4-3 5zm1 1 2 6-2-1-2 4h6v3h-8l-2-4 3-5-2-1zm6 10 5-4v3h2l-2-5 3-1 3 6-2 3h-5v3Z"
        />
      </>
    )
  else if (name === 'Server Manager')
    art = (
      <>
        <rect x="4" y="2" width="24" height="36" fill="#6888a6" />
        {[5, 15, 25].map((y) => (
          <g key={y}>
            <rect x="6" y={y} width="20" height="8" fill="#29445f" />
            <circle cx="10" cy={y + 4} r="1.8" fill="#63f9ca" />
          </g>
        ))}
        <rect x="18" y="19" width="22" height="15" fill="#096bbb" stroke="#fff" />
        <path d="M29 34v4h-5 10" fill="none" stroke="#374358" strokeWidth="3" />
      </>
    )
  else if (name === 'Network Settings')
    art = (
      <>
        {[
          [2, 4],
          [20, 18],
        ].map(([x, y]) => (
          <g transform={'translate(' + x + ' ' + y + ')'} key={x}>
            <rect width="19" height="14" rx="1" fill="#1888e4" stroke="white" strokeWidth="2" />
            <path stroke="#e1f4ff" strokeWidth="2" d="M10 15v3H4h12" />
          </g>
        ))}
        <path d="M24 10h6v5M14 28H9v-4" stroke="#06805d" strokeWidth="3" fill="none" />
      </>
    )
  else if (name === 'Directory')
    art = (
      <>
        <path fill="#ffba31" d="M1 10h12l4 4h21v22H1Z" />
        {[13, 26].map((x) => (
          <g key={x}>
            <circle fill="#ffd5ac" cx={x} cy="15" r="6" />
            <path
              fill={x === 13 ? '#2078bc' : '#088578'}
              d={'M' + (x - 7) + ' 32v-5a7 7 0 0 1 14 0v5z'}
            />
          </g>
        ))}
      </>
    )
  return art ? (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 40 40">
      {art}
    </svg>
  ) : (
    <span
      className={'appglyph ' + (name === 'Settings' ? 'gear' : '')}
      style={{
        width: size,
        height: size,
        color: ['Security', 'Windows Defender Firewall'].includes(name)
          ? '#176ad0'
          : name === 'Settings'
            ? '#617489'
            : '#0c78b5',
      }}
    >
      <I size={size * 0.86} fill={name === 'Settings' ? '#a9c1d3' : '#d9ebf6'} strokeWidth={2} />
    </span>
  )
}
export function Popup({ at, items, onClose }) {
  const ref = useRef()
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const b = el.getBoundingClientRect()
    el.style.left = Math.max(4, Math.min(at.x, window.innerWidth - b.width - 5)) + 'px'
    el.style.top = Math.max(4, Math.min(at.y, window.innerHeight - b.height - 5)) + 'px'
    const close = (e) => {
      if (!el.contains(e.target) || e.key === 'Escape') onClose()
    }
    window.addEventListener('pointerdown', close, true)
    window.addEventListener('keydown', close)
    return () => {
      window.removeEventListener('pointerdown', close, true)
      window.removeEventListener('keydown', close)
    }
  }, [at])
  return createPortal(
    <div
      ref={ref}
      className="osmenu"
      role="menu"
      style={{ left: at.x, top: at.y }}
      onContextMenu={(e) => e.preventDefault()}
    >
      {items.filter(Boolean).map(([label, fn, I], i) => (
        <button
          key={i}
          disabled={!fn}
          onClick={() => {
            onClose()
            fn()
          }}
        >
          {I && <I size={15} />}
          {label}
        </button>
      ))}
    </div>,
    document.body,
  )
}
export const point = (e) => {
  e.preventDefault()
  e.stopPropagation()
  return { x: e.clientX, y: e.clientY }
}
export function Dialog({ title, children, cancel, fields = [], save, label = 'OK' }) {
  const [v, set] = useState(() => Object.fromEntries(fields.map(([k, , val]) => [k, val])))
  return (
    <div className="osveil" onPointerDown={(e) => e.stopPropagation()}>
      <form
        className="osdialog"
        role="dialog"
        aria-label={title}
        onSubmit={(e) => {
          e.preventDefault()
          if (!save || save(v) !== false) cancel()
        }}
        onKeyDown={(e) => {
          if (e.key === 'Escape') cancel()
        }}
      >
        <div className="dialogtitle">
          {title}
          <button type="button" aria-label="Close dialog" onClick={cancel}>
            <X size={15} />
          </button>
        </div>
        <section>
          {children}
          {fields.map(([k, name, val, choices], i) => (
            <Field
              key={k}
              autoFocus={!i}
              label={name}
              value={v[k]}
              type={typeof val === 'boolean' ? 'checkbox' : typeof val === 'number' ? 'number' : 'text'}
              choices={choices}
              onChange={(value) => set({ ...v, [k]: value })}
            />
          ))}
        </section>
        <footer>
          <button className="ok" type="submit">
            {label}
          </button>
          {save && (
            <button type="button" onClick={cancel}>
              Cancel
            </button>
          )}
        </footer>
      </form>
    </div>
  )
}
export function Grid({ head, rows, select, selected, context, activate }) {
  return (
    <div className="osdata">
      <table>
        <thead>
          <tr>
            {head.map((h) => (
              <th key={h}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr
              key={i}
              className={selected === i ? 'sel' : ''}
              onClick={() => select?.(i)}
              onDoubleClick={() => activate?.(i)}
              onContextMenu={
                context
                  ? (e) => {
                      select?.(i)
                      context(point(e), i)
                    }
                  : undefined
              }
            >
              {r.map((v, j) => (
                <td key={j}>{v}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {!rows.length && <div className="osblank">There are no items to show in this view.</div>}
    </div>
  )
}
export function Mmc({ title, tree, page, set, tools = [], children, root, context }) {
  const {
      session: { w },
    } = useLab(),
    d = w.nodes[w.device],
    [menu, show] = useState(null),
    [help, toggle] = useState(false),
    [treeOpen, reveal] = useState(true),
    [rev, refresh] = useState(0)
  const step = (inc) => set(tree[(tree.indexOf(page) + tree.length + inc) % tree.length])
  const view = [
    ['Refresh', () => refresh((v) => v + 1), RefreshCw],
    ['Console tree', () => reveal(!treeOpen), PanelTop],
  ]
  return (
    <div className="mmc">
      <div className="mmcbar">
        {Object.entries({
          File: [['Console information', () => toggle(true), BookOpen]],
          Action: tools.length ? tools : view,
          View: view,
          Help: [['About ' + title, () => toggle(true), HelpCircle]],
        }).map(([label, items]) => (
          <button key={label} onClick={(e) => show({ at: point(e), items })}>
            {label}
          </button>
        ))}
      </div>
      <div className="mmctools">
        {tree.length > 1 && (
          <>
            <button title="Previous node" onClick={() => step(-1)}>
              <ArrowLeft />
            </button>
            <button title="Next node" onClick={() => step(1)}>
              <ArrowRight />
            </button>
          </>
        )}
        <button title="Show or hide console tree" onClick={() => reveal(!treeOpen)}>
          <PanelTop />
        </button>
        <button title="Refresh" onClick={() => refresh((r) => r + 1)}>
          <RefreshCw />
        </button>
        {tools.map(([name, fn, I]) => (
          <button key={name} onClick={fn} disabled={!fn} title={name}>
            {I && <I />}
            {name}
          </button>
        ))}
      </div>
      <div className="mmcmain">
        {treeOpen && (
          <aside>
            <strong>
              <Glyph name={title} size={16} />
              {root || d.host}
            </strong>
            {tree.map((n, i) => (
              <button
                key={n}
                className={page === n ? 'sel' : ''}
                onClick={() => set(n)}
                onContextMenu={
                  context
                    ? (e) => {
                        set(n)
                        show({ at: point(e), items: context(n) })
                      }
                    : undefined
                }
              >
                <ChevronRight size={11} />
                <Glyph name="Folder" size={16} />
                {n}
              </button>
            ))}
          </aside>
        )}
        <section key={rev}>
          <div className="mmccaption">{page}</div>
          {children}
        </section>
      </div>
      {menu && <Popup {...menu} onClose={() => show(null)} />}
      {help && (
        <Dialog title={'About ' + title} cancel={() => toggle(false)}>
          <p>
            {title} · {d.host}
          </p>
          <p>
            LabDesk simulation. Select a console tree node and use the Action menu to manage its objects.
          </p>
        </Dialog>
      )}
    </div>
  )
}
