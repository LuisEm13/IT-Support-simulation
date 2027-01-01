import { sla } from './engine/desk'
import React, { useState, useEffect } from 'react'
import {
  ArrowRight,
  ChevronRight,
  Clock,
  CalendarDays,
  FlaskConical,
  ChartPie,
  Ticket,
  Award,
  MonitorPlay,
  Layers3,
  Zap,
  Play,
  Timer,
  Target,
  CheckCircle2,
  History,
} from 'lucide-react'
import {
  useLab,
  Button,
  Header,
  Meta,
  TicketRow,
  getProgress,
  Badge,
  Progress,
  Icon,
  labKey,
} from './ui'
import { labs, daily, dayKey, tickets, ticketNo } from './engine/catalog'
import { percent, objectives } from './engine/grading'
function Daily() {
  const { choose, config, data } = useLab(),
    [date, set] = useState(new Date())
  useEffect(() => {
    const id = setInterval(() => set(new Date()), 10000)
    return () => clearInterval(id)
  }, [])
  const id = config.disabled.includes(daily())
    ? Object.keys(labs).find((k) => !config.disabled.includes(k))
    : daily()
  if (!id) return null
  const done = data.results.some((r) => r.id === id && r.passed && dayKey(new Date(r.date)) === dayKey())
  return (
    <section className="panel daily">
      <div className="line">
        <h2>
          <span className="bolt">
            <Zap size={18} fill="currentColor" />
          </span>{' '}
          Daily challenge
        </h2>
        <span className="timer">
          <Timer size={14} />
          {23 - date.getHours()}h {59 - date.getMinutes()}m
        </span>
      </div>
      <div className="stack gap-2">
        <h3>{labs[id][1]}</h3>
        <p>{labs[id][2]}</p>
        <Meta id={id} />
      </div>
      <Button kind="light" onClick={() => choose(id)}>
        {done ? 'Practice again' : 'Start challenge'}
        <ArrowRight size={16} />
      </Button>
    </section>
  )
}
export function Home() {
  const { data, go, choose, remaining, start, config } = useLab()
  const active = Object.values(data.sessions)
      .filter((s) => !s.result && !config.disabled.includes(s.w.lab))
      .sort((a, b) => (b.lastActive || b.started) - (a.lastActive || a.started))[0],
    resume = !!active
  const available = Object.keys(labs).filter((id) => !config.disabled.includes(id))
  const completed = available.filter((id) => getProgress(data, id) === 100).length
  const avg = Math.round(
    available.reduce((v, id) => v + getProgress(data, id), 0) / (available.length || 1),
  )
  const next = resume
    ? active.w.lab
    : available.find((id) => getProgress(data, id) < 100) || available[0]
  const pending = available.filter(
    (id) => !data.results.some((r) => r.mode === 'Assessment' && r.id === id && r.passed),
  )
  const recommendation = available.find((id) => id !== next && getProgress(data, id) < 100) || pending[0]
  const stats = [
    ['Overall progress', avg + '%', ChartPie, 'network', 'progress'],
    ['Labs completed', completed, FlaskConical, 'security', 'paths'],
    ['Open tickets', remaining.length, Ticket, 'desk', 'desk'],
    ['Certificates', data.certs.length, Award, 'ad', 'certs'],
  ]
  return (
    <div className="home">
      <Header
        title={'Welcome' + (data.latest ? ' back' : '') + ', ' + data.name.split(' ')[0] + '!'}
        sub="Here’s your training overview for today."
      >
        <span className="date">
          <CalendarDays size={16} />
          {new Date().toLocaleDateString('en-US', {
            weekday: 'long',
            month: 'long',
            day: 'numeric',
            year: 'numeric',
          })}
        </span>
      </Header>
      <div className="stats">
        {stats.map(([name, n, I, color, key]) => (
          <button className="panel stat" key={name} onClick={() => go(key)}>
            <span className={'tile ' + color}>
              <I size={24} />
            </span>
            <div>
              <p>{name}</p>
              <strong>
                {n}
                {key === 'paths' && <small> / {available.length}</small>}
              </strong>
            </div>
            {key === 'progress' && <Progress value={avg} />}
          </button>
        ))}
      </div>
      {next && (
        <section className="panel workingpath">
          <button onClick={() => choose(next, active?.w.ticket)}>
            <Layers3 size={16} /> Current path <b>{labs[next][0]}</b>
          </button>
          {recommendation && (
            <button className="link" onClick={() => choose(recommendation)}>
              Recommended · {labs[recommendation][0]} <ArrowRight size={14} />
            </button>
          )}
          <button className="link" onClick={() => go('assess')}>
            <Target size={16} /> {pending.length} pending assessments
          </button>
        </section>
      )}
      {next && (
        <div className="dashgrid feature">
          <section className="hero">
            <div className="art" />
            <div className="herotext">
              <span className="eyebrow">
                <MonitorPlay size={16} />
                {resume ? 'Continue training' : 'Recommended lab'}
              </span>
              <h2>{resume && next === 'desk' ? tickets[active.w.ticket][0] : labs[next][1]}</h2>
              <div className="meta">
                <Icon id={next} size={16} />
                <b>{labs[next][0]}</b>
                <span>·</span>
                <b>
                  <Clock size={15} />
                  {labs[next][4]} min
                </b>
                <span>·</span>
                <b>{labs[next][3]}</b>
              </div>
              {resume && (
                <div className="flex items-center gap-3 w-4/5 text-xs">
                  <Progress value={percent(active.w)} />
                  {percent(active.w)}%
                </div>
              )}
              <Button
                onClick={() =>
                  resume ? start(next, active.mode, active.w.ticket) : start(next, data.preference)
                }
              >
                <Play size={15} fill="currentColor" />
                {resume ? 'Resume lab' : 'Start lab'}
              </Button>
            </div>
          </section>
          <Daily />
        </div>
      )}
      <div className="dashgrid lower">
        <section className="panel">
          <div className="line">
            <h2>Learning paths</h2>
            <button className="link" onClick={() => go('paths')}>
              View all <ArrowRight size={15} />
            </button>
          </div>
          {[...new Set([next, 'ad', 'server', 'hardware', 'os', 'security', ...available])]
            .filter((k) => available.includes(k))
            .slice(0, 4)
            .map((id) => (
              <button key={id} className="listrow pathrow" onClick={() => choose(id)}>
                <Badge id={id} />
                <div className="flex-1">
                  <strong>{labs[id][0]}</strong>
                  <small>
                    {labs[id][3]} · {objectivesFor(id, data)}{' '}
                  </small>
                </div>
                <Progress value={getProgress(data, id)} />
                <b>{getProgress(data, id)}%</b>
                <ChevronRight size={17} />
              </button>
            ))}
        </section>
        <section className="panel">
          <div className="line">
            <h2>Help desk queue</h2>
            <button className="link" onClick={() => go('desk')}>
              View all <ArrowRight size={15} />
            </button>
          </div>
          {remaining.length ? (
            remaining.slice(0, 4).map((id) => <TicketRow key={id} id={id} />)
          ) : (
            <p>All tickets cleared.</p>
          )}
        </section>
      </div>
      <section className="panel">
        <div className="line">
          <h2>Recent activity</h2>
          <button className="link" onClick={() => go('progress')}>
            My progress <ArrowRight size={15} />
          </button>
        </div>
        {data.activity.slice(0, 4).map((a, i) => (
          <div key={i} className="listrow">
            <History size={18} />
            {a.text}
            <small className="ml-auto">{new Date(a.date).toLocaleString()}</small>
          </div>
        ))}
        {!data.activity.length && <p>Your first lab session will appear here.</p>}
      </section>
    </div>
  )
}
function objectivesFor(id, data) {
  const session = Object.values(data.sessions).find((s) => s.w.lab === id)
  return session
    ? objectives(session.w).filter((row) => row[1]).length +
        ' of ' +
        objectives(session.w).length +
        ' objectives'
    : labs[id][4] + ' min'
}
export function Library({ exams }) {
  const { choose, start, data, config, catalog } = useLab()
  return (
    <>
      <Header
        title={exams ? 'Practical assessments' : 'Learning paths'}
        sub={
          exams
            ? 'Complete all objectives without hints. Passing score is ' + config.pass + '%.'
            : 'Choose a guided walkthrough, independent practice or timed assessment.'
        }
      />
      <div className="cards">
        {Object.entries(labs)
          .filter(([id]) => !config.disabled.includes(id))
          .map(([id, lab]) => (
            <article className="panel stack" key={id}>
              <div className="line">
                <Badge id={id} />
                <span className="muted">{lab[0]}</span>
              </div>
              <h3>{catalog.find((l) => l.lab_id === id)?.objective || lab[1]}</h3>
              <p className="flex-1">{catalog.find((l) => l.lab_id === id)?.instructions || lab[2]}</p>
              <Meta id={id} />
              <Progress value={getProgress(data, id)} />
              <Button
                onClick={() =>
                  exams ? start(id, 'Assessment') : id === 'desk' ? choose(id, 'dns') : choose(id)
                }
              >
                {exams
                  ? data.sessions[labKey(id, 'Assessment')] &&
                    !data.sessions[labKey(id, 'Assessment')].result
                    ? 'Resume assessment'
                    : 'Start assessment'
                  : 'Open lab'}
                <ArrowRight size={15} />
              </Button>
            </article>
          ))}
      </div>
    </>
  )
}
export function Queue() {
  const { data, choose, config } = useLab(),
    [q, set] = useState(''),
    [filter, status] = useState('All')
  const list = Object.entries(tickets)
    .filter(
      ([id, t]) =>
        (!data.inbox || data.inbox[id]) &&
        !config.retired.includes(id) &&
        [...t.slice(0, 7), ticketNo(id)].join(' ').toLowerCase().includes(q.toLowerCase()),
    )
    .map(([id, t]) => {
      const s = data.sessions[labKey('desk', 'Guided', id)]?.w.support
      return {
        id,
        t,
        s,
        created: s?.created || Date.parse(data.inbox?.[id]?.created_at) || data.created,
        clock: sla(id, s, Date.parse(data.inbox?.[id]?.created_at) || data.created),
        state:
          !s && data.inbox?.[id]
            ? data.inbox[id].status
            : s?.closed
              ? 'Closed'
              : s?.escalated
                ? 'Escalated'
                : s?.claimed
                  ? 'In progress'
                  : 'Open',
      }
    })
    .filter((item) => filter === 'All' || item.state === filter)
  return (
    <>
      <Header
        title="Support tickets"
        sub="Select a request to investigate. Queue status follows guided sessions."
      />
      <section className="panel stack">
        <div className="line">
          <input
            placeholder="Search by number, issue or requester"
            value={q}
            onChange={(e) => set(e.target.value)}
          />
          <select aria-label="Filter tickets" value={filter} onChange={(e) => status(e.target.value)}>
            {['All', 'Open', 'In progress', 'Escalated', 'Closed'].map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        </div>
        <div className="overflow-x-auto">
          <table>
            <thead>
              <tr>
                {[
                  'Ticket',
                  'Issue',
                  'Requester',
                  'Priority',
                  'Severity',
                  'Assignee',
                  'Status',
                  'Resolution SLA',
                  'Created',
                ].map((k) => (
                  <th key={k}>{k}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {list.map(({ id, t, s, state, created, clock }) => (
                <tr key={id} onClick={() => choose('desk', id)}>
                  <td>
                    <button className="link">#{ticketNo(id)}</button>
                  </td>
                  <td>
                    <strong>{t[0]}</strong>
                    <small>{s?.category || t[5]}</small>
                  </td>
                  <td>
                    {t[1]}
                    <small>{t[2]}</small>
                  </td>
                  <td>
                    <span className={'pill ' + (s?.triage || t[3])}>{s?.triage || t[3]}</span>
                  </td>
                  <td>{t[4]}</td>
                  <td>{s?.escalated ? 'Tier 2' : s?.claimed ? data.name : 'Unassigned'}</td>
                  <td>{state}</td>
                  <td
                    title={new Date(clock.deadline).toLocaleString()}
                    className={clock.late ? 'text-red-700' : ''}
                  >
                    {clock.label}
                  </td>
                  <td>{new Date(created).toLocaleDateString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {!list.length && <p>No matching requests.</p>}
        </div>
      </section>
    </>
  )
}
