import { operator } from './device-fixture.js'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { labs } from '../src/engine/catalog.js'
import { startWorld } from '../src/engine/office.js'
import { mismatch, sizes } from '../src/engine/equipment.js'
import { livePort, roomAction, fixtures, patchRoute, plan } from '../src/engine/wiring.js'
import { track, checkpoint } from '../src/checkpoint.js'
import { observations } from '../src/engine/customer.js'
import { act } from '../src/engine/world.js'
import { taskFor } from '../src/physical/procedure.js'
import { contacts } from '../src/engine/mounts.js'
import { anchor } from '../src/engine/direct.js'
import { percent } from '../src/engine/grading.js'
import bounds from '../src/physical/bounds.js'
const worlds = Object.keys(labs)
  .map((lab) => startWorld({ sessions: {} }, lab, 'Guided'))
  .filter((w) => w.rig || w.room || w.cable.physical)
test('every physical lab is registered and survives a JSON checkpoint', () => {
  assert.deepEqual(worlds.map((w) => w.lab).sort(), ['cable', 'hardware', 'installation', 'teardown'])
  for (const world of worlds) {
    const w = structuredClone(world),
      s = { w }
    const { key, target } = taskFor(w),
      t = contacts(w, key).find((a) => a.name === target)
    const p = {
      op: 'gesture',
      key,
      target,
      start: anchor(w, key),
      at: t.at,
      motion: t.motion,
      stroke: 65,
      path: 90,
      angle: 0,
    }
    act(w, 'shop', p)
    track(s, 'shop', p, w, false)
    assert.equal(w.errors.length, 0)
    assert.notDeepEqual(taskFor(w), taskFor(world))
    act(w, 'view', { bench: { quality: 'High' }, pose: { zoom: 1 } })
    const restored = checkpoint({ sessions: { lab: s } }).sessions.lab
    assert.equal(percent(restored.w), percent(w))
    assert.deepEqual(taskFor(restored.w), taskFor(w))
    assert.equal(restored.w.view.bench.quality, 'High')
    assert.equal(restored.events.length, 1)
    assert.equal(restored.events[0].part, key)
    assert.equal('path' in restored.events[0], false)
  }
})
test('GLBs match manifest, material ranges and animated pivots', () => {
  const manifest = JSON.parse(fs.readFileSync('public/models/manifest.json'))
  assert.deepEqual(
    Object.keys(manifest).sort(),
    Object.keys(sizes)
      .filter((id) => id !== 'ram2')
      .sort(),
  )
  for (const [id, item] of Object.entries(manifest)) {
    const bin = fs.readFileSync('public/' + item.path)
    assert.equal(bin.length, item.bytes)
    assert.equal(bin.readUInt32LE(8), bin.length)
    assert.equal(bin.toString('ascii', 0, 4), 'glTF')
    assert.equal(bounds[id].length, 6)
    const glb = JSON.parse(bin.toString('utf8', 20, 20 + bin.readUInt32LE(12)))
    assert.ok(glb.meshes.length > 0)
    for (const { pbrMetallicRoughness: p } of glb.materials)
      assert.ok([p.roughnessFactor ?? 1, p.metallicFactor ?? 1].every((v) => v >= 0 && v <= 1))
    if (['fan', 'psu', 'cooler', 'gpu'].includes(id))
      assert.ok(glb.nodes.some((n) => n.name?.startsWith('rotor')))
    if (['panel', 'plug'].includes(id)) assert.ok(glb.materials.some((m) => m.alphaMode === 'BLEND'))
  }
})
test('training PC enforces mounting, key, capacity and clearance limits', () => {
  for (const [id, config] of [
    ['cpu', { socket: 'other' }],
    ['ram1', { ram: 'DDR4' }],
    ['board', { tray: 'Mini' }],
    ['gpu', { clearance: 220 }],
    ['psu', { supply: 300 }],
    ['sata', { sataPorts: 1 }],
  ]) {
    assert.ok(mismatch(id, config))
    assert.equal(mismatch(id), '')
  }
})
test('power-button hold never earns an OS shutdown and interlocks AC', () => {
  const w = structuredClone(worlds.find((w) => w.lab === 'teardown'))
  const at = anchor(w, 'switch')
  const p = {
    op: 'gesture',
    key: 'switch',
    target: 'press',
    motion: 'press',
    path: 32,
    angle: 0,
    stroke: 24,
    at,
    start: at,
  }
  assert.match(act(w, 'shop', { ...p, heldMs: 4100 }), /Forced/)
  assert.ok(w.rig.live && w.rig.ac)
  assert.equal(percent(w), 0)
  act(w, 'shop', { ...p, heldMs: 200 })
  assert.equal(w.rig.shutdown, 'os')
  assert.ok(!w.rig.live && w.rig.ac)
})
test('a passive run lights only its two live ends and enforces cable reach and collision', () => {
  const w = structuredClone(worlds.find((w) => w.lab === 'installation')),
    r = w.room
  const run = (p) => roomAction(w, p, (x) => x)
  for (const [id, [, pos]] of Object.entries(fixtures)) run({ op: 'position', id, pos })
  const [a, b] = plan[0],
    points = patchRoute(r, { a, b }).points
  assert.ok(points.length > 5)
  r.custom = { length: 0.1, map: [1, 2, 3, 4, 5, 6, 7, 8] }
  assert.match(run({ op: 'connect', a, b, lead: 'custom' }), /short/)
  assert.equal(r.cables.length, 0)
  for (const [a, b] of plan.slice(0, 3)) run({ op: 'connect', a, b })
  assert.equal(livePort(w, 'SW01:1'), false)
  const op = operator({ w })
  op.drag('lead:AC', 'SW01:ac')
  op.drag('lead:AC', 'PC01:ac')
  op.panel('PC01', 'psu')
  op.panel('PC01', 'power')
  op.settle()
  assert.equal(livePort(w, 'SW01:1'), true)
  assert.equal(livePort(w, 'SW01:2'), false)
  assert.equal(livePort(w, 'PP:2'), false)
  assert.match(run({ op: 'position', id: 'PC01', pos: [0, 0] }), /Unplug/)
  run({ op: 'unplug', a: 'WA:1' })
  assert.equal(livePort(w, 'SW01:1'), false)
  assert.match(run({ op: 'position', id: 'LT01', pos: r.placed.PC01 }), /Collision/)
})

