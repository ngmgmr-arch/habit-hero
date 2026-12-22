import * as THREE from 'three'
import { prop } from './loader'
import { toonMat } from './toon'
import { buildCity } from './cities'
import type { RegionId } from '../core/journey'

type Place = [model: string, height: number, x: number, z: number, turn?: number]
interface Look {
  sky: [string, string, string, string] // zenith, upper, horizon, below
  fog: [string, number, number]; ground: string; path: string
  sun: [string, number, number, number, number]; hemi: [string, string, number]; rim: string
  places?: Place[]; motes?: string
}
const G = [[-0.9, 1.5], [1.5, 1.2], [0.9, -2], [-2.2, 0.9], [2.1, 0.9], [-0.2, -1.9], [-2.7, -0.4], [2.8, -0.6], [-1.6, -3.4], [1.9, -3.2]]
const tufts = (n: number, model = 'Grass_2', h = 0.2): Place[] => G.slice(0, n).map(([x, z], i) => [model, h, x, z, i])

/** The anime hero crosses the kingdom in golden and evening light. */
const LOOKS: Record<RegionId, Look> = {
  buraydah: {
    sky: ['#3d6f9e', '#8fb8c9', '#ffd9a0', '#d9b37c'], fog: ['#efcf9f', 16, 62], ground: '#dfc094', path: '#cfa877',
    sun: ['#ffe2b0', 1.95, 3.5, 4.5, 3], hemi: ['#f3ead6', '#7d6238', 1.4], rim: '#ffe0a8',
  },
  riyadh: {
    sky: ['#1f2a56', '#7a5a8c', '#ffae72', '#c98f66'], fog: ['#d99a7c', 16, 60], ground: '#d6b48a', path: '#c39c70',
    sun: ['#ffd2a0', 1.9, 3.5, 4.2, 3], hemi: ['#ecd9e4', '#6b4f3a', 1.45], rim: '#ffb98a',
  },
  khobar: {
    sky: ['#26558f', '#6fa9cf', '#ffe3bd', '#4f9fbc'], fog: ['#cfe0dc', 18, 66], ground: '#e3c897', path: '#cdb07c',
    sun: ['#fff0cf', 1.95, 3, 4.5, 3.5], hemi: ['#e2f1f7', '#7a6d4a', 1.45], rim: '#c8f0ff',
  },
  abha: {
    sky: ['#2b5a86', '#7ea9bb', '#e8ecd8', '#6f9560'], fog: ['#c6d8d0', 12, 46], ground: '#6f9a4c', path: '#a3895e',
    sun: ['#fff0d2', 1.9, 3, 4.5, 3.5], hemi: ['#e2efe8', '#4b5a34', 1.45], rim: '#e8ffd8', motes: '#ffffff',
    places: [['PineTree_3', 2.2, -1.9, -8.4], ['PineTree_1', 2.5, -3.9, -6.2, 1], ['PineTree_4', 2.4, 1.6, -8.6, 2], ['Bush_1', 0.5, -2.1, -1.9], ['Bush_1', 0.45, 2.3, -2.2, 2], ['Rock_Moss_1', 0.5, 2.5, -0.6], ...tufts(10), ...tufts(5, 'Flowers', 0.27).map(([m, h, x, z, t]) => [m, h, x + 0.45, z - 0.5, t] as Place)],
  },
  jeddah: {
    sky: ['#2a2f66', '#9a5f8e', '#ffb37a', '#3f86a0'], fog: ['#e3a78c', 18, 66], ground: '#dcc096', path: '#c4a274',
    sun: ['#ffd5a6', 1.95, 3, 4.2, 3.4], hemi: ['#f0dde6', '#6d5540', 1.45], rim: '#ffb0a0',
  },
  makkah: {
    sky: ['#1a2650', '#5d6ea0', '#f7cfa8', '#b9a58e'], fog: ['#d8c0ad', 18, 66], ground: '#e4dfd4', path: '#cfc7b8',
    sun: ['#ffeccc', 1.8, 3, 4.6, 3.4], hemi: ['#eae6f2', '#8a8070', 1.4], rim: '#fff0cc', motes: '#ffe9b0',
  },
  madinah: {
    sky: ['#24406e', '#7d9fbe', '#ffe0b4', '#c9ab8c'], fog: ['#e6cfb2', 18, 66], ground: '#e6dccb', path: '#d3c4ab',
    sun: ['#ffebc8', 1.8, 3, 4.6, 3.4], hemi: ['#ecebf0', '#8c7c66', 1.4], rim: '#e4ffe4', motes: '#fff3c8',
  },
  alula: {
    sky: ['#1b1a45', '#7b4a80', '#ff9d62', '#c57a4e'], fog: ['#d98a68', 16, 60], ground: '#d3a47c', path: '#bf8c62',
    sun: ['#ffc890', 1.9, 3, 4.2, 3.4], hemi: ['#e9cfe0', '#6b4430', 1.45], rim: '#ffa878', motes: '#ffcf8a',
  },
}

