import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { VRMLoaderPlugin, VRMUtils, type VRM, type VRMHumanBoneName } from '@pixiv/three-vrm'
import type { MToonMaterial } from '@pixiv/three-vrm'
import { OUTFITS, paintTop, type OutfitId } from './outfits'
import { toonMat } from '../toon'
import { prop } from '../loader'
import { makePersona, type Persona } from './persona'

const NO_OUTLINE = { outlineParameters: { visible: false } }
const WAIST = 1.04, TAIL = 0.68
const smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }

let source: Promise<ArrayBuffer> | undefined
const fetchHero = () => (source ??= fetch(`${import.meta.env.BASE_URL}models/hero.vrm`).then(r => { if (!r.ok) throw new Error('hero.vrm ' + r.status); return r.arrayBuffer() }).catch(e => { source = undefined; throw e }))

/** Cape colours: cloth, lining, hem. */
const CAPES: Record<string, [string, string, string]> = {
  cape_black: ['#15161d', '#2c3350', '#5f6b88'], cape_crimson: ['#7c1622', '#2a080c', '#d3a853'],
  cape_forest: ['#24452f', '#10201a', '#d3a853'], cape_frost: ['#dfe6ef', '#5f86c9', '#8fb0e0'],
}
const WEAPONS: Record<string, { model: string; size: number }> = {
  dagger: { model: 'Dagger', size: 0.42 }, sword: { model: 'Sword_2', size: 0.98 }, claymore: { model: 'Claymore', size: 1.25 }, sword_gold: { model: 'Sword_Golden', size: 1.02 },
}
/** Blade models stand on their pommel; hang them from the fist, tip forward and down. */
async function makeWeapon(id: string) {
  const w = WEAPONS[id]; if (!w) return
  const o = await prop(w.model, w.size, 'height'), g = new THREE.Group()
  o.position.y -= w.size * 0.13; g.add(o)
  g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(-0.72, 0.2, 0.62).normalize()); g.position.set(-0.075, -0.03, 0.0)
  return g
}
async function makeHead(id: string) {
  const g = new THREE.Group()
  if (id === 'crown') { const c = await prop('Crown', 0.17); c.position.y += 0.2; c.position.z += 0.01; c.rotation.x = -0.08; g.add(c); return g }
  const gold = id === 'circlet'
  const band = new THREE.Mesh(new THREE.TorusGeometry(0.118, gold ? 0.0045 : 0.009, 8, 60), toonMat(gold ? '#e2b85c' : '#a3202c'))
  band.rotation.x = Math.PI / 2 + 0.1; band.scale.set(1, 1.12, gold ? 1 : 2); band.position.set(0, 0.115, 0.012); g.add(band)
  if (gold) { const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.014), new THREE.MeshBasicMaterial({ color: '#7fb4ff', userData: NO_OUTLINE })); gem.position.set(0, 0.105, 0.148); g.add(gem) }
  else for (const s of [-1, 1]) { const tail = new THREE.Mesh(new THREE.PlaneGeometry(0.028, 0.2, 1, 6), toonMat('#a3202c', { side: THREE.DoubleSide })); tail.position.set(s * 0.02, 0.03, -0.135); tail.rotation.set(0.25, 0, s * 0.22); g.add(tail) }
  return g
}

/** The player's avatar: a CC0 anime body with repainted outfits, posed and animated in code. */
export class Hero {
  group = new THREE.Group()
  vrm?: VRM
  private top: MToonMaterial[] = []
  private topMesh?: THREE.SkinnedMesh
  private topGeo: { loose?: THREE.BufferGeometry; fitted?: THREE.BufferGeometry; coat?: THREE.BufferGeometry } = {}
  private waist = { x: 0.15, z0: -0.12, z1: 0.12 }
  private topImage?: CanvasImageSource
  private skin: MToonMaterial[] = []
  private pants: MToonMaterial[] = []
  private iris: MToonMaterial[] = []
  private coat = new THREE.Group()
  private tail?: { mesh: THREE.Mesh; rest: Float32Array }
  private outfit?: OutfitId
  private t = 0
  private blinkAt = 2
  private celebrateT = -1
  private pose = { armed: false }
  ready: Promise<void>
  /** Resting smile, 0..1. */
  private smile: number

