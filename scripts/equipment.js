// Reproducible, original low-poly equipment. All dimensions in bench coordinates.
import * as T from 'three'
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
let batches = {}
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
  const type = [gold, steel, light, silver].includes(c) ? 'metal' : 'body'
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
  for (const [type, arr] of Object.entries(batches)) {
    const geometry = mergeVertices(mergeGeometries(arr))
    const metal = type === 'metal'
    const mesh = new T.Mesh(
      geometry,
      new T.MeshStandardMaterial({
        vertexColors: true,
        roughness: metal ? 0.36 : 0.62,
        metalness: metal ? 0.55 : 0.09,
      }),
    )
    group.add(mesh)
  }
  const data = await new GLTFExporter().parseAsync(group, { binary: true })
  fs.writeFileSync('public/models/' + id + '.glb', Buffer.from(data))
  batches = {}
}
function fan(x, y, z, r) {
  cyl(deep, x, y, z, r, 0.06, 32)
  ring(steel, x, y + 0.06, z, r * 0.96, 0.031)
  row(11, (i) => {
    const a = (i * tau) / 11
    const g = new T.BoxGeometry(r * 0.29, 0.08, r * 0.61)
    g.rotateZ(0.38)
    add(g, plastic, x + Math.sin(a) * r * 0.554, y + 0.09, z + Math.cos(a) * r * 0.554, a + 0.42)
  })
  cyl(black, x, y + 0.14, z, r * 0.32, 0.13, 24)
  cyl(steel, x, y + 0.212, z, r * 0.2, 0.014)
  cyl(black, x, y + 0.225, z, r * 0.155, 0.014)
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
  box(black, i * 4.04, 1.37, 0, 0.13, 2.55, 7.15)
  box(steel, i * 4.04, 2.64, 0, 0.15, 0.05, 7.21)
  row(4, (k) => box(plastic, i * 3.91, 0.35, -2.65 + k * 1.8, 0.1, 0.3, 1.2))
  row(2, (k) => box(plastic, i * 3.91, 1.4, k ? 3.41 : -3.41, 0.24, 2.48, 0.2))
}
row(23, (i) => box(plastic, 3.94, 1.52, -3.1 + i * 0.28, 0.13, 1.98, 0.11))
row(3, (i) => box(deep, 0.26, 0.202, -2.28 + i * 2, 0.48, 0.025, 1.05, 0, 0.04))
row(7, (i) => box(steel, -3.94, 0.68, 0.06 + i * 0.405, 0.1, 0.82, 0.24))
row(12, (i) => box(deep, 2.55, 0.21, -2.7 + i * 0.49, 1.74, 0.04, 0.137))
box(black, 0, 0.21, 1.55, 7.94, 0.04, 0.09)
row(4, (i) => box(black, 2.7, 2.67, 3.48, 0.18, 0.03, 0.08))
cyl(steel, 3.55, 2.68, 3.46, 0.127, 0.046)
cyl(teal, 3.55, 2.71, 3.46, 0.082, 0.025)
await save('case')
box(plastic, 0, 0.045, 0, 8.13, 0.09, 7.13, 0, 0.044)
for (const m of [-1, 1]) box(black, m * 3.97, 0.1, 0, 0.13, 0.12, 7.1)
row(20, (i) => {
  row(2, (j) => box(deep, -3.35 + i * 0.145, 0.096, -2.34 + j * 1.06, 0.072, 0.018, 0.88))
})
box(steel, 3.12, 0.103, 2.95, 1.1, 0.018, 0.265)
row(3, (i) => box(black, 2.74 + i * 0.119, 0.12, 2.95, 0.06, 0.02, 0.17, 0.32))
await save('panel')
mounts.forEach(([x, z]) => {
  cyl(gold, x, 0.077, z, 0.085, 0.15, 6)
  cyl(deep, x, 0.156, z, 0.035, 0.01)
})
await save('studs')
box(pcb, 0, 0.054, 0, 5.35, 0.108, 4.55)
row(32, (i) => {
  const x = -2.45 + i * 0.151
  box(0x416367, x, 0.11, 1.4, 0.013, 0.008, 1.351)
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
await save('board')
for (const id of ['cpu', 'wrongCPU']) {
  box(id === 'cpu' ? green : blue, 0, 0.029, 0, 0.882, 0.058, 0.892)
  box(light, 0, 0.09, 0, 0.746, 0.09, 0.742, 0, 0.042)
  row(3, (i) => box(steel, 0, 0.139, 0.04 + i * 0.047, 0.39, 0.008, 0.016))
  box(gold, -0.377, 0.067, -0.378, 0.089, 0.014, 0.089, PI / 4)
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
  box(gold, 0, 0.099, 0, 0.084, 0.2, 2.085)
  box(black, 0, 0.37, 0, 0.132, 0.51, 2.161)
  row(9, (i) => box(plastic, 0, 0.508, -0.93 + i * 0.231, 0.169, 0.377, 0.18))
  box(id === 'ram1' ? teal : red, 0, 0.692, 0, 0.155, 0.07, 2.136)
  await save(id)
}
box(green, 0, 0.032, 0, 1.55, 0.06, 0.408)
row(3, (i) => box(black, -0.465 + i * 0.434, 0.096, 0, 0.394, 0.07, 0.329))
box(white, 0.22, 0.134, 0, 0.67, 0.01, 0.27)
screw(0.71, 0.105, 0)
row(7, (i) => box(black, 0.015 + i * 0.036, 0.143, 0, 0.014, 0.01, 0.14))
await save('nvme')
box(black, 0, 0.666, 0, 2.37, 1.32, 1.765, 0, 0.054)
fan(0, 1.33, 0, 0.775)
row(9, (i) => box(steel, -0.771 + i * 0.194, 1.57, 0, 0.019, 0.028, 1.486))
box(silver, 0.01, 0.647, 0.891, 1.73, 0.67, 0.017)
row(7, (i) => box(black, -0.31, 0.505 + i * 0.055, 0.901, 0.817, 0.022, 0.01))
await save('psu')
box(pcb, 0, 0.753, 0, 4.5, 1.43, 0.109)
box(gold, -0.721, 0.122, 0, 2.517, 0.188, 0.1)
box(black, 0, 0.85, 0.25, 4.57, 1.36, 0.48, 0, 0.05)
box(steel, -2.28, 0.811, 0, 0.111, 1.614, 0.724)
row(3, (i) => {
  const x = -1.41 + i * 1.407
  cyl(deep, x, 0.86, 0.508, 0.64, 0.087, 25, PI / 2)
  ring(steel, x, 0.86, 0.553, 0.613, 0.018, 0)
  row(10, (j) => {
    let a = j * 0.628
    add(
      new T.BoxGeometry(0.18, 0.36, 0.053),
      plastic,
      x + Math.sin(a) * 0.36,
      0.86 + Math.cos(a) * 0.36,
      0.563,
      0,
      0,
      -a + 0.32,
    )
  })
  cyl(silver, x, 0.86, 0.588, 0.151, 0.065, 16, PI / 2)
})
box(teal, -0.19, 1.536, 0.237, 3.13, 0.022, 0.068)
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
  await save(id)
}
box(black, 0, 0.075, 0, 1.59, 0.15, 1.59, 0, 0.066)
fan(0, 0.148, 0, 0.728)
for (const a of [-1, 1]) for (const b of [-1, 1]) screw(a * 0.697, 0.17, b * 0.697)
await save('fan')
for (const id of ['sata', 'front', 'drive', 'atx', 'eps', 'pcie']) {
  const n = { atx: 12, eps: 4, pcie: 4, front: 5, sata: 3, drive: 6 }[id]
  box(black, 0, 0.162, 0, 0.326, 0.324, 0.111 * n)
  row(n, (i) => box(steel, 0, 0.322, (i - (n - 1) / 2) * 0.107, 0.18, 0.016, 0.051))
  box(plastic, -0.19, 0.125, 0, 0.105, 0.205, 0.21)
  await save(id)
}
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
  await save(id)
}
box(0xc4e0ea, 0, 0.219, 0, 1.115, 0.41, 1.54, 0, 0.051)
row(8, (i) => {
  box(gold, -0.454 + i * 0.129, 0.444, -0.347, 0.073, 0.08, 0.659)
  box(steel, -0.454 + i * 0.129, 0.445, 0.267, 0.013, 0.03, 0.524)
})
box(white, 0, 0.106, 0.974, 0.336, 0.123, 0.648)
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
      cyl(teal, s * width * 0.41, height * 0.56, depth * 0.51, 0.046, 0.046, 10, PI / 2)
      if (id === 'R01') {
        cyl(black, s * 0.881, 1.042, -0.5, 0.052, 1.65)
        cyl(plastic, s * 0.881, 0.54, -0.5, 0.082, 0.478)
      }
    }
  }
  await save(id)
}
box(plastic, 0, 1.465, 0, 1.55, 2.93, 2.35, 0, 0.054)
box(black, 0, 1.46, 1.19, 1.444, 2.779, 0.093)
row(26, (i) => box(steel, -0.111, 0.75 + i * 0.074, 1.247, 1.005, 0.021, 0.029))
row(5, (i) => cyl(teal, 0.551, 2.47 - i * 0.145, 1.252, 0.039, 0.045, 10, PI / 2))
jack(0, 0.28, 1.277)
await save('DC01')
for (const id of ['PC01', 'LT01']) {
  const desktop = id === 'PC01',
    y = desktop ? 1.525 : 0.851
  box(plastic, 0, y, -0.48, 2.238, 1.42, 0.091, 0, 0.033)
  box(0x12578f, 0, y, -0.429, 2.128, 1.269, 0.019)
  box(0x167dbb, 0, y - 0.42, -0.412, 2.128, 0.439, 0.019)
  row(4, (i) =>
    box(
      0xe2f7ff,
      (i % 2) * 0.165 - 0.085,
      y + Math.floor(i / 2) * 0.165 - 0.082,
      -0.399,
      0.144,
      0.144,
      0.006,
    ),
  )
  if (desktop) {
    box(black, 0, 0.49, -0.548, 0.25, 0.93, 0.19)
    box(steel, 0, 0.064, -0.512, 0.86, 0.118, 0.52)
    box(black, 1.012, 0.421, 0.264, 0.5, 0.842, 0.976, 0, 0.052)
    box(steel, 1.012, 0.61, 0.761, 0.391, 0.046, 0.044)
  } else box(steel, 0, 0.078, 0.089, 2.36, 0.153, 1.357, 0, 0.048)
  box(plastic, desktop ? -0.311 : 0, 0.147, 0.343, 1.631, 0.11, 0.67, 0, 0.042)
  row(5, (i) =>
    row(14, (j) =>
      box(black, (desktop ? -1.031 : -0.74) + j * 0.112, 0.211, 0.104 + i * 0.121, 0.101, 0.042, 0.099),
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
for (const s of [-1, 1]) {
  box(black, 0.614 + s * 0.086, 0.145, -0.352, 0.132, 0.234, 1.531, -s * 0.04, 0.057)
  box(steel, 0.618 + s * 0.047, 0.144, -1.591, 0.047, 0.11, 1.12, -s * 0.04)
}
await save('driver')
console.log('Built local equipment library')
