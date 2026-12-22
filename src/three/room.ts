import * as THREE from 'three'
import { prop } from './loader'
import type { Visuals, Tier } from '../core/visuals'
import type { StatId } from '../core/types'

import { toonMat } from './toon'
const std = (color: number, _metal = 0, _rough = 0) => toonMat(color)

function dumbbell(): THREE.Group {
  const g = new THREE.Group()
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.36, 12), std(0x9aa0a6, 0.8, 0.3))
  bar.rotation.z = Math.PI / 2
  g.add(bar)
  for (const x of [-0.14, 0.14]) {
    const w = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.07, 16), std(0x222428, 0.5, 0.5))
    w.rotation.z = Math.PI / 2; w.position.x = x; g.add(w)
  }
  g.position.y = 0.07
  return g
}
function barbellRack(): THREE.Group {
  const g = new THREE.Group()
  for (const x of [-0.45, 0.45]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.0, 0.06), std(0x333840, 0.6, 0.4))
    post.position.set(x, 0.5, 0); g.add(post)
  }
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.4, 12), std(0xc0c4c8, 0.9, 0.25))
  bar.rotation.z = Math.PI / 2; bar.position.y = 0.95; g.add(bar)
  for (const x of [-0.6, 0.6]) {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.06, 24), std(0xd94b3d, 0.3, 0.5))
    p.rotation.z = Math.PI / 2; p.position.set(x, 0.95, 0); g.add(p)
  }
  return g
}
function kettlebell(): THREE.Group {
  const g = new THREE.Group()
  const b = new THREE.Mesh(new THREE.SphereGeometry(0.11, 16, 12), std(0x2b2d31, 0.5, 0.5)); b.position.y = 0.11
  const h = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.015, 8, 16, Math.PI), std(0x2b2d31, 0.5, 0.5)); h.position.y = 0.2
  g.add(b, h); return g
}
function globe(): THREE.Group {
  const g = new THREE.Group()
  const s = new THREE.Mesh(new THREE.SphereGeometry(0.16, 24, 16), std(0x2f7dd1, 0.1, 0.5))
  s.position.y = 0.32
  const land = new THREE.Mesh(new THREE.SphereGeometry(0.162, 12, 8), toonMat(0x4fbf6f, { wireframe: true }))
  land.position.y = 0.32
  const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.09, 0.16, 12), std(0x8a6a3a, 0.4, 0.5)); stand.position.y = 0.08
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.008, 6, 32), std(0xc9a24b, 0.8, 0.3)); ring.position.y = 0.32; ring.rotation.y = Math.PI / 2
  g.add(s, land, stand, ring); g.userData.spin = s; return g
}

type Make = () => Promise<THREE.Object3D>
/** Stand a prop at x,z on the ground. */
const at = (make: () => THREE.Object3D | Promise<THREE.Object3D>, x: number, z: number, ry = 0): Make => async () => {
  const g = new THREE.Group(); g.add(await make()); g.position.set(x, 0, z); g.rotation.y = ry; return g
}
const P = (model: string, size: number, by?: 'height') => () => prop(model, size, by)

/** The shelf model comes empty: line its boards with books. */
async function bookshelf(): Promise<THREE.Object3D> {
  const H = 1.55, o = await prop('Bookshelf', H, 'height'), g = new THREE.Group(); g.add(o)
  const box = new THREE.Box3().setFromObject(o), w = box.max.x - box.min.x, d = box.max.z - box.min.z
  const wide = w >= d, len = Math.max(w, d) * 0.84, boards = levels(o)
  const colors = ['#8c2f39', '#2f5d8c', '#3d7a57', '#c79a45', '#5b3f8c', '#b8653a', '#d8cdb4']
  boards.forEach((y, r) => {
    let x = -len / 2, i = r * 3
    while (x < len / 2 - 0.03) {
      const t = 0.028 + ((i * 37) % 5) * 0.006, h = 0.15 + ((i * 53) % 7) * 0.011
      if ((i * 29) % 11 !== 4) { const b = new THREE.Mesh(new THREE.BoxGeometry(wide ? t : 0.13, h, wide ? 0.13 : t), toonMat(colors[(i * 5 + r) % 7])); b.position.set(wide ? x + t / 2 : 0, y + h / 2, wide ? 0 : x + t / 2); g.add(b) }
      x += t + 0.003; i++
    }
  })
  return g
}
/** Heights of the horizontal boards, read from the model's upward-facing triangles. */
function levels(o: THREE.Object3D): number[] {
  const area = new Map<number, number>(), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3()
  o.updateMatrixWorld(true)
  o.traverse(q => {
    const m = q as THREE.Mesh; if (!m.isMesh) return
    const p = m.geometry.getAttribute('position'), ix = m.geometry.index, n = ix ? ix.count : p.count
    for (let i = 0; i < n; i += 3) {
      const [i0, i1, i2] = [0, 1, 2].map(k => (ix ? ix.getX(i + k) : i + k))
      a.fromBufferAttribute(p, i0).applyMatrix4(m.matrixWorld); b.fromBufferAttribute(p, i1).applyMatrix4(m.matrixWorld); c.fromBufferAttribute(p, i2).applyMatrix4(m.matrixWorld)
      const s = b.clone().sub(a).cross(c.clone().sub(a)); if (s.y <= 0 || Math.abs(s.y) < s.length() * 0.98) continue
      const y = Math.round(a.y * 50) / 50; area.set(y, (area.get(y) ?? 0) + s.y / 2)
    }
  })
  const max = Math.max(...area.values(), 0)
  return [...area].filter(([y, s]) => s > max * 0.6 && y < 1.4).map(([y]) => y).sort((x, y) => x - y)
}
const pile = async () => {
  const g = new THREE.Group(), cs = ['#8c2f39', '#2f5d8c', '#3d7a57', '#c79a45']
  cs.forEach((c, i) => { const b = new THREE.Mesh(new THREE.BoxGeometry(0.24 - i * 0.012, 0.045, 0.17), toonMat(c)); b.position.y = 0.024 + i * 0.047; b.rotation.y = i * 0.35; b.castShadow = true; g.add(b) })
  return g
}
const desk = async () => { const t = await prop('Table_RoundSmall', 0.55, 'height'), w = globe(); w.position.y = 0.55; t.add(w); return t }