  private persona?: Persona
  readonly painted: boolean
  constructor(painted = false) { this.painted = painted; this.smile = painted ? 0.12 : 0; this.ready = this.load() }

  private async load() {
    const loader = new GLTFLoader(); loader.register(p => new VRMLoaderPlugin(p))
    const gltf = await loader.parseAsync((await fetchHero()).slice(0), '')
    const vrm = gltf.userData.vrm as VRM
    VRMUtils.rotateVRM0(vrm)
    this.vrm = vrm
    vrm.scene.traverse(o => {
      const m = o as THREE.SkinnedMesh
      if (!m.isMesh) return
      m.castShadow = true; m.frustumCulled = false
      const mats = (Array.isArray(m.material) ? m.material : [m.material]) as MToonMaterial[]
      for (const x of mats) {
        x.userData = { ...x.userData, ...NO_OUTLINE }
        if (/SKIN/.test(x.name)) this.skin.push(x)
        if (/Bottoms/.test(x.name)) this.pants.push(x)
        if (/EyeIris/.test(x.name)) this.iris.push(x)
        if (/Tops/.test(x.name)) { this.top.push(x); this.topMesh = m; this.topImage ??= x.map?.image as CanvasImageSource }
      }
    })
    this.proportions()
    this.cutTop()
    this.group.add(vrm.scene)
    if (this.painted) this.persona = makePersona(this)
    vrm.update(0)
  }

  bone(n: VRMHumanBoneName) { return this.vrm?.humanoid.getRawBoneNode(n) ?? undefined }
  private nb(n: VRMHumanBoneName) { return this.vrm?.humanoid.getNormalizedBoneNode(n) }

  /** Slightly older, broader build than the stock teen body. */
  private proportions() {
    const pos = (n: VRMHumanBoneName, k: number) => this.bone(n)?.position.multiplyScalar(k)
    for (const s of ['left', 'right'] as const) {
      pos(`${s}LowerLeg`, 1.07); pos(`${s}Foot`, 1.07); pos(`${s}UpperArm`, 1.16); pos(`${s}LowerArm`, 1.04)
    }
    this.bone('head')?.scale.setScalar(0.9)
    const hips = this.nb('hips'); if (hips) hips.position.y *= 1.035
  }

  /** A second cut of the hoodie, taken in at the waist. */
  private cutTop() {
    const m = this.topMesh; if (!m) return
    const g = m.geometry, idx = g.index!, pos = g.getAttribute('position')
    const range = g.groups.length ? undefined : { start: 0, count: idx.count }
    if (!range) return
    const used = new Set<number>(); for (let i = 0; i < idx.count; i++) used.add(idx.getX(i))
    const fittedPos = (pos as THREE.BufferAttribute).clone()
    for (const i of used) {
      const y = pos.getY(i), x = pos.getX(i)
      if (Math.abs(x) > 0.24) continue
      const w = smooth(1.27, 1.08, y) * (1 - 0.55 * smooth(1.0, 0.86, y)) // tight at the waist, easing over the hips
      const k = 1 - 0.3 * w
      fittedPos.setX(i, x * k); fittedPos.setZ(i, pos.getZ(i) * (1 - 0.26 * w))
    }
    const fitted = g.clone(); fitted.setAttribute('position', fittedPos)
    this.waist = { x: 0, z0: 0, z1: 0 }
    for (const i of used) if (Math.abs(fittedPos.getY(i) - WAIST) < 0.045 && Math.abs(fittedPos.getX(i)) < 0.24) { this.waist.x = Math.max(this.waist.x, Math.abs(fittedPos.getX(i))); this.waist.z0 = Math.min(this.waist.z0, -fittedPos.getZ(i)); this.waist.z1 = Math.max(this.waist.z1, -fittedPos.getZ(i)) }
    // Under a coat everything below the belt is tucked inside the coat tail.
    const tucked = fittedPos.clone(), W = this.waist
    for (const i of used) {
      const y = tucked.getY(i), x = tucked.getX(i), z = tucked.getZ(i); if (y > WAIST + 0.06 || Math.abs(x) > 0.3) continue
      const c = -(W.z0 + W.z1) / 2, r = Math.hypot(x / W.x, (z - c) / ((W.z1 - W.z0) / 2)), k = r > 0.86 ? 0.86 / r : 1
      const f = 1 - (1 - k) * smooth(WAIST + 0.06, WAIST + 0.02, y)
      tucked.setX(i, x * f); tucked.setZ(i, c + (z - c) * f)
    }
    const coat = g.clone(); coat.setAttribute('position', tucked)
    this.topGeo = { loose: g, fitted, coat }
  }

