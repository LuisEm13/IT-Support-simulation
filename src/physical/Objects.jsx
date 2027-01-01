import React, { useEffect, useMemo, useRef, Suspense } from 'react'
import * as T from 'three'
import { useFrame } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
const print = {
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
  panel: [['LABDESK   /   ATX', 2.14, 0.096, 2.39, 1.47]],
  tester: [
    ['MASTER', -0.53, 0.565, -1.103, 0.72],
    ['REMOTE', 0.53, 0.565, -1.103, 0.72],
  ],
  SW01: [['SW  /  04', 0.993, 0.61, -0.34, 0.72]],
  PP: [['PATCH   01', 0, 0.44, 0, 0.81]],
  R01: [['EDGE', 0.51, 0.438, 0.45, 0.53]],
}
function Print({ line, dark }) {
  const [text, x, y, z, width] = line
  const texture = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = 384
    c.height = 64
    const ctx = c.getContext('2d')
    ctx.fillStyle = dark ? '#15233b' : '#e2e9ef'
    ctx.font = 'bold 46px Consolas,monospace'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(text, 192, 32, 374)
    const map = new T.CanvasTexture(c)
    map.colorSpace = T.SRGBColorSpace
    map.anisotropy = 4
    return map
  }, [text, dark])
  useEffect(() => () => texture.dispose(), [texture])
  return (
    <mesh position={[x, y, z]} rotation-x={-Math.PI / 2}>
      <planeGeometry args={[width, width / 6]} />
      <meshBasicMaterial transparent depthWrite={false} map={texture} />
    </mesh>
  )
}
export function Asset({ id }) {
  const model = id === 'ram2' ? 'ram1' : id
  const { scene } = useGLTF(import.meta.env.BASE_URL + 'models/' + model + '.glb', false, false)
  const copy = useMemo(() => {
    const g = scene.clone(true)
    g.traverse((o) => {
      if (o.isMesh) o.castShadow = o.receiveShadow = true
    })
    return g
  }, [scene])
  return (
    <>
      <primitive object={copy} dispose={null} />
      {print[id]?.map((line) => (
        <Print
          key={line[0]}
          line={line}
          dark={['cpu', 'wrongCPU', 'tester', 'ssd', 'hdd', 'nvme'].includes(id)}
        />
      ))}
    </>
  )
}
export function Part({ id, at, scale = 1, angle = 0, tag = id, children }) {
  return (
    <group position={at} userData={useMemo(() => ({ tag }), [tag])}>
      <group rotation-y={(angle * Math.PI) / 180} scale={scale}>
        <Suspense fallback={null}>
          <Asset id={id} />
        </Suspense>
      </group>
      {children}
    </group>
  )
}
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
  useFrame(({ camera }) =>
    ref.current?.scale.set(
      texture.image.width / (2 * camera.zoom),
      texture.image.height / (2 * camera.zoom),
      1,
    ),
  )
  return (
    <sprite ref={ref} position={at} renderOrder={12} raycast={() => null}>
      <spriteMaterial map={texture} depthTest={false} depthWrite={false} toneMapped={false} />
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
        <ringGeometry args={[r * 0.74, r, 36, 1, 0, Math.PI * 2 * Math.max(0.06, progress)]} />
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
          opacity={0.25}
          depthWrite={false}
          color={muted ? '#a6c1e9' : '#38fae1'}
        />
      </mesh>
    </group>
  )
}
export function Lead({ path, color = '#101b24', r = 0.05, tag, striped = false }) {
  const curve = useMemo(
    () => new T.CatmullRomCurve3(path.map((p) => new T.Vector3(...p))),
    [JSON.stringify(path)],
  )
  return (
    <group userData={{ tag }}>
      <mesh castShadow>
        <tubeGeometry args={[curve, 32, r, 8, false]} />
        <meshStandardMaterial color={striped ? '#f8f5e9' : color} roughness={0.48} />
      </mesh>
      {striped &&
        Array.from({ length: 10 }, (_, i) => (
          <mesh key={i}>
            <tubeGeometry
              args={[
                new T.LineCurve3(curve.getPoint(i * 0.099), curve.getPoint(i * 0.099 + 0.044)),
                2,
                r * 1.035,
                7,
                false,
              ]}
            />
            <meshStandardMaterial color={color} />
          </mesh>
        ))}
    </group>
  )
}
