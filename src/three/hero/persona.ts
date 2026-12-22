import * as THREE from 'three'
import type { VRM, VRMHumanBoneName } from '@pixiv/three-vrm'
import type { MToonMaterial } from '@pixiv/three-vrm'
import { toonMat } from '../toon'

/**
 * "Painted" hero: a hand-drawn film look with flat colours, soft ink and simple shapes, wearing a thobe and shemagh.
 * Everything here is drawn in code; no photo or picture is stored or loaded.
 * Raw bind space: metres, y up, the face looks towards -z.
 */
const S = 1024
/** Head size: a little larger than the anime hero's, closer to a drawn film character. Head props were modelled for 0.9. */
const HEAD = 0.98, GROW = HEAD / 0.9
const NO_OUTLINE = { outlineParameters: { visible: false } }
const bell = (d: number, r: number) => { const t = Math.min(1, Math.abs(d) / r); return (1 - t * t) ** 2 }
const step = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
const tex = (c: HTMLCanvasElement) => { const t = new THREE.CanvasTexture(c); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t }
const canvas = (w = S, h = S) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d', { willReadFrequently: true })!] as const }

function warpFace(p: THREE.Vector3) {
  const side = Math.sign(p.x), ax = Math.abs(p.x)
  // Small calm eyes instead of tall anime ones.
  const ey = bell(ax - 0.04, 0.04) * bell(p.y - 1.603, 0.045); p.y -= (p.y - 1.601) * 0.1 * ey
  // Fuller cheeks and a rounder, wider jaw.
  const jaw = bell(p.y - 1.532, 0.062); p.x += side * ax * 0.17 * jaw * step(0.004, 0.045, ax)
  const sq = bell(p.y - 1.507, 0.03); p.x += side * 0.004 * sq * bell(ax - 0.026, 0.03)
  p.x += side * 0.0045 * bell(p.y - 1.575, 0.04) * step(0.03, 0.07, ax)
  if (p.z > -0.035 && ax > 0.078) p.x = side * (0.078 + (Math.abs(p.x) - 0.078) * 0.45) // ears closer to the head
  if (p.z < -0.05) { const chin = bell(p.x, 0.05) * bell(p.y - 1.507, 0.03); p.z -= 0.004 * chin; p.y -= 0.002 * chin }
  // Broader nose with a rounder tip.
  if (p.z < -0.095) { const n = bell(p.x, 0.022) * bell(p.y - 1.564, 0.02); p.x += p.x * 1.15 * n; p.z += 0.004 * n; const br = bell(p.x, 0.016) * bell(p.y - 1.59, 0.03); p.x += p.x * 0.35 * br; p.z -= 0.002 * br }
  // Slightly wider mouth, corners lifted in an easy smile.
  if (p.z < -0.05) { p.x += p.x * 0.2 * bell(p.y - 1.536, 0.018) * bell(ax, 0.05); p.y += 0.003 * bell(ax - 0.031, 0.026) * bell(p.y - 1.537, 0.022) }
  return p
}
function warpGeometry(g: THREE.BufferGeometry, f: (p: THREE.Vector3) => THREE.Vector3, cache: Map<unknown, THREE.BufferAttribute>) {
  const src = g.getAttribute('position') as THREE.BufferAttribute, n = g.clone(), a = new THREE.Vector3(), b = new THREE.Vector3()
  const run = (key: unknown, make: () => THREE.BufferAttribute) => { if (!cache.has(key)) cache.set(key, make()); return cache.get(key)! }
  n.setAttribute('position', run(src, () => { const o = src.clone(); for (let i = 0; i < o.count; i++) { f(a.fromBufferAttribute(src, i)); o.setXYZ(i, a.x, a.y, a.z) } return o }))
  const m = g.morphAttributes.position as THREE.BufferAttribute[] | undefined
  if (m) n.morphAttributes.position = m.map(t => run(t, () => { const o = t.clone(); for (let i = 0; i < o.count; i++) { a.fromBufferAttribute(src, i); b.fromBufferAttribute(t, i).add(a); f(a); f(b); o.setXYZ(i, b.x - a.x, b.y - a.y, b.z - a.z) } return o }))
  n.morphTargetsRelative = g.morphTargetsRelative
  return n
}

