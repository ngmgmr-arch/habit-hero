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

type Builder = () => Promise<THREE.Object3D>
const at = (o: THREE.Object3D, x: number, z: number, ry = 0) => { o.position.x += x; o.position.z += z; o.rotation.y = ry; return o }
const wrap = async (f: Builder, x: number, z: number, ry = 0) => at(await f(), x, z, ry)
const sync = (o: THREE.Object3D) => async () => o

// Items appear cumulatively: tier N shows every item with minTier <= N
const ITEMS: Record<StatId, Array<{ min: Tier; make: () => Promise<THREE.Object3D> }>> = {
  faith: [
    { min: 1, make: async () => { const o = await wrap(() => prop('Carpet_Round', 1.0), -0.95, 0.35); o.position.y = 0.01; return o } },
    { min: 2, make: () => wrap(() => prop('Candle', 0.3, 'height'), -1.35, 0.0) },
    { min: 3, make: () => wrap(() => prop('Torch', 0.9, 'height'), -1.5, -0.6, 0.6) },
    { min: 4, make: () => wrap(() => prop('Candle', 0.4, 'height'), -0.6, -0.2) },
  ],
  knowledge: [
    { min: 1, make: () => wrap(() => prop('Book1_Closed', 0.25), 0.8, 0.55, 0.4) },
    { min: 2, make: () => wrap(() => prop('Book2_Closed', 0.25), 0.85, 0.5, 1.2) },
    { min: 3, make: () => wrap(() => prop('Bookshelf', 1.5, 'height'), 1.25, -0.75, -0.5) },
    { min: 4, make: () => wrap(() => prop('Bookshelf', 1.5, 'height'), 0.45, -1.15, -0.2) },
    { min: 4, make: () => wrap(() => prop('Book3_Open', 0.3), 0.55, 0.8, 0.3) },
  ],
  fitness: [
    { min: 1, make: sync(at(dumbbell(), -0.7, 0.95, 0.3)) },
    { min: 2, make: sync(at(dumbbell(), -0.45, 1.05, -0.2)) },
    { min: 3, make: sync(at(kettlebell(), -1.05, 0.95)) },
    { min: 4, make: sync(at(barbellRack(), -1.25, -0.45, 0.9)) },
  ],
  language: [
    { min: 1, make: () => wrap(() => prop('Compass_Open', 0.18), 0.55, 1.05) },
    { min: 2, make: () => wrap(() => prop('Parchment', 0.35), 0.95, 0.95, -0.4) },
    { min: 3, make: async () => { const t = await prop('Table_RoundSmall', 0.55, 'height'); const g = globe(); g.position.y = 0.55; t.add(g); return at(t, 1.35, 0.25) } },
    { min: 4, make: () => wrap(() => prop('Banner', 1.4, 'height'), -0.2, -1.25) },
  ],
  focus: [
    { min: 1, make: () => wrap(() => prop('Shield_Round', 0.55, 'height'), 0.25, -0.75, 0.2) },
    { min: 3, make: () => wrap(() => prop('Shield_Celtic_Golden', 0.65, 'height'), -0.3, -0.8, -0.2) },
  ],
}

export class Room {
  group = new THREE.Group()
  private shown = new Map<string, THREE.Object3D>()
  private medals = new THREE.Group()
  private glow: THREE.PointLight

  constructor() {
    const floor = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.2, 0.12, 64), std(0x2a2440, 0.1, 0.9))
    floor.position.y = -0.06; floor.receiveShadow = true
    const rim = new THREE.Mesh(new THREE.TorusGeometry(2.12, 0.025, 8, 96), new THREE.MeshBasicMaterial({ color: 0x8a6cff, userData: { outlineParameters: { visible: false } } }))
    rim.rotation.x = Math.PI / 2
    this.glow = new THREE.PointLight(0xffc86b, 0, 4)
    this.glow.position.set(-1, 1.2, 0)
    this.group.add(floor, rim, this.medals, this.glow)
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
