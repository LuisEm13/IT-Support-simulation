// Reproducible, original modular equipment. All dimensions in bench coordinates.
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js'
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import fs from 'node:fs'
globalThis.FileReader = class {
  async readAsArrayBuffer(b) {
    this.result = await b.arrayBuffer()
    this.onloadend()
  }
}
fs.mkdirSync('public/models', { recursive: true })
const steel = 0x8492a4,
  light = 0xd4dce2,
  silver = 0xa7b7c6,
  plastic = 0x303a46,
  black = 0x121924,
  pcb = 0x153644,
  deep = 0x0c1218,
  gold = 0xd69e3a,
  white = 0xe6ebee,
  green = 0x18785c,
  blue = 0x127bdb,
  red = 0xde4433,
  teal = 0x24cfba,
  orange = 0xf79325
const PI = Math.PI,
  tau = PI * 2
import { equipment, sizes } from '../src/engine/equipment.js'
import { fasteners, position, toolPos, socket } from '../src/engine/mounts.js'
import { specs, fit as buildOrder, take, equivalent } from '../src/engine/rig.js'
import { fixtures, ends } from '../src/engine/wiring.js'
const copper = 0xc67a45,
  glass = 0xabbfc8,
  clear = 0xc4e0ea
const surfaces = {
  alloy: [0.34, 0.74],
  gold: [0.23, 0.85],
  board: [0.4, 0.19],
  polymer: [0.53, 0.025],
  rubber: [0.84, 0.02],
  powder: [0.46, 0.35],
  glass: [0.18, 0.04, 0.21],
  clear: [0.17, 0, 0.43],
}
const manifest = {},
  files = new Map()
let batches = {},
  mode = '',
  pivots = {}
function moving(name, origin, make) {
  mode = name + '-'
  pivots[name] = origin
  make()
  mode = ''
}
function add(g, c, x, y, z, ry = 0, rx = 0, rz = 0) {
  g = g.index ? g.toNonIndexed() : g
  g.deleteAttribute('uv')
  g.rotateX(rx).rotateZ(rz).rotateY(ry).translate(x, y, z)
  const color = new T.Color(c),
    v = new Uint8Array(g.attributes.position.count * 3)
  for (let i = 0; i < v.length; i += 3) {
    v[i] = Math.round(color.r * 255)
    v[i + 1] = Math.round(color.g * 255)
    v[i + 2] = Math.round(color.b * 255)
  }
  g.setAttribute('color', new T.BufferAttribute(v, 3, true))
  const type =
    mode +
    (c === glass
      ? 'glass'
      : c === clear
        ? 'clear'
        : c === gold
          ? 'gold'
          : [steel, light, silver, copper].includes(c)
            ? 'alloy'
            : [green, pcb].includes(c)
              ? 'board'
              : c === plastic
                ? 'powder'
                : c === deep
                  ? 'rubber'
                  : 'polymer')
  ;(batches[type] ??= []).push(g)
}
const box = (c, x, y, z, w, h, d, ry = 0, r = 0) =>
  add(r ? new RoundedBoxGeometry(w, h, d, 1, r) : new T.BoxGeometry(w, h, d), c, x, y, z, ry)
const cyl = (c, x, y, z, r, h, n = 16, rx = 0) =>
  add(new T.CylinderGeometry(r, r, h, n), c, x, y, z, 0, rx)
const ring = (c, x, y, z, r, t, rx = PI / 2) => add(new T.TorusGeometry(r, t, 5, 32), c, x, y, z, 0, rx)
const tube = (c, r, ...pts) =>
  add(
    new T.TubeGeometry(new T.CatmullRomCurve3(pts.map((p) => new T.Vector3(...p))), 20, r, 7, false),
    c,
    0,
    0,
    0,
  )
