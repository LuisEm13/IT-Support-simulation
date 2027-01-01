import React, { useState } from 'react'
import { ArrowLeft, ArrowRight, RotateCw, Globe, ShieldCheck } from 'lucide-react'
import { useLab } from '../ui'
import { SITE } from '../engine/network'
export function Browser() {
  const {
      session: { w },
      dispatch,
    } = useLab(),
    d = w.nodes[w.device],
    tab = d.browser,
    entry = tab?.pages[tab.index]
  const [text, set] = useState(entry?.url || 'https://' + SITE)
  function visit(url = text, move = 0) {
    if (!url.trim()) return
    set(url)
    dispatch('browse', { url, move })
  }
  return (
    <div className="webshell">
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
        <input aria-label="Site address" value={text} onChange={(e) => set(e.target.value)} />
        <button>Go</button>
      </form>
      <section>
        {!entry ? (
          <>
            <Globe size={34} />
            <h2>New tab</h2>
            <button onClick={() => visit('https://' + SITE)}>Company portal</button>
          </>
        ) : entry.ok ? (
          <>
            <ShieldCheck color="#06a075" size={35} />
            <h2>Company portal</h2>
            <p>
              Connected from {entry.host} · {entry.ip}
            </p>
            <p>IT Operations　/　Service availability</p>
            <p>HTTP 200 · {new Date(entry.time).toLocaleString()}</p>
          </>
        ) : (
          <>
            <Globe size={38} />
            <h2>This site can’t be reached</h2>
            <p>{entry.host}</p>
            <code>{entry.reason}</code>
            <button onClick={() => visit(entry.url)}>Try again</button>
          </>
        )}
      </section>
      <footer>Simulated intranet　·　No external web requests</footer>
    </div>
  )
}
