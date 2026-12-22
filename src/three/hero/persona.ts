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
const NO_OUTLINE = { outlineParameters: { visible: false } }
const bell = (d: number, r: number) => { const t = Math.min(1, Math.abs(d) / r); return (1 - t * t) ** 2 }
const step = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
const tex = (c: HTMLCanvasElement) => { const t = new THREE.CanvasTexture(c); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t }
const canvas = (w = S, h = S) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d', { willReadFrequently: true })!] as const }

function warpFace(p: THREE.Vector3) {
  const side = Math.sign(p.x), ax = Math.abs(p.x)
  // Calmer, narrower eyes than the stock anime ones.
  const ey = bell(ax - 0.04, 0.034) * bell(p.y - 1.603, 0.034); p.y -= (p.y - 1.606) * 0.04 * ey
  // Fuller cheeks and a rounder, wider jaw.
  const jaw = bell(p.y - 1.532, 0.062); p.x += side * ax * 0.17 * jaw * step(0.004, 0.045, ax)
  const sq = bell(p.y - 1.507, 0.03); p.x += side * 0.004 * sq * bell(ax - 0.026, 0.03)
  p.x += side * 0.0045 * bell(p.y - 1.575, 0.04) * step(0.03, 0.07, ax)
  if (p.z > -0.035 && ax > 0.078) p.x = side * (0.078 + (Math.abs(p.x) - 0.078) * 0.45) // ears closer to the head
  if (p.z < -0.05) { const chin = bell(p.x, 0.05) * bell(p.y - 1.507, 0.03); p.z -= 0.004 * chin; p.y -= 0.002 * chin }
  // Broader nose with a rounder tip.
  if (p.z < -0.095) { const n = bell(p.x, 0.022) * bell(p.y - 1.564, 0.02); p.x += p.x * 1.15 * n; p.z -= 0.0025 * n; const br = bell(p.x, 0.016) * bell(p.y - 1.59, 0.03); p.x += p.x * 0.35 * br; p.z -= 0.002 * br }
  // Slightly wider mouth, corners lifted in an easy smile.
  if (p.z < -0.05) { p.x += p.x * 0.2 * bell(p.y - 1.536, 0.018) * bell(ax, 0.05); p.y += 0.0085 * bell(ax - 0.031, 0.026) * bell(p.y - 1.537, 0.022) }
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

const INK = '#17110f'
function paintFace(base: CanvasImageSource) {
  const [c, g] = canvas(); g.drawImage(base, 0, 0, S, S)
  const u = (v: number) => v * S, both = (f: () => void) => { f(); g.save(); g.translate(S, 0); g.scale(-1, 1); f(); g.restore() }
  const soft = (px: number, f: () => void) => { g.save(); g.filter = `blur(${px}px)`; f(); g.restore() }
  // Flatten the airbrushed skin to one tone, as on a painted cel.
  const [r0, g0, b0] = g.getImageData(u(0.3), u(0.68), 1, 1).data
  g.fillStyle = `rgba(${r0},${g0},${b0},.72)`; g.fillRect(0, 0, S, S)
  // Shaved jaw, then the thin beard line that joins the sideburns to the chin.
  soft(14, () => { g.strokeStyle = 'rgba(70,48,40,.3)'; g.lineWidth = u(0.05); g.lineCap = 'round'; both(() => { g.beginPath(); g.moveTo(u(0.045), u(0.68)); g.quadraticCurveTo(u(0.15), u(0.9), u(0.5), u(0.94)); g.stroke() }) })
  soft(3, () => both(() => { g.fillStyle = INK; g.beginPath(); g.moveTo(u(0.02), u(0.52)); g.lineTo(u(0.07), u(0.52)); g.lineTo(u(0.078), u(0.66)); g.quadraticCurveTo(u(0.06), u(0.74), u(0.045), u(0.7)); g.closePath(); g.fill() }))
  soft(5, () => both(() => { g.strokeStyle = 'rgba(27,20,18,.72)'; g.lineWidth = u(0.026); g.lineCap = 'round'; g.beginPath(); g.moveTo(u(0.056), u(0.66)); g.quadraticCurveTo(u(0.1), u(0.83), u(0.33), u(0.9)); g.stroke() }))
  // Brows: thick, dark, nearly straight, close to the eyes.
  soft(1.2, () => both(() => {
    g.fillStyle = INK; g.beginPath(); g.moveTo(u(0.43), u(0.446)); g.bezierCurveTo(u(0.4), u(0.414), u(0.33), u(0.398), u(0.285), u(0.406)); g.bezierCurveTo(u(0.255), u(0.412), u(0.226), u(0.434), u(0.205), u(0.468))
    g.bezierCurveTo(u(0.25), u(0.448), u(0.29), u(0.444), u(0.33), u(0.448)); g.bezierCurveTo(u(0.37), u(0.453), u(0.4), u(0.47), u(0.428), u(0.477)); g.closePath(); g.fill()
  }))
  // Lips
  soft(1.5, () => { g.fillStyle = 'rgb(198,112,98)'; g.beginPath(); g.moveTo(u(0.418), u(0.755)); g.quadraticCurveTo(u(0.47), u(0.735), u(0.5), u(0.742)); g.quadraticCurveTo(u(0.53), u(0.735), u(0.582), u(0.755)); g.quadraticCurveTo(u(0.5), u(0.81), u(0.418), u(0.755)); g.fill() })
  g.strokeStyle = 'rgba(88,36,30,.9)'; g.lineWidth = 4; g.lineCap = 'round'; g.beginPath(); g.moveTo(u(0.412), u(0.753)); g.quadraticCurveTo(u(0.5), u(0.768), u(0.588), u(0.753)); g.stroke()
  // Moustache, soul patch and chin beard: clean painted shapes with a few loose strokes at the edge.
  soft(1.2, () => {
    g.fillStyle = INK; g.beginPath()
    g.moveTo(u(0.5), u(0.706)); g.bezierCurveTo(u(0.47), u(0.692), u(0.42), u(0.7), u(0.392), u(0.735)); g.quadraticCurveTo(u(0.378), u(0.748), u(0.376), u(0.762)); g.bezierCurveTo(u(0.4), u(0.768), u(0.43), u(0.746), u(0.5), u(0.739))
    g.bezierCurveTo(u(0.57), u(0.746), u(0.6), u(0.768), u(0.624), u(0.762)); g.quadraticCurveTo(u(0.622), u(0.748), u(0.608), u(0.735)); g.bezierCurveTo(u(0.58), u(0.7), u(0.53), u(0.692), u(0.5), u(0.706)); g.fill()
    g.beginPath(); g.moveTo(u(0.458), u(0.806)); g.quadraticCurveTo(u(0.5), u(0.797), u(0.542), u(0.806)); g.quadraticCurveTo(u(0.53), u(0.835), u(0.545), u(0.87)); g.lineTo(u(0.455), u(0.87)); g.quadraticCurveTo(u(0.47), u(0.835), u(0.458), u(0.806)); g.fill()
  })
  soft(5, () => {
    g.fillStyle = 'rgba(27,20,18,.93)'; g.beginPath(); g.moveTo(u(0.5), u(0.84)); g.bezierCurveTo(u(0.57), u(0.832), u(0.64), u(0.838), u(0.71), u(0.8)); g.bezierCurveTo(u(0.7), u(0.91), u(0.62), u(0.98), u(0.5), u(0.985))
    g.bezierCurveTo(u(0.38), u(0.98), u(0.3), u(0.91), u(0.29), u(0.8)); g.bezierCurveTo(u(0.36), u(0.838), u(0.43), u(0.832), u(0.5), u(0.84)); g.fill()
  })
  // Nose: one flat shadow and two short ink marks.
  soft(4, () => { g.fillStyle = 'rgba(150,86,58,.34)'; g.beginPath(); g.moveTo(u(0.488), u(0.56)); g.quadraticCurveTo(u(0.468), u(0.62), u(0.446), u(0.665)); g.quadraticCurveTo(u(0.47), u(0.69), u(0.5), u(0.688)); g.quadraticCurveTo(u(0.478), u(0.65), u(0.488), u(0.56)); g.fill() })
  soft(1.4, () => both(() => { g.strokeStyle = 'rgba(92,44,30,.85)'; g.lineWidth = 5; g.lineCap = 'round'; g.beginPath(); g.moveTo(u(0.492), u(0.68)); g.quadraticCurveTo(u(0.48), u(0.67), u(0.466), u(0.677)); g.stroke(); g.lineWidth = 4; g.beginPath(); g.moveTo(u(0.455), u(0.65)); g.quadraticCurveTo(u(0.442), u(0.666), u(0.455), u(0.679)); g.stroke() }))
  return tex(c)
}
function paintIris(base: CanvasImageSource) {
  const [c, g] = canvas(); g.drawImage(base, 0, 0, S, S)
  const im = g.getImageData(0, 0, S, S), d = im.data
  for (let i = 0; i < d.length; i += 4) { const l = Math.min(1, Math.max(d[i], d[i + 1], d[i + 2] * 0.72) / 200); d[i] = 18 + 74 * l; d[i + 1] = 11 + 42 * l; d[i + 2] = 9 + 24 * l }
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
function cloth(ref: THREE.SkinnedMesh, v: number[], uv: number[], ix: number[], si: number[], sw: number[], map: THREE.Texture) {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4)); g.setIndex(ix); g.computeVertexNormals()
  const src = (Array.isArray(ref.material) ? ref.material.find(x => !(x as MToonMaterial).isOutline) : ref.material) as MToonMaterial, mt = src.clone()
  mt.map = map; mt.shadeMultiplyTexture = map; mt.color.set('#f1f2f6'); mt.shadeColorFactor.set('#b9bdd6'); mt.emissiveMap = null; mt.emissive.set(0); mt.side = THREE.DoubleSide; mt.userData = NO_OUTLINE; mt.needsUpdate = true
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
  const o = new THREE.Group(), m = new THREE.Mesh(g, toonMat('#d9dbe3', { side: THREE.DoubleSide })); o.add(m)
  const edge = (r: number) => new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: COLS + 1 }, (_, c) => new THREE.Vector3().fromArray(v, (r * (COLS + 1) + c) * 3))), 60, 0.0014, 5), toonMat('#a9aebd'))
  o.add(edge(4), edge(2)); return o
}

