import React, { Suspense, useEffect, useState } from 'react'
import {
  Box,
  Focus,
  RotateCcw,
  ZoomIn,
  ZoomOut,
  Move,
  RotateCw,
  Layers3,
  Tags,
  Info,
  Check,
  X,
  TriangleAlert,
} from 'lucide-react'
import { useLab } from '../ui'
import { nextPart } from '../engine/rig'
import Readout from './Controls'
import { taskFor, title } from './procedure'
import { anchor } from '../engine/direct'
import './bench3d.css'

const Scene = React.lazy(() => import('./Scene'))
function supportsGL() {
  try {
    const context = document.createElement('canvas').getContext('webgl2')
    context?.getExtension('WEBGL_lose_context')?.loseContext()
    return !!context
  } catch {
    return false
  }
}
class Boundary extends React.Component {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children
  }
}
export default function Workshop3D({ guide }) {
  const {
      session: { w, mode },
      toast,
      say,
      dispatch,
    } = useLab(),
    r = w.rig,
    room = w.room
  const [gl, setGL] = useState(supportsGL),
    [retry, reload] = useState(0)
  const [selected, pick] = useState(
    r ? (r.panel ? 'panel' : nextPart(r) || 'board') : room ? 'SW01' : w.cable.category || 'Cat6',
  )
  const [quality, qualitySet] = useState(
    () => localStorage.getItem('labdesk.quality') || (innerWidth < 1024 ? 'Eco' : 'Standard'),
  )
  const [inspect, previewPart] = useState(false),
    [labels, label] = useState(true),
    [explode, spread] = useState(false)
  const [view, reset] = useState(0),
    [nav, setNav] = useState('home'),
    [zoom, magnify] = useState(null),
    [pan, move] = useState(false),
    [rot, spin] = useState({})

  const [grip, hold] = useState(null),
    [hover, hovering] = useState(''),
    [via, setVia] = useState('direct')
  const [tick, setTick] = useState(0),
    [help, explain] = useState(false)
  const send = (p) => dispatch('shop', p),
    task = taskFor(w)
  useEffect(() => {
    if (!w.cable.report) return
    const timer = setInterval(() => setTick((n) => (n + 1) % 8), 465)
    return () => clearInterval(timer)
  }, [!!w.cable.report])
  const camera = (n) => {
    setNav(n)
    reset((i) => i + 1)
  }
  const choose = (id) => {
    if (id) pick(id)
  }
  const inspectPart = () => {
    previewPart(!inspect)
    camera('home')
  }
  const rotate = () => spin((all) => ({ ...all, [selected]: ((all[selected] || 0) + 90) % 360 }))
  const focus = selected === 'case' ? [-1.2, 1, 0] : anchor(w, selected) || [0, 0.3, 0]
  const stated = {
    w,
    gl,
    selected,
    task,
    guide,
    inspect,
    labels,
    quality,
    explode,
    nav,
    view,
    pan,
    zoom,
    rot,
    grip,
    hold,
    hover,
    hovering,
    choose,
    send,
    focus,
    via,
    setVia,
    tick,
  }
  const name = title(selected),
    safety = explode
      ? 'Exploded view · return to the bench to manipulate components.'
      : r
        ? r.ac
          ? 'Shut down the computer and isolate AC before servicing.'
          : 'Grab components from their tray. Use the driver on individual fasteners.'
        : room
          ? 'Drag equipment from the right shelf and plugs from the left rack.'
          : 'Grip the tools on the mat. The numbered strip shows the conductor order.'
  useEffect(() => {
    const key = (e) => {
      if (
        grip ||
        e.ctrlKey ||
        e.metaKey ||
        e.altKey ||
        e.target.closest?.('input,select,textarea,[role=dialog]') ||
        document.querySelector('[role=dialog]')
      )
        return
      const action = {
        r: () => inspect && rotate(),
        f: () => camera('focus'),
        i: inspectPart,
        x: () => r && spread(!explode),
        0: () => camera('home'),
        1: () => camera('top'),
        2: () => camera('front'),
        '+': () => magnify({ amount: 1.25 }),
        '=': () => magnify({ amount: 1.25 }),
        '-': () => magnify({ amount: 0.8 }),
        escape: () => {
          previewPart(false)
          explain(false)
          camera('home')
        },
      }[e.key.toLowerCase()]
      if (action) {
        e.preventDefault()
        action()
      }
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  })
  const fail = toast && toast === w.errors.at(-1)
  const fallback = (
    <div className="nogl">
      <Box />
      <b>3D view unavailable</b>
      <span>
        WebGL 2 and hardware acceleration are required for the live models. Physical actions are paused
        until the 3D view is available.
      </span>
      <button
        onClick={() => {
          setGL(supportsGL())
          reload((n) => n + 1)
        }}
      >
        Retry WebGL
      </button>
    </div>
  )
  return (
    <section className="bench3d" aria-label="3D laboratory">
      <div className="viewport3">
        {gl ? (
          <Boundary key={retry} fallback={fallback}>
            <Suspense fallback={<div className="nogl">Loading 3D workbench…</div>}>
              <Scene state={stated} lost={() => setGL(false)} />
            </Suspense>
          </Boundary>
        ) : (
          fallback
        )}
        <div className="camstrip">
          <button
            title="Reset camera (0)"
            aria-label="Reset camera"
            onClick={() => {
              move(false)
              camera('home')
            }}
          >
            <RotateCcw />
          </button>
          <select aria-label="Camera view" value={nav} onChange={(e) => camera(e.target.value)}>
            <option value="home">Perspective</option>
            <option value="top">Top</option>
            <option value="front">Front</option>
            <option value="side">Side</option>
            <option value="focus">Focus</option>
          </select>
          <button
            title="Focus selection (F)"
            aria-label="Focus selection"
            onClick={() => camera('focus')}
          >
            <Focus />
          </button>
          <button
            title="Pan camera"
            aria-label="Pan camera"
            className={pan ? 'pressed' : ''}
            onClick={() => move(!pan)}
          >
            <Move />
          </button>
          <button title="Zoom in (+)" aria-label="Zoom in" onClick={() => magnify({ amount: 1.25 })}>
            <ZoomIn />
          </button>
          <button title="Zoom out (−)" aria-label="Zoom out" onClick={() => magnify({ amount: 0.8 })}>
            <ZoomOut />
          </button>
          {r && !inspect && (
            <button
              aria-label="Exploded view"
              title="Exploded view (X)"
              className={explode ? 'pressed' : ''}
              onClick={() => {
                spread(!explode)
                camera('home')
              }}
            >
              <Layers3 />
              Explode
            </button>
          )}
          <button
            title="Toggle labels"
            aria-label="Toggle labels"
            className={labels ? 'pressed' : ''}
            onClick={() => label(!labels)}
          >
            <Tags />
          </button>
          <select
            aria-label="Render quality"
            value={quality}
            onChange={(e) => {
              qualitySet(e.target.value)
              localStorage.setItem('labdesk.quality', e.target.value)
            }}
          >
            <option>Eco</option>
            <option>Standard</option>
            <option>Fine</option>
          </select>
          <button aria-label="3D controls" title="3D controls" onClick={() => explain(!help)}>
            <Info />
          </button>
        </div>
        {help && (
          <div className="benchhelp">
            <b>3D controls</b>
            <p>
              Press and hold an object. Drag until the contact lights up. Hold the mouse down and follow
              the arrow. Release when the stroke reaches 100%. Use R, Shift + R or the wheel to rotate
              while holding.
            </p>
            <p>
              For screws, place the screwdriver on the head, then move left to loosen or right to
              tighten. Orbit with a right drag or swipe empty space. Use the wheel or pinch to zoom. Pan
              with two fingers or the move control.
            </p>
            <p>0 Reset · 1 Top · 2 Front · F Focus · R Rotate · I Inspect · X Explode · Esc Cancel</p>
            <button onClick={() => explain(false)}>Got it</button>
          </div>
        )}
        {r?.post && r.live && !r.down && !inspect && !explode && (
          <div className="firmware">
            <b>LabDesk UEFI · PC01</b>
            <strong>{r.bios ? 'Booting from NVMe SSD…' : 'POST completed successfully'}</strong>
            <div>Processor · LGA 1700</div>
            <div>Memory · {w.nodes.PC01.hardware.ramGB * 1024} MB DDR5</div>
            <div>Display · {w.nodes.PC01.hardware.gpu}</div>
            <div>Storage · NVMe SSD / SATA 0 / SATA 1</div>
            <div>System fan · Detected</div>
          </div>
        )}
        {inspect && (
          <div className="inspectbar">
            <strong>{name}</strong>
            <button onClick={rotate}>
              <RotateCw />
              Rotate
            </button>
            <button onClick={inspectPart}>Return to bench</button>
          </div>
        )}
      </div>
      <div className="shopcontrols">
        <div className={'shopnotice ' + (fail ? 'problem' : toast ? 'success' : '')} role="status">
          {fail ? <TriangleAlert /> : toast ? <Check /> : <Info />}
          <span>{toast || safety}</span>
          {toast && (
            <button aria-label="Dismiss feedback" onClick={() => say('')}>
              <X />
            </button>
          )}
        </div>
        {inspect ? (
          <div className="shoprow">
            <b>Component inspection</b>
            <span>{name}</span>
            <span>Drag to examine all sides.</span>
          </div>
        ) : (
          <Readout state={stated} inspectPart={inspectPart} />
        )}
      </div>
    </section>
  )
}
