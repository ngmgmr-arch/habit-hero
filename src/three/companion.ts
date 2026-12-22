import * as THREE from 'three'
import { clone as skeletonClone } from 'three/examples/jsm/utils/SkeletonUtils.js'
import { loadGltf } from './loader'
import { toonify } from './toon'

const PETS: Record<string, { model: string; h: number; at: [number, number, number] }> = {
  wolf: { model: 'Wolf', h: 0.78, at: [0.92, 0.12, -0.5] }, fox: { model: 'Fox', h: 0.52, at: [0.75, 0.4, -0.5] },
  husky: { model: 'Husky', h: 0.68, at: [0.85, 0.2, -0.5] }, horse: { model: 'Horse', h: 1.75, at: [1.25, -0.75, -0.75] },
}
export class Companion {
  group = new THREE.Group()
  private id = ''
  private mixer?: THREE.AnimationMixer
  async set(id = '') {
    if (id === this.id) return
    this.id = id; this.group.clear(); this.mixer = undefined
    const p = PETS[id]; if (!p) return
    const g = await loadGltf(p.model).catch(() => undefined)
    if (!g || this.id !== id) return
    const o = skeletonClone(g.scene); toonify(o)
    this.mixer = new THREE.AnimationMixer(o)
    const idle = g.animations.find(a => /\|Idle$/.test(a.name)); if (idle) this.mixer.clipAction(idle).play()
    this.mixer.update(0.01); o.updateMatrixWorld(true)
    // Skinned boxes are unreliable: size it by its skeleton.
    let lo = Infinity, hi = -Infinity; const v = new THREE.Vector3()
    o.traverse(c => { if ((c as THREE.Bone).isBone) { c.getWorldPosition(v); lo = Math.min(lo, v.y); hi = Math.max(hi, v.y) } const m = c as THREE.Mesh; if (m.isMesh) { m.castShadow = true; m.frustumCulled = false } })
    const k = p.h / (hi - lo); o.scale.multiplyScalar(k); o.position.y = -lo * k
    this.group.add(o); this.group.position.set(p.at[0], 0, p.at[1]); this.group.rotation.y = p.at[2]
  }
  tick(dt: number) { this.mixer?.update(dt) }
}
