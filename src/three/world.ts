import * as THREE from 'three'
import { prop } from './loader'
import { toonMat } from './toon'
import type { RegionId } from '../core/journey'

type Place = [model: string, height: number, x: number, z: number, turn?: number]
interface Look {
  sky: [string, string, string, string] // zenith, upper, horizon, below
  fog: [string, number, number]; ground: string; path: string
  sun: [string, number, number, number, number]; hemi: [string, string, number]; rim: string
  places: Place[]; extra?: (g: THREE.Group, w: World) => void
}
const grass = (spots: number[][], model = 'Grass_2', h = 0.2): Place[] => spots.map(([x, z], i) => [model, h, x, z, i])
const G = [[-0.9, 1.5], [1.5, 1.2], [0.9, -2], [-2.2, 0.9], [2.1, 0.9], [-0.2, -1.9], [-2.7, -0.4], [2.8, -0.6]]

const LOOKS: Record<RegionId, Look> = {
  camp: {
    sky: ['#101f2b', '#2c5360', '#cf8650', '#24362f'], fog: ['#2f5058', 6, 17], ground: '#486039', path: '#806a4a',
    sun: ['#ffd7a3', 1.76, 3, 4.5, 3.5], hemi: ['#bcd6de', '#3b3a26', 1.35], rim: '#7fc4d8',
    places: [['Tent', 1.75, 1.75, -1.9, -0.5], ['PineTree_1', 4.3, -2.4, -3.4], ['PineTree_3', 3.7, -3.7, -2.4, 1], ['PineTree_4', 5, 0.1, -5, 2], ['CommonTree_2', 4, 3.5, -4.3], ['PineTree_1', 5.2, -1.3, -6.2, 1], ['PineTree_3', 4.8, 2.1, -6.6, 2],
      ['Rock_Moss_1', 0.6, -2.3, -1.2], ['Rock_Moss_4', 0.4, 2.5, 0], ['Bush_1', 0.55, -1.9, -2.1], ['WoodLog_Moss', 0.24, -1.9, -0.2, 0.5], ['Crate', 0.45, 2.6, -0.8, 0.3], ...grass(G)],
    extra: (g, w) => w.fire(g, -1.02, -0.15),
  },
  village: {
    sky: ['#2b4c7a', '#6f9fc4', '#f4cfa0', '#6b7a52'], fog: ['#b9c4b4', 8, 24], ground: '#6d8a45', path: '#b59a6c',
    sun: ['#ffe9c4', 2.00, 3.5, 4.5, 3], hemi: ['#dbe9f2', '#5d5a34', 1.45], rim: '#ffe0b0',
    places: [['Inn', 4.2, 2.7, -4.6, -0.5], ['House_1', 3.2, -2.9, -4.2, 0.6], ['House_2', 3.1, 0, -7.4], ['Well', 1.25, -1.85, -1.5, 0.4], ['Cart', 0.95, 2.1, -1.2, -0.7], ['Barrel', 0.55, 1.35, -2.1], ['CommonTree_2', 3.6, -4.4, -2.6], ['BirchTree_1', 3.6, 4.3, -2.6],
      ['Fence', 0.6, -2.7, -0.4, 1.3], ['Fence', 0.6, 2.9, 0.2, -1.2], ...grass(G), ...grass([[-1.6, 0.9], [2.4, 0.5]], 'Flowers', 0.26)],
  },
  forest: {
    sky: ['#0b1f22', '#174441', '#7fb08a', '#12241f'], fog: ['#3f7565', 4, 14], ground: '#2f5238', path: '#5b5a3c',
    sun: ['#fff0d8', 1.75, 2, 5, 2.5], hemi: ['#d5e6dc', '#33402f', 1.3], rim: '#8ff0c4',
    places: [['Willow_2', 5, -2.6, -3], ['PineTree_1', 6, 2.6, -3.4], ['PineTree_4', 6.4, 0.6, -4.6, 1], ['CommonTree_2', 5, -0.9, -5.6, 2], ['PineTree_3', 6, -4.2, -4.6], ['BirchTree_1', 5, 4.2, -4.8], ['TreeStump_Moss', 0.45, -1.8, -1], ['WoodLog_Moss', 0.32, 1.9, -1.1, -0.6], ['Rock_Moss_1', 0.9, 2.5, -0.4], ['Rock_Moss_4', 0.5, -2.5, 0.1], ['Bush_1', 0.7, -1.2, -2.2], ['Bush_1', 0.6, 1.2, -2.3, 2],
      ...grass(G, 'Grass_2', 0.28), ...grass([[-1.7, 0.8], [1.9, 1], [0.4, -2.2]], 'Flowers', 0.3)],
    extra: (g, w) => w.motes(g, '#c8ffb0'),
  },
  mountain: {
    sky: ['#1d2f52', '#5b7ea8', '#e9c9c4', '#8794a8'], fog: ['#a9b6cc', 9, 52], ground: '#c9d3e0', path: '#93a0b4',
    sun: ['#ffe6d2', 1.84, -3, 4.5, 3.5], hemi: ['#dfe9ff', '#7d889e', 1.4], rim: '#ffd2c0',
    places: [['PineTree_Snow_1', 3.8, -2.7, -3], ['PineTree_Snow_3', 3.2, 2.9, -2.8], ['PineTree_Snow_1', 4.4, 3.8, -4.6, 1], ['PineTree_Snow_3', 4, -4, -4.6, 2], ['Rock_Snow_1', 1.5, 1.9, -1.7], ['Rock_Snow_3', 1.1, -2, -1.4], ['Rock_Snow_3', 0.45, 2.5, 0.3, 1], ['Rock_Snow_1', 0.4, -2.4, 0.6, 2]],
    extra: (g, w) => { w.peaks(g); w.motes(g, '#ffffff', -0.35) },
  },
  castle: {
    sky: ['#150f2c', '#4a2f63', '#f0a35e', '#3a2c3a'], fog: ['#6d4a5e', 8, 24], ground: '#6b6672', path: '#8d8794',
    sun: ['#ffcf97', 1.84, 3, 4.2, 3.4], hemi: ['#d9c9ec', '#4a4152', 1.35], rim: '#c89bff',
    places: [['Banner', 2, -1.75, -1.75], ['Banner', 2, 1.75, -1.75], ['Torch', 1.2, -2.5, -0.7], ['Torch', 1.2, 2.5, -0.7]],
    extra: (g, w) => { w.castle(g); w.motes(g, '#ffcf8a') },
  },
}