/** The painted hero walks the same cities in clear daylight under heaped clouds. */
const PAINTED: Record<RegionId, Partial<Look> & { cloud: [string, string] }> = {
  buraydah: { sky: ['#2b7ccb', '#74b8e6', '#f2ecd2', '#e2bf86'], fog: ['#f0ddb8', 18, 66], cloud: ['#ffffff', '#c3d2e4'] },
  riyadh: { sky: ['#2a72c4', '#78b2e2', '#f6e8cc', '#d6b07c'], fog: ['#ecdcc0', 18, 66], hemi: ['#e9eef4', '#7a5f42', 1.5], cloud: ['#ffffff', '#c0cfe4'] },
  khobar: { sky: ['#2378cc', '#6cb8ea', '#e2f3f3', '#5fb0c8'], fog: ['#d8ecec', 20, 70], cloud: ['#ffffff', '#b8d0e8'] },
  abha: { sky: ['#2f7cc4', '#84c0e4', '#eef4e4', '#7ba564'], fog: ['#d3e6dc', 13, 50], ground: '#7bab50', cloud: ['#ffffff', '#c2d4e2'] },
  jeddah: { sky: ['#2476c8', '#70b6e6', '#fbecd4', '#4fa6c4'], fog: ['#e8e6da', 20, 70], cloud: ['#ffffff', '#bfd0e6'], hemi: ['#e9f0f4', '#7a6448', 1.5] },
  makkah: { sky: ['#2d74c0', '#86bbe4', '#f8efdc', '#cfc3ae'], fog: ['#eee6d6', 20, 70], cloud: ['#ffffff', '#cad5e4'] },
  madinah: { sky: ['#2a78c6', '#7cbae8', '#f8f0da', '#d8c4a4'], fog: ['#f0e6d0', 20, 70], cloud: ['#ffffff', '#c6d4e6'] },
  alula: { sky: ['#2f66b4', '#8fa8d8', '#ffd2a0', '#d8935e'], fog: ['#efbf98', 18, 64], cloud: ['#fff1e0', '#d3a9b4'] },
}

/** Everything around the hero: sky, light, ground and landmarks for one city of the journey. */
export class World {
  group = new THREE.Group()
  private shown?: string
  private set?: THREE.Group
  private moves: Array<(t: number) => void> = []
  private specks?: { p: THREE.Points; v: number }
  private hemi = new THREE.HemisphereLight()
  private sun = new THREE.DirectionalLight()
  private rim = new THREE.DirectionalLight(0xffffff, 1.3)
  private t = 0