  /** Painted hero only: scarf instead of bare hair, and glasses. */
  dress(shemagh: boolean, glasses: boolean) { this.scarf = shemagh; this.hangCape(); this.persona?.head(shemagh); this.persona?.glasses(glasses) }

  setOutfit(id: OutfitId) {
    if (!this.vrm || id === this.outfit) return
    this.outfit = id
    this.persona?.thobe(id === 'thobe')
    const o = OUTFITS[id]
    const { map, glow } = paintTop(this.topImage!, o)
    for (const m of this.top) {
      if (m.map && m.map instanceof THREE.CanvasTexture) m.map.dispose()
      if (m.isOutline) { m.map = map; m.needsUpdate = true; continue }
      m.map = map; m.shadeMultiplyTexture = map
      m.emissiveMap = glow ?? null; m.emissive.set(glow ? 0xffffff : 0x000000); m.emissiveIntensity = glow ? 1.6 : 0
      m.needsUpdate = true
    }
    if (this.topMesh) this.topMesh.geometry = (id === 'hoodie' ? this.topGeo.loose : o.coat ? this.topGeo.coat : this.topGeo.fitted) ?? this.topMesh.geometry
    for (const m of this.pants) { m.color.set(o.pants ?? '#ffffff'); if (o.pants) m.color.multiplyScalar(4) }
    for (const m of this.iris) { m.emissive.set(o.glow ?? '#000000'); m.emissiveMap = o.glow ? m.map : null; m.emissiveIntensity = o.glow ? 1.4 : 0; m.needsUpdate = true }
    this.buildCoat(id)
  }

