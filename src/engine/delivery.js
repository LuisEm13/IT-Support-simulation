export const modes = ['Automatic hybrid', 'AI mode', 'Rule-based']
export function useProvider(mode, user, intent, online = true) {
  return (
    !!user &&
    online &&
    mode !== 'Rule-based' &&
    !intent.rude &&
    !intent.requestSecret &&
    (mode === 'AI mode' ||
      intent.follow ||
      intent.topics.length > 1 ||
      !['greeting', 'thanks', 'empathy', 'verify'].includes(intent.topics[0]))
  )
}
export async function generateReply({ invoke, sid, id, flush, timeout = 12000 }) {
  const control = new AbortController()
  let timer
  try {
    return await Promise.race([
      (async () => {
        if (!(await flush()) || control.signal.aborted) return null
        const { data, error } = await invoke('lab-customer', {
          body: { sid, id },
          signal: control.signal,
        })
        const reply = data?.reply
        if (
          error ||
          data?.id !== id ||
          typeof reply !== 'string' ||
          reply.length > 640 ||
          /[<>]/.test(reply)
        )
          return null
        return reply.trim() || null
      })(),
      new Promise((resolve) => {
        timer = setTimeout(() => {
          control.abort()
          resolve(null)
        }, timeout)
      }),
    ])
  } catch {
    return null
  } finally {
    clearTimeout(timer)
  }
}
export function deliver(session, sid, id, text, ai) {
  if (!session || session.key + '-' + session.started !== sid || session.result) return false
  const s = session.w.support
  const row = s.chat.at(-1)
  if (!row || row[2]?.id !== id || row[2].delivered) return false
  if (text && s.aiTurn?.id === id && !s.closed) {
    row[1] = text
    row[2].source = 'AI'
  } else if (ai) row[2].source = 'Rules · AI unavailable'
  row[2].delivered = true
  delete s.aiTurn
  return true
}
