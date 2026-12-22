import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { toonMat } from './toon'
import type { RegionId } from '../core/journey'

type V3 = [number, number, number]
type Paint = string | ((x: number, y: number, z: number) => string)
const O: V3 = [0, 0, 0]
const hush = { outlineParameters: { visible: false } }
/** Repeatable "random" so a city looks the same on every visit. */
const dice = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647

/** Collects simple shapes, each with its own colour, into one mesh: a whole landmark costs one draw call. */
class Kit {
  private parts: THREE.BufferGeometry[] = []
  private frame = new THREE.Matrix4()
  /** Build something in its own local space. */
  at(x: number, z: number, turn: number, size: number, build: () => void, y = 0) {
    const old = this.frame.clone()
    this.frame.multiply(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, turn, 0)), new THREE.Vector3(size, size, size)))
    build(); this.frame = old
  }
  add(src: THREE.BufferGeometry, paint: Paint, p: V3 = O, r: V3 = O) {
    const g = src.index ? src.toNonIndexed() : src
    g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), new THREE.Vector3(1, 1, 1)))
    const a = g.getAttribute('position'), col = new Float32Array(a.count * 3), c = new THREE.Color()
    for (let i = 0; i < a.count; i += 3) {
      c.set(typeof paint === 'string' ? paint : paint((a.getX(i) + a.getX(i + 1) + a.getX(i + 2)) / 3, (a.getY(i) + a.getY(i + 1) + a.getY(i + 2)) / 3, (a.getZ(i) + a.getZ(i + 1) + a.getZ(i + 2)) / 3))
      for (let j = 0; j < 3; j++) c.toArray(col, (i + j) * 3)
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.deleteAttribute('uv'); g.applyMatrix4(this.frame); this.parts.push(g)
  }
  /** Boxes, cylinders and cones stand on `y`. */
  box(c: Paint, w: number, h: number, d: number, x = 0, y = 0, z = 0, turn = 0) { this.add(new THREE.BoxGeometry(w, h, d), c, [x, y + h / 2, z], [0, turn, 0]) }
  cyl(c: Paint, top: number, bottom: number, h: number, x = 0, y = 0, z = 0, sides = 18, turn = 0) { this.add(new THREE.CylinderGeometry(top, bottom, h, sides), c, [x, y + h / 2, z], [0, turn, 0]) }
  ball(c: Paint, rx: number, ry: number, rz: number, x = 0, y = 0, z = 0, r: V3 = O) { this.add(new THREE.SphereGeometry(1, 24, 16).scale(rx, ry, rz), c, [x, y, z], r) }
  spin(c: Paint, profile: number[][], x = 0, y = 0, z = 0, sides = 28) { this.add(new THREE.LatheGeometry(profile.map(([r, h]) => new THREE.Vector2(r, h)), sides), c, [x, y, z]) }
  flat(c: Paint, pts: number[][], x = 0, y = 0, z = 0, k = 1) { this.add(new THREE.ShapeGeometry(new THREE.Shape(pts.map(([a, b]) => new THREE.Vector2(a * k, b * k)))), c, [x, y, z]) }
  arch(c: Paint, w: number, h: number, x = 0, y = 0, z = 0) {
    const s = new THREE.Shape(), r = w / 2, up = Math.max(0, h - r * 1.25)
    s.moveTo(-r, 0); s.lineTo(-r, up); s.quadraticCurveTo(-r, h - r * 0.35, 0, h); s.quadraticCurveTo(r, h - r * 0.35, r, up); s.lineTo(r, 0)
    this.add(new THREE.ShapeGeometry(s, 6), c, [x, y, z])
  }
  crescent(x: number, y: number, z: number, r: number) {
    this.cyl(GOLD, r * 0.12, r * 0.2, r * 1.2, x, y, z, 6)
    this.add(new THREE.TorusGeometry(r, r * 0.22, 6, 18, Math.PI * 1.55), GOLD, [x, y + r * 2.1, z], [0, 0, Math.PI * 0.725])
  }
  mesh(outline = true): THREE.Mesh {
    const m = new THREE.Mesh(mergeGeometries(this.parts), toonMat('#ffffff', { vertexColors: true, side: THREE.DoubleSide }))
    if (!outline) m.material.userData = { ...hush }
    m.castShadow = m.receiveShadow = true
    this.parts.forEach(p => p.dispose()); this.parts = []
    return m
  }
}

const GOLD = '#e0b040', DARK = '#3a2c22', WHITE = '#f6f3ec'

