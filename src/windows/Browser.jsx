import React, { useState, useEffect } from 'react'
import { ArrowLeft, ArrowRight, RotateCw, Globe, ShieldCheck, House, Star, Plus, X } from 'lucide-react'
import { useLab } from '../ui'
import { SITE, reachable, LAN } from '../engine/network'
import { managementAllowed, sites, printerOnline } from '../engine/browser'
import { printerOf, printerStatus } from '../engine/peripherals'
import { appliance } from '../engine/ios'
import { Console } from '../Desktop'
import { Field } from '../Controls'

export function ManagementTerminal({ id, method = 'ssh' }) {
  const {
      session: { w },
      dispatch,
    } = useLab(),
    d = w.nodes[w.device],
    target = w.nodes[id]
  const [pin, setPin] = useState(''),
    [user, setUser] = useState(''),
    [address, setAddress] = useState(''),
    [peer, select] = useState(null)
  const [options, configure] = useState({
    dns: target?.dns || '',
    wireless: false,
    dhcp: false,
    ssid: 'LabDesk Office',
    ...target?.lan,
  })
  const action = (op, p = {}) => dispatch('adminDevice', { id, method, op, ...p })
  if (!id) {
    if (peer)
      return (
        <div className="sshPane">
          <button
            onClick={() => {
              select(null)
              dispatch('adminDevice', { op: 'logout' })
            }}
          >
            Disconnect
          </button>
          <ManagementTerminal id={peer} />
        </div>
      )
    return (
      <div className="appsheet stack">
        <h2>Secure Shell</h2>
        <Field label="Host name or address" value={address} onChange={setAddress} />
        <button
          onClick={() =>
            select(
              Object.values(w.nodes).find(
                (n) =>
                  appliance(n) && [n.host.toLowerCase(), n.ip].includes(address.trim().toLowerCase()),
              )?.id || 'unknown',
            )
          }
        >
          Connect
        </button>
        <p>Virtual network devices only · TCP 22</p>
      </div>
    )
  }
  const printer = id === 'PR01' && method === 'web' && printerOf(w)
  if (printer ? !printerOnline(w, d) : !target || !reachable(w, d, target))
    return <p>Connection unavailable. Check the device and network path.</p>
  const authenticated = printer
    ? d.adminSession?.id === id && d.adminSession.boot === (printer.bootId || 0)
    : managementAllowed(w, d, target)
  if (!authenticated || d.adminSession.method !== method)
    return (
      <div className="appsheet stack">
        <ShieldCheck size={27} color="#0068b9" />
        <h2>
          {printer
            ? 'PR01 · Office Laser 420'
            : target.host + ' · ' + (target.kind === 'Router' ? 'Edge R4 / access point' : 'Access S4')}
          　{method.toUpperCase()}
        </h2>
        <p>Training account　admin　/　9600</p>
        <Field label="Device user" value={user} onChange={setUser} />
        <Field label="Device PIN" type="password" autoComplete="off" value={pin} onChange={setPin} />
        <button
          onClick={() => {
            action('login', { pin, user })
            setPin('')
          }}
        >
          Sign in
        </button>
      </div>
    )
  if (method === 'ssh') return <Console key={id} remote={id} shell="IOS" />
  if (printer)
    return (
      <div className="line">
        <button onClick={() => action('pause')}>
          {printer.paused ? 'Resume printing' : 'Pause printing'}
        </button>
        <button onClick={() => action('restart')}>Restart printer</button>
        <button onClick={() => action('logout')}>Sign out</button>
      </div>
    )
  return (
    <div className="stack">
      <h2>
        {target.host} · {target.kind} OS
      </h2>
      <p>
        Management　{target.ip}/{target.prefix}　•　Firmware 1.0
      </p>
      {target.kind === 'Router' && (
        <>
          <Field
            label="DNS server"
            value={options.dns}
            onChange={(dns) => configure({ ...options, dns })}
          />
          <Field
            label="Fallback DHCP pool (.200–.230)"
            type="checkbox"
            value={options.dhcp}
            onChange={(dhcp) => configure({ ...options, dhcp })}
          />
          <Field
            label="Enable wireless"
            type="checkbox"
            value={options.wireless}
            onChange={(wireless) => configure({ ...options, wireless })}
          />
          <Field
            label="SSID"
            value={options.ssid}
            onChange={(ssid) => configure({ ...options, ssid })}
          />
          <button onClick={() => action('lan', options)}>Apply LAN settings</button>
        </>
      )}
      <details>
        <summary>Management terminal</summary>
        <div className="sshPane">
          <Console remote={id} shell="IOS" />
        </div>
      </details>
      <div className="line">
        <button onClick={() => action('save')}>Save configuration</button>
        <button onClick={() => action('restart')}>Restart device</button>
        <button onClick={() => action('logout')}>Sign out</button>
      </div>
    </div>
  )
}
function Page({ entry, visit }) {
  const {
      session: { w },
    } = useLab(),
    d = w.nodes[w.device],
    pr = printerOf(w)
  if (!entry)
    return (
      <>
        <Globe size={34} />
        <h2>New tab</h2>
        <button onClick={() => visit('https://' + SITE)}>Company portal</button>
        {Object.entries(sites).map(([url, name]) => (
          <button key={url} onClick={() => visit('https://' + url)}>
            {name}
          </button>
        ))}
      </>
    )
  if (!entry.ok)
    return (
      <>
        <Globe size={38} />
        <h2>This site can’t be reached</h2>
        <p>{entry.host}</p>
        <code>{entry.reason}</code>
        <button onClick={() => visit(entry.url)}>Try again</button>
      </>
    )
  if (entry.device) return <ManagementTerminal method="web" id={entry.device} />
  if (entry.printer)
    return printerOnline(w, d) ? (
      <>
        <h2>PR01 · Printer administration</h2>
        <b>{printerStatus(w)}</b>
        <p>
          {pr.paper} sheets · Toner {pr.toner}% · {pr.printed} pages printed
        </p>
        <p>Management via DC01 · {LAN}30</p>
        <ManagementTerminal method="web" id="PR01" />
      </>
    ) : (
      <p>Printer unavailable. Check power, cabling and the print server.</p>
    )
  return (
    <>
      <ShieldCheck color="#06a075" size={35} />
      <h2>{entry.site || 'Company portal'}</h2>
      <p>
        Connected from {entry.host} · {entry.ip}
      </p>
      {entry.site === 'Help desk' ? (
        <p>
          {w.lab === 'desk'
            ? w.ticket + ' · ' + (w.support.closed ? 'Resolved' : 'Open')
            : 'No active ticket on this device'}
        </p>
      ) : entry.site === 'Webmail' ? (
        <p>Inbox · {d.login || d.account}　/　System maintenance scheduled</p>
      ) : entry.site === 'Payroll' ? (
        <p>
          {!d.login
            ? 'Domain sign-in required'
            : !d.updates
              ? 'Update the workstation to continue'
              : 'No payslips issued for this training account.'}
        </p>
      ) : (
        <p>IT Operations　/　Service availability</p>
      )}
      <p>HTTP 200 · {new Date(entry.time).toLocaleTimeString()}</p>
    </>
  )
}
export function Browser() {
  const {
      session: { w },
      dispatch,
    } = useLab(),
    d = w.nodes[w.device],
    tab = d.browser,
    entry = tab?.pages[tab.index],
    tabs = d.browserTabs || { index: 0, items: [tab] }
  const [text, set] = useState(entry?.url || 'https://' + SITE),
    [busy, wait] = useState(false)
  const action = (op, index) => dispatch('tabs', { op, index })
  function visit(url = text, move = 0) {
    if (!url.trim()) return
    set(url)
    wait(true)
    dispatch('browse', { url, move })
  }
  useEffect(() => {
    set(entry?.url || 'https://' + SITE)
  }, [entry?.url, tabs.index])
  useEffect(() => {
    if (!busy) return
    const t = setTimeout(() => wait(false), 230)
    return () => clearTimeout(t)
  }, [busy, entry?.time])
  return (
    <div className="webshell">
      <div className="webtabs">
        {tabs.items.map((t, i) => (
          <button key={i} aria-pressed={tabs.index === i} onClick={() => action('select', i)}>
            {t?.pages[t.index]?.host || 'New tab'}
          </button>
        ))}
        <button aria-label="New tab" onClick={() => action('new')}>
          <Plus size={15} />
        </button>
        <button aria-label="Close tab" onClick={() => action('close')}>
          <X size={15} />
        </button>
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          visit()
        }}
      >
        {[-1, 1].map((m, i) => (
          <button
            key={m}
            aria-label={i ? 'Forward' : 'Back'}
            type="button"
            disabled={!tab?.pages[tab.index + m]}
            onClick={() => visit(tab.pages[tab.index + m].url, m)}
          >
            {i ? <ArrowRight size={16} /> : <ArrowLeft size={16} />}
          </button>
        ))}
        <button type="button" aria-label="Refresh site" onClick={() => visit(entry?.url || text)}>
          <RotateCw size={15} />
        </button>
        <button type="button" aria-label="Home page" onClick={() => visit('https://' + SITE)}>
          <House size={16} />
        </button>
        <input aria-label="Site address" value={text} onChange={(e) => set(e.target.value)} />
        <button>Go</button>
        <button type="button" aria-label="Bookmark" disabled={!entry} onClick={() => action('bookmark')}>
          <Star size={15} fill={d.bookmarks?.includes(entry?.url) ? '#f7b62a' : 'none'} />
        </button>
      </form>
      {d.bookmarks?.length > 0 && (
        <div className="webtabs">
          {d.bookmarks.map((url) => (
            <button key={url} onClick={() => visit(url)}>
              {url}
            </button>
          ))}
        </div>
      )}
      <section>{busy ? <p>Connecting…</p> : <Page key={entry?.time} {...{ entry, visit }} />}</section>
      <footer>Simulated intranet　·　No external web requests</footer>
    </div>
  )
}
