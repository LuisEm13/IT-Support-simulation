import { Motherboard, locations, BenchTool } from './BenchArt'
import React, { useState } from 'react'
import {
  Cpu,
  MemoryStick,
  Fan,
  PlugZap,
  HardDrive,
  Monitor,
  Cable,
  Power,
  CircuitBoard,
  Scissors,
} from 'lucide-react'
import { useLab } from './ui'
import { Action, Field } from './Controls'
import { parts, cableSteps, wireNames } from './engine/catalog'
import { correctEnd, cablePass } from './engine/world'
const icons = [CircuitBoard, Cpu, MemoryStick, Fan, PlugZap, HardDrive, Monitor, Cable, PlugZap, Power]
export function Hardware() {
  const {
      session: { w, mode },
      dispatch,
    } = useLab(),
    [selected, set] = useState(0),
    kit = w.kit
  function place(slot, index = selected) {
    dispatch('part', { slot, index })
    set(null)
  }
  return (
    <div className="workshop stack">
      <h2>ATX workstation · Assembly bench</h2>
      <div className="parts">
        {parts.map(([name], i) => {
          const I = icons[i]
          return (
            <button
              key={name}
              disabled={kit.placed.includes(i)}
              draggable
              className={selected === i ? 'focus' : ''}
              onDragStart={(e) => {
                e.dataTransfer.setData('text/plain', String(i))
                set(i)
              }}
              onClick={() => set(i)}
            >
              <I size={22} />
              {name}
            </button>
          )
        })}
      </div>
      <p>
        {mode !== 'Assessment' && selected !== null
          ? parts[selected][2]
          : 'Drop a part or select a part and a slot. Select a fitted part to remove it.'}
      </p>
      <div className="benchmat">
        <div className="casing">
          <Motherboard kit={kit} />
          {parts.map(([name, slot], i) => {
            const done = kit.placed.includes(i),
              [x, y, width, height] = locations[i]
            return (
              <button
                key={name}
                className={
                  'hotspot ' +
                  (i === 0 ? 'mount ' : '') +
                  (done ? 'fitted ' : selected === i && mode === 'Guided' ? 'match' : '')
                }
                aria-label={done ? 'Remove ' + name : slot}
                title={(done ? 'Remove ' + name : slot) + ' · ' + parts[i][2]}
                style={{
                  left: x / 7.1 + '%',
                  top: y / 4.52 + '%',
                  width: width / 7.1 + '%',
                  height: height / 4.52 + '%',
                }}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault()
                  place(i, +e.dataTransfer.getData('text/plain'))
                }}
                onClick={() => place(i, done ? i : selected)}
              >
                <span>{done ? name : slot}</span>
              </button>
            )
          })}
          <button
            className="hotspot nvme"
            title="M.2 NVMe drive (optional)"
            onClick={() => dispatch('mountM2')}
          >
            <span>{kit.m2 ? 'Remove NVMe' : 'Install NVMe'}</span>
          </button>
        </div>
      </div>
      <div className="line">
        <Field
          label="UEFI boot order"
          choices={['USB', 'Network', 'SATA SSD']}
          value={kit.boot}
          onChange={(value) => dispatch('boot', { value })}
        />
        <Action type="post" kind="">
          <Power size={16} />
          Power on / POST
        </Action>
      </div>
      {kit.post && <strong className="text-green-700">POST passed · Boot successful</strong>}
    </div>
  )
}
const colors = ['#f88424', '#17ac63', '#3271da', '#965126']
function Wire({ v }) {
  const color = colors[Math.floor(v / 2)]
  return (
    <i
      style={{
        background:
          v % 2 ? color : 'repeating-linear-gradient(135deg,white 0px 7px,' + color + ' 7px 13px)',
      }}
    />
  )
}
export function CableLab() {
  const {
      session: { w, mode },
      dispatch,
    } = useLab(),
    [index, pick] = useState(null),
    [side, select] = useState(0),
    c = w.cable,
    a = c.ends[side]
  function swap(j, i = index) {
    if (i === null) pick(j)
    else {
      dispatch('swap', { side, i, j })
      pick(null)
    }
  }
  return (
    <div className="workshop stack cablework">
      <div className="line">
        <h2>RJ45 workbench</h2>
        <div className="tabs">
          {['End A', 'End B'].map((k, i) => (
            <button
              key={k}
              className={side === i ? 'chosen' : ''}
              onClick={() => {
                select(i)
                pick(null)
              }}
            >
              {k}
              {c.ends[i].stage === 8 ? ' ✓' : ''}
            </button>
          ))}
        </div>
      </div>
      <div className="formgrid">
        <Field
          label="Cable type"
          value={c.type}
          choices={['Straight-through', 'Crossover']}
          onChange={(value) => dispatch('cableType', { value, standard: c.standard })}
        />
        <Field
          label="End A standard"
          value={c.standard}
          choices={['T568A', 'T568B']}
          onChange={(standard) => dispatch('cableType', { value: c.type, standard })}
        />
      </div>
      <div className="toolrack">
        {['CAT 6 UTP', 'Cable stripper', 'RJ45 plug', 'Crimping tool', 'Cable tester'].map(
          (label, i) => {
            const stage = [0, 1, 6, 7, 8][i],
              ready = i === 4 ? c.ends.every((x) => x.stage === 8) : stage === a.stage
            return (
              <button
                key={label}
                disabled={!ready}
                onClick={() => dispatch(i === 4 ? 'tester' : 'nextWire', { side })}
              >
                <BenchTool kind={i} />
                {label}
              </button>
            )
          },
        )}
      </div>
      <div className="cablebox">
        {a.stage < 3 ? (
          <div className="utp">
            <div className="jacket">
              {a.stage === 2 && (
                <div className="pairs">
                  {[0, 2, 4, 6].map((v) => (
                    <div key={v}>
                      <Wire v={v} />
                      <Wire v={v + 1} />
                    </div>
                  ))}
                </div>
              )}
            </div>
            <strong>{['Cable reel', 'UTP cable', 'Jacket stripped'][a.stage]}</strong>
          </div>
        ) : (
          <div className={'wires stage' + a.stage + (a.stage >= 6 ? ' rj' : '')}>
            {a.wires.map((v, i) => (
              <button
                key={v}
                draggable={a.stage === 3}
                disabled={a.stage !== 3}
                className={index === i ? 'focus' : ''}
                title={wireNames[v]}
                onClick={() => swap(i)}
                onDragStart={(e) => e.dataTransfer.setData('text/plain', String(i))}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault()
                  swap(i, +e.dataTransfer.getData('text/plain'))
                }}
              >
                <span>{i + 1}</span>
                <Wire v={v} />
                <small>{wireNames[v].replace('White / ', 'W/')}</small>
              </button>
            ))}
          </div>
        )}
      </div>
      {mode === 'Guided' && (
        <div className="line">
          <small>Pin 1 → 8</small>
          <div className="ref">
            {correctEnd(c, side).map((v) => (
              <Wire key={v} v={v} />
            ))}
          </div>
        </div>
      )}
      {a.stage === 3 && (
        <p>
          Drag or select two wires to swap their positions. View the contacts with the clip facing away.
        </p>
      )}
      <div className="line flex-wrap">
        {a.stage < 8 ? (
          <Action type="nextWire" kind="" p={{ side }}>
            {a.stage === 3 ? 'Confirm arrangement' : cableSteps[a.stage]}
          </Action>
        ) : (
          <Field
            label="Simulate fault"
            value={a.fault}
            choices={['None', 'Open', 'Short']}
            onChange={(value) => dispatch('fault', { value, side })}
          />
        )}
        <Action type="cut" p={{ side }}>
          <Scissors size={16} />
          Cut & retry end
        </Action>
      </div>
      {c.ends.every((x) => x.stage === 8) && <Action type="tester">Test continuity</Action>}
      {c.result && (
        <>
          <strong>{cablePass(c) ? 'Pass' : 'Failed · Check pin order, opens and shorts'}</strong>
          <div className="testdisplay">
            {c.result.map((v, i) => (
              <span className={typeof v === 'string' ? 'bad' : ''} key={i}>
                {i + 1} → {v}
              </span>
            ))}
          </div>
        </>
      )}
    </div>
  )
}
