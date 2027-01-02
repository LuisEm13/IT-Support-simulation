import { panelParts, contactAt } from './devices.js'
import { fit, specs } from './rig.js'
import { fixtures, owner, portList, socket } from './wiring.js'
export const fasteners = {
  panel: [
    [-5, 2.81, -3.12],
    [-5, 2.81, 3.12],
  ],
  board: [
    [-4.94, 0.462, -2.89],
    [2e-2, 0.462, 1.27],
    [-4.94, 0.462, 1.27],
    [0.02, 0.462, -2.89],
    [-2.46, 0.462, -2.89],
    [-2.46, 0.462, 1.27],
  ],
  cooler: [
    [-3.44, 1.87, -2.43],
    [-2.02, 1.87, -1.03],
    [-3.44, 1.87, -1.03],
    [-2.02, 1.87, -2.43],
  ],
  nvme: [[-2.08, 0.61, -0.22]],
  gpu: [
    [-4.59, 2.12, 0.32],
    [-4.59, 2.12, 0.76],
  ],
  psu: [
    [-4.8, 1.52, 1.75],
    [-2.72, 1.52, 3.17],
    [-4.8, 1.52, 3.17],
    [-2.72, 1.52, 1.75],
  ],
  ssd: [
    [0.83, 0.544, -2.67],
    [2.21, 0.544, -1.57],
  ],
  hdd: [
    [0.83, 0.789, -0.21],
    [2.21, 0.789, 0.89],
  ],
  fan: [
    [0.86, 0.481, 1.86],
    [2.24, 0.481, 3.24],
    [0.86, 0.481, 3.24],
    [2.24, 0.481, 1.86],
  ],
}

