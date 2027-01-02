import { contactAt, signal } from '../engine/devices'
import { livePort } from '../engine/wiring'
import React, { Suspense, useEffect, useState, useRef } from 'react'
import { Settings2, Cuboid, Maximize2 } from 'lucide-react'
import { Drawer, Inspection, choices } from './Inspector'
import { act } from '../engine/world'
import { useBenchSound } from './audio'
const modes = {
  home: 'Workbench',
  fit: 'Fit scene',
  top: 'Top',
  front: 'Front',
  rear: 'Rear',
  left: 'Left',
  right: 'Right',
  bottom: 'Bottom',
  inside: 'Internal',
  eye: 'Eye level',
  focus: 'Close-up',
  saved: 'Saved view',
}
const defaults = {
  labels: 'Smart',
  light: 2.2,
  snap: true,
  lamp: false,
  mute: true,
  master: 64,
  effects: 64,
  ambient: 18,
  autoFocus: false,
  quality: 'Auto',
  perspective: true,
}
function preferences() {
  try {
    const legacy = { Eco: 'Low', Standard: 'Medium', Fine: 'High' }[
      localStorage.getItem('labdesk.quality')
    ]
    return (
      JSON.parse(localStorage.getItem('labdesk.bench') || 'null') || (legacy ? { quality: legacy } : {})
    )
  } catch {
    return {}
  }
}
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
import { contacts } from '../engine/mounts'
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
    return this.state.failed ? (
      <div className="nogl">
        <Box />
        <strong>Equipment unavailable</strong>
        <span>One or more 3D assets could not load. Your lab progress is safe.</span>
        <button
          onClick={async () => {
            ;(await import('./Scene')).clearModels()
            this.setState({ failed: false })
          }}
        >
          Retry assets
        </button>
      </div>
    ) : (
      this.props.children
    )
  }
}
export default function Workshop3D({ guide: guided, setExploring }) {
  const {
    session: { w: original, mode },
    toast: feedback,
    say,
    dispatch,
  } = useLab()
  const [practice, sandbox] = useState(null),
    [note, notify] = useState(''),
    [settings, toggleSettings] = useState(false)
  const free = !!practice,
    exam = mode === 'Assessment',
    guide = guided && !free && !exam,
    w = practice || original,
    toast = practice ? note : feedback,
    r = w.rig,
    room = w.room
  const [gl, setGL] = useState(supportsGL),
    [retry, reload] = useState(0)
  const [selected, pick] = useState(
    r
      ? r.panel
        ? r.down
          ? 'case'
          : 'driver'
        : nextPart(r) || 'board'
      : room
        ? 'SW01'
        : w.cable.category || 'Cat6',
  )
  const [options, configure] = useState(() => ({
    ...defaults,
    reduced: matchMedia('(prefers-reduced-motion: reduce)').matches,
    ...preferences(),
    ...original.view?.bench,
  }))
  const quality = ['Auto', 'Low', 'Medium', 'High', 'Ultra'].includes(options.quality)
      ? options.quality
      : 'Auto',
    labels = options.labels === 'Show all'
  const [perspective, project] = useState(options.perspective)
  const [inspect, previewPart] = useState(false),
    [explode, spread] = useState(false),
    [gap, separate] = useState(1),
    [layer, groupBy] = useState('All parts'),
    [lines, trace] = useState(true)
  const targetSpan = useRef(5.8),
    pose = useRef(),
    wasInspect = useRef(),
    history = useRef([]),
    pointerRef = useRef(),
    targetRef = useRef(null)
  const [bookmark, savePose] = useState(original.view?.pose)
  const audio = useBenchSound(options, !!r?.live)
  function change(delta) {
    if (delta.mute === false) audio.unlock(true)
    const next = { ...options, ...delta }
    configure(next)
    try {
      localStorage.setItem('labdesk.bench', JSON.stringify(next))
    } catch {}
    if (!free) dispatch('view', { bench: next })
  }
  const save = () => {
    const value = pose.current?.()
    if (value) {
      savePose(value)
      if (!free) dispatch('view', { pose: value })
    }
  }
  const pointer = (e) => {
    const el = pointerRef.current
    if (!el) return
    const b = e.target.getBoundingClientRect()
    el.style.left = Math.max(8, Math.min(b.width - 195, e.clientX - b.left + 15)) + 'px'
    el.style.top = Math.min(b.height - 42, Math.max(63, e.clientY - b.top - 42)) + 'px'
  }
  useEffect(() => () => setExploring(false), [])
  function explore() {
    if (exam) return
    history.current = []
    sandbox(free ? null : structuredClone(original))
    setExploring(!free)
    notify('')
    say('')
    toggleSettings(false)
    previewPart(false)
    spread(false)
    camera('home')
  }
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
  const task = taskFor(w)
  const send = (p) => {
    if (inspect || explode) return
    let ok
    if (free) {
      const next = structuredClone(w)
      notify(act(next, 'shop', p))
      ok = next.errors.length === w.errors.length
      history.current = [...history.current.slice(-23), w]
      sandbox(next)
    } else ok = dispatch('shop', p)
    audio.play(p.key || p.op, ok, p.at?.[0])
  }
  useEffect(() => {
    if (w.cable.report) audio.play('report', w.cable.report.pass)
  }, [!!w.cable.report])
  const bench = useRef()
  const [full, setFull] = useState(false)
  useEffect(() => {
    function update() {
      setFull(document.fullscreenElement === bench.current)
    }
    document.addEventListener('fullscreenchange', update)
    return () => document.removeEventListener('fullscreenchange', update)
  }, [])
  const fullscreen = async () => {
    try {
      if (full) await document.exitFullscreen()
      else await bench.current.requestFullscreen()
    } catch {
      say('Fullscreen unavailable. Use Toggle workspace size in the header.')
    }
  }
  useEffect(() => {
    if (guide && options.autoFocus && !grip && !inspect && !explode && task.key) {
      const source = anchor(w, task.key)
      const dest = contacts(w, task.key).find((s) => s.name === task.target)?.at
      if (source && dest) {
        const mid = source.map((v, i) => (v + dest[i]) / 2)
        targetSpan.current = Math.min(
          18,
          Math.max(6, Math.abs(dest[0] - source[0]) + 4, (Math.abs(dest[2] - source[2]) + 3) / 0.655),
        )
        focusOn(task.key, mid)
      }
    }
  }, [task.key, task.target, options.autoFocus])
  useEffect(() => {
    if (!w.cable.report) return
    const timer = setInterval(() => setTick((n) => (n + 1) % 8), 465)
    return () => clearInterval(timer)
  }, [!!w.cable.report])
  const camera = (n, key = null) => {
    if (grip) return
    targetRef.current = key
    if (n === 'top') project(false)
    if (n === 'eye') project(true)
    if (n === 'home') project(options.perspective)
    if (n === 'saved' && bookmark) project(bookmark.perspective)
    setNav(n)
    reset((i) => i + 1)
  }
  const choose = (id) => {
    if (choices(w).includes(id)) pick(id)
    else if (id?.startsWith('cord:') || id?.startsWith('connected:')) pick('plug')
  }
  function focusOn(id, point) {
    choose(id)
    camera('focus', point || id)
  }
  const inspectPart = () => {
    toggleSettings(false)
    previewPart(!inspect)
    camera('home')
  }
  const rotate = () => spin((all) => ({ ...all, [selected]: ((all[selected] || 0) + 90) % 360 }))
  const focusKey = targetRef.current || selected
  const focus = Array.isArray(focusKey)
    ? focusKey
    : focusKey === 'case'
      ? [-1.2, 1, 0]
      : anchor(w, focusKey) || [0, 0.3, 0]
  const restore = useRef(!!w.screen)
  useEffect(() => {
    if (w.screen) restore.current = true
    else if (restore.current) {
      restore.current = false
      if (w.returnPose) {
        savePose(w.returnPose)
        project(w.returnPose.perspective)
        setNav('saved')
        reset((i) => i + 1)
      }
    }
  }, [w.screen])
  function press(key, ms) {
    const [kind, id, part] = key.split(':')
    choose(id)
    if (kind === 'connected' || part?.startsWith('port')) {
      const pin = kind === 'connected' ? part : part.slice(4)
      const p = w.nodes[id]?.ports?.[pin]
      say(
        id +
          ' / ' +
          pin +
          ' · ' +
          (livePort(w, id + ':' + pin) ? 'Link up · 1 Gbps' : 'No link') +
          (p ? ' · ' + p.mode + ' VLAN ' + p.vlan : ''),
      )
      return
    }
    if (free) {
      notify('Return to the live attempt to use a device.')
      return
    }
    if (kind === 'jack' && part !== 'serial') {
      say(id + ' · ' + part + ' connected. Pull the plug forward to disconnect.')
      return
    }
    if (kind === 'panel' && ['ac', 'monitorAC', 'hdmi', 'serial'].includes(part)) {
      say(id + ' · ' + part + ' socket. Drag the matching plug from the lower left.')
      return
    }
    const op = part === 'serial' ? 'display' : part
    const snap = pose.current?.()
    if (op === 'display' && (part === 'serial' ? w.nodes[id].on : signal(w, id) !== 'off')) {
      targetSpan.current = 4
      focusOn(id, w.room ? contactAt(w.room, id, part) : [-1, 1, -4.45])
    }
    audio.play('switch', true)
    dispatch('device', { id, op, ms, pose: op === 'display' ? snap : undefined })
  }
  const stated = {
    press,
    exam,
    options,
    free,
    perspective,
    pose,
    bookmark,
    wasInspect,
    focusOn,
    pointer,
    audio,
    gap,
    lines,
    layer,
    span: Array.isArray(focusKey) ? targetSpan.current : 5.8,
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
    safety = inspect
      ? 'Drag to orbit · wheel or pinch to zoom · I to return.'
      : explode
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
        w.screen ||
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
        x: () => r && !inspect && spread(!explode),
        0: () => camera('home'),
        1: () => camera('top'),
        2: () => camera('front'),
        '+': () => magnify({ amount: 1.25 }),
        '=': () => magnify({ amount: 1.25 }),
        '-': () => magnify({ amount: 0.8 }),
        escape: () => {
          previewPart(false)
          explain(false)
          toggleSettings(false)
          spread(false)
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
    <section ref={bench} className="bench3d" aria-label="3D laboratory">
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
            {Object.entries(modes)
              .filter(([k]) => k !== 'saved' || bookmark)
              .map(([k, t]) => (
                <option key={k} value={k}>
                  {t}
                </option>
              ))}
          </select>
          <button
            title="Switch projection"
            aria-label="Switch projection"
            onClick={() => {
              project(!perspective)
              change({ perspective: !perspective })
            }}
          >
            <Cuboid />
            {perspective ? 'Perspective' : 'Ortho'}
          </button>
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
            onClick={() => change({ labels: labels ? 'Smart' : 'Show all' })}
          >
            <Tags />
          </button>
          <select
            aria-label="Render quality"
            value={quality}
            onChange={(e) => change({ quality: e.target.value })}
          >
            {['Auto', 'Low', 'Medium', 'High', 'Ultra'].map((q) => (
              <option key={q}>{q}</option>
            ))}
          </select>
          {document.fullscreenEnabled && (
            <button
              aria-label={full ? 'Exit fullscreen' : 'Fullscreen'}
              title="Fullscreen"
              onClick={fullscreen}
            >
              <Maximize2 />
            </button>
          )}
          <button
            aria-label="Workbench settings"
            title="Workbench settings"
            className={settings ? 'pressed' : ''}
            onClick={() => {
              toggleSettings(!settings)
              explain(false)
            }}
          >
            <Settings2 />
          </button>
          <button aria-label="3D controls" title="3D controls" onClick={() => explain(!help)}>
            <Info />
          </button>
        </div>
        <div
          className="hover-tip"
          ref={pointerRef}
          hidden={!hover || grip || options.labels === 'Hide all' || inspect || explode}
        >
          {title(hover)}
        </div>
        {settings && (
          <Drawer
            state={stated}
            change={change}
            save={save}
            recall={() => {
              camera('saved')
              toggleSettings(false)
            }}
            explore={explore}
            rewind={
              history.current.length
                ? () => {
                    sandbox(history.current.pop())
                    notify('')
                  }
                : null
            }
            close={() => toggleSettings(false)}
            inspect={inspectPart}
          />
        )}
        {explode && !inspect && (
          <div className="spread-control">
            <select aria-label="Exploded group" value={layer} onChange={(e) => groupBy(e.target.value)}>
              {['All parts', 'Board & cards', 'Storage', 'Cooling & power', 'Leads'].map((id) => (
                <option key={id}>{id}</option>
              ))}
            </select>
            <label>
              Separation{' '}
              <input
                aria-label="Separation"
                type="range"
                min=".3"
                max="1.35"
                step=".05"
                value={gap}
                onChange={(e) => separate(+e.target.value)}
              />
            </label>
            <label>
              <input type="checkbox" checked={lines} onChange={(e) => trace(e.target.checked)} /> Guides
            </label>
          </div>
        )}
        {free && (
          <button className="free-mode" onClick={explore}>
            Exploring · Exit to graded lab
          </button>
        )}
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
        <div
          className={
            'shopnotice ' + (inspect || explode ? '' : fail ? 'problem' : toast ? 'success' : '')
          }
          role="status"
        >
          {inspect || explode ? <Info /> : fail ? <TriangleAlert /> : toast ? <Check /> : <Info />}
          <span>
            {inspect || explode
              ? safety
              : exam
                ? fail
                  ? 'Action rejected. Check the equipment and procedure.'
                  : toast
                    ? 'Action recorded.'
                    : 'Assessment · use the equipment to complete the task.'
                : free
                  ? toast || 'Free exploration · changes stay in this copy.'
                  : toast || safety}
          </span>
          {toast && !inspect && !explode && (
            <button aria-label="Dismiss feedback" onClick={() => (free ? notify('') : say(''))}>
              <X />
            </button>
          )}
        </div>
        {inspect || explode ? (
          <Inspection state={stated} />
        ) : (
          <Readout state={stated} inspectPart={inspectPart} />
        )}
      </div>
    </section>
  )
}
