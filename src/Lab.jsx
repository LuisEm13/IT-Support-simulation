import React, { useState, useEffect } from 'react'
import { Timer, ArrowRight } from 'lucide-react'
import { Triage, Conversation, ResolutionControls } from './TicketControls'
import { statusOf } from './engine/desk'
import { Performance } from './Performance'
import { useLab, Button, Progress } from './ui'
import { labs, tickets, ticketNo } from './engine/catalog'

export function Clock() {
  const { session, finish } = useLab(),
    [now, tick] = useState(Date.now())
  const seconds = Math.max(0, Math.ceil((session.started + labs[session.w.lab][4] * 60000 - now) / 1000))
  useEffect(() => {
    const timer = setInterval(() => tick(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [])
  useEffect(() => {
    if (!seconds) finish(true)
  }, [seconds])
  return (
    <span className="timer">
      <Timer size={16} />
      {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, '0')}
    </span>
  )
}
export function Result() {
  const { session, start, go, data } = useLab(),
    { result: r, w } = session
  const next = Object.keys(labs).find((k) => !data.results.some((x) => x.id === k && x.passed))
  return (
    <div className="panel stack max-w-xl mx-auto">
      <h2>
        {r.passed ? 'Lab passed' : r.timedOut ? 'Time is up' : 'Needs more practice'} · {r.score}%
      </h2>
      <Progress value={r.score} />
      {r.elapsed !== undefined && (
        <p>
          Time taken · {Math.floor(r.elapsed / 60)} min {r.elapsed % 60} sec
        </p>
      )}
      <h3>{labs[w.lab][1]}</h3>
      <p>
        {session.mode} · {r.errors.length} mistakes ·{' '}
        {r.threshold ? 'Pass mark ' + r.threshold + '%' : 'All objectives required'}
      </p>
      <Performance result={r} />
      {r.checks && (
        <details>
          <summary>
            Procedure report · {r.checks.filter((c) => c.done).length} of {r.checks.length} verified
          </summary>
          {r.checks.map((c) => (
            <p key={c.name}>
              {c.done ? '✓' : '○'} {c.name}
            </p>
          ))}
        </details>
      )}
      {r.missing.length > 0 && (
        <>
          <strong>Review these objectives</strong>
          {r.missing.map((x) => (
            <p key={x}>{x}</p>
          ))}
        </>
      )}
      {r.errors.length > 0 && (
        <>
          <strong>What to improve</strong>
          {[...new Set(r.errors)].map((x) => (
            <p key={x}>{x}</p>
          ))}
        </>
      )}
      {r.passed && session.mode === 'Assessment' && (
        <Button onClick={() => go('certs')}>View certificate</Button>
      )}
      {r.passed && next && (
        <Button onClick={() => start(next)}>
          Next · {labs[next][0]} <ArrowRight size={16} />
        </Button>
      )}
      <Button kind="light" onClick={() => start(w.lab, session.mode, w.ticket, true)}>
        Try again
      </Button>
      <button className="link" onClick={() => go('dashboard')}>
        Back to dashboard
      </button>
    </div>
  )
}
export function Ticket() {
  const {
    session: { w },
    dispatch,
    data,
  } = useLab()
  const s = w.support,
    t = tickets[w.ticket]
  return (
    <>
      <div>
        <strong>
          #{ticketNo(w.ticket)} · {t[1]}
        </strong>
        <small>
          {t[2]} · {s.triage || t[3]} priority · {statusOf(s)}
        </small>
        <small>
          {new Date(s.created || data.created).toLocaleDateString()} ·{' '}
          {s.escalated ? 'Tier 2' : s.claimed ? data.name : 'Unassigned'}
        </small>
      </div>
      <Triage compact />
      <Conversation compact />
      {s.claimed && (
        <>
          <label>
            Root cause
            <select
              aria-label="Panel root cause"
              value={s.cause}
              disabled={s.closed || s.escalated}
              onChange={(e) => dispatch('cause', { value: e.target.value })}
            >
              <option value="">Select root cause</option>
              {Object.values(tickets)
                .map((r) => r[7])
                .sort()
                .map((v) => (
                  <option key={v}>{v}</option>
                ))}
            </select>
          </label>
          <label>
            Internal work notes
            <textarea
              placeholder="Work notes and verification…"
              disabled={s.closed || s.escalated}
              value={s.notes}
              onChange={(e) => dispatch('notes', { value: e.target.value })}
            />
          </label>
        </>
      )}
      <ResolutionControls compact />
    </>
  )
}
