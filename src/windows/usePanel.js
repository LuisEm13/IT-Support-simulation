import { useLab } from '../ui'

// Persist console navigation alongside the attempt. Passwords and form input
// are never copied by this hook.
export function usePanel(name, initial) {
  const { session, update } = useLab(),
    id = session.w.device,
    key = session.key
  const view = session.panels?.[id]?.[name] ?? initial
  return [
    view,
    (value) =>
      update((data) => {
        const record = key.startsWith('office-') ? data.offices[session.mode] : data.sessions[key]
        const panels = (record.panels ??= {})
        const app = (panels[id] ??= {})
        app[name] = typeof value === 'function' ? value(app[name] ?? initial) : value
      }),
  ]
}
