import React, { useEffect, useMemo, useRef } from 'react'
import * as T from 'three'
import { useFrame } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
export const Detail = React.createContext({})
const print = {
  driver: [['PH2', 0, 0.53, 1.003, 0.423]],
  case: [['USB', 2.32, 2.702, 3.359, 0.26]],
  ram1: [['D5', 0, 0.73, 0.056, 0.135]],
  Cat6: [['CAT 6', 0, 0.727, 0.862, 0.309]],
  Cat5e: [['CAT 5e', 0, 0.727, 0.862, 0.309]],
  board: [
    ['LGA 1700', -0.22, 0.132, -0.25, 0.87],
    ['M.2   PCIe 4.0', -0.22, 0.132, 0.984, 1.06],
    ['DIMM   A2   B2', 1.59, 0.132, 0.462, 1.16],
    ['F_PANEL', 1.73, 0.135, 1.884, 0.78],
    ['ATX   /   D5', -0.27, 0.132, -2.071, 1.21],
  ],
  cpu: [['LGA 1700', 0, 0.141, -0.116, 0.482]],
  wrongCPU: [['AM5', 0, 0.141, -0.116, 0.318]],
  ssd: [['SATA   512 GB', 0, 0.332, -0.025, 0.93]],
  hdd: [['HDD   2 TB', 0, 0.589, -0.025, 0.82]],
  nvme: [['NVMe 1 TB', 0.358, 0.147, 0, 0.34]],
  panel: [['LABDESK   /   ATX', 1.44, 0.146, 3.415, 1.47]],
  tester: [
    ['MASTER', -0.53, 0.565, -1.103, 0.72],
    ['REMOTE', 0.53, 0.565, -1.103, 0.72],
  ],
  SW01: [['SW  /  04', 0.993, 0.61, -0.34, 0.72]],
  PP: [['PATCH   01', 0, 0.44, 0, 0.81]],
  R01: [['EDGE', 0.51, 0.438, 0.45, 0.53]],
}
export function Print({ line, dark, keycap = false }) {
  const [text, x, y, z, width] = line
  const texture = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = keycap ? 136 : 384
    c.height = 64
    const ctx = c.getContext('2d')
    ctx.fillStyle = dark ? '#15233b' : '#e2e9ef'
    ctx.font = 'bold 46px Consolas,monospace'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(text, c.width / 2, 32, c.width - 8)
    const map = new T.CanvasTexture(c)
    map.colorSpace = T.SRGBColorSpace
    map.anisotropy = 4
    return map
  }, [text, dark, keycap])
  useEffect(() => () => texture.dispose(), [texture])
  return (
    <mesh position={[x, y, z]} rotation-x={-Math.PI / 2}>
      <planeGeometry args={[width, width / (keycap ? 2.125 : 6)]} />
      <meshBasicMaterial transparent depthWrite={false} map={texture} />
    </mesh>
  )
}
export const modelURL = (id) =>
  import.meta.env.BASE_URL + 'models/' + (id === 'ram2' ? 'ram1' : id) + '.glb'