// ---- shemagh ----------------------------------------------------------------------------------------
function houndstooth(g: CanvasRenderingContext2D, w: number, h: number, q: number) {
  g.fillStyle = '#f7efec'; g.fillRect(0, 0, w, h); g.fillStyle = '#bf2b3a'
  for (let y = 0; y < h; y += q) for (let x = 0; x < w; x += q) {
    const s = q / 8, o = (Math.round(y / q) % 2) * q / 2, X = (x + o) % w
    g.beginPath(); g.moveTo(X - 0.4 * s, y + 1.2 * s); g.lineTo(X + 4.8 * s, y - 0.4 * s); g.lineTo(X + 6 * s, y + 2 * s); g.lineTo(X + 8 * s, y + 3.2 * s); g.lineTo(X + 5.4 * s, y + 6.6 * s); g.lineTo(X + 2.6 * s, y + 7.4 * s); g.lineTo(X + 1.6 * s, y + 4.6 * s); g.closePath(); g.fill()
  }
}
function shemaghTextures() {
  const [d, dg] = canvas(512, 512); houndstooth(dg, 512, 512, 21.333); const dome = tex(d); dome.wrapS = dome.wrapT = THREE.RepeatWrapping
  const W = 2048, H = 1024, [c, g] = canvas(W, H); houndstooth(g, W, H, 16)
  // Woven border: solid stripes, then the plain white selvedge.
  const band = (x: number, y: number, w: number, h: number, col: string) => { g.fillStyle = col; g.fillRect(x, y, w, h) }
  band(0, H - 150, W, 150, '#f7efec'); band(0, H - 142, W, 12, '#b3202f'); band(0, H - 118, W, 26, '#c23a46'); band(0, H - 80, W, 8, '#b3202f')
  for (const x of [0, W - 26]) band(x, 0, 26, H, '#f7efec')
  return { dome, drape: tex(c) }
}
function makeShemagh() {
  const o = new THREE.Group(), { dome, drape } = shemaghTextures(), cy = 0.108, X = 0.107, Y = 0.114, Z = 0.119, cz = 0.002
  const mat = (map: THREE.Texture) => toonMat('#ffffff', { map, side: THREE.DoubleSide })
  // Dome over the crown, textured from above so the pattern does not pinch.
  const dg = new THREE.SphereGeometry(1, 48, 20, 0, Math.PI * 2, 0, 1.25), p = dg.getAttribute('position'), uv = dg.getAttribute('uv')
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(x, z), t = Math.acos(Math.min(1, y)); uv.setXY(i, 0.5 + Math.sin(a) * t * 0.36, 0.5 + Math.cos(a) * t * 0.36); const crease = 1 - 0.035 * bell(x, 0.16) * step(0.2, 0.9, z); p.setXYZ(i, x * X, cy + y * Y * crease, cz + z * Z) }
  dg.computeVertexNormals(); const top = new THREE.Mesh(dg, mat(dome)); top.castShadow = true; o.add(top)
  // Drape: from under the agal, framing the face, over the shoulders and down the chest and back.
  const COLS = 72, ROWS = 34, v: number[] = [], uvs: number[] = [], ix: number[] = [], y0 = cy + Y * Math.cos(1.2)
  const ang = (u: number, t: number) => { const open = -0.03 + 1.01 * step(0.07, 0.16, t) - 0.42 * step(0.42, 0.75, t); return open + u * (Math.PI * 2 - 2 * open) }
  for (let r = 0; r <= ROWS; r++) for (let c = 0; c <= COLS; c++) {
    const t = r / ROWS, u = c / COLS, a = ang(u, t), s = Math.sin(a), f = Math.cos(a), front = step(-0.1, 0.55, f), sideK = Math.abs(s) ** 3, back = step(0.1, 0.8, -f)
    const drop = 0.56 * front + 0.33 * sideK * (1 - front) + 0.6 * back * (1 - sideK * 0.4), len = Math.max(0.34, drop)
    const y = y0 - len * t, sh = step(0.02, -0.11, y), low = step(-0.1, -0.35, y)
    // widths: hugging the head, opening at the neck, resting on the shoulders
    let w = X * 1.0 + 0.012 * step(0, 0.2, t) + 0.124 * sh * (0.5 + 0.5 * sideK) + 0.012 * low, d = Z * 0.985 + 0.004 + 0.05 * sh + 0.08 * low
    if (f > 0) d = Z * (0.985 - 0.2 * step(0, 0.25, t)) + 0.045 * sh + 0.018 * low
    const fold = (Math.sin(a * 13) * 0.006 + Math.sin(a * 7 + 2) * 0.006) * step(0.1, 0.5, t); w += fold; d += fold
    v.push(s * w, y, cz + f * d); uvs.push(u, t); if (r < ROWS && c < COLS) { const i = r * (COLS + 1) + c; ix.push(i, i + COLS + 1, i + 1, i + 1, i + COLS + 1, i + COLS + 2) }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2)); g.setIndex(ix); g.computeVertexNormals()
  const cloth = new THREE.Mesh(g, mat(drape)); cloth.castShadow = true; o.add(cloth)
  // Agal: two stacked black cords, a little higher at the front.
  for (const [y, k] of [[0.158, 1.0], [0.172, 0.985]]) { const ring = new THREE.Mesh(new THREE.TorusGeometry(1, 0.075, 12, 64), toonMat('#17171b')); ring.scale.set(X * 0.995 * k, Z * 0.995 * k, 0.1); ring.rotation.x = Math.PI / 2 - 0.07; ring.position.set(0, y, cz); ring.castShadow = true; o.add(ring) }
  return o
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
  const at = (a: number, phi: number, k: number) => { const low = phi > 1.57 ? 1 : Math.sin(phi); return new THREE.Vector3(Math.sin(a) * X * low * k, cy + Math.cos(phi) * Y * k, cz + Math.cos(a) * Z * low * k) }
  const v: number[] = [], ix: number[] = [], col: number[] = [], paint = (k: number, n: number) => { for (let i = 0; i < n; i++) col.push(k, k, k) }
  const COLS = 64, ROWS = 16
  for (let r = 0; r <= ROWS; r++) for (let c = 0; c <= COLS; c++) { const a = c / COLS * Math.PI * 2; v.push(...at(a, phiAt(hem(a) + 0.004) * r / ROWS, 1.0).toArray()); paint(0.7, 1); if (r < ROWS && c < COLS) { const i = r * (COLS + 1) + c; ix.push(i, i + COLS + 1, i + 1, i + 1, i + COLS + 1, i + COLS + 2) } }
  let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const clump = (a: number, phi0: number, drop: number, w: number, lift: number, sweep: number) => {
    const N = 9, base = v.length / 3, end = phiAt(hem(a + sweep) - drop), tone = 0.62 + rnd() * 0.75
    for (let i = 0; i <= N; i++) {
      const t = i / N, phi = phi0 + (end - phi0) * t, az = a + sweep * t * t, half = w * Math.sin(Math.PI * Math.min(1, 0.22 + t * 0.78)) ** 0.8, da = half / (X * Math.max(0.35, Math.sin(Math.min(phi, 1.57)))), k = 1.012 + lift * Math.sin(Math.PI * Math.min(1, t * 0.9 + 0.08))
      v.push(...at(az - da, phi, k - 0.012).toArray(), ...at(az, phi, k + 0.03 * (1 - t)).toArray(), ...at(az + da, phi, k - 0.012).toArray()); paint(tone * 0.8, 1); paint(tone * (t > 0.25 && t < 0.6 ? 1.5 : 1), 1); paint(tone * 0.8, 1)
      if (i < N) { const q = base + i * 3; ix.push(q, q + 3, q + 1, q + 1, q + 3, q + 4, q + 1, q + 4, q + 2, q + 2, q + 4, q + 5) }
    }
  }
  if (!short) {
    for (let i = 0; i < 34; i++) { const a = i / 34 * Math.PI * 2 + (rnd() - 0.5) * 0.1, f = Math.cos(a) > 0.45; clump(a, 0.55 + rnd() * 0.25, f ? 0.01 + rnd() * 0.018 : rnd() * 0.006, 0.016 + rnd() * 0.006, f ? 0.09 : 0.05, f ? 0.36 : 0.16) }
    for (let i = 0; i < 22; i++) { const a = i / 22 * Math.PI * 2 + 0.1 + (rnd() - 0.5) * 0.2, f = Math.cos(a) > 0.3; clump(a, 0.02 + rnd() * 0.2, (f ? -0.014 : -0.05) - rnd() * 0.025, 0.02 + rnd() * 0.008, 0.13 + rnd() * 0.09, 0.3 + rnd() * 0.35) }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(ix); g.computeVertexNormals()
  const m = new THREE.Mesh(g, toonMat('#2a2220', { side: THREE.DoubleSide, vertexColors: true })); m.castShadow = true; return m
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
    if (/Tops/.test(name)) tops = m
    if (/Bottoms/.test(name)) pants.push(m)
    if (/FaceBrow|HAIR/.test(name)) m.visible = false
  })
  // The stock head is open behind the ears, where long hair used to cover it: close it with plain skin.
  const plug = new THREE.SphereGeometry(1, 24, 16); plug.scale(0.08, 0.088, 0.08).translate(0, 0.048, -0.014)
  const puv = plug.getAttribute('uv'); for (let i = 0; i < puv.count; i++) puv.setXY(i, 0.3, 0.68)
  const onHead = (o: THREE.Object3D, k = 1) => { h.attach(h.bone('head')!, o).scale.setScalar(k); return o }
  const collar = makeCollar(); collar.position.y = 0.03; h.attach(h.bone('neck')!, collar)
  const robe = [makeRobe(tops!, vrm), makeSleeve(tops!, vrm, 'left'), makeSleeve(tops!, vrm, 'right')]; tops!.parent!.add(...robe)
  const hair = onHead(makeHair(false)), under = onHead(makeHair(true)), shemagh = onHead(makeShemagh(), 1 / 0.9), specs = onHead(makeGlasses())
  onHead(new THREE.Mesh(plug, skin!))
  const p: Persona = {
    thobe(on) { for (const o of [collar, ...robe]) o.visible = on; tops!.visible = !on; for (const o of pants) o.visible = !on },
    head(on) { shemagh.visible = under.visible = on; hair.visible = !on },
    glasses(on) { specs.visible = on },
  }
  p.thobe(false); p.head(false); p.glasses(false)
  return p
}
