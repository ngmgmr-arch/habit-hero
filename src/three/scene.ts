import * as THREE from 'three'
import { OutlineEffect } from 'three/examples/jsm/effects/OutlineEffect.js'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { Character } from './character'
import { Room } from './room'
import type { Visuals } from '../core/visuals'

export interface HeroScene { update(v: Visuals): Promise<void>; celebrate(): void; evolve(): void; dispose(): void }

export function createScene(el: HTMLElement): HeroScene {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true })
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio))
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFSoftShadowMap
  renderer.outputColorSpace = THREE.SRGBColorSpace
  el.appendChild(renderer.domElement)

  const scene = new THREE.Scene()
  scene.fog = new THREE.Fog(0x14111f, 6, 12)
  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 50)
  camera.position.set(0, 2.1, 4.6)

  scene.add(new THREE.HemisphereLight(0xe6e0ff, 0x3a2a55, 1.6))
  const key = new THREE.DirectionalLight(0xffffff, 2.2)
  key.position.set(2.5, 5, 3); key.castShadow = true
  key.shadow.mapSize.set(1024, 1024)
  Object.assign(key.shadow.camera, { left: -3, right: 3, top: 3, bottom: -3 })
  const rimLight = new THREE.DirectionalLight(0x9b7bff, 1.2); rimLight.position.set(-3, 3, -3)
  scene.add(key, rimLight)

  const outline = new OutlineEffect(renderer, { defaultThickness: 0.0045, defaultColor: [0.05, 0.03, 0.1] })
  // fantasy sky: floating stars
  {
    const N = 300, pos = new Float32Array(N * 3)
    for (let i = 0; i < N; i++) { const a = Math.random() * Math.PI * 2, r = 6 + Math.random() * 8; pos.set([Math.cos(a) * r, Math.random() * 7 - 1, Math.sin(a) * r], i * 3) }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    scene.add(new THREE.Points(g, new THREE.PointsMaterial({ userData: { outlineParameters: { visible: false } }, color: 0xcfc4ff, size: 0.06, transparent: true, opacity: 0.8, fog: false })))
  }
  const room = new Room(); scene.add(room.group)
  const hero = new Character(); scene.add(hero.group)

  // evolve burst
  const burst = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), new THREE.MeshBasicMaterial({ userData: { outlineParameters: { visible: false } }, color: 0xffe08a, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }))
  burst.position.y = 0.9; scene.add(burst)
  let burstT = -1

  const controls = new OrbitControls(camera, renderer.domElement)
  controls.target.set(0, 0.85, 0)
  controls.enablePan = false
  controls.enableDamping = true
  controls.minDistance = 3; controls.maxDistance = 6.5
  controls.minPolarAngle = 0.6; controls.maxPolarAngle = 1.45
  controls.autoRotate = false

  const resize = () => {
    const w = el.clientWidth || 1, h = el.clientHeight || 1
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix()
  }
  const ro = new ResizeObserver(resize); ro.observe(el); resize()

  const clock = new THREE.Clock()
  let raf = 0, alive = true
  const loop = () => {
    if (!alive) return
    raf = requestAnimationFrame(loop)
    const dt = Math.min(0.05, clock.getDelta())
    hero.tick(dt); room.tick(dt); controls.update()
    if (burstT >= 0) {
      burstT += dt
      const k = burstT / 1.2
      burst.scale.setScalar(0.3 + k * 2.5); (burst.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 0.7 * (1 - k))
      if (k >= 1) burstT = -1
    }
    renderer.clear()
    outline.render(scene, camera)
  }
  loop()

  return {
    async update(v) { await Promise.all([hero.setModel(v.model, v.stage), room.update(v)]); hero.update(v) },
    celebrate() { hero.celebrate() },
    evolve() { burstT = 0; hero.celebrate() },
    dispose() {
      alive = false; cancelAnimationFrame(raf); ro.disconnect(); controls.dispose()
      scene.traverse(o => { const m = o as THREE.Mesh; m.geometry?.dispose(); const mats = Array.isArray(m.material) ? m.material : m.material ? [m.material] : []; mats.forEach(x => x.dispose()) })
      renderer.dispose(); renderer.forceContextLoss(); el.innerHTML = ''
    },
  }
}
