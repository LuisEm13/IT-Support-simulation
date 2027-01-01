import React, { useState } from 'react'
import {
  Network,
  Server,
  Laptop,
  Monitor,
  Router,
  Power,
  Plus,
  SquareTerminal,
  Cable,
} from 'lucide-react'
import { appliance, linkUp, port, ports } from './engine/ios'
import { useLab, Button } from './ui'
import { devices, linked } from './engine/network'
import { NetworkSettings, Action } from './Controls'
import { Grid, Glyph, Popup, point } from './windows/Chrome'
function TopologyIcon({ kind }) {
  if (kind === 'Switch' || kind === 'Router')
    return (
      <svg className="netgear" viewBox="0 0 64 40" width="56" height="35">
        {kind === 'Router' ? (
          <>
            <path d="M5 13v14a27 11 0 0 0 54 0V13" fill="#225573" />
            <ellipse cx="32" cy="13" rx="27" ry="11" fill="#367faa" />
            <path
              stroke="white"
              strokeWidth="2"
              fill="none"
              d="m15 9 13 3-4-4m25 1-12 4 5-5M28 15l-12 3 4-4m17 1 12 3-4-4"
            />
          </>
        ) : (
          <>
            <path d="M2 18 17 6h45L49 19H2" fill="#327b9f" />
            <path d="m49 19 13-13v14L49 32Z" fill="#143a51" />
            <path d="M2 19h47v13H2Z" fill="#20536d" />
            <path
              d="M17 10h31m-7-2 7 2-7 2m0 3H11l7 2m-7-2 7-2"
              fill="none"
              stroke="#eefaff"
              strokeWidth="1.3"
            />
            {Array.from({ length: 8 }, (_, i) => (
              <rect
                key={i}
                x={5 + i * 5.4}
                y="23"
                width="3.5"
                height="5"
                fill="#0b263b"
                stroke="#abbec4"
                strokeWidth=".5"
              />
            ))}
          </>
        )}
      </svg>
    )
  if (kind === 'Laptop') return <Laptop size={32} />
  return <Glyph size={34} name={kind === 'Server' ? 'Server Manager' : 'This PC'} />
}
export default function Topology({ desktop }) {
  const {
      session: { w },
      dispatch,
    } = useLab(),
    d = w.nodes[w.device],
    nodes = devices(w)
  const [kind, set] = useState('PC'),
    [wire, draw] = useState(null),
    [menu, show] = useState(null)
  const pos = { SW01: [50, 42], R01: [50, 14], DC01: [17, 42], PC01: [32, 72], PC02: [68, 72] }
  nodes
    .slice(5)
    .forEach(
      (v, i) =>
        (pos[v.id] =
          i < 2 ? [83, 20 + i * 30] : [12 + ((i - 2) % 4) * 25, 98 + Math.floor((i - 2) / 4) * 26]),
    )
  const height = nodes.length <= 7 ? 90 : nodes.length <= 11 ? 115 : 142
  const trace = (e) => {
    const rect = e.currentTarget.getBoundingClientRect()
    return {
      x: ((e.clientX - rect.left) * 100) / rect.width,
      y: ((e.clientY - rect.top) * height) / rect.height,
    }
  }
  const release = (e) => {
    if (!wire) return
    const target = document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-endpoint]')
      ?.dataset.endpoint
    if (target && target !== wire.source) dispatch('link', { a: wire.source, b: target })
    draw(null)
  }
  const info = ports(w, d).map((id) => {
    const p = port(w, d, id)
    return [
      'Gi0/' + p.n,
      w.nodes[id].host,
      'Ethernet',
      p.mode,
      p.vlan,
      p.ip || d.ip,
      !p.on ? 'Admin down' : linkUp(w, d.id, id) ? 'Up' : 'Down',
    ]
  })
  const choose = (n) => dispatch('use', { id: n.id })
  return (
    <div className="topology">
      <div className="netbar">
        <b>
          <Network size={16} />
          Logical topology
        </b>
        <span>
          {nodes.length} devices　{w.links.length} links
        </span>
        <select aria-label="New device" value={kind} onChange={(e) => set(e.target.value)}>
          {['PC', 'Laptop', 'Switch', 'Router', 'Server'].map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
        <Action type="add" p={{ kind }}>
          <Plus size={15} />
          Add
        </Action>
        <span>
          <Cable size={15} /> Drag between device sockets to patch. Repeat to unplug.
        </span>
      </div>
      <div className="mapscroll">
        <div
          className="map"
          onPointerMove={(e) => {
            if (wire) draw({ ...wire, ...trace(e) })
          }}
          onPointerUp={release}
          onPointerCancel={() => draw(null)}
          style={{ height: height * 4.9 }}
        >
          <svg viewBox={'0 0 100 ' + height} preserveAspectRatio="none">
            {w.links.map(([a, b]) => (
              <line
                key={a + b}
                x1={pos[a][0]}
                y1={pos[a][1]}
                x2={pos[b][0]}
                y2={pos[b][1]}
                stroke={linkUp(w, a, b) ? '#39556e' : '#e56061'}
                strokeDasharray={linkUp(w, a, b) ? '' : '5 4'}
                strokeWidth="2"
                vectorEffect="non-scaling-stroke"
              />
            ))}
            {wire && (
              <line
                x1={pos[wire.source][0]}
                y1={pos[wire.source][1]}
                x2={wire.x}
                y2={wire.y}
                stroke="#0d72cf"
                strokeWidth="3"
                strokeDasharray="6 3"
                vectorEffect="non-scaling-stroke"
              />
            )}
          </svg>
          {w.links.map(([a, b]) => {
            const src = appliance(w.nodes[b]) ? b : a,
              dst = src === b ? a : b
            return (
              <span
                key={a + b}
                className="netlabel"
                style={{
                  left: (pos[src][0] + pos[dst][0]) / 2 + '%',
                  top: ((pos[src][1] + pos[dst][1]) / 2 / height) * 100 + '%',
                }}
              >
                <i className={linkUp(w, a, b) ? 'green' : 'gray'} />
                Gi0/{port(w, w.nodes[src], dst).n}
              </span>
            )
          })}
          {nodes.map((n) => {
            const [x, y] = pos[n.id]
            return (
              <button
                key={n.id}
                onClick={() => choose(n)}
                data-endpoint={n.id}
                aria-label={'Select ' + n.host}
                onDoubleClick={desktop}
                onContextMenu={(e) => {
                  choose(n)
                  show(point(e))
                }}
                className={'device ' + (d.id === n.id ? 'focus' : '')}
                style={{ left: x + '%', top: (y / height) * 100 + '%' }}
              >
                <TopologyIcon kind={n.kind} />
                <span
                  className="patchgrip"
                  data-grip={n.id}
                  title={'Drag cable from ' + n.host}
                  onPointerDown={(e) => {
                    if (e.button !== 0) return
                    e.preventDefault()
                    e.currentTarget.setPointerCapture(e.pointerId)
                    draw({ source: n.id, x, y })
                  }}
                >
                  <Cable size={14} />
                </span>
                <strong>
                  <span className={linked(w, n) ? 'up' : 'down'} />
                  {n.host}
                </strong>
                <small>{n.ip}</small>
                <small>VLAN {n.vlan}</small>
              </button>
            )
          })}
        </div>
      </div>
      <div className="netbar">
        <b>
          {d.host} · {d.kind}
        </b>
        <span>{d.mac}</span>
        <Action type="power">
          <Power size={15} />
          {d.on ? 'Power off' : 'Power on'}
        </Action>
        <Button onClick={desktop}>
          {appliance(d) ? (
            <>
              <SquareTerminal size={16} />
              Open CLI
            </>
          ) : (
            <>
              <Monitor size={15} />
              Desktop
            </>
          )}
        </Button>
      </div>
      <Grid head={['Port', 'Peer', 'Link type', 'Mode', 'VLAN', 'Local IP', 'State']} rows={info} />
      {d.on && (
        <div className="netfields">
          <NetworkSettings key={d.id + d.ip} />
        </div>
      )}
      {menu && (
        <Popup
          at={menu}
          onClose={() => show(null)}
          items={[
            [appliance(d) ? 'Open CLI' : 'Desktop', desktop, Monitor],
            [d.on ? 'Power off' : 'Power on', () => dispatch('power'), Power],
          ]}
        />
      )}
    </div>
  )
}
