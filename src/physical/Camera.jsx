import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import { useThree, useFrame } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import * as T from 'three'
import bounds from './bounds'

const dirs = {
  top: [0, 1, 0.0001],
  front: [0, 0.13, 1],
  rear: [0, 0.13, -1],
  left: [-1, 0.14, 0],
  right: [1, 0.14, 0],
  bottom: [0, -1, 0.0001],
  inside: [0.06, 1, 0.19],
  eye: [0.21, 0.24, 1],
}
const vec = (a) => new T.Vector3(...a)
const scale = ({ width, height }) => Math.min(width / 17.7, height / (17.7 * 0.655))
export default function Camera({ state: s, orbit }) {
  const { size, invalidate, set, get } = useThree(),
    { view, nav, inspect, selected, w, explode, perspective, options } = s
  const camera = useMemo(
    () =>
      perspective
        ? new T.PerspectiveCamera(28, 1, 0.012, 170)
        : new T.OrthographicCamera(-1, 1, 1, -1, 0.012, 170),
    [perspective],
  )
  const motion = useRef(),
    last = useRef(),
    saved = useRef()
  const dims = bounds[selected === 'ram2' ? 'ram1' : selected] || [0, 0.2, 0, 2, 2, 2]
  useLayoutEffect(() => {
    const previous = get().camera
    set({ camera })
    return () => set({ camera: previous })
  }, [camera])
  useLayoutEffect(() => {
    if (perspective) camera.aspect = size.width / size.height
    else
      Object.assign(camera, {
        left: -size.width / 2,
        right: size.width / 2,
        top: size.height / 2,
        bottom: -size.height / 2,
      })
    if (last.current?.camera === camera && perspective && orbit.current) {
      const prev = last.current.size,
        c = orbit.current
      const k = size.height / scale(size) / (prev.height / scale(prev))
      camera.position.sub(c.target).multiplyScalar(k).add(c.target)
      if (motion.current) {
        const m = motion.current
        m.p.sub(m.t).multiplyScalar(k).add(m.t)
        m.start.sub(m.base).multiplyScalar(k).add(m.base)
      }
    }
    if (last.current?.camera === camera && !perspective) {
      const k = scale(size) / scale(last.current.size)
      camera.zoom *= k
      if (motion.current) motion.current.zoom *= k
      if (orbit.current) {
        orbit.current.minZoom *= k
        orbit.current.maxZoom *= k
      }
    }
    last.current = { camera, size }
    camera.updateProjectionMatrix()
    invalidate()
  }, [size.width, size.height, camera])
  useLayoutEffect(() => {
    const ctrl = orbit.current
    if (!ctrl) return
    camera.near = inspect ? 0.01 : 0.25
    camera.updateProjectionMatrix()
    const focus = nav === 'focus' && !inspect,
      internal = nav === 'inside' && !inspect
    const t = vec(
      inspect
        ? dims.slice(0, 3)
        : focus
          ? s.focus
          : internal && w.rig
            ? [-1.2, 0.9, 0]
            : [0, explode ? 3.7 : w.rig ? 1.18 : 0.57, 0],
    )
    const d = vec(
      dirs[nav] ||
        (inspect
          ? [0.66, 0.82, 1.32]
          : explode
            ? [0.44, 0.49, 1]
            : w.rig
              ? [-0.029, 1, 0.441]
              : [0.055, 1, 0.39]),
    ).normalize()
    const span = inspect
      ? Math.max(...dims.slice(3)) * 1.31
      : focus
        ? s.span
        : internal
          ? 10.35
          : explode
            ? 22.2
            : nav === 'top'
              ? 17.7
              : nav === 'fit'
                ? 18.5
                : 18.93
    const unit = Math.min(
      size.width / span,
      size.height / (span * (inspect ? 1 : internal ? 0.88 : 0.655)),
    )
    let z = perspective ? 1 : unit
    const dist = perspective
      ? size.height / (2 * unit * Math.tan((Math.PI * camera.fov) / 360)) +
        (inspect ? span * 0.12 : 1.95)
      : 22
    let p = t.clone().addScaledVector(d, dist)
    if (nav === 'saved' && s.bookmark) {
      t.fromArray(s.bookmark.target)
      p.fromArray(s.bookmark.position)
      if (perspective && s.bookmark.height)
        p.sub(t)
          .multiplyScalar(size.height / scale(size) / s.bookmark.height)
          .add(t)
      z = s.bookmark.zoom * (perspective ? 1 : scale(size))
    }
    ctrl.minZoom = perspective ? 0.35 : unit * 0.32
    ctrl.maxZoom = perspective ? 8 : unit * 10
    ctrl.minDistance = inspect ? Math.max(...dims.slice(3)) * 0.7 : 4.7
    ctrl.maxDistance = 130
    const snap =
      options.reduced || saved.current !== camera || nav === 'top' || inspect || s.wasInspect.current
    saved.current = camera
    s.wasInspect.current = inspect
    motion.current = {
      t,
      p,
      zoom: z,
      start: camera.position.clone(),
      base: ctrl.target.clone(),
      from: camera.zoom,
      elapsed: 0,
    }
    if (snap) {
      camera.position.copy(p)
      ctrl.target.copy(t)
      camera.zoom = z
      camera.updateProjectionMatrix()
      ctrl.update()
      motion.current = null
    }
    invalidate()
  }, [camera, view, inspect, inspect && selected, explode])
  useEffect(() => {
    if (!s.zoom) return
    motion.current = null
    camera.zoom = T.MathUtils.clamp(
      camera.zoom * s.zoom.amount,
      orbit.current.minZoom,
      orbit.current.maxZoom,
    )
    camera.updateProjectionMatrix()
    invalidate()
  }, [s.zoom])
  useEffect(() => {
    s.pose.current = () => ({
      target: orbit.current.target.toArray(),
      position: camera.position.toArray(),
      height: size.height / scale(size),
      perspective,
      zoom: camera.zoom / (perspective ? 1 : scale(size)),
    })
    return () => {
      s.pose.current = null
    }
  }, [camera, size])
  useFrame((_, delta) => {
    const m = motion.current,
      c = orbit.current
    if (s.grip) motion.current = null
    if (!m || !c || s.grip) return
    const f = Math.min(1, (m.elapsed += Math.min(delta, 0.055)) / 0.28),
      k = f * f * (3 - 2 * f)
    c.target.lerpVectors(m.base, m.t, k)
    const a = m.start.clone().sub(m.base),
      b = m.p.clone().sub(m.t)
    const radius = T.MathUtils.lerp(a.length(), b.length(), k)
    const turn = new T.Quaternion().setFromUnitVectors(a.normalize(), b.normalize())
    camera.position
      .copy(a)
      .applyQuaternion(new T.Quaternion().slerp(turn, k))
      .multiplyScalar(radius)
      .add(c.target)
    camera.zoom = T.MathUtils.lerp(m.from, m.zoom, k)
    camera.updateProjectionMatrix()
    c.update()
    if (f === 1) motion.current = null
    invalidate()
  })
  return (
    <OrbitControls
      key={camera.uuid}
      camera={camera}
      ref={orbit}
      makeDefault
      onStart={() => {
        motion.current = null
      }}
      enableDamping={!options.reduced}
      dampingFactor={0.27}
      maxPolarAngle={inspect || nav === 'bottom' ? Math.PI : 1.49}
      mouseButtons={{
        LEFT: s.pan ? T.MOUSE.PAN : T.MOUSE.ROTATE,
        MIDDLE: T.MOUSE.PAN,
        RIGHT: T.MOUSE.ROTATE,
      }}
    />
  )
}
