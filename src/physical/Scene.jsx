import React, { useRef, useEffect, useMemo, useState } from 'react'
import * as T from 'three'
import { Canvas, useThree, useFrame } from '@react-three/fiber'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { useGLTF } from '@react-three/drei'
import { choices } from './Inspector'
import { Cube, Part, Detail, modelURL } from './Objects'
import { Rig, Cable, Room, Feedback } from './Equipment'
import Camera from './Camera'
import Hands from './Hands'
const origin = [0, 0, 0]
const profiles = {
  Low: [0.85, 0, 0.32],
  Medium: [1, 512, 0.46],
  High: [1.35, 1024, 0.55],
  Ultra: [2, 2048, 0.65],
}
function Ground({ lab }) {
  const { level } = React.useContext(Detail)
  const low = level === 'Low'
  const map = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = 2048
    c.height = 1200
    const ctx = c.getContext('2d')
    const grad = ctx.createLinearGradient(60, 0, 1800, 1020)
    grad.addColorStop(0, '#546967')
    grad.addColorStop(0.62, '#425958')
    grad.addColorStop(1, '#374847')
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, c.width, c.height)
    const pixel = ctx.getImageData(0, 0, c.width, c.height)
    let seed = 12345
    for (let i = 0; i < pixel.data.length; i += 4) {
      seed = (seed * 16807) % 2147483647
      const grain = (seed / 2147483647) * 13 - 6
      for (let j = 0; j < 3; j++) pixel.data[i + j] += grain
    }
    ctx.putImageData(pixel, 0, 0)
    ctx.strokeStyle = '#d7eae68c'
    ctx.lineWidth = 2
    ctx.strokeRect(26, 26, 1996, 1148)
    for (let i = 0; i < 100; i++) {
      const x = 26 + i * 21
      ctx.fillStyle = i % 5 ? '#e5efe908' : '#e5efe923'
      ctx.fillRect(x, 26, 1, 1148)
      ctx.fillRect(26, x, 1996, 1)
      ctx.fillStyle = '#f0f4ddae'
      ctx.fillRect(x, 27, 2, i % 5 ? 6 : 16)
      ctx.fillRect(27, x, i % 5 ? 6 : 16, 2)
    }
    const rig = ['teardown', 'hardware'].includes(lab)
    function contact(x, z, w, h) {
      ctx.save()
      ctx.translate(1024 + x * 119, 600 + z * 119)
      ctx.shadowBlur = 24
      ctx.shadowOffsetY = 9
      ctx.shadowOffsetX = 5
      ctx.shadowColor = '#050a0eb3'
      ctx.fillStyle = '#243330'
      ctx.fillRect(-w * 58, -h * 58, w * 116, h * 116)
      ctx.restore()
    }
    if (rig) {
      contact(-1.2, 0, 8.22, 7.22)
      contact(5.59, 0, 4.98, 8.19)
    }
    if (lab === 'cable') contact(6.49, 1.87, 2.55, 3.16)
    if (lab === 'installation') {
      for (const x of [-7.05, 7.05]) contact(x, 0, 2.49, 8.22)
    }
    ctx.fillStyle = '#f2f3dece'
    ctx.font = 'bold 21px Consolas, monospace'
    ctx.fillText(
      'LABDESK    /    ' +
        (rig
          ? '01    ESD SAFE AREA'
          : lab === 'installation'
            ? '03    PATCH FIELD'
            : '02    CABLE PREPARATION'),
      72,
      87,
    )
    ctx.fillStyle = '#f7c66a'
    ctx.fillRect(70, 103, 97, 5)
    ctx.fillStyle = '#d7eae6'
    ctx.fillText('⏚    ESD', 68, 1131)
    let source = c
    if (low) {
      source = document.createElement('canvas')
      source.width = 1024
      source.height = 600
      source.getContext('2d').drawImage(c, 0, 0, 1024, 600)
    }
    const t = new T.CanvasTexture(source)
    t.colorSpace = T.SRGBColorSpace
    t.anisotropy = 4
    return t
  }, [lab, low])
  useEffect(() => () => map.dispose(), [map])
  return (
    <>
      <Cube at={[0, -0.33, 0]} size={[42, 0.5, 35]} color="#918d85" />
      <Cube at={[0, -0.045, 0]} size={[17.2, 0.09, 10.08]} color="#333a39" />
      <mesh position-y={0.002} receiveShadow rotation-x={-Math.PI / 2}>
        <planeGeometry args={[17.2, 10.08]} />
        <meshStandardMaterial map={map} roughness={0.88} />
      </mesh>
      {[-1, 1].map((s) => (
        <group key={s}>
          <Cube at={[s * 10, -0.066, 0]} size={[0.018, 0.022, 14]} color="#736e68" />
          <Cube at={[0, -0.06, 5.88 * s]} size={[24, 0.026, 0.018]} color="#807872" />
        </group>
      ))}
    </>
  )
}
function Lighting({ state: s, level }) {
  const { scene, gl, invalidate } = useThree(),
    lamp = useRef()
  const [, shadow, env] = profiles[level]
  useEffect(() => {
    const room = new RoomEnvironment(),
      generator = new T.PMREMGenerator(gl)
    const map = generator.fromScene(room, 0.05, 0.1, 100, { size: 128 })
    scene.environment = map.texture
    generator.dispose()
    room.dispose()
    invalidate()
    return () => {
      scene.environment = null
      map.dispose()
    }
  }, [scene, gl])
  useEffect(() => {
    scene.environmentIntensity = env
    gl.shadowMap.enabled = !!shadow
    gl.shadowMap.type = T.PCFShadowMap
    scene.traverse((o) => {
      if (o.material) o.material.needsUpdate = true
    })
    invalidate()
  }, [env, shadow])
  useFrame(({ camera }) => {
    if (lamp.current) lamp.current.position.copy(camera.position)
  })
  return (
    <>
      <color attach="background" args={[s.inspect ? '#c7cdd0' : '#8c9291']} />
      <hemisphereLight args={['#fffaf2', '#ccc8c5', 0.62]} />
      <directionalLight
        key={shadow}
        position={[-4, 12, 4]}
        intensity={s.options.light}
        castShadow={!!shadow}
        shadow-mapSize={[shadow || 512, shadow || 512]}
        shadow-bias={-0.00028}
        shadow-normalBias={0.018}
        shadow-radius={3}
        shadow-camera-left={-10}
        shadow-camera-right={10}
        shadow-camera-top={9}
        shadow-camera-bottom={-9}
      />
      <directionalLight position={[6, 4, -8]} intensity={0.88} color="#f6f9ff" />
      {(s.options.lamp || s.inspect) && (
        <directionalLight ref={lamp} intensity={s.options.lamp ? 2.2 : 1.15} color="#fff8ef" />
      )}
    </>
  )
}
function Ready({ ready }) {
  const { gl, invalidate } = useThree()
  useEffect(() => {
    let frame = requestAnimationFrame(() => {
      invalidate()
      frame = requestAnimationFrame(() => {
        gl.domElement.dataset.ready = 'true'
        ready(true)
      })
    })
    return () => {
      cancelAnimationFrame(frame)
      delete gl.domElement.dataset.ready
    }
  }, [gl])
  return null
}
export function clearModels() {
  for (const id of loaded) useGLTF.clear(modelURL(id))
  loaded.clear()
}
const loaded = new Set()
function Content({ state: s, ready }) {
  const orbit = useRef(),
    drag = useRef(),
    sample = useRef({ time: 0, n: 0 })
  const { w, inspect, selected, quality } = s
  const capabilities = useThree((st) => st.gl.capabilities)
  const [auto, adjust] = useState(() =>
      capabilities.maxTextureSize < 4096
        ? 'Low'
        : capabilities.maxSamples < 4 || navigator.hardwareConcurrency <= 4
          ? 'Medium'
          : 'High',
    ),
    level = quality === 'Auto' ? auto : quality
  const { setDpr, invalidate } = useThree()
  useEffect(() => {
    setDpr(Math.min(profiles[level][0], window.devicePixelRatio || 1))
    invalidate()
  }, [level])
  useFrame((_, dt) => {
    if (quality !== 'Auto') return
    const a = sample.current
    if (dt > 0.2) {
      a.time = a.n = 0
      return
    }
    a.time += dt
    a.n++
    if (a.time >= 1.5) {
      if (a.n / a.time < 33 && auto !== 'Low') adjust(auto === 'High' ? 'Medium' : 'Low')
      a.time = a.n = 0
    }
  })
  const Lab = w.rig ? Rig : w.room ? Room : Cable
  return (
    <Detail.Provider value={{ level, reduced: s.options.reduced, labels: s.labels }}>
      <Ready ready={ready} />
      <Lighting state={s} level={level} />
      <Camera state={s} orbit={orbit} />
      <Hands state={s} orbit={orbit} drag={drag} />
      {inspect ? (
        <Part key={selected} id={selected} at={origin} angle={s.rot[selected] || 0} />
      ) : (
        <>
          {s.nav !== 'bottom' && <Ground lab={w.lab} />}
          <Lab {...s} />
          <Feedback {...s} />
        </>
      )}
    </Detail.Provider>
  )
}
function ContextEvents({ lost }) {
  const gl = useThree((s) => s.gl)
  useEffect(() => {
    const el = gl.domElement
    const handle = () => {
      if (el.isConnected) lost()
    }
    el.addEventListener('webglcontextlost', handle)
    return () => el.removeEventListener('webglcontextlost', handle)
  }, [gl, lost])
  return null
}
export default function Scene({ state, lost }) {
  const [ok, ready] = useState(false)
  useMemo(() => {
    const list = choices(state.w)
    if (state.w.rig) list.push('screw')
    if (state.w.room) list.push('Cat5e')
    for (const id of list) {
      loaded.add(id)
      useGLTF.preload(modelURL(id), false, false)
    }
  }, [state.w.lab])
  return (
    <>
      <Canvas
        frameloop="demand"
        shadows="percentage"
        camera={{ position: [2, 16, 10], near: 0.01, far: 170 }}
        dpr={1}
        gl={{
          antialias: true,
          powerPreference: 'high-performance',
          toneMapping: T.ACESFilmicToneMapping,
          toneMappingExposure: 0.93,
        }}
      >
        <ContextEvents lost={lost} />
        <React.Suspense fallback={null}>
          <Content state={state} ready={ready} />
        </React.Suspense>
      </Canvas>
      {!ok && (
        <div className="loading-models" role="status">
          Preparing 3D equipment…
        </div>
      )}
    </>
  )
}