export const position = (id) => specs[id][2]
export const trayIds = [...fit, 'wrongCPU', 'ddr4']
export function bin(id) {
  const n = trayIds.indexOf(id)
  return [3.95 + (n % 3) * 1.64, 0.16, -3.41 + Math.floor(n / 3) * 1.14]
}
export const trayScale = {
  studs: 0.21,
  board: 0.21,
  cpu: 0.91,
  wrongCPU: 0.91,
  paste: 1,
  cooler: 0.54,
  ram1: 0.41,
  ram2: 0.41,
  ddr4: 0.41,
  nvme: 0.85,
  psu: 0.53,
  gpu: 0.321,
  ssd: 0.62,
  hdd: 0.42,
  fan: 0.59,
  atx: 0.62,
}
export const kit = {
  driver: [-6.16, 0.16, -0.91],
  tweezers: [-5.63, 0.032, -1.63],
  glass: [-7.57, 0.22, -2.53],
  sponge: [-7.59, 0.17, -0.65],
  ac: [-6.94, 0.25, 2.52],
  inlet: [-5.57, 0.88, 2.52],
  switch: [2.34, 2.75, 3.46],
  panel: [-1.24, 0.16, 4.37],
  studBin: bin('studs'),
  store: [5.59, 0.2, 0],
  socketClosed: [-2.07, 0.67, -1.31],
  socketOpen: [-2.07, 1.57, -2.24],
}
export const studSites = fasteners.board.map(([x, , z]) => [x, 0.2, z])
export const studStock = (i) => [
  bin('studs')[0] + ((i % 3) - 1) * 0.36,
  0.18,
  bin('studs')[2] + (Math.floor(i / 3) - 0.5) * 0.43,
]
export const studMask = (r) => r.studs ?? (r.installed.includes('studs') ? 63 : 0)
export const screwMask = (r, id) => r.fastened?.[id] ?? (1 << r.screws[id]) - 1
export function clip(id, n, open) {
  const [x, , z] = position(id)
  if (id === 'gpu') return [-1.15 + (open ? 0.43 : 0), 0.83, 1.29]
  return [x, 0.79, z + (n ? 1 : -1) * (open ? 1.43 : 1.12)]
}
export const clipCount = (id) => (id === 'gpu' ? 1 : ['ram1', 'ram2'].includes(id) ? 2 : 0)
export const unlocked = (r, id, n) => !!(r.released?.[id] & (1 << n))
export const toolPos = {
  Cat6: [-6.86, 0.11, 2.66],
  Cat5e: [-6.86, 0.11, -0.48],
  stripper: [-4.9, 0.17, -2.49],
  cutter: [-3.24, 0.17, -2.48],
  crimper: [3.35, 0.17, -2.52],
  tester: [6.53, 0.13, -2.32],
  plug: [3.55, 0.13, 2.51],
}
export const pinX = (i) => (i - 3.5) * 0.475
export const cord = {
  ruler: [1.94, 0.34, 1.02],
  cut: [-1.94, 0.35, 1.02],
  strip: [0, 0.37, 0.86],
  trim: [0, 0.38, -1.85],
  shell: [0, 0.44, -1.89],
  crimp: [0, 0.67, -1.92],
  spare: [3.57, 0.32, 0.43],
  jacket: [0, 0.31, 2.37],
  tester: [6.49, 0.11, 1.87],
  cutback: [0, 0.33, 1.37],
}
export const jack = (n) => [cord.tester[0] + (n ? 0.53 : -0.53), 0.39, cord.tester[2] + 1.47]
export function pin(i) {
  return [pinX(i), 0.33, -2.24]
}
export const pairBase = (i) => [(i - 1.5) * 0.67, 0.34, -0.67]
export const split = (i) => [(i - 1.5) * 1.07, 0.34, -1.24]
export const loose = (v) => [pinX(v), 0.34, -0.92]
export const activeEnd = (c) => c.side || 0
export const slotsOf = (e) => e.slots || (e.stage >= 3 ? [...e.wires] : Array(8).fill(null))
export function wireEnd(e, v) {
  const i = slotsOf(e).indexOf(v)
  return i === -1 ? loose(v) : [pinX(i), 0.34, e.stage >= 5 ? -2.11 : -2.45 - (v % 3) * 0.102]
}
export const donePlug = (c, n) => (c.docked?.[n] ? jack(n) : [2.51 + n * 1.52, 0.23, 2.37])
export const roomBin = (id) => [7.04, 0.12, -3.49 + Object.keys(fixtures).indexOf(id) * 1.15]
export const benchLead = (kind) => [-7.04, 0.22, kind === 'custom' ? 1.67 : -1.81]
export const looseLead = [-6.98, 0.22, 0.03]
export { socket }
export const distance = (a, b) => Math.hypot(...a.map((x, i) => x - b[i]))
export const mark = (name, at, radius = 0.37, motion = 'drop', label = name) => ({
  name,
  at,
  radius,
  motion,
  label,
})
export const inTray = ([x, , z]) => x > 3.16 && x < 8.11 && Math.abs(z) < 4.16
export const cables = ['eps', 'drive', 'sata', 'front', 'pcie', 'atx']
export function rigTargets(r, key) {
  const [kind, id, n] = key.split(':')
  if (kind === 'driver')
    return Object.entries(fasteners).flatMap(([id, list]) => {
      if (id === 'panel' ? !r.panel : r.panel || !r.installed.includes(id)) return []
      return list.map((at, i) =>
        mark(
          id + ':' + i,
          at,
          id === 'panel' ? 0.32 : 0.205,
          screwMask(r, id) & (1 << i) ? 'undo' : 'drive',
          specs[id][0] + ' · ' + (i + 1),
        ),
      )
    })
  if (kind === 'glass')
    return r.down
      ? r.tray.map((id) => mark(id, bin(id), 0.57, 'drop', specs[id][0]))
      : [mark('audit', [-1.18, 1.02, -0.03], 0.88, 'drop', 'Inspection')]
  if (kind === 'switch') return [mark('press', kit.switch, 0.38, 'press', 'Hold and push down')]
  if (kind === 'ac') return [mark('ac', r.ac ? kit.ac : kit.inlet, 0.58, 'drop', 'AC inlet')]
  if (kind === 'panel')
    return [
      mark(
        'panel',
        r.panel ? kit.panel : position('panel'),
        1.24,
        'drop',
        r.panel ? 'Panel rack' : 'Case rails',
      ),
    ]
  if (kind === 'lever')
    return [
      mark(
        'lever',
        r.socketOpen ? kit.socketClosed : kit.socketOpen,
        0.39,
        'drop',
        r.socketOpen ? 'Latch' : 'Lift',
      ),
    ]
  if (kind === 'clip') return [mark('release', clip(id, +n, true), 0.257, 'drop', 'Release')]
  if (kind === 'stud')
    return studSites.map((at, i) => mark('stud:' + i, at, 0.36, 'push', 'Standoff ' + (i + 1)))
  if (kind === 'usedStud') return [mark('tray', kit.studBin, 0.85, 'drop', 'Tray')]
  if (kind === 'sponge') return [mark('wipe', position('paste'), 0.36, 'swipe', 'Heat spreader')]
  if (r.installed.includes(key)) return [mark('tray', bin(key), 0.7, 'drop', 'Parts tray')]
  if (!specs[key]) return []
  const list =
    key.startsWith('ram') || key === 'ddr4'
      ? ['ram1', 'ram2']
      : cables.includes(key)
        ? cables
        : [key === 'wrongCPU' ? 'cpu' : key]
  return list.map((k) =>
    mark(
      k,
      position(k),
      k.startsWith('ram')
        ? 0.161
        : cables.includes(k)
          ? 0.265
          : ['board', 'panel', 'gpu'].includes(k)
            ? 0.61
            : 0.394,
      'push',
      specs[k][1],
    ),
  )
}
export function wireTargets(c, key) {
  const [kind, v] = key.split(':')
  if (kind === 'Cat6' || kind === 'Cat5e') return [mark('length', cord.ruler, 0.38, 'drop', '2 m')]
  if (kind === 'stripper') return [mark('strip', cord.strip, 0.42, 'strip', 'Jacket')]
  if (kind === 'cutter')
    return !c.cut
      ? [mark('cut', cord.cut, 0.388, 'push', 'Cut here')]
      : [
          mark('trim', cord.trim, 0.44, 'push', 'Trim'),
          mark('rework', cord.cutback, 0.31, 'push', 'Reterminate'),
        ]
  if (kind === 'pair') return [mark('pair', split(+v), 0.45, 'drop', 'Pair ' + (+v + 1))]
  if (kind === 'wire')
    return Array.from({ length: 8 }, (_, i) => mark('pin:' + i, pin(i), 0.233, 'drop', 'Pin ' + (i + 1)))
  if (kind === 'plug') return [mark('insert', cord.shell, 0.362, 'push', 'Insert')]
  if (kind === 'crimper') return [mark('crimp', cord.crimp, 0.47, 'push', 'Crimp')]
  if (kind === 'tester') return [mark('dock', cord.tester, 0.597, 'drop', 'Test pad')]
  if (kind === 'spare') return [mark('swapEnd', cord.jacket, 0.72, 'drop', 'Work cradle')]
  if (kind === 'end')
    return [
      c.docked?.[+v]
        ? mark('pull', [2.51 + +v * 1.52, 0.23, 2.37], 0.72, 'drop', 'Unplug')
        : mark('test', jack(+v), 0.385, 'push', +v ? 'Remote' : 'Master'),
    ]
  return []
}
export function roomTargets(r, key) {
  if (fixtures[key])
    return [
      ...Object.keys(fixtures).map((k) =>
        mark(k, [fixtures[k][1][0], 0.05, fixtures[k][1][1]], 0.64, 'drop', k),
      ),
      mark('shelf', roomBin(key), 0.8, 'drop', 'Shelf'),
    ]
  if (key.startsWith('connected:')) {
    const [x, y, z] = socket(r, key.slice(10))
    return [mark('out', [x, y, z + 0.83], 0.37, 'drop', 'Pull free')]
  }
  if (key.startsWith('cord:'))
    return [
      ...portList.filter((p) => r.placed[owner(p)]).map((p) => mark(p, socket(r, p), 0.269, 'push', p)),
    ]
  return []
}
export function contacts(w, key) {
  if (w.room && key.startsWith('lead:')) {
    const kind = key.split(':')[1]
    return Object.entries(panelParts).flatMap(([id, parts]) =>
      !w.room.placed[id]
        ? []
        : Object.entries(parts)
            .filter(([key, [name]]) => name === kind && !w.nodes[id].powerState?.[key])
            .map(([key]) =>
              mark(
                id + ':' + key,
                contactAt(w.room, id, key),
                0.26,
                'push',
                id + ' ' + (key === 'monitorAC' ? 'LCD AC' : kind),
              ),
            ),
    )
  }
  if (w.room && key.startsWith('jack:')) {
    const [, id, part] = key.split(':')
    const [x, y, z] = contactAt(w.room, id, part)
    return [mark('out', [x, y, z + 0.85], 0.38, 'drop', 'Pull free')]
  }
  return w.rig ? rigTargets(w.rig, key) : w.room ? roomTargets(w.room, key) : wireTargets(w.cable, key)
}