  private scene: THREE.Scene
  constructor(scene: THREE.Scene) {
    this.scene = scene
    this.sun.castShadow = true; this.sun.shadow.mapSize.set(1024, 1024); this.sun.shadow.bias = -0.0006; this.sun.shadow.normalBias = 0.02
    Object.assign(this.sun.shadow.camera, { left: -3.2, right: 3.2, top: 3.4, bottom: -2.4, far: 14 })
    this.rim.position.set(-3, 3, -4)
    this.group.add(this.hemi, this.sun, this.rim)
  }

  async show(region: RegionId, painted = false) {
    if (region + painted === this.shown) return
    this.shown = region + painted
    const L: Look = painted ? { ...LOOKS[region], sun: ['#fff5e6', 1.75, 3.2, 4.5, 3.2], ...PAINTED[region] } : LOOKS[region], s = this.scene
    ;(s.background as THREE.Texture | null)?.dispose?.()
    s.background = sky(L.sky); s.fog = new THREE.Fog(L.fog[0], L.fog[1], L.fog[2])
    this.hemi.color.set(L.hemi[0]); this.hemi.groundColor.set(L.hemi[1]); this.hemi.intensity = L.hemi[2]
    this.sun.color.set(L.sun[0]); this.sun.intensity = L.sun[1]; this.sun.position.set(L.sun[2], L.sun[3], L.sun[4])
    this.rim.color.set(L.rim)
    if (this.set) {
      this.group.remove(this.set)
      // Models from files are shared with later visits; everything built here is ours to free.
      this.set.traverse(o => { const m = o as THREE.Mesh; if (!m.userData.own) return; m.geometry.dispose(); const mat = m.material as THREE.MeshBasicMaterial; mat.map?.dispose(); mat.dispose() })
    }
    this.specks = undefined; this.sky = []
    const g = this.set = new THREE.Group()
    const flat = (r: number, c: string, y: number, sx = 1, sz = 1) => { const m = new THREE.Mesh(new THREE.CircleGeometry(r, 56), toonMat(c)); m.rotation.x = -Math.PI / 2; m.position.y = y; m.scale.set(sx, sz, 1); m.receiveShadow = true; m.material.userData = { outlineParameters: { visible: false } }; g.add(m) }
    flat(30, L.ground, 0); flat(1.9, L.path, 0.006, 1.15, 0.8)
    this.moves = buildCity(region, g)
    if (painted) this.clouds(g, PAINTED[region].cloud)
    g.traverse(o => { o.userData.own = !!(o as THREE.Mesh).geometry })
    if (L.motes) this.motes(g, L.motes)
    this.group.add(g)
    const put = async ([model, h, x, z, turn = 0]: Place) => { const o = await prop(model, h, 'height'); if (this.set !== g) return; o.position.set(x, 0, z); o.rotation.y = turn; g.add(o) }
    // Scenery is decoration: a model that fails to load must not take the hero down with it.
    await Promise.allSettled((L.places ?? []).map(put))
  }

  motes(g: THREE.Group, color: string, v = 0.12) {
    const N = 70, pos = new Float32Array(N * 3)
    for (let i = 0; i < N; i++) pos.set([(Math.random() - 0.5) * 6, Math.random() * 3.4, (Math.random() - 0.7) * 5], i * 3)
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    const p = new THREE.Points(geo, new THREE.PointsMaterial({ color, map: dot(), size: 0.055, transparent: true, opacity: 0.85, depthWrite: false, userData: { outlineParameters: { visible: false } } }))
    g.add(p); this.specks = { p, v }
  }
  clouds(g: THREE.Group, tint: [string, string]) {
    const map = cumulus(tint); this.sky = []
    for (const [x, y, w, flip] of [[-9.5, 6.6, 15, 1], [9, 8, 17, -1], [0.5, 4.6, 11, -1], [-17, 5, 13, -1], [18, 4.4, 12, 1]]) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, w / 2), new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide, userData: { outlineParameters: { visible: false } } }))
      m.position.set(x, y, -38); m.scale.x = flip; m.renderOrder = -1; g.add(m); this.sky.push(m)
    }
  }
  private sky: THREE.Mesh[] = []

  tick(dt: number) {
    this.t += dt
    for (const m of this.sky) { m.position.x += dt * 0.05; if (m.position.x > 24) m.position.x = -24 }
    for (const f of this.moves) f(this.t)
    if (this.specks) {
      const a = this.specks.p.geometry.getAttribute('position') as THREE.BufferAttribute
      for (let i = 0; i < a.count; i++) { let y = a.getY(i) + dt * this.specks.v * (0.6 + (i % 5) * 0.2); if (y > 3.4) y = 0; if (y < 0) y = 3.4; a.setY(i, y); a.setX(i, a.getX(i) + Math.sin(this.t + i) * dt * 0.05) }
      a.needsUpdate = true
    }
  }
}

