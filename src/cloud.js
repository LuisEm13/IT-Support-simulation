import { restoreDevices } from './engine/office'
import { createClient } from '@supabase/supabase-js'
import { useState, useEffect, useRef } from 'react'
import { defaults, labs } from './engine/catalog'
import { projectFetch, projectUrl } from './project'
import { checkpoint, payload } from './checkpoint'
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY
export const db =
  import.meta.env.MODE === 'offline'
    ? null
    : createClient(projectUrl, key, {
        auth: { detectSessionInUrl: true },
        global: { fetch: projectFetch },
      })
const initial = () => ({
  name: 'Technician',
  created: Date.now(),
  sessions: {},
  results: [],
  activity: [],
  certs: [],
  preference: 'Guided',
})
const local = (id) => 'labdesk.v1.' + (id || 'guest')
const read = (id) => {
  try {
    return restoreDevices(JSON.parse(localStorage.getItem(local(id))) || initial())
  } catch {
    return initial()
  }
}
const cache = (id, data) => {
  try {
    localStorage.setItem(
      local(id),
      JSON.stringify({ ...checkpoint(data), certs: data.certs || [], awards: data.awards }),
    )
    return true
  } catch {
    return false
  }
}
const browser = crypto.randomUUID()
const check = ({ data, error }) => {
  if (error) throw error
  return data
}
async function records(id) {
  const [certs, awards, results] = await Promise.all([
    db.from('certificates').select('id,name,title,issued_at,attempt,revoked').eq('user_id', id),
    db.from('user_achievements').select('award').eq('user_id', id),
    db.from('lab_results').select('id,lab,score,passed').eq('user_id', id),
  ]).then((rows) => rows.map(check))
  const byId = new Map(results.map((x) => [x.id, x]))
  return {
    awards: awards.map((a) => a.award),
    certs: certs
      .filter((c) => !c.revoked && byId.get(c.attempt)?.passed)
      .map((c) => ({ ...c, lab: byId.get(c.attempt).lab, date: Date.parse(c.issued_at) })),
    byId,
  }
}
function withRecords(data, info) {
  return {
    ...data,
    awards: info.awards,
    certs: info.certs,
    results: data.results.map((r) => {
      const actual = info.byId.get(r.key)
      return actual ? { ...r, score: actual.score, passed: actual.passed } : r
    }),
  }
}
async function restore(id) {
  const [saved, profile, prefs, settings, content, ticketRows] = await Promise.all([
    db.from('lab_progress').select('state,revision').eq('user_id', id).maybeSingle(),
    db.from('profiles').select('display_name,is_admin,suspended,created_at').eq('id', id).single(),
    db.from('user_preferences').select('default_mode,avatar_path').eq('user_id', id).maybeSingle(),
    db.from('lab_settings').select('config').eq('id', 1).maybeSingle(),
    db.from('lessons').select('lab_id,objective,instructions'),
    db
      .from('tickets')
      .select('scenario,session_id,created_at,status,priority')
      .eq('user_id', id)
      .order('created_at', { ascending: true }),
  ])
  const person = check(profile)
  if (person.suspended) return { person }
  const row = check(saved),
    p = check(prefs),
    catalog = check(content)
  if (!p || !catalog.length) throw Error('Missing user profile or training content')
  const data = (row?.state && restoreDevices(row.state)) || {
      ...initial(),
      created: Date.parse(person.created_at),
    },
    cfg = check(settings)?.config || defaults
  const hidden = Object.keys(labs).filter((k) => !catalog.some((l) => l.lab_id === k))
  const info = await records(id)
  const inbox = Object.fromEntries(
    check(ticketRows)
      .filter((t) => /^(queue-|desk-Guided-)/.test(t.session_id))
      .map((t) => [t.scenario, t]),
  )
  return {
    person,
    catalog,
    config: { ...cfg, disabled: [...new Set([...(cfg.disabled || []), ...hidden])] },
    revision: row?.revision ?? null,
    data: withRecords(
      { ...data, inbox, name: person.display_name, preference: p.default_mode, avatar: p.avatar_path },
      info,
    ),
  }
}
export function useStore() {
  const [data, set] = useState(() => read()),
    [user, identify] = useState(null),
    [recovering, setRecovering] = useState(false),
    [ready, load] = useState(!db),
    [status, sync] = useState('Local autosave'),
    [admin, authorize] = useState(false),
    [config, configure] = useState(defaults),
    [blocked, block] = useState(false),
    [catalog, lessons] = useState([]),
    [retry, retryNow] = useState(0)
  const current = useRef(),
    writes = useRef(Promise.resolve()),
    latest = useRef(data)
  latest.current = data
  useEffect(() => {
    if (!db) return
    let alive = true
    const sub = db.auth.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY') setRecovering(true)
      if (!session) setRecovering(false)
      const account = session?.user,
        id = account?.id || null
      if (current.current?.id === id) return
      const ctx = { id, connected: false, revision: null, lastSaved: null }
      current.current = ctx
      authorize(false)
      configure(defaults)
      lessons([])
      block(false)
      identify(account)
      load(false)
      if (!id) {
        set(read())
        sync('Local autosave')
        load(true)
        return
      }
      setTimeout(async () => {
        try {
          const row = await restore(id)
          if (!alive || current.current !== ctx) return
          block(row.person.suspended)
          if (row.person.suspended) {
            set(initial())
            return
          }
          authorize(row.person.is_admin === true)
          configure(row.config)
          lessons(row.catalog)
          ctx.revision = row.revision
          ctx.connected = true
          const draft = read(id)
          if (draft.pending && draft.baseRevision === row.revision) {
            const { pending, baseRevision, ...localData } = draft
            set({ ...localData, inbox: row.data.inbox, certs: row.data.certs, awards: row.data.awards })
          } else {
            ctx.lastSaved = row.data.updated || 0
            set(row.data)
            if (draft.pending && draft.baseRevision !== row.revision) {
              try {
                localStorage.setItem(local(id) + '.conflict', JSON.stringify(draft))
              } catch {}
              sync('Cloud version restored · Local draft conflicted')
              return
            }
          }
          sync('Cloud sync on')
        } catch {
          if (alive && current.current === ctx) {
            set(read(id))
            sync('Local only · Cloud load failed. Reload to reconnect.')
          }
        } finally {
          if (alive && current.current === ctx) load(true)
        }
      }, 0)
    })
    return () => {
      alive = false
      sub.data.subscription.unsubscribe()
    }
  }, [])
  function flush() {
    const ctx = current.current,
      id = user?.id,
      record = latest.current
    if (!id || ctx?.id !== id || !ctx.connected || !ready || blocked) return Promise.resolve(false)
    const stamp = record.updated || 0
    const task = writes.current
      .then(async () => {
        if (ctx !== current.current || !ctx.connected) return false
        if (ctx.lastSaved === stamp && ctx.reportPending !== true) return true
        if (ctx.lastSaved !== stamp) {
          const response = await db.rpc('lab_save', payload(record, ctx.revision, browser))
          if (ctx !== current.current) return false
          if (response.error?.code === '40001') {
            ctx.connected = false
            sync('Sync failed · Newer cloud checkpoint. Reload to reconcile.')
            return false
          }
          ctx.revision = check(response)
          ctx.lastSaved = stamp
          const fresh = latest.current
          cache(id, { ...fresh, pending: (fresh.updated || 0) !== stamp, baseRevision: ctx.revision })
        }
        if (record.results.length !== ctx.results || !ctx.hasSession || ctx.reportPending) {
          ctx.reportPending = true
          const info = await records(id)
          if (ctx !== current.current) return false
          ctx.reportPending = false
          ctx.results = record.results.length
          ctx.hasSession = true
          set((prev) => withRecords(prev, info))
        }
        if ((latest.current.updated || 0) === stamp) sync('Synced with Supabase')
        return true
      })
      .catch(() => {
        if (ctx === current.current) sync('Sync failed · Saved on this device. Retry from profile.')
        return false
      })
    writes.current = task
    return task
  }
  useEffect(() => {
    if (!ready || blocked) return
    const id = user?.id,
      ctx = current.current
    if (!id) {
      if (!cache(null, data)) sync('Browser storage full')
      return
    }
    if (ctx?.id !== id) return
    if (!ctx.connected) {
      if (!cache(id, { ...data, pending: true, baseRevision: ctx.revision }))
        sync('Browser storage full')
      return
    }
    if (!ctx.reportPending && ctx.lastSaved === (data.updated || 0)) {
      cache(id, data)
      return
    }
    if (!cache(id, { ...data, pending: true, baseRevision: ctx.revision })) sync('Browser storage full')
    else sync('Saving…')
    const timer = setTimeout(flush, 750)
    const onHidden = () => {
      if (document.visibilityState === 'hidden') void flush()
    }
    document.addEventListener('visibilitychange', onHidden)
    return () => {
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', onHidden)
    }
  }, [data, ready, blocked, user, retry])
  const update = (fn) =>
    set((prev) => {
      const next = structuredClone(prev)
      fn(next)
      next.updated = Math.max(Date.now(), (prev.updated || 0) + 1)
      return next
    })
  async function signOut() {
    await flush()
    const { error } = await db.auth.signOut({ scope: 'local' })
    if (error) sync('Sign out failed · Try again')
  }
  return {
    data,
    update,
    user,
    ready,
    status,
    admin,
    config,
    configure,
    blocked,
    catalog,
    flush,
    signOut,
    recovering,
    finishRecovery: () => setRecovering(false),
    retrySave: () => retryNow((n) => n + 1),
  }
}
