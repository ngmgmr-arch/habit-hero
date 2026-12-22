import * as THREE from 'three'
import { dot } from './world'

const OFF = { outlineParameters: { visible: false } }
/** Rising light around the hero: warm and faint as faith grows, blue-violet flames for the legend stage, plus one-off bursts. */
export class Aura {
  group = new THREE.Group()
  private pts: THREE.Points; private mat: THREE.PointsMaterial
  private ring: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>
  private seeds: Float32Array
  private strength = 0; private burst = 0; private t = 0
  constructor() {
    const N = 110, pos = new Float32Array(N * 3); this.seeds = new Float32Array(N * 3)
    for (let i = 0; i < N; i++) this.seeds.set([Math.random() * Math.PI * 2, 0.3 + Math.random() * 0.22, Math.random()], i * 3)
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    this.mat = new THREE.PointsMaterial({ map: dot(), size: 0.13, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, userData: OFF })
    this.pts = new THREE.Points(g, this.mat); this.pts.frustumCulled = false
    this.ring = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.5, 64), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, userData: OFF }))
    this.ring.rotation.x = -Math.PI / 2; this.ring.position.y = 0.02
    this.group.add(this.pts, this.ring); this.tick(0)
  }
  set(faith: number, legend: boolean) {
    this.strength = legend ? Math.max(0.75, faith) : faith * 0.7
    const c = legend ? '#6a7dff' : '#ffc766'; this.mat.color.set(c); this.ring.material.color.set(c); this.apply()
  }
  pulse(k: number) { this.burst = k }
  private apply() {
    const k = Math.min(1.4, this.strength + this.burst)
    this.mat.opacity = Math.min(0.9, k * 0.6); this.ring.material.opacity = Math.min(0.8, k * 0.45); this.group.visible = k > 0.03
    this.ring.scale.setScalar(1 + this.burst * 0.9)
  }
  tick(dt: number) {
    this.t += dt; this.burst = Math.max(0, this.burst - dt * 0.8)
    const a = this.pts.geometry.getAttribute('position') as THREE.BufferAttribute
    for (let i = 0; i < a.count; i++) {
      const an = this.seeds[i * 3], r = this.seeds[i * 3 + 1], k = (this.seeds[i * 3 + 2] + this.t * (0.28 + (i % 4) * 0.05)) % 1
      const R = r * (1 - k * 0.45) + this.burst * 0.25 * k, th = an + k * 0.9
      a.setXYZ(i, Math.cos(th) * R, k * 1.9, Math.sin(th) * R)
    }
    a.needsUpdate = true; this.apply()
  }
}