/** The painted look: clear daylight, fresh greens and big clouds behind the same scenery. */
const PAINTED: Record<RegionId, Partial<Look> & { cloud: [string, string] }> = {
  camp: { sky: ['#2f74bd', '#74b5e2', '#e6f0dc', '#6f9a4e'], fog: ['#bcd9d3', 8, 30], ground: '#79a64c', path: '#c9a873', sun: ['#fff0d0', 2.0, 3, 4.5, 3.5], hemi: ['#e2f0f7', '#5f6a38', 1.5], rim: '#fff0c8', cloud: ['#ffffff', '#b9cde4'] },
  village: { sky: ['#2a78c8', '#69b2e6', '#dff0ee', '#7fa552'], fog: ['#c6dfe0', 9, 32], ground: '#82b04e', path: '#d3b47c', hemi: ['#e4f1f8', '#66703a', 1.5], cloud: ['#ffffff', '#b4cbe6'] },
  forest: { sky: ['#3a7f9a', '#8cc6bd', '#e7f0c6', '#4f7c45'], fog: ['#a9cfae', 5, 20], ground: '#5d8f45', path: '#a08d5c', hemi: ['#e6f3e0', '#4b5a34', 1.45], cloud: ['#fffdf0', '#bcd8cf'] },
  mountain: { sky: ['#2c6fbe', '#83bbe6', '#f3ebe0', '#a9bccd'], cloud: ['#ffffff', '#c0cfe6'] },
  castle: { sky: ['#3b3a80', '#b0709a', '#ffca86', '#5a4658'], fog: ['#c48f8a', 9, 28], cloud: ['#ffe3c4', '#b8789c'] },
}