function sky(stops: [string, string, string, string]) {
  const c = document.createElement('canvas'); c.width = 4; c.height = 256
  const g = c.getContext('2d')!, l = g.createLinearGradient(0, 0, 0, 256)
  ;[0, 0.36, 0.56, 0.66].forEach((p, i) => l.addColorStop(p, stops[i])); g.fillStyle = l; g.fillRect(0, 0, 4, 256)
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t
}
/** One heaped summer cloud: lit puffs on top, cool flat shade below. */
function cumulus([light, shade]: [string, string]) {
  const W = 1024, H = 512, c = document.createElement('canvas'); c.width = W; c.height = H
  const g = c.getContext('2d')!; let seed = 5; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const puffs = Array.from({ length: 70 }, () => { const u = rnd() * 2 - 1, top = (1 - u * u) * (0.55 + 0.45 * Math.cos(u * 5 + 0.6)); return [W / 2 + u * W * 0.41, H * 0.8 - rnd() * top * H * 0.58, 26 + (1 - Math.abs(u)) * 52 * (0.5 + rnd() * 0.6)] }).sort((a, b) => a[1] - b[1])
  const blob = (dx: number, dy: number, k: number, col: string) => { g.fillStyle = col; for (const [x, y, r] of puffs) { g.beginPath(); g.arc(x + dx * r, y + dy * r, r * k, 0, 7); g.fill() } }
  g.filter = 'blur(2px)'; blob(0, 0, 1, shade); g.filter = 'blur(3px)'
  for (const [x, y, r] of puffs) { const l = g.createRadialGradient(x + r * 0.3, y - r * 0.35, r * 0.1, x + r * 0.2, y - r * 0.2, r * 0.95); l.addColorStop(0, light); l.addColorStop(0.62, light); l.addColorStop(1, `${light}00`); g.globalAlpha = Math.max(0.12, Math.min(1, (H * 0.8 - y) / (H * 0.2))); g.fillStyle = l; g.beginPath(); g.arc(x + r * 0.2, y - r * 0.2, r, 0, 7); g.fill() }
  g.globalAlpha = 1; g.filter = 'none'; g.globalCompositeOperation = 'destination-out'
  const f = g.createLinearGradient(0, H * 0.74, 0, H * 0.94); f.addColorStop(0, 'rgba(0,0,0,0)'); f.addColorStop(1, '#000'); g.fillStyle = f; g.fillRect(0, H * 0.74, W, H)
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t
}
let dotTex: THREE.Texture | undefined
export function dot() {
  if (dotTex) return dotTex
  const c = document.createElement('canvas'); c.width = c.height = 32
  const g = c.getContext('2d')!, r = g.createRadialGradient(16, 16, 0, 16, 16, 16); r.addColorStop(0, '#fff'); r.addColorStop(0.4, 'rgba(255,255,255,.7)'); r.addColorStop(1, 'rgba(255,255,255,0)')
  g.fillStyle = r; g.fillRect(0, 0, 32, 32); dotTex = new THREE.CanvasTexture(c); return dotTex
}
