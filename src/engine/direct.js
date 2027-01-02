import { rackPlugs, contactAt, plug } from './devices.js'
import { specs, nextPart, rigAction, equivalent } from './rig.js'
import { fixtures, occupied, portList, roomAction, wireTest, reference } from './wiring.js'
import {
  activeEnd,
  clip,
  clipCount,
  contacts,
  distance,
  inTray,
  kit,
  screwMask,
  slotsOf,
  studMask,
  unlocked,
  position,
  bin,
  cord,
  socket,
  studSites,
  studStock,
  toolPos,
  looseLead,
  benchLead,
  roomBin,
  wireEnd,
  pairBase,
  donePlug,
} from './mounts.js'

export const travel = {
  push: 22,
  press: 15,
  swipe: 30,
  strip: 33,
  drive: 30,
  undo: 30,
  drop: 0,
}
export const direction = {
  push: '↓ Push in',
  press: '↓ Press',
  swipe: '→ Wipe',
  strip: '↑ Pull jacket',
  drive: '→ Tighten',
  undo: '← Loosen',
  drop: 'Release',
}
export function anchor(w, key) {
  const [type, id, i] = key.split(':'),
    r = w.rig,
    c = w.cable
  if (r) {
    if (key === 'studs' || (key === 'sponge' && !r.down)) return
    if (type === 'stud' && /^[0-5]$/.test(id)) return studStock(+id)
    if (type === 'usedStud') return studSites[+id]
    if (type === 'lever') return r.socketOpen ? kit.socketOpen : kit.socketClosed
    if (type === 'clip' && /^[01]$/.test(i) && +i < clipCount(id))
      return clip(id, +i, unlocked(r, id, +i))
    if (type === 'panel') return r.panel ? position('panel') : kit.panel
    if (type === 'ac') return r.ac ? kit.inlet : kit.ac
    if (kit[type]) return kit[type]
    if (specs[key]) return r.installed.includes(key) ? position(key) : bin(key)
  }
  if (w.room) {
    if (type === 'lead' && Object.hasOwn(rackPlugs, id)) return rackPlugs[id]
    if (type === 'jack' && w.nodes[id]?.powerState?.[i]) return contactAt(w.room, id, i)
    if (type === 'connected' && portList.includes(key.slice(10))) return socket(w.room, key.slice(10))
    if (type === 'cord' && ['loose', 'stock', 'custom'].includes(id))
      return id === 'loose' ? looseLead : benchLead(id)
    if (fixtures[key]) {
      const loc = w.room.placed[key]
      return loc ? [loc[0], 0.05, loc[1]] : roomBin(key)
    }
  } else if (!r) {
    if (type === 'end' && /^[01]$/.test(id)) return donePlug(c, +id)
    if (type === 'wire' && /^[0-7]$/.test(id)) return wireEnd(c.ends[activeEnd(c)], +id)
    if (type === 'pair' && /^[0-3]$/.test(id)) return pairBase(+id)
    if (type === 'spare') return cord.spare
    if (type === 'tester' && c.pad) return cord.tester
    return toolPos[key]
  }
}
// A locked part must stay on its mount even while the pointer is moving.
export function liftBlock(w, key) {
  const r = w.rig
  if (!r) {
    const power = w.nodes[key]?.powerState
    if (
      w.room &&
      power &&
      (power.ac || power.serial || power.hdmi || power.monitorAC || w.nodes[key].on)
    )
      return 'Shut down and unplug the equipment first.'
    if (
      w.room &&
      fixtures[key] &&
      portList.some((p) => p.startsWith(key + ':') && (occupied(w.room, p) || w.room.partial?.a === p))
    )
      return 'Unplug the equipment before moving it.'
    return ''
  }
  if (key === 'ac' && r.live) return 'Do not unplug a running computer. Shut down first.'
  if (key === 'panel' && r.panel && r.screws.panel)
    return 'The side panel is still secured by thumbscrews.'
  if (key.startsWith('usedStud:') && r.installed.includes('board'))
    return 'The board is still on the standoffs.'
  if (!r.installed.includes(key)) return ''
  if (r.live || r.ac) return 'Electrical hazard · isolate AC before servicing.'
  if (r.panel) return 'Side panel blocks access to the chassis.'
  if (!equivalent(r.down ? nextPart(r) : r.installed.at(-1), key))
    return 'Stop · a cable or component is still attached. Pulling could damage the board.'
  if (r.screws[key]) return 'Remove all retaining screws before lifting the part.'
  if (key === 'cpu' && !r.socketOpen) return 'Lift the CPU retention arm before removing the processor.'
  if (key === 'paste') return 'Use the cleaning pad on the heat spreader.'
  for (let i = 0; i < clipCount(key); i++)
    if (!unlocked(r, key, i)) return 'Retention clip locked · release the latch before pulling.'
  return ''
}