/** Everything around the hero: sky, light, ground and scenery for one region of the journey. */
export class World {
  group = new THREE.Group()
  private shown?: string
  private set?: THREE.Group
  private flames: Array<{ o: THREE.Object3D; light: THREE.PointLight }> = []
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
    const L: Look = painted ? { ...LOOKS[region], ...PAINTED[region] } : LOOKS[region], s = this.scene
    ;(s.background as THREE.Texture | null)?.dispose?.()
    s.background = sky(L.sky); s.fog = new THREE.Fog(L.fog[0], L.fog[1], L.fog[2])
    this.hemi.color.set(L.hemi[0]); this.hemi.groundColor.set(L.hemi[1]); this.hemi.intensity = L.hemi[2]
    this.sun.color.set(L.sun[0]); this.sun.intensity = L.sun[1]; this.sun.position.set(L.sun[2], L.sun[3], L.sun[4])
    this.rim.color.set(L.rim)
    if (this.set) { this.group.remove(this.set); this.set.traverse(o => { if ((o as THREE.Points).isPoints) (o as THREE.Points).geometry.dispose() }) }
    this.flames = []; this.specks = undefined; this.sky = []
    const g = this.set = new THREE.Group()
    const flat = (r: number, c: string, y: number, sx = 1, sz = 1) => { const m = new THREE.Mesh(new THREE.CircleGeometry(r, 56), toonMat(c)); m.rotation.x = -Math.PI / 2; m.position.y = y; m.scale.set(sx, sz, 1); m.receiveShadow = true; m.material.userData = { outlineParameters: { visible: false } }; g.add(m) }
    flat(30, L.ground, 0); flat(1.9, L.path, 0.006, 1.15, 0.8)
    L.extra?.(g, this)
    if (painted) this.clouds(g, PAINTED[region].cloud)
    this.group.add(g)
    const put = async ([model, h, x, z, turn = 0]: Place) => { const o = await prop(model, h, 'height'); if (this.set !== g) return; o.position.set(x, 0, z); o.rotation.y = turn; g.add(o) }
    // Scenery is decoration: a model that fails to load must not take the hero down with it.
    await Promise.allSettled(L.places.map(put))
  }

  fire(g: THREE.Group, x: number, z: number) {
    const light = new THREE.PointLight(0xff8a3c, 4, 4); light.position.set(x, 0.5, z - 0.1); g.add(light)
    prop('Bonfire_Fire', 0.6, 'height').then(o => { o.position.set(x, 0, z); g.add(o); this.flames.push({ o, light }) }).catch(() => {})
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
  peaks(g: THREE.Group) {
    for (const [x, z, h, r] of [[-7.5, -26, 7.4, 5], [1.2, -32, 10.5, 6.2], [9, -27, 8, 5.4], [-15, -34, 9, 7]]) {
      const rock = new THREE.Mesh(new THREE.ConeGeometry(r, h, 7), toonMat('#75839d')), snow = new THREE.Mesh(new THREE.ConeGeometry(r * 0.46, h * 0.44, 7), toonMat('#f4f7ff'))
      rock.position.set(x, h / 2 - 0.4, z); snow.position.set(x, h * 0.79 - 0.4, z); rock.rotation.y = snow.rotation.y = x; g.add(rock, snow)
    }
  }
  castle(g: THREE.Group) {
    const stone = toonMat('#8e8798'), dark = toonMat('#6d667a'), roof = toonMat('#4b3a78')
    const box = (w: number, h: number, d: number, x: number, y: number, z: number, m = stone) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); b.castShadow = b.receiveShadow = true; g.add(b); return b }
    for (const s of [-1, 1]) {
      box(4.4, 3, 0.6, s * 3.5, 1.5, -7.4); for (let i = 0; i < 6; i++) box(0.4, 0.4, 0.6, s * (1.6 + i * 0.76), 3.2, -7.4)
      const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.95, 4.6, 20), stone); tower.position.set(s * 1.75, 2.3, -7.3); g.add(tower)
      const ring = new THREE.Mesh(new THREE.CylinderGeometry(1, 0.9, 0.35, 20), dark); ring.position.set(s * 1.75, 4.6, -7.3); g.add(ring)
      const cone = new THREE.Mesh(new THREE.ConeGeometry(1.1, 1.7, 20), roof); cone.position.set(s * 1.75, 5.6, -7.3); g.add(cone)
      box(0.18, 0.5, 0.1, s * 1.75, 3, -6.42, toonMat('#ffcf7a', { emissive: '#ffb347', emissiveIntensity: 0.8 }))
    }
    box(2, 0.7, 0.7, 0, 3.2, -7.4); box(1.9, 2.9, 0.1, 0, 1.45, -7.55, toonMat('#2a2136'))
    for (let i = -3; i <= 3; i++) box(0.06, 2.9, 0.06, i * 0.26, 1.45, -7.42, toonMat('#5b5468'))
    const carpet = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 11), toonMat('#7a1f35')); carpet.rotation.x = -Math.PI / 2; carpet.position.set(0, 0.012, -2); carpet.receiveShadow = true; g.add(carpet)
  }

  tick(dt: number) {
    this.t += dt
    for (const m of this.sky) { m.position.x += dt * 0.05; if (m.position.x > 24) m.position.x = -24 }
    for (const f of this.flames) { const k = Math.sin(this.t * 11) * 0.5 + Math.sin(this.t * 17.3) * 0.5; f.light.intensity = 4 + k; f.o.scale.set(1, 1 + k * 0.035, 1) }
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
