import { signal, rackPlugs, panelParts, contactAt, nextControl } from '../engine/devices'
import React, { useRef } from 'react'
import { useGLTF } from '@react-three/drei'
import bounds from './bounds'
import { useFrame, useThree } from '@react-three/fiber'
import * as T from 'three'
import { specs, nextPart } from '../engine/rig'
import {
  livePort,
  patchRoute,
  tools,
  fixtures,
  ends,
  occupied,
  plan,
  connected,
  reference,
} from '../engine/wiring'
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
import { modelURL, Detail, Print, Asset, Part, Mark, Cube, Dot, Lead, Ring } from './Objects'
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
function Slide({ to, children, instant = false }) {
  const { reduced } = React.useContext(Detail)
  const dest = React.useMemo(() => new T.Vector3(...to), to)
  const ref = useRef(),
    initial = useRef(to),
    invalidate = useThree((s) => s.invalidate)
  useFrame((_, dt) => {
    const pos = ref.current.position,
      t = dest
    if (instant || reduced || pos.distanceTo(t) < 0.003) pos.copy(t)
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
  const { reduced } = React.useContext(Detail)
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
      o.rotation.x += (target - o.rotation.x) * (reduced ? 1 : Math.min(0.86, dt * 17))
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
function ScrewTray({ r }) {
  const { scene } = useGLTF(modelURL('screw'), false, false)
  const pieces = Object.entries(fasteners).flatMap(([id, list]) => list.map((_, n) => [id, n]))
  const stock = pieces
    .map(([id, n], i) => (screwMask(r, id) & (1 << n) ? null : { id, i }))
    .filter(Boolean)
  const meshes = useRef([])
  React.useLayoutEffect(() => {
    for (const mesh of meshes.current) {
      if (!mesh) continue
      stock.forEach(({ i, id }, k) => {
        const s = id === 'panel' ? 1.63 : 1.17
        mesh.setMatrixAt(
          k,
          new T.Matrix4()
            .makeScale(s, s, s)
            .setPosition(-7.94 + (i % 5) * 0.25, 0.164, 0.144 + Math.floor(i / 5) * 0.317),
        )
      })
      mesh.count = stock.length
      mesh.instanceMatrix.needsUpdate = true
      mesh.computeBoundingSphere()
    }
  }, [stock.map((o) => o.i).join(',')])
  return scene.getObjectsByProperty('isMesh', true).map((m, i) => (
    <instancedMesh
      key={i}
      ref={(el) => {
        meshes.current[i] = el
      }}
      args={[m.geometry, m.material, pieces.length]}
      castShadow
      receiveShadow
      userData={{ parts: stock.map(({ id }) => 'bolt:' + id) }}
    />
  ))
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
              <Asset id="driver" />
            </group>
          </group>
        </group>
      ) : (
        <Part id="driver" at={tip} scale={0.868} />
      )}
      <Part id="tweezers" at={kit.tweezers} scale={0.868} />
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
      <Cube at={[-7.44, 0.058, 0.94]} size={[1.414, 0.11, 1.95]} color="#323738" />
      {[-1, 1].map((s) => (
        <Cube key={s} at={[-7.44 + s * 0.698, 0.126, 0.94]} size={[0.041, 0.13, 1.95]} color="#929799" />
      ))}
      {[0, 1, 2, 3].map((i) => (
        <Cube
          key={i}
          at={[-7.44, 0.126, -0.019 + i * 0.64]}
          size={[1.424, 0.126, 0.036]}
          color="#969b99"
        />
      ))}
      <ScrewTray r={w.rig} />
      <Lead
        path={[
          [-7.9, 0.1, 4.15],
          [-7.31, 0.14, 3.81],
          [-6.54, 0.115, 4.08],
          [-6.13, 0.12, 3.68],
        ]}
        color="#243033"
        r={0.041}
      />
      <mesh position={[-6.1, 0.146, 3.59]} rotation-x={Math.PI / 2}>
        <torusGeometry args={[0.321, 0.093, 8, 24]} />
        <meshStandardMaterial color="#3e81a1" />
      </mesh>
      <Cube at={[-6.085, 0.229, 3.909]} size={[0.353, 0.176, 0.227]} color="#20262b" />
      <Dot
        at={[-6.085, 0.326, 3.909]}
        color={w.rig.grounded && !w.rig.ac ? mint : '#6e797d'}
        r={0.043}
      />
    </>
  )
}
function Panel({ r, g, explode, gap }) {
  const ref = useRef()
  const { reduced } = React.useContext(Detail)
  const drag = held(g, 'panel'),
    parked = !r.panel && !drag
  const at = where(g, 'panel', r.panel ? above(position('panel'), explode ? 6 * gap : 0) : kit.panel)
  const start = useRef(parked ? 0.08 : 1)
  useFrame(({ invalidate }, dt) => {
    const o = ref.current,
      target = parked ? 0.08 : 1
    if (o.scale.z === target) return
    o.scale.z =
      reduced || Math.abs(o.scale.z - target) < 0.005
        ? target
        : T.MathUtils.damp(o.scale.z, target, 22, dt)
    invalidate()
  })
  return (
    <Slide instant={drag} to={at}>
      <group ref={ref} scale={[1, 1, start.current]}>
        <Part id="panel" at={[0, 0, 0]} />
      </group>
    </Slide>
  )
}
export function Rig({ w, guide, labels, selected, explode, gap, lines, layer, grip: g, task }) {
  const r = w.rig,
    mask = studMask(r),
    supply = r.supply ?? (r.down ? 0 : 63),
    show = true
  const ac = where(g, 'ac', r.ac ? kit.inlet : kit.ac)
  return (
    <>
      <Cube at={[5.59, 0.06, 0]} size={[4.98, 0.117, 8.19]} color="#353a3e" />
      {[-1, 1].map((s) => (
        <Cube key={s} at={[5.59 + s * 2.471, 0.182, 0]} size={[0.08, 0.183, 8.22]} color="#879091" />
      ))}
      {Array.from({ length: 8 }, (_, i) => (
        <Cube
          key={i}
          at={[5.59, 0.168, -3.988 + i * 1.14]}
          size={[4.93, 0.115, 0.044]}
          color="#858988"
        />
      ))}
      {trayIds.map((id, i) => {
        const [x, y, z] = bin(id),
          stored = r.tray.includes(id),
          present = r.installed.includes(id),
          atStock = r.down ? stored : !present
        const hint = guide && task?.key === id
        const highlight = (hint || selected === id) && atStock
        return (
          <group key={id}>
            <Cube
              at={[x, 0.128, z]}
              size={[1.56, 0.044, 1.065]}
              color={highlight ? '#397575' : atStock ? '#444e52' : '#383e40'}
            />
            {labels && atStock && (id !== 'studs' || !!supply) && (
              <Mark at={[x, 0.48, z + 0.386]} small on={highlight || r.checked.includes(id)}>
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
                <RigPart
                  {...{
                    g,
                    id,
                    r,
                    explode,
                    gap,
                    lines,
                    layer,
                    labels,
                    present,
                    highlight: hint || selected === id,
                  }}
                />
              )
            )}
          </group>
        )
      })}
      <RigTools w={w} g={g} />
      <Part at={position('case')} id="case" />
      <Cube at={[-1.15, 0.087, 4.4]} size={[7.61, 0.14, 0.76]} color="#273b4c" />
      <Panel {...{ r, g, explode, gap }} />
      {!r.panel && !held(g, 'panel') && (
        <>
          <Grip tag="panel" at={kit.panel} size={[7.55, 0.27, 0.63]} />
          {labels && <Mark at={[-1.23, 0.43, 4.4]}>SIDE PANEL</Mark>}
        </>
      )}
      {r.panel && labels && !explode && <Mark at={[-1.2, 2.84, 0]}>ATX · PC01</Mark>}
      <Cylinder
        at={where(g, 'switch', kit.switch)}
        tag="switch"
        r={0.202}
        h={held(g, 'switch') ? 0.034 : 0.112}
        color={r.live ? mint : r.ac ? amber : '#414749'}
      />
      {!explode && r.live && (
        <group position={[-1, 1.24, -4.46]} rotation-x={-1.08} userData={{ tag: 'panel:PC01:display' }}>
          <Cube at={[0, 0, -0.078]} size={[2.33, 1.53, 0.125]} color="#152435" />
          <Preview d={w.nodes.PC01} state={signal(w, 'PC01')} />
          <Grip tag="panel:PC01:display" at={[0, 0, 0]} size={[2.28, 1.46, 0.18]} />
          <Mark at={[0, 1.01, 0]}>PC01 • DISPLAY</Mark>
        </group>
      )}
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
            (id === 'panel' ? r.panel : !r.panel && r.installed.includes(id)) &&
            !held(g, id) &&
            list.map((at, n) => <Bolt key={id + n} {...{ id, n, at, r, g, guide }} />),
        )}
      {!r.panel && !explode && r.installed.includes('board') && !held(g, 'board') && (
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
function RigPart({ id, present, r, g, explode, gap, lines, layer, labels, highlight }) {
  const group = cables.includes(id)
    ? 'Leads'
    : ['ssd', 'hdd', 'nvme'].includes(id)
      ? 'Storage'
      : ['psu', 'fan', 'cooler', 'paste'].includes(id)
        ? 'Cooling & power'
        : 'Board & cards'
  const drag = held(g, id),
    x = position(id),
    offset =
      explode && present && (layer === 'All parts' || layer === group)
        ? gap *
          ({
            board: 0.49,
            cpu: 3.1,
            cooler: 5.25,
            gpu: 2.17,
            paste: 4,
            psu: 1.55,
            ram1: 2,
            ram2: 3.1,
            nvme: 1.26,
            atx: 4.21,
            eps: 4.06,
            pcie: 4.1,
          }[id] || 2.67)
        : 0
  const loose = r.released?.[id] && present && !explode
  const at = where(g, id, present ? above(x, offset + (loose ? 0.085 : 0)) : bin(id))
  const angle = drag ? g.angle : present ? 0 : r.angle[id] || 0
  const cable = cables.includes(id),
    scale = drag || present ? 1 : trayScale[id] || 1
  return (
    <>
      <Slide to={at} instant={drag || (!explode && !!g)}>
        <Part
          id={id}
          at={[0, 0, 0]}
          scale={scale}
          angle={angle}
          powered={present && r.live && !explode}
        />
        {loose && !drag && (
          <Cube
            at={[0, 0.008, 0]}
            size={id === 'gpu' ? [2.4, 0.033, 0.123] : [0.101, 0.042, 1.966]}
            color="#b68439"
          />
        )}
        {present && highlight && explode && <Ring at={[0, 0.21, 0]} r={0.38} muted />}
      </Slide>
      {offset > 0 && lines && <Lead path={[x, at]} r={0.009} color="#b3bdb9" />}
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
      {present && labels && !drag && (!r.panel || explode) && (
        <Mark at={above(at, id === 'gpu' || id === 'cooler' ? 1.86 : 0.75)} on>
          {short[id]}
        </Mark>
      )}
    </>
  )
}

// The termination fixture magnifies the connector. Its eight punches share the
// same pitch as the conductors, and only travel while the crimper is engaged.
function CrimpDie({ pressure }) {
  const h = 1.04 - pressure * 0.38
  return (
    <group position={[0, 0, cord.shell[2]]}>
      {[-1, 1].map((sign) => (
        <group key={sign}>
          <Cube at={[sign * 2.16, 0.588, 0.183]} size={[0.247, 1.02, 1.126]} color="#222a30" />
          <Cylinder at={[sign * 2.16, 1.13, 0.066]} r={0.107} h={0.082} color={silver} />
          <Cube at={[sign * 2.16, 1.176, 0.066]} size={[0.141, 0.013, 0.028]} color="#202c3e" />
          <group position={[sign * 2.16, 0.658, 0.52]} rotation-y={sign * (0.414 - 0.34 * pressure)}>
            <Cube at={[0, 0, 0.482]} size={[0.202, 0.264, 1.18]} color={silver} />
            <Cube at={[0, 0, 1.736]} size={[0.37, 0.325, 1.85]} color="#206aba" />
            {[0, 1, 2, 3, 4].map((i) => (
              <Cube
                key={i}
                at={[0, 0.161, 1.24 + i * 0.271]}
                size={[0.38, 0.038, 0.048]}
                color="#202932"
              />
            ))}
          </group>
        </group>
      ))}
      <Cube at={[0, 0.148, 0.295]} size={[4.44, 0.071, 1.21]} color="#303638" />
      <Cube at={[0, h + 0.21, -0.523]} size={[4.18, 0.178, 0.266]} color="#41484d" />
      {Array.from({ length: 8 }, (_, i) => (
        <group key={i}>
          <Cube at={[pinX(i), h + 0.126, -0.328]} size={[0.184, 0.175, 0.514]} color={silver} />
          <Cube at={[pinX(i), h, -0.168]} size={[0.112, 0.205, 0.179]} color={brass} />
        </group>
      ))}
    </group>
  )
}
export function Cable({ w, labels, guide, exam, grip: g, tick }) {
  const c = w.cable,
    side = activeEnd(c),
    e = c.ends[side],
    s = e.stage,
    order = reference(c, side),
    complete = c.ends.every((x) => x.stage === 8)
  const tester = where(g, 'tester', c.pad ? cord.tester : toolPos.tester)
  const spare = where(g, 'spare', cord.spare)
  const cableColor = c.category === 'Cat6' ? '#217cb8' : '#acbacb'
  const plugs = [0, 1].map((i) => where(g, 'end:' + i, donePlug(c, i)))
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
        if (id === 'crimper' && drag && g.site && s === 6 && !g.angle)
          return <CrimpDie key={id} pressure={g.fraction} />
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
      <Cube at={[6.49, 0.053, 1.87]} size={[2.55, 0.097, 3.16]} color="#41494c" />
      {[-1, 1].map((k) => (
        <group key={k}>
          <Cube at={[6.49 + 1.197 * k, 0.134, 1.87]} size={[0.063, 0.153, 3.16]} color="#969c9d" />
          <Cube at={[6.49 + 1.168 * k, 0.137, 0.382]} size={[0.133, 0.159, 0.175]} color="#e6b75a" />
        </group>
      ))}
      {!c.pad && <Print line={['TESTER   /   8P8C', 6.49, 0.11, 1.87, 1.78]} />}
      <Print line={['JACKET', -4.9, 0.008, -0.439, 1.07]} />
      <Print line={['CUT', -3.24, 0.008, -0.439, 0.639]} />
      <Print line={['8P8C', 3.35, 0.008, -0.439, 0.81]} />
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
          {[0, 1, 2].map((i) => (
            <Print key={i} dark line={[i + ' m', (i - 1) * 1.94, 0.208, 1.176, 0.56]} />
          ))}
        </>
      ) : (
        <>
          {!complete && (
            <>
              <Lead
                tag=""
                color={cableColor}
                r={0.241}
                path={[
                  [0, 0.31, s >= 2 ? 1.885 : -1.66],
                  [0, 0.31, 2.27],
                  [-0.197, 0.29, 3.394],
                  [0.684, 0.28, 4.192],
                  [3.476, 0.27, 4.207],
                  [4.53, 0.279, 3.355],
                  [4.59, 0.292, 1.91],
                  [spare[0] + 0.643, spare[1], spare[2] + 0.382],
                  spare,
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
                      {guide && !separated && <Ring at={split(i)} r={0.174} />}
                    </group>
                  )
                })}
              {s >= 3 &&
                Array.from({ length: 8 }, (_, v) => {
                  const key = 'wire:' + v,
                    at = where(g, key, wireEnd(e, v))
                  const channel = slotsOf(e).indexOf(v)
                  const broken = !exam && e.fault === 'Open' && channel === 2
                  const path = [
                    [0.046 * (v - 3.5), 0.31, 1.911],
                    [pinX(v) * 0.62, 0.34 + v * 0.041, 1.1],
                    [at[0], 0.34 + v * 0.031, 0.22],
                    [at[0], 0.34, -0.523],
                    broken ? [at[0], 0.34, at[2] + 0.407] : at,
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
                      {broken && (
                        <Lead path={[at, [at[0], 0.34, at[2] + 0.215]]} color={wireColor[v]} r={0.087} />
                      )}
                      {!exam && e.fault === 'Short' && channel === 0 && (
                        <Lead path={[at, [pinX(1), 0.345, at[2]]]} color="#b97638" r={0.044} />
                      )}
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
                      {(labels || guide || s <= 4) && (
                        <Mark small at={[x, 0.36, -2.982]} on={guide && slotsOf(e)[i] === order[i]}>
                          {i + 1}
                        </Mark>
                      )}
                    </group>
                  )
                })}
              {s >= 6 ? (
                <Housing
                  at={cord.shell}
                  pressure={held(g, 'crimper') && g.site ? g.fraction : 0}
                  pressed={s === 8}
                />
              ) : held(g, 'plug') ? (
                <Housing at={g.tip} angle={g.angle} />
              ) : (
                <Part id="plug" at={toolPos.plug} scale={0.8} />
              )}
              <group position={spare} userData={{ tag: 'spare' }}>
                {c.ends[1 - side].stage === 8 && (
                  <Part id="plug" tag="spare" at={[0, -0.089, 0]} scale={0.501} />
                )}
                <Dot at={[0, 0, 0]} color={cableColor} r={0.238} />
                <Grip tag="spare" at={[0, 0, 0]} size={[0.68, 0.49, 0.649]} />
                {labels && <Mark at={[0.146, 0.41, -0.42]}>END {side ? 'A' : 'B'}</Mark>}
              </group>
            </>
          )}
          {complete && (
            <>
              <Lead
                color={cableColor}
                r={0.115}
                path={[
                  plugs[0],
                  [plugs[0][0], 0.233, plugs[0][2] + 0.576],
                  [plugs[0][0] - 0.54, 0.161, 4.105],
                  [2.1, 0.135, 3.529],
                  [-0.44, 0.133, 3.445],
                  [-0.84, 0.136, 4.05],
                  [0.042, 0.146, 4.544],
                  [4.397, 0.161, 4.558],
                  [plugs[1][0] + 0.066, 0.184, 4.235],
                  [plugs[1][0], 0.246, plugs[1][2] + 0.584],
                  plugs[1],
                ]}
              />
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
                    <Grip tag={key} at={at} size={[0.414, 0.37, 0.442]} />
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
function Housing({ at, angle = 0, pressure = 0, pressed = false }) {
  return (
    <group position={at} rotation-y={(angle * Math.PI) / 180}>
      <Cube at={[0, -0.199, 0.557]} size={[4.05, 0.135, 1.95]} color="#c1e0eb" alpha={0.54} />
      <Cube at={[0, 0.12, 0.557]} size={[4.05, 0.182, 1.95]} color="#dffbff" alpha={0.27} />
      {Array.from({ length: 8 }, (_, i) => (
        <group key={i}>
          <Cube
            at={[pinX(i), pressed ? 0.02 : 0.31 - pressure * 0.29, -0.171]}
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
function Rails({ width, depth, x, z }) {
  return [-1, 1].map((s) => (
    <group key={s} position={[x + s * (width / 2 + 0.092), 0, z]}>
      <Cube at={[0, 0.033, 0]} size={[0.205, 0.059, depth + 0.25]} color="#858c8d" />
      {[-1, 0, 1].map((i) => (
        <Cube key={i} at={[0, 0.068, i * depth * 0.415]} size={[0.094, 0.023, 0.107]} color="#172225" />
      ))}
      <Cylinder at={[0, 0.134, depth * 0.464]} r={0.062} h={0.138} color={silver} />
    </group>
  ))
}
function Patch({ r, c, g }) {
  const path = React.useMemo(() => patchRoute(r, c).points, [r, c])
  const points = path.slice()
  points[0] = where(g, 'connected:' + c.a, points[0])
  points[points.length - 1] = where(g, 'connected:' + c.b, points.at(-1))
  return <Lead path={points} r={0.061} color={c.lead === 'custom' ? amber : '#258ad0'} />
}
const plugColors = { AC: '#f5bd54', HDMI: '#b292ef', COM: '#43cef2' }
function Preview({ d, state }) {
  const app = d.running?.at(-1),
    content = d.history.at(-1)?.output
  const tex = React.useMemo(() => {
    const c = document.createElement('canvas')
    c.width = 384
    c.height = 224
    const ctx = c.getContext('2d')
    const bg = ctx.createLinearGradient(0, 0, 384, 224)
    bg.addColorStop(0, '#102641')
    bg.addColorStop(1, '#2186c0')
    ctx.fillStyle =
      state === 'off' ? '#080d12' : state === 'running' || state === 'locked' ? bg : '#091120'
    ctx.fillRect(0, 0, 384, 224)
    if (state === 'running') {
      ctx.fillStyle = '#dae4ee'
      ctx.fillRect(0, 200, 384, 24)
      for (let i = 0; i < 5; i++) {
        ctx.fillStyle = ['#0c6de4', '#efb857', '#27384a', '#09877f', '#366592'][i]
        ctx.fillRect(131 + i * 27, 205, 14, 14)
      }
      if (app) {
        const term = ['PowerShell', 'Command Prompt'].includes(app)
        ctx.fillStyle = term ? '#10151b' : '#ecf3fc'
        ctx.fillRect(38, 30, 305, 140)
        ctx.fillStyle = term ? 'white' : '#193552'
        ctx.font = 'bold 20px Segoe UI'
        ctx.fillText(app, 51, 56)
        ctx.font = '14px Consolas'
        const rows = term ? (content || '').split('\n').slice(-5) : [d.host, d.os, d.ip]
        rows.forEach((line, i) => ctx.fillText(line, 51, 84 + 16 * i, 276))
      }
    }
    if (state !== 'off' && (!app || state !== 'running')) {
      ctx.font = 'bold 26px Segoe UI'
      ctx.fillStyle = 'white'
      ctx.textAlign = 'center'
      ctx.fillText(state === 'running' ? d.host : state.toUpperCase(), 192, 119)
    }
    const map = new T.CanvasTexture(c)
    map.colorSpace = T.SRGBColorSpace
    return map
  }, [state, app, content, d.host, d.ip, d.os])
  React.useEffect(() => () => tex.dispose(), [tex])
  return (
    <mesh>
      <planeGeometry args={[2.121, 1.261]} />
      <meshBasicMaterial map={tex} />
    </mesh>
  )
}
function EquipmentPower({ id, w, guide, g }) {
  const d = w.nodes[id],
    b = d?.powerState || {}
  const hint = guide && nextControl(w).key
  if (!d) return null
  return Object.entries(panelParts[id] || {}).map(([part, [name, x, y, z]]) => {
    const slot = !!plugColors[name],
      connected = slot && b[part],
      key = connected ? 'jack:' + id + ':' + part : 'panel:' + id + ':' + part
    if (name === 'SCREEN') {
      if (id === 'LT01' && !b.lid) return null
      return (
        <group key={part} position={[x, y, z + 0.014]} userData={{ tag: key }}>
          <Preview d={d} state={signal(w, id)} />
          <Grip at={[0, 0, 0]} size={[2.1, 1.28, 0.18]} tag={key} />
          <Cube
            at={[0, 0.702, -0.04]}
            size={[1.44, 0.075, 0.15]}
            color={hint === key ? mint : '#253548'}
          />
          <Print line={['DISPLAY', 0, 0.741, -0.04, 1.05]} />
        </group>
      )
    }
    const lit = part === 'power' ? d.on : part === 'input' ? b.input === 'HDMI' && b.monitor : !!b[part]
    const color = slot ? plugColors[name] : lit ? mint : part === 'reset' ? '#ee775d' : '#c4d4e6'
    const width = Math.min(0.48, id === 'PC01' ? 0.34 : 0.44)
    return (
      <group key={part} position={[x, y, z]} userData={{ tag: key }}>
        {part === 'power' && (
          <Dot
            at={[width * 0.41, 0.051, 0.109]}
            color={lit ? mint : b.due ? amber : '#536575'}
            r={0.035}
          />
        )}
        {part === 'ac' && id === 'SW01' && (
          <Dot at={[0.24, 0.046, 0]} color={d.on ? mint : b.due ? amber : '#536575'} r={0.05} />
        )}
        <Cube
          at={[0, -0.045, 0]}
          size={[width + 0.04, 0.11, 0.311]}
          color={hint === key ? mint : '#162330'}
        />
        <Cube at={[0, 0.023, 0]} size={[width, 0.045, 0.259]} color={color} />
        {connected && !held(g, key) && (
          <Cube at={[0, 0.1, 0]} size={[width - 0.03, 0.17, 0.216]} color="#344352" />
        )}
        <Print keycap dark={!connected} line={[name, 0, connected ? 0.19 : 0.05, 0, width * 0.94]} />
        <Grip tag={key} at={[0, 0.06, 0]} size={[width + 0.03, 0.23, 0.31]} />
      </group>
    )
  })
}
function Leads({ w, g, guide }) {
  const r = w.room,
    hint = guide && nextControl(w).key
  return (
    <>
      {Object.entries(rackPlugs).map(([kind, at]) => {
        const key = 'lead:' + kind,
          tag = { tag: key },
          p = where(g, key, at)
        return (
          <group key={key} userData={tag}>
            <Cube
              at={[at[0], 0.14, at[2]]}
              size={[0.69, 0.16, 0.74]}
              color={hint === key ? mint : '#192936'}
            />
            <Cube at={p} size={[0.45, 0.23, 0.38]} color={plugColors[kind]} />
            <Cube at={[p[0], p[1], p[2] - 0.24]} size={[0.32, 0.17, 0.14]} color="#b7bfc6" />
            <Print keycap dark line={[kind, p[0], p[1] + 0.126, p[2], 0.439]} />
            {held(g, key) && <Lead path={[at, above(at, 0.51), g.tip]} color={plugColors[kind]} />}
          </group>
        )
      })}
      {Object.entries(panelParts).flatMap(([id, parts]) =>
        Object.entries(parts).map(([part, [name]]) => {
          const p = contactAt(r, id, part),
            k = 'jack:' + id + ':' + part
          if (!p || !plugColors[name] || !w.nodes[id]?.powerState?.[part]) return null
          const end = where(g, k, above(p, 0.127))
          const base = name === 'HDMI' ? contactAt(r, id, 'ac') : [p[0] - 0.13, 0.063, p[2] - 0.64]
          return (
            <group key={k}>
              <Lead
                path={[
                  base,
                  [base[0] - 0.2, end[1] + 0.06, base[2] - 0.06],
                  [end[0], end[1] + 0.14, end[2] - 0.21],
                  end,
                ]}
                r={0.032}
                color={name === 'AC' ? '#19232b' : plugColors[name]}
              />
              {held(g, k) && <Cube at={end} size={[0.33, 0.19, 0.31]} color={plugColors[name]} />}
            </group>
          )
        }),
      )}
    </>
  )
}
export function Room({ w, labels, guide, grip: g }) {
  const r = w.room,
    needed = plan.find((pair) => !connected(r, pair))
  return (
    <>
      {[-7.051, 7.05].map((x) => (
        <Cube key={x} at={[x, 0.032, 0]} size={[2.49, 0.066, 8.22]} color="#41494c" />
      ))}
      <Cube at={[0, 0.025, 4.098]} size={[11.72, 0.04, 0.41]} color="#7d8586" />
      {[-1, 1].map((s) => (
        <Cube key={s} at={[0, 0.087, 4.098 + s * 0.211]} size={[11.72, 0.144, 0.041]} color="#5a6060" />
      ))}
      {Array.from({ length: 8 }, (_, i) => (
        <Cube
          key={i}
          at={[7.05, 0.107, -4.061 + i * 1.15]}
          size={[2.398, 0.087, 0.048]}
          color="#677073"
        />
      ))}
      <Leads {...{ w, g, guide }} />
      <Print line={['PATCH LEADS', -7.05, 0.071, -3.601, 1.75]} />
      {Object.entries(fixtures).map(([id, [name, [x, z], , width, depth]]) => {
        const placed = !!r.placed[id],
          on = w.nodes[id] && linked(w, w.nodes[id]),
          drag = held(g, id)
        const pos = where(g, id, anchor(w, id))
        return (
          <group key={id}>
            {['SW01', 'PP'].includes(id) && (
              <Rails width={width} depth={depth} x={placed ? pos[0] : x} z={placed ? pos[2] : z} />
            )}
            {!placed && (
              <>
                <Cube at={[x, 0.019, z]} size={[width, 0.035, depth]} color="#6c8ea6" alpha={0.31} />
                {labels && <Mark at={[x, 0.073, z]}>{id}</Mark>}
                {guide && (
                  <Print
                    line={[
                      {
                        PP: '02    PATCH',
                        SW01: '01    ACCESS',
                        R01: '03    EDGE',
                        DC01: '04    SERVER',
                        WA: '05    WALL',
                        PC01: '06    DESK',
                        LT01: '07    MOBILE',
                      }[id],
                      x,
                      0.043,
                      z,
                      Math.min(width * 0.72, 1.61),
                    ]}
                  />
                )}
              </>
            )}
            {placed && !drag && id === 'LT01' && !w.nodes.LT01.powerState?.lid ? (
              <group position={pos} userData={{ tag: id }}>
                <Cube at={[0, 0.12, 0]} size={[2.36, 0.236, 1.4]} color="#445060" />
                <Print line={['LT01   •   CLOSED', 0, 0.244, 0, 1.34]} />
                <EquipmentPower {...{ id, w, guide, g }} />
              </group>
            ) : (
              <Part id={id} at={pos} scale={placed || drag ? 1 : 0.427} angle={drag ? g.angle : 0}>
                {placed && !drag && <EquipmentPower {...{ id, w, guide, g }} />}
                {placed &&
                  !drag &&
                  ['SW01', 'R01', 'PP', 'WA'].includes(id) &&
                  ends(id).map((p, i) => (
                    <Print
                      key={p}
                      dark={id === 'WA'}
                      line={[
                        String(i + 1),
                        (i - (fixtures[id][2] - 1) / 2) * 0.57,
                        { SW01: 0.612, PP: 0.441, R01: 0.443, WA: 0.392 }[id],
                        depth / 2 - 0.095,
                        0.41,
                      ]}
                    />
                  ))}
              </Part>
            )}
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
                      at={[pt[0] - 0.143, pt[1] + 0.17, pt[2] - 0.041]}
                      r={0.051}
                      color={livePort(w, port) ? mint : wired && w.nodes[id] ? amber : '#4d5758'}
                    />
                    {!wired && w.nodes[id] && (
                      <Grip
                        tag={'panel:' + id + ':port' + port.split(':')[1]}
                        at={pt}
                        size={[0.42, 0.42, 0.4]}
                      />
                    )}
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
      {r.cables.map((c) => (
        <Patch key={c.a} {...{ r, c, g }} />
      ))}
    </>
  )
}
export function Feedback({ guide, w, task, grip: g, labels, explode, hover }) {
  if (explode) return null
  const key = g?.key || task?.key,
    sites = key ? contacts(w, key) : []
  const [type, id, part] = (key || '').split(':')
  const from = type === 'panel' && w.room ? contactAt(w.room, id, part) : key ? anchor(w, key) : null
  const handle =
    key === 'Cat6' || key === 'Cat5e'
      ? [from[0] + 0.76, 0.245, from[2]]
      : key === 'driver'
        ? [from[0], 0.45, from[2] + 0.974]
        : from
  return (
    <>
      {hover && !g && !hover.startsWith('bolt:') && anchor(w, hover) && (
        <Ring at={above(anchor(w, hover), 0.196)} muted r={0.244} />
      )}
      {guide &&
        g?.moving &&
        !g.site &&
        sites
          .filter((t) => t.name === task?.target)
          .map((t) => {
            const dims = bounds[key === 'ram2' ? 'ram1' : key]
            if (
              !dims ||
              t.motion !== 'push' ||
              t.name === 'cut' ||
              t.name === 'trim' ||
              t.name === 'crimp' ||
              t.name === 'insert'
            )
              return null
            return (
              <Cube
                key={'preview' + key}
                at={above(t.at, dims[4] * 0.5)}
                size={dims.slice(3)}
                color={g.angle ? '#ff9851' : '#58d6a5'}
                alpha={0.19}
              />
            )
          })}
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