const row = (n, f) => Array.from({ length: n }, (_, i) => f(i))
const screw = (x, y, z) => {
  cyl(silver, x, y, z, 0.065, 0.04, 10)
  box(deep, x, y + 0.021, z, 0.084, 0.004, 0.015)
  box(deep, x, y + 0.021, z, 0.015, 0.004, 0.084)
}
async function save(id) {
  const group = new T.Group()
  group.name = id
  let triangles = 0
  const materials = new Set()
  for (const [type, arr] of Object.entries(batches)) {
    const geometry = mergeVertices(mergeGeometries(arr))
    const [name, ...rest] = type.split('-'),
      surface = rest[0] || name
    const [roughness, metalness, opacity = 1] = surfaces[surface]
    materials.add(surface)
    const material = new T.MeshStandardMaterial({
      vertexColors: true,
      roughness,
      metalness,
      opacity,
      transparent: opacity < 1,
    })
    material.name = surface
    const mesh = new T.Mesh(geometry, material)
    if (rest.length) {
      mesh.position.fromArray(pivots[name])
      geometry.translate(...pivots[name].map((v) => -v))
    }
    mesh.name = name + '_' + surface
    if (
      !geometry.attributes.position.array.every(Number.isFinite) ||
      !geometry.attributes.normal.array.every(Number.isFinite)
    )
      throw Error(id + ' invalid vertex')
    triangles += geometry.index.count / 3
    group.add(mesh)
  }
  const data = Buffer.from(await new GLTFExporter().parseAsync(group, { binary: true }))
  const bounds = new T.Box3().setFromObject(group)
  const center = bounds.getCenter(new T.Vector3()).toArray()
  const fit = bounds.getSize(new T.Vector3()).toArray()
  if (
    !sizes[id] ||
    !triangles ||
    data.toString('ascii', 0, 4) !== 'glTF' ||
    data.readUInt32LE(8) !== data.length ||
    data.length > 2600000 ||
    !fit.every((v) => v > 0 && v < 12)
  )
    throw Error('Invalid asset ' + id)
  const doc = JSON.parse(data.toString('utf8', 20, 20 + data.readUInt32LE(12)))
  if (
    !doc.meshes.length ||
    doc.buffers[0].byteLength > data.length ||
    !doc.materials.every((m) => m.pbrMetallicRoughness)
  )
    throw Error('Invalid material or buffer ' + id)
  const connections = fixtures[id]
    ? ends(id).map((port) => ({ port, at: socket({ placed: {} }, port) }))
    : specs[id]
      ? [{ port: specs[id][1], at: position(id) }]
      : []
  manifest[id] = {
    ...equipment(id),
    path: 'models/' + id + '.glb',
    bytes: data.length,
    triangles,
    materials: [...materials],
    center,
    fit,
    collision: 'local AABB + mounts.js grips',
    connections,
    fasteners: fasteners[id] || [],
    grip: toolPos[id] || specs[id]?.[2] || center,
    animations: Object.keys(pivots),
    procedure: specs[id] ? 'rig.js / direct.js' : 'wiring.js / direct.js',
    lod: 'shared indexed mesh, optional print and shadow passes',
  }
  const entry = manifest[id]
  if (id === 'ram1') entry.variants = [{ ...equipment('ram2'), at: position('ram2') }]
  entry.bounds = { min: bounds.min.toArray(), max: bounds.max.toArray() }
  entry.interactionZone = fixtures[id]
    ? 'equipment footprint + front jack volumes'
    : specs[id]
      ? 'tray grip and keyed mount'
      : 'tool surface'
  entry.animatedBy =
    {
      panel: 'slide on rails',
      board: 'standoffs and retention',
      screw: 'driver stroke',
      plug: 'insertion',
      crimper: 'jaw stroke',
      tester: 'continuity scan',
      PC01: 'display',
      LT01: 'display',
      SW01: 'link per port',
    }[id] || 'held transform'
  const deps = (order) =>
    order.includes(id) ? order.slice(0, order.indexOf(id)).filter((k) => !equivalent(k, id)) : []
  entry.procedure = {
    installAfter: deps(buildOrder),
    removeAfter: deps(take),
    rules: specs[id] ? 'rig.js / direct.js' : 'wiring.js / direct.js',
  }
  entry.materialProperties = Object.fromEntries(
    [...materials].map((k) => [
      k,
      {
        roughness: surfaces[k][0],
        metalness: surfaces[k][1],
        opacity: surfaces[k][2] ?? 1,
      },
    ]),
  )
  const parsed = await new GLTFLoader().parseAsync(
    data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength),
    '',
  )
  if (!parsed.scene.getObjectByName(id) || new T.Box3().setFromObject(parsed.scene).isEmpty())
    throw Error('Unreadable GLB ' + id)
  files.set(id, data)
  batches = {}
  pivots = {}
}
function fan(x, y, z, r) {
  cyl(deep, x, y, z, r, 0.06, 32)
  ring(steel, x, y + 0.06, z, r * 0.96, 0.031)
  blades(x, y + 0.115, z, r, false)
  for (let i of [-1, 1])
    for (let j of [-1, 1])
      box(
        plastic,
        x + i * r * 0.57,
        y + 0.012,
        z + j * r * 0.57,
        r * 0.12,
        0.06,
        r * 0.83,
        i * j * 0.785,
      )
}
function blades(x, y, z, r, vertical, n = 0) {
  moving((vertical ? 'rotorZ' : 'rotorY') + n, [x, y, z], () => {
    row(9, (i) => {
      const shape = new T.Shape()
      shape.moveTo(0.12, 0.12)
      shape.bezierCurveTo(0.48, 0.29, 0.62, 0.54, 0.44, 0.78)
      shape.quadraticCurveTo(0.29, 0.92, 0.03, 0.91)
      shape.bezierCurveTo(0.17, 0.53, -0.04, 0.39, -0.095, 0.18)
      shape.closePath()
      const g = new T.ExtrudeGeometry(shape, {
        depth: 0.039,
        bevelEnabled: false,
        curveSegments: 5,
      })
      g.scale(r, r, r)
        .rotateY(0.31)
        .rotateZ((i * tau) / 9)
      if (!vertical) g.rotateX(-PI / 2)
      add(g, 0x434950, x, y, z)
    })
    const hub = (c, dist, radius, h) =>
      cyl(
        c,
        x,
        y + (vertical ? 0 : dist),
        z + (vertical ? dist : 0),
        radius * r,
        h,
        28,
        vertical ? PI / 2 : 0,
      )
    hub(black, 0, 0.305, 0.104)
    hub(steel, 0.055, 0.23, 0.01)
    hub(black, 0.066, 0.205, 0.014)
    hub(silver, 0.078, 0.063, 0.011)
  })
}
function jack(x, y, z, w = 0.41) {
  box(steel, x, y, z, w, 0.32, 0.22)
  box(deep, x, y, z + 0.04, w * 0.86, 0.233, 0.18)
  box(deep, x, y - 0.12, z + 0.08, 0.12, 0.043, 0.12)
  row(8, (i) => box(gold, x + (i - 3.5) * 0.036, y + 0.083, z + 0.133, 0.014, 0.042, 0.045))
}
const mounts = [
  [-2.48, -2.08],
  [0, -2.08],
  [2.48, -2.08],
  [-2.48, 2.08],
  [0, 2.08],
  [2.48, 2.08],
]
box(plastic, 0, 0.095, 0, 8.22, 0.19, 7.22, 0, 0.08)
for (const i of [-1, 1]) {
  box(black, 0, 1.37, i * 3.55, 8.22, 2.55, 0.09)
  box(steel, 0, 2.64, i * 3.55, 8.22, 0.05, 0.12)
  if (i < 0) box(black, -4.04, 1.37, 0, 0.13, 2.55, 7.15)
  else {
    for (const s of [-1, 1]) {
      box(plastic, 4.04, 1.37, 3.39 * s, 0.13, 2.55, 0.39)
      box(black, 4.04, 1.37 + s * 1.13, 0, 0.13, 0.31, 6.56)
    }
    row(17, (k) => box(black, 4.04, 0.4 + k * 0.12, 0, 0.09, 0.033, 6.56))
  }
  box(steel, i * 4.04, 2.64, 0, 0.15, 0.05, 7.21)
  row(4, (k) => box(plastic, i * 3.91, 0.35, -2.65 + k * 1.8, 0.1, 0.3, 1.2))
  row(2, (k) => box(plastic, i * 3.91, 1.4, k ? 3.41 : -3.41, 0.24, 2.48, 0.2))
}
row(23, (i) => box(plastic, 3.94, 1.52, -3.1 + i * 0.28, 0.13, 1.98, 0.11))
row(3, (i) => box(deep, 0.26, 0.202, -2.28 + i * 2, 0.48, 0.025, 1.05, 0, 0.04))
row(7, (i) => box(steel, -3.94, 0.68, 0.06 + i * 0.405, 0.1, 0.82, 0.24))
row(12, (i) => box(deep, 2.55, 0.21, -2.7 + i * 0.49, 1.74, 0.04, 0.137))
box(black, 0, 0.21, 1.55, 7.94, 0.04, 0.09)
row(2, (i) => {
  box(silver, 2.08 + i * 0.51, 2.675, 3.52, 0.41, 0.047, 0.16)
  box(deep, 2.08 + i * 0.51, 2.705, 3.52, 0.342, 0.024, 0.116)
  box(blue, 2.08 + i * 0.51, 2.72, 3.553, 0.29, 0.012, 0.042)
})
for (let i of [-1, 1]) {
  box(steel, 2.72 + i * 0.95, 0.24, -0.74, 0.067, 0.12, 4.86)
  row(3, (k) => {
    const z = -2.36 + k * 2.2
    box(0x4a5158, 1.61, 0.212, z, 0.4, 0.04, 1, 0, 0.02)
    box(deep, 1.61, 0.235, z, 0.34, 0.026, 0.89, 0, 0.012)
    box(black, 1.61, 0.251, z, 0.054, 0.01, 0.81)
    box(plastic, i * 1.82, 0.221, z, 2.92, 0.05, 0.071)
  })
}
for (const [x, z] of mounts) {
  cyl(steel, x - 1.26, 0.202, z - 0.81, 0.103, 0.023, 12)
  cyl(deep, x - 1.26, 0.219, z - 0.81, 0.052, 0.012, 10)
}
row(9, (k) => box(plastic, -4.114, 0.6 + k * 0.216, -1.5, 0.026, 0.089, 3.66))
row(10, (k) => box(steel, 3.89, 0.43 + k * 0.2, 0, 0.028, 0.018, 6.38))
cyl(steel, 3.55, 2.68, 3.46, 0.127, 0.046)
cyl(deep, 3.55, 2.71, 3.46, 0.082, 0.025)
await save('case')
box(glass, 0, 0.048, 0, 7.52, 0.06, 6.55)
for (const m of [-1, 1]) {
  box(black, m * 3.884, 0.07, 0, 0.371, 0.14, 7.13, 0, 0.03)
  box(plastic, 0, 0.072, m * 3.41, 7.47, 0.13, 0.316, 0, 0.027)
  box(steel, m * 3.725, 0.133, 0, 0.032, 0.022, 6.58)
  box(steel, 0, 0.132, m * 3.276, 7.48, 0.022, 0.025)
  row(26, (i) => box(deep, -3.5 + i * 0.139, 0.144, m * 3.421, 0.076, 0.014, 0.204, 0.18))
}
box(steel, 3.12, 0.15, 3.43, 1.1, 0.018, 0.265)
row(3, (i) => box(black, 2.74 + i * 0.119, 0.17, 3.43, 0.06, 0.02, 0.17, 0.32))
await save('panel')
mounts.forEach(([x, z]) => {
  cyl(gold, x, 0.077, z, 0.085, 0.15, 6)
  cyl(deep, x, 0.156, z, 0.035, 0.01)
})
await save('studs')
box(pcb, 0, 0.054, 0, 5.35, 0.108, 4.55)
row(32, (i) => {
  const x = -2.45 + i * 0.151
  box(0x42656a, x, 0.11, 1.4, 0.013, 0.008, 1.351)
  box(0x56817a, x - 0.16, 0.11, 1.31, 0.013, 0.008, 0.48, 0.77)
})
mounts.forEach(([x, z]) => {
  cyl(gold, x, 0.112, z, 0.09, 0.01)
  cyl(black, x, 0.12, z, 0.048, 0.01)
})
box(steel, -0.27, 0.139, -0.92, 1.06, 0.08, 1.12)
box(deep, -0.27, 0.18, -0.92, 0.894, 0.035, 0.91)
row(11, (i) =>
  row(11, (j) => box(gold, -0.6 + i * 0.066, 0.203, -1.25 + j * 0.066, 0.036, 0.012, 0.036)),
)
box(gold, -0.76, 0.195, -1.44, 0.102, 0.018, 0.102, PI / 4)
row(4, (i) => {
  const x = 1.195 + i * 0.23
  box(i % 2 ? steel : plastic, x, 0.2, -0.83, 0.175, 0.17, 2.26)
  box(deep, x, 0.29, -0.83, 0.074, 0.012, 2.09)
  box(gold, x, 0.3, -0.71, 0.073, 0.023, 0.11)
  for (const s of [-1, 1]) box(white, x, 0.269, -0.83 + s * 1.09, 0.165, 0.19, 0.112)
})
row(3, (i) => {
  const z = 1.35 + i * 0.284
  box(i ? plastic : silver, -0.24, 0.17, z, 2.87, 0.11, 0.18)
  box(deep, -0.24, 0.23, z, 2.59, 0.012, 0.066)
})
box(black, -0.33, 0.149, 0.59, 1.69, 0.06, 0.46)
box(steel, -1.11, 0.2, 0.59, 0.11, 0.103, 0.5)
row(6, (i) => {
  box([silver, steel][i % 2], -2.4, 0.39, -1.73 + i * 0.42, 0.54, 0.55, 0.38)
  box(deep, -2.61, 0.39, -1.73 + i * 0.42, 0.17, 0.16, 0.27)
})
row(12, (i) => {
  box(black, -1.79 + i * 0.232, 0.2, -1.83, 0.18, 0.17, 0.24)
  cyl(steel, -1.79 + i * 0.232, 0.2, -1.58, 0.072, 0.17, 10)
})
row(9, (i) => {
  box(steel, -1.52 + i * 0.057, 0.3, -0.873, 0.031, 0.38, 1.09)
  cyl(silver, -1.84, 0.21, -0.97 + i * 0.167, 0.067, 0.2, 10)
})
box(black, 2.47, 0.29, -0.91, 0.268, 0.36, 1.51)
row(12, (i) =>
  row(2, (j) => box(steel, 2.408 + j * 0.126, 0.479, -1.54 + i * 0.116, 0.077, 0.012, 0.08)),
)
box(black, -1.38, 0.23, -2.02, 0.59, 0.23, 0.238)
row(2, (i) => box(black, 2.53, 0.21, 1.45 + i * 0.24, 0.275, 0.18, 0.19))
box(steel, 1.58, 0.164, 1.33, 1.02, 0.1, 0.91)
row(8, (i) => box(plastic, 1.17 + i * 0.117, 0.23, 1.33, 0.052, 0.09, 0.844))
row(15, (i) => {
  box(gold, 1.68 + i * 0.06, 0.174, 2.04, 0.026, 0.134, 0.029)
  box(black, -0.94 + i * 0.137, 0.134, -0.14, 0.09, 0.044, 0.105)
})
// Battery, VRM packages, solder pads, fan header, I/O stack and silkscreen traces.
cyl(black, -2.04, 0.162, 0.895, 0.31, 0.119, 32)
cyl(silver, -2.04, 0.228, 0.895, 0.257, 0.035, 32)
ring(steel, -2.04, 0.25, 0.222 + 0.673, 0.219, 0.011)
for (let j = 0; j < 2; j++) box(steel, -2.04, 0.25, 0.895, 0.19, 0.009, 0.024, (j * PI) / 2)
row(13, (i) => {
  const x = -1.78 + i * 0.214
  box(plastic, x, 0.294, -1.83, 0.153, 0.025, 0.195)
  box(silver, x, 0.295, -1.572, 0.082, 0.01, 0.018)
  box(0x75a49a, x, 0.111, -1.225, 0.012, 0.007, 0.51)
  box(0x75a49a, x + 0.09, 0.111, -1.014, 0.011, 0.007, 0.249, 0.785)
  row(4, (k) => box(steel, x + k * 0.038, 0.114, -2.147, 0.022, 0.013, 0.072))
})
row(4, (j) => row(20, (k) => box(gold, 1.195 + j * 0.23, 0.304, -1.8 + k * 0.1, 0.032, 0.012, 0.019)))
row(6, (i) => {
  box(black, -2.676, 0.42, -1.73 + i * 0.42, 0.025, 0.305, 0.305)
  box(i < 3 ? blue : deep, -2.692, 0.45, -1.73 + i * 0.42, 0.024, 0.064, 0.247)
})
row(4, (k) => box(gold, 0.63 + k * 0.089, 0.221, 1.992, 0.038, 0.207, 0.038))
row(25, (i) => {
  box(steel, -2.2 + i * 0.18, 0.003, 0.47, 0.075, 0.016, 0.042)
  box(0x6f958c, -1.6 + i * 0.128, 0.111, 0.371, 0.01, 0.009, 0.381)
})
await save('board')
for (const id of ['cpu', 'wrongCPU']) {
  box(id === 'cpu' ? green : blue, 0, 0.029, 0, 0.882, 0.058, 0.892)
  box(light, 0, 0.09, 0, 0.746, 0.09, 0.742, 0, 0.042)
  row(3, (i) => box(steel, 0, 0.139, 0.04 + i * 0.047, 0.39, 0.008, 0.016))
  box(gold, -0.377, 0.067, -0.378, 0.089, 0.014, 0.089, PI / 4)
  row(17, (i) =>
    row(17, (j) => {
      if (Math.abs(i - 8) > 3 || Math.abs(j - 8) > 3)
        box(gold, (i - 8) * 0.048, -0.002, (j - 8) * 0.048, 0.034, 0.006, 0.034)
    }),
  )
  row(9, (i) =>
    box(black, -0.132 + (i % 3) * 0.13, -0.006, -0.094 + Math.floor(i / 3) * 0.094, 0.088, 0.017, 0.053),
  )
  for (const s of [-1, 1]) box(black, 0.427 * s, 0.061, id === 'cpu' ? 0.22 : -0.15, 0.031, 0.012, 0.074)
  await save(id)
}
cyl(0xc1c3c9, 0, 0.025, 0, 0.1, 0.045)
await save('paste')
box(steel, 0, 0.17, 0, 1.37, 0.22, 1.41)
row(16, (i) => box(silver, -0.67 + i * 0.089, 0.527, 0, 0.044, 0.58, 1.37))
for (const a of [-1, 1])
  for (const b of [-1, 1]) {
    cyl(gold, a * 0.56, 0.51, b * 0.49, 0.054, 0.83)
    screw(0.74 * a, 0.3, b * 0.74)
  }