const INK = '#1c1412'
/** Drawn-film face: one warm tone, one soft shadow tone, and simple brush shapes for the features. */
function paintFace(base: CanvasImageSource) {
  const [c, g] = canvas(); g.drawImage(base, 0, 0, S, S)
  const u = (v: number) => v * S, both = (f: () => void) => { f(); g.save(); g.translate(S, 0); g.scale(-1, 1); f(); g.restore() }
  const soft = (px: number, f: () => void) => { g.save(); g.filter = `blur(${px}px)`; f(); g.restore() }
  /** Closed shape from [x, y] starts and [cx, cy, x, y] curves, in face units. */
  const blob = (fill: string, pts: number[][]) => { g.fillStyle = fill; g.beginPath(); g.moveTo(u(pts[0][0]), u(pts[0][1])); for (const q of pts.slice(1)) if (q.length === 2) g.lineTo(u(q[0]), u(q[1])); else g.quadraticCurveTo(u(q[0]), u(q[1]), u(q[2]), u(q[3])); g.closePath(); g.fill() }
  const line = (col: string, w: number, pts: number[]) => { g.strokeStyle = col; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.moveTo(u(pts[0]), u(pts[1])); g.quadraticCurveTo(u(pts[2]), u(pts[3]), u(pts[4]), u(pts[5])); g.stroke() }
  const [r0, g0, b0] = g.getImageData(u(0.3), u(0.68), 1, 1).data
  g.fillStyle = `rgba(${r0},${g0},${b0},.86)`; g.fillRect(0, 0, S, S)
  const SHADE = (a: number) => `rgba(168,84,44,${a})`
  // Shadow shapes: under the hair, beside the eyes and along the jaw; a little colour in the cheeks.
  soft(16, () => { g.fillStyle = SHADE(0.26); g.fillRect(0, 0, S, u(0.33)); both(() => blob(SHADE(0.24), [[0, 0.4], [0.13, 0.5, 0.11, 0.66], [0.17, 0.84, 0.36, 0.95], [0.2, 1, 0, 1]])) })
  soft(26, () => both(() => { g.fillStyle = 'rgba(226,104,72,.2)'; g.beginPath(); g.ellipse(u(0.235), u(0.675), u(0.075), u(0.045), 0, 0, 7); g.fill() }))
  soft(6, () => both(() => blob(SHADE(0.24), [[0.45, 0.49], [0.34, 0.455, 0.235, 0.485], [0.34, 0.49, 0.43, 0.53]])))
  // Trimmed sideburn and a faint shaved line, never a hard strap.
  soft(5, () => both(() => blob('rgba(28,20,18,.9)', [[0.015, 0.5], [0.066, 0.5], [0.074, 0.58, 0.05, 0.655], [0.03, 0.62, 0.015, 0.6]])))
  soft(13, () => both(() => line('rgba(40,26,22,.4)', u(0.03), [0.052, 0.66, 0.11, 0.86, 0.36, 0.925])))
  // Brows: one full brush stroke each, level at the nose and thinning outwards.
  soft(1.6, () => both(() => blob(INK, [[0.434, 0.44], [0.424, 0.416, 0.39, 0.411], [0.31, 0.392, 0.25, 0.408], [0.212, 0.42, 0.186, 0.45], [0.24, 0.434, 0.29, 0.433], [0.35, 0.433, 0.42, 0.46], [0.436, 0.454, 0.434, 0.44]])))
  // A quiet closed smile: one line, a soft lower lip and the shadow beneath it.
  soft(2.5, () => { blob('rgb(203,118,96)', [[0.42, 0.758], [0.46, 0.742, 0.5, 0.749], [0.54, 0.742, 0.58, 0.758], [0.55, 0.8, 0.5, 0.802], [0.45, 0.8, 0.42, 0.758]]) })
  soft(4, () => blob(SHADE(0.4), [[0.45, 0.808], [0.5, 0.818, 0.55, 0.808], [0.5, 0.83, 0.45, 0.808]]))
  g.strokeStyle = 'rgba(92,38,28,.92)'; g.lineWidth = 4.5; g.lineCap = 'round'; g.beginPath(); g.moveTo(u(0.402), u(0.75)); g.quadraticCurveTo(u(0.43), u(0.766), u(0.5), u(0.767)); g.quadraticCurveTo(u(0.57), u(0.766), u(0.598), u(0.75)); g.stroke()
  // Moustache: two strokes that part under the nose and come down past the corners of the mouth.
  soft(2, () => both(() => blob(INK, [[0.496, 0.722], [0.48, 0.708, 0.455, 0.708], [0.41, 0.712, 0.382, 0.75], [0.37, 0.772, 0.372, 0.792], [0.392, 0.768, 0.418, 0.755], [0.455, 0.742, 0.496, 0.744]])))
  // Tuft under the lip running into a soft chin beard.
  soft(6, () => blob('rgba(28,20,18,.92)', [[0.462, 0.822], [0.5, 0.814, 0.538, 0.822], [0.522, 0.845, 0.526, 0.87], [0.474, 0.87], [0.478, 0.845, 0.462, 0.822]]))
  soft(9, () => blob('rgba(28,20,18,.92)', [[0.5, 0.85], [0.575, 0.858, 0.66, 0.838], [0.65, 0.93, 0.5, 0.985], [0.35, 0.93, 0.34, 0.838], [0.425, 0.858, 0.5, 0.85]]))
  // Nose: a shadow down one side and two small marks.
  soft(4, () => blob(SHADE(0.42), [[0.482, 0.53], [0.474, 0.61, 0.442, 0.662], [0.45, 0.692, 0.5, 0.69], [0.47, 0.665, 0.488, 0.6], [0.492, 0.56, 0.482, 0.53]]))
  soft(1.4, () => both(() => { line('rgba(104,46,28,.85)', 6, [0.49, 0.681, 0.476, 0.669, 0.462, 0.678]); line('rgba(104,46,28,.6)', 4, [0.448, 0.652, 0.436, 0.668, 0.45, 0.682]) }))
  return tex(c)
}
function paintIris(base: CanvasImageSource) {
  const [c, g] = canvas(); g.drawImage(base, 0, 0, S, S)
  const im = g.getImageData(0, 0, S, S), d = im.data
  for (let i = 0; i < d.length; i += 4) { const l = Math.min(1, Math.max(d[i], d[i + 1], d[i + 2] * 0.72) / 200); d[i] = 24 + 44 * l; d[i + 1] = 14 + 24 * l; d[i + 2] = 11 + 14 * l }
  g.putImageData(im, 0, 0); return tex(c)
}

