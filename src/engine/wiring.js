import { linkUp } from './ios.js'
import { standards } from './catalog.js'
import { machine } from './network.js'
import { stageDevices, ipv4Ready, accessReady, proven, nextControl } from './devices.js'
export const tools = {
  Cat5e: 'Cat5e UTP',
  Cat6: 'Cat6 UTP',
  plug: 'RJ45 connector',
  stripper: 'Cable stripper',
  cutter: 'Flush cutter',
  crimper: 'RJ45 crimper',
  tester: 'Continuity tester',
  SW01: 'Ethernet switch',
  R01: 'Router',
  PP: 'Patch panel',
  jack: 'Keystone jack',
  WA: 'Wall outlet',
}
export const reference = (c, n) =>
  standards[n && c.type === 'Crossover' ? (c.standard === 'T568A' ? 'T568B' : 'T568A') : c.standard]
export function wireTest(c) {
  const [a, b] = c.ends
  const map = a.wires.map((wire, i) => {
    const j = b.wires.indexOf(wire)
    if ((a.fault === 'Open' && i === 2) || (b.fault === 'Open' && j === 2)) return 'Open'
    if ((a.fault === 'Short' && i < 2) || (b.fault === 'Short' && j < 2)) return 'Short'
    return j + 1
  })
  const faults = []
  for (const [n, end] of c.ends.entries()) {
    const expected = reference(c, n),
      bad = end.wires.map((v, i) => (v !== expected[i] ? i + 1 : 0)).filter(Boolean)
    const swapped = [
      [0, 1],
      [2, 5],
      [3, 4],
      [6, 7],
    ].some(([i, j]) => end.wires[i] === expected[j] && end.wires[j] === expected[i])
    if (bad.length)
      faults.push(
        (n ? 'B' : 'A') + ' · ' + (swapped ? 'Reversed pair' : 'Wrong order') + ' on ' + bad.join(', '),
      )
    if (end.fault !== 'None') faults.push((n ? 'B' : 'A') + ' · ' + end.fault + ' circuit')
  }
  return { map, faults, pass: !faults.length }
}
export const cableGoals = (w) => {
  const c = w.cable
  return [
    ['Choose the cable', !!c.category, 'Pull a length from either UTP coil to the 2 m stop.'],
    ['Measure and cut 2 m', c.cut, 'Place the cutter over the cut mark and squeeze by dragging down.'],
    ...c.ends.flatMap((end, n) => [
      [
        'Strip and untwist end ' + (n ? 'B' : 'A'),
        end.stage >= 3,
        'Drag the stripper onto the jacket. Pull up, then drag each pair out to its marked lane.',
      ],
      [
        'Align and trim end ' + (n ? 'B' : 'A'),
        end.stage >= 6,
        'Pull each tip into a numbered channel. Swap by dragging one onto another. Trim with the cutter.',
      ],
      [
        'Terminate end ' + (n ? 'B' : 'A'),
        end.stage === 8,
        'Push the plug over the wires. Seat the crimper and squeeze. Pull the spare end into the cradle.',
      ],
    ]),
    [
      'Verify continuity and pin order',
      c.report?.pass,
      'Move the tester to the pad and insert both ends. Cut back faulty ends to retry.',
    ],
  ]
}
export function terminate(w, p, fail) {
  const c = w.cable,
    side = c.ends[p.side],
    op = p.op
  if (op === 'standard' && !c.ends.some((e) => e.stage > 3)) {
    if (!Object.hasOwn(standards, p.standard) || !['Straight-through', 'Crossover'].includes(p.type))
      return fail('Unknown pinout.')
    Object.assign(c, { standard: p.standard, type: p.type })
    return ''
  }
  if (side && op === 'fault' && ['None', 'Open', 'Short'].includes(p.value)) {
    side.fault = p.value
    c.repair = null
    c.report = c.result = null
    return ''
  }
  return fail('This operation is unavailable at the current stage.')
}
export const fixtures = {
  SW01: ['Access switch', [-2.7, -1.85], 4, 3.3, 1.22],
  R01: ['Router', [1.25, -2.05], 1, 2.25, 1.4],
  DC01: ['File server', [4.26, -1.7], 1, 1.55, 2.35],
  PP: ['Patch panel', [-2.85, 0.3], 2, 2.86, 0.79],
  WA: ['Wall outlet', [-4, 2.32], 2, 1.42, 0.85],
  PC01: ['Desktop PC', [-0.87, 2.4], 1, 2.63, 1.54],
  LT01: ['Laptop', [2.7, 2.34], 1, 2.36, 1.5],
}
export const plan = [
  ['SW01:1', 'PP:1'],
  ['PP:2', 'WA:1'],
  ['WA:2', 'PC01:1'],
  ['SW01:2', 'LT01:1'],
  ['SW01:3', 'DC01:1'],
  ['SW01:4', 'R01:1'],
]
export const ends = (id) => Array.from({ length: fixtures[id][2] }, (_, i) => id + ':' + (i + 1))
export const portList = Object.keys(fixtures).flatMap(ends)
export const owner = (port) => port.split(':')[0]
export const label = (port) =>
  owner(port) + ' / ' + (owner(port) === 'SW01' ? 'Gi0/' : '') + port.split(':')[1]