box(black, 0, 0.87, 0, 1.64, 0.17, 1.64, 0, 0.061)
fan(0, 0.972, 0, 0.77)
tube(black, 0.028, [0.58, 0.8, -0.49], [1, 0.56, -0.41], [1.03, -0.1, -0.87])
await save('cooler')
for (const id of ['ram1', 'ddr4']) {
  const notch = id === 'ram1' ? 0.116 : -0.086
  for (const sign of [-1, 1]) {
    const len = 1.04 - sign * notch - 0.036
    box(green, 0, 0.099, notch + sign * (len / 2 + 0.036), 0.079, 0.2, len)
    row(32, (i) =>
      box(gold, 0, 0.055, notch + sign * (0.036 + (len * (i + 0.5)) / 32), 0.087, 0.11, 0.022),
    )
  }
  box(black, 0, 0.37, 0, 0.132, 0.51, 2.161)
  row(9, (i) => box(plastic, 0, 0.508, -0.93 + i * 0.231, 0.169, 0.377, 0.18))
  box(id === 'ram1' ? teal : red, 0, 0.692, 0, 0.155, 0.07, 2.136)
  await save(id)
}
box(green, 0, 0.032, 0, 1.55, 0.06, 0.408)
row(3, (i) => box(black, -0.465 + i * 0.434, 0.096, 0, 0.394, 0.07, 0.329))
box(white, 0.22, 0.134, 0, 0.67, 0.01, 0.27)
ring(gold, 0.712, 0.071, 0, 0.061, 0.016)
row(12, (i) => {
  if (i !== 3) box(gold, -0.754, 0.063, -0.175 + i * 0.032, 0.073, 0.008, 0.021)
})
row(7, (i) => box(black, 0.015 + i * 0.036, 0.143, 0, 0.014, 0.01, 0.14))
await save('nvme')
box(black, 0, 0.666, 0, 2.37, 1.32, 1.765, 0, 0.054)
fan(0, 1.33, 0, 0.775)
row(9, (i) => box(steel, -0.771 + i * 0.194, 1.57, 0, 0.019, 0.028, 1.486))
box(silver, 0.01, 0.647, 0.891, 1.73, 0.67, 0.017)
row(7, (i) => box(black, -0.31, 0.505 + i * 0.055, 0.901, 0.817, 0.022, 0.01))
row(6, (i) => ring(steel, 0, 1.583, 0, 0.202 + i * 0.112, 0.015))
box(plastic, 0, 0.64, -0.89, 2.19, 1.06, 0.022)
box(deep, -0.271, 0.59, -0.921, 0.697, 0.46, 0.072)
row(3, (i) => box(steel, -0.47 + i * 0.2, 0.56 + (i % 2) * 0.09, -0.97, 0.055, 0.119, 0.048))
box(black, 0.588, 0.61, -0.939, 0.29, 0.413, 0.101)
row(15, (i) => box(deep, 1.182, 0.645, -0.71 + i * 0.1, 0.026, 0.84, 0.045))
await save('psu')
box(pcb, 0, 0.753, 0, 4.5, 1.43, 0.109)
box(gold, -0.721, 0.122, 0, 2.517, 0.188, 0.1)
box(black, 0, 0.85, 0.25, 4.57, 1.36, 0.48, 0, 0.05)
box(steel, -2.28, 0.811, 0, 0.111, 1.614, 0.724)
row(3, (i) => {
  const x = -1.41 + i * 1.407
  cyl(deep, x, 0.86, 0.508, 0.64, 0.087, 25, PI / 2)
  ring(steel, x, 0.86, 0.553, 0.613, 0.018, 0)
  blades(x, 0.86, 0.587, 0.61, true, i)
})
box(teal, -0.19, 1.536, 0.237, 3.13, 0.022, 0.068)
row(46, (i) => box(steel, -2.04 + i * 0.089, 1.46, 0.19, 0.025, 0.105, 0.369))
row(2, (i) =>
  tube(
    copper,
    0.032,
    [-2.07, 1.24, 0.34],
    [-1.92, 1.48, 0.326 + i * 0.09],
    [1.84, 1.48, 0.326 + i * 0.09],
    [2.16, 1.26, 0.32],
  ),
)
row(4, (i) => {
  box(deep, -2.347, 0.352 + i * 0.326, 0.094, 0.034, 0.195, 0.417)
  box(steel, -2.37, 0.352 + i * 0.326, 0.094, 0.023, 0.039, 0.309)
})
row(53, (i) => box(black, -1.956 + i * 0.047, 0.124, 0.052, 0.008, 0.184, 0.011))
box(black, 1.669, 1.505, 0.07, 0.49, 0.122, 0.24)
row(8, (i) => box(steel, 1.482 + (i % 4) * 0.123, 1.572, Math.floor(i / 4) * 0.113, 0.059, 0.014, 0.06))
await save('gpu')
for (const id of ['ssd', 'hdd']) {
  const h = id === 'ssd' ? 0.232 : 0.49
  box(black, 0, h / 2, 0, 1.74, h, id === 'ssd' ? 1.37 : 2.106, 0, 0.057)
  if (id === 'hdd') {
    box(silver, 0, h, 0, 1.69, 0.057, 2, 0, 0.027)
    cyl(steel, 0, h + 0.04, 0, 0.727, 0.04, 26)
  }
  box(white, 0, h + 0.074, 0, 1.24, 0.022, 0.798)
  box(blue, 0, h + 0.095, -0.246, 1.24, 0.018, 0.183)
  row(18, (i) => box(black, -0.47 + i * 0.035, h + 0.097, 0.177, 0.013 + (i % 3) * 0.007, 0.013, 0.184))
  for (const a of [-1, 1]) for (const b of [-1, 1]) screw(a * 0.692, h + 0.054, b * 0.55)
  const depth = id === 'ssd' ? 0.69 : 1.06
  box(deep, 0, 0.112, depth, 1.44, 0.17, 0.052)
  row(22, (i) =>
    box(gold, -0.65 + i * 0.052 + (i > 6 ? 0.172 : 0), 0.126, depth + 0.029, 0.035, 0.027, 0.025),
  )
  await save(id)
}
box(black, 0, 0.075, 0, 1.59, 0.15, 1.59, 0, 0.066)
fan(0, 0.148, 0, 0.728)
for (const a of [-1, 1]) for (const b of [-1, 1]) screw(a * 0.697, 0.17, b * 0.697)
await save('fan')
for (const id of ['sata', 'front', 'drive', 'atx', 'eps', 'pcie']) {
  const n = { atx: 12, eps: 4, pcie: 4, front: 5, sata: 3, drive: 6 }[id]
  box(black, 0, 0.162, 0, 0.326, 0.324, 0.111 * n, 0, 0.017)
  const pins = { drive: 15, sata: 7, front: 9 }[id]
  if (pins) {
    row(pins, (i) =>
      box(
        gold,
        0,
        -0.005,
        (i - (pins - 1) * 0.5) * ((0.109 * n) / pins),
        0.11,
        0.012,
        (0.067 * n) / pins,
      ),
    )
    box(deep, 0.105, -0.004, (0.111 * n) / 2 - 0.04, 0.065, 0.022, 0.038)
  } else {
    row(n, (i) =>
      row(2, (j) => {
        const z = (i - (n - 1) / 2) * 0.11
        box(plastic, (j - 0.5) * 0.144, -0.032, z, 0.11, 0.072, 0.089)
        cyl(
          gold,
          (j - 0.5) * 0.144,
          -0.071,
          z,
          0.03,
          0.017,
          (j + i + (id === 'eps' ? 0 : 1)) % 2 ? 6 : 4,
        )
      }),
    )
  }
  row(n, (i) => box(steel, 0, 0.322, (i - (n - 1) / 2) * 0.107, 0.18, 0.016, 0.051))
  box(plastic, -0.19, 0.125, 0, 0.105, 0.205, 0.21)
  await save(id)
}
cyl(steel, 0, -0.05, 0, 0.029, 0.105, 10)
row(4, (i) => cyl(silver, 0, -0.084 + i * 0.024, 0, 0.037, 0.012, 10))
screw(0, 0.009, 0)
await save('screw')

