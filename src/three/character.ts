import * as THREE from 'three'
import { clone as skeletonClone } from 'three/examples/jsm/utils/SkeletonUtils.js'
import { loadGltf, prop } from './loader'
import { toonify } from './toon'
import type { Visuals } from '../core/visuals'

const HEIGHT = 1.8
const MUSCLE_BONES = ['UpperArm.L', 'UpperArm.R', 'LowerArm.L', 'LowerArm.R', 'Chest', 'Torso', 'Shoulder.L', 'Shoulder.R']

export class Character {
  group = new THREE.Group()
  private root?: THREE.Object3D
  private bones = new Map<string, THREE.Bone>()
  private rest = new Map<string, THREE.Quaternion>()
  private mixer?: THREE.AnimationMixer
  private model = ''
  private t = 0
  private celebrateT = -1
  private aura: THREE.Points
  private auraRing: THREE.Mesh
  private scarGroup = new THREE.Group()
  private muscle = 1

  constructor() {
    const auraMat = new THREE.MeshBasicMaterial({ color: 0xffd36b, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })
    const N = 60, pos = new Float32Array(N * 3)
    for (let i = 0; i < N; i++) { const a = Math.random() * Math.PI * 2, r = 0.45 + Math.random() * 0.35; pos.set([Math.cos(a) * r, Math.random() * 2.2, Math.sin(a) * r], i * 3) }
    const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    this.aura = new THREE.Points(pg, new THREE.PointsMaterial({ userData: { outlineParameters: { visible: false } }, color: 0xffd36b, size: 0.05, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }))
    const ringMat = auraMat.clone(); ringMat.userData.outlineParameters = { visible: false }
    this.auraRing = new THREE.Mesh(new THREE.RingGeometry(0.55, 0.9, 48), ringMat)
    this.auraRing.rotation.x = -Math.PI / 2; this.auraRing.position.y = 0.02
    this.group.add(this.aura, this.auraRing)
  }

  async setModel(name: string, stage = '') {
    const id = name + ':' + stage
    if (id === this.model) return
    this.model = id
    const g = await loadGltf(name)
    if (this.model !== id) return
    if (this.root) this.group.remove(this.root)
    const root = skeletonClone(g.scene)
    root.traverse(o => {
      const m = o as THREE.Mesh
      if (m.isMesh) { m.castShadow = true; m.frustumCulled = false }
    })
    toonify(root)
    // Skinned meshes report unreliable boxes; measure the skeleton instead.
    const measure = () => {
      root.updateMatrixWorld(true)
      let lo = Infinity, hi = -Infinity
      const p = new THREE.Vector3()
      root.traverse(o => { if ((o as THREE.Bone).isBone) { o.getWorldPosition(p); lo = Math.min(lo, p.y); hi = Math.max(hi, p.y) } })
      return { lo, hi }
    }
    const m0 = measure()
    root.scale.multiplyScalar((HEIGHT * 0.94) / (m0.hi - m0.lo))
    const m1 = measure()
    root.position.y -= m1.lo - 0.02
    this.root = root
    this.group.add(root)
    this.bones.clear(); this.rest.clear()
    root.traverse(o => { if ((o as THREE.Bone).isBone) { const k = o.name.replace(/[^A-Za-z0-9]/g, ''); if (!this.bones.has(k)) { this.bones.set(k, o as THREE.Bone); this.rest.set(k, o.quaternion.clone()) } } })
    this.mixer = undefined
    const idle = g.animations.find(a => /\|Idle$/.test(a.name))
    if (idle) { this.mixer = new THREE.AnimationMixer(root); this.mixer.clipAction(idle).play() }
    this.bones.get('Chest')?.add(this.scarGroup) ?? this.bones.get('Torso')?.add(this.scarGroup)
    if (stage === 'knight') await this.knightOutfit()
    this.applyMuscle()
  }

  private async knightOutfit() {
    const steel: Record<string, number> = { Green: 0x5b6573, LightGreen: 0xaab4c0, Brown: 0x23324d, Brown2: 0x1b2638, Grey: 0x3a4150 }
    this.root?.traverse(o => {
      const m = o as THREE.Mesh, mat = m.material as THREE.MeshToonMaterial | undefined
      if (m.isMesh && mat && steel[mat.name] !== undefined) mat.color.set(steel[mat.name])
    })
    const hand = this.bones.get('HandR')
    if (!hand || !this.root) return
    const sword = await prop('Sword', 0.9)
    this.root.updateMatrixWorld(true)
    const ws = hand.getWorldScale(new THREE.Vector3())
    sword.scale.divide(ws)
    sword.rotation.x = Math.PI
    hand.add(sword)
  }