// ---------- shared pieces ----------
function palm(k: Kit, x: number, z: number, h: number, lean = 0.1, dates = true) {
  const rnd = dice(Math.abs(Math.round(x * 917 + z * 331)) + 7), top = new THREE.Vector3(x + lean * h, h, z)
  const line = new THREE.QuadraticBezierCurve3(new THREE.Vector3(x, 0, z), new THREE.Vector3(x + lean * h * 0.15, h * 0.55, z), top)
  k.add(new THREE.TubeGeometry(line, 12, 0.032 * h, 7), (_x, y) => (Math.floor(y * 26 / h) % 2 ? '#8a6843' : '#725333'))
  const L = 0.42 * h, n = 13
  for (let f = 0; f < n; f++) {
    const a = (f / n) * Math.PI * 2 + rnd() * 0.3, rise = 0.25 + rnd() * 0.75, pos: number[] = [], S = 9
    const spine = (t: number) => [L * t * (1 - 0.18 * t), L * (rise * t - (0.55 + rise * 0.6) * t * t)]
    for (let i = 0; i < S; i++) for (const s of [-1, 1]) {
      const [r0, y0] = spine(i / S), [r1, y1] = spine((i + 1) / S), w = L * 0.27 * Math.sin(Math.PI * (0.16 + 0.8 * i / S)), [r2, y2] = spine(Math.min(1, (i + 2.1) / S))
      pos.push(r0, y0, 0, r1, y1, 0, r2, y2 - w * 0.4, s * w)
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals()
    g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2))
    k.add(g, f % 3 ? '#4f8a3c' : '#3c7434', [top.x, top.y, top.z], [0, a, 0])
  }
  if (dates) for (let i = 0; i < 5; i++) { const a = i * 1.3 + 0.4; k.ball(i % 2 ? '#b8692c' : '#8f4720', 0.02 * h, 0.042 * h, 0.02 * h, top.x + Math.cos(a) * 0.055 * h, h * 0.935, z + Math.sin(a) * 0.055 * h) }
}
/** Wind-worn rock: a rounded lump with ledges, coloured in layers. */
function rock(k: Kit, rx: number, ry: number, rz: number, x: number, y: number, z: number, paint: Paint, seed = 1) {
  const g = new THREE.SphereGeometry(1, 44, 30), a = g.getAttribute('position')
  for (let i = 0; i < a.count; i++) {
    const X = a.getX(i), Y = a.getY(i), Z = a.getZ(i), t = seed * 1.7
    const q = 1 + 0.07 * Math.sin(X * 4 + t) * Math.cos(Z * 4.6 - t) + 0.04 * Math.sin(Y * 13 + t) + 0.035 * Math.sin(X * 9 + Y * 5 + t * 2)
    a.setXYZ(i, X * rx * q, Y * ry * (1 + 0.05 * Math.sin(X * 5 + t)), Z * rz * q)
  }
  g.computeVertexNormals(); k.add(g, paint, [x, y, z])
}
const layers = (cols: string[], step: number): Paint => (x, y, z) => cols[Math.abs(Math.floor((y + 0.05 * Math.sin(x * 1.7) + 0.04 * Math.sin(z * 2.3)) / step)) % cols.length]
function hill(k: Kit, x: number, z: number, r: number, h: number, paint: Paint, seed = 1) {
  const g = new THREE.ConeGeometry(r, h, 40, 14), a = g.getAttribute('position')
  for (let i = 0; i < a.count; i++) {
    const X = a.getX(i), Y = a.getY(i), Z = a.getZ(i), u = (Y + h / 2) / h, ang = Math.atan2(Z, X), q = 1 + (1 - u) * (0.13 * Math.sin(ang * 5 + seed) + 0.09 * Math.sin(ang * 11 + seed * 3 + u * 5))
    a.setXYZ(i, X * q, h * (Math.sin(u * Math.PI / 2) * 0.55 + u * 0.45) - h / 2, Z * q)
  }
  g.computeVertexNormals(); k.add(g, paint, [x, h / 2 - 0.05, z])
}
/** Mud-brick Najdi block: tapering walls, stepped crown, small triangle vents. */
function mudHouse(k: Kit, w: number, h: number, d: number, wall = '#c99a67') {
  const trim = '#ead9b9', g = new THREE.CylinderGeometry(0.66, 0.707, h, 4).rotateY(Math.PI / 4).scale(w, 1, d); k.add(g, wall, [0, h / 2, 0])
  const n = Math.round(w / 0.22), f = d * 0.475
  for (let i = 0; i < n; i++) k.add(new THREE.ConeGeometry(0.1, 0.17, 4), trim, [(i + 0.5) / n * w * 0.92 - w * 0.46, h + 0.07, f - 0.05], [0, Math.PI / 4, 0])
  k.box('#b98a58', w * 0.95, 0.045, 0.03, 0, h * 0.86, f + 0.02)
  for (let i = 0; i < 4; i++) k.flat(DARK, [[-0.06, 0], [0.06, 0], [0, 0.11]], (i - 1.5) * w * 0.2, h * 0.67, f + 0.035)
}
function mudTower(k: Kit, r: number, h: number, x: number, z: number, wall = '#c99a67') {
  k.cyl(wall, r * 0.78, r, h, x, 0, z, 20)
  for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2; k.add(new THREE.ConeGeometry(r * 0.2, 0.2, 4), '#ead9b9', [x + Math.cos(a) * r * 0.7, h + 0.08, z + Math.sin(a) * r * 0.7], [0, -a, 0]) }
  for (let i = 0; i < 3; i++) k.flat(DARK, [[-0.05, 0], [0.05, 0], [0, 0.1]], x + (i - 1) * r * 0.45, h * 0.72, z + r * (i === 1 ? 0.87 : 0.76))
}
function najdiDoor(k: Kit, w: number, h: number, z: number, x = 0) {
  k.box('#7a4a26', w, h, 0.05, x, 0, z)
  for (let r = 0; r < 4; r++) for (let c = 0; c < 2; c++) k.flat(['#d9a441', '#3f7f7a', '#b2402e', '#e8d9b4'][(r + c) % 4], [[-0.5, 0], [0, 0.5], [0.5, 0], [0, -0.5]], x + (c - 0.5) * w * 0.46, h * (0.16 + r * 0.23), z + 0.03, w * 0.32)
}
function minaret(k: Kit, x: number, z: number, h: number, stone: string, band: string) {
  const w = h * 0.055, ring = (y: number, r: number) => { k.cyl(band, r * 1.5, r * 1.05, h * 0.018, x, y - h * 0.018, z, 16); k.cyl(stone, r * 1.55, r * 1.55, h * 0.022, x, y, z, 16) }
  k.box(stone, w * 2.1, h * 0.3, w * 2.1, x, 0, z); k.box(band, w * 2.2, h * 0.012, w * 2.2, x, h * 0.24, z); ring(h * 0.31, w * 1.1)
  k.cyl(stone, w * 0.86, w * 0.95, h * 0.28, x, h * 0.31, z, 8); k.cyl(band, w * 0.93, w * 0.93, h * 0.012, x, h * 0.5, z, 8); ring(h * 0.585, w * 0.92)
  k.cyl(stone, w * 0.6, w * 0.68, h * 0.2, x, h * 0.59, z, 14); ring(h * 0.785, w * 0.68)
  k.cyl(stone, w * 0.42, w * 0.46, h * 0.07, x, h * 0.79, z, 10)
  k.spin(stone, [[w * 0.5, 0], [w * 0.62, h * 0.025], [w * 0.4, h * 0.06], [0.001, h * 0.085]], x, h * 0.855, z, 14); k.crescent(x, h * 0.935, z, h * 0.016)
}
function arcade(k: Kit, from: number, to: number, z: number, h: number, wall: string, shade: string, trim: string) {
  const n = Math.round((to - from) / (h * 0.52)), s = (to - from) / n
  k.box(wall, to - from, h, 0.5, (from + to) / 2, 0, z - 0.25); k.box(trim, to - from, h * 0.05, 0.56, (from + to) / 2, h * 0.84, z - 0.25)
  for (let i = 0; i < n; i++) { const x = from + (i + 0.5) * s; k.arch(trim, s * 0.8, h * 0.74, x, 0, z + 0.012); k.arch(shade, s * 0.62, h * 0.66, x, 0, z + 0.03); k.box(wall, s * 0.42, h * 0.1, 0.3, x, h, z - 0.2) }
}
/** Water from the shore to the horizon, its glints drifting with `t`. */
function sea(g: THREE.Group, near: number, color: string, moves: Move[]) {
  const c = document.createElement('canvas'); c.width = c.height = 256
  const q = c.getContext('2d')!, rnd = dice(11); q.fillStyle = color; q.fillRect(0, 0, 256, 256)
  for (let i = 0; i < 46; i++) { q.fillStyle = i % 3 ? 'rgba(255,255,255,.34)' : 'rgba(10,50,90,.2)'; const x = rnd() * 256, y = rnd() * 256, w = 14 + rnd() * 34; for (const dx of [0, -256]) { q.beginPath(); q.ellipse(x + dx, y, w, 1.8 + rnd() * 1.6, 0, 0, 7); q.fill() } }
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.wrapS = map.wrapT = THREE.RepeatWrapping; map.repeat.set(12, 9)
  const m = new THREE.Mesh(new THREE.PlaneGeometry(90, 48), new THREE.MeshBasicMaterial({ map, userData: hush })); m.rotation.x = -Math.PI / 2; m.position.set(0, 0.012, near - 24); g.add(m)
  moves.push(t => { map.offset.set(t * 0.006, Math.sin(t * 0.35) * 0.03) })
}
function railing(k: Kit, z: number, rail = '#eef1f2') {
  k.box('#d9cdb8', 30, 0.16, 0.5, 0, 0, z)
  for (let i = -14; i <= 14; i++) k.cyl(rail, 0.03, 0.035, 0.42, i * 0.75, 0.16, z, 8)
  for (const y of [0.34, 0.56]) k.box(rail, 30, 0.035, 0.035, 0, y, z)
}

