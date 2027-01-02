import React, { useState, useEffect } from 'react'
import { ScanLine, MousePointer2 } from 'lucide-react'
import { direction } from '../engine/direct'
import { activeEnd, slotsOf } from '../engine/mounts'
import { reference } from '../engine/wiring'
import { wireNames } from '../engine/catalog'
import { wireColor } from './helpers'
import { title } from './procedure'

function Network({ w, selected: id, via, setVia }) {
  const d = w.nodes[id],
    b = d?.powerState
  return (
    <div className="shoprow">
      <b>
        {id} · {w.room.placed[id] ? b?.phase || 'Passive' : 'On shelf'}
      </b>
      <span>{w.room.cables.length} leads</span>
      <select aria-label="Cable routing" value={via} onChange={(e) => setVia(e.target.value)}>
        <option value="direct">Direct route</option>
        <option value="duct">Cable duct</option>
      </select>
      <span>AC · power　HDMI · video　COM · serial terminal</span>
      {b && (
        <span>
          {id === 'PC01'
            ? 'PSU ' + (b.psu ? 'I' : 'O') + ' · LCD ' + (b.monitor ? b.input : 'off')
            : id === 'LT01'
              ? b.battery + '% · lid ' + (b.lid ? 'open' : 'closed')
              : ''}
        </span>
      )}
    </div>
  )
}

function WireInfo({ w, send, guide, tick, exam }) {
  const c = w.cable,
    side = activeEnd(c),
    e = c.ends[side],
    slots = slotsOf(e)
  const spec = reference(c, side),
    locked = c.ends.some((e) => e.stage > 3)
  return (
    <>
      <div className="shoprow">
        <b>End {side ? 'B' : 'A'}</b>
        <select
          aria-label="Cable type"
          value={c.type}
          disabled={locked}
          onChange={(e) => send({ op: 'standard', type: e.target.value, standard: c.standard })}
        >
          <option>Straight-through</option>
          <option>Crossover</option>
        </select>
        <select
          aria-label="End A pinout"
          value={c.standard}
          disabled={locked}
          onChange={(e) => send({ op: 'standard', type: c.type, standard: e.target.value })}
        >
          <option>T568B</option>
          <option>T568A</option>
        </select>
        {!exam && (
          <select
            aria-label="Simulated fault"
            value={e.fault}
            onChange={(e) => send({ op: 'fault', side, value: e.target.value })}
          >
            <option value="None">No fault</option>
            <option>Open</option>
            <option>Short</option>
          </select>
        )}
        {c.report ? (
          <span className={'teststrip ' + (c.report.pass ? 'good' : 'bad')}>
            <b>{c.report.pass ? 'PASS' : 'FAIL'}</b>
            {c.report.map.map((v, i) => (
              <span key={i} className={i === tick ? 'testlit' : ''}>
                {i + 1}→{v}
              </span>
            ))}
          </span>
        ) : (
          <span>
            {c.category || 'Cat5e / Cat6'} · {c.measure || 0} m
          </span>
        )}
      </div>
      {e.stage >= 3 && (
        <div className="wirelegend">
          {slots.map((v, i) => (
            <span key={i}>
              {i + 1}
              <i
                style={{
                  background:
                    v === null
                      ? '#cedbe6'
                      : v % 2
                        ? wireColor[v]
                        : 'repeating-linear-gradient(120deg,#fff 0 5px,' + wireColor[v] + ' 5px 9px)',
                }}
              />
              {guide
                ? wireNames[spec[i]].replace('White / ', 'W/')
                : v === null
                  ? '—'
                  : wireNames[v].replace('White / ', 'W/')}
            </span>
          ))}
        </div>
      )}
    </>
  )
}
export default function Readout({ state, inspectPart }) {
  const { w, guide, task, grip: g, selected, hover, send, gl } = state,
    r = w.rig
  const prompt = state.explode
    ? 'Read only · select a component in settings, then examine it in isolation.'
    : g
      ? (state.exam && g.blocked ? 'Locked' : g.blocked) ||
        (!g.moving
          ? 'Hold and drag'
          : g.angle
            ? 'Rotate to align · R or wheel'
            : g.site
              ? g.fraction === 1
                ? 'Release to finish'
                : direction[g.site.motion] + ' · ' + Math.floor(g.fraction * 100) + '%'
              : 'Drag to a matching contact')
      : guide
        ? task.text
        : 'Hold and drag · R or wheel to rotate · follow the contact arrows'
  return (
    <>
      <div className="shoprow gripstatus">
        <strong>
          <MousePointer2 size={15} />
          {title(g?.key || hover || (guide && !state.explode && task.key) || selected)}
        </strong>
        <span className={g?.blocked ? 'bad' : ''}>{prompt}</span>
        {gl && (
          <button onClick={inspectPart}>
            <ScanLine />
            Inspect view
          </button>
        )}
      </div>
      {r ? (
        <div className="shoprow secondary">
          <b className={r.ac ? 'bad' : 'good'}>
            {r.live
              ? 'PC01 · ' + (w.nodes.PC01.powerState?.phase || 'running')
              : r.ac
                ? 'AC connected'
                : 'AC isolated'}
          </b>
          {r.down ? (
            <span>
              Tray · {r.tray.length} removed · {r.checked.length} inspected
            </span>
          ) : (
            <span>
              {w.nodes.PC01.hardware.ramGB} GB RAM · {w.nodes.PC01.hardware.storageGB} GB storage
            </span>
          )}
          {r.live && <span>Open the display above the chassis · F2 Setup · F12 Boot menu</span>}
          {!r.post && <span className="gesturelegend">R ↻ rotate　↓ push　← loosen　→ tighten</span>}
        </div>
      ) : w.room ? (
        <Network {...state} />
      ) : (
        <WireInfo {...state} />
      )}
    </>
  )
}