  setSkin(hex: string) {
    this.root?.traverse(o => {
      const m = o as THREE.Mesh
      const mat = m.material as THREE.MeshToonMaterial | undefined
      if (m.isMesh && mat?.name === 'Skin') mat.color.set(hex)
    })
  }

  /** Bulk up arms and chest without inflating children (head, hands). */
  private applyMuscle() {
    const set = new Set(MUSCLE_BONES.map(n => n.replace(/[^A-Za-z0-9]/g, '')))
    const target = (b: THREE.Object3D) => (set.has(b.name.replace(/[^A-Za-z0-9]/g, '')) ? this.muscle : 1)
    for (const b of this.bones.values()) {
      const parentT = (b.parent as THREE.Bone)?.isBone ? target(b.parent!) : 1
      const k = target(b) / parentT
      if (set.has(b.name.replace(/[^A-Za-z0-9]/g, ''))) b.scale.set(k, 1, k)
      else b.scale.set(k, k, k) // undo parent bulk for children
    }
  }

  update(v: Visuals) {
    this.muscle = v.muscle
    this.applyMuscle()
    ;(this.aura.material as THREE.PointsMaterial).opacity = Math.min(1, v.aura * 1.2 + (v.legend ? 0.4 : 0))
    this.aura.visible = v.aura > 0.05 || v.legend
    ;(this.auraRing.material as THREE.MeshBasicMaterial).opacity = v.aura * 0.3
    // scars: small red marks on the chest, max 3
    this.scarGroup.clear()
    for (let i = 0; i < Math.min(v.scars, 3); i++) {
      const s = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.018, 0.02), new THREE.MeshBasicMaterial({ color: 0xb3261e, userData: { outlineParameters: { visible: false } } }))
      s.position.set(-0.08 + i * 0.08, 0.05 + i * 0.05, 0.16)
      s.rotation.z = 0.6 - i * 0.5
      this.scarGroup.add(s)
    }
    this.scarGroup.scale.setScalar(1 / (this.root?.scale.x || 1))
    this.setSkin(v.skin)
  }

  celebrate() { this.celebrateT = 0 }

  tick(dt: number) {
    this.t += dt
    this.mixer?.update(dt)
    const pulse = 0.5 + 0.5 * Math.sin(this.t * 2)
    this.aura.rotation.y += dt * 0.3
    const pa = this.aura.geometry.getAttribute('position') as THREE.BufferAttribute
    for (let i = 0; i < pa.count; i++) { let y = pa.getY(i) + dt * 0.35; if (y > 2.3) y = 0; pa.setY(i, y) }
    pa.needsUpdate = true
    this.auraRing.scale.setScalar(1 + pulse * 0.05)
    if (!this.mixer) this.proceduralPose(dt)
    else if (this.celebrateT >= 0) this.group.position.y = Math.sin(Math.min(1, this.celebrateT / 0.8) * Math.PI) * 0.3
    if (this.celebrateT >= 0) { this.celebrateT += dt; if (this.celebrateT > 0.8) { this.celebrateT = -1; this.group.position.y = 0 } }
  }

  /** Rigged models without clips: lower arms from T-pose, breathe, sway; celebrate raises arms. */
  private proceduralPose(_dt: number) {
    const set = (name: string, x: number, y: number, z: number) => {
      const k = name.replace(/[^A-Za-z0-9]/g, ''); const b = this.bones.get(k), r = this.rest.get(k)
      if (!b || !r) return
      b.quaternion.copy(r).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z)))
    }
    const breathe = Math.sin(this.t * 1.6) * 0.03
    const c = this.celebrateT >= 0 ? Math.sin(Math.min(1, this.celebrateT / 0.8) * Math.PI) : 0
    const down = ARM_DOWN * (1 - c) + 1.1 * c
    const ax = ARM_AXIS
    const v = (k: number) => [ax === 'x' ? k : 0, ax === 'y' ? k : 0, ax === 'z' ? k : 0] as const
    set('UpperArm.L', ...v(down + breathe))
    set('UpperArm.R', ...v(down + breathe))
    set('Chest', breathe, 0, 0)
    set('Hips', 0, Math.sin(this.t * 0.7) * 0.05, 0)
    this.group.position.y = c * 0.25
  }
}
export let ARM_DOWN = -1.25
export let ARM_AXIS: 'x' | 'y' | 'z' = 'x'
export const setArmAxis = (a: 'x' | 'y' | 'z') => { ARM_AXIS = a }
export const setArmDown = (v: number) => { ARM_DOWN = v }
