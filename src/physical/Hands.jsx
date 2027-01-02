import { useEffect, useRef } from 'react'
import { useThree } from '@react-three/fiber'
import * as T from 'three'
import { anchor, travel, liftBlock } from '../engine/direct'
import { contacts, inTray } from '../engine/mounts'
import { fixtures } from '../engine/wiring'
import { specs } from '../engine/rig'

// Raycast the mesh once at grab time, then sample the ray at each real connector height.
// Capture belongs to the held object until release, cancellation or loss of focus.
export default function Hands({ state, drag, orbit }) {
  const { scene, camera, gl, invalidate } = useThree()
  const latest = useRef(state)
  latest.current = state
  useEffect(() => {
    const el = gl.domElement,
      ray = new T.Raycaster(),
      ndc = new T.Vector2(),
      point = new T.Vector3(),
      plane = new T.Plane(new T.Vector3(0, 1, 0), 0)
    const getPoint = (height) => {
      plane.constant = -height
      return ray.ray.intersectPlane(plane, point)?.toArray()
    }
    const trace = (e) => {
      const box = el.getBoundingClientRect()
      ndc.set(((e.clientX - box.left) / box.width) * 2 - 1, 1 - ((e.clientY - box.top) / box.height) * 2)
      ray.setFromCamera(ndc, camera)
    }
    const pick = (e) => {
      trace(e)
      for (const hit of ray.intersectObjects(scene.children, true)) {
        let obj = hit.object
        if (obj.userData.parts) return obj.userData.parts[hit.instanceId]
        while (obj && !obj.userData.tag) obj = obj.parent
        if (!obj) continue
        return obj.userData.tag
      }
    }
    const setHeld = (d) => {
      const press = d.site ? travel[d.site.motion] : 0
      const fraction = press ? Math.min(1, d.stroke / press) : 1
      let tip = d.blocked
        ? d.start
        : d.site
          ? [d.site.at[0], d.site.at[1] + (d.angle ? 0.51 : (1 - fraction) * 0.36), d.site.at[2]]
          : d.world
      if (!d.blocked) {
        if (d.key === 'switch') tip = [d.start[0], d.start[1] - 0.065 * fraction, d.start[2]]
        if (d.key === 'driver' && d.site)
          tip = [
            d.site.at[0],
            d.site.at[1] + 0.079 + 0.135 * (d.site.motion === 'undo' ? fraction : 1 - fraction),
            d.site.at[2],
          ]
        if (d.key === 'lever' || d.key.startsWith('clip:') || d.key.startsWith('connected:')) {
          const a = d.start,
            b = d.sites[0].at,
            axis = Math.abs(a[2] - b[2]) > 0.01 ? 2 : 0
          const t = d.site
            ? 1
            : T.MathUtils.clamp(((d.at || a)[axis] - a[axis]) / (b[axis] - a[axis]), 0, 1)
          tip = a.map((x, i) => x + (b[i] - x) * t)
          if (d.key === 'lever') tip[1] += 0.215 * Math.sin(Math.PI * t)
        }
        if (d.key === 'panel' && !d.site && latest.current.w.rig.panel) {
          const t = T.MathUtils.clamp((d.at?.[2] || 0) / 4.37, 0, 1)
          tip = [d.start[0], 2.68 + 0.47 * Math.sin(t * Math.PI), t * 4.37]
        }
        if (d.site && /^(cord:|end:)/.test(d.key))
          tip = [d.site.at[0], d.site.at[1], d.site.at[2] + (1 - fraction) * 0.49]
      }
      latest.current.hold({
        key: d.key,
        angle: d.angle,
        tip,
        site: d.site,
        fraction,
        stroke: d.stroke,
        moving: d.path >= 5 && !d.blocked,
        blocked: d.path >= 5 && d.blocked,
      })
      invalidate()
    }
    function spin(d, sign) {
      if (!d) return
      if (d.key === 'driver' && d.site && ['undo', 'drive'].includes(d.site.motion)) {
        d.stroke = Math.max(0, d.stroke + sign * (d.site.motion === 'undo' ? -1 : 1) * 15)
        d.wheel = d.stroke
      } else if (
        !d.blocked &&
        (specs[d.key] ||
          fixtures[d.key] ||
          /^(plug|end:|cord:|cutter|stripper|crimper|tester)/.test(d.key))
      ) {
        d.angle = (d.angle + sign * 90 + 360) % 360
      }
      setHeld(d)
    }
    function down(e) {
      const s = latest.current
      if (drag.current) {
        if (!drag.current.button && e.pointerType === 'touch' && e.pointerId !== drag.current.pointer)
          spin(drag.current, 1)
        e.stopImmediatePropagation()
        return
      }
      if (e.button !== 0 || s.inspect || s.pan || s.explode) return
      s.audio.unlock()
      const key = pick(e)
      if (!key) return
      if (key.startsWith('panel:')) {
        e.stopImmediatePropagation()
        e.preventDefault()
        el.setPointerCapture(e.pointerId)
        orbit.current.enabled = false
        drag.current = {
          key,
          button: true,
          time: performance.now(),
          pointer: e.pointerId,
          sx: e.clientX,
          sy: e.clientY,
          path: 0,
        }
        return
      }
      const start = anchor(s.w, key)
      if (!start || key === 'case' || key === 'tweezers') {
        s.choose(key.startsWith('bolt:') ? key.split(':')[1] : key)
        return
      }
      e.stopImmediatePropagation()
      e.preventDefault()
      el.setPointerCapture(e.pointerId)
      orbit.current.enabled = false
      const installed = s.w.rig?.installed.includes(key)
      drag.current = {
        key,
        start,
        blocked: liftBlock(s.w, key),
        world: start,
        sites: contacts(s.w, key),
        pointer: e.pointerId,
        time: performance.now(),
        sx: e.clientX,
        sy: e.clientY,
        path: 0,
        angle: installed ? 0 : s.w.rig?.angle[key] || 0,
        stroke: 0,
        wheel: 0,
        site: null,
      }
      if (key === 'switch')
        Object.assign(drag.current, {
          at: start,
          contact: start,
          site: drag.current.sites[0],
          ax: e.clientX,
          ay: e.clientY,
        })
      if (
        specs[key] ||
        fixtures[key] ||
        ['Cat6', 'Cat5e', 'stripper', 'cutter', 'plug', 'tester', 'driver', 'crimper'].includes(key)
      )
        s.choose(key)
      setHeld(drag.current)
    }
    function move(e) {
      const d = drag.current,
        s = latest.current
      if (!d) {
        if (e.pointerType === 'mouse' && !e.buttons && !s.inspect && !s.pan && !s.explode) {
          const key = pick(e)
          s.pointer(e)
          if (key !== s.hover) s.hovering(key || '')
          el.style.cursor = key?.startsWith('panel:') ? 'pointer' : key ? 'grab' : 'default'
        }
        return
      }
      if (d.pointer !== e.pointerId) return
      e.stopImmediatePropagation()
      trace(e)
      d.path = Math.max(d.path, Math.hypot(e.clientX - d.sx, e.clientY - d.sy))
      if (d.button || d.path < 5) return
      el.style.cursor = 'grabbing'
      const prev = d.site
      const turn = prev && ['undo', 'drive', 'swipe'].includes(prev.motion)
      if (prev && prev.motion !== 'drop') {
        const dx = e.clientX - d.ax,
          dy = e.clientY - d.ay
        const progress = turn
          ? dx * (prev.motion === 'undo' ? -1 : 1)
          : dy * (prev.motion === 'strip' ? -1 : 1)
        if (Math.abs(turn ? dy : dx) < 17 && progress >= -12 && progress < 86) {
          d.stroke = Math.max(0, d.wheel + progress)
          setHeld(d)
          return
        }
      }
      d.site = null
      d.stroke = d.wheel = 0
      let closest = Infinity
      for (const site of d.sites) {
        const p = getPoint(site.at[1])
        if (!p) continue
        const dist = Math.hypot(p[0] - site.at[0], p[2] - site.at[2])
        if (dist < site.radius * (s.options.snap ? 1 : 0.4) && dist < closest) {
          closest = dist
          d.site = site
          d.contact = p
          d.ax = e.clientX
          d.ay = e.clientY
        }
      }
      // Do not count the approach into the snap radius as the insertion stroke.
      if (d.site && d.site.motion !== 'drop') {
        const projected = new T.Vector3(...d.site.at).project(camera)
        const box = el.getBoundingClientRect()
        const x = box.left + ((1 + projected.x) * box.width) / 2
        const y = box.top + ((1 - projected.y) * box.height) / 2
        const op = d.site.motion
        if (op === 'drive' || op === 'swipe') d.ax = Math.max(x, d.ax)
        if (op === 'undo') d.ax = Math.min(x, d.ax)
        if (op === 'push') d.ay = Math.max(y, d.ay)
        if (op === 'strip') d.ay = Math.min(y, d.ay)
      }
      const bench = getPoint(0.16)
      if (!bench) return
      const high = s.w.rig && bench[0] < 3.2 && bench[0] > -5.4 && Math.abs(bench[2]) < 3.8
      const y = high && !['lever', 'switch'].includes(d.key) && !d.key.startsWith('clip:') ? 3.06 : 0.51
      d.world = getPoint(s.w.room && fixtures[d.key] ? 3.25 : y) || bench
      d.world[0] = T.MathUtils.clamp(d.world[0], -8.3, 8.3)
      d.world[2] = T.MathUtils.clamp(d.world[2], -4.88, 4.88)
      d.at = bench
      setHeld(d)
    }
    function release(e) {
      const d = drag.current
      if (!d || (e?.pointerId != null && e.pointerId !== d.pointer)) return
      drag.current = null
      const s = latest.current
      if (el.hasPointerCapture(d.pointer)) el.releasePointerCapture(d.pointer)
      el.style.cursor = 'grab'
      if (orbit.current) orbit.current.enabled = true
      s.hold(null)
      s.hovering('')
      invalidate()
      if (
        e?.type === 'pointerup' &&
        d.path < 5 &&
        (d.button || d.key.startsWith('jack:') || d.key.startsWith('connected:'))
      ) {
        s.press(d.key, performance.now() - d.time)
        return
      }
      if (e?.type !== 'pointerup' || d.path < 5 || !d.at) return
      // Only a completed drag creates an engine event. A click can select for inspection.
      const removal =
        s.w.rig && (s.w.rig.installed.includes(d.key) || d.key.startsWith('usedStud:')) && inTray(d.at)
      const at = removal || !d.site ? d.at : d.contact
      s.send({
        op: 'gesture',
        key: d.key,
        start: d.start,
        at,
        target: d.site?.name,
        motion: d.site?.motion,
        stroke: d.stroke,
        path: d.path,
        angle: d.angle,
        via: s.via,
        heldMs: performance.now() - d.time,
      })
    }
    function wheel(e) {
      if (!drag.current || drag.current.button) return
      e.stopImmediatePropagation()
      e.preventDefault()
      spin(drag.current, e.deltaY > 0 ? 1 : -1)
    }
    function key(e) {
      if (!drag.current) return
      if (e.key === 'Escape') {
        release()
        e.stopImmediatePropagation()
      } else if (!drag.current.button && e.key.toLowerCase() === 'r') {
        e.preventDefault()
        e.stopImmediatePropagation()
        if (!e.repeat) spin(drag.current, e.shiftKey ? -1 : 1)
      }
    }
    const listeners = {
      pointerleave: () => {
        if (!drag.current) latest.current.hovering('')
      },
      dblclick: (e) => {
        const s = latest.current
        if (!s.inspect && !s.explode && !drag.current) {
          const key = pick(e)
          if (key) s.focusOn(key)
        }
      },
      pointerdown: down,
      pointermove: move,
      pointerup: release,
      pointercancel: release,
      lostpointercapture: release,
      wheel,
      contextmenu: (e) => e.preventDefault(),
    }
    for (const [name, fn] of Object.entries(listeners))
      el.addEventListener(name, fn, { capture: true, passive: false })
    window.addEventListener('keydown', key, true)
    window.addEventListener('blur', release)
    return () => {
      for (const [name, fn] of Object.entries(listeners)) el.removeEventListener(name, fn, true)
      window.removeEventListener('keydown', key, true)
      window.removeEventListener('blur', release)
      if (drag.current) release()
    }
  }, [gl, camera, scene])
  return null
}
