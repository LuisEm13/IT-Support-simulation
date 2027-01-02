import React, { useState, useEffect } from 'react'
import { ArrowLeft, UserRound, Cpu, ShieldCheck, Power, Monitor } from 'lucide-react'
import { useLab } from '../ui'
import { firmwareDefaults, signal } from '../engine/devices'
import { appliance } from '../engine/ios'
import Desktop, { Console } from '../Desktop'
import './device.css'

export function useDeviceClock(w, dispatch, submitted) {
  const due = Math.min(
    w.printer?.due || Infinity,
    ...Object.values(w.nodes).flatMap((d) => [
      d.installer?.due || Infinity,
      d.powerState?.due || Infinity,
    ]),
  )
  useEffect(() => {
    if (submitted || !Number.isFinite(due)) return
    const timer = setTimeout(
      () => dispatch('device', { op: 'tick' }),
      Math.max(16, due - Date.now() + 10),
    )
    return () => clearTimeout(timer)
  }, [w, due, dispatch, submitted])
}
function Firmware({ d, act, menu }) {
  const [cfg, set] = useState(d.firmware || firmwareDefaults)
  const choices = ['NVMe SSD', 'USB', 'PXE']
  const h = d.hardware
  return (
    <div className="firmwarePanel">
      <h2>
        <Cpu /> LabDesk UEFI　 /　{menu ? 'Boot menu' : 'Setup utility'}
      </h2>
      <div>
        {d.host}　·　{new Date().toLocaleString()}
      </div>
      <hr />
      {menu ? (
        <>
          <h3>One-time boot override</h3>
          {choices.map((once) => (
            <button key={once} onClick={() => act('exit', { once })}>
              {once}
            </button>
          ))}
        </>
      ) : (
        <>
          <h3>System information</h3>
          <p>
            {h?.parts?.find((name) => name.includes('processor')) || 'x64 processor'}　·　{h?.ramGB ?? 8}{' '}
            GB RAM　·　{h?.storageGB ?? d.volume} GB storage
          </p>
          <p>
            CPU 38 °C　·　CPU fan 1120 RPM　·　{d.disks?.[d.diskIndex]?.name || 'NVMe'}{' '}
            {d.os ? '• ' + d.os : '• No OS'}
          </p>
          {h?.parts && <p>{h.parts.filter((x) => /SSD|HDD|fan|cooler/i.test(x)).join(' • ')}</p>}
          <h3>Boot configuration</h3>
          <label>
            Boot priority{' '}
            <select
              aria-label="Boot priority"
              value={cfg.boot}
              onChange={(e) => set({ ...cfg, boot: e.target.value })}
            >
              {choices.map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </label>
          {['secure', 'virtualization'].map((k) => (
            <label key={k}>
              <input
                type="checkbox"
                checked={cfg[k]}
                onChange={(e) => set({ ...cfg, [k]: e.target.checked })}
              />
              {k === 'secure' ? 'Secure Boot' : 'Virtualization'}
            </label>
          ))}
          <hr />
          <button onClick={() => act('exit', { settings: cfg })}>Save and Exit</button>
          <button onClick={() => set(firmwareDefaults)}>Load defaults</button>
        </>
      )}
      <button onClick={() => act('exit')}>Discard changes</button>
    </div>
  )
}
function Login({ d, act, net }) {
  const [pin, set] = useState('')
  return (
    <form
      className="deviceLogin"
      onSubmit={(e) => {
        e.preventDefault()
        act('signin', { pin })
        set('')
      }}
    >
      {net ? <ShieldCheck size={68} /> : <UserRound size={86} />}
      <h2>{net ? d.host + ' / Console' : d.account}</h2>
      <label>
        {net ? 'Serial terminal · 9600 baud' : 'Local sign-in · ' + d.host}
        <input
          type="password"
          autoFocus
          autoComplete="off"
          aria-label="Training PIN"
          value={pin}
          onChange={(e) => set(e.target.value)}
          placeholder="PIN"
        />
      </label>
      <button>Sign in</button>
      <small>Training PIN　{net ? '9600' : '2468'}　·　Use only this fictional PIN</small>
    </form>
  )
}
export function Screen({ visible = true }) {
  const {
      session: { w },
      dispatch,
    } = useLab(),
    d = w.nodes[w.device],
    state = signal(w, d.id),
    net = appliance(d)
  const act = (op, p) => dispatch('device', { id: d.id, op, ...p })
  useEffect(() => {
    const listener = (e) => {
      if (!visible) return
      if (state === 'POST' && ['F2', 'F12', 'Delete'].includes(e.key)) {
        e.preventDefault()
        act('key', { key: e.key })
      }
      if (state === 'locked' && e.key === 'Enter') {
        e.preventDefault()
        act('unlock')
      }
    }
    window.addEventListener('keydown', listener)
    return () => window.removeEventListener('keydown', listener)
  }, [w, state, visible])
  if (net && d.on && d.powerState.serial && d.powerState.authorized)
    return (
      <div className="appliance">
        <Console shell="IOS" />
      </div>
    )
  if (!net && state === 'running' && d.on) return <Desktop key={d.id} visible={visible} />
  if (!w.room && !w.rig && state === 'off')
    return (
      <div className="deviceBoot">
        <Monitor size={57} />
        <b>
          {d.host} • {d.powerState.phase}
        </b>
        {!d.os && w.lab === 'os' && (
          <button onClick={() => act('media')}>
            {d.powerState.media ? 'Eject USB' : 'Insert installation USB'}
          </button>
        )}
        {!d.os && d.kind === 'Server' && <p>Windows Server installation media attached</p>}
        <button onClick={() => dispatch('power')}>
          <Power size={18} /> Power on {d.host}
        </button>
      </div>
    )
  return (
    <div
      className={'deviceBoot ' + (['locked', 'login', 'welcome'].includes(state) ? 'signinwall' : '')}
    >
      {net && d.on && d.powerState.serial ? (
        <Login {...{ d, act, net }} />
      ) : state === 'firmware' || state === 'boot menu' ? (
        <Firmware {...{ d, act }} menu={state === 'boot menu'} />
      ) : state === 'POST' ? (
        <>
          <Cpu size={58} />
          <h1>{d.host}　/　POST</h1>
          <p>Initializing system board • {d.hardware?.ramGB ?? 8} GB • Detecting boot media…</p>
          <div>
            {['F2', 'Delete', 'F12'].map((key) => (
              <button key={key} onClick={() => act('key', { key })}>
                {key} · {key === 'F12' ? 'Boot menu' : 'Setup'}
              </button>
            ))}
          </div>
        </>
      ) : state === 'locked' ? (
        <button className="unlock" onClick={() => act('unlock')}>
          <strong>{new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</strong>
          {new Date().toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'long' })}
          <span>Click to sign in</span>
        </button>
      ) : state === 'login' ? (
        <Login {...{ d, act }} />
      ) : state === 'boot failed' || state === 'hardware failure' ? (
        <>
          <h2>
            {state === 'boot failed'
              ? 'No bootable media on selected device'
              : 'POST failed · Check installed hardware'}
          </h2>
          <button onClick={() => act('restart')}>Restart</button>
          {!w.room && !w.rig && <button onClick={() => act('power')}>Power off</button>}
        </>
      ) : state === 'off' ? null : state === 'no signal' ? (
        <>
          <Monitor size={38} />
          No signal · {d.powerState.input}
        </>
      ) : (
        <>
          <div className="bootLogo" />
          <div className="bootRing" />
          <span>{state === 'booting' ? d.os : state}</span>
        </>
      )}
    </div>
  )
}
export function DeviceView() {
  const {
      session: { w },
      dispatch,
      toast,
      say,
    } = useLab(),
    d = w.nodes[w.device]
  return (
    <div className="deviceOverlay">
      <header>
        <button onClick={() => dispatch('device', { op: 'back' })}>
          <ArrowLeft size={16} /> Back to Bench
        </button>
        <strong>
          {d.host}　 /　
          {appliance(d)
            ? 'Serial port · COM1 · 9600 8N1'
            : d.kind === 'Server'
              ? 'KVM console'
              : d.kind === 'PC'
                ? 'HDMI'
                : 'Built-in display'}
        </strong>
        <span>{d.on ? '● Online' : d.powerState.phase}</span>
      </header>
      <div className="deviceframe">
        <Screen key={d.id} />
      </div>
      {toast && (
        <button role="status" className="osnotice" onClick={() => say('')}>
          {toast}　×
        </button>
      )}
    </div>
  )
}