/** Wind ripples and pebbles, so open sand does not look like a sheet of paper. */
function ripples(k: Kit, dark: string, far = -14) {
  const rnd = dice(17)
  for (let i = 0; i < 46; i++) { const z = 2.6 - rnd() * (2.6 - far), x = (rnd() - 0.5) * (7 + (4 - z) * 0.9), w = 0.25 + rnd() * 0.75; if (Math.hypot(x / 1.15, z / 0.8) < 2.1) continue; k.add(new THREE.CircleGeometry(1, 14).scale(w, 0.022 + rnd() * 0.02, 1), dark, [x, 0.007, z], [-Math.PI / 2, 0, (rnd() - 0.5) * 0.3]) }
  for (let i = 0; i < 26; i++) { const z = 2 - rnd() * 9, x = (rnd() - 0.5) * 8, q = 0.02 + rnd() * 0.05; if (Math.hypot(x / 1.15, z / 0.8) > 2.1) k.ball(dark, q * 1.4, q, q, x, q * 0.4, z) }
}
/** Joints of a marble courtyard. */
function tiles(k: Kit, line: string, near: string, far = -12.4) {
  for (let x = -12; x <= 12; x++) k.box(line, 0.022, 0.008, 3 - far, x + 0.5, 0, (3 + far) / 2)
  for (let z = 2; z > far; z -= 1) k.box(line, 26, 0.008, 0.022, 0, 0, z)
  for (const z of [-3, -8]) k.box(near, 26, 0.007, 0.5, 0, 0, z - 0.5)
}

type Move = (t: number) => void
type Build = (k: Kit, soft: Kit, g: THREE.Group, moves: Move[]) => void

