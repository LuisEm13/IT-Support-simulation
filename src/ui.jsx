import React, { createContext, useContext, useEffect, useState } from 'react'
import {
  Wrench,
  Router,
  Network,
  Monitor,
  Waypoints,
  Cable,
  Headset,
  ShieldCheck,
  Server,
  Users,
  Cpu,
  LayoutDashboard,
  Layers3,
  PanelsTopLeft,
  ClipboardCheck,
  Award,
  ChartNoAxesColumn,
  Settings,
  Shield,
  X,
  ArrowRight,
  ChevronRight,
  Clock,
  Signal,
  CheckCircle2,
  LoaderCircle,
} from 'lucide-react'
import { labs, tickets, ticketNo } from './engine/catalog'
import { percent } from './engine/grading'
export const Context = createContext()
export const useLab = () => useContext(Context)
export const icons = {
  dashboard: LayoutDashboard,
  paths: Layers3,
  virtual: PanelsTopLeft,
  desk: Headset,
  network: Network,
  topology: Waypoints,
  hardware: Cpu,
  teardown: Wrench,
  installation: Router,
  cable: Cable,
  os: Monitor,
  server: Server,
  ad: Users,
  security: ShieldCheck,
  assess: ClipboardCheck,
  certs: Award,
  progress: ChartNoAxesColumn,
  settings: Settings,
  admin: Shield,
}
export const names = {
  dashboard: 'Dashboard',
  paths: 'Learning Paths',
  virtual: 'Virtual Lab',
  ...Object.fromEntries(Object.entries(labs).map(([k, v]) => [k, v[0]])),
  assess: 'Assessments',
  certs: 'Certificates',
  progress: 'My Progress',
  settings: 'Settings',
  admin: 'Administration',
}
export function Icon({ id, size = 20 }) {
  const I = icons[id] || Monitor
  return <I size={size} />
}
export function Badge({ id }) {
  return (
    <span className={'tile ' + id}>
      <Icon id={id} size={22} />
    </span>
  )
}
export function Button({ children, kind = '', className = '', ...rest }) {
  return (
    <button className={'btn ' + kind + ' ' + className} {...rest}>
      {children}
    </button>
  )
}
export function Modal({ title, close, children }) {
  useEffect(() => {
    function onKey(e) {
      if (e.key === 'Escape') close()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [close])
  return (
    <div
      className="overlay"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) close()
      }}
    >
      <section role="dialog" aria-modal="true" aria-label={title} className="modal panel">
        <div className="line">
          <h2>{title}</h2>
          <button aria-label="Close" onClick={close}>
            <X size={20} />
          </button>
        </div>
        {children}
      </section>
    </div>
  )
}
export const Progress = ({ value }) => (
  <div className="track">
    <div style={{ width: value + '%' }} />
  </div>
)
export function Meta({ id }) {
  return (
    <div className="meta">
      <Signal size={15} />
      {labs[id][3]}
      <span>·</span>
      <Clock size={14} />
      {labs[id][4]} min
    </div>
  )
}
export const labKey = (id, mode, ticket = 'dns') => [id, mode, id === 'desk' ? ticket : ''].join('-')
export function getProgress(data, id) {
  const rows = Object.values(data.sessions).filter((s) => s.w.lab === id)
  return data.results.some((x) => x.id === id && x.passed)
    ? 100
    : Math.max(0, ...rows.map((s) => Math.min(99, percent(s.w))))
}
export function Header({ title, sub, children }) {
  return (
    <div className="line heading">
      <div>
        <h1>{title}</h1>
        {sub && <p>{sub}</p>}
      </div>
      {children}
    </div>
  )
}
export function TicketRow({ id }) {
  const { choose, data } = useLab(),
    t = tickets[id],
    status = data.sessions[labKey('desk', 'Guided', id)]?.w.support
  return (
    <button className="listrow" onClick={() => choose('desk', id)}>
      <div className="flex-1 min-w-0">
        <strong>{t[0]}</strong>
        <small>
          #{ticketNo(id)} · {t[1]} · {t[2]}
        </small>
      </div>
      <span className={'pill ' + (status?.triage || t[3])}>
        {status?.closed
          ? 'Closed'
          : status?.escalated
            ? 'Tier 2'
            : status?.claimed
              ? 'In progress'
              : t[3]}
      </span>
      <ChevronRight size={16} />
    </button>
  )
}
export function Loading() {
  return (
    <div className="flex gap-2 items-center justify-center p-10">
      <LoaderCircle className="animate-spin" /> Loading workspace…
    </div>
  )
}
export const options = ['Guided', 'Practice', 'Assessment']
export function Launch({ id, ticket, close }) {
  const { start, data, config } = useLab(),
    [mode, set] = useState(data.preference || 'Guided'),
    existing = data.sessions[labKey(id, mode, ticket)]
  return (
    <Modal title={labs[id][0]} close={close}>
      <div className="stack">
        <h3>{id === 'desk' ? tickets[ticket][0] : labs[id][1]}</h3>
        <p>{id === 'desk' ? tickets[ticket][6] : labs[id][2]}</p>
        <Meta id={id} />
        <div className="tabs">
          {options.map((o) => (
            <button className={o === mode ? 'chosen' : ''} key={o} onClick={() => set(o)}>
              {o}
            </button>
          ))}
        </div>
        <p>
          {mode === 'Guided'
            ? 'Work through each objective with instructions and hints.'
            : mode === 'Practice'
              ? 'Work independently. Open hints when you need them.'
              : 'Complete every objective within ' +
                labs[id][4] +
                ' minutes. Pass at ' +
                config.pass +
                '% or higher. No hints. Each mistake costs four points.'}
        </p>
        {mode !== 'Assessment' && (
          <small>
            Uses your {mode} office. Configuration changes carry over to other unfinished {mode} labs.
          </small>
        )}
        {existing && !existing.result && <Progress value={percent(existing.w)} />}
        <Button onClick={() => start(id, mode, ticket)}>
          {existing && !existing.result
            ? 'Resume'
            : mode === 'Assessment'
              ? 'Start assessment'
              : 'Start lab'}
          <ArrowRight size={16} />
        </Button>
      </div>
    </Modal>
  )
}
