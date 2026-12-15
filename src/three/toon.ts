import * as THREE from 'three'

let grad: THREE.DataTexture | null = null
function gradientMap() {
  if (grad) return grad
  const tones = new Uint8Array([70, 70, 70, 255, 150, 150, 150, 255, 225, 225, 225, 255, 255, 255, 255, 255])
  grad = new THREE.DataTexture(tones, 4, 1, THREE.RGBAFormat)
  grad.minFilter = grad.magFilter = THREE.NearestFilter
  grad.needsUpdate = true
  return grad
}

/** Anime/cel look: banded light instead of smooth shading. */
export function toonMat(color: THREE.ColorRepresentation, opts: Partial<THREE.MeshToonMaterialParameters> = {}) {
  return new THREE.MeshToonMaterial({ color, gradientMap: gradientMap(), ...opts })
}

export function toonify(root: THREE.Object3D) {
  root.traverse(o => {
    const m = o as THREE.Mesh
    if (!m.isMesh) return
    const conv = (src: THREE.Material) => {
      const s = src as THREE.MeshStandardMaterial
      if ((s as unknown as THREE.MeshToonMaterial).isMeshToonMaterial) return s
      const t = toonMat(s.color ?? 0xffffff, { map: s.map ?? null, transparent: s.transparent, opacity: s.opacity, side: s.side })
      if (s.emissive) { t.emissive.copy(s.emissive); t.emissiveIntensity = s.emissiveIntensity }
      t.name = s.name
      return t
    }
    m.material = Array.isArray(m.material) ? m.material.map(conv) : conv(m.material)
  })
}