// ---------- the cities ----------
const buraydah: Build = (k, soft) => {
  // The water tower: a faceted white ball on a slim stem, over the palm farms.
  ripples(soft, '#cfa56c')
  k.at(-4.7, -17, 0, 0.96, () => {
    k.spin('#f2efe8', [[0.8, 0], [0.46, 0.2], [0.33, 0.9], [0.32, 1.7], [0.5, 2.2], [0.95, 2.62]])
    for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; k.box('#d3d0c8', 0.06, 1.7, 0.06, Math.cos(a) * 0.36, 0.3, Math.sin(a) * 0.36, -a) }
    const ball = new THREE.IcosahedronGeometry(1.32, 5); k.add(ball, (x, y, z) => ((Math.round(Math.atan2(z, x) * 7) + Math.round(y * 5)) % 2 ? '#ffffff' : '#dbe3ea'), [0, 3.55, 0])
    k.cyl('#35566b', 1.27, 1.2, 0.17, 0, 3.05, 0, 32); k.cyl(WHITE, 0.62, 0.72, 0.12, 0, 4.78, 0, 20); k.cyl('#c9ccd0', 0.02, 0.03, 0.42, 0, 4.9, 0, 6)
  })
  k.at(3.15, -7.6, -0.3, 1, () => {
    k.at(0, 0, 0, 1, () => { mudHouse(k, 2.3, 1.55, 1.5); najdiDoor(k, 0.5, 0.85, 0.79, -0.25) })
    mudTower(k, 0.52, 2.35, 1.35, 0.35); k.at(-1.75, 0.1, 0.1, 1, () => mudHouse(k, 1.3, 1.05, 1.1, '#d3a874'))
  })
  k.box('#c99a67', 4.4, 0.55, 0.24, -4.4, 0, -6.6, 0.12); for (let i = 0; i < 14; i++) k.add(new THREE.ConeGeometry(0.1, 0.15, 4), '#ead9b9', [-6.4 + i * 0.31, 0.6, -6.38 - i * 0.037], [0, Math.PI / 4, 0])
  for (const [x, z, h, l] of [[-1.95, -9, 2.2, 0.05], [-4.5, -7.9, 2.5, -0.04], [1.95, -10.5, 2.3, -0.04], [3.5, -10.6, 3, 0.04], [5.2, -10, 2.8, -0.04]]) palm(soft, x, z, h, l)
  for (let i = 0; i < 16; i++) palm(soft, -11 + i * 1.5, -20 - (i % 3) * 2, 2.1 + (i % 4) * 0.25, 0.03, false)
  // Crates of the date market.
  const rnd = dice(3)
  for (const [x, z, t, c] of [[-1.95, -1.35, 0.35, '#7b3a1c'], [-2.45, -0.95, 0.7, '#d08a2c'], [2.05, -1.2, -0.3, '#9c4a1d'], [2.55, -0.8, -0.8, '#e0a53e']] as Array<[number, number, number, string]>) k.at(x, z, t, 1, () => {
    k.box('#b98b56', 0.5, 0.2, 0.36); k.box('#8d6538', 0.52, 0.04, 0.38, 0, 0.08, 0)
    for (let i = 0; i < 34; i++) soft.at(x, z, t, 1, () => soft.ball(c, 0.045, 0.03, 0.03, (rnd() - 0.5) * 0.4, 0.2 + rnd() * 0.05, (rnd() - 0.5) * 0.27, [0, rnd() * 3, 0]))
  })
  for (const [x, z, r, h] of [[-9, -30, 9, 1.6], [5, -34, 12, 2], [14, -28, 8, 1.5]]) hill(soft, x, z, r, h, '#e6c593', x)
}

