import { sla } from './engine/desk'
import React, { useState, useEffect } from 'react'
import { useLab, Button } from './ui'
import { tickets, ticketNo } from './engine/catalog'
import { Attachments } from './PrivateFiles'
import { Monitor } from 'lucide-react'
import { investigated, solved } from './engine/world'
export function Timeline({ w }) {
  return (
    <div className="journal">
      {(w.support.timeline || []).map((row, i) => (
        <div key={i}>
          <small>{new Date(row.time).toLocaleTimeString()}</small>
          {row.msg}
        </div>
      ))}
      <div>Ticket received from {tickets[w.ticket][1]}</div>
    </div>
  )
}
export function Incident({ remote }) {
  const { data, session, dispatch, go, user } = useLab(),
    { w } = session,
    id = w.ticket,
    s = w.support,
    t = tickets[id]
  const [tab, set] = useState('Conversation'),
    [q, type] = useState(''),
    [notes, edit] = useState('')
  const [now, tick] = useState(Date.now())
  useEffect(() => {
    const t = setInterval(() => tick(Date.now()), 30000)
    return () => clearInterval(t)
  }, [])
  const target = sla(id, s, session.started, now)
  const details = {
    Requester: t[1],
    Department: t[2],
    Category: t[5],
    Severity: t[4],
    Assignment: s.escalated ? 'Tier 2' : s.claimed ? data.name : 'Unassigned',
    'Affected asset': w.nodes.PC01.host,
    'Resolution SLA': target.label,
    Due: new Date(target.deadline).toLocaleString(),
    Created: new Date(s.created || session.started).toLocaleString(),
    Platform: w.nodes.PC01.os,
    'IP address': w.nodes.PC01.ip,
  }
  return (
    <div className="incident">
      <div className="ticketcrumb">
        <button onClick={() => go('desk')}>Service desk</button>　/　Incidents　/　{ticketNo(id)}
      </div>
      <div className="incidentheading">
        <div>
          <small>
            {ticketNo(id)}　·　{s.triage || t[3]} priority
          </small>
          <h2>{t[0]}</h2>
        </div>
        <div>
          {!s.claimed || s.escalated ? (
            <Button onClick={() => dispatch('claim')}>{s.escalated ? 'Reclaim' : 'Claim ticket'}</Button>
          ) : (
            <Button kind="light" onClick={remote}>
              <Monitor size={15} />
              Remote workspace
            </Button>
          )}
        </div>
      </div>
      <div className="incidentbody">
        <aside>
          <h3>Incident details</h3>
          <span className="pill">
            {s.closed ? 'Closed' : s.escalated ? 'Escalated' : s.claimed ? 'In progress' : 'Open'}
          </span>
          {Object.entries(details).map(([k, v]) => (
            <div key={k}>
              <small>{k}</small>
              <b>{v}</b>
            </div>
          ))}
          <label>
            Triage priority
            <select
              aria-label="Incident priority"
              value={s.triage}
              disabled={s.closed}
              onChange={(e) => dispatch('triage', { value: e.target.value })}
            >
              <option value="">Choose priority</option>
              {['Critical', 'High', 'Medium', 'Low'].map((k) => (
                <option key={k}>{k}</option>
              ))}
            </select>
          </label>
        </aside>
        <section>
          <div className="casetabs">
            {['Conversation', 'Work notes', 'Activity', 'Resolution'].map((k) => (
              <button key={k} onClick={() => set(k)} className={tab === k ? 'selected' : ''}>
                {k}
              </button>
            ))}
          </div>
          {tab === 'Conversation' && (
            <>
              <div className="thread">
                <div>
                  <b>{t[1]}</b>
                  <p>{t[6]}</p>
                </div>
                {s.chat.map(([a, b], i) => (
                  <React.Fragment key={i}>
                    <div className="reply">
                      <b>{data.name}</b>
                      <p>{a}</p>
                    </div>
                    <div>
                      <b>{t[1]}</b>
                      <p>{b}</p>
                    </div>
                  </React.Fragment>
                ))}
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  dispatch('chat', { value: q })
                  type('')
                }}
              >
                <textarea
                  aria-label="Reply to requester"
                  disabled={!s.claimed || s.closed}
                  value={q}
                  onChange={(e) => type(e.target.value)}
                  placeholder={s.claimed ? 'Reply to ' + t[1] + '…' : 'Claim the ticket to reply'}
                />
                <Button disabled={!q.trim() || s.closed}>Send reply</Button>
              </form>
            </>
          )}
          {tab === 'Work notes' && (
            <>
              <h3>Internal work notes</h3>
              {user && <Attachments key={session.started} />}
              <p className="whitespace-pre-wrap">{s.notes || 'No notes recorded.'}</p>
              <textarea
                aria-label="New work note"
                value={notes}
                placeholder="Describe the diagnosis, actions and verification…"
                onChange={(e) => edit(e.target.value)}
              />
              <Button
                disabled={!s.claimed || !notes.trim() || s.closed}
                onClick={() => {
                  dispatch('ticketNote', { value: notes })
                  edit('')
                }}
              >
                Add work note
              </Button>
            </>
          )}
          {tab === 'Activity' && <Timeline w={w} />}
          {tab === 'Resolution' && (
            <>
              <h3>{s.closed ? 'Resolution record' : 'Closure checklist'}</h3>
              {s.resolution && (
                <p>
                  {s.resolution.diagnosis} · {new Date(s.resolution.time).toLocaleString()} · SLA{' '}
                  {target.label}
                </p>
              )}
              {[
                ['Diagnostic checks completed', investigated(w)],
                ['Service restored and tested', solved(w)],
                ['Customer confirmed', s.confirmed],
                ['Work documented', s.notes.trim().length >= 25],
              ].map(([k, v]) => (
                <div key={k}>
                  {v ? '✓' : '○'}　{k}
                </div>
              ))}
              <label>
                Root cause
                <select
                  aria-label="Root cause"
                  value={s.cause}
                  disabled={!s.claimed || s.closed}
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
              <p>{s.notes}</p>
              <div className="line">
                <Button
                  kind="light"
                  disabled={!s.claimed || s.closed || s.escalated}
                  onClick={() => dispatch('escalate')}
                >
                  Escalate to Tier 2
                </Button>
                <Button disabled={!s.claimed || s.closed} onClick={() => dispatch('close')}>
                  {s.closed ? 'Closed' : 'Close ticket'}
                </Button>
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  )
}
