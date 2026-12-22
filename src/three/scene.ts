import * as THREE from 'three'
import { OutlineEffect } from 'three/examples/jsm/effects/OutlineEffect.js'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { Hero } from './hero/hero'
import { Aura } from './aura'
import { Companion } from './companion'
import { Room } from './room'
import { World } from './world'
import type { Visuals } from '../core/visuals'

/** `today` leaves room above for the HUD; `gear` steps closer. */
export type View = 'today' | 'gear'
export interface HeroScene { update(v: Visuals): Promise<void>; view(v: View): void; celebrate(): void; evolve(): void; dispose(): void }

const VIEWS: Record<View, { pos: [number, number, number]; look: [number, number, number] }> = {
  today: { pos: [0.3, 1.35, 4.9], look: [0.08, 0.98, 0] },
  gear: { pos: [0.45, 1.38, 4.75], look: [0.16, 1.02, 0] },
}

export function createScene(el: HTMLElement): HeroScene {
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' })
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio))
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFSoftShadowMap
  el.appendChild(renderer.domElement)

  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 60)
  const outline = new OutlineEffect(renderer, { defaultThickness: 0.0035, defaultColor: [0.04, 0.04, 0.06] })
  const world = new World(scene), room = new Room(), hero = new Hero(), pet = new Companion(), aura = new Aura()
  hero.group.rotation.y = 0.12
  scene.add(world.group, room.group, hero.group, pet.group, aura.group)

  const controls = new OrbitControls(camera, renderer.domElement)
  controls.enablePan = false; controls.enableZoom = false; controls.enableDamping = true
  controls.minPolarAngle = 1.1; controls.maxPolarAngle = 1.55
  controls.minAzimuthAngle = -0.9; controls.maxAzimuthAngle = 0.9
  // Vertical swipes scroll the page; horizontal ones turn the camera.
  renderer.domElement.style.touchAction = 'pan-y'
  let cur: View = 'today'
  const aim = () => { const v = VIEWS[cur]; camera.position.set(...v.pos); controls.target.set(...v.look); controls.update() }
  aim()

  const resize = () => {
    const w = el.clientWidth, h = el.clientHeight
    if (!w || !h) return
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix()
  }
  const ro = new ResizeObserver(resize); ro.observe(el); resize()

  const calm = matchMedia('(prefers-reduced-motion: reduce)')
  const timer = new THREE.Timer()
  let raf = 0, alive = true
  const loop = () => {
    if (!alive) return
    raf = requestAnimationFrame(loop)
    timer.update()
    if (!el.clientHeight || document.hidden) return // another tab is showing: save the battery
    const dt = Math.min(0.05, timer.getDelta())
    hero.tick(dt); room.tick(dt); pet.tick(dt)
    if (!calm.matches) { world.tick(dt); aura.tick(dt) }
    controls.update()
    outline.render(scene, camera)
  }
  loop()

  return {
    async update(v) {
      await hero.ready
      hero.setMuscle(v.muscle); hero.setSkin(v.skin); hero.setOutfit(v.outfit); hero.setScars(v.scars)
      aura.set(v.aura, v.legend)
      await Promise.allSettled([world.show(v.region), room.update(v), pet.set(v.companion), hero.wear('weapon', v.weapon), hero.wear('head', v.head), hero.wear('cape', v.cape)])
    },
    view(v) { if (v !== cur) { cur = v; aim() } },
    celebrate() { hero.celebrate(); aura.pulse(0.6) },
    evolve() { hero.celebrate(); aura.pulse(1.6) },
    dispose() {
      alive = false; cancelAnimationFrame(raf); ro.disconnect(); controls.dispose()
      scene.traverse(o => { const m = o as THREE.Mesh; m.geometry?.dispose(); const mats = Array.isArray(m.material) ? m.material : m.material ? [m.material] : []; mats.forEach(x => x.dispose()) })
      renderer.dispose(); renderer.forceContextLoss(); el.innerHTML = ''
    },
  }
}