export function Asset({ id, powered = false }) {
  const { level, reduced } = React.useContext(Detail)
  const { scene } = useGLTF(modelURL(id), false, false)
  const copy = useMemo(() => {
    const g = scene.clone(true)
    g.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = !o.material.transparent
        o.receiveShadow = true
        if (o.material.transparent) o.material.depthWrite = false
      }
    })
    return g
  }, [scene])
  const spinning = useMemo(
    () => copy.getObjectsByProperty('isMesh', true).filter((m) => m.name.startsWith('rotor')),
    [copy],
  )
  useFrame(({ invalidate }, dt) => {
    if (!powered || reduced || !spinning.length) return
    for (const m of spinning)
      m.rotation[m.name.startsWith('rotorZ') ? 'z' : 'y'] += Math.min(0.06, dt) * 8.5
    invalidate()
  })
  return (
    <>
      <primitive object={copy} dispose={null} />
      {(level !== 'Low' || !['case', 'driver', 'ram1'].includes(id)) &&
        print[id]?.map((line) => (
          <Print
            key={line[0]}
            line={line}
            dark={['cpu', 'wrongCPU', 'tester', 'ssd', 'hdd', 'nvme'].includes(id)}
          />
        ))}
    </>
  )
}
export function Part({ id, at, scale = 1, angle = 0, tag = id, powered, children }) {
  return (
    <group position={at} userData={useMemo(() => ({ tag }), [tag])}>
      <group rotation-y={(angle * Math.PI) / 180} scale={scale}>
        <Asset id={id} powered={powered} />
      </group>
      {children}
    </group>
  )
}
const labelsByCamera = new WeakMap()
const v = new T.Vector3()
export function Mark({ children, at, on = false, small = false }) {
  const label = React.Children.toArray(children).join('')
  const ref = useRef()
  const texture = useMemo(() => {
    const c = document.createElement('canvas')
    const ctx = c.getContext('2d')
    ctx.font = '600 22px "Segoe UI", Arial'
    c.width = Math.ceil(ctx.measureText(label).width) + (small ? 22 : 32)
    c.height = small ? 38 : 46
    ctx.fillStyle = on ? '#71ebd7' : '#0c1d31'
    ctx.beginPath()
    ctx.roundRect(0, 0, c.width, c.height, small ? 18 : 8)
    ctx.fill()
    ctx.fillStyle = on ? '#123337' : '#daeaff'
    ctx.font = '600 22px "Segoe UI", Arial'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(label, c.width / 2, c.height / 2)
    const t = new T.CanvasTexture(c)
    t.colorSpace = T.SRGBColorSpace
    return t
  }, [label, on, small])
  useEffect(() => () => texture.dispose(), [texture])
  useFrame(({ camera, size, gl }) => {
    const o = ref.current
    if (!o) return
    let cache = labelsByCamera.get(camera)
    if (!cache || cache.frame !== gl.info.render.frame) {
      cache = { frame: gl.info.render.frame, rects: [] }
      labelsByCamera.set(camera, cache)
    }
    o.getWorldPosition(v)
    const unit = camera.isPerspectiveCamera
      ? (-2 * v.applyMatrix4(camera.matrixWorldInverse).z * Math.tan((camera.fov * Math.PI) / 360)) /
        (camera.zoom * size.height)
      : 1 / camera.zoom
    o.getWorldPosition(v).project(camera)
    const w = texture.image.width / 2,
      h = texture.image.height / 2,
      x = ((1 + v.x) * size.width) / 2,
      y = ((1 - v.y) * size.height) / 2
    o.visible =
      unit > 0 &&
      x > w / 2 &&
      x < size.width - w / 2 &&
      y > 60 &&
      y < size.height - h / 2 &&
      Math.abs(v.z) < 1 &&
      !cache.rects.some(
        (a) => Math.abs(a.x - x) < (a.w + w) / 2 + 3 && Math.abs(a.y - y) < (a.h + h) / 2 + 3,
      )
    if (o.visible) {
      cache.rects.push({ x, y, w, h })
      o.scale.set(w * unit, h * unit, 1)
    }
  })
  return (
    <sprite ref={ref} position={at} renderOrder={12} raycast={() => null}>
      <spriteMaterial map={texture} depthTest depthWrite={false} toneMapped={false} />
    </sprite>
  )
}
export function Cube({ at, size, color, tag, alpha = 1 }) {
  return (
    <mesh position={at} userData={{ tag }} receiveShadow castShadow={alpha === 1}>
      <boxGeometry args={size} />
      <meshStandardMaterial
        color={color}
        roughness={0.81}
        transparent={alpha < 1}
        opacity={alpha}
        depthWrite={alpha === 1}
      />
    </mesh>
  )
}
export function Dot({ at, color, r = 0.09, tag }) {
  return (
    <mesh position={at} userData={{ tag }}>
      <sphereGeometry args={[r, 12, 8]} />
      <meshBasicMaterial color={color} />
    </mesh>
  )
}
export function Ring({ at, r = 0.28, tag, muted = false, invalid = false, progress = 1 }) {
  return (
    <group position={at} userData={{ tag }}>
      <mesh rotation-x={-Math.PI / 2} renderOrder={10}>
        <ringGeometry args={[r * 0.845, r, 36, 1, 0, Math.PI * 2 * Math.max(0.06, progress)]} />
        <meshBasicMaterial
          transparent
          opacity={0.92}
          depthTest={false}
          depthWrite={false}
          color={invalid ? '#ff704d' : muted ? '#c2d7ef' : '#30f7ce'}
          side={T.DoubleSide}
        />
      </mesh>
      <mesh rotation-x={-Math.PI / 2}>
        <circleGeometry args={[r, 24]} />
        <meshBasicMaterial
          transparent
          opacity={0.1}
          depthWrite={false}
          color={muted ? '#a6c1e9' : '#38fae1'}
        />
      </mesh>
    </group>
  )
}
export function Lead({ path, color = '#101b24', r = 0.05, tag, striped = false }) {
  const { level } = React.useContext(Detail)
  const geo = useMemo(() => {
    const curve = new T.CatmullRomCurve3(
      path.map((p) => new T.Vector3(...p)),
      false,
      'centripetal',
    )
    const n = striped
        ? 60
        : Math.max(Math.min(128, path.length * (level === 'Low' ? 3 : 8)), level === 'Low' ? 14 : 28),
      sides = level === 'Low' ? 6 : 9
    const g = new T.TubeGeometry(curve, n, r, sides, false)
    if (striped) {
      const colors = [],
        a = new T.Color(color),
        b = new T.Color('#fff9ed')
      for (let i = 0; i <= n; i++)
        for (let j = 0; j <= sides; j++) colors.push(...(i % 6 < 3 ? a : b).toArray())
      g.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
    }
    return g
  }, [JSON.stringify(path), color, striped, r, level])
  useEffect(() => () => geo.dispose(), [geo])
  return (
    <mesh geometry={geo} userData={{ tag }} castShadow>
      <meshStandardMaterial vertexColors={striped} color={striped ? 'white' : color} roughness={0.52} />
    </mesh>
  )
}