export const occupied = (r, port) => r.cables.find((c) => c.a === port || c.b === port)
export const connected = (r, [a, b]) => {
  const c = occupied(r, a)
  return c && (c.a === b || c.b === b)
}
const passive = {
  'PP:1': 'PP:2',
  'PP:2': 'PP:1',
  'WA:1': 'WA:2',
  'WA:2': 'WA:1',
}
export function socket(r, port) {
  const id = owner(port),
    [x, z] = r.placed[id] || fixtures[id][1],
    [, , n, , depth] = fixtures[id]
  return [
    x + (id === 'PC01' ? 1.012 : (Number(port.split(':')[1]) - (n + 1) / 2) * 0.57),
    id === 'SW01' ? 0.325 : id === 'DC01' ? 0.3 : 0.22,
    z + depth / 2 + 0.18,
  ]
}
export function livePort(w, port) {
  if (passive[port]) return false
  const seen = new Set()
  let cursor = port
  while (cursor && !seen.has(cursor)) {
    seen.add(cursor)
    const c = occupied(w.room, cursor)
    if (!c) return false
    const peer = c.a === cursor ? c.b : c.a
    if (!passive[peer]) return owner(port) !== owner(peer) && linkUp(w, owner(port), owner(peer))
    cursor = passive[peer]
  }
  return false
}
// Route across the mat between the port boots. Edges grazing the expanded
// equipment footprints are allowed, edges through their interiors are not.
export function patchRoute(r, c, start = socket(r, c.a), end = socket(r, c.b)) {
  const obstacles = Object.entries(r.placed).map(([id, [x, z]]) => {
    const [, , , width, depth] = fixtures[id],
      u = width / 2 + 0.145,
      v = depth / 2 + 0.145
    return [x - u, x + u, z - v, z + v]
  })
  const corners = obstacles.flatMap(([a, b, c, d]) => [
    [a, c],
    [a, d],
    [b, c],
    [b, d],
  ])
  function clear([x, z], [u, v]) {
    return !obstacles.some(([l, h, t, b]) => {
      let lo = 0,
        hi = 1
      for (const [p, d, min, max] of [
        [x, u - x, l, h],
        [z, v - z, t, b],
      ]) {
        if (Math.abs(d) < 1e-8) {
          if (p <= min || p >= max) return false
          continue
        }
        const a = (min - p) / d,
          f = (max - p) / d
        lo = Math.max(lo, Math.min(a, f))
        hi = Math.min(hi, Math.max(a, f))
      }
      return lo + 1e-6 < hi
    })
  }
  function path(a, b) {
    if (clear(a, b)) return [a, b]
    const nodes = [a, b, ...corners],
      dist = nodes.map(() => Infinity),
      prev = [],
      done = new Set()
    dist[0] = 0
    for (;;) {
      let i = -1
      nodes.forEach((_, k) => {
        if (!done.has(k) && dist[k] < (i < 0 ? Infinity : dist[i])) i = k
      })
      if (i < 0) return null
      if (i === 1) break
      done.add(i)
      nodes.forEach(([x, z], k) => {
        const len = dist[i] + Math.hypot(x - nodes[i][0], z - nodes[i][1])
        if (len < dist[k] && clear(nodes[i], nodes[k])) {
          dist[k] = len
          prev[k] = i
        }
      })
    }
    const out = [b]
    for (let i = 1; i !== 0; i = prev[i]) out.unshift(nodes[prev[i]])
    return out
  }
  const a = [start[0], start[2] + 0.294],
    b = [end[0], end[2] + 0.294]
  const via = c.via === 'duct' ? [a, [a[0], 4.07], [b[0], 4.07], b] : [a, b]
  const line = [a]
  for (let i = 1; i < via.length; i++) {
    const leg = path(via[i - 1], via[i])
    if (!leg) return { points: [start, end], meters: Infinity }
    line.push(...leg.slice(1))
  }
  const points = [start]
  let meters = 0
  const add = (p) => {
    const v = points.at(-1),
      d = Math.hypot(...p.map((x, i) => v[i] - x))
    if (d > 0.001) {
      points.push(p)
      meters += d * 0.16
    }
  }
  line.forEach(([x, z], i) => {
    if (i) {
      const [u, v] = line[i - 1]
      for (const t of [0.08, 0.5, 0.92])
        add([u + (x - u) * t, t === 0.5 ? 0.085 : 0.113, v + (z - v) * t])
    }
    add([x, i === 0 ? start[1] : i === line.length - 1 ? end[1] : 0.125, z])
  })
  add(end)
  return { points, meters }
}
export function refreshLinks(w) {
  const r = w.room
  w.links = []
  w.nodes.SW01.portMap = {}
  // A patch field and a wall plate pass the copper path through without becoming network hops.
  for (const from of portList) {
    if (passive[from]) continue
    let cursor = from
    const visited = new Set()
    while (!visited.has(cursor)) {
      visited.add(cursor)
      const lead = occupied(r, cursor)
      if (!lead) break
      const other = lead.a === cursor ? lead.b : lead.a
      if (passive[other]) {
        cursor = passive[other]
        continue
      }
      const a = owner(from),
        b = owner(other)
      if (a !== b && !w.links.some((e) => e.includes(a) && e.includes(b))) w.links.push([a, b])
      if (a === 'SW01') w.nodes.SW01.portMap[b] = Number(from.split(':')[1])
      break
    }
  }
  r.test = null
}
export function prepareRoom(w) {
  w.nodes.LT01 = machine('LT01', 'Laptop', 102)
  delete w.nodes.PC02
  w.links = []
  w.nodes.SW01.portMap = {}
  w.room = { placed: {}, cables: [], test: null }
  stageDevices(w)
}
export function roomGoals(w) {
  const r = w.room,
    pc = w.nodes.PC01
  return [
    ...Object.entries(fixtures).map(([id, [name]]) => [
      'Position ' + name,
      !!r.placed[id],
      'Drag ' + id + ' from the right shelf to an empty mounting zone.',
    ]),
    ...plan.map((pair) => [
      pair.map(label).join(' → '),
      connected(r, pair),
      'Push the first plug from the left rack into a port. Drag the free plug into the other port.',
    ]),
    ['Configure PC01 IPv4', ipv4Ready(w), nextControl(w).text],
    ['Join VLAN 1', accessReady(w), nextControl(w).text],
    ['Test all four paths', proven(w), nextControl(w).text],
  ]
}
export function placeable(r, id, x, z) {
  const [, , , width, depth] = fixtures[id]
  if (!Number.isFinite(x + z) || Math.abs(x) + width / 2 > 5.55 || Math.abs(z) + depth / 2 > 3.6)
    return false
  return Object.entries(r.placed).every(
    ([key, [a, b]]) =>
      key === id ||
      Math.abs(x - a) > (width + fixtures[key][3]) / 2 + 0.04 ||
      Math.abs(z - b) > (depth + fixtures[key][4]) / 2 + 0.04,
  )
}
export function roomAction(w, p, fail) {
  const r = w.room,
    { op, id, a, b } = p
  if (op === 'position' && Object.hasOwn(fixtures, id)) {
    const [x, z] = p.pos
    if (ends(id).some((port) => occupied(r, port) || r.partial?.a === port))
      return fail('Unplug the equipment before moving it.')
    if (!placeable(r, id, x, z))
      return fail('Collision · keep the device inside the bench and clear of other equipment.')
    const next = { ...r, placed: { ...r.placed, [id]: [x, z] } }
    if (
      r.cables.some(
        (c) => patchRoute(next, c).meters > (c.lead === 'custom' ? r.custom?.length || 2 : 3),
      )
    )
      return fail('Equipment blocks an existing lead.')
    r.placed[id] = [x, z]
    return id + ' positioned.'
  }
  if (op === 'store' && r.placed[id]) {
    if (ends(id).some((port) => occupied(r, port) || r.partial?.a === port))
      return fail('Disconnect the patch leads first.')
    delete r.placed[id]
    return id + ' returned to the shelf.'
  }
  if (op === 'connect') {
    if (![a, b].every((port) => portList.includes(port) && r.placed[owner(port)]))
      return fail('Select mounted endpoints.')
    if (owner(a) === owner(b)) return fail('Loop detected on the same device.')
    if ([a, b].some((port) => occupied(r, port))) return fail('Port in use. Unplug its cable first.')
    if (
      p.lead === 'custom' &&
      (!r.custom ||
        r.custom.map?.length !== 8 ||
        new Set(r.custom.map).size !== 8 ||
        !r.custom.map.every((n) => Number.isInteger(n) && n >= 1 && n <= 8) ||
        r.cables.some((c) => c.lead === 'custom'))
    )
      return fail('No verified custom lead available.')
    const route = patchRoute(r, p)
    if (!Number.isFinite(route.meters))
      return fail('Blocked port. Leave room for the plug and strain relief.')
    if (route.meters > (p.lead === 'custom' ? r.custom.length || 2 : 3))
      return fail('Cable too short for this route. Check the distance and duct.')
    r.cables.push({
      a,
      b,
      lead: p.lead === 'custom' ? 'custom' : 'stock',
      via: p.via === 'duct' ? 'duct' : 'direct',
    })
    refreshLinks(w)
    if (!plan.some((pair) => pair.includes(a) && pair.includes(b)))
      return fail('Cable attached outside the patch schedule. Review the endpoint labels.')
    return label(a) + ' ↔ ' + label(b)
  }
  if (op === 'unplug' && occupied(r, a)) {
    r.cables = r.cables.filter((c) => c.a !== a && c.b !== a)
    refreshLinks(w)
    return 'Cable disconnected.'
  }
  return fail('Select a mounted device or connected port.')
}
