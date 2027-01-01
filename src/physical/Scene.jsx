import React, { useRef, useEffect, useMemo } from 'react'
import * as T from 'three'
import { Canvas, useThree } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import { Cube, Part } from './Objects'
import { Rig, Cable, Room, Feedback } from './Equipment'
import Hands from './Hands'
const origin = [0, 0, 0]
function Ground() {
  const map = useMemo(() => {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 1024
    const ctx = canvas.getContext('2d')
    ctx.fillStyle = '#1d3443'
    ctx.fillRect(0, 0, 1024, 1024)
    for (let i = 0; i < 65; i++) {
      ctx.fillStyle = i % 4 ? '#274050' : '#345366'
      ctx.fillRect(0, i * 16, 1024, 1)
      ctx.fillRect(i * 16, 0, 1, 1024)
      ctx.fillStyle = '#9daeb9'
      ctx.fillRect(i * 16, 2, 1, i % 4 ? 5 : 12)
      ctx.fillRect(2, i * 16, i % 4 ? 5 : 12, 1)
    }
    const tex = new T.CanvasTexture(canvas)
    tex.colorSpace = T.SRGBColorSpace
    tex.anisotropy = 4
    return tex
  }, [])
  useEffect(() => () => map.dispose(), [map])
  return (
    <>
      <Cube at={[0, -0.2, 0]} size={[40, 0.33, 40]} color="#263338" />
      <mesh receiveShadow rotation-x={-Math.PI / 2}>
        <planeGeometry args={[16.72, 9.68]} />
        <meshStandardMaterial map={map} roughness={0.87} />
      </mesh>
      <gridHelper args={[32, 64, '#3e525c', '#34444d']} position-y={-0.028} />
    </>
  )
}
const inspectedSize = {
  driver: 5,
  case: 9,
  board: 6,
  studs: 6,
  panel: 9,
  ram1: 3,
  ram2: 3,
  cpu: 1.28,
  wrongCPU: 1.28,
  ssd: 2.5,
  hdd: 2.5,
  gpu: 5.6,
  psu: 3,
  cooler: 2.7,
  paste: 0.37,
  atx: 1.7,
  eps: 0.92,
  pcie: 0.92,
  sata: 0.69,
  front: 0.94,
  drive: 1.3,
  nvme: 2.1,
  fan: 2.24,
}
function Camera({ state, orbit }) {
  const { camera, size, invalidate } = useThree()
  const { view, inspect, w, selected, explode, nav } = state
  useEffect(() => {
    const ctrl = orbit.current
    if (!ctrl) return
    const ratio = inspect
      ? (inspectedSize[selected] || 3.77) * 1.26
      : nav === 'focus'
        ? 5.8
        : w.rig
          ? explode
            ? 18.75
            : 17.7
          : 17.7
    const x = nav === 'focus' && !inspect ? state.focus[0] : 0,
      z = nav === 'focus' && !inspect ? state.focus[2] : 0,
      y = inspect
        ? ({
            case: 1.32,
            DC01: 1.48,
            PC01: 1.1,
            LT01: 0.812,
            cpu: 0.066,
            wrongCPU: 0.066,
            paste: 0.026,
            studs: 0.073,
            board: 0.21,
            gpu: 0.8,
            cooler: 0.62,
            psu: 0.61,
          }[selected] ?? 0.28)
        : nav === 'focus'
          ? state.focus[1]
          : w.rig
            ? explode
              ? 3.71
              : 1.26
            : 0.83
    const pos =
      nav === 'top'
        ? [0, 19, 0.01]
        : nav === 'front'
          ? [0, 5, 18]
          : nav === 'side'
            ? [17, 7, 4]
            : inspect
              ? [7, 12, 15]
              : explode
                ? [5, 7, 18]
                : w.rig
                  ? [1.12, 19, 6.6]
                  : w.room
                    ? [1.02, 19, 6.8]
                    : [0, 19, 4.1]
    ctrl.target.set(x, y, z)
    camera.position.copy(ctrl.target).add(new T.Vector3(...pos))
    camera.zoom = Math.min(size.width / ratio, size.height / (ratio * (inspect ? 1 : 0.655)))
    ctrl.minZoom = camera.zoom * 0.48
    ctrl.maxZoom = camera.zoom * 9
    camera.updateProjectionMatrix()
    ctrl.update()
    invalidate()
  }, [size.width, size.height, view, inspect, inspect && selected, explode])
  useEffect(() => {
    if (!state.zoom) return
    camera.zoom = T.MathUtils.clamp(
      camera.zoom * state.zoom.amount,
      orbit.current.minZoom,
      orbit.current.maxZoom,
    )
    camera.updateProjectionMatrix()
    invalidate()
  }, [state.zoom])
  return null
}
function Content({ state }) {
  const orbit = useRef(),
    drag = useRef()
  const { w, inspect, selected, quality } = state
  return (
    <>
      <color attach="background" args={['#172433']} />
      <hemisphereLight args={['#eff6ff', '#8da8c9', 1.54]} />
      <directionalLight
        position={[-4, 10, 6]}
        intensity={2.42}
        castShadow={quality !== 'Eco'}
        shadow-mapSize={[1024, 1024]}
        shadow-bias={-0.00045}
        shadow-normalBias={0.014}
        shadow-camera-left={-9}
        shadow-camera-right={9}
        shadow-camera-top={9}
        shadow-camera-bottom={-9}
      />
      <directionalLight position={[7, 4, -6]} intensity={1.87} color="#b8dcff" />
      <OrbitControls
        ref={orbit}
        makeDefault
        enableDamping
        dampingFactor={0.18}
        maxPolarAngle={inspect ? Math.PI : 1.43}
        mouseButtons={{
          LEFT: state.pan ? T.MOUSE.PAN : T.MOUSE.ROTATE,
          MIDDLE: T.MOUSE.PAN,
          RIGHT: T.MOUSE.ROTATE,
        }}
      />
      <Camera state={state} orbit={orbit} />
      <Hands state={state} orbit={orbit} drag={drag} />
      {inspect ? (
        <Part key={selected} id={selected} at={origin} angle={state.rot[selected] || 0} />
      ) : (
        <>
          <Ground />
          {w.rig ? <Rig {...state} /> : w.room ? <Room {...state} /> : <Cable {...state} />}
          <Feedback {...state} />
        </>
      )}
    </>
  )
}
export default function Scene({ state, lost }) {
  const quality = state.quality
  return (
    <Canvas
      key={quality}
      frameloop="demand"
      shadows={quality !== 'Eco'}
      orthographic
      camera={{ position: [2, 16, 10], zoom: 50, near: 0.01, far: 140 }}
      dpr={quality === 'Fine' ? [1, 2] : quality === 'Eco' ? 0.85 : [1, 1.33]}
      gl={{ antialias: quality !== 'Eco', powerPreference: 'high-performance' }}
      onCreated={({ gl }) => {
        gl.domElement.addEventListener(
          'webglcontextlost',
          () => {
            if (gl.domElement.isConnected) lost()
          },
          { once: true },
        )
      }}
    >
      <Content state={state} />
    </Canvas>
  )
}