// ---- thobe ------------------------------------------------------------------------------------------
// Half-width, half-depth and centre z of the robe at each height.
const ROBE: number[][] = [[1.49, 0.052, 0.05, 0.004], [1.477, 0.09, 0.07, 0.002], [1.462, 0.13, 0.087, 0.0], [1.44, 0.162, 0.102, 0.0], [1.42, 0.176, 0.112, 0.0], [1.385, 0.184, 0.124, -0.001], [1.33, 0.19, 0.136, -0.002], [1.25, 0.192, 0.147, -0.005], [1.15, 0.194, 0.156, -0.008], [1.05, 0.197, 0.16, -0.007], [0.95, 0.202, 0.16, -0.004], [0.8, 0.207, 0.158, 0.0], [0.6, 0.213, 0.158, 0.0], [0.4, 0.22, 0.162, 0.0], [0.2, 0.228, 0.168, 0.0], [0.085, 0.233, 0.173, 0.0]]
function robeAt(y: number) { let i = 0; while (i < ROBE.length - 2 && y < ROBE[i + 1][0]) i++; const a = ROBE[i], b = ROBE[i + 1], t = (y - a[0]) / (b[0] - a[0]); return [1, 2, 3].map(k => a[k] + (b[k] - a[k]) * t) }
function paintRobe() {
  const W = 2048, H = 2048, [c, g] = canvas(W, H)
  g.fillStyle = '#eef0f5'; g.fillRect(0, 0, W, H)
  const L = 1.405, yy = (y: number) => (1.49 - y) / L * H, xx = (m: number) => W / 2 + m / 1.03 * W // m = metres sideways from the front centre
  const line = (pts: number[][], col: string, w: number) => { g.strokeStyle = col; g.lineWidth = w; g.lineJoin = g.lineCap = 'round'; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(xx(x), yy(y)) : g.moveTo(xx(x), yy(y)))); g.stroke() }
  // Folds as flat, tapering shadow shapes, the way they are painted on a cel.
  const fold = (x0: number, y0: number, x1: number, y1: number, w: number) => { g.fillStyle = '#c9cde0'; g.beginPath(); g.moveTo(xx(x0), yy(y0)); g.quadraticCurveTo(xx(x0 + (x1 - x0) * 0.4), yy((y0 + y1) / 2), xx(x1 - w / 2), yy(y1)); g.lineTo(xx(x1 + w / 2), yy(y1)); g.quadraticCurveTo(xx(x0 + (x1 - x0) * 0.5 + w * 0.3), yy((y0 + y1) / 2), xx(x0), yy(y0)); g.fill() }
  g.save(); g.filter = 'blur(2px)'
  for (const f of [[-0.07, 1.12, -0.1, 0.085, 0.05], [0.1, 1.2, 0.075, 0.085, 0.06], [0.0, 0.72, -0.012, 0.085, 0.026], [0.19, 1.25, 0.2, 0.085, 0.05], [-0.2, 1.22, -0.21, 0.085, 0.05], [0.33, 1.1, 0.34, 0.085, 0.06], [-0.34, 1.15, -0.33, 0.085, 0.06], [0.46, 1.2, 0.45, 0.085, 0.06], [-0.46, 1.0, -0.45, 0.085, 0.05], [0.17, 1.4, 0.1, 1.2, 0.012], [-0.17, 1.4, -0.09, 1.22, 0.012]]) fold(...(f as [number, number, number, number, number]))
  g.restore()
  const seam = 'rgba(120,126,146,.85)'
  line([[-0.017, 1.49], [-0.017, 1.1], [0, 1.08], [0.017, 1.1], [0.017, 1.49]], seam, 4)
  for (const y of [1.385, 1.315, 1.245, 1.175]) { g.fillStyle = '#fff'; g.strokeStyle = 'rgba(110,116,136,.95)'; g.lineWidth = 4; g.beginPath(); g.ellipse(xx(0), yy(y), 9, 7, 0, 0, 7); g.fill(); g.stroke() }
  // Chest pocket on his left with a pen.
  line([[0.058, 1.315], [0.058, 1.225], [0.092, 1.212], [0.126, 1.225], [0.126, 1.315], [0.058, 1.315]], seam, 4); line([[0.058, 1.298], [0.126, 1.298]], seam, 3); line([[0.075, 1.325], [0.075, 1.285]], '#8f97a8', 9)
  line([[-0.6, 0.115], [0.6, 0.115]], 'rgba(120,126,146,.5)', 4)
  return tex(c)
}
/** Skinned cloth sharing the body's skeleton and lit like its other clothes. */
function cloth(ref: THREE.SkinnedMesh, v: number[], uv: number[], ix: number[], si: number[], sw: number[], map: THREE.Texture, tone?: number[]) {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4)); g.setIndex(ix); g.computeVertexNormals()
  const src = (Array.isArray(ref.material) ? ref.material.find(x => !(x as MToonMaterial).isOutline) : ref.material) as MToonMaterial, mt = src.clone()
  mt.map = map; mt.shadeMultiplyTexture = map; mt.color.set(tone ? '#ffffff' : '#fdfbf6'); mt.shadeColorFactor.set(tone ? '#c9a8b4' : '#c6c0d6'); mt.emissiveMap = null; mt.emissive.set(0); mt.side = THREE.DoubleSide; mt.userData = NO_OUTLINE; mt.needsUpdate = true
  if (tone) { g.setAttribute('color', new THREE.Float32BufferAttribute(tone, 3)); mt.vertexColors = true; mt.userData = {} }
  const m = new THREE.SkinnedMesh(g, mt); m.castShadow = true; m.frustumCulled = false; m.bind(ref.skeleton, ref.bindMatrix); return m
}
const boneIndex = (ref: THREE.SkinnedMesh, vrm: VRM, names: readonly VRMHumanBoneName[]) => names.map(n => ref.skeleton.bones.indexOf(vrm.humanoid.getRawBoneNode(n) as THREE.Bone))
/** Straight, roomy sleeves with a plain cuff. The arm lies along x in the bind pose. */
function makeSleeve(ref: THREE.SkinnedMesh, vrm: VRM, side: 'left' | 'right') {
  const dir = side === 'left' ? -1 : 1, COLS = 28, ROWS = 26, X0 = 0.1, X1 = 0.612, v: number[] = [], uv: number[] = [], ix: number[] = [], si: number[] = [], sw: number[] = []
  const P = [[0.1, 0.02], [0.115, 0.036], [0.14, 0.052], [0.18, 0.069], [0.26, 0.075], [0.367, 0.071], [0.5, 0.066], [0.6, 0.068], [0.612, 0.066]]
  const rad = (x: number) => { let i = 0; while (i < P.length - 2 && x > P[i + 1][0]) i++; const t = (x - P[i][0]) / (P[i + 1][0] - P[i][0]); return P[i][1] + (P[i + 1][1] - P[i][1]) * t }
  const bones = boneIndex(ref, vrm, [`${side}Shoulder`, `${side}UpperArm`, `${side}LowerArm`, `${side}Hand`])
  for (let r = 0; r <= ROWS; r++) for (let c = 0; c <= COLS; c++) {
    const t = r / ROWS, x = X0 + (X1 - X0) * (r < 7 ? (r / 7) ** 1.4 * 0.16 : 0.16 + (r - 7) / (ROWS - 7) * 0.84), a = c / COLS * Math.PI * 2, R = rad(x), wr = Math.sin(a * 2 + x * 40) * 0.0025 * step(0.18, 0.3, x)
    v.push(dir * x, 1.392 - 0.002 * step(0.2, 0.6, x) + Math.sin(a) * (R + wr), -0.006 - 0.014 * step(0.3, 0.6, x) + Math.cos(a) * (R * 0.94 + wr)); uv.push(c / COLS, t)
    const el = step(0.31, 0.425, x), sh = 0.45 * (1 - step(0.1, 0.17, x)); si.push(...bones); sw.push(sh, (1 - sh) * (1 - el), (1 - sh) * el, 0)
    if (r < ROWS && c < COLS) { const i = r * (COLS + 1) + c; ix.push(i, i + 1, i + COLS + 1, i + 1, i + COLS + 2, i + COLS + 1) }
  }
  if (dir < 0) for (let i = 0; i < ix.length; i += 3) [ix[i], ix[i + 1]] = [ix[i + 1], ix[i]]
  const [c, g] = canvas(512, 512); g.fillStyle = '#eef0f5'; g.fillRect(0, 0, 512, 512); g.fillStyle = '#c9cde0'
  for (const [a, y, w, h] of [[60, 150, 60, 210], [190, 90, 46, 300], [300, 210, 70, 170], [420, 120, 50, 260]]) { g.beginPath(); g.moveTo(a, y); g.quadraticCurveTo(a + w * 1.3, y + h * 0.4, a + w * 0.4, y + h); g.quadraticCurveTo(a + w * 0.5, y + h * 0.4, a, y); g.fill() }
  g.strokeStyle = 'rgba(120,126,146,.8)'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, 462); g.lineTo(512, 462); g.stroke()
  return cloth(ref, v, uv, ix, si, sw, tex(c))
}
function makeRobe(ref: THREE.SkinnedMesh, vrm: VRM) {
  const COLS = 72, ROWS = 60, v: number[] = [], uv: number[] = [], ix: number[] = [], si: number[] = [], sw: number[] = []
  const bones = boneIndex(ref, vrm, ['hips', 'spine', 'chest', 'upperChest'])
  for (let r = 0; r <= ROWS; r++) for (let c = 0; c <= COLS; c++) {
    const y = 1.49 - 1.405 * r / ROWS, a = c / COLS * Math.PI * 2 - Math.PI, [w, d, z] = robeAt(y) // a = 0 → front
    const k = step(1.0, 0.2, y), fold = (Math.sin(a * 7) * 0.007 + Math.sin(a * 11 + 1) * 0.004) * k
    const sx = Math.sin(a), sz = Math.cos(a), e = 0.86, px = Math.sign(sx) * Math.abs(sx) ** e, pz = Math.sign(sz) * Math.abs(sz) ** e
    v.push(-px * (w + fold), y, z - pz * (d + fold)); uv.push(0.5 + (a / (Math.PI * 2)), r / ROWS)
    const h = y > 1.35 ? [0, 0, 0.2, 0.8] : y > 1.27 ? [0, 0.1, 0.5, 0.4] : y > 1.18 ? [0.1, 0.4, 0.4, 0.1] : y > 1.08 ? [0.5, 0.4, 0.1, 0] : [1, 0, 0, 0]
    si.push(...bones); sw.push(...h)
    if (r < ROWS && c < COLS) { const i = r * (COLS + 1) + c; ix.push(i, i + 1, i + COLS + 1, i + 1, i + COLS + 2, i + COLS + 1) }
  }
  return cloth(ref, v, uv, ix, si, sw, paintRobe())
}
/** Band collar, open in a small notch at the throat. Avatar axes: z forward. */
function makeCollar() {
  const COLS = 40, prof = [[-0.062, 0.128, 0.09], [-0.036, 0.094, 0.08], [-0.012, 0.068, 0.068], [0.012, 0.06, 0.063], [0.034, 0.058, 0.061]], v: number[] = [], ix: number[] = []
  prof.forEach(([y, w, d], r) => { for (let c = 0; c <= COLS; c++) {
    const t = r / (prof.length - 1), gap = 0.1 + 0.28 * Math.max(0, t - 0.5), a = gap + c / COLS * (Math.PI * 2 - gap * 2), f = Math.cos(a)
    v.push(Math.sin(a) * w, y - 0.012 * Math.max(0, f), f * d + 0.004); if (r < prof.length - 1 && c < COLS) { const i = r * (COLS + 1) + c; ix.push(i, i + 1, i + COLS + 1, i + 1, i + COLS + 2, i + COLS + 1) }
  } })
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setIndex(ix); g.computeVertexNormals()
  const o = new THREE.Group(), m = new THREE.Mesh(g, toonMat('#efebe6', { side: THREE.DoubleSide })); o.add(m)
  const edge = (r: number) => new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: COLS + 1 }, (_, c) => new THREE.Vector3().fromArray(v, (r * (COLS + 1) + c) * 3))), 60, 0.0014, 5), toonMat('#a9aebd'))
  o.add(edge(4), edge(2)); return o
}