// Items gather around the hero as a trait grows: tier N shows every item with min <= N. Kept beside and behind him so he stays in full view.
const ITEMS: Record<StatId, Array<{ min: Tier; make: Make }>> = {
  faith: [
    { min: 1, make: at(P('Carpet_Round', 0.95), -1.05, 0.35) }, { min: 2, make: at(P('Candle', 0.3, 'height'), -1.42, -0.75) },
    { min: 3, make: at(P('Torch', 0.95, 'height'), -1.6, -1.15, 0.6) }, { min: 4, make: at(P('Candle', 0.42, 'height'), -1.2, -0.95) },
  ],
  knowledge: [
    { min: 1, make: at(pile, 0.62, 0.62, 0.4) }, { min: 2, make: at(P('Book3_Open', 0.3), 0.95, 0.78, -0.5) },
    { min: 3, make: at(bookshelf, 1.05, -1.3, -0.35) }, { min: 4, make: at(bookshelf, 0.0, -1.55, 0) },
  ],
  fitness: [
    { min: 1, make: at(dumbbell, -0.62, 0.72, 0.3) }, { min: 2, make: at(kettlebell, -0.92, 0.6) },
    { min: 3, make: at(dumbbell, -0.5, 0.95, -0.35) }, { min: 4, make: at(barbellRack, -1.1, -1.35, 0.35) },
  ],
  language: [
    { min: 1, make: at(P('Compass_Open', 0.16), 0.42, 0.95) }, { min: 2, make: at(P('Parchment', 0.32), 1.25, 0.55, -0.5) },
    { min: 3, make: at(desk, 1.6, -0.5) }, { min: 4, make: at(P('Banner', 1.5, 'height'), 1.85, -1.3) },
  ],
  focus: [
    { min: 1, make: at(P('Shield_Round', 0.5, 'height'), -0.62, -0.7, 0.35) }, { min: 3, make: at(P('Shield_Celtic_Golden', 0.6, 'height'), -1.02, -1.0, 0.3) },
  ],
}

export class Room {
  group = new THREE.Group()
  private shown = new Map<string, THREE.Object3D>()
  private medals = new THREE.Group()
  private glow: THREE.PointLight

  constructor() {
    this.glow = new THREE.PointLight(0xffc86b, 0, 4)
    this.glow.position.set(-1, 1.2, 0)
    this.group.add(this.medals, this.glow)
  }

  async update(v: Visuals) {
    const want = new Set<string>()
    const jobs: Promise<void>[] = []
    for (const stat of Object.keys(ITEMS) as StatId[]) {
      ITEMS[stat].forEach((item, i) => {
        const key = `${stat}:${i}`
        if (v.tiers[stat] < item.min) return
        want.add(key)
        if (!this.shown.has(key)) {
          this.shown.set(key, new THREE.Group()) // reserve
          jobs.push(item.make().then(o => { const ph = this.shown.get(key); if (ph && want.has(key)) { this.shown.set(key, o); this.group.add(o); o.scale.multiplyScalar(0.01); o.userData.grow = 0 } }))
        }
      })
    }
    for (const [k, o] of this.shown) if (!want.has(k)) { this.group.remove(o); this.shown.delete(k) }
    this.glow.intensity = v.tiers.faith >= 4 ? 0.8 : v.tiers.faith >= 3 ? 0.4 : 0
    // badges: gold medals around the platform edge
    this.medals.clear()
    const n = Math.min(v.badges, 24)
    for (let i = 0; i < n; i++) {
      const a = Math.PI * 0.15 + (i / 24) * Math.PI * 1.7
      const m = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.02, 20), std(0xf5c451, 0.9, 0.25))
      m.rotation.x = Math.PI / 2
      m.position.set(Math.cos(a) * 1.95, 0.12, Math.sin(a) * 1.95)
      m.lookAt(0, 0.12, 0)
      this.medals.add(m)
    }
    await Promise.all(jobs)
  }

  tick(dt: number) {
    for (const o of this.shown.values()) {
      if (o.userData.grow !== undefined && o.userData.grow < 1) {
        o.userData.grow = Math.min(1, o.userData.grow + dt * 2)
        const k = 0.01 + 0.99 * (1 - Math.pow(1 - o.userData.grow, 3))
        o.scale.setScalar(k)
      }
      o.traverse(c => { if (c.userData.spin) (c.userData.spin as THREE.Object3D).rotation.y += dt * 0.5 })
    }
    this.medals.rotation.y += dt * 0.05
  }
}
