import { operator } from './device-fixture.js'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { act, createWorld } from '../src/engine/world.js'
import { grade, percent } from '../src/engine/grading.js'
import { take } from '../src/engine/rig.js'
import { plan, fixtures, reference, wireTest } from '../src/engine/wiring.js'
import { command, linked, reachable } from '../src/engine/network.js'
import { taskFor } from '../src/physical/procedure.js'
import { contacts } from '../src/engine/mounts.js'
import { anchor, travel } from '../src/engine/direct.js'

function bench(id) {
  const w = createWorld(id, 'dns', true)
  assert.equal(percent(w), 0)
  const work = (op, p = {}) => act(w, 'shop', { op, ...p })
  const drag = (key, target = key, delta = {}) => {
    const t = contacts(w, key).find((t) => t.name === target)
    assert.ok(t, 'Missing contact for ' + key + ' to ' + target)
    return work('gesture', {
      key,
      target,
      start: anchor(w, key),
      at: t.at,
      motion: t.motion,
      path: 120,
      stroke: travel[t.motion] + 1,
      angle: 0,
      ...delta,
    })
  }
  const advance = (until = ({ key }) => !key) => {
    for (let i = 0; i < 125; i++) {
      const task = taskFor(w)
      if (until(task)) return
      const count = w.errors.length
      assert.ok(task.key, 'Ran out of tasks')
      const status = drag(task.key, task.target)
      assert.equal(w.errors.length, count, task.key + ' ' + task.target + ' ' + status)
    }
    assert.fail('Guide stuck on ' + JSON.stringify(taskFor(w)))
  }
  return { w, work, drag, advance }
}
test('simple commands, clicks, missed hits and partial strokes cannot operate hardware', () => {
  const { w, work, drag } = bench('hardware')
  const before = structuredClone(w.rig)
  for (const op of ['seat', 'screw', 'remove', 'open', 'shutdown', 'ac', 'check', 'rotate'])
    assert.match(work(op, { id: 'panel' }), /Physical interaction/)
  for (const invalid of [
    { path: 0 },
    { start: [0, 0, 0] },
    { at: [0, 0, 0] },
    { stroke: 4 },
    { motion: 'drive' },
    { angle: 90 },
  ]) {
    const n = w.errors.length
    drag('driver', 'panel:0', invalid)
    assert.equal(w.errors.length, n + 1)
  }
  assert.deepEqual(w.rig, before)
  assert.match(drag('panel'), /secured/)
  drag('driver', 'panel:1')
  assert.equal(w.rig.screws.panel, 1)
  assert.match(drag('driver', 'panel:1'), /direction/)
  assert.equal(w.rig.screws.panel, 1)
})
test('assembly rejects incompatible parts, wrong orientations, blocked slots and power without leads', () => {
  const { w, drag, advance } = bench('hardware')
  assert.match(drag('board'), /panel/)
  advance((t) => t.key === 'stud:0')
  assert.match(drag('board'), /standoffs/)
  advance((t) => t.key === 'board')
  drag('board')
  assert.match(drag('cooler'), /fasteners/)
  advance((t) => t.key === 'lever')
  assert.match(drag('cpu'), /arm/)
  drag('lever')
  assert.match(drag('wrongCPU', 'cpu'), /Incompatible/)
  assert.match(drag('cpu', 'cpu', { angle: 90 }), /orientation/)
  drag('cpu')
  assert.match(drag('paste'), /Close/)
  assert.match(drag('ram1', 'ram2'), /DIMM/)
  assert.match(drag('atx', 'pcie'), /mismatch/)
  assert.match(drag('switch', 'press'), /missing/)
  assert.equal(w.nodes.PC01.on, false)
})
test('assembly guide goes through every physical contact, POST and BIOS', () => {
  const { w, work, advance } = bench('hardware')
  advance()
  assert.equal(w.nodes.PC01.hardware.ramGB, 16)
  assert.ok(w.nodes.PC01.hardware.gpu)
  assert.equal(w.nodes.PC01.hardware.storageGB, 3512)
  const op = operator({ w })
  op.panel('PC01', 'display')
  w.nodes.PC01.powerState.due = 1
  op.panel('PC01', 'tick')
  assert.equal(w.kit.post, true)
  op.panel('PC01', 'key', { key: 'F2' })
  op.panel('PC01', 'exit', { settings: { boot: 'NVMe SSD' } })
  assert.equal(grade(w).passed, false)
  op.settle()
  assert.equal(grade(w).score, 100)
  assert.ok(grade(w).passed)
})
test('teardown enforces power isolation, GPU screw and retention catches', () => {
  const { drag, advance, w } = bench('teardown')
  assert.match(drag('driver', 'panel:0'), /hazard/)
  advance((t) => t.target === 'gpu:0')
  assert.match(drag('clip:gpu:0', 'release'), /screws/)
  advance((t) => t.key === 'clip:gpu:0')
  assert.match(drag('gpu', 'tray'), /locked/)
  advance((t) => t.key === 'clip:ram2:1')
  assert.match(drag('ram2', 'tray'), /locked/)
  advance((t) => t.key === 'glass')
  assert.equal(grade(w).passed, false)
  assert.equal(w.rig.tray.length, take.length)
  advance()
  assert.equal(w.nodes.PC01.hardware.ramGB, 0)
  assert.equal(w.rig.checked.length, take.length)
  assert.ok(grade(w).passed)
})
test('miswired crimp remains physically seated, can be diagnosed and cut back', () => {
  const { w, drag, advance } = bench('cable')
  advance((t) => t.target === 'trim')
  const c = w.cable
  drag('wire:' + reference(c, 0)[0], 'pin:1')
  drag('cutter', 'trim')
  drag('plug', 'insert')
  assert.match(drag('crimper', 'crimp'), /pinout/)
  assert.match(wireTest(c).faults[0], /Reversed pair/)
  drag('cutter', 'rework')
  assert.equal(c.ends[0].stage, 1)
  advance()
  assert.equal(c.report.pass, true)
})
for (const type of ['Straight-through', 'Crossover'])
  test(type + ' needs 16 wire placements, both crimps and two tester contacts', () => {
    const { w, work, advance, drag } = bench('cable')
    const c = w.cable
    assert.match(work('advance'), /Physical interaction/)
    work('standard', { type, standard: 'T568A' })
    advance((t) => t.key === 'end:1')
    assert.equal(c.report, null)
    advance()
    assert.ok(grade(w).passed)
    assert.deepEqual(
      c.result,
      type === 'Crossover' ? [3, 6, 1, 4, 5, 2, 7, 8] : [1, 2, 3, 4, 5, 6, 7, 8],
    )
    for (const value of ['Short', 'Open']) {
      drag('end:0', 'pull')
      work('fault', { side: 0, value })
      drag('end:0', 'test')
      assert.ok(c.result.includes(value) && !c.report.pass)
    }
  })