for (const id of ['Cat5e', 'Cat6']) {
  const c = id === 'Cat6' ? blue : 0x98b7c9
  row(5, (i) => ring(c, 0, 0.073 + i * 0.13, 0, 0.87, 0.07))
  tube(c, 0.067, [0.78, 0.11, -0.35], [0.99, 0.122, 0.29], [1.29, 0.116, 0.99], [1.66, 0.122, 1.05])
  box(plastic, 0, 0.351, 0.869, 0.323, 0.74, 0.19)
  await save(id)
}
for (const id of ['stripper', 'cutter', 'crimper']) {
  const big = id === 'crimper',
    c = big ? blue : id === 'stripper' ? orange : red
  for (const s of [-1, 1]) {
    box(steel, s * 0.155, 0.14, 0.46, 0.196, 0.126, 1.56, -0.183 * s)
    box(c, s * 0.316, 0.15, 1.04, 0.306, 0.265, 1.51, 0.18 * s, 0.099)
    box(plastic, s * 0.383, 0.155, 1.451, 0.311, 0.273, 0.455, 0.18 * s, 0.058)
    box(black, s * 0.174, 0.17, -0.42, 0.308, 0.221, 0.96, -0.213 * s, 0.048)
    box(silver, s * 0.095, 0.195, -0.72, 0.116, 0.206, 0.602, -0.213 * s)
  }
  cyl(silver, 0, 0.284, 0, 0.142, 0.088)
  if (big) {
    box(black, 0, 0.165, -0.69, 1.123, 0.307, 1.164, 0, 0.079)
    row(2, (i) => {
      box(steel, -0.266 + i * 0.509, 0.33, -0.84, 0.449, 0.056, 0.48)
      box(deep, -0.266 + i * 0.509, 0.366, -0.84, 0.314, 0.014, 0.354)
    })
    row(8, (i) => box(gold, -0.399 + i * 0.038, 0.394, -0.933, 0.019, 0.039, 0.117))
  }
  if (id === 'stripper') {
    ring(orange, 0, 0.214, -0.76, 0.473, 0.11)
    cyl(deep, 0, 0.231, -0.76, 0.326, 0.024)
  }
  for (let s of [-1, 1])
    row(6, (i) =>
      box(black, s * (0.263 + i * 0.022), 0.282, 0.757 + i * 0.129, 0.289, 0.035, 0.028, 0.18 * s),
    )
  screw(0, 0.334, 0)
  await save(id)
}
box(0xc4e0ea, 0, 0.219, 0, 1.115, 0.41, 1.54, 0, 0.051)
row(8, (i) => {
  box(gold, -0.454 + i * 0.129, 0.444, -0.347, 0.073, 0.08, 0.659)
  box(steel, -0.454 + i * 0.129, 0.445, 0.267, 0.013, 0.03, 0.524)
})
box(white, 0, 0.106, 0.974, 0.336, 0.123, 0.648)
row(7, (i) => box(clear, -0.39 + i * 0.13, 0.237, -0.076, 0.028, 0.406, 1.31))
box(clear, 0, 0.442, 0.608, 0.98, 0.093, 0.139)
add(new T.BoxGeometry(0.307, 0.071, 1.22), clear, 0, -0.018, 0.304, 0, 0.224)
await save('plug')
for (const s of [-1, 1]) {
  const x = s * 0.53
  box(black, x, 0.244, 0, 0.998, 0.48, 2.7, 0, 0.091)
  box(light, x, 0.455, 0, 0.958, 0.205, 2.646, 0, 0.091)
  box(0x105551, x, 0.569, 0, 0.765, 0.045, 1.867, 0, 0.02)
  row(8, (i) => {
    cyl(black, x, 0.61, -0.782 + i * 0.22, 0.082, 0.053)
    cyl(0x669663, x, 0.641, -0.782 + i * 0.22, 0.057, 0.03)
  })
  jack(x, 0.243, 1.333)
}
await save('tester')
for (const [id, width, height, depth, n, body] of [
  ['SW01', 3.3, 0.6, 1.22, 4, 0x245779],
  ['PP', 2.86, 0.43, 0.79, 2, plastic],
  ['WA', 1.42, 0.38, 0.85, 2, white],
  ['R01', 2.25, 0.43, 1.4, 1, 0x354150],
  ['jack', 0.7, 0.55, 0.738, 1, light],
]) {
  box(body, 0, height / 2, 0, width, height, depth, 0, 0.045)
  row(n, (i) => jack((i - (n - 1) / 2) * 0.57, height * 0.52, depth / 2))
  if (['R01', 'SW01'].includes(id)) {
    row(14, (i) => box(black, -width * 0.34 + i * 0.084, height, 0, 0.034, 0.014, 0.63))
    for (const s of [-1, 1]) {
      cyl(deep, s * width * 0.41, height * 0.56, depth * 0.51, 0.046, 0.046, 10, PI / 2)
      if (id === 'R01') {
        cyl(black, s * 0.881, 1.042, -0.5, 0.052, 1.65)
        cyl(plastic, s * 0.881, 0.54, -0.5, 0.082, 0.478)
      }
    }
  }
  if (id === 'SW01' || id === 'PP')
    for (let s of [-1, 1]) {
      box(steel, s * (width / 2 + 0.077), height / 2, depth * 0.41, 0.177, height, 0.085)
      for (let j of [-1, 1])
        cyl(
          deep,
          s * (width / 2 + 0.075),
          height * (0.5 + j * 0.256),
          depth * 0.41 + 0.051,
          0.043,
          0.028,
          10,
          PI / 2,
        )
    }
  if (id !== 'jack')
    for (let s of [-1, 1])
      for (let j of [-1, 1]) screw(s * (width * 0.5 - 0.137), height + 0.008, j * (depth * 0.5 - 0.106))
  await save(id)
}
box(plastic, 0, 1.465, 0, 1.55, 2.93, 2.35, 0, 0.054)
box(black, 0, 1.46, 1.19, 1.444, 2.779, 0.093)
row(26, (i) => box(steel, -0.111, 0.75 + i * 0.074, 1.247, 1.005, 0.021, 0.029))
row(5, (i) => cyl(deep, 0.551, 2.47 - i * 0.145, 1.252, 0.039, 0.045, 10, PI / 2))
jack(0, 0.28, 1.277)
await save('DC01')
for (const id of ['PC01', 'LT01']) {
  const desktop = id === 'PC01',
    y = desktop ? 1.525 : 0.851
  box(plastic, 0, y, -0.48, 2.238, 1.42, 0.091, 0, 0.033)
  box(deep, 0, y, -0.429, 2.128, 1.269, 0.019)
  cyl(deep, 0, y + 0.664, -0.424, 0.021, 0.02, 10, PI / 2)
  if (!desktop) {
    for (const s of [-1, 1]) {
      add(new T.CylinderGeometry(0.063, 0.063, 0.34, 14), black, 0.81 * s, 0.146, -0.47, 0, 0, PI / 2)
      box(deep, s * 1.18, 0.086, -0.12, 0.021, 0.058, 0.201)
    }
    box(plastic, 0, 0.161, 0.529, 0.683, 0.028, 0.379, 0, 0.011)
  }
  if (desktop) {
    box(black, 0, 0.49, -0.548, 0.25, 0.93, 0.19)
    box(steel, 0, 0.064, -0.512, 0.86, 0.118, 0.52)
    box(black, 1.012, 0.421, 0.264, 0.5, 0.842, 0.976, 0, 0.052)
    box(steel, 1.012, 0.61, 0.761, 0.391, 0.046, 0.044)
  } else box(steel, 0, 0.078, 0.089, 2.36, 0.153, 1.357, 0, 0.048)
  box(
    plastic,
    desktop ? -0.311 : 0,
    0.147,
    desktop ? 0.343 : 0.024,
    1.631,
    0.11,
    desktop ? 0.67 : 0.513,
    0,
    0.042,
  )
  row(5, (i) =>
    row(14, (j) =>
      box(
        black,
        (desktop ? -1.031 : -0.74) + j * 0.112,
        0.211,
        desktop ? 0.104 + i * 0.121 : -0.184 + i * 0.101,
        0.101,
        0.042,
        0.099,
      ),
    ),
  )
  jack(desktop ? 1.012 : 0, 0.175, 0.75)
  await save(id)
}
box(steel, 0, 0.235, -0.375, 0.11, 0.091, 2.73, 0, 0.027)
box(blue, 0, 0.254, 1.14, 0.565, 0.54, 1.91, 0, 0.205)
row(4, (i) => box(plastic, 0, 0.254, 0.51 + i * 0.32, 0.586, 0.551, 0.219, 0, 0.107))
box(black, 0, 0.224, -1.75, 0.105, 0.097, 0.245)
box(black, 0, 0.239, 2.017, 0.46, 0.421, 0.193, 0, 0.086)
await save('driver')
for (const s of [-1, 1]) {
  box(black, s * 0.086, 0.145, 0.478, 0.132, 0.234, 1.531, -s * 0.04, 0.057)
  box(steel, s * 0.127, 0.144, -0.761, 0.047, 0.11, 1.12, -s * 0.04)
}
await save('tweezers')
for (const id of Object.keys(sizes)) if (id !== 'ram2' && !files.has(id)) throw Error('Missing ' + id)
for (const [id, data] of files) fs.writeFileSync('public/models/' + id + '.glb', data)
fs.writeFileSync('public/models/manifest.json', JSON.stringify(manifest, null, 2) + '\n')
fs.writeFileSync(
  'src/physical/bounds.js',
  '// Generated by npm run models. Local center and extent.\nexport default ' +
    JSON.stringify(
      Object.fromEntries(
        Object.entries(manifest).map(([id, m]) => [
          id,
          [...m.center, ...m.fit].map((v) => +v.toFixed(4)),
        ]),
      ),
    ) +
    '\n',
)
console.log('Validated and built', files.size, 'models')