const riyadh: Build = (k, soft) => {
  // Kingdom Centre: one curved blade with the sky-bridge opening.
  ripples(soft, '#c39a68')
  k.at(-4.7, -20, 0.12, 1, () => {
    const H = 5.3, s = new THREE.Shape(); s.moveTo(-0.62, 0); s.bezierCurveTo(-1.02, H * 0.3, -1, H * 0.65, -0.7, H); s.lineTo(0.7, H); s.bezierCurveTo(1, H * 0.65, 1.02, H * 0.3, 0.62, 0)
    const gap = new THREE.Path(); gap.moveTo(-0.6, H * 0.955); gap.bezierCurveTo(-0.5, H * 0.58, 0.5, H * 0.58, 0.6, H * 0.955); s.holes.push(gap)
    k.add(new THREE.ExtrudeGeometry(s, { depth: 0.55, bevelEnabled: false, curveSegments: 18 }), (_x, y) => (Math.floor(y * 9) % 2 ? '#86aac4' : '#769cb8'), [0, 0, -0.27])
    k.box('#d9e2e8', 0.12, H * 0.67, 0.04, 0, 0, 0.29); k.box('#c9bda6', 3, 0.42, 1.6, 0, 0, 0)
  })
  // Al Faisaliah: a slim pyramid holding a golden ball.
  k.at(5, -21, 0.35, 1, () => {
    k.add(new THREE.CylinderGeometry(0.34, 0.86, 3.3, 4), (_x, y) => (Math.floor(y * 7) % 3 ? '#8fa6b2' : '#c4ced3'), [0, 1.65, 0], [0, Math.PI / 4, 0])
    for (const [x, z] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { const a = new THREE.Vector3(x * 0.66, 0, z * 0.66), b = new THREE.Vector3(0, 5, 0); k.add(new THREE.TubeGeometry(new THREE.LineCurve3(a, b), 1, 0.055, 6), '#dfe3e4') }
    k.ball(GOLD, 0.34, 0.34, 0.34, 0, 3.72, 0); k.cyl('#dfe3e4', 0.01, 0.05, 0.6, 0, 4.9, 0, 6)
  })
  const rnd = dice(21)
  for (let i = 0; i < 18; i++) { const h = 0.8 + rnd() * 1.9, w = 0.6 + rnd() * 0.5; k.box(['#c9b79a', '#a9bccb', '#d8cdb9', '#93aabb'][i % 4], w, h, w, -13 + i * 1.5 + rnd() * 0.5, 0, -26 - rnd() * 4); }
  // Masmak fort.
  k.at(3.2, -8, -0.28, 1, () => { mudHouse(k, 2.9, 1.35, 1.8, '#c8925c'); najdiDoor(k, 0.46, 0.72, 0.94); mudTower(k, 0.5, 2.15, -1.45, 0.75, '#c8925c'); mudTower(k, 0.5, 2.15, 1.45, 0.75, '#c8925c') })
  for (const [x, z, h, l] of [[-1.75, -9, 2.1, 0.03], [-4.25, -7.4, 2.5, -0.03], [1.35, -9.4, 2, 0.04]]) palm(soft, x, z, h, l)
}

const khobar: Build = (k, soft, g, moves) => {
  sea(g, -6.4, '#3f9ec0', moves); railing(k, -6.1); ripples(soft, '#cbb07c', -5)
  // Causeway to Bahrain.
  const deck = new THREE.CatmullRomCurve3([[-34, 0.75], [-10, 0.75], [-3, 1.3], [3, 1.3], [10, 0.75], [34, 0.75]].map(([x, y]) => new THREE.Vector3(x, y, -27)))
  for (let i = 0; i < 48; i++) { const a = deck.getPoint(i / 48), b = deck.getPoint((i + 1) / 48); k.add(new THREE.BoxGeometry(a.distanceTo(b) + 0.05, 0.13, 0.7), '#e4e0d6', [(a.x + b.x) / 2, (a.y + b.y) / 2, -27], [0, 0, Math.atan2(b.y - a.y, b.x - a.x)]); if (i % 2) k.cyl('#c9c5ba', 0.12, 0.15, a.y, a.x, 0, -27, 8) }
  // Ithra: polished pebbles leaning on each other.
  k.at(-4.1, -13.5, 0.15, 1, () => {
    const steel: Paint = (_x, y) => (Math.floor(y * 11) % 2 ? '#b9c4cc' : '#a7b4be')
    k.box('#dcc79c', 5, 0.1, 2.6); k.ball(steel, 0.62, 1.95, 0.6, 0.1, 1.95, -0.2, [0, 0, -0.06]); k.ball(steel, 0.95, 0.5, 0.75, -1.1, 0.55, 0.1, [0, 0, 0.12]); k.ball(steel, 0.8, 0.52, 0.7, 1.15, 0.5, 0.15, [0, 0, -0.1]); k.ball(steel, 0.52, 0.3, 0.5, -0.62, 1.22, 0.15, [0, 0, 0.3]); k.ball('#46606e', 0.2, 0.5, 0.1, 0.12, 2.4, 0.36)
  })
  // The corniche tower.
  k.at(3.9, -13, 0, 1, () => {
    k.box('#dcc79c', 2.4, 0.1, 2); k.spin(WHITE, [[0.55, 0], [0.3, 0.5], [0.2, 1.8], [0.24, 2.6], [0.75, 3.1], [0.98, 3.25]]); k.cyl('#3e6f8c', 0.98, 0.98, 0.24, 0, 3.25, 0, 28); k.spin(WHITE, [[1.02, 0], [1, 0.1], [0.55, 0.34], [0.001, 0.42]], 0, 3.49, 0); k.cyl('#d1443a', 0.015, 0.03, 0.55, 0, 3.86, 0, 6)
  })
  for (const [x, z, h, l] of [[-3.85, -5.3, 2.6, 0.04], [3.95, -5.2, 2.5, -0.04]]) palm(soft, x, z, h, l)
  // A dhow under sail.
  const boat = new Kit(); boat.add(new THREE.SphereGeometry(1, 16, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2).scale(0.75, 0.28, 0.24), '#8a5a30', [0, 0.27, 0]); boat.cyl('#6b4526', 0.02, 0.03, 1.3, 0, 0.1, 0, 6); boat.flat('#f4ead2', [[-0.45, 0.42], [0.55, 0.55], [0.1, 1.5]], 0, 0, 0.02)
  const dhow = boat.mesh(); g.add(dhow); moves.push(t => { dhow.position.set(((t * 0.12 + 9) % 18) - 9, Math.sin(t * 1.1) * 0.03, -19); dhow.rotation.z = Math.sin(t * 0.9) * 0.03 })
}

const abha: Build = (k, soft, g, moves) => {
  const green = (a: string, b: string): Paint => (x, y) => (Math.floor(y * 2.6 + Math.sin(x * 1.3) * 0.3) % 2 ? a : b)
  for (const [x, z, r, h, s] of [[-8, -24, 7.5, 5.4, 1], [8, -25, 8, 5.8, 2], [0.5, -31, 9, 6.4, 3], [-15, -32, 9, 7, 4], [16, -33, 9, 7, 5]]) hill(soft, x, z, r, h, z < -30 ? green('#7fa58c', '#8bb096') : green('#5d8f55', '#6b9c5d'), s)
  hill(soft, -4.8, -13.5, 3.6, 1.9, green('#6fa04f', '#7dac58'), 6); hill(soft, 5.6, -14, 4, 2.2, green('#6fa04f', '#7dac58'), 7)
  // Rijal Almaa: tall stone houses with white quartz lines and painted shutters.
  const tints = ['#2f7fb5', '#c8412f', '#e2a92e', '#3a8f57']
  const house = (x: number, z: number, w: number, h: number, turn: number, stone: string) => k.at(x, z, turn, 1, () => {
    k.add(new THREE.CylinderGeometry(0.62, 0.707, h, 4).rotateY(Math.PI / 4).scale(w, 1, w * 0.85), (_x, y) => (Math.floor(y * 12) % 2 ? stone : '#6f6154'), [0, h / 2, 0])
    const floors = Math.round(h / 0.52), face = (y: number) => w * 0.85 * (0.5 - 0.0615 * y / h)
    for (let f = 0; f < floors; f++) {
      const y = f * 0.52 + 0.12, W = w * (1 - 0.123 * y / h); if (f) k.box('#f3efe6', W * 0.99, 0.045, 0.02, 0, y - 0.08, face(y) + 0.012)
      for (const s of f ? [-1, 0, 1] : [-1, 1]) { k.box('#f3efe6', 0.2, 0.26, 0.02, s * W * 0.29, y + 0.04, face(y + 0.2) + 0.016); k.box(tints[(f + s + 4) % 4], 0.13, 0.19, 0.02, s * W * 0.29, y + 0.075, face(y + 0.2) + 0.03) }
    }
    k.box('#8a5a30', 0.24, 0.42, 0.03, 0, 0, face(0) + 0.012); k.box('#f3efe6', w * 0.89, 0.07, w * 0.77, 0, h, 0)
    for (const [a, b] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) k.add(new THREE.ConeGeometry(0.08, 0.2, 4), '#f3efe6', [a * w * 0.4, h + 0.16, b * w * 0.34], [0, Math.PI / 4, 0])
  })
  house(2.7, -7, 1.25, 2.6, -0.3, '#8b7a68'); house(4, -7.8, 1.2, 2.05, -0.35, '#94836f'); house(3.7, -5.6, 0.95, 1.25, -0.4, '#8b7a68'); house(-3.3, -8, 1.2, 2.2, 0.3, '#94836f'); house(-4.5, -7.4, 1, 1.5, 0.35, '#8b7a68')
  // Cable car over the valley.
  const A = new THREE.Vector3(-11, 5.2, -17), B = new THREE.Vector3(11, 3.7, -17), wire = new THREE.QuadraticBezierCurve3(A, new THREE.Vector3(0, 3.7, -17), B)
  soft.add(new THREE.TubeGeometry(wire, 30, 0.018, 4), '#4b4f55')
  const cab = new Kit(); cab.box('#4b4f55', 0.03, 0.28, 0.03, 0, -0.28); cab.box('#d6402f', 0.46, 0.36, 0.36, 0, -0.64); cab.box('#cfe6ef', 0.48, 0.15, 0.3, 0, -0.47); const one = cab.mesh(), cabs = [one, one.clone(), one.clone()]
  cabs.forEach(c => g.add(c)); moves.push(t => cabs.forEach((c, i) => wire.getPoint((t * 0.012 + i / 3) % 1, c.position)))
}

const jeddah: Build = (k, soft, g, moves) => {
  sea(g, -7.6, '#2f93b8', moves)
  railing(k, -7.3); ripples(soft, '#c9a878', -6)
  // Al Rahma mosque, standing in the water.
  k.at(-4.5, -13, 0.25, 1, () => {
    for (let i = 0; i < 6; i++) k.cyl('#c9ccd0', 0.05, 0.05, 0.3, -1.1 + i * 0.44, 0, 0.75, 8)
    k.box('#e9ecee', 2.6, 0.1, 1.9, 0, 0.26, 0); k.box(WHITE, 2, 0.75, 1.4, 0, 0.36, 0); for (let i = 0; i < 5; i++) k.arch('#4f8fa0', 0.24, 0.5, -0.76 + i * 0.38, 0.42, 0.71)
    k.cyl(WHITE, 0.52, 0.56, 0.2, 0, 1.11, 0, 24); k.spin('#7fc0c4', [[0.54, 0], [0.57, 0.12], [0.47, 0.38], [0.24, 0.6], [0.001, 0.7]], 0, 1.31, 0); k.crescent(0, 1.98, 0, 0.07)
    for (const s of [-1, 1]) k.spin(WHITE, [[0.17, 0], [0.18, 0.05], [0.1, 0.17], [0.001, 0.22]], s * 0.8, 1.11, 0.45, 14)
    minaret(k, 1.18, 0.1, 2.75, WHITE, '#7fc0c4')
  })
  // Al-Balad: tall coral houses with carved wooden rawasheen.
  const balad = (x: number, z: number, turn: number, w: number, floors: number, wall: string, wood: string, light: string) => k.at(x, z, turn, 1, () => {
    const F = 0.66, h = floors * F, d = w * 0.8, f = d / 2
    k.box(wall, w, h, d); k.box('#fbf6ea', w * 1.04, 0.07, d * 1.04, 0, h, 0); for (let i = 0; i < 7; i++) k.box('#fbf6ea', w * 0.09, 0.11, 0.06, (i - 3) * w * 0.155, h + 0.07, f)
    k.box('#fbf6ea', 0.5, 0.56, 0.03, 0, 0, f + 0.01); k.arch(wood, 0.36, 0.5, 0, 0, f + 0.035); for (const s of [-1, 1]) { k.arch(wood, 0.2, 0.34, s * w * 0.34, 0.12, f + 0.012) }
    for (let i = 1; i < floors; i++) for (const s of [-1, 1]) {
      const y = i * F + 0.05, X = s * w * 0.25, W = w * 0.37
      k.box(wood, W, 0.46, 0.2, X, y, f + 0.1); k.box(light, W * 1.12, 0.04, 0.25, X, y + 0.46, f + 0.11); k.box(light, W * 1.08, 0.04, 0.23, X, y - 0.03, f + 0.11); k.add(new THREE.ConeGeometry(0.12, 0.14, 4).scale(W * 4.6, 1, 1), wood, [X, y - 0.09, f + 0.09], [Math.PI, Math.PI / 4 * 0, 0])
      for (let c = 0; c < 4; c++) for (let r = 0; r < 2; r++) k.box(r ? '#3b2a1e' : light, W * 0.17, 0.15, 0.012, X + (c - 1.5) * W * 0.235, y + 0.05 + r * 0.2, f + 0.205)
    }
  })
  balad(2.75, -6.4, -0.3, 1.45, 4, '#efe3cb', '#7d4f2e', '#a8703f'); balad(4.35, -6.9, -0.34, 1.3, 4, '#e4cfae', '#3f7f86', '#6aa7a8'); balad(3.75, -4.5, -0.5, 0.95, 2, '#f3e9d6', '#5f7f4e', '#86a56c')
  for (const [x, z, h, l] of [[-3.75, -5.6, 2.5, 0.03]]) palm(soft, x, z, h, l)
  // King Fahd's Fountain.
  k.cyl('#e9ecee', 0.2, 0.3, 0.2, -3.9, 0, -25, 14)
  const spray = document.createElement('canvas'); spray.width = 128; spray.height = 512
  const q = spray.getContext('2d')!, rnd = dice(5); q.filter = 'blur(3px)'
  // A straight column that breaks at the top and drifts down on the wind side.
  for (let i = 0; i < 260; i++) { const u = rnd(); q.fillStyle = `rgba(255,255,255,${0.05 + rnd() * 0.13})`; q.beginPath(); q.ellipse(56 + rnd() * rnd() * 52 * (0.35 + u * 0.75), 500 - u * 455, 4 + rnd() * 9, 14 + rnd() * 26, 0, 0, 7); q.fill() }
  for (let i = 0; i < 320; i++) { const u = rnd(), w = 3 + u * u * 13; q.fillStyle = `rgba(255,255,255,${0.25 + rnd() * 0.45})`; q.beginPath(); q.ellipse(52 + (rnd() - 0.5) * w * 2, 504 - u * 484, 2 + rnd() * (2 + u * 6), 10 + rnd() * 18, 0, 0, 7); q.fill() }
  const map = new THREE.CanvasTexture(spray); map.colorSpace = THREE.SRGBColorSpace
  const jet = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 6.1).translate(0, 3.05, 0), new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, fog: false, userData: hush })); jet.position.set(-3.8, 0.1, -25); g.add(jet)
  moves.push(t => { jet.scale.set(1 + Math.sin(t * 3.1) * 0.05, 1 + Math.sin(t * 2.3) * 0.015, 1) })
}