// Keep simulation units separate from pointer pixels. The same 3D contact must
// remain engaged during the second stroke (insertion, stripping or turning).
export function manipulate(w, p, fail) {
  const { key, at, start, target, motion, stroke, angle } = p
  const origin = typeof key === 'string' && anchor(w, key)
  const vector = (v) => Array.isArray(v) && v.length === 3 && v.every(Number.isFinite)
  if (
    !vector(origin) ||
    !vector(at) ||
    !vector(start) ||
    distance(start, origin) > 0.05 ||
    !Number.isFinite(p.path) ||
    p.path < 5
  )
    return fail('Grab the object and move it to its destination.')
  const block = liftBlock(w, key)
  if (block) return fail(block)
  const site = contacts(w, key).find((t) => t.name === target && distance(t.at, at) <= t.radius + 0.001)
  const removal = w.rig && (w.rig.installed.includes(key) || key.startsWith('usedStud:')) && inTray(at)
  const freeMove = w.room && fixtures[key] && !site
  if (!(site || removal || freeMove))
    return fail('No mating contact. Align the part or tool with its mounting point.')
  if (site && (motion !== site.motion || !Number.isFinite(stroke) || stroke < travel[site.motion]))
    return fail('Incomplete motion · ' + direction[site.motion] + '. Keep holding until the ring fills.')
  if (!Number.isInteger(angle) || angle % 360 !== 0)
    return fail('Incorrect orientation. Match the key or index mark before insertion.')
  if (w.rig?.down && key === 'switch' && p.heldMs >= 4000)
    return fail('Forced power-off blocked. Request an orderly OS shutdown with a short press.')
  if (w.rig) return manipulateRig(w, key, site, at, fail)
  if (w.room && key.startsWith('lead:')) {
    const [id, part] = site.name.split(':')
    return plug(w, id, part, true, fail)
  }
  if (w.room && key.startsWith('jack:')) {
    const [, id, part] = key.split(':')
    return plug(w, id, part, false, fail)
  }
  if (w.room) return manipulateRoom(w, key, site, at, p.via, fail)
  return manipulateWire(w, key, site, fail)
}
function manipulateRig(w, key, site, at, fail) {
  const r = w.rig,
    first = nextPart(r),
    [kind, id, idx] = key.split(':')
  const apply = (op, id, extra = {}) => rigAction(w, { op, id, ...extra }, fail)
  if (key === 'switch') return apply(r.down ? 'shutdown' : 'power')
  if (key === 'ac') return apply('ac')
  if (key === 'glass') {
    if (r.panel) return fail('Remove the cover before inspecting the interior.')
    return r.down ? apply('check', site.name) : apply('inspectBuild')
  }
  if (r.live || r.ac) return fail('Electrical hazard · shut down PC01 and disconnect the AC lead.')
  if (key === 'driver') {
    const [part, i] = site.name.split(':')
    const mask = screwMask(r, part),
      bit = 1 << +i
    const undo = !!(mask & bit)
    if (part === 'panel' && undo === !!r.closed) return fail('Check the side panel and screw direction.')
    if (part !== 'panel' && r.down && !undo) return fail('Screw already removed.')
    if (r.released?.[part] && !undo)
      return fail('Re-seat the component and engage its latch before fastening.')
    const n = r.screws[part]
    const msg = apply('screw', part, { loosen: undo })
    if (r.screws[part] !== n) (r.fastened ??= {})[part] = mask ^ bit
    return msg
  }
  if (key === 'panel') return apply(r.panel ? 'open' : 'close')
  if (r.panel) return fail('The side panel blocks access.')
  if (kind === 'stud' || kind === 'usedStud') {
    const remove = kind === 'usedStud',
      mask = studMask(r),
      n = remove ? +id : Number(site.name.split(':')[1])
    if (r.installed.includes('board')) return fail('The board is still on the standoffs.')
    if (remove && r.down && first !== 'studs') return fail('Remove attached hardware first.')
    if (remove && (!inTray(at) || !(mask & (1 << n))))
      return fail('Lift the standoff into the parts tray.')
    if (!remove && (r.down || mask & (1 << n) || !((r.supply ?? 63) & (1 << +id))))
      return fail('Use a free mounting hole and a loose standoff.')
    const next = mask ^ (1 << n)
    // A standoff can be taken from any remaining bin position.
    const supply = r.supply ?? (r.down ? 0 : 63)
    const empty = 63 ^ supply
    r.supply = remove ? supply | (empty & -empty) : supply & ~(1 << +id)
    r.studs = next
    if (next === 63) return apply('seat', 'studs', { slot: 'studs' })
    if ((r.down && next === 0) || (!r.down && mask === 63)) return apply('remove', 'studs')
    return 'Standoffs fitted · ' + (next.toString(2).split('1').length - 1) + ' / 6'
  }
  if (kind === 'lever') {
    if (
      !r.installed.includes('board') ||
      r.installed.includes('cooler') ||
      r.installed.includes('paste')
    )
      return fail('Socket retention mechanism is obstructed.')
    if (!r.socketOpen && r.installed.includes('cpu') && r.down && first !== 'cpu')
      return fail('Remove the cooler and clean the CPU first.')
    r.socketOpen = !r.socketOpen
    return r.socketOpen ? 'CPU load plate released.' : 'CPU load plate latched.'
  }
  if (kind === 'clip') {
    if (!r.installed.includes(id) || +idx >= clipCount(id) || unlocked(r, id, +idx))
      return fail('This latch is already open.')
    if (id !== (r.down ? first : r.installed.at(-1)))
      return fail('Stop · attached components block removal.')
    if (id === 'gpu' && r.screws.gpu) return fail('Undo both GPU bracket screws first.')
    r.released ??= {}
    r.released[id] = (r.released[id] || 0) | (1 << +idx)
    return specs[id][0] + ' · latch released.'
  }
  if (key === 'sponge') return apply('remove', 'paste')
  if (r.installed.includes(key)) {
    if (!inTray(at)) return fail('Lift the component out and carry it to the tray.')
    const msg = apply('remove', key)
    if (!r.installed.includes(key) && key === 'cpu') r.socketOpen = true
    return msg
  }
  if (r.down) return fail('The parts tray contains removed components.')
  if (key === 'cpu' && !r.socketOpen) return fail('Open the CPU socket retention arm first.')
  if (key === 'paste' && r.socketOpen) return fail('Close the retention mechanism first.')
  if (key === 'board' && studMask(r) !== 63)
    return fail('Missing standoffs. Check all six mounting points.')

  const msg = apply('seat', key, { slot: site.name })
  if (r.installed.includes(key)) {
    r.angle[key] = 0
    if (r.released) delete r.released[key]
    if (key === 'gpu' || key.startsWith('ram')) return msg + ' Retention clips locked.'
    if (['atx', 'eps', 'pcie', 'drive'].includes(key)) return msg + ' Power latch engaged.'
  }
  return msg
}
function manipulateWire(w, key, site, fail) {
  const c = w.cable,
    side = activeEnd(c),
    e = c.ends[side],
    s = e.stage,
    [kind, v] = key.split(':'),
    n = +v
  const reset = () => {
    c.report = c.result = null
  }
  if (key === 'Cat6' || key === 'Cat5e') {
    if (c.cut) return fail('A cable has already been cut.')
    c.category = key
    c.measure = 2
    return key + ' · 2.00 m drawn to the stop.'
  }
  if (key === 'cutter' && !c.cut) {
    if (!c.category || c.measure !== 2) return fail('Draw a 2 m length first.')
    c.cut = true
    c.ends.forEach((end) => (end.stage = 1))
    return 'Cut complete. End A is in the cradle.'
  }
  if (!c.cut) return fail('Draw and cut the cable first.')
  if (key === 'spare') {
    if (c.docked?.some(Boolean))
      return fail('Remove both plugs from the tester before reworking the cable.')
    c.side = 1 - side
    return 'End ' + (c.side ? 'B' : 'A') + ' in the work cradle.'
  }
  if (key === 'stripper' && s === 1) {
    e.stage = 2
    e.split = 0
    return 'Jacket stripped · separate the four twisted pairs.'
  }
  if (kind === 'pair' && s === 2 && n >= 0 && n < 4) {
    if (e.split & (1 << n)) return fail('This pair is already separated.')
    e.split = (e.split || 0) | (1 << n)
    if (e.split === 15) {
      e.stage = 3
      e.slots = Array(8).fill(null)
      return 'Four pairs separated. Route all eight conductors.'
    }
    return 'Pair ' + (n + 1) + ' separated.'
  }
  if (kind === 'wire' && [3, 4].includes(s) && n >= 0 && n < 8) {
    const slots = [...slotsOf(e)],
      i = slots.indexOf(n),
      j = Number(site.name.split(':')[1])
    if (i === j) return ''
    if (i >= 0) slots[i] = slots[j]
    slots[j] = n
    e.slots = slots
    if (slots.every((x) => x !== null)) {
      e.wires = [...slots]
      e.stage = 4
    }
    return 'Conductor seated · channel ' + (j + 1)
  }
  if (key === 'cutter' && site.name === 'rework' && s >= 4) {
    if (c.docked?.some(Boolean)) return fail('Unplug the tester first.')
    e.stage = 1
    e.split = 0
    e.slots = null
    e.fault = 'None'
    e.inspected = false
    c.repair = null
    reset()
    return 'Damaged end removed. Strip a fresh length.'
  }
  if (key === 'cutter' && s === 4 && site.name === 'trim') {
    if (slotsOf(e).some((v) => v === null) || new Set(e.wires).size !== 8)
      return fail('A channel is empty.')
    e.stage = 5
    return 'Eight conductors trimmed square.'
  }
  if (key === 'plug' && s === 5) {
    e.stage = 6
    return 'All eight conductors inserted. Inspect through the clear housing.'
  }
  if (key === 'crimper' && [6, 7].includes(s)) {
    e.stage = 8
    e.inspected = true
    if (!e.wires.every((x, i) => x === reference(c, side)[i]))
      return fail('Crimp complete · pinout does not match the selected standard. Check with the tester.')
    return 'RJ45 contacts compressed.'
  }
  if (key === 'tester' && c.ends.every((end) => end.stage === 8) && !c.pad) {
    c.pad = true
    return 'Tester on pad. Plug both ends into the front sockets.'
  }
  if (kind === 'end' && c.pad && c.ends.every((end) => end.stage === 8) && [0, 1].includes(n)) {
    c.docked ??= [false, false]
    c.docked[n] = !c.docked[n]
    reset()
    if (!c.docked.every(Boolean))
      return c.docked[n] ? 'Plug seated. Waiting for the second plug.' : 'Disconnected from tester.'
    c.report = wireTest(c)
    c.result = c.report.map
    if (!c.report.pass) {
      c.repair = c.ends.findIndex(
        (end, n) => end.fault !== 'None' || end.wires.some((v, i) => v !== reference(c, n)[i]),
      )
      return fail('FAIL · ' + c.report.faults.join(' · '))
    }
    c.repair = null
    return 'PASS · All eight conductors verified. Lead available at the network bench.'
  }
  return fail('Tool or preparation mismatch · check the jacket, conductor channels and plug.')
}
function manipulateRoom(w, key, site, at, via, fail) {
  const r = w.room
  if (fixtures[key]) {
    if (site?.name === 'shelf') return roomAction(w, { op: 'store', id: key }, fail)
    const [x, , z] = site?.at || at
    return roomAction(w, { op: 'position', id: key, pos: [x, z] }, fail)
  }
  if (key.startsWith('connected:')) {
    const p = key.slice(10),
      lead = occupied(r, p)
    if (r.partial?.a === p) {
      r.partial = null
      return 'Loose cable returned to rack.'
    }
    if (!lead || r.partial) return fail('Pull the remaining plug free before unplugging another lead.')
    r.partial = { lead: lead.lead, a: p === lead.a ? lead.b : lead.a }
    return roomAction(w, { op: 'unplug', a: p }, fail)
  }
  if (key.startsWith('cord:')) {
    const kind = key.slice(5)
    if (r.partial && kind !== 'loose') return fail('A loose plug is already on the bench.')
    const p = site.name
    if (occupied(r, p) || r.partial?.a === p) return fail('Port in use.')
    if (!r.partial) {
      if (
        !['stock', 'custom'].includes(kind) ||
        (kind === 'custom' && (!r.custom || r.cables.some((c) => c.lead === 'custom')))
      )
        return fail('Lead unavailable.')
      r.partial = { a: p, lead: kind }
      return 'First plug seated. Grab the free end from the rack.'
    }
    const { a, lead } = r.partial
    const count = r.cables.length
    const result = roomAction(w, { op: 'connect', a, b: p, lead, via }, fail)
    if (r.cables.length !== count) r.partial = null
    return result
  }
  return fail('Select a physical device or connector.')
}