// ---- shemagh ----------------------------------------------------------------------------------------
/** The weave, laid out in metres from the hem: selvedge, stripes, a zigzag border, then the red check. 512 px = 0.2 m. */
function weave() {
  const W = 512, H = 2048, M = 2560, q = 32, [c, g] = canvas(W, H), red = '#b3243a', white = '#fbf3ee'
  g.fillStyle = white; g.fillRect(0, 0, W, H); g.fillStyle = red
  for (let y = 0; y < H; y += q) for (let x = -q; x < W; x += q) {
    const k = q / 8, X = x + (Math.round(y / q) % 2) * q / 2
    g.beginPath(); g.moveTo(X - 0.4 * k, y + 1 * k); g.lineTo(X + 4.8 * k, y - 0.7 * k); g.lineTo(X + 6 * k, y + 2 * k); g.lineTo(X + 8.2 * k, y + 3.2 * k); g.lineTo(X + 5.6 * k, y + 6.8 * k); g.lineTo(X + 2.4 * k, y + 7.7 * k); g.lineTo(X + 1.5 * k, y + 4.6 * k); g.closePath(); g.fill()
  }
  const band = (from: number, to: number, col: string) => { g.fillStyle = col; g.fillRect(0, from * M, W, (to - from) * M) }
  band(0, 0.166, white); band(0.034, 0.038, red); band(0.044, 0.062, '#c4394c'); band(0.068, 0.072, red); band(0.146, 0.15, red); band(0.155, 0.163, '#c4394c')
  g.strokeStyle = red; g.lineWidth = 11; for (let i = 0; i < 6; i++) { g.beginPath(); for (let x = -32; x <= W + 32; x += 32) { const y = (0.083 + i * 0.0105) * M + (Math.round(x / 32) % 2 ? 9 : -9); if (x < 0) g.moveTo(x, y); else g.lineTo(x, y) } g.stroke() }
  const t = tex(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t
}
/**
 * Red shemagh: crown, a forehead edge with its centre crease, sides that open beside the cheeks and rest on the
 * shoulders in two points, and two long ends down the chest. The head turns the upper part, the chest carries the rest.
 * Written in metres from the head bone: x to the side, y up, z forward.
 */
function makeShemagh(ref: THREE.SkinnedMesh, vrm: VRM): THREE.Object3D[] {
  const v: number[] = [], uv: number[] = [], ix: number[] = [], si: number[] = [], sw: number[] = [], tone: number[] = []
  const bones = boneIndex(ref, vrm, ['head', 'upperChest']), at = new THREE.Vector3().setFromMatrixPosition(ref.skeleton.boneInverses[bones[0]].clone().invert())
  const put = (x: number, y: number, z: number, m: number, fromHem: number, shade: number) => {
    const h = step(-0.13, -0.045, y), k = (1 + (GROW - 1) * h) / (HEAD * h + 1 - h) // undo the head bone's scale
    v.push(at.x - x * k, at.y + y * k, at.z - z * k); uv.push(m / 0.2, fromHem / 0.8); si.push(bones[0], bones[1], 0, 0); sw.push(h, 1 - h, 0, 0); tone.push(shade, shade * 0.98, shade)
  }
  const sheet = (cols: number, rows: number, f: (u: number, t: number) => void) => {
    const b = v.length / 3
    for (let r = 0; r <= rows; r++) for (let c = 0; c <= cols; c++) { f(c / cols, r / rows); if (r < rows && c < cols) { const i = b + r * (cols + 1) + c; ix.push(i, i + cols + 1, i + 1, i + 1, i + cols + 1, i + cols + 2) } }
  }
  const pick = (K: number[][], x: number) => { let i = 0; while (i < K.length - 2 && x > K[i + 1][0]) i++; const t = Math.min(1, Math.max(0, (x - K[i][0]) / (K[i + 1][0] - K[i][0]))); return K[i][1] + (K[i + 1][1] - K[i][1]) * t }
  const D = Math.PI / 180, cy = 0.108, TOP = 0.152

  // Crown
  sheet(48, 14, (u, t) => {
    const a = u * Math.PI * 2, th = t * 1.2, x = Math.sin(th) * Math.sin(a), z = Math.sin(th) * Math.cos(a), crease = step(0.1, 0.9, z)
    const lift = 1 + 0.03 * crease * bell(x, 0.13) - 0.025 * crease * bell(Math.abs(x) - 0.2, 0.12)
    put(x * 0.107, cy + Math.cos(th) * 0.112 * lift, 0.002 + z * 0.119, x * 0.12 + 0.1, 0.42 + z * 0.12, 1 - 0.16 * crease * bell(Math.abs(x) - 0.17, 0.09) - 0.2 * step(0.88, 1, t))
  })
  // Sides and back
  const hem = [[40, -0.165], [62, -0.225], [88, -0.3], [112, -0.235], [140, -0.3], [180, -0.44]], edge = [[-0.22, 40], [-0.13, 46], [-0.07, 54], [0, 60], [0.07, 60], [0.15, 56]]
  const side = (a: number, y: number): [number, number, number, number] => {
    const s = Math.sin(a), c = Math.cos(a), deg = Math.acos(c) / D, open = step(0.15, 0.03, y), sh = step(-0.05, -0.15, y), low = step(-0.14, -0.42, y), tip = bell(deg - 88, 34) * step(-0.17, -0.3, y)
    const wave = Math.sin(a * 9 + 0.6) * 0.6 + Math.sin(a * 15 + 2) * 0.4, amp = 0.0015 + 0.008 * step(0.11, -0.08, y)
    const rx = 0.111 + 0.03 * open * step(125, 85, deg) + 0.012 * open - 0.016 * bell(y + 0.065, 0.055) + 0.092 * sh + 0.018 * low + 0.04 * tip + wave * amp
    const rz = c > 0 ? 0.121 + 0.012 * open + 0.03 * sh + 0.02 * low + wave * amp : 0.122 + 0.016 * open + 0.042 * sh + 0.07 * low + wave * amp
    return [s * rx, y - 0.012 * tip, 0.002 + c * rz, 1 - 0.26 * step(0.1, -0.85, wave) * step(0.12, 0, y) - 0.2 * step(TOP - 0.03, TOP, y)]
  }
  const sideAt = (u: number, t: number) => {
    const guess = 180 - Math.abs(u * 2 - 1) * 140, bottom = pick(hem, guess), y = TOP + (bottom - TOP) * t, a0 = pick(edge, y) * D, a = a0 + u * (Math.PI * 2 - 2 * a0)
    return { a, y, bottom }
  }
  sheet(110, 46, (u, t) => { const { a, y, bottom } = sideAt(u, t), [x, Y, z, k] = side(a, y); put(x, Y, z, a * 0.17, (y - bottom) * 1.1, k) })
  // Forehead edge, creased in the middle
  const brow = (a: number) => 0.122 - 0.02 * (Math.abs(a) / (70 * D)) ** 2.5 + 0.011 * bell(a, 0.16) + 0.0025 * Math.sin(Math.abs(a) * 9)
  const front = (u: number, t: number) => {
    const a = (u * 2 - 1) * 70 * D, y = TOP + (brow(a) - TOP) * t, ridge = bell(a, 0.13) * 0.007 * t
    return [Math.sin(a) * (0.112 + 0.005 * t), y, 0.002 + Math.cos(a) * (0.1215 + 0.006 * t) + ridge, 1 - 0.24 * bell(Math.abs(a) - 0.15, 0.08) - 0.22 * (1 - t), a] as const
  }
  sheet(56, 6, (u, t) => { const [x, y, z, k, a] = front(u, t); put(x, y, z, a * 0.12 + 0.1, 0.4 + y, k) })
  // The two ends
  const path = new THREE.CatmullRomCurve3([[0.106, 0.128, 0.05], [0.13, 0.065, 0.05], [0.134, 0.005, 0.056], [0.119, -0.065, 0.078], [0.09, -0.135, 0.122], [0.076, -0.21, 0.143], [0.075, -0.33, 0.158], [0.08, -0.46, 0.166], [0.086, -0.57, 0.17]].map(([x, y, z]) => new THREE.Vector3(x, y, z)))
  const end = (s: number, w: number, t: number): [number, number, number, number, number] => {
    const p = path.getPointAt(t), f = step(0.12, 0.42, t), wide = 0.036 + 0.052 * step(0.1, 0.5, t) - 0.022 * step(0.7, 1, t), ax = 0.4 + 0.58 * f, az = -0.92 + 0.72 * f
    const puff = 0.007 * Math.sin(Math.PI * w) + 0.0045 * Math.sin(Math.PI * 3 * w + 0.4) * step(0.15, 0.4, t), slant = -0.075 * w * step(0.55, 1, t)
    return [s * (p.x + ax * wide * w - az * puff * 0.9 + 0.004), p.y + slant, p.z + az * wide * w + puff * (0.4 + 0.6 * f) + 0.005, 1 - 0.24 * step(0.2, -0.9, Math.sin(Math.PI * 3 * w + 0.4)) * step(0.15, 0.4, t) - 0.12 * step(0.75, 1, w), wide * w]
  }
  const LEN = path.getLength()
  for (const s of [-1, 1]) sheet(12, 56, (u, t) => { const w = s > 0 ? u : 1 - u, [x, y, z, k, m] = end(s, w, t); put(x, y, z, m, (1 - t) * LEN, k) })
  // Plain white selvedge along the open edges
  const strip = (n: number, a: (t: number) => readonly number[], b: (t: number) => readonly number[]) => sheet(1, n, (u, t) => { const q = (u ? b : a)(t); put(q[0], q[1], q[2], 0.01, 0.012, 0.98) })
  const push = (q: readonly number[], d: number) => [q[0] * (1 + d * 0.1), q[1], q[2] + d * 0.03]
  strip(48, t => push(front(t, 1), 0.02), t => push(front(t, 0.92), 0.05))
  for (const s of [-1, 1]) strip(56, t => push(end(s, -0.01, t), 0), t => push(end(s, 0.045, t), 0.06))

  const scarf = cloth(ref, v, uv, ix, si, sw, weave(), tone)
  // Agal: two thick black cords, worn a little lower at the front.
  const agal = new THREE.Group()
  for (const [y, k] of [[0.149, 1.045], [0.1675, 1.015]]) for (const [r, col, up] of [[0.0098, '#18171b', 0], [0.0032, '#3a3840', 0.0078]] as Array<[number, string, number]>) {
    const ring = new THREE.EllipseCurve(0, 0, 0.1115 * k, 0.1235 * k, 0, Math.PI * 2), pts = ring.getPoints(72).slice(0, -1).map(q => new THREE.Vector3(q.x * (1 + up * 0.6), y + up - q.y * 0.05, 0.002 + q.y * (1 + up * 0.6)))
    const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 96, r, 10, true), toonMat(col)); if (up) m.material.userData = NO_OUTLINE; else m.castShadow = true; agal.add(m)
  }
  return [scarf, agal]
}
function makeGlasses() {
  const o = new THREE.Group(), metal = toonMat('#8d8078'), W = 0.031, H = 0.0165, wire = (pts: number[][], r = 0.0009) => o.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...(p as [number, number, number])))), 16, r, 6), metal))
  for (const s of [-1, 1]) {
    const sh = new THREE.Shape(), k = 0.007, w = W, h = H; sh.moveTo(-w + k, -h); sh.lineTo(w - k * 1.6, -h); sh.quadraticCurveTo(w, -h, w, -h + k * 1.6); sh.lineTo(w, h - k * 0.6); sh.quadraticCurveTo(w, h, w - k * 0.6, h); sh.lineTo(-w + k * 0.6, h); sh.quadraticCurveTo(-w, h, -w, h - k * 0.6); sh.lineTo(-w, -h + k); sh.quadraticCurveTo(-w, -h, -w + k, -h)
    const lens = new THREE.Group(), glass = new THREE.Mesh(new THREE.ShapeGeometry(sh, 8), new THREE.MeshBasicMaterial({ color: '#cfd6ff', transparent: true, opacity: 0.13, side: THREE.DoubleSide, depthWrite: false, userData: NO_OUTLINE }))
    const rim = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(sh.getSpacedPoints(48).map(p => new THREE.Vector3(p.x, p.y, 0)), true), 96, 0.00055, 5, true), new THREE.MeshBasicMaterial({ color: '#d9dcf2', transparent: true, opacity: 0.85, userData: NO_OUTLINE }))
    lens.add(glass, rim); lens.scale.x = s; lens.position.set(s * 0.0405, 0, 0); lens.rotation.y = s * 0.16; o.add(lens)
    wire([[s * 0.071, 0.008, -0.006], [s * 0.083, 0.008, -0.02], [s * 0.09, 0.006, -0.055], [s * 0.09, 0.002, -0.105]], 0.0011)
  }
  wire([[-0.0085, 0.006, 0.002], [0, 0.009, 0.005], [0.0085, 0.006, 0.002]], 0.0011)
  o.position.set(0, 0.056, 0.11); return o
}