const makkah: Build = (k, soft) => {
  for (const [x, z, r, h, s] of [[9, -34, 9, 3.4, 1], [-15, -36, 10, 3.8, 2], [1, -38, 9, 3, 3]]) hill(soft, x, z, r, h, layers(['#a58a6d', '#b39878', '#9b8064'], 0.6), s)
  tiles(soft, '#cfc9bc', '#d8d2c6', -14)
  // The clock towers.
  k.at(-5.2, -26, 0.14, 1, () => {
    const st = '#dccdb0', gl = '#8fa39b', body = (w: number, h: number, x: number, y: number, z: number) => { k.box(st, w, h, w, x, y, z); for (let i = 1; i < h / 0.24; i++) k.box(gl, w * 0.78, 0.1, w * 1.012, x, y + i * 0.24 - 0.08, z) }
    k.box(st, 4.6, 1.3, 2.4); for (let i = 0; i < 8; i++) k.arch(gl, 0.36, 0.95, -1.96 + i * 0.56, 0.1, 1.215)
    for (const [x, h] of [[-1.75, 1.7], [1.75, 1.7], [-1.05, 2.2], [1.05, 2.2]]) { body(0.62, h, x, 1.3, 0.3); k.add(new THREE.ConeGeometry(0.42, 0.4, 4), gl, [x, 1.5 + h, 0.3], [0, Math.PI / 4, 0]) }
    body(1.15, 2.75, 0, 1.3, 0); k.box('#e9dcc0', 1.34, 1.2, 1.34, 0, 4.05, 0)
    k.add(new THREE.CylinderGeometry(0.56, 0.56, 0.04, 36), GOLD, [0, 4.65, 0.68], [Math.PI / 2, 0, 0]); k.add(new THREE.CylinderGeometry(0.51, 0.51, 0.05, 36), '#1f7a57', [0, 4.65, 0.69], [Math.PI / 2, 0, 0]); k.add(new THREE.CylinderGeometry(0.4, 0.4, 0.06, 36), '#fbfaf3', [0, 4.65, 0.695], [Math.PI / 2, 0, 0])
    k.box('#1b2a26', 0.05, 0.32, 0.02, 0, 4.65, 0.735); k.add(new THREE.BoxGeometry(0.05, 0.24, 0.02), '#1b2a26', [0.1, 4.6, 0.735], [0, 0, 1.1])
    k.add(new THREE.CylinderGeometry(0.42, 0.86, 0.42, 4), st, [0, 5.46, 0], [0, Math.PI / 4, 0]); k.cyl(gl, 0.24, 0.3, 0.28, 0, 5.67, 0, 8); k.cyl(GOLD, 0.02, 0.18, 0.6, 0, 5.9, 0, 10); k.crescent(0, 6.4, 0, 0.13)
  })
  // The Grand Mosque's outer arcade, gate and minarets.
  const m = '#eeebe4', b = '#b9b2a6'
  arcade(k, -9, 9, -15, 1.25, m, '#8b8a8c', b)
  k.box(m, 2.3, 1.9, 0.7, 4, 0, -14.8); k.arch(b, 1.15, 1.6, 4, 0, -14.43); k.arch('#5b5a5f', 0.92, 1.42, 4, 0, -14.41); k.box(GOLD, 1.9, 0.05, 0.03, 4, 1.7, -14.44)
  for (const [x, h] of [[2.65, 4.3], [5.35, 4.3], [-5.75, 4]]) minaret(k, x, -14.9, h, m, b)
  for (const x of [-3.75, 3.85]) { k.cyl('#d9d5cb', 0.03, 0.06, 1.9, x, 0, -7, 10); k.cyl('#cbb98a', 0.12, 0.05, 0.08, x, 1.9, -7, 8); k.ball('#fff6d8', 0.1, 0.13, 0.1, x, 2.08, -7) }
}

