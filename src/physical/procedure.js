import { nextControl } from '../engine/devices.js'
import { nextPart, specs, screwCount } from '../engine/rig.js'
import { plan, connected, label, fixtures, reference, tools } from '../engine/wiring.js'
import { activeEnd, clipCount, unlocked, studMask, screwMask, slotsOf } from '../engine/mounts.js'
import { wireNames } from '../engine/catalog.js'
const cue = (key, target, text) => ({ key, target, text })
const firstBit = (mask) => Math.log2(mask & -mask)
function screw(r, id, undo) {
  const mask = screwMask(r, id),
    i = firstBit(undo ? mask : ((1 << screwCount(id)) - 1) ^ mask)
  return cue(
    'driver',
    id + ':' + i,
    'Bring the driver tip to a highlighted screw. Keep holding and slide ' +
      (undo ? 'left to loosen.' : 'right to tighten.'),
  )
}
export function taskFor(w) {
  const r = w.rig
  if (r) {
    const id = nextPart(r),
      down = r.down
    if ((down && r.live) || (!down && r.ac && !r.live))
      return cue('switch', 'press', 'Hold the case power switch. Drag down to press it.')
    if ((down && r.ac) || (!down && r.closed && !r.ac && r.screws.panel === 2))
      return cue(
        'ac',
        'ac',
        down
          ? 'Pull the mains plug left, away from the case.'
          : 'Drag the AC plug to the power inlet on the left.',
      )
    if (r.live)
      return cue(
        null,
        null,
        'Click the bench display. Press F2 during POST, check RAM and select the NVMe system drive.',
      )
    if (r.panel) {
      if (r.screws.panel !== (r.closed ? 2 : 0)) return screw(r, 'panel', !r.closed)
      return cue('panel', 'panel', 'Pull the cover down to the rack below the chassis.')
    }
    if (!id) {
      if (down) {
        const unchecked = r.tray.find((k) => !r.checked.includes(k))
        return unchecked
          ? cue(
              'glass',
              unchecked,
              'Drag the magnifier onto ' + specs[unchecked][0] + ' in the parts tray.',
            )
          : cue(null, null, 'All parts accounted for.')
      }
      return r.checkedBuild
        ? cue('panel', 'panel', 'Lift the parked cover onto the chassis rails.')
        : cue('glass', 'audit', 'Bring the magnifier over the center of the assembled PC.')
    }
    if (id === 'studs') {
      const mask = studMask(r)
      return down
        ? cue('usedStud:' + firstBit(mask), 'tray', 'Pull each brass standoff out into the parts tray.')
        : cue(
            'stud:' + firstBit(r.supply ?? 63),
            'stud:' + firstBit(63 ^ mask),
            'Drag one brass standoff onto a hole, then push down while holding. Fit all six.',
          )
    }
    const reseat = !down && r.installed.includes(id) && !!r.released?.[id]
    if (
      !reseat &&
      ((down && r.screws[id]) || (!down && r.installed.includes(id) && r.screws[id] < screwCount(id)))
    )
      return screw(r, id, down)
    if (id === 'cpu') {
      if (!r.socketOpen)
        return cue('lever', 'lever', 'Lift the amber CPU lever toward the top of the socket.')
      if (!down && r.installed.includes('cpu'))
        return cue('lever', 'lever', 'Drag the raised lever back down to lock the CPU.')
    }
    if (down || reseat) {
      for (let i = 0; i < clipCount(id); i++)
        if (!unlocked(r, id, i))
          return cue(
            'clip:' + id + ':' + i,
            'release',
            id === 'gpu'
              ? 'Slide the PCIe catch to the right.'
              : 'Pull the amber DIMM latch away from the memory stick.',
          )
      if (id === 'paste')
        return cue('sponge', 'wipe', 'Place the white cleaning pad on the CPU, then wipe right.')
      return cue(
        id,
        'tray',
        'Lift ' + specs[id][0] + ' from its connector and move it to the parts tray.',
      )
    }
    return cue(
      id,
      id,
      'Grab ' +
        specs[id][0] +
        '. ' +
        (id === 'cpu' ? 'Turn with Shift + R or the wheel until the gold marks align. ' : '') +
        'Align with ' +
        specs[id][1] +
        ' and push down.',
    )
  }
  if (w.room) {
    const id = Object.keys(fixtures).find((k) => !w.room.placed[k])
    if (id) return cue(id, id, 'Drag ' + id + ' from the right shelf onto its marked footprint.')
    const pair = plan.find((p) => !connected(w.room, p))
    if (!pair) return nextControl(w)
    const loose = w.room.partial,
      goal = loose ? plan.find((p) => p.includes(loose.a))?.find((p) => p !== loose.a) : pair[0]
    return cue(
      loose ? 'cord:loose' : 'cord:stock',
      goal,
      goal
        ? 'Grab the ' +
            (loose ? 'free' : 'first') +
            ' plug on the left, align with ' +
            label(goal) +
            ' and push down.'
        : 'Check the patch schedule.',
    )
  }
  const c = w.cable,
    n = activeEnd(c),
    end = c.ends[n],
    s = end.stage
  if (!c.category) return cue('Cat6', 'length', 'Pull the end of either UTP coil to the 2 m stop.')
  if (!c.cut)
    return cue('cutter', 'cut', 'Bring the cutter jaws to the 0 m line and squeeze by dragging down.')
  if (s === 1)
    return cue('stripper', 'strip', 'Place the stripper jaws on the jacket. Pull up while holding.')
  if (s === 2)
    return cue(
      'pair:' + firstBit(15 ^ (end.split || 0)),
      'pair',
      'Drag each twisted pair upward and outward to its own ring.',
    )
  if (s === 3 || s === 4) {
    const order = reference(c, n),
      slots = slotsOf(end),
      i = order.findIndex((v, j) => slots[j] !== v)
    if (i >= 0)
      return cue(
        'wire:' + order[i],
        'pin:' + i,
        'Route ' +
          wireNames[order[i]] +
          ' into pin ' +
          (i + 1) +
          '. Drag one seated wire onto another to swap them.',
      )
    return cue('cutter', 'trim', 'Bring the cutter to the trim line and squeeze down.')
  }
  if (s === 5)
    return cue('plug', 'insert', 'Slide the RJ45 housing over all eight conductors and push down.')
  if (s === 6 || s === 7)
    return cue('crimper', 'crimp', 'Place the crimper over the contacts and squeeze down.')
  if (c.ends[1 - n].stage !== 8)
    return cue('spare', 'swapEnd', 'Grab the spare end on the right and pull it to the center cradle.')
  if (!c.pad) return cue('tester', 'dock', 'Move the LAN tester down onto its pad.')
  if (c.repair === 0 || c.repair === 1) {
    const side = c.repair ? 'B' : 'A'
    const plug = c.docked.findIndex(Boolean)
    if (plug !== -1)
      return cue(
        'end:' + plug,
        'pull',
        'Pull the plugs out to the left before repairing end ' + side + '.',
      )
    if (c.repair !== n)
      return cue('spare', 'swapEnd', 'Pull the plug marked Rework ' + side + ' to the center cradle.')
    return cue(
      'cutter',
      'rework',
      'Use the cutter at the base of end ' + side + ' and squeeze down. Then strip a fresh length.',
    )
  }
  if (!c.docked?.every(Boolean))
    return cue(
      'end:' + (c.docked?.[0] ? 1 : 0),
      'test',
      'Insert A into Master and B into Remote. Press down to engage.',
    )
  return c.report?.pass
    ? cue(null, null, 'Continuity verified. Your lead is ready for the installation bench.')
    : cue('end:0', 'pull', 'Pull both plugs out to the left. Cut back a faulty end at its jacket.')
}
export function title(key) {
  if (!key) return ''
  const [kind, v] = key.split(':')
  if (kind === 'bolt') return specs[v][0] + ' · screw'
  if (kind === 'wire') return wireNames[v]
  if (['lead', 'panel', 'jack'].includes(kind) && key.includes(':'))
    return key.split(':').slice(1).join(' · ')
  if (kind === 'connected') return label(key.slice(10))
  if (kind === 'clip') return specs[v][0] + ' · retention clip'
  return (
    specs[key]?.[0] ||
    tools[key] ||
    fixtures[key]?.[0] ||
    {
      driver: 'Phillips screwdriver',
      tweezers: 'Precision tweezers',
      ac: 'AC plug',
      glass: 'Inspection lens',
      switch: 'Power switch',
      sponge: 'Cleaning pad',
      lever: 'Socket lever',
      pair: 'Twisted pair',
      stud: 'Brass standoff',
      usedStud: 'Brass standoff',
      spare: 'Other end',
      cord: 'Patch lead',
      end: 'RJ45 plug',
    }[kind] ||
    key
  )
}