// ---- hair -------------------------------------------------------------------------------------------
/** Short thick black hair: a close cap plus painted clumps combed forward and to the side. Head space, z forward. */
function makeHair(short: boolean) {
  const cy = 0.107, cz = 0.0, X = short ? 0.1 : 0.105, Y = short ? 0.112 : 0.121, Z = short ? 0.115 : 0.12, wrapA = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))
  // Lowest point of the hair around the head: forehead, temple, sideburn, over the ear, nape.
  const KEY = [[0, 0.152], [0.55, 0.147], [0.95, 0.12], [1.2, 0.07], [1.44, 0.062], [1.62, 0.106], [2.0, 0.088], [2.5, 0.05], [Math.PI, 0.042]]
  const hem = (a: number) => { const b = Math.abs(wrapA(a)); let i = 0; while (i < KEY.length - 2 && b > KEY[i + 1][0]) i++; const t = step(KEY[i][0], KEY[i + 1][0], b); return KEY[i][1] + (KEY[i + 1][1] - KEY[i][1]) * t }
  const phiAt = (y: number) => Math.acos(Math.max(-0.95, Math.min(1, (y - cy) / Y)))
  const at = (a: number, phi: number, k: number) => { const low = phi > 1.57 ? 1 - 0.4 * (phi - 1.57) : Math.sin(phi); return new THREE.Vector3(Math.sin(a) * X * low * k, cy + Math.cos(phi) * Y * k, cz + Math.cos(a) * Z * low * k) }
  const v: number[] = [], ix: number[] = [], col: number[] = [], paint = (k: number, n: number) => { for (let i = 0; i < n; i++) col.push(k, k, k) }
  const COLS = 64, ROWS = 16
  for (let r = 0; r <= ROWS; r++) for (let c = 0; c <= COLS; c++) { const a = c / COLS * Math.PI * 2; v.push(...at(a, phiAt(hem(a) + 0.004) * r / ROWS, 1.0).toArray()); paint(0.7, 1); if (r < ROWS && c < COLS) { const i = r * (COLS + 1) + c; ix.push(i, i + COLS + 1, i + 1, i + 1, i + COLS + 1, i + COLS + 2) } }
  let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const clump = (a: number, phi0: number, drop: number, w: number, lift: number, sweep: number) => {
    const N = 9, base = v.length / 3, end = phiAt(hem(a + sweep) - drop), tone = 0.8 + rnd() * 0.4
    for (let i = 0; i <= N; i++) {
      const t = i / N, phi = phi0 + (end - phi0) * t, az = a + sweep * t * t, half = w * Math.sin(Math.PI * Math.min(1, 0.22 + t * 0.7)) ** 0.8, da = half / (X * Math.max(0.35, Math.sin(Math.min(phi, 1.57)))), k = 1.012 + lift * Math.sin(Math.PI * Math.min(1, t * 0.9 + 0.08))
      v.push(...at(az - da, phi, k - 0.012).toArray(), ...at(az, phi, k + 0.03 * (1 - t)).toArray(), ...at(az + da, phi, k - 0.012).toArray()); paint(tone * 0.85, 1); paint(tone * (t > 0.3 && t < 0.55 ? 1.9 : 1), 1); paint(tone * 0.85, 1)
      if (i < N) { const q = base + i * 3; ix.push(q, q + 3, q + 1, q + 1, q + 3, q + 4, q + 1, q + 4, q + 2, q + 2, q + 4, q + 5) }
    }
  }
  if (!short) {
    for (let i = 0; i < 46; i++) { const a = i / 46 * Math.PI * 2 + (rnd() - 0.5) * 0.06, f = Math.cos(a) > 0.45; clump(a, 0.5 + rnd() * 0.2, f ? rnd() * 0.013 : rnd() * 0.003, 0.018 + rnd() * 0.006, f ? 0.06 : 0.025, f ? 0.26 + rnd() * 0.2 : 0.1) }
    for (let i = 0; i < 26; i++) { const a = i / 26 * Math.PI * 2 + (rnd() - 0.5) * 0.12, f = Math.cos(a) > 0.3; clump(a, 0.02 + rnd() * 0.15, (f ? -0.012 : -0.05) - rnd() * 0.015, 0.028 + rnd() * 0.006, 0.11 + rnd() * 0.035, 0.32 + rnd() * 0.15) }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(ix); g.computeVertexNormals()
  const m = new THREE.Mesh(g, toonMat('#231d1f', { side: THREE.DoubleSide, vertexColors: true })); m.castShadow = true; return m
}

