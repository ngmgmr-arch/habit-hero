import * as THREE from 'three'
import { toonify } from './toon'
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js'

const loader = new GLTFLoader()
const cache = new Map<string, Promise<GLTF>>()
const base = import.meta.env.BASE_URL

export function loadGltf(name: string): Promise<GLTF> {
  if (!cache.has(name)) cache.set(name, loader.loadAsync(`${base}models/${name}.glb`))
  return cache.get(name)!
}

/** A fresh copy of a static prop, scaled so its largest side (or height) equals `size`. */
export async function prop(name: string, size: number, by: 'height' | 'max' = 'max'): Promise<THREE.Object3D> {
  const g = await loadGltf(name)
  const obj = g.scene.clone(true)
  toonify(obj)
  const box = new THREE.Box3().setFromObject(obj)
  const dim = box.getSize(new THREE.Vector3())
  const k = size / (by === 'height' ? dim.y : Math.max(dim.x, dim.y, dim.z))
  obj.scale.setScalar(k)
  // rest on the floor, centered
  const b2 = new THREE.Box3().setFromObject(obj)
  const c = b2.getCenter(new THREE.Vector3())
  obj.position.set(-c.x, -b2.min.y, -c.z)
  const wrap = new THREE.Group(); wrap.add(obj)
  obj.traverse(o => { if ((o as THREE.Mesh).isMesh) { o.castShadow = true; o.receiveShadow = true } })
  return wrap
}
