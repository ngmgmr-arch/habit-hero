import * as THREE from 'three'
import { BOX, drawLayer, type Layer, type Look } from './drawing'
import type { OutfitId } from '../../core/visuals'

/** Height of the drawn hero in the scene, and the pixels each layer is painted at. */
const M = 0.001, PX = 0.8
const ORDER: Layer[] = ['back', 'body', 'far', 'near', 'cheer', 'head', 'blink', 'joy']
/** Where a layer turns, in drawing units: the neck for the head, the shoulders for the arms. */
const PIVOT: Partial<Record<Layer, [number, number]>> = { back: [0, 380], head: [0, 380], blink: [0, 380], joy: [0, 380], near: [-185, 460], far: [185, 460], cheer: [-185, 460] }
const wave = (t: number, s: number, o = 0) => Math.sin(t * s + o)

async function paint(svg: string) {
  const img = new Image(), loaded = new Promise((ok, no) => { img.onload = ok; img.onerror = no }) // Safari's decode() rejects some SVGs
  img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg.replace('<svg ', `<svg width="${BOX.w * PX}" height="${BOX.h * PX}" `)); await loaded
  const c = document.createElement('canvas'); c.width = BOX.w * PX; c.height = BOX.h * PX; c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height)
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t
}

/** The hand-drawn hero: flat ink layers standing in the 3D scene, animated like cut-out film cels. Same face to the scene as `Hero`. */
export class DrawnHero {
  readonly painted = true
  readonly ready = Promise.resolve()
  group = new THREE.Group()
  private figure = new THREE.Group()
  private layers = {} as Record<Layer, { pivot: THREE.Group; mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>; svg: string }>
  private look: Look = { outfit: 'thobe', skin: '#d9a77c', shemagh: false, glasses: false, scars: 0 }
  private queued = false
  private t = 0
  private blinkAt = 2
  private cheerT = -1

  constructor() {
    this.group.add(this.figure)
    ORDER.forEach((k, i) => {
      const [x, y] = PIVOT[k] ?? [0, 1800], g = new THREE.PlaneGeometry(BOX.w * M, BOX.h * M)
      g.translate(-x * M, (y - (BOX.y + BOX.h / 2)) * M, 0)
      const mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ transparent: true, alphaTest: 0.3, toneMapped: false, side: THREE.DoubleSide }))
      mesh.material.userData.outlineParameters = { visible: false }; mesh.renderOrder = 10 + i; mesh.visible = false
      // Shadows need a hard edge.
      mesh.castShadow = k !== 'blink' && k !== 'joy'
      const pivot = new THREE.Group(); pivot.position.set(x * M, (1800 - y) * M, i * 0.004); pivot.add(mesh); this.figure.add(pivot)
      this.layers[k] = { pivot, mesh, svg: '' }
    })
  }

  private set(p: Partial<Look>) { Object.assign(this.look, p); if (this.queued) return; this.queued = true; queueMicrotask(() => { this.queued = false; this.repaint().catch(e => console.error('drawing failed', e)) }) }
  /** Only layers whose drawing changed are painted again. */
  private async repaint() {
    await Promise.all(ORDER.map(async k => {
      const l = this.layers[k], svg = drawLayer(k, this.look); if (svg === l.svg) return
      l.svg = svg
      const map = svg ? await paint(svg) : null; if (l.svg !== svg) { map?.dispose(); return }
      const m = l.mesh.material; m.map?.dispose(); m.map = map; m.needsUpdate = true
      l.mesh.customDepthMaterial?.dispose(); l.mesh.customDepthMaterial = map ? new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map, alphaTest: 0.5 }) : undefined
    }))
  }
  setOutfit(outfit: OutfitId) { this.set({ outfit }) }
  setSkin(skin: string) { this.set({ skin }) }
  setScars(scars: number) { this.set({ scars }) }
  dress(shemagh: boolean, glasses: boolean) { this.set({ shemagh, glasses }) }
  async wear(slot: 'weapon' | 'head' | 'cape', id: string | undefined) { this.set({ [slot]: id }) }
  /** Broader shoulders as fitness grows. */
  setMuscle(k: number) { const m = Math.max(0, k - 1); for (const l of ['body', 'near', 'far', 'cheer'] as const) this.layers[l].pivot.scale.x = 1 + m * 0.22; for (const [l, s] of [['near', -1], ['far', 1], ['cheer', -1]] as const) this.layers[l].pivot.position.x = s * 0.185 * (1 + m * 0.22) }
  celebrate() { this.cheerT = 0 }
  /** Drawings are flat: turn most of the way to the camera, leaving a little depth between the layers. */
  face(camera: THREE.Camera) { this.group.rotation.y = Math.atan2(camera.position.x, camera.position.z) * 0.85 }

  tick(dt: number) {
    this.t += dt
    const t = this.t, br = wave(t, 1.7), sway = wave(t, 0.6), L = this.layers
    if (this.cheerT >= 0 && (this.cheerT += dt) > 1.6) this.cheerT = -1
    const c = this.cheerT < 0 ? 0 : Math.sin(Math.min(1, this.cheerT / 1.6) * Math.PI), up = c > 0.3
    if (t > this.blinkAt + 0.14) this.blinkAt = t + 2 + Math.random() * 3.5
    for (const k of ORDER) L[k].mesh.visible = !!L[k].mesh.material.map && (k === 'near' ? !up : k === 'cheer' || k === 'joy' ? up : k === 'blink' ? !up && t > this.blinkAt : true)
    this.figure.position.y = c * 0.05
    this.figure.rotation.z = sway * 0.004
    L.body.pivot.scale.y = 1 + br * 0.0022
    const lift = br * 0.003, turn = wave(t, 0.8, 1) * 0.012 - c * 0.03
    for (const k of ['back', 'head', 'blink', 'joy'] as const) { L[k].pivot.position.y = 1.42 + lift; L[k].pivot.rotation.z = k === 'back' ? turn * 0.5 : turn }
    L.near.pivot.position.y = L.far.pivot.position.y = L.cheer.pivot.position.y = 1.34 + lift
    L.near.pivot.rotation.z = -0.012 + wave(t, 1.1) * 0.012 - c * 0.5; L.far.pivot.rotation.z = 0.012 + wave(t, 1.1, 0.8) * 0.012 + c * 0.05
    L.cheer.pivot.rotation.z = (1 - c) * 0.3 + wave(t, 14) * 0.012
  }
}