type Host = { vrm?: VRM; bone(n: 'head' | 'neck'): THREE.Object3D | undefined; attach(b: THREE.Object3D, o: THREE.Object3D): THREE.Object3D }
export interface Persona { thobe(on: boolean): void; head(shemagh: boolean): void; glasses(on: boolean): void }

/** Repaint a freshly loaded hero once, then switch his clothes on and off. */
export function makePersona(h: Host): Persona {
  const vrm = h.vrm!, cache = new Map<unknown, THREE.BufferAttribute>(), pants: THREE.Object3D[] = []
  let skin: MToonMaterial | undefined, tops: THREE.SkinnedMesh | undefined, face: THREE.Texture | undefined, iris: THREE.Texture | undefined
  vrm.scene.traverse(q => {
    const m = q as THREE.SkinnedMesh; if (!m.isMesh) return
    const mats = (Array.isArray(m.material) ? m.material : [m.material]) as MToonMaterial[], name = mats[0].name
    if (/Face|Eye/.test(name)) m.geometry = warpGeometry(m.geometry, warpFace, cache)
    for (const x of mats) {
      const swap = (t: THREE.Texture) => { x.map = t; if (!x.isOutline) x.shadeMultiplyTexture = t; x.needsUpdate = true }
      if (/Face_00_SKIN/.test(name) && !x.isOutline) skin ??= x
      if (/Face_00_SKIN/.test(name)) swap(face ??= paintFace(x.map!.image as CanvasImageSource))
      if (/EyeIris/.test(name)) swap(iris ??= paintIris(x.map!.image as CanvasImageSource))
    }
    if (/EyeIris|EyeHighlight/.test(name)) { // smaller irises
      const a = (m.geometry.getAttribute('position') as THREE.BufferAttribute).clone(), id = m.geometry.index!, seen = new Set<number>(); for (let i = 0; i < id.count; i++) seen.add(id.getX(i))
      for (const i of seen) { const x = Math.sign(a.getX(i)) * 0.0375; a.setXYZ(i, x + (a.getX(i) - x) * 0.94, a.getY(i), a.getZ(i)) }
      m.geometry.setAttribute('position', a)
    }
    if (/Tops/.test(name)) tops = m
    if (/Bottoms/.test(name)) pants.push(m)
    if (/FaceBrow|HAIR/.test(name)) m.visible = false
  })
  // The stock head is open behind the ears, where long hair used to cover it: close it with plain skin.
  const plug = new THREE.SphereGeometry(1, 24, 16); plug.scale(0.08, 0.088, 0.08).translate(0, 0.048, -0.014)
  const puv = plug.getAttribute('uv'); for (let i = 0; i < puv.count; i++) puv.setXY(i, 0.3, 0.68)
  h.bone('head')!.scale.setScalar(HEAD)
  const onHead = (o: THREE.Object3D, k = 1) => { h.attach(h.bone('head')!, o).scale.setScalar(k); return o }
  const collar = makeCollar(); collar.position.y = 0.03; h.attach(h.bone('neck')!, collar)
  const robe = [makeRobe(tops!, vrm), makeSleeve(tops!, vrm, 'left'), makeSleeve(tops!, vrm, 'right')]; tops!.parent!.add(...robe)
  const hair = onHead(makeHair(false)), under = onHead(makeHair(true)), [scarf, agal] = makeShemagh(tops!, vrm), specs = onHead(makeGlasses())
  tops!.parent!.add(scarf); onHead(agal, 1 / 0.9)
  onHead(new THREE.Mesh(plug, skin!))
  const p: Persona = {
    thobe(on) { for (const o of [collar, ...robe]) o.visible = on; tops!.visible = !on; for (const o of pants) o.visible = !on },
    head(on) { scarf.visible = agal.visible = under.visible = on; hair.visible = !on },
    glasses(on) { specs.visible = on },
  }
  p.thobe(false); p.head(false); p.glasses(false)
  return p
}
