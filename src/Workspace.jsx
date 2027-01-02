import { DeviceView, Screen, useDeviceClock } from './windows/Device'
import Walkthrough from './Walkthrough'
import { resolutionDocumented } from './engine/desk'
import { Incident } from './Incident'
import React, { useState, useRef, useEffect } from 'react'
import {
  ArrowLeft,
  ChevronDown,
  Monitor,
  Network,
  Server,
  Maximize,
  Minimize,
  RotateCcw,
  Check,
  PanelRightClose,
  PanelRightOpen,
  CloudCheck,
  Lightbulb,
  X,
  BookOpen,
  TriangleAlert,
  Clock3,
  Info,
  CheckCircle2,
  History,
  Power,
  SquareTerminal,
} from 'lucide-react'
import { useLab, Button, Progress, Icon, names, Modal } from './ui'
import { labs, tickets } from './engine/catalog'
import { devices, linked } from './engine/network'
import { appliance } from './engine/ios'
import { plan as patchPlan, label as portName } from './engine/wiring'
import { objectives, percent } from './engine/grading'
import { Dialog } from './windows/Chrome'
import { Clock, Result, Ticket } from './Lab'
import Desktop, { Console } from './Desktop'
import Topology from './Topology'
import Rack from './Rack'
import { health } from './engine/infrastructure'
function OfficeGuide({ w, target, mode }) {
  const { visitOffice } = useLab()
  return (
    <div className="guidescroll">
      <h2>Virtual office</h2>
      <p>
        Live computers for your {mode.toLowerCase()} labs. Changes here also affect unfinished labs in
        this mode. Assessments run separately.
      </p>
      <div className="officebox officemode">
        {['Guided', 'Practice'].map((n) => (
          <button key={n} onClick={() => visitOffice(n)} disabled={mode === n}>
            {n} office {n === mode ? '· Active' : '↗'}
          </button>
        ))}
      </div>
      <div className="officebox">
        <b>Equipment</b>
        {devices(w).map((d) => (
          <button key={d.id} onClick={() => target(d.id)}>
            <span>
              <i className={'lamp ' + (linked(w, d) ? 'online' : '')} /> {d.host}
            </span>
            <code>{d.on ? d.ip : 'Power off'}</code>
          </button>
        ))}
      </div>
      <div className="officebox">
        <b>Service status</b>
        {health(w).map(([name, ok]) => (
          <p key={name}>
            <i className={'lamp ' + (ok ? 'online' : '')} />
            {name} · {ok ? 'Available' : 'Check configuration'}
          </p>
        ))}
      </div>
      {w.nodes.PC01.hardware && (
        <div className="officebox">
          <b>PC01 inventory</b>
          {w.nodes.PC01.hardware.parts.map((n) => (
            <p key={n}>{n}</p>
          ))}
        </div>
      )}
    </div>
  )
}
const PrinterBench = React.lazy(() => import('./physical/Printer'))
const Workshop3D = React.lazy(() => import('./physical/Workshop3D'))
function Hint({ text }) {
  return (
    <p>
      {text
        .split(
          /(ipconfig \/(?:all|renew)|nslookup portal\.example\.com|ping (?:DC01|192\.168\.50\.1|portal\.example\.com)|gpupdate|192\.168\.50\.\d{1,3})/g,
        )
        .map((part, i) => (i % 2 ? <code key={i}>{part}</code> : part))}
    </p>
  )
}
export default function Workspace() {
  const { session, go, start, finish, dispatch, status, say, toast, open, data, conversation } = useLab()
  const { w, result, mode } = session,
    d = w.nodes[w.device],
    lab = w.lab,
    office = lab === 'office',
    desk = lab === 'desk',
    physical = !!(w.rig || w.room || w.cable.physical),
    work = physical || ['hardware', 'cable'].includes(lab),
    exam = mode === 'Assessment'
  const [surface, switchTo] = useState(
    w.view?.surface || (desk ? 'incident' : lab === 'topology' ? 'rack' : 'desktop'),
  )
  const printer = surface === 'printer',
    incident = surface === 'incident',
    topo = surface === 'topology',
    rack = surface === 'rack'
  const navigate = (surface) => {
    switchTo(surface)
    dispatch('view', { surface })
  }
  const [exploring, setExploring] = useState(false)
  const [side, panel] = useState(true),
    [menu, show] = useState(false),
    [reset, ask] = useState(false),
    [hint, toggle] = useState(false),
    [tab, view] = useState(desk && w.support.claimed && !incident ? 'Ticket' : 'Guide'),
    [expanded, expand] = useState(false)
  const root = useRef(null)
  const goals = objectives(w),
    index = goals.findIndex((g) => !g[1]),
    net = appliance(d)
  useEffect(() => {
    const esc = (ev) => {
      if (ev.key === 'Escape') {
        show(false)
        if (!document.fullscreenElement) expand(false)
      }
    }
    window.addEventListener('keydown', esc)
    return () => window.removeEventListener('keydown', esc)
  }, [])
  useEffect(() => {
    const current = root.current?.querySelector('.step.current')
    const guide = current?.closest('.guidescroll')
    if (!guide) return
    const rect = current.getBoundingClientRect(),
      bounds = guide.getBoundingClientRect()
    if (rect.bottom > bounds.bottom) guide.scrollTop += rect.bottom - bounds.bottom + 10
    else if (rect.top < bounds.top) guide.scrollTop += rect.top - bounds.top - 10
  }, [index, physical])
  useDeviceClock(w, dispatch, !!result)
  if (result) return <Result />
  const title = office ? 'Virtual office' : desk ? tickets[w.ticket][0] : labs[lab][1]
  const error = toast && (w.errors.at(-1) === toast || toast.startsWith('Claim this'))
  const target = (id) => {
    switchTo('desktop')
    if (desk) view('Ticket')
    dispatch('use', { id, surface: 'desktop' })
  }
  const selectView = (key) => {
    view(key)
    panel(true)
  }
  return (
    <div
      ref={root}
      className={'station ' + (side && !exploring ? 'withguide ' : '') + (expanded ? 'immersive' : '')}
    >
      <div className="labnav">
        <button className="labbrand" aria-label="Lab menu" onClick={() => show(!menu)}>
          <img src={import.meta.env.BASE_URL + 'logo.svg'} alt="" />
          <b>LabDesk</b>
          <ChevronDown size={15} />
        </button>
        <span className="navdivider" />
        {!work ? (
          <div className="hosts">
            {desk && (
              <button
                onClick={() => {
                  navigate('incident')
                  view('Guide')
                }}
                className={incident ? 'active' : ''}
              >
                <Icon id="desk" size={16} />
                Incident
              </button>
            )}
            {devices(w)
              .filter((n) => !appliance(n) || n === d)
              .map((n) => {
                const I = appliance(n) ? SquareTerminal : n.kind === 'Server' ? Server : Monitor
                return (
                  <button
                    key={n.id}
                    className={!printer && !incident && !topo && !rack && d === n ? 'active' : ''}
                    title={n.host + ' · ' + n.ip}
                    onClick={() => target(n.id)}
                  >
                    <I size={16} />
                    {n.host}
                    <i className={n.on && linked(w, n) ? 'green' : 'gray'} />
                  </button>
                )
              })}
            <button
              className={!incident && topo ? 'active' : ''}
              onClick={() => {
                navigate('topology')
              }}
            >
              <Network size={16} />
              Topology
            </button>
            {(office || (desk && w.ticket === 'printer')) && (
              <button className={printer ? 'active' : ''} onClick={() => navigate('printer')}>
                PR01
              </button>
            )}
            <button className={rack ? 'active' : ''} onClick={() => navigate('rack')}>
              <Server size={16} />
              Rack view
            </button>
          </div>
        ) : (
          <div className="hostlabel">
            <Icon id={lab} />
            {names[lab]}
          </div>
        )}
        <div className="labactions">
          {!physical && (
            <button
              className="shopjump"
              aria-label="3D labs"
              onClick={() => show(menu === '3d' ? false : '3d')}
            >
              3D Labs
            </button>
          )}
          <span className="sync" title={status}>
            <CloudCheck size={16} />
            {status.startsWith('Saving')
              ? 'Saving…'
              : status.includes('failed')
                ? 'Sync failed'
                : status.includes('full')
                  ? 'Storage full'
                  : status.startsWith('Local')
                    ? 'Saved locally'
                    : 'Saved'}
          </span>
          {exam && <Clock />}
          <button
            aria-label="Toggle workspace size"
            title="Focus mode"
            onClick={() => expand(!expanded)}
          >
            {expanded ? <Minimize /> : <Maximize />}
          </button>
          <button
            aria-label="Toggle lab guide"
            title="Toggle lab guide"
            onClick={() => {
              if (expanded) {
                expand(false)
                panel(true)
              } else panel(!side)
            }}
          >
            {side ? <PanelRightClose /> : <PanelRightOpen />}
          </button>
          <button
            className="exitlab"
            aria-label="Exit lab"
            title="Exit lab"
            onClick={() => go(desk ? 'desk' : 'dashboard')}
          >
            <ArrowLeft />
            <span>Exit lab</span>
          </button>
        </div>
      </div>
      {menu && (
        <>
          <div className="menushade" onPointerDown={() => show(false)} />
          <div className={'stationmenu ' + (menu === '3d' ? 'quick3d' : '')}>
            {Object.keys(names)
              .filter((k) =>
                menu === '3d'
                  ? ['hardware', 'teardown', 'cable', 'installation'].includes(k)
                  : !['admin', 'virtual'].includes(k),
              )
              .map((k) => (
                <button
                  key={k}
                  onClick={() => {
                    show(false)
                    go(k)
                  }}
                >
                  <Icon id={k} size={16} />
                  {names[k]}
                  {['hardware', 'cable', 'teardown', 'installation'].includes(k) && (
                    <small aria-hidden="true" style={{ color: '#0656cc' }}>
                      3D
                    </small>
                  )}
                </button>
              ))}
          </div>
        </>
      )}
      <div className="workarea">
        <div className="surface">
          {physical ? (
            <React.Suspense fallback={<div className="center">Preparing the 3D workbench…</div>}>
              {w.screen && <DeviceView />}
              <Workshop3D setExploring={setExploring} guide={mode === 'Guided' || hint} />
            </React.Suspense>
          ) : work ? (
            <div className="center">
              <p>This saved 2D lab is read-only. Restart to begin a new 3D attempt.</p>
              <Button onClick={() => ask(true)}>Restart lab</Button>
            </div>
          ) : (
            <>
              {incident && <Incident remote={() => target('PC01')} notice={error ? '' : toast} />}
              {printer && (
                <React.Suspense fallback={<div className="center">Preparing printer…</div>}>
                  <PrinterBench />
                </React.Suspense>
              )}
              {rack && <Rack desktop={target} />}
              {topo && <Topology desktop={() => navigate('desktop')} />}
              <div className="deviceframe" hidden={printer || topo || incident || rack}>
                {net ? (
                  <div className="appliance">
                    <div className="line">
                      <strong>{d.host} · Console • 9600 baud</strong>
                      <button onClick={() => dispatch('power')}>
                        <Power size={15} />
                        {d.on ? 'Power off' : 'Power on'}
                      </button>
                    </div>
                    {d.on && <Console key={d.id} shell="IOS" />}
                  </div>
                ) : d.powerState ? (
                  <Screen key={d.id} visible={!printer && !topo && !incident && !rack} />
                ) : (
                  <Desktop key={w.device + d.on} visible={!printer && !topo && !incident && !rack} />
                )}
              </div>
            </>
          )}
          {!physical &&
            toast &&
            (!incident || error) &&
            (error || !d.prefs?.quiet || work || topo || desk) &&
            (error && !work && !topo ? (
              <Dialog title={d.os + ' · ' + d.host} cancel={() => say('')}>
                <div className="flex gap-3">
                  <TriangleAlert color="#d38200" />
                  {toast}
                </div>
              </Dialog>
            ) : (
              <button role="status" onClick={() => say('')} className="osnotice">
                <span>
                  {error ? <TriangleAlert size={17} /> : <Info size={17} />}
                  {work ? names[lab] : d.host + '  ·  ' + d.os}
                  <X size={15} />
                </span>
                {toast}
              </button>
            ))}
        </div>
        {side && !expanded && !exploring && (
          <aside className="labguide">
            {office ? (
              <OfficeGuide {...{ w, target, mode }} />
            ) : (
              <>
                <div className="guidetabs">
                  {[...(desk ? ['Ticket'] : []), 'Guide', 'Activity'].map((key) => (
                    <button
                      key={key}
                      className={tab === key ? 'active' : ''}
                      onClick={() => selectView(key)}
                    >
                      {key === 'Guide' ? (
                        <BookOpen size={16} />
                      ) : key === 'Activity' ? (
                        <History size={15} />
                      ) : (
                        <Icon id="desk" size={16} />
                      )}
                      {key === 'Guide' ? 'Lab guide' : key}
                    </button>
                  ))}
                  <button aria-label="Hide guide" title="Hide guide" onClick={() => panel(false)}>
                    <X size={16} />
                  </button>
                </div>
                <div className="guidescroll">
                  {tab === 'Ticket' ? (
                    <div className="stack">
                      <Ticket />
                    </div>
                  ) : tab === 'Activity' ? (
                    <div className="labhistory">
                      <h3>Session activity</h3>
                      <p>{status}</p>
                      {(w.support.timeline || []).length
                        ? w.support.timeline.map((r, i) => (
                            <div key={i}>
                              <small>{new Date(r.time).toLocaleTimeString()}</small>
                              {r.msg}
                            </div>
                          ))
                        : w.logs.map((row, i) => <div key={i}>{row}</div>)}
                      {!w.logs.length && !w.support.timeline?.length && (
                        <p>Changes will appear here as you work.</p>
                      )}
                    </div>
                  ) : (
                    <>
                      <div className="modebar">
                        <span>{mode === 'Guided' ? 'Guided lab' : mode}</span>
                        <Clock3 size={13} />
                        {labs[lab][4]} min
                      </div>
                      <h2>{title}</h2>
                      <p>{desk ? tickets[w.ticket][6] : labs[lab][2]}</p>
                      {physical && mode !== 'Guided' && (
                        <div className="workorder">
                          <b>Work order</b>
                          {w.room ? (
                            <>
                              <div>PC01 · 192.168.50.100/24 · access VLAN 1</div>
                              <div>
                                Gateway .1 · DNS .10 · Verify all four peers and portal.example.com DNS
                                on PC01. Save a .txt record of IP, gateway, DNS and VLAN.
                              </div>
                              {patchPlan.map((pair) => (
                                <div key={pair[0]}>{pair.map(portName).join(' ↔ ')}</div>
                              ))}
                            </>
                          ) : w.rig ? (
                            <p>
                              {w.rig.down
                                ? 'Return all parts to the tray and inspect the full inventory.'
                                : 'LGA 1700 · 16 GB DDR5 dual channel · PCIe graphics · two SATA drives · NVMe system disk.'}
                            </p>
                          ) : (
                            <p>2 m UTP · eight verified paths · use the selected wiring standard.</p>
                          )}
                        </div>
                      )}
                      <div className="guidemeter">
                        <div className="line">
                          <b>Progress</b>
                          <span>
                            {goals.filter((r) => r[1]).length} of {goals.length} steps
                          </span>
                        </div>
                        <Progress value={percent(w)} />
                      </div>
                      {(!physical || mode === 'Guided') && (
                        <div className="steps">
                          {goals.map(([label, done, help], i) => (
                            <div
                              key={i}
                              className={'step ' + (done ? 'done' : index === i ? 'current' : '')}
                            >
                              <i>{done ? <Check size={14} /> : i + 1}</i>
                              <div>
                                <b>{label}</b>
                                {desk && !exam && i === 6 && (
                                  <div className="closure-progress">
                                    <div>
                                      {resolutionDocumented(w.support) ? '✓' : '○'} Document the
                                      resolution
                                    </div>
                                    <div>
                                      {w.support.closed ? '✓' : '○'} Resolve and close the incident
                                    </div>
                                  </div>
                                )}
                                {index === i && !exam && (mode === 'Guided' || hint) && (
                                  <Hint text={help} />
                                )}
                                {index === i && mode === 'Guided' && (
                                  <Walkthrough key={i} index={i} w={w} />
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                      {physical && hint && mode === 'Practice' && index >= 0 && (
                        <Hint text={goals[index][2]} />
                      )}
                      {mode === 'Practice' && index >= 0 && (
                        <button className="link" onClick={() => toggle(!hint)}>
                          <Lightbulb size={15} />
                          {hint ? 'Hide' : 'Show'} hint
                        </button>
                      )}
                      {w.errors.length > 0 && (
                        <p className="mistake">
                          {w.errors.length} mistakes · {w.errors.at(-1)}
                        </p>
                      )}
                    </>
                  )}
                </div>
                <div className="guidefoot">
                  <button title="Restart lab" aria-label="Restart lab" onClick={() => ask(true)}>
                    <RotateCcw size={16} />
                  </button>
                  <Button
                    disabled={!exam && (index >= 0 || !!conversation.pending)}
                    title={!exam && index >= 0 ? goals[index][0] : undefined}
                    onClick={() => finish()}
                  >
                    {exam ? 'Submit assessment' : 'Finish lab'}
                    <CheckCircle2 size={16} />
                  </Button>
                </div>
              </>
            )}
          </aside>
        )}
      </div>
      <div className="labstatus">
        <span>
          {work ? <Icon id={lab} size={14} /> : <Monitor size={14} />}
          {work ? 'Technician bench' : d.host + '  ·  ' + (d.os || 'Setup')}
        </span>
        {!work && (
          <>
            <span>{d.ip}</span>
            <span>
              <i className={linked(w, d) ? 'green' : 'gray'} />
              {linked(w, d) ? 'Connected' : 'Disconnected'}
            </span>
          </>
        )}
        <span>LabDesk simulation</span>
      </div>
      {reset && (
        <Modal title="Restart this lab?" close={() => ask(false)}>
          <div className="stack">
            <p>This replaces this attempt and its saved device settings.</p>
            <Button onClick={() => start(lab, mode, w.ticket, true)}>Restart lab</Button>
          </div>
        </Modal>
      )}
    </div>
  )
}
