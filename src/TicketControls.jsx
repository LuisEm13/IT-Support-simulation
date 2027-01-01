import React, { useState, useEffect, useRef } from 'react'
import { Volume2, Send } from 'lucide-react'
import { useLab, Button } from './ui'
import { tickets } from './engine/catalog'
import {
  categories,
  classification,
  impacts,
  urgencies,
  priorities,
  triageHint,
  statusOf,
  closureHint,
} from './engine/desk'
import { modes } from './engine/delivery'

export function Triage({ compact = false }) {
  const {
    session: { w },
    dispatch,
  } = useLab()
  const s = w.support,
    c = classification(w.ticket, s),
    hint = triageHint(w.ticket, s)
  return (
    <div className="triage-fields">
      {Object.entries({
        category: categories,
        impact: impacts,
        urgency: urgencies,
        priority: priorities,
      }).map(([field, choices]) => (
        <label key={field}>
          {field[0].toUpperCase() + field.slice(1)}
          <select
            value={c[field]}
            disabled={s.closed || s.escalated}
            aria-label={
              field === 'priority'
                ? compact
                  ? 'Triage priority'
                  : 'Incident priority'
                : (compact ? 'Panel ' : 'Incident ') + field
            }
            onChange={(e) =>
              dispatch(field === 'priority' ? 'triage' : 'classify', { field, value: e.target.value })
            }
          >
            {choices.map((option) => (
              <option key={option}>{option}</option>
            ))}
          </select>
        </label>
      ))}
      <small role="status" className={s.claimed && hint ? 'needs-review' : ''}>
        {hint || (s.closed ? 'Closed' : 'Priority confirmed · ' + c.priority)}
      </small>
    </div>
  )
}

export function Conversation({ compact = false }) {
  const {
    session: { w },
    data,
    user,
    conversation: { send, pending, busy, mode, choose },
  } = useLab()
  const [q, set] = useState('')
  const s = w.support,
    t = tickets[w.ticket],
    ref = useRef(null)
  const disabled = !s.claimed || s.closed || s.escalated
  const name = t[1].split(' ')[0]
  useEffect(() => {
    const el = ref.current
    if (el) el.scrollTop = el.scrollHeight
  }, [s.chat.length, pending])
  function submit(e) {
    e.preventDefault()
    if (send(q)) set('')
  }
  const input = {
    value: q,
    onChange: (e) => set(e.target.value),
    maxLength: 600,
    disabled,
    placeholder: s.closed
      ? 'Reopen to reply'
      : s.escalated
        ? 'Reclaim to reply'
        : !s.claimed
          ? 'Claim the ticket to reply'
          : compact
            ? 'Ask the requester…'
            : 'Reply to ' + t[1] + '…',
  }
  return (
    <div className={'conversation' + (compact ? ' mini' : '')}>
      <div className="chat-tools">
        <small>
          <i className={'lamp ' + (disabled ? '' : 'online')} />{' '}
          {disabled ? statusOf(s) : pending ? 'Typing…' : 'Available'}
        </small>
        <select
          aria-label={compact ? 'Panel conversation mode' : 'Conversation mode'}
          value={mode}
          disabled={busy}
          onChange={(e) => choose(e.target.value)}
        >
          {modes.map((m) => (
            <option key={m}>{m}</option>
          ))}
        </select>
      </div>
      {mode !== 'Rule-based' && (
        <small>
          {user
            ? 'AI can rephrase replies. Use fictional details only.'
            : 'Guest chats use local rules. Sign in for AI when available.'}
        </small>
      )}
      <div
        ref={ref}
        className="thread"
        role="log"
        aria-label={compact ? 'Ticket panel conversation' : 'Customer conversation'}
        aria-live="polite"
      >
        <div>
          <b>{t[1]}</b>
          <p>{t[6]}</p>
        </div>
        {s.chat.map(([a, b, m], i) => {
          const waiting = !!pending && pending === m?.id
          return (
            <React.Fragment key={m?.id || i}>
              <div className="reply">
                <b>{data.name}</b>
                <p>{a}</p>
                <small>{waiting ? 'Sent' : 'Delivered'}</small>
              </div>
              {waiting ? (
                <div className="typing" role="status">
                  {name} is typing<span aria-hidden="true">•••</span>
                </div>
              ) : (
                <div>
                  <b>{t[1]}</b>
                  <p>{b}</p>
                  <div className="chat-tools">
                    <small>
                      {m?.time
                        ? new Date(m.time).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          }) + ' · '
                        : ''}
                      {m?.source || 'Rules'}
                    </small>
                    {'speechSynthesis' in window && (
                      <button
                        aria-label="Read customer reply aloud"
                        onClick={() => {
                          speechSynthesis.cancel()
                          const speech = new SpeechSynthesisUtterance(b)
                          speech.lang = m?.language === 'English' ? 'en-US' : 'fil-PH'
                          speechSynthesis.speak(speech)
                        }}
                      >
                        <Volume2 size={15} />
                      </button>
                    )}
                  </div>
                </div>
              )}
            </React.Fragment>
          )
        })}
      </div>
      <form onSubmit={submit}>
        {compact ? (
          <input {...input} aria-label="Ask the requester" />
        ) : (
          <textarea
            {...input}
            aria-label="Reply to requester"
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault()
                if (!disabled && !busy) submit(e)
              }
            }}
          />
        )}
        <Button
          aria-label={compact ? 'Send question' : 'Send reply'}
          disabled={!q.trim() || disabled || busy}
        >
          <Send size={15} />
          {!compact && 'Send reply'}
        </Button>
      </form>
    </div>
  )
}
export function ResolutionControls({ compact = false }) {
  const {
      session: { w },
      dispatch,
      conversation,
    } = useLab(),
    s = w.support
  if (s.closed)
    return (
      <Button kind="light" onClick={() => dispatch('reopen')}>
        Reopen ticket
      </Button>
    )
  if (!s.claimed || s.escalated)
    return <Button onClick={() => dispatch('claim')}>{s.escalated ? 'Reclaim' : 'Claim ticket'}</Button>
  const hint = closureHint(w)
  return (
    <>
      <label>
        Resolution summary
        <textarea
          placeholder="Leave blank to use the work notes"
          aria-label={compact ? 'Panel resolution summary' : 'Resolution summary'}
          maxLength={2000}
          value={s.resolutionNote || ''}
          onChange={(e) => dispatch('resolutionNote', { value: e.target.value })}
        />
      </label>
      <small role="status">
        {hint || 'Ready to close. The summary is saved in the resolution record.'}
      </small>
      <div className="flex flex-wrap gap-2">
        <Button kind="light" disabled={!!conversation.pending} onClick={() => dispatch('escalate')}>
          {compact ? 'Escalate' : 'Escalate to Tier 2'}
        </Button>
        <Button disabled={!!hint || !!conversation.pending} onClick={() => dispatch('close')}>
          Close ticket
        </Button>
      </div>
    </>
  )
}
