import { useRef, useEffect } from 'react'
// Locally synthesized mechanical transients. No media requests or autoplay.
export function useBenchSound(options, live) {
  const current = useRef()
  function update(m) {
    if (!m) return
    const { ctx, master, ambient } = m,
      t = ctx.currentTime
    master.gain.setTargetAtTime(options.mute ? 0 : options.master / 100, t, 0.015)
    ambient.gain.setTargetAtTime((options.ambient / 100) * (live ? 0.086 : 0.012), t, 0.12)
  }
  function unlock(force = false) {
    if ((options.mute && !force) || !window.AudioContext) return
    if (!current.current) {
      const ctx = new AudioContext(),
        master = ctx.createGain(),
        ambient = ctx.createGain(),
        air = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate)
      const data = air.getChannelData(0)
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
      const noise = ctx.createBufferSource(),
        filter = ctx.createBiquadFilter()
      noise.buffer = air
      noise.loop = true
      filter.frequency.value = 550
      noise.connect(filter).connect(ambient).connect(master).connect(ctx.destination)
      current.current = { ctx, master, air, ambient }
      update(current.current)
      noise.start()
    }
    if (current.current.ctx.state === 'suspended') current.current.ctx.resume().catch(() => {})
  }
  useEffect(() => {
    update(current.current)
  }, [live, options])
  useEffect(() => {
    const visibility = () => {
      if (document.hidden) current.current?.ctx.suspend().catch(() => {})
    }
    document.addEventListener('visibilitychange', visibility)
    return () => {
      document.removeEventListener('visibilitychange', visibility)
      current.current?.ctx.close().catch(() => {})
      current.current = null
    }
  }, [])
  function play(key = '', ok = true, x = 0) {
    if (options.mute || !current.current) return
    const { ctx, master, air } = current.current
    const beep = !ok || key === 'switch' || key === 'report'
    const turns = key === 'driver' ? 5 : /ram|clip|crimper|lever/.test(key) ? 2 : 1
    for (let i = 0; i < turns; i++) {
      const t = ctx.currentTime + i * 0.044,
        len = beep ? 0.14 : key === 'panel' ? 0.32 : turns === 5 ? 0.045 : 0.082
      const g = ctx.createGain(),
        p = ctx.createStereoPanner(),
        filter = ctx.createBiquadFilter()
      const node = beep ? ctx.createOscillator() : ctx.createBufferSource()
      if (beep) node.frequency.value = ok ? 980 : 174
      else node.buffer = air
      filter.type = beep ? 'lowpass' : 'bandpass'
      filter.frequency.value = beep
        ? 2200
        : key === 'panel'
          ? 310
          : /cord|plug|ram/.test(key)
            ? 3500
            : 1500 + i * 120
      p.pan.value = Math.max(-1, Math.min(1, x / 8.6))
      g.gain.setValueAtTime(0.001, t)
      g.gain.linearRampToValueAtTime((options.effects / 100) * (beep ? 0.12 : 0.55), t + 0.003)
      g.gain.exponentialRampToValueAtTime(0.0001, t + len)
      node.connect(filter).connect(g).connect(p).connect(master)
      node.start(t)
      node.stop(t + len + 0.01)
    }
  }
  return { unlock, play }
}
