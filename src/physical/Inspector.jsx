import React from 'react'
import { equipment } from '../engine/equipment'
import { specs, screwCount, secured, tips } from '../engine/rig'
import { fixtures, ends, occupied } from '../engine/wiring'
import { fasteners, trayIds, toolPos } from '../engine/mounts'
import { title } from './procedure'

export function choices(w) {
  return w.rig
    ? [
        'case',
        'panel',
        'driver',
        'tweezers',
        ...trayIds.filter((id) => !w.rig.down || !['ddr4', 'wrongCPU'].includes(id)),
      ]
    : w.room
      ? [...Object.keys(fixtures), 'plug', 'Cat6']
      : Object.keys(toolPos)
}
export function condition(w, id) {
  const r = w.rig
  if (r) {
    const installed = id === 'panel' ? r.panel : r.installed.includes(id)
    if (id === 'case') return r.live ? 'Running' : r.ac ? 'Standby' : 'AC isolated'
    if (installed) {
      const n = screwCount(id)
      if (n) return r.screws[id] + ' / ' + n + ' fasteners fitted'
      return secured(r, id) ? 'Seated' : 'Retention open'
    }
    if (r.checked.includes(id)) return 'Inspection logged'
    if (r.tray.includes(id)) return 'In recovery tray'
    if (id === 'panel') return 'In panel rack'
    if (!r.down) return 'On bench'
    return 'Available'
  }
  if (w.room && fixtures[id])
    return w.room.placed[id]
      ? ends(id).filter((p) => occupied(w.room, p)).length + ' / ' + fixtures[id][2] + ' ports occupied'
      : 'On shelf'
  if (id === 'tester' && w.cable.report)
    return w.cable.report.pass ? 'Continuity passed' : 'Continuity failed'
  return 'On bench'
}
export function ComponentPicker({ state: s }) {
  return (
    <label className="component-picker">
      Component
      <select aria-label="Component" value={s.selected} onChange={(e) => s.choose(e.target.value)}>
        {choices(s.w).map((id) => (
          <option key={id} value={id}>
            {title(id)}
          </option>
        ))}
      </select>
    </label>
  )
}
export function Inspection({ state: s }) {
  const m = equipment(s.selected)
  return (
    <div className="inspection-details">
      <ComponentPicker state={s} />
      <div>
        <b>{m.interfaceName}</b>
        <span>{m.mm.join(' × ')} mm · nominal</span>
      </div>
      <div>
        <b>{condition(s.w, s.selected)}</b>
        <span>{m.purpose}</span>
      </div>
      {!s.exam && (
        <div>
          <b>Check for</b>
          <span>{m.symptom}</span>
        </div>
      )}
      {s.guide && tips[s.selected] && (
        <div>
          <b>Handling</b>
          <span>{tips[s.selected]}</span>
        </div>
      )}
    </div>
  )
}
export function Drawer({ state: s, change, save, recall, explore, rewind, close, inspect }) {
  const r = s.w.rig,
    o = s.options
  const toggle = (key, name) => (
    <label>
      <input type="checkbox" checked={o[key]} onChange={(e) => change({ [key]: e.target.checked })} />
      {name}
    </label>
  )
  const range = (key, name, min = 0, max = 100, step = 1) => (
    <label>
      {name}
      <input
        aria-label={name}
        type="range"
        {...{ min, max, step }}
        value={o[key]}
        onChange={(e) => change({ [key]: +e.target.value })}
      />
    </label>
  )
  return (
    <div className="workshop-drawer">
      <div className="drawer-title">
        <b>Workbench settings</b>
        <button onClick={close}>Close</button>
      </div>
      {!s.inspect && !s.explode && <ComponentPicker state={s} />}
      <div>
        <button onClick={inspect}>{s.inspect ? 'Return to bench' : 'Examine'}</button>
        {!s.inspect && (
          <>
            <button
              onClick={() => {
                save()
                close()
              }}
            >
              Save view
            </button>
            <button disabled={!s.bookmark} onClick={recall}>
              Recall
            </button>
          </>
        )}
      </div>
      <label>
        Labels
        <select
          aria-label="Object labels"
          value={o.labels}
          onChange={(e) => change({ labels: e.target.value })}
        >
          <option>Smart</option>
          <option>Show all</option>
          <option>Hide all</option>
        </select>
      </label>
      {toggle('lamp', 'Inspection light')}
      {range('light', 'Key light', 0.4, 4, 0.1)}
      {toggle('snap', 'Snap assist')}
      {s.guide && toggle('autoFocus', 'Follow guided steps')}
      {toggle('reduced', 'Reduce motion')}
      {toggle('mute', 'Mute audio')}
      {!o.mute && (
        <>
          {range('master', 'Master')}
          {range('effects', 'Effects')}
          {range('ambient', 'Ambient')}
        </>
      )}
      {!s.exam && (
        <div>
          <button onClick={explore}>{s.free ? 'Exit exploration' : 'Free exploration'}</button>
          {s.free && (
            <button disabled={!rewind} onClick={rewind}>
              Step back
            </button>
          )}
        </div>
      )}
      {r && (
        <details>
          <summary>
            Fastener tray ·{' '}
            {Object.entries(fasteners).reduce((n, [id, list]) => n + list.length - r.screws[id], 0)}{' '}
            loose
          </summary>
          {Object.entries(fasteners).map(([id, list]) => (
            <p key={id}>
              {specs[id][0]} · {list.length - r.screws[id]} / {list.length} ·{' '}
              {id === 'panel' ? 'thumb' : id === 'nvme' ? 'M2' : id === 'fan' ? 'fan' : 'PH2'}
            </p>
          ))}
        </details>
      )}
    </div>
  )
}