test('customer observations reflect a blank screen without diagnosing a private hardware fault', () => {
  const w = startWorld({ sessions: {} }, 'desk', 'Guided')
  w.nodes.PC01.hardware = { ramGB: 0, gpu: null }
  const initial = structuredClone(w)
  const answer = observations(w, false, 'English').hardware
  assert.match(answer, /blank/)
  assert.doesNotMatch(answer, /RAM|GPU|reseat|install/)
  assert.deepEqual(w, initial)
  w.nodes.PC01.on = false
  assert.match(observations(w, false, 'English').hardware, /off/)
})

test('unplugging an independent lead first updates the tray and keeps the next real task', () => {
  const w = structuredClone(worlds.find((w) => w.lab === 'teardown'))
  function move(key, target) {
    const t = contacts(w, key).find((site) => site.name === target)
    act(w, 'shop', {
      op: 'gesture',
      key,
      target,
      at: t.at,
      start: anchor(w, key),
      motion: t.motion,
      stroke: 52,
      path: 90,
      angle: 0,
    })
  }
  for (let i = 0; i < 5; i++) {
    const { key, target } = taskFor(w)
    move(key, target)
  }
  assert.equal(taskFor(w).key, 'eps')
  move('atx', 'tray')
  assert.deepEqual(w.rig.tray, ['atx'])
  assert.equal(taskFor(w).key, 'eps')
  move('eps', 'tray')
  assert.equal(taskFor(w).key, 'pcie')
  assert.deepEqual(w.errors, [])
})
