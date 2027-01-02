import React from 'react'
import { Canvas } from '@react-three/fiber'
import { OrbitControls, RoundedBox } from '@react-three/drei'
import { useLab } from '../ui'
import { printerOf, printerStatus } from '../engine/peripherals'
import { Cube, Print, Lead, Dot } from './Objects'
function Panel({ at, size, color, r = 0.05 }) {
  return (
    <RoundedBox args={size} position={at} radius={r} smoothness={3}>
      <meshStandardMaterial color={color} roughness={0.51} />
    </RoundedBox>
  )
}
export default function Printer() {
  const {
      session: { w },
      dispatch,
    } = useLab(),
    p = printerOf(w),
    status = printerStatus(w)
  const press = (op) => () => dispatch('printer', { op })
  function part(op, at, size, color, label) {
    return (
      <group
        position={at}
        onClick={(event) => {
          event.stopPropagation()
          press(op)()
        }}
      >
        <Panel at={[0, 0, 0]} size={size} color={color} />
        {op === 'tray' ? (
          <group position={[0, 0.01, size[2] / 2 + 0.016]} rotation-x={Math.PI / 2}>
            <Print line={['TRAY  01', 0, 0, 0, 0.87]} />
          </group>
        ) : (
          <Print
            keycap={op === 'power' || op === 'cable' || op === 'ac'}
            line={[label, 0, size[1] / 2 + 0.01, 0, size[0] * 0.89]}
            dark={color === '#e8eced'}
          />
        )}
        {op === 'tray' && (
          <Panel
            at={[0, 0.206, size[2] / 2 + 0.016]}
            size={[1.43, 0.097, 0.073]}
            r={0.03}
            color="#1a2938"
          />
        )}
      </group>
    )
  }
  return (
    <div className="printlab">
      <header>
        <b>PR01　/　Office Laser 420</b>
        <span>Print server · DC01</span>
      </header>
      <div className="printStage">
        <Canvas camera={{ position: [-3.55, 5.52, 7.46], fov: 37 }} dpr={[1, 1.5]}>
          <color attach="background" args={['#d4dce4']} />
          <ambientLight intensity={1.45} />
          <directionalLight position={[3, 6, 4]} intensity={2.4} />
          <Cube at={[0, -1.24, 0]} size={[8, 0.15, 6]} color="#8294a5" />
          <Panel at={[0, -0.08, 0]} size={[3.65, 2.1, 2.75]} color="#d9e1e6" r={0.124} />
          <Panel at={[0, 0.88, 0]} size={[3.67, 0.078, 2.78]} r={0.031} color="#283b50" />
          <Panel at={[0, 0.018, 0]} size={[3.664, 0.037, 2.757]} r={0.012} color="#596d80" />
          {Array.from({ length: 14 }, (_, i) => (
            <Cube
              key={i}
              at={[-1.83, 0.436, -1.02 + i * 0.125]}
              size={[0.025, 0.512, 0.06]}
              color="#4b5866"
            />
          ))}
          {Array.from({ length: 8 }, (_, i) => (
            <Cube
              key={i}
              at={[-1.38 + i * 0.247, 1.189, -0.16]}
              size={[0.027, 0.02, 1.63]}
              color="#52617a"
            />
          ))}
          <Panel at={[-0.52, 1.18, -1.03]} size={[2.09, 0.24, 0.22]} color="#202d40" />
          <Panel at={[1.14, 1.126, -0.27]} size={[1.4, 0.182, 0.922]} color="#20324b" />
          <Dot
            at={[1.654, 1.157, 0.67]}
            color={p.on ? '#26d999' : p.due ? '#fdc35f' : '#4a5763'}
            r={0.06}
          />
          <group position={[1.04, 0.174, 1.383]} rotation-x={Math.PI / 2}>
            <Print line={['OFFICE LASER 420', 0, 0, 0, 1.28]} dark />
          </group>
          {['ac', 'cable'].map((id, i) => {
            const z = i ? 0.71 : -0.69
            return (
              <group key={id}>
                <Cube at={[-1.833, -0.812, z]} size={[0.07, 0.42, 0.58]} color="#142535" />
                {p[id] && <Cube at={[-1.91, -0.928, z]} size={[0.19, 0.23, 0.3]} color="#4c5964" />}
                <Lead
                  path={[
                    [-3.97, -1.05, z - 1.33],
                    [-3.36, -1.05, z - 0.18],
                    [-3.21, -0.92, z],
                    [-2.44, -0.94, z + (p[id] ? 0 : i ? 0.77 : 0.71)],
                  ]}
                  color={i ? '#2468b9' : '#182534'}
                  r={0.054}
                />
              </group>
            )
          })}
          <Panel at={[0, 0.98, 0]} size={[3.75, 0.21, 2.86]} color="#eef2f5" />
          <Panel at={[-0.52, 1.12, 0]} size={[2.03, 0.12, 2.2]} color="#34465b" />
          {!!p.printed && <Cube at={[-0.52, 1.19, 0.25]} size={[1.64, 0.025, 2.14]} color="white" />}
          <Panel at={[0, 0.46, 1.386]} size={[3.17, 0.35, 0.04]} color="#0c2034" />
          {part(
            'lcd',
            [1.16, 1.16, -0.25],
            [1.25, 0.16, 0.74],
            p.on ? '#145c7e' : '#28333c',
            p.on ? (p.page ? 'PR01  •  DC01' : status) : '',
          )}
          {part('power', [1.19, 1.15, 0.67], [0.69, 0.17, 0.45], p.on ? '#04735b' : '#19324b', 'POWER')}
          {part(
            'tray',
            [0, -0.58, p.open ? 2 : 1.435],
            [3.29, 0.61, p.open ? 1.48 : 0.2],
            '#36465a',
            'TRAY 01',
          )}
          {p.open && part('paper', [-0.48, -0.23, 2], [1.99, 0.1, 1.24], '#e8eced', 'LOAD PAPER')}
          {p.open && part('toner', [1.09, -0.24, 2], [0.87, 0.08, 1.16], '#27384c', 'TONER')}
          {part(
            'ac',
            [-2.41, -0.97, p.ac ? -0.69 : 0.02],
            [0.93, 0.35, 0.55],
            p.ac ? '#27384c' : '#9e5427',
            'AC',
          )}
          {part(
            'cable',
            [-2.41, -0.97, p.cable ? 0.71 : 1.48],
            [0.93, 0.35, 0.55],
            p.cable ? '#185095' : '#9e5427',
            'LAN',
          )}
          <OrbitControls
            enablePan={false}
            minDistance={4}
            maxDistance={13}
            maxPolarAngle={Math.PI / 2}
          />
        </Canvas>
      </div>
      <footer>
        <strong>{p.on ? status : p.due ? 'Initializing' : 'Display off'}</strong>
        {p.on && p.page && (
          <span>
            Paper {p.paper} sheets · Toner {p.toner}% · {p.printed} pages printed
          </span>
        )}
        <p>
          Rotate the printer to inspect it. Press its LCD for supply levels. Pull out tray 01 to reload.
        </p>
        <div>
          {['power', 'lcd', 'ac', 'cable', 'tray', ...(p.open ? ['paper', 'toner'] : [])].map((op) => (
            <button key={op} onClick={press(op)}>
              {
                {
                  ac: (p.ac ? 'Disconnect' : 'Connect') + ' AC',
                  power: 'Power',
                  lcd: 'LCD',
                  cable: (p.cable ? 'Disconnect' : 'Connect') + ' LAN',
                  tray: (p.open ? 'Close' : 'Open') + ' tray',
                  paper: 'Load paper',
                  toner: 'Replace toner',
                }[op]
              }
            </button>
          ))}
        </div>
      </footer>
    </div>
  )
}
