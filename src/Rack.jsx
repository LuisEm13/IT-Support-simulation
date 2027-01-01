import React, { useState, useRef } from 'react'
import { useLab } from './ui'
import { health, pairOf } from './engine/infrastructure'
import { linked } from './engine/network'
import { port, linkUp } from './engine/ios'
import { Network, Server, Power, ArrowUpRight, Activity } from 'lucide-react'

const units = ['PP', 'SW01', 'R01', 'DC01', 'NAS', 'UPS']
const names = {
  PP: 'Copper patch panel',
  SW01: 'Access switch',
  R01: 'Edge router',
  DC01: 'Windows Server',
  NAS: 'Storage array',
  UPS: 'Rack power',
}
const light = (ok) => <i className={'lamp ' + (ok ? 'online' : '')} />
export default function Rack({ desktop }) {
  const {
    session: { w },
    dispatch,
  } = useLab()
  const [selected, select] = useState(w.view?.unit || 'PP'),
    [drag, setDrag] = useState(null)
  const d = w.nodes[selected],
    sw = w.nodes.SW01
  const ids = Object.keys(w.nodes)
    .filter((id) => id !== 'SW01')
    .sort((a, b) => (sw.portMap?.[a] || 99) - (sw.portMap?.[b] || 99))
  const powered = w.rack?.ups !== false,
    storage = powered && w.rack?.storage !== false
  const svg = useRef()
  const point = (e) => {
    const p = svg.current.createSVGPoint()
    p.x = e.clientX
    p.y = e.clientY
    return p.matrixTransform(svg.current.getScreenCTM().inverse())
  }
  function start(e, id, x, connected) {
    if (e.button !== 0) return
    e.preventDefault()
    e.stopPropagation()
    svg.current.setPointerCapture(e.pointerId)
    setDrag({ id, x, connected, at: point(e), start: point(e), pointer: e.pointerId })
  }
  function up(e) {
    if (!drag || drag.pointer !== e.pointerId) return
    const p = point(e)
    setDrag(null)
    if (Math.hypot(p.x - drag.start.x, p.y - drag.start.y) < 8) return
    if (
      (drag.connected && p.y > 178 && Math.abs(p.x - drag.x) < 38) ||
      (!drag.connected && Math.hypot(p.x - drag.x, p.y - 150) < 20)
    ) {
      dispatch('link', { a: drag.id, b: 'SW01' })
    }
  }
  const inspect = (id) => {
    select(id)
    dispatch('rackInspect', { id })
  }
  const at = (i) => 95 + i * Math.min(72, 480 / Math.max(ids.length - 1, 1))
  return (
    <section className="serverhall">
      <div className="aisle">
        <div className="aislehead">
          <b>
            <Server size={18} /> MDF-01　/　Rack A
          </b>
          <span>
            {light(powered)} {powered ? 'UPS output on' : 'Output off'}
          </span>
        </div>
        <div className="rackscroll">
          <svg
            viewBox="0 0 660 575"
            className="cabinet"
            ref={svg}
            onPointerMove={(e) => {
              if (drag && drag.pointer === e.pointerId) setDrag({ ...drag, at: point(e) })
            }}
            onPointerUp={up}
            onPointerCancel={() => setDrag(null)}
            onLostPointerCapture={() => setDrag(null)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') setDrag(null)
            }}
          >
            <defs>
              <linearGradient id="steel" x2="0" y2="1">
                <stop stopColor="#607184" />
                <stop offset=".08" stopColor="#3b4858" />
                <stop offset="1" stopColor="#182330" />
              </linearGradient>
              <linearGradient id="metal">
                <stop stopColor="#657888" />
                <stop offset=".4" stopColor="#293644" />
                <stop offset="1" stopColor="#647687" />
              </linearGradient>
              <pattern id="grill" width="7" height="7" patternUnits="userSpaceOnUse">
                <rect width="7" height="7" fill="#232d37" />
                <circle cx="3.5" cy="3.5" r="2.35" fill="#090f18" />
              </pattern>
            </defs>
            <rect
              x="20"
              y="5"
              width="620"
              height="563"
              rx="8"
              fill="#080f17"
              stroke="#384c5e"
              strokeWidth="6"
            />
            {[35, 604].map((x) => (
              <g key={x}>
                <rect x={x} y="11" width="22" height="549" fill="url(#metal)" />
                {Array.from({ length: 35 }, (_, i) => (
                  <rect key={i} x={x + 7} y={17 + i * 15.6} width="8" height="7" rx="1" fill="#0c141f" />
                ))}
              </g>
            ))}
            {units.map((id, i) => {
              const y = [24, 110, 220, 278, 371, 473][i],
                h = [65, 82, 50, 86, 93, 76][i],
                on =
                  id === 'NAS' ? storage : id === 'UPS' ? powered : id === 'PP' ? true : w.nodes[id].on
              return (
                <g
                  key={id}
                  role="button"
                  tabIndex="0"
                  aria-label={'Inspect ' + id}
                  onClick={() => inspect(id)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') inspect(id)
                  }}
                  className="rackunit"
                >
                  <rect
                    x="55"
                    y={y}
                    width="550"
                    height={h}
                    rx="3"
                    fill="url(#steel)"
                    stroke={selected === id ? '#43dbff' : '#687888'}
                    strokeWidth={selected === id ? 2 : 1}
                  />
                  {[65, 595].map((x) => (
                    <g key={x}>
                      {[y + 10, y + h - 10].map((top) => (
                        <circle
                          key={top}
                          cx={x}
                          cy={top}
                          r="4"
                          fill="#9eacbb"
                          stroke="#071727"
                          strokeWidth="2"
                        />
                      ))}
                    </g>
                  ))}
                  <text x="80" y={y + 17} className="unitname">
                    {id === 'NAS' || id === 'UPS' ? id + '01' : id}　 {names[id]}
                  </text>
                  {i > 0 && <circle cx="575" cy={y + 14} r="4" fill={on ? '#60f4c9' : '#ff9c59'} />}
                  {i === 2 && (
                    <>
                      <rect x="80" y={y + 23} width="297" height="18" fill="url(#grill)" />
                      {[0, 1, 2, 3].map((n) => (
                        <g key={n}>
                          <rect
                            x={412 + n * 36}
                            y={y + 14}
                            width="29"
                            height="22"
                            fill="#0c151f"
                            stroke="#9bafbf"
                          />
                          <rect
                            x={415 + n * 36}
                            y={y + 16}
                            width="6"
                            height="3"
                            fill={n === 0 && linked(w, w.nodes.R01) ? '#5afabc' : '#635e50'}
                          />
                        </g>
                      ))}
                    </>
                  )}
                  {(i === 3 || i === 4) && (
                    <>
                      {Array.from({ length: i === 3 ? 5 : 10 }, (_, j) => (
                        <g key={j}>
                          <rect
                            x={81 + j * 48}
                            y={y + 25}
                            width="44"
                            height="51"
                            rx="2"
                            fill="#0b141f"
                            stroke="#8195a6"
                          />
                          <rect x={86 + j * 48} y={y + 28} width="34" height="35" fill="url(#grill)" />
                          <rect
                            x={87 + j * 48}
                            y={y + 66}
                            width="12"
                            height="4"
                            fill={on ? '#4cdba5' : '#534c44'}
                          />
                        </g>
                      ))}
                      {i === 3 && (
                        <>
                          <rect x="333" y={y + 25} width="234" height="50" fill="url(#grill)" />
                          <rect
                            x="358"
                            y={y + 39}
                            width="178"
                            height="23"
                            fill="#152831"
                            stroke="#728fa5"
                          />
                          <text x="373" y={y + 54}>
                            {on ? w.nodes.DC01.ip : 'STANDBY'}
                          </text>
                        </>
                      )}
                    </>
                  )}
                  {i === 5 && (
                    <>
                      <rect x="81" y={y + 22} width="293" height="44" fill="url(#grill)" />
                      <rect
                        x="392"
                        y={y + 21}
                        width="171"
                        height="43"
                        rx="4"
                        fill="#10252d"
                        stroke="#94a1a9"
                      />
                      <text x="406" y={y + 47}>
                        {on ? 'AC ONLINE   /   230 V' : 'OUTPUT DISABLED'}
                      </text>
                    </>
                  )}
                </g>
              )
            })}
            {ids.map((id, i) => {
              const x = at(i),
                connected = !!pairOf(w, id, 'SW01'),
                on = connected && linkUp(w, id, 'SW01'),
                p = drag?.id === id ? drag.at : { x, y: connected ? 150 : 201 },
                color = id === 'DC01' ? '#e9b149' : id === 'R01' ? '#77dabd' : '#3c9af4'
              return (
                <g key={id}>
                  <text textAnchor="middle" x={x} y={57}>
                    {id}
                  </text>
                  {[73, 150].map((y) => (
                    <g key={y} onClick={() => inspect(y === 73 ? 'PP' : 'SW01')}>
                      <rect
                        x={x - 14}
                        y={y - 11}
                        width="28"
                        height="22"
                        rx="1"
                        fill="#030810"
                        stroke={drag?.id === id ? '#49f9ec' : '#9aa9bc'}
                      />
                      <rect
                        x={x - 11}
                        y={y - 9}
                        width={5}
                        height={4}
                        fill={on ? '#6af6b7' : '#76604a'}
                      />
                    </g>
                  ))}
                  <text textAnchor="middle" x={x} y={181}>
                    {sw.portMap?.[id] || '·'}
                  </text>
                  <path
                    d={
                      'M' +
                      x +
                      ' 73 C ' +
                      (x + 32) +
                      ' 101 ' +
                      (p.x + 21) +
                      ' ' +
                      (p.y - 4) +
                      ' ' +
                      p.x +
                      ' ' +
                      p.y
                    }
                    stroke={color}
                    strokeWidth="7"
                    fill="none"
                    pointerEvents="none"
                  />
                  <rect x={x - 7} y="68" width="14" height="13" rx="2" fill={color} />
                  <g
                    className="rackplug"
                    data-plug={id}
                    onPointerDown={(e) => start(e, id, x, connected)}
                  >
                    <rect x={p.x - 15} y={p.y - 13} width="30" height="28" fill="transparent" />
                    <rect
                      x={p.x - 8}
                      y={p.y - 10}
                      width="16"
                      height="19"
                      rx="3"
                      fill={color}
                      stroke="#adc9dc"
                    />
                    <rect x={p.x - 5} y={p.y + 1} width="10" height="6" fill="#cad8e2" />
                  </g>
                </g>
              )
            })}
          </svg>
        </div>
      </div>
      <div className="rackdetail">
        <small>RACK A　/　FRONT</small>
        <h2>{names[selected] || d?.host}</h2>
        <p>
          Inspect a faceplate. Drag a plug down to release it, or lift a loose plug into the jack
          directly above it.
        </p>
        {d && (
          <>
            <b>
              {light(d.on)} {d.host} · {d.on ? 'On' : 'Off'}
            </b>
            <code>
              {d.ip}/{d.prefix} · VLAN {d.vlan}
            </code>
            <button onClick={() => desktop(d.id)}>
              Open {['Router', 'Switch'].includes(d.kind) ? 'console' : 'desktop'}{' '}
              <ArrowUpRight size={15} />
            </button>
          </>
        )}
        {['UPS', 'NAS'].includes(selected) && (
          <button onClick={() => dispatch('rack', { unit: selected })}>
            <Power size={15} />
            {selected === 'UPS'
              ? powered
                ? 'Turn off rack output'
                : 'Restore rack output'
              : storage
                ? 'Stop storage array'
                : 'Start storage array'}
          </button>
        )}
        <h3>
          <Network size={15} /> Patch schedule
        </h3>
        {ids.map((id) => (
          <button className="portline" key={id} onClick={() => desktop(id)}>
            <span>
              {light(pairOf(w, id, 'SW01') && linkUp(w, id, 'SW01'))} {id}
            </span>
            <span>{pairOf(w, id, 'SW01') ? 'Gi0/' + port(w, sw, id).n : 'Unpatched'}</span>
          </button>
        ))}
        <h3>
          <Activity size={15} /> Service status
        </h3>
        {health(w).map(([name, ok]) => (
          <div key={name}>
            {light(ok)} {name}
          </div>
        ))}
      </div>
    </section>
  )
}
