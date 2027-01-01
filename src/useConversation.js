import { useEffect, useRef, useState } from 'react'
import { db } from './cloud'
import { sessionId } from './checkpoint'
import { interpret } from './engine/intent'
import { useProvider, generateReply, deliver, modes } from './engine/delivery'

// Serialize a conversation per attempt. Other open tickets can keep working.
export function useConversation({ user, update, flush, data }, session, dispatch) {
  const [outbox, setOutbox] = useState([])
  const locks = useRef(new Map())
  const owner = user?.id
  const mode = data.conversationMode || modes[0]
  const sid = session && sessionId(session)
  const current = session?.w.support
  const pending = outbox.find((turn) => turn.sid === sid && turn.owner === owner)?.id
  function send(message) {
    const value = message.trim()
    if (
      !value ||
      value.length > 600 ||
      locks.current.has(sid) ||
      !current?.claimed ||
      current.closed ||
      current.escalated ||
      session.result
    )
      return false
    const ai = useProvider(mode, user, interpret(value, current.chat.at(-1)?.[2]), navigator.onLine)
    const turn = { sid, key: session.key, owner, id: crypto.randomUUID(), ai }
    locks.current.set(sid, turn)
    dispatch('chat', { value, id: turn.id, ai })
    setOutbox((queue) => [...queue, turn])
    return true
  }
  useEffect(() => {
    const active = locks.current
    return () => {
      active.clear()
    }
  }, [owner])
  // Flush only after React commits the question and the fallback together.
  // A refresh mid-request can always show that saved response.
  useEffect(() => {
    const active = locks.current
    for (const turn of outbox) {
      if (turn.owner !== owner) {
        setOutbox((queue) => queue.filter((item) => item !== turn))
        continue
      }
      if (active.get(turn.sid) !== turn) continue
      const token = Symbol()
      active.set(turn.sid, token)
      const row = data.sessions[turn.key]?.w.support.chat.at(-1)
      const delay = Math.min(1650, 420 + (row?.[1].length || 0) * 8)
      async function complete() {
        const [text] = await Promise.all([
          turn.ai
            ? generateReply({
                sid: turn.sid,
                id: turn.id,
                flush,
                invoke: (...args) => db.functions.invoke(...args),
              })
            : null,
          new Promise((resolve) => setTimeout(resolve, delay)),
        ])
        if (active.get(turn.sid) !== token) return
        update((next) => deliver(next.sessions[turn.key], turn.sid, turn.id, text, turn.ai))
        active.delete(turn.sid)
        setOutbox((queue) => queue.filter((item) => item !== turn))
      }
      void complete()
    }
  }, [outbox, owner])
  return {
    send,
    pending,
    busy: !!pending,
    mode,
    choose: (value) =>
      update((next) => {
        next.conversationMode = value
      }),
  }
}
