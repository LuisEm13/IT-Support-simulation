import React, { useState, useEffect, lazy, Suspense } from 'react'
import { createRoot } from 'react-dom/client'
import { PanelLeft, Search, Bell, ChevronDown, ArrowRight, LogOut, X } from 'lucide-react'
import { useStore, db } from './cloud'
import { track } from './checkpoint'
import { Context, useLab, Modal, Button, Loading, Icon, names, Launch, labKey } from './ui'
import { labs, tickets } from './engine/catalog'
import { act } from './engine/world'
import { office, currentSession, startWorld, commitWorld } from './engine/office'
import './workplace.css'
import { grade, objectives } from './engine/grading'
import { useConversation } from './useConversation'
import { Home, Library, Queue } from './Home'
import { Account, Verify } from './Account'
import { Login } from './Login'
import '@fontsource-variable/inter/index.css'
import './style.css'
import './station.css'
import './windows/apps.css'
import './bench.css'
import './login.css'
import './incident.css'
const Lab = lazy(() => import('./Workspace'))
const Records = lazy(() => import('./Records'))
const Admin = lazy(() => import('./Admin'))
const groups = [
  ['Workspace', ['dashboard', 'paths', 'virtual', 'desk']],
  [
    'Laboratories',
    [
      'hardware',
      'teardown',
      'cable',
      'installation',
      'os',
      'network',
      'server',
      'ad',
      'security',
      'topology',
    ],
  ],
  ['Learning', ['assess', 'certs', 'progress']],
]
const uid = () => crypto.randomUUID()
const guestKey = 'labdesk.guest-session'
function guestSession() {
  try {
    return sessionStorage.getItem(guestKey) === 'active'
  } catch {
    return false
  }
}
function log(data, text) {
  data.activity.unshift({ text, date: Date.now() })
  data.activity = data.activity.slice(0, 150)
}
function App() {
  const store = useStore(),
    { data, update, ready, user, admin, blocked, config } = store
  const [page, show] = useState(location.hash.startsWith('#verify/') ? 'verify' : 'entry'),
    [guest, setGuest] = useState(guestSession),
    [dialog, open] = useState(''),
    [active, select] = useState(''),
    [launch, offer] = useState(null),
    [mobile, menu] = useState(false),
    [compact, toggle] = useState(false),
    [toast, say] = useState('')
  const needsLogin = db && !user && !guest && page !== 'verify'
  const accessPage = needsLogin || store.recovering
  function guestMode(enabled) {
    setGuest(enabled)
    try {
      if (enabled) sessionStorage.setItem(guestKey, 'active')
      else sessionStorage.removeItem(guestKey)
    } catch {
      // A guest can still work until the tab reloads if storage is unavailable.
    }
  }
  const session = currentSession(data, active)
  const lab = page === 'session' && session
  const conversation = useConversation(store, session, dispatch)
  const remaining = Object.keys(tickets).filter(
    (id) =>
      (!data.inbox || data.inbox[id]) &&
      !(
        data.sessions[labKey('desk', 'Guided', id)]?.w.support.closed ??
        data.inbox?.[id]?.status === 'Closed'
      ) &&
      !config.retired.includes(id),
  )
  const go = (key) => {
    menu(false)
    open('')
    offer(null)
    say('')
    if (key === 'virtual') {
      visitOffice(data.lastOffice || 'Guided')
      return
    }
    if (key in labs && key !== 'desk') {
      choose(key)
      return
    }
    if (key !== 'verify' && location.hash.startsWith('#verify/'))
      history.replaceState(null, '', location.pathname)
    if (key === 'login') {
      guestMode(false)
      select('')
      show('entry')
      return
    }
    show(key)
    window.scrollTo(0, 0)
  }
  function visitOffice(mode = 'Guided', device) {
    update((next) => {
      const current = office(next, mode)
      if (device && current.w.nodes[device]) {
        current.w.device = device
        current.w.view = { surface: 'desktop' }
      }
      next.lastOffice = mode
      next.lastScreen = current.key
    })
    select('office-' + mode)
    show('session')
    say('')
  }
  const choose = (id, ticket = 'dns') => {
    menu(false)
    open('')
    if (config.disabled.includes(id) || (id === 'desk' && config.retired.includes(ticket))) {
      say('This activity is currently disabled.')
      return
    }
    offer({ id, ticket })
  }
  function start(id, mode = 'Guided', ticket = 'dns', reset = false) {
    if (config.disabled.includes(id) || (id === 'desk' && config.retired.includes(ticket))) {
      say('This activity is currently disabled.')
      return
    }
    const key = labKey(id, mode, ticket)
    update((next) => {
      if (reset || !next.sessions[key] || next.sessions[key].result) {
        next.sessions[key] = {
          w: startWorld(next, id, mode, ticket, reset),
          started: Date.now(),
          mode,
          key,
          pass: config.pass,
        }
        log(next, 'Started ' + labs[id][0] + ' · ' + mode)
      }
      next.sessions[key].lastActive = Date.now()
      next.lastScreen = key
      const field = next.sessions[key].w.room
      if (
        mode !== 'Assessment' &&
        field &&
        next.patchLead &&
        !field.cables.some((c) => c.lead === 'custom') &&
        field.partial?.lead !== 'custom'
      )
        field.custom = next.patchLead
      next.latest = key
    })
    select(key)
    go('session')
  }
  function dispatch(type, payload) {
    if (!session || session.result) return
    const w = structuredClone(session.w),
      count = w.errors.length
    const message = act(w, type, payload)
    if (message && !['running', 'ios'].includes(type)) say(message)
    else if (
      ['use', 'inspect', 'command', 'ios', 'shop', 'view', 'printer'].includes(type) ||
      (type === 'device' && payload.op !== 'tick')
    )
      say('')
    if (w.errors.length !== count) w.logs.unshift('⚠ ' + message)
    update((next) => {
      const current = currentSession(next, active)
      commitWorld(next, current, w, type, payload)
      if (type !== 'device' || payload.op !== 'tick')
        track(current, type, payload, w, w.errors.length !== count)
      if (
        type === 'device' &&
        current.panels &&
        ['shutting down', 'restarting', 'off', 'standby'].includes(
          w.nodes[payload.id]?.powerState?.phase,
        )
      )
        delete current.panels[payload.id]
      if (type === 'power' || type === 'running' || type === 'inspect') {
        const panels = current.panels?.[w.device]
        if (panels) {
          if (type === 'power') delete current.panels[w.device]
          else if (type === 'running') {
            if (!payload.names.includes('Server Manager'))
              for (const k of ['managerDialog', 'wizardStage', 'wizardSelection', 'Dashboard'])
                delete panels[k]
            if (!payload.names.includes('Settings')) delete panels.settings
          } else if (payload.name === 'Settings' && payload.page) panels.settings = payload.page
        }
      }
      if (
        type !== 'view' &&
        type !== 'inspect' &&
        type !== 'use' &&
        type !== 'running' &&
        message &&
        w.errors.length === count &&
        !['chat', 'ticketNote', 'notes', 'cause', 'triage'].includes(type)
      )
        log(next, (labs[w.lab]?.[0] || 'Virtual Lab') + ' · ' + message.slice(0, 120))
      if (session.mode === 'Assessment') return
      if (w.cable.report?.pass)
        next.patchLead = {
          category: w.cable.category,
          length: w.cable.measure,
          type: w.cable.type,
          map: w.cable.report.map,
        }
      if (w.cable.report?.pass)
        for (const previous of Object.values(next.sessions))
          if (
            previous.mode !== 'Assessment' &&
            previous.w.room &&
            !previous.result &&
            previous.w.room.partial?.lead !== 'custom' &&
            !previous.w.room.cables.some((c) => c.lead === 'custom')
          )
            previous.w.room.custom = next.patchLead
    })
    return w.errors.length === count && message !== 'Claim this ticket before making changes.'
  }
  function finish(timeout = false) {
    if (!session || session.result) return
    if (
      session.mode !== 'Assessment' &&
      (conversation.pending || objectives(session.w).some(([, done]) => !done))
    )
      return
    say('')
    const { w, mode, started, pass } = session,
      id = w.lab,
      exam = mode === 'Assessment',
      date = Date.now()
    const result = {
      ...grade(w, exam ? pass : 0, exam && (timeout || date - started >= labs[id][4] * 60000)),
      id,
      mode,
      date,
      elapsed: Math.floor((date - started) / 1000),
      ticket: w.ticket,
      ...(id === 'desk' ? { incident: structuredClone(w.support) } : {}),
      key: uid(),
    }
    update((next) => {
      if (next.sessions[active].result) return
      next.sessions[active].result = result
      next.results.unshift(result)
      log(next, (result.passed ? 'Completed ' : 'Attempted ') + labs[id][0] + ' · ' + result.score + '%')
      if (!user && result.passed && exam && !next.certs.some((c) => c.lab === id)) {
        next.certs.push({
          id: uid(),
          lab: id,
          title: labs[id][5],
          name: data.name,
          date,
          attempt: result.key,
        })
      }
    })
  }
  useEffect(() => {
    if (toast) {
      if (lab && session.w.errors.at(-1) === toast) return
      const timer = setTimeout(() => say(''), 3200)
      return () => clearTimeout(timer)
    }
  }, [toast])
  useEffect(() => {
    if (accessPage) return
    function key(e) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        open('search')
      }
      if (e.key === 'Escape') menu(false)
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [accessPage])
  useEffect(() => {
    if (user) {
      guestMode(false)
      if (!location.hash.startsWith('#verify/')) show('entry')
      open('')
      offer(null)
      select('')
    }
  }, [user])
  const close = () => {
    open('')
    offer(null)
  }
  useEffect(() => {
    if (!ready || accessPage || page !== 'entry') return
    const saved = currentSession(data, data.lastScreen || data.latest)
    if (
      saved &&
      !saved.result &&
      saved.mode !== 'Assessment' &&
      !config.disabled.includes(saved.w.lab)
    ) {
      select(saved.key || data.latest)
      show('session')
    } else if (user || data.latest || config.disabled.includes('network')) show('dashboard')
    else start('network', 'Guided')
  }, [ready, page, accessPage])
  if (!ready) return <Loading />
  if (accessPage)
    return (
      <Login
        key={store.recovering ? 'recovery' : 'login'}
        recovering={store.recovering}
        finishRecovery={store.finishRecovery}
        signOut={store.signOut}
        enterGuest={() => {
          guestMode(true)
          go('entry')
        }}
      />
    )
  if (page === 'entry') return <Loading />
  if (blocked || (config.maintenance && !admin))
    return (
      <main className="p-12">
        <h1>{blocked ? 'Account suspended' : 'Maintenance in progress'}</h1>
        <Button onClick={() => store.signOut()}>Sign out</Button>
      </main>
    )
  const current = lab ? session.w.lab : page
  return (
    <Context.Provider
      value={{
        ...store,
        conversation,
        choose,
        visitOffice,
        go,
        open,
        close,
        toast,
        session,
        start,
        dispatch,
        finish,
        say,
        remaining,
      }}
    >
      <div
        className={
          'shell ' +
          (lab && !session.result ? 'inlab ' : '') +
          (compact ? 'compact ' : '') +
          (mobile ? 'mobile' : '')
        }
      >
        {mobile && <div className="shade" onClick={() => menu(false)} />}
        <aside className="sidebar">
          <button onClick={() => go('dashboard')} className="brand">
            <img src={import.meta.env.BASE_URL + 'logo.svg'} alt="" />
            <span>LabDesk</span>
          </button>
          <nav>
            {groups.map(([label, items]) => (
              <section key={label}>
                <h5>{label}</h5>
                {items.map((k) => (
                  <button
                    key={k}
                    title={names[k]}
                    className={current === k ? 'selected' : ''}
                    onClick={() => go(k)}
                  >
                    <Icon id={k} size={18} />
                    <span>{names[k]}</span>
                    {k === 'desk' && <b>{remaining.length}</b>}
                  </button>
                ))}
              </section>
            ))}
          </nav>
          <section className="bottom">
            {admin && (
              <button onClick={() => go('admin')} title="Administration">
                <Icon id="admin" />
                <span>Administration</span>
              </button>
            )}
            <button
              title="Settings"
              onClick={() => go('settings')}
              className={page === 'settings' ? 'selected' : ''}
            >
              <Icon id="settings" size={18} />
              <span>Settings</span>
            </button>
          </section>
        </aside>
        <div className="body">
          <header>
            <button
              className="navtoggle"
              aria-label="Toggle navigation"
              onClick={() =>
                matchMedia('(max-width: 980px)').matches ? menu(!mobile) : toggle(!compact)
              }
            >
              <PanelLeft size={20} />
            </button>
            <i />
            <h2>{lab ? 'Virtual Lab' : names[page] || 'Verification'}</h2>
            <button className="search" onClick={() => open('search')} aria-label="Search labs">
              <Search size={17} />
              <span>Search labs, tickets...</span>
              <kbd>Ctrl K</kbd>
            </button>
            <button aria-label="Notifications" className="bell" onClick={() => open('notifications')}>
              <Bell size={20} />
              {remaining.length > 0 && <em />}
            </button>
            <i />
            <button onClick={() => open('profile')} className="profile">
              <span className="avatar">
                {data.name
                  .split(' ')
                  .map((s) => s[0])
                  .join('')
                  .slice(0, 2)
                  .toUpperCase()}
              </span>
              <div>
                <strong>{data.name}</strong>
                <small>{user ? (admin ? 'Administrator' : 'Learner') : 'Guest account'}</small>
              </div>
              <ChevronDown size={15} />
            </button>
          </header>
          <main className={lab ? 'labpage' : ''}>
            <Suspense fallback={<Loading />}>
              {lab ? (
                <Lab key={active + session.started} />
              ) : page === 'paths' || page === 'assess' ? (
                <Library exams={page === 'assess'} />
              ) : page === 'desk' ? (
                <Queue />
              ) : page === 'settings' ? (
                <Account />
              ) : page === 'verify' ? (
                <Verify />
              ) : page === 'admin' && admin ? (
                <Admin />
              ) : ['progress', 'certs'].includes(page) ? (
                <Records page={page} />
              ) : (
                <Home />
              )}
            </Suspense>
          </main>
        </div>
      </div>
      {launch && <Launch {...launch} close={close} />}
      {dialog === 'search' && <Finder />}
      {dialog === 'profile' && (
        <Modal title={data.name} close={close}>
          <div className="stack">
            <p>
              {user?.email || 'Guest account'} · {store.status}
            </p>
            <Button kind="light" onClick={() => go('settings')}>
              Profile & settings
            </Button>
            {user ? (
              <Button
                onClick={async () => {
                  await store.signOut()
                  go('dashboard')
                }}
              >
                <LogOut size={17} />
                Sign out
              </Button>
            ) : (
              db && <Button onClick={() => go('login')}>Sign in or create account</Button>
            )}
          </div>
        </Modal>
      )}
      {dialog === 'notifications' && (
        <Modal title="Notifications" close={close}>
          <div className="stack">
            <p>{remaining.length} open support requests</p>
            {remaining.slice(0, 4).map((k) => (
              <button className="listrow" key={k} onClick={() => choose('desk', k)}>
                {tickets[k][0]}
                <ArrowRight size={15} />
              </button>
            ))}
            <Button onClick={() => go('desk')}>View help desk</Button>
          </div>
        </Modal>
      )}
      {toast && (!lab || session.result) && (
        <button role="status" onClick={() => say('')} className="toast">
          {toast}
          <X size={16} />
        </button>
      )}
    </Context.Provider>
  )
}
function Finder() {
  const { close, go, choose } = useLab(),
    [q, set] = useState('')
  const items = [
    ...Object.entries(names)
      .filter(([k]) => k !== 'admin')
      .map(([k, n]) => [n, k, () => go(k), labs[k]?.[1]]),
    ...Object.entries(tickets).map(([k, t]) => [t[0], 'desk', () => choose('desk', k), t[1]]),
  ].filter(([n, , , sub]) => (n + ' ' + sub).toLowerCase().includes(q.toLowerCase()))
  return (
    <Modal title="Search workspace" close={close}>
      <input
        autoFocus
        value={q}
        onChange={(e) => set(e.target.value)}
        placeholder="Find labs, pages or tickets"
      />
      {items.map(([n, k, run]) => (
        <button className="listrow" key={n} onClick={run}>
          <Icon id={k} />
          {n}
        </button>
      ))}
      {!items.length && <p>No results found.</p>}
    </Modal>
  )
}
createRoot(document.getElementById('root')).render(<App />)