const madinah: Build = (k, soft) => {
  hill(soft, 1, -36, 16, 2.6, layers(['#a07a63', '#b18a70', '#946f59'], 0.5), 4)
  tiles(soft, '#d2c6b0', '#d9ccb6')
  const m = '#ece3d4', b = '#a98f78'
  arcade(k, -9, 9, -13, 1.2, m, '#7d6f68', b)
  // The green dome and the silver one beside it.
  k.at(3.15, -13.4, 0, 1, () => {
    k.box(m, 2.1, 1.35, 1.5); k.cyl(m, 0.68, 0.7, 0.32, 0, 1.35, 0, 28); for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI + 0.17; k.box('#6f625b', 0.1, 0.18, 0.03, Math.cos(a) * 0.695, 1.41, Math.sin(a) * 0.695, Math.PI / 2 - a) }
    k.spin((x, _y, z) => (Math.round(Math.atan2(z, x) * 5) % 2 ? '#1f8a55' : '#23955d'), [[0.7, 0], [0.75, 0.16], [0.68, 0.48], [0.45, 0.8], [0.16, 0.98], [0.001, 1.04]], 0, 1.67, 0, 40); k.crescent(0, 2.7, 0, 0.1)
    k.cyl(m, 0.36, 0.38, 0.16, -1.5, 1.2, 0, 20); k.spin('#aeb6bd', [[0.38, 0], [0.4, 0.08], [0.32, 0.28], [0.001, 0.45]], -1.5, 1.36, 0, 28); k.crescent(-1.5, 1.8, 0, 0.05)
  })
  for (const [x, z, h] of [[4.75, -13.2, 4.4], [-2.35, -13.2, 4], [-5, -13.2, 4.4], [1.05, -16, 3.7]]) minaret(k, x, z, h, m, b)
  // The courtyard umbrellas.
  for (const [x, z] of [[-3.05, -6], [3.95, -6], [-3.3, -9.4]]) k.at(x, z, 0, 0.92, () => {
    k.cyl('#e7ddca', 0.075, 0.1, 2.3, 0, 0, 0, 12); k.box('#d9ccb4', 0.36, 0.3, 0.36); k.cyl(GOLD, 0.13, 0.09, 0.09, 0, 0.92, 0, 12); k.cyl(GOLD, 0.13, 0.09, 0.09, 0, 2, 0, 12)
    k.add(new THREE.CylinderGeometry(1.72, 0.12, 0.42, 4, 1, true), (x1, _y, z1) => (Math.abs(Math.abs(x1) - Math.abs(z1)) < 0.2 ? '#e3d6ba' : '#fbf5e6'), [0, 2.48, 0], [0, Math.PI / 4, 0])
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; k.add(new THREE.BoxGeometry(2.46, 0.1, 0.03), '#5b8fb0', [Math.sin(a) * 1.215, 2.67, Math.cos(a) * 1.215], [0, a, 0]) }
  })
}

