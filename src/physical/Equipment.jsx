import React, { Suspense, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as T from 'three'
import { specs, nextPart } from '../engine/rig'
import { tools, fixtures, ends, occupied, plan, connected, reference } from '../engine/wiring'
import { wireNames } from '../engine/catalog'
import { linked } from '../engine/network'
import { anchor, direction } from '../engine/direct'
import {
  bin,
  kit,
  trayIds,
  trayScale,
  studSites,
  studStock,
  studMask,
  fasteners,
  screwMask,
  clip,
  clipCount,
  unlocked,
  position,
  cables,
  contacts,
  toolPos,
  cord,
  activeEnd,
  slotsOf,
  wireEnd,
  pinX,
  pairBase,
  split,
  donePlug,
  roomBin,
  benchLead,
  looseLead,
  socket,
} from '../engine/mounts'
import { Asset, Part, Mark, Cube, Dot, Lead, Ring } from './Objects'
import { harness, Loom } from './Loom'
import { wireColor } from './helpers'
const mint = '#35f5c4',
  brass = '#c49845',
  coal = '#1d2b38',
  silver = '#96a9bb',
  amber = '#ffac48'
const above = ([x, y, z], h) => [x, y + h, z]
const held = (g, k) => g?.moving && g.key === k
const where = (g, k, at) => (held(g, k) ? g.tip : at)
function Grip({ at, tag, size = [0.32, 0.23, 0.32] }) {
  return (
    <mesh position={at} userData={{ tag }}>
      <boxGeometry args={size} />
      <meshBasicMaterial transparent opacity={0} depthWrite={false} />
    </mesh>
  )
}
function Cylinder({ at, r, h, color, tag }) {
  return (
    <mesh castShadow position={at} userData={{ tag }}>
      <cylinderGeometry args={[r, r, h, 16]} />
      <meshStandardMaterial color={color} metalness={0.3} roughness={0.42} />
    </mesh>
  )
}
function Slide({ to, children }) {
  const ref = useRef(),
    initial = useRef(to),
    invalidate = useThree((s) => s.invalidate)
  useFrame((_, dt) => {
    const pos = ref.current.position,
      t = new T.Vector3(...to)
    if (pos.distanceTo(t) < 0.003) pos.copy(t)
    else {
      pos.lerp(t, Math.min(0.9, dt * 19))
      invalidate()
    }
  })
  return (
    <group ref={ref} position={initial.current}>
      {children}
    </group>
  )
}
function Catch({ id, n, r, g }) {
  const isOpen = !r.installed.includes(id) || unlocked(r, id, n),
    tag = 'clip:' + id + ':' + n,
    at = clip(id, n, isOpen)
  const drag = held(g, tag)
  return (
    <Slide to={drag ? g.tip : at}>
      <group userData={{ tag }}>
        <Cube
          at={[0, 0, 0]}
          size={id === 'gpu' ? [0.34, 0.2, 0.192] : [0.166, 0.27, 0.21]}
          color={isOpen ? mint : amber}
        />
        <Grip
          at={[0, 0.11, 0]}
          tag={tag}
          size={id === 'gpu' ? [0.39, 0.35, 0.33] : [0.23, 0.41, 0.36]}
        />
      </group>
    </Slide>
  )
}
function Frame({ r, g }) {
  const tip = where(g, 'lever', r.socketOpen ? kit.socketOpen : kit.socketClosed)
  const tilt = held(g, 'lever')
    ? Math.max(0, Math.min(1, (-tip[2] - 1.31) / 0.93))
    : r.socketOpen
      ? 1
      : 0
  const ref = useRef(),
    invalidate = useThree((s) => s.invalidate)
  useFrame((_, dt) => {
    const o = ref.current,
      target = -tilt * 1.31
    if (Math.abs(o.rotation.x - target) > 0.003) {
      o.rotation.x += (target - o.rotation.x) * Math.min(0.86, dt * 17)
      invalidate()
    }
  })
  return (
    <>
      <group position={[-2.73, 0.67, -2.25]} ref={ref}>
        {[1, -1].map((i) => (
          <Cube key={i} at={[i * 0.5, 0, 0.53]} size={[0.092, 0.055, 1.08]} color={silver} />
        ))}
        <Cube at={[0, 0, 1.027]} size={[1.08, 0.061, 0.085]} color={silver} />
        <Cube at={[0, 0, 0.061]} size={[1.08, 0.061, 0.085]} color={silver} />
      </group>
      <Lead path={[[-2.105, 0.64, -2.27], tip]} color={silver} r={0.045} tag="lever" />
      <Cube at={tip} tag="lever" size={[0.26, 0.117, 0.195]} color={r.socketOpen ? mint : amber} />
      <Grip at={tip} tag="lever" size={[0.34, 0.22, 0.38]} />
    </>
  )
}
function Bolt({ id, n, at, r, g, guide }) {
  const filled = screwMask(r, id) & (1 << n),
    engaged = g?.key === 'driver' && g.site?.name === id + ':' + n
  const required =
    id === 'panel' ? (r.closed ? !filled : filled) : id === nextPart(r) && (r.down ? filled : !filled)
  const scale = id === 'panel' ? 1.88 : 1.52
  return (
    <>
      <Cylinder at={at} r={0.098} h={0.028} color="#080f15" />
      {(filled || engaged) && (
        <Part
          angle={engaged ? (filled ? -1 : 1) * g.stroke * 12 : 0}
          tag=""
          id="screw"
          at={above(at, 0.017 + (engaged ? 0.135 * (filled ? g.fraction : 1 - g.fraction) : 0))}
          scale={scale}
        />
      )}
      {guide && !!required && <Ring at={above(at, 0.09)} r={id === 'panel' ? 0.215 : 0.151} />}
    </>
  )
}
function RigTools({ w, g }) {
  const tip = where(g, 'driver', kit.driver),
    sign = g?.site?.motion === 'undo' ? -1 : 1
  return (
    <>
      {held(g, 'driver') ? (
        <group position={tip} rotation-y={sign * g.stroke * 0.23}>
          <group rotation-x={-Math.PI / 2} scale={0.85}>
            <group position={[0, -0.22, 1.87]}>
              <Suspense fallback={null}>
                <Asset id="driver" />
              </Suspense>
            </group>
          </group>
        </group>
      ) : (
        <Part id="driver" at={tip} scale={0.868} />
      )}
      <group position={where(g, 'glass', kit.glass)} userData={{ tag: 'glass' }}>
        <mesh rotation-x={Math.PI / 2}>
          <torusGeometry args={[0.433, 0.059, 8, 36]} />
          <meshStandardMaterial color={silver} />
        </mesh>
        <mesh rotation-x={-Math.PI / 2}>
          <circleGeometry args={[0.43, 30]} />
          <meshBasicMaterial color="#91cefa" transparent opacity={0.34} />
        </mesh>
        <Cube at={[0, 0, 0.814]} size={[0.18, 0.17, 0.82]} color="#1a212b" />
      </group>
      {w.rig.down && (
        <Cube
          tag="sponge"
          at={where(g, 'sponge', kit.sponge)}
          size={[0.62, 0.23, 0.52]}
          color="#fbf6e3"
        />
      )}
      {Array.from({ length: 8 }, (_, i) => (
        <Part
          key={i}
          id="screw"
          tag=""
          scale={1.64}
          at={[-7.68 + (i % 2) * 0.53, 0.11, 0.27 + Math.floor(i / 2) * 0.35]}
        />
      ))}
    </>
  )
}
export function Rig({ w, guide, labels, selected, explode, grip: g, task }) {
  const r = w.rig,
    mask = studMask(r),
    supply = r.supply ?? (r.down ? 0 : 63),
    show = !r.panel || explode
  const ac = where(g, 'ac', r.ac ? kit.inlet : kit.ac)
  return (
    <>
      <Cube at={[5.59, 0.06, 0]} size={[4.98, 0.117, 8.19]} color="#1c3244" />
      {trayIds.map((id, i) => {
        const [x, y, z] = bin(id),
          stored = r.tray.includes(id),
          present = r.installed.includes(id),
          atStock = r.down ? stored : !present
        const hint = guide && task?.key === id
        const highlight = hint || selected === id
        return (
          <group key={id}>
            <Cube
              at={[x, 0.128, z]}
              size={[1.56, 0.044, 1.065]}
              color={highlight ? '#346777' : '#2b4252'}
            />
            {labels && (
              <Mark at={[x, 0.25, z + 0.386]} small on={highlight || r.checked.includes(id)}>
                {r.checked.includes(id) ? '✓ ' : ''}
                {short[id] || specs[id][0]}
              </Mark>
            )}
            {id === 'studs' ? (
              <>
                {Array.from({ length: 6 }, (_, i) => {
                  const installed = !!(mask & (1 << i)),
                    stock = !!(supply & (1 << i))
                  return (
                    <React.Fragment key={i}>
                      {stock && <Stud tag={'stud:' + i} at={where(g, 'stud:' + i, studStock(i))} />}
                      {show && installed && (
                        <Stud tag={'usedStud:' + i} at={where(g, 'usedStud:' + i, studSites[i])} />
                      )}
                    </React.Fragment>
                  )
                })}
              </>
            ) : (
              ((present && show) || atStock) && (
                <RigPart {...{ g, id, r, explode, labels, present, highlight }} />
              )
            )}
          </group>
        )
      })}
      <RigTools w={w} g={g} />
      <Part at={position('case')} id="case" />
      <Cube at={[-1.15, 0.087, 4.4]} size={[7.61, 0.14, 0.76]} color="#273b4c" />
      {r.panel || held(g, 'panel') ? (
        <Part id="panel" at={where(g, 'panel', above(position('panel'), explode ? 6 : 0))} />
      ) : (
        <Part id="panel" at={kit.panel} scale={0.094} />
      )}
      {!r.panel && (
        <>
          <Cube tag="panel" at={[-1.23, 0.186, 4.38]} size={[6.83, 0.13, 0.53]} color="#546374" />
          {labels && <Mark at={[-1.23, 0.34, 4.4]}>SIDE PANEL</Mark>}
        </>
      )}
      {r.panel && labels && !explode && <Mark at={[-1.2, 2.84, 0]}>ATX · PC01</Mark>}
      <Cylinder
        at={kit.switch}
        tag="switch"
        r={0.202}
        h={held(g, 'switch') ? 0.034 : 0.112}
        color={r.live ? mint : amber}
      />
      <Grip at={kit.switch} tag="switch" size={[0.43, 0.32, 0.43]} />
      <Cube at={[-5.328, 0.88, 2.52]} size={[0.26, 0.41, 0.47]} color="#0a1522" />
      <Grip at={above(ac, 0.085)} tag="ac" size={[0.55, 0.37, 0.4]} />
      <Cube at={ac} size={[0.54, 0.33, 0.374]} color="#111a24" tag="ac" />
      <Cube at={above(ac, 0.18)} size={[0.18, 0.029, 0.25]} color={amber} tag="ac" />
      <Lead
        tag="ac"
        path={[ac, [ac[0] - 0.35, ac[1], ac[2]], [-7.48, 0.18, 2.89], [-8.38, 0.112, 3.99]]}
        r={0.083}
      />
      {labels && (
        <>
          <Mark at={[-6.84, 0.39, 3.53]}>AC</Mark>
          <Mark at={[-6.23, 0.28, -3.28]}>PH2</Mark>
        </>
      )}
      {!explode &&
        Object.entries(fasteners).map(
          ([id, list]) =>
            (id === 'panel' ? r.panel : show && r.installed.includes(id)) &&
            !held(g, id) &&
            list.map((at, n) => <Bolt key={id + n} {...{ id, n, at, r, g, guide }} />),
        )}
      {show && !explode && r.installed.includes('board') && !held(g, 'board') && (
        <>
          {!r.installed.includes('cooler') && <Frame r={r} g={g} />}
          {['ram1', 'ram2', 'gpu'].map((id) =>
            Array.from({ length: clipCount(id) }, (_, n) => <Catch key={id + n} {...{ id, n, r, g }} />),
          )}
        </>
      )}
    </>
  )
}
const short = {
  studs: 'Standoffs',
  board: 'ATX',
  cpu: 'LGA 1700',
  ram1: 'DDR5 · 1',
  ram2: 'DDR5 · 2',
  ddr4: 'DDR4',
  wrongCPU: 'AM5',
  gpu: 'GPU',
  psu: '650 W',
  paste: 'Paste',
  sata: 'SATA',
  hdd: 'HDD',
  ssd: 'SSD',
  drive: 'Drive lead',
  pcie: 'PCIe 8',
  eps: 'CPU 8',
  atx: 'ATX 24',
  front: 'F_PANEL',
  cooler: 'Cooler',
  nvme: 'M.2',
  fan: 'Fan',
}
function Stud({ at, tag }) {
  return (
    <group position={at} userData={{ tag }}>
      <Cylinder at={[0, 0.072, 0]} color={brass} r={0.105} h={0.149} />
      <Cylinder at={[0, 0.15, 0]} color={coal} r={0.052} h={0.009} />
      <Grip at={[0, 0.1, 0]} tag={tag} size={[0.28, 0.22, 0.298]} />
    </group>
  )
}
function RigPart({ id, present, r, g, explode, labels, highlight }) {
  const drag = held(g, id),
    x = position(id),
    offset =
      explode && present
        ? { board: 0.49, cpu: 3.1, cooler: 5.25, gpu: 2.17, paste: 4, psu: 1.55 }[id] || 2.67
        : 0
  const at = where(g, id, present ? above(x, offset) : bin(id))
  const angle = drag ? g.angle : present ? 0 : r.angle[id] || 0
  const cable = cables.includes(id),
    scale = drag || present ? 1 : trayScale[id] || 1
  return (
    <>
      <Part id={id} at={at} scale={scale} angle={angle} />
      {present && !drag && id === 'board' && (
        <Grip tag={id} at={above(at, 0.06)} size={[4.92, 0.14, 4.2]} />
      )}
      {id === 'paste' && !present && !drag && (
        <group position={at} userData={{ tag: id }}>
          <Cube at={[0, 0.117, 0]} size={[0.82, 0.187, 0.193]} color={silver} />
          <Cube at={[-0.482, 0.12, 0]} size={[0.205, 0.095, 0.094]} color={coal} />
        </group>
      )}
      {!present && !drag && <Grip tag={id} at={above(at, 0.149)} size={[1.33, 0.31, 0.89]} />}
      {present && !drag && !explode && cable && (
        <>
          <Grip tag={id} at={above(at, 0.245)} size={[0.42, 0.42, 0.384]} />
          <Cube tag={id} at={above(at, 0.35)} size={[0.136, 0.062, 0.152]} color={mint} />
        </>
      )}
      {cable && drag && (
        <Lead
          path={[at, above(at, 0.25), harness[id].at(-1)]}
          r={0.059}
          color={id === 'sata' ? '#dd5142' : coal}
        />
      )}
      {present && !drag && !explode && harness[id] && <Loom id={id} />}
      {present &&
        labels &&
        ((explode && ['cooler', 'cpu', 'gpu', 'psu'].includes(id)) ||
          (highlight && !explode && !drag)) && (
          <Mark at={above(at, id === 'gpu' || id === 'cooler' ? 1.86 : 0.75)} on>
            {short[id]}
          </Mark>
        )}
    </>
  )
}

export function Cable({ w, labels, guide, grip: g, tick }) {
  const c = w.cable,
    side = activeEnd(c),
    e = c.ends[side],
    s = e.stage,
    order = reference(c, side),
    complete = c.ends.every((x) => x.stage === 8)
  const tester = where(g, 'tester', c.pad ? cord.tester : toolPos.tester)
  return (
    <>
      {['Cat5e', 'Cat6'].map((id) => {
        const at = toolPos[id]
        return (
          <group key={id}>
            <Part id={id} at={at} scale={0.88} tag={c.cut ? '' : id} />
            {!c.cut && <Grip tag={id} at={[at[0] + 0.76, 0.245, at[2]]} size={[0.42, 0.38, 0.55]} />}
            {!c.cut && <Grip tag={id} at={above(at, 0.12)} size={[1.35, 0.24, 1.35]} />}
            {labels && <Mark at={above(at, 0.87)}>{id}</Mark>}
            {(held(g, id) || (!c.cut && c.category === id)) && (
              <Lead
                tag={id}
                path={[
                  [at[0] + 0.72, 0.25, at[2]],
                  [-5.15, 0.25, 1.02],
                  cord.cut,
                  where(g, id, cord.ruler),
                ]}
                color={id === 'Cat6' ? '#268ae1' : '#aab8c9'}
                r={0.119}
              />
            )}
          </group>
        )
      })}
      {['stripper', 'cutter', 'crimper'].map((id) => {
        const drag = held(g, id),
          t = drag ? g.tip : toolPos[id]
        return (
          <group key={id} position={t} rotation-y={drag ? (g.angle * Math.PI) / 180 : 0}>
            <Part id={id} at={[0, 0, drag ? 0.729 : 0]} scale={0.94} />
            {!drag && labels && <Mark at={[0, 0.31, -1.249]}>{tools[id]}</Mark>}
            {drag && (
              <>
                <Cube at={[0, 0.296, 0]} size={[0.285, 0.032, 0.084]} color={mint} />
                {[-1, 1].map((k) => (
                  <Cube
                    key={k}
                    at={[(g.site ? 1 - g.fraction : 1) * 0.198 * k, 0.236, 0]}
                    size={[0.064, 0.064, 0.28]}
                    color={silver}
                  />
                ))}
              </>
            )}
          </group>
        )
      })}
      <Grip at={above(tester, 0.235)} tag="tester" size={[1.97, 0.425, 2.52]} />
      <Part id="tester" tag="tester" at={tester} angle={held(g, 'tester') ? g.angle : 0}>
        {labels && (
          <Mark at={[0, 0.68, -1.4]} on={c.report?.pass}>
            {c.report ? (c.report.pass ? 'PASS' : 'FAIL') + ' · ' + (tick + 1) : 'LAN tester'}
          </Mark>
        )}
        {c.report &&
          [0, 1].map((col) =>
            c.report.map.map((match, i) => {
              const n = col ? Number(match) - 1 : i
              return (
                Number.isInteger(n) && (
                  <Dot
                    key={col + '-' + i}
                    at={[col ? 0.53 : -0.53, 0.663, -0.782 + n * 0.22]}
                    color={tick === i ? (c.report.pass ? '#65ff56' : '#ff7e3a') : '#284239'}
                    r={0.059}
                  />
                )
              )
            }),
          )}
      </Part>
      <Cube at={[6.49, 0.053, 1.87]} size={[2.55, 0.097, 3.16]} color="#334c61" />
      {!c.pad && labels && <Mark at={cord.tester}>TEST PAD</Mark>}
      {!c.cut ? (
        <>
          <Cube at={[0, 0.109, 1.02]} size={[4.49, 0.181, 0.69]} color={silver} />
          {Array.from({ length: 21 }, (_, i) => (
            <Cube
              key={i}
              at={[-1.94 + i * 0.194, 0.203, 0.79]}
              size={[0.023, 0.02, i % 5 ? 0.114 : 0.207]}
              color="#102032"
            />
          ))}
          {labels &&
            [0, 1, 2].map((i) => (
              <Mark key={i} at={[(i - 1) * 1.94, 0.287, 1.677]}>
                {i} m
              </Mark>
            ))}
        </>
      ) : (
        <>
          {!complete && (
            <>
              <Lead
                tag=""
                color={c.category === 'Cat6' ? '#217cb8' : '#acbacb'}
                r={0.261}
                path={[
                  [0, 0.31, s >= 2 ? 1.885 : -1.66],
                  [0, 0.31, 2.27],
                  [-0.17, 0.31, 3.57],
                  [-1.37, 0.31, 4.88],
                ]}
              />
              {labels && (
                <Mark at={[0, 0.622, 2.58]} on>
                  END {side ? 'B' : 'A'}
                </Mark>
              )}
              {s === 2 &&
                Array.from({ length: 4 }, (_, i) => {
                  const separated = !!(e.split & (1 << i)),
                    tag = 'pair:' + i,
                    base = where(g, tag, separated ? split(i) : pairBase(i))
                  return (
                    <group key={tag}>
                      {[0, 1].map((k) => {
                        const v = 2 * i + k
                        const path = Array.from({ length: 31 }, (_, j) => {
                          const a = j * 0.757 + k * Math.PI,
                            t = j / 30
                          return [
                            base[0] * t + (separated ? (k - 0.5) * 0.22 : Math.sin(a) * 0.105),
                            0.351 + (separated ? 0 : Math.cos(a) * 0.105),
                            1.93 + (base[2] - 1.93) * t,
                          ]
                        })
                        return (
                          <Lead
                            key={k}
                            tag={tag}
                            path={path}
                            color={wireColor[v]}
                            striped={!k}
                            r={0.077}
                          />
                        )
                      })}
                      <Grip tag={tag} at={base} size={[0.434, 0.21, 0.42]} />
                      {!separated && <Ring at={split(i)} r={0.174} />}
                    </group>
                  )
                })}
              {s >= 3 &&
                Array.from({ length: 8 }, (_, v) => {
                  const key = 'wire:' + v,
                    at = where(g, key, wireEnd(e, v))
                  const path = [
                    [0.046 * (v - 3.5), 0.31, 1.911],
                    [pinX(v) * 0.62, 0.34 + v * 0.041, 1.1],
                    [at[0], 0.34 + v * 0.031, 0.22],
                    [at[0], 0.34, -0.523],
                    at,
                  ]
                  return (
                    <group key={key}>
                      <Lead
                        path={path}
                        color={wireColor[v]}
                        striped={v % 2 === 0}
                        r={0.089}
                        tag={s <= 4 ? key : ''}
                      />
                      <Dot at={at} color="#e39d57" r={0.082} />
                      {s <= 4 && <Grip tag={key} at={at} size={[0.365, 0.325, 0.423]} />}
                    </group>
                  )
                })}
              {s >= 3 &&
                Array.from({ length: 8 }, (_, i) => {
                  const x = pinX(i),
                    has = slotsOf(e)[i] !== null
                  return (
                    <group key={i}>
                      <Cube
                        at={[x, 0.139, -2.27]}
                        size={[0.4, 0.087, 0.82]}
                        color={has ? '#43586b' : '#141f2f'}
                      />
                      {labels && (
                        <Mark small at={[x, 0.36, -2.982]} on={guide && slotsOf(e)[i] === order[i]}>
                          {i + 1}
                        </Mark>
                      )}
                    </group>
                  )
                })}
              {s >= 6 ? (
                <Housing at={cord.shell} pressed={s === 8} />
              ) : held(g, 'plug') ? (
                <Housing at={g.tip} angle={g.angle} />
              ) : (
                <Part id="plug" at={toolPos.plug} scale={0.8} />
              )}
              <group position={where(g, 'spare', cord.spare)} userData={{ tag: 'spare' }}>
                <Lead
                  path={[
                    [0, 0, 0],
                    [0.62, 0, 0.311],
                    [1.06, -0.095, 1.48],
                    [0.9, 0.02, 3.01],
                  ]}
                  color="#3493e1"
                  r={0.204}
                />
                <Grip tag="spare" at={[0, 0, 0]} size={[0.68, 0.49, 0.649]} />
                {labels && <Mark at={[0.146, 0.41, -0.42]}>END {side ? 'A' : 'B'}</Mark>}
              </group>
            </>
          )}
          {complete && (
            <>
              {['A', 'B'].map((name, i) => {
                const key = 'end:' + i,
                  at = where(g, key, donePlug(c, i))
                return (
                  <group key={key}>
                    <Part
                      tag={key}
                      id="plug"
                      at={at}
                      scale={c.docked?.[i] ? 0.39 : 0.656}
                      angle={held(g, key) ? g.angle : 0}
                    />
                    <Lead
                      tag={key}
                      path={[
                        at,
                        [at[0], 0.197, at[2] + 0.533],
                        [1 + i * 3, 0.139, 4.2],
                        [0, 0.123, 4.17],
                      ]}
                      color="#2c95ec"
                      r={0.126}
                    />
                    {labels && <Mark at={above(at, 0.44)}>END {name}</Mark>}
                  </group>
                )
              })}
              {!c.docked?.some(Boolean) && (
                <>
                  <Part id="plug" tag="spare" at={where(g, 'spare', cord.spare)} scale={0.58} />
                  <Mark at={above(cord.spare, 0.559)}>Rework {side ? 'A' : 'B'}</Mark>
                  <Lead
                    tag=""
                    path={[
                      [0, 0.24, 2.56],
                      [0, 0.26, 1.36],
                      [0, 0.26, 0.18],
                    ]}
                    color="#258fe1"
                    r={0.202}
                  />
                  <Mark at={[0, 0.56, 2.61]}>End {side ? 'B' : 'A'} · cut back</Mark>
                </>
              )}
            </>
          )}
        </>
      )}
    </>
  )
}
function Housing({ at, angle = 0, pressed = false }) {
  return (
    <group position={at} rotation-y={(angle * Math.PI) / 180}>
      <Cube at={[0, -0.199, 0.557]} size={[4.05, 0.135, 1.95]} color="#c1e0eb" alpha={0.54} />
      <Cube at={[0, 0.12, 0.557]} size={[4.05, 0.182, 1.95]} color="#dffbff" alpha={0.27} />
      {Array.from({ length: 8 }, (_, i) => (
        <group key={i}>
          <Cube
            at={[pinX(i), pressed ? 0.02 : 0.31, -0.171]}
            size={[0.14, 0.247, 0.531]}
            color="#ecb54d"
          />
          <Cube
            at={[pinX(i) + 0.229, -0.071, 0.54]}
            size={[0.037, 0.317, 1.99]}
            color="#b9d7dd"
            alpha={0.64}
          />
        </group>
      ))}
    </group>
  )
}
export function Room({ w, labels, guide, grip: g }) {
  const r = w.room,
    needed = plan.find((pair) => !connected(r, pair))
  return (
    <>
      {[-7.051, 7.05].map((x) => (
        <Cube key={x} at={[x, 0.032, 0]} size={[2.49, 0.066, 8.22]} color="#293e51" />
      ))}
      {Object.entries(fixtures).map(([id, [name, [x, z], , width, depth]]) => {
        const placed = !!r.placed[id],
          on = w.nodes[id] && linked(w, w.nodes[id]),
          drag = held(g, id)
        const pos = where(g, id, anchor(w, id))
        return (
          <group key={id}>
            {!placed && (
              <>
                <Cube at={[x, 0.019, z]} size={[width, 0.035, depth]} color="#6c8ea6" alpha={0.31} />
                {labels && <Mark at={[x, 0.073, z]}>{id}</Mark>}
              </>
            )}
            <Part id={id} at={pos} scale={placed || drag ? 1 : 0.427} angle={drag ? g.angle : 0} />
            {!placed && !drag && <Grip tag={id} at={above(pos, 0.203)} size={[1.91, 0.38, 0.88]} />}
            {labels && (
              <Mark
                at={above(pos, placed ? { DC01: 3.11, PC01: 2.51, LT01: 1.82 }[id] || 0.865 : 0.588)}
                on={on}
              >
                {id}
                {on ? ' · UP' : ''}
              </Mark>
            )}
            {placed && !drag && (
              <Grip tag={id} at={above(pos, 0.19)} size={[width * 0.93, 0.38, depth * 0.73]} />
            )}
            {placed &&
              !drag &&
              ends(id).map((port) => {
                const pt = socket(r, port),
                  wired = occupied(r, port) || r.partial?.a === port,
                  tag = 'connected:' + port
                return (
                  <group key={port}>
                    <Dot
                      at={pt}
                      r={0.098}
                      color={wired ? (on || !w.nodes[id] ? mint : amber) : '#899cb3'}
                    />
                    {wired && <Part id="plug" tag={tag} at={where(g, tag, pt)} scale={0.297} />}
                    {wired && <Grip tag={tag} at={pt} size={[0.435, 0.527, 0.586]} />}
                    {labels && (
                      <Mark
                        small
                        at={[pt[0], pt[1] + 0.107, pt[2] + 0.43]}
                        on={guide && needed?.includes(port)}
                      >
                        {port.split(':')[1]}
                      </Mark>
                    )}
                  </group>
                )
              })}
          </group>
        )
      })}
      {['stock', ...(r.custom && !r.cables.some((c) => c.lead === 'custom') ? ['custom'] : [])].map(
        (kind) => {
          const at = benchLead(kind),
            tag = 'cord:' + kind
          return (
            <group key={kind}>
              <Part id={kind === 'custom' ? 'Cat5e' : 'Cat6'} tag={tag} at={at} scale={0.81} />
              {!r.partial && (
                <Part
                  id="plug"
                  tag={tag}
                  at={where(g, tag, above(at, 0.538))}
                  angle={held(g, tag) ? g.angle : 0}
                  scale={0.49}
                />
              )}
              {labels && (
                <Mark at={[at[0], 0.31, at[2] - 0.926]}>
                  {kind === 'custom' ? 'My ' + r.custom.category : 'Stock Cat6'}
                </Mark>
              )}
              {held(g, tag) && (
                <Lead
                  path={[at, above(at, 0.67), g.tip]}
                  color={kind === 'custom' ? amber : '#469bef'}
                  r={0.067}
                />
              )}
            </group>
          )
        },
      )}
      {r.partial && (
        <>
          <Part
            id="plug"
            tag="cord:loose"
            at={where(g, 'cord:loose', looseLead)}
            scale={0.52}
            angle={held(g, 'cord:loose') ? g.angle : 0}
          />
          <Lead
            path={[
              where(g, 'connected:' + r.partial.a, socket(r, r.partial.a)),
              [-5.79, 0.17, 0.27],
              where(g, 'cord:loose', looseLead),
            ]}
            color={r.partial.lead === 'stock' ? '#45adf4' : amber}
            r={0.079}
          />
          <Mark at={above(looseLead, 0.671)} on>
            FREE END
          </Mark>
        </>
      )}
      {r.cables.map((c) => {
        const a = where(g, 'connected:' + c.a, socket(r, c.a)),
          b = where(g, 'connected:' + c.b, socket(r, c.b))
        const path = [
          a,
          [a[0], 0.21, a[2] + 0.424],
          ...(c.via === 'duct'
            ? [
                [a[0], 0.194, 3.86],
                [b[0], 0.194, 3.86],
              ]
            : [[(a[0] + b[0]) / 2, 0.14, Math.max(a[2], b[2]) + 0.774]]),
          [b[0], 0.21, b[2] + 0.424],
          b,
        ]
        return <Lead key={c.a} path={path} r={0.071} color={c.lead === 'custom' ? amber : '#38a9ea'} />
      })}
    </>
  )
}
export function Feedback({ guide, w, task, grip: g, labels, explode, hover }) {
  if (explode) return null
  const key = g?.key || task?.key,
    sites = key ? contacts(w, key) : []
  const from = key ? anchor(w, key) : null
  const handle =
    key === 'Cat6' || key === 'Cat5e'
      ? [from[0] + 0.76, 0.245, from[2]]
      : key === 'driver'
        ? [from[0], 0.45, from[2] + 0.974]
        : from
  return (
    <>
      {guide && handle && !g?.moving && <Ring at={above(handle, 0.125)} r={0.328} />}
      {sites
        .filter(
          (t) =>
            g?.site?.name === t.name ||
            (guide && task?.target === t.name && key === task.key) ||
            (g && sites.length < 10),
        )
        .map((t) => (
          <Ring
            key={t.name}
            at={above(t.at, 0.083)}
            r={Math.max(0.123, Math.min(0.351, t.radius * 0.87))}
            muted={g?.site?.name !== t.name && !(guide && task?.target === t.name)}
          />
        ))}
      {g?.blocked && <Mark at={above(g.tip, 0.75)}>Locked</Mark>}
      {g?.moving && (
        <>
          <Ring
            at={above(g.tip, 0.076)}
            r={0.22}
            muted={!g.site}
            invalid={!!g.angle}
            progress={g.site ? g.fraction : 1}
          />
          <Mark at={above(g.tip, 1.12)} on={!g.angle && !!g.site}>
            {g.angle
              ? g.angle + '° · rotate'
              : g.site
                ? g.fraction === 1
                  ? 'Release'
                  : direction[g.site.motion] + ' ' + Math.round(g.fraction * 100) + '%'
                : 'Align'}
          </Mark>
        </>
      )}
    </>
  )
}