  private buildCoat(id: OutfitId) {
    this.coat.traverse(c => { const m = c as THREE.Mesh; m.geometry?.dispose() })
    this.coat.clear(); this.coat.parent?.removeFromParent(); this.coat.removeFromParent(); this.tail = undefined
    for (const p of this.parts) p.parent?.removeFromParent()
    this.parts = []
    const o = OUTFITS[id]
    if (!o.coat) return
    const vrm = this.vrm!, hips = this.bone('hips')!, root = this.group.getWorldPosition(new THREE.Vector3())
    vrm.humanoid.resetNormalizedPose(); vrm.humanoid.update(); this.group.updateMatrixWorld(true)
    const cloth = toonMat(new THREE.Color(o.ramp[1]).lerp(new THREE.Color(o.ramp[2]), 0.3), { side: THREE.FrontSide }), lining = toonMat(o.lining ?? o.ramp[0], { side: THREE.BackSide })
    const trim = toonMat(o.trim, { side: THREE.DoubleSide }); if (o.glow) { trim.emissive.set(o.glow); trim.emissiveIntensity = 0.9 }
    // Coat tail: an open-fronted flared shell from the waist to the calves.
    const COLS = 48, ROWS = 14, gap = 0.5, H = TAIL, wx = this.waist.x + 0.01, wz = (this.waist.z1 - this.waist.z0) / 2 + 0.01, cz = (this.waist.z1 + this.waist.z0) / 2
    const v: number[] = [], uvs: number[] = [], ix: number[] = []
    for (let r = 0; r <= ROWS; r++) for (let c = 0; c <= COLS; c++) {
      const t = r / ROWS, a = gap / 2 * (1 + t * 0.9) + (c / COLS) * (Math.PI * 2 - gap * (1 + t * 0.9)) // 0 = front
      const fold = Math.sin(a * 9) * 0.013 * t + Math.sin(a * 5 + 1) * 0.012 * t
      const rx = wx + 0.12 * Math.pow(t, 0.7) + fold, rz = wz + 0.14 * Math.pow(t, 0.75) + fold
      v.push(Math.sin(a) * rx, -H * t + (c === 0 || c === COLS ? 0.012 * t : 0), cz + Math.cos(a) * rz); uvs.push(c / COLS, t)
      if (r < ROWS && c < COLS) { const i = r * (COLS + 1) + c; ix.push(i, i + COLS + 1, i + 1, i + 1, i + COLS + 1, i + COLS + 2) }
    }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2)); geo.setIndex(ix); geo.computeVertexNormals()
    const outer = new THREE.Mesh(geo, cloth), inner = new THREE.Mesh(geo, lining)
    outer.castShadow = true
    // trim along both front edges and the hem, sharing the shell's vertices
    const strip = (pairs: number[][]) => { const g2 = new THREE.BufferGeometry(); g2.setAttribute('position', geo.getAttribute('position')); g2.setAttribute('normal', geo.getAttribute('normal')); const s: number[] = []; for (let i = 0; i < pairs.length - 1; i++) { const [a, b] = pairs[i], [c, d] = pairs[i + 1]; s.push(a, b, c, c, b, d) } g2.setIndex(s); const m = new THREE.Mesh(g2, trim); m.scale.set(1.012, 1, 1.012); m.userData = NO_OUTLINE; return m }
    const row = (c1: number, c2: number) => Array.from({ length: ROWS + 1 }, (_, r) => [r * (COLS + 1) + c1, r * (COLS + 1) + c2])
    const belt = new THREE.Mesh(new THREE.CylinderGeometry(wx + 0.006, wx + 0.008, 0.045, 40, 1, true), toonMat(o.ramp[0], { side: THREE.DoubleSide })); belt.scale.z = (wz + 0.006) / (wx + 0.006); belt.position.z = cz
    const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.036, 0.012), trim); buckle.position.z = cz + wz + 0.012
    this.coat.add(outer, inner, strip(row(0, 1)), strip(row(COLS - 1, COLS)), belt, buckle)
    const wp = hips.getWorldPosition(new THREE.Vector3())
    this.coat.position.set(0, WAIST + 0.035 - (wp.y - root.y), -(wp.z - root.z))
    this.attach(hips, this.coat)
    this.tail = { mesh: outer, rest: new Float32Array(v) }
    // Tall boots
    for (const side of ['left', 'right'] as const) {
      const b = new THREE.Group(), shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.064, 0.052, 0.33, 24, 1, true), toonMat('#15151a', { side: THREE.DoubleSide }))
      const top = new THREE.Mesh(new THREE.TorusGeometry(0.064, 0.0045, 6, 28), trim); top.rotation.x = Math.PI / 2; top.position.y = 0.165
      b.add(shaft, top); b.position.set(0, -0.275, -0.014); b.rotation.x = 0.04; shaft.castShadow = true
      this.attach(this.bone(`${side}LowerLeg`)!, b); this.parts.push(b)
    }
    // Shoulder guards
    if (o.pauldrons) for (const s of ['left', 'right'] as const) {
      const p = new THREE.Group(), steel = toonMat(o.pauldrons, { side: THREE.DoubleSide })
      for (let i = 0; i < 3; i++) {
        const plate = new THREE.Mesh(new THREE.SphereGeometry(0.076 - i * 0.004, 24, 8, 0, Math.PI * 2, 0, 1.25), steel)
        plate.position.set(0.004 + 0.034 * i, 0.004 - 0.004 * i, 0); plate.rotation.z = 0.12 - i * 0.12; plate.scale.set(0.86, 0.95, 1.04); plate.castShadow = true; p.add(plate)
        const edge = new THREE.Mesh(new THREE.TorusGeometry((0.076 - i * 0.004) * Math.sin(1.25), 0.0032, 6, 32), trim)
        edge.rotation.x = Math.PI / 2; edge.position.y = (0.076 - i * 0.004) * Math.cos(1.25); plate.add(edge)
      }
      const w = new THREE.Group(); w.add(p); if (s === 'right') w.scale.x = -1
      this.attach(this.bone(`${s}UpperArm`)!, w); this.parts.push(w)
    }
  }
  private parts: THREE.Object3D[] = []

  /** Parent to a bone but keep the object's axes aligned with the avatar (x = its left, z = forward). */
  attach(bone: THREE.Object3D, o: THREE.Object3D) {
    // Measure against the bind pose so the result does not depend on the current animation frame.
    this.vrm!.humanoid.resetNormalizedPose(); this.vrm!.humanoid.update(); this.group.updateMatrixWorld(true)
    const holder = new THREE.Group()
    const rest = bone.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(this.group.getWorldQuaternion(new THREE.Quaternion()))
    holder.quaternion.copy(rest); holder.add(o); bone.add(holder)
    return holder
  }

  // ---- gear -------------------------------------------------------------------------------------
  private worn: Partial<Record<'weapon' | 'head' | 'cape', { id: string; holder: THREE.Object3D }>> = {}
  private capeCloth?: { mesh: THREE.Mesh; rest: Float32Array }

  async wear(slot: 'weapon' | 'head' | 'cape', id: string | undefined) {
    await this.ready
    if (this.worn[slot]?.id === (id ?? '')) return
    this.worn[slot]?.holder.removeFromParent()
    const token = { id: id ?? '', holder: new THREE.Group() as THREE.Object3D }
    this.worn[slot] = token
    if (slot === 'weapon') this.pose.armed = !!id
    if (slot === 'cape') this.capeCloth = undefined
    if (!id) return
    const o = slot === 'cape' ? this.makeCape(id) : slot === 'head' ? await makeHead(id) : await makeWeapon(id)
    if (this.worn[slot] !== token || !o) return
    token.holder = this.attach(this.bone(slot === 'weapon' ? 'rightHand' : slot === 'head' ? 'head' : 'upperChest')!, o)
  }

  private scarf = false
  private cape?: THREE.Object3D
  /** Under a shemagh the cloak starts lower and lies closer, so the cloth covers its top edge. */
  private hangCape() { const k = this.scarf && this.painted ? 1 : 0; this.cape?.position.set(0, 0.13 - 0.1 * k, 0); this.cape?.scale.set(1 - 0.06 * k, 1 - 0.08 * k, 1 - 0.08 * k) }
  private makeCape(id: string) {
    const [color, lining, trimC] = CAPES[id] ?? CAPES.cape_black
    const COLS = 26, ROWS = 20, H = 1.12, v: number[] = [], ix: number[] = []
    for (let r = 0; r <= ROWS; r++) for (let c = 0; c <= COLS; c++) {
      const t = r / ROWS, u = c / COLS * 2 - 1, half = 0.2 + 0.16 * Math.pow(t, 0.8)
      const wrap = u * (1.45 - 0.35 * t), depth = 0.15 + 0.17 * Math.pow(t, 0.7)
      v.push(Math.sin(wrap) * half, -H * t, -Math.cos(wrap) * depth - Math.sin(u * 14) * 0.018 * t)
      if (r < ROWS && c < COLS) { const i = r * (COLS + 1) + c; ix.push(i, i + 1, i + COLS + 1, i + 1, i + COLS + 2, i + COLS + 1) }
    }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); geo.setIndex(ix); geo.computeVertexNormals()
    const g = new THREE.Group(), out = new THREE.Mesh(geo, toonMat(color, { side: THREE.FrontSide })), inn = new THREE.Mesh(geo, toonMat(lining, { side: THREE.BackSide }))
    out.castShadow = true
    const hem = new THREE.BufferGeometry(); hem.setAttribute('position', geo.getAttribute('position')); hem.setAttribute('normal', geo.getAttribute('normal'))
    const hi: number[] = []; for (let c = 0; c < COLS; c++) { const i = (ROWS - 1) * (COLS + 1) + c; hi.push(i, i + 1, i + COLS + 1, i + 1, i + COLS + 2, i + COLS + 1) } hem.setIndex(hi)
    const hemM = new THREE.Mesh(hem, toonMat(trimC, { side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }))
    for (const s of [-1, 1]) { const pin = new THREE.Mesh(new THREE.SphereGeometry(0.012, 12, 8), toonMat(trimC)); pin.position.set(s * 0.15, 0.0, 0.05); g.add(pin) }
    g.add(out, inn, hemM); this.cape = g; this.hangCape()
    this.capeCloth = { mesh: out, rest: new Float32Array(v) }
    return g
  }

  setSkin(hex: string) {
    const base = new THREE.Color('#f1c9a5'), want = new THREE.Color(hex)
    const k = new THREE.Color(Math.min(1, want.r / base.r), Math.min(1, want.g / base.g), Math.min(1, want.b / base.b))
    if (this.painted) k.multiply(new THREE.Color(1, 0.93, 0.76)) // golden film skin
    for (const m of this.skin) { if (m.isOutline) continue; m.color.copy(k); m.shadeColorFactor.setRGB(0.97, this.painted ? 0.8 : 0.76, this.painted ? 0.72 : 0.8, THREE.SRGBColorSpace).multiply(k) }
  }

  setMuscle(k: number) {
    const m = Math.max(0, k - 1) // 0..0.35
    this.bone('upperChest')?.scale.set(1 + m * 0.35, 1, 1 + m * 0.35)
    for (const s of ['left', 'right'] as const) { this.bone(`${s}UpperArm`)?.scale.set(1, 1 + m * 0.6, 1 + m * 0.6) }
    this.bone('neck')?.scale.set(1 / (1 + m * 0.2), 1, 1 / (1 + m * 0.2))
  }

  /** Unhealed setbacks show as small plasters on the cheeks (at most three). */
  setScars(n: number) {
    this.scars.forEach(o => o.removeFromParent()); this.scars = []
    const spots: Array<[number, number, number]> = [[0.05, 0.028, 0.5], [-0.052, 0.036, -0.35], [0.046, 0.052, -0.2]]
    for (const [x, y, z] of spots.slice(0, Math.min(3, n))) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.01, 0.004), new THREE.MeshBasicMaterial({ color: '#efd9b6', userData: NO_OUTLINE }))
      m.position.set(x, y, 0.082); m.rotation.set(0, Math.sign(x) * 0.62, z); const h = this.attach(this.bone('head')!, m); this.scars.push(h)
    }
  }
  private scars: THREE.Object3D[] = []
  celebrate() { this.celebrateT = 0 }

  tick(dt: number) {
    const vrm = this.vrm; if (!vrm) return
    this.t += dt
    const t = this.t, br = Math.sin(t * 1.7), sway = Math.sin(t * 0.6)
    const c = this.celebrateT >= 0 ? Math.sin(Math.min(1, this.celebrateT / 1.4) * Math.PI) : 0, ce = smooth(0, 0.6, c)
    const set = (n: VRMHumanBoneName, x: number, y: number, z: number) => { this.nb(n)?.rotation.set(x, y, z) }
    const mix = (a: number, b: number) => a + (b - a) * ce
    // Weight on one leg, shoulders countering the hips.
    set('hips', 0, 0.06, 0.035 + sway * 0.008)
    set('spine', -0.02, -0.03, -0.035); set('chest', -0.02 + br * 0.012, -0.03, -0.012 - sway * 0.006)
    set('upperChest', br * 0.014, 0, 0)
    set('neck', 0.03, 0.02, 0.01); set('head', 0.045 + br * 0.008 - ce * 0.12, 0.03 + Math.sin(t * 0.37) * 0.07, 0.025)
    set('leftUpperLeg', 0.02, 0.1, -0.075); set('leftLowerLeg', 0.05, 0, 0); set('leftFoot', -0.03, 0.12, 0.03)
    set('rightUpperLeg', -0.13, -0.16, 0.055); set('rightLowerLeg', 0.2, 0, 0); set('rightFoot', -0.05, -0.14, -0.07)
    set('leftShoulder', 0, 0, 0.05 + br * 0.012); set('rightShoulder', 0, 0, -0.05 - br * 0.012)
    set('leftUpperArm', 0.1, 0.08, 1.22 + br * 0.012); set('leftLowerArm', 0, -0.32, 0.06)
    set('rightUpperArm', mix(0.1, 0), mix(-0.08, 0.3), mix(-1.2 - br * 0.012, 0.3)); set('rightLowerArm', mix(0, 0.5), mix(this.pose.armed ? 0.42 : 0.32, 0), mix(-0.06, 1.2)) // a raised fist
    set('leftHand', 0, 0, 0.08); set('rightHand', 0, this.pose.armed ? 0.1 : 0, -0.08)
    const grip = (s: 'left' | 'right', k: number) => {
      const z = s === 'left' ? k : -k
      for (const f of ['Index', 'Middle', 'Ring', 'Little'] as const) { set(`${s}${f}Proximal`, 0, 0, z); set(`${s}${f}Intermediate`, 0, 0, z * 1.2); set(`${s}${f}Distal`, 0, 0, z * 0.8) }
      set(`${s}ThumbProximal`, 0, s === 'left' ? -k * 0.5 : k * 0.5, 0)
    }
    grip('left', 0.38); grip('right', mix(this.pose.armed ? 1.15 : 0.38, 1.35))
    this.group.position.y = c * 0.04
    // Face: blink every few seconds, a confident smile when a quest is done.
    const ex = vrm.expressionManager
    if (ex) {
      if (t > this.blinkAt + 0.16) this.blinkAt = t + 2 + Math.random() * 3.5
      const b = t > this.blinkAt ? Math.sin(((t - this.blinkAt) / 0.16) * Math.PI) : 0
      ex.setValue('blink', Math.max(0, b) * (1 - ce)); ex.setValue('relaxed', Math.max(this.smile, ce * 0.6))
    }
    if (this.celebrateT >= 0) { this.celebrateT += dt; if (this.celebrateT > 1.4) this.celebrateT = -1 }
    this.sway(t)
    vrm.update(dt)
  }

  private sway(t: number) {
    if (this.capeCloth) {
      const p = this.capeCloth.mesh.geometry.getAttribute('position') as THREE.BufferAttribute, r = this.capeCloth.rest
      for (let i = 0; i < p.count; i++) {
        const k = Math.pow(-r[i * 3 + 1] / 1.12, 1.5), x = r[i * 3]
        p.setXYZ(i, x + Math.sin(t * 0.9 + 1) * 0.03 * k, r[i * 3 + 1], r[i * 3 + 2] - (0.05 + Math.sin(t * 1.3 + x * 9) * 0.035) * k)
      }
      p.needsUpdate = true
    }
    if (!this.tail) return
    const p = this.tail.mesh.geometry.getAttribute('position') as THREE.BufferAttribute, r = this.tail.rest
    for (let i = 0; i < p.count; i++) {
      const y = r[i * 3 + 1], k = Math.pow(-y / TAIL, 1.6), a = Math.atan2(r[i * 3], r[i * 3 + 2])
      p.setXYZ(i, r[i * 3] + Math.sin(t * 1.1 + a * 1.5) * 0.02 * k, y, r[i * 3 + 2] - (0.03 + Math.sin(t * 1.4 + a) * 0.018) * k * (r[i * 3 + 2] < 0 ? 1 : 0.2))
    }
    p.needsUpdate = true
  }
}