const alula: Build = (k, soft) => {
  const sand = layers(['#c98a5e', '#d69a6c', '#bd7c52', '#dfa97c'], 0.17), far = layers(['#cf9a7c', '#d9a888', '#c48d70'], 0.5)
  ripples(soft, '#c08d63')
  for (const [x, z, rx, ry, s] of [[-13, -30, 7, 5, 1], [-3, -34, 5, 4.2, 2], [6, -33, 6, 5.2, 3], [16, -30, 7, 5.6, 4]]) rock(soft, rx, ry, 4, x, 0.6, z, far, s)
  // Jabal AlFil: the elephant drinking the sand.
  soft.at(-4.05, -12.5, 0.1, 0.82, () => {
    rock(soft, 1.75, 1.35, 1.15, -0.55, 2, 0, sand, 2); rock(soft, 1.25, 1.3, 1, -1.05, 0.8, 0, sand, 5); rock(soft, 0.85, 0.95, 0.85, 0.95, 2.25, 0, sand, 3)
    const trunk = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0.9, 2.45], [1.55, 2.1], [1.72, 1.3], [1.6, 0.5], [1.75, -0.2]].map(([x, y]) => new THREE.Vector3(x, y, 0))), 26, 0.36, 14), a = trunk.getAttribute('position')
    for (let i = 0; i < a.count; i++) a.setXYZ(i, a.getX(i) + 0.05 * Math.sin(a.getY(i) * 9), a.getY(i), a.getZ(i) * (1.25 + 0.12 * Math.sin(a.getY(i) * 5)))
    trunk.computeVertexNormals(); soft.add(trunk, sand); rock(soft, 0.75, 0.3, 0.7, 1.75, 0.05, 0, sand, 8)
  })
  // Hegra: Qasr al-Farid, a tomb front cut into a lone boulder.
  soft.at(3.75, -11, -0.25, 1, () => { rock(soft, 1.5, 1.75, 1.15, 0, 1.45, -0.55, sand, 7) })
  k.at(3.75, -11, -0.25, 1, () => {
    const c = '#e2a673', d = '#c68453', z = 0.52
    k.box(c, 1.75, 2.35, 0.4, 0, 0, z - 0.2); for (const x of [-0.78, -0.27, 0.27, 0.78]) { k.box('#efbb88', 0.15, 1.45, 0.06, x, 0, z + 0.02); k.box('#efbb88', 0.23, 0.09, 0.09, x, 1.45, z + 0.02) }
    k.box('#efbb88', 1.85, 0.1, 0.1, 0, 1.56, z); k.box(d, 1.75, 0.16, 0.04, 0, 1.68, z + 0.01); k.box('#efbb88', 1.92, 0.12, 0.14, 0, 1.86, z)
    for (const s of [-1, 1]) for (let i = 0; i < 5; i++) k.box(c, 0.17 * (5 - i), 0.12, 0.3, s * (0.88 - 0.085 * (5 - i)), 2.3 + i * 0.12, z - 0.15)
    k.box(DARK, 0.28, 0.62, 0.02, 0, 0, z + 0.03); k.flat('#efbb88', [[-0.27, 0], [0.27, 0], [0, 0.2]], 0, 0.66, z + 0.05)
  })
  for (const [x, z, h, l] of [[-1.05, -9.6, 1.8, -0.04], [1.6, -10, 1.9, 0.04]]) palm(soft, x, z, h, l)
  rock(soft, 0.5, 0.32, 0.4, -2.35, 0.12, -1, sand, 4); rock(soft, 0.42, 0.26, 0.36, 2.45, 0.1, -0.5, sand, 6)
}

const CITIES: Record<RegionId, Build> = { buraydah, riyadh, khobar, abha, jeddah, makkah, madinah, alula }

/** Adds one city's landmarks to `g`; the returned moves animate it, given seconds. */
export function buildCity(id: RegionId, g: THREE.Group): Move[] {
  const k = new Kit(), soft = new Kit(), moves: Move[] = []
  CITIES[id](k, soft, g, moves)
  g.add(k.mesh(), soft.mesh(false)); moves.forEach(f => f(0))
  return moves
}