test('patching requires two plugs. Pulling either breaks connectivity and leaves the far end in place', () => {
  const { w, work, drag } = bench('installation')
  const { PC01, DC01 } = w.nodes
  for (const id of Object.keys(fixtures)) drag(id)
  assert.deepEqual(w.errors, [])
  assert.match(drag('R01', 'SW01'), /Collision/)
  w.room.custom = { category: 'Cat5e', length: 2, map: [1, 2, 3, 4, 5, 6, 7, 8] }
  for (const [i, [a, b]] of plan.entries()) {
    drag(i ? 'cord:stock' : 'cord:custom', a)
    assert.equal(w.room.cables.length, i)
    assert.equal(w.room.partial.a, a)
    drag('cord:loose', b)
  }
  assert.equal(w.room.cables.length, 6)
  assert.equal(w.room.cables[0].lead, 'custom')
  assert.equal(linked(w, PC01), false)
  const op = operator({ w })
  op.power()
  op.open()
  op.configure()
  assert.ok(linked(w, PC01) && !reachable(w, PC01, DC01))
  op.serial()
  op.open()
  assert.match(command(w, PC01, 'ping DC01'), /Reply/)
  op.verify()
  assert.equal(grade(w).passed, true)
  drag('connected:PP:2', 'out')
  assert.equal(linked(w, PC01), false)
  assert.equal(grade(w).passed, false)
  assert.match(command(w, PC01, 'ipconfig'), /disconnected/)
  drag('connected:' + w.room.partial.a, 'out')
  assert.equal(w.room.partial, null)
})

test('an open DIMM catch requires release and reseating before continuing assembly', () => {
  const { w, drag, advance } = bench('hardware')
  advance((t) => t.key === 'ram2')
  drag('clip:ram1:0', 'release')
  assert.equal(taskFor(w).key, 'clip:ram1:1')
  assert.match(drag('ram2'), /Blocked/)
  advance((t) => t.key === 'ram2')
  assert.equal(w.rig.released.ram1, undefined)
  assert.equal(w.nodes.PC01.hardware.ramGB, 8)
})
test('a failed tester guides physical unplugging, switching ends and a fresh termination', () => {
  const { w, drag, work, advance } = bench('cable')
  work('fault', { side: 0, value: 'Open' })
  advance((t) => t.key === 'end:1')
  assert.match(drag('end:1', 'test'), /Open/)
  assert.match(drag('cutter', 'rework'), /Unplug/)
  assert.equal(taskFor(w).target, 'pull')
  advance()
  assert.equal(w.cable.report.pass, true)
})
test('legacy commands cannot skip the 3D bench', () => {
  for (const [id, op] of [
    ['hardware', 'part'],
    ['cable', 'nextWire'],
    ['installation', 'link'],
  ]) {
    const { w } = bench(id)
    assert.match(
      act(w, op, { side: 0, slot: 0, index: 0, a: 'PC01', b: 'SW01' }),
      /Physical interaction/,
    )
    assert.equal(percent(w), 0)
  }
})
