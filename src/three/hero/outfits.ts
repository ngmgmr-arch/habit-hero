import * as THREE from 'three'

import type { OutfitId } from '../../core/visuals'
export type { OutfitId }
export interface Outfit {
  /** dark → mid → light cloth ramp */
  ramp: [string, string, string]
  trim: string
  glow?: string
  coat: boolean
  lining?: string
  pauldrons?: string
  pants?: string
}
export const OUTFITS: Record<OutfitId, Outfit> = {
  hoodie: { ramp: ['#4a4f5e', '#8d93a3', '#c9cdd6'], trim: '#5d6475', coat: false },
  hunter: { ramp: ['#0c0f17', '#232a3a', '#3f4a62'], trim: '#5f86c9', coat: false },
  shadow: { ramp: ['#07080d', '#161923', '#323848'], trim: '#6d7fae', coat: true, lining: '#2a3a78', pauldrons: '#8d97a8' },
  captain: { ramp: ['#06070b', '#14151d', '#30313d'], trim: '#d3a853', coat: true, lining: '#7a1f2b', pauldrons: '#c79a45' },
  monarch: { ramp: ['#050409', '#110f1d', '#2b2743'], trim: '#8c7bff', glow: '#6f8bff', coat: true, lining: '#4030a8', pauldrons: '#3b3a5c' },
  sand: { ramp: ['#4a3423', '#8f6d48', '#cdac7b'], trim: '#efdcae', coat: true, lining: '#5a2f1d', pants: '#b49a78' },
  crimson: { ramp: ['#23060a', '#6b1420', '#a93440'], trim: '#e3b866', coat: true, lining: '#170609', pauldrons: '#3a3a42' },
  royal: { ramp: ['#8f95a8', '#d9dde6', '#ffffff'], trim: '#d3a853', coat: true, lining: '#24408e', pauldrons: '#d3a853' },
  thobe: { ramp: ['#a9aebd', '#e6e5e6', '#f8f6f2'], trim: '#c9ccd6', coat: false }, // its cloth is modelled in persona.ts
}

/** Repaint the CC0 white hoodie texture: cloth ramp from its shading, then seams, zip and trims on top. */
export function paintTop(base: CanvasImageSource, o: Outfit): { map: THREE.CanvasTexture; glow?: THREE.CanvasTexture } {
  const S = 1024, k = S / 700
  const c = document.createElement('canvas'); c.width = c.height = S
  const g = c.getContext('2d', { willReadFrequently: true })!
  g.drawImage(base, 0, 0, S, S)
  const img = g.getImageData(0, 0, S, S), d = img.data
  const [a, b, e] = o.ramp.map(h => new THREE.Color(h).convertLinearToSRGB())
  const lut = new Uint8ClampedArray(256 * 3)
  for (let i = 0; i < 256; i++) {
    const t = Math.min(1, Math.max(0, (i - 105) / 140))
    const m = t < 0.6 ? a.clone().lerp(b, t / 0.6) : b.clone().lerp(e, (t - 0.6) / 0.4)
    lut.set([m.r * 255, m.g * 255, m.b * 255], i * 3)
  }
  for (let i = 0; i < d.length; i += 4) {
    const l = Math.round(d[i] * 0.4 + d[i + 1] * 0.45 + d[i + 2] * 0.15) * 3
    d[i] = lut[l]; d[i + 1] = lut[l + 1]; d[i + 2] = lut[l + 2]
  }
  g.putImageData(img, 0, 0)
  const layer = (ctx: CanvasRenderingContext2D, color: string, w: number, paths: number[][][]) => {
    ctx.strokeStyle = color; ctx.lineWidth = w * k; ctx.lineCap = 'round'; ctx.lineJoin = 'round'
    for (const p of paths) { ctx.beginPath(); p.forEach(([x, y], i) => (i ? ctx.lineTo(x * k, y * k) : ctx.moveTo(x * k, y * k))); ctx.stroke() }
  }
  // Front panel spans x 212..488 (centre 350), y 325..668. Sleeves: x 0..212 and 488..700, y 60..340.
  const zip = [[[350, 372], [350, 668]]]
  const lapel = [[[318, 368], [340, 470], [340, 668]], [[382, 368], [360, 470], [360, 668]]]
  const chest = [[[232, 440], [300, 462], [338, 520]], [[468, 440], [400, 462], [362, 520]]]
  const cuffs = [[[2, 276], [212, 276]], [[488, 276], [698, 276]], [[2, 296], [212, 296]], [[488, 296], [698, 296]]]
  const arms = [[[106, 120], [106, 270]], [[594, 120], [594, 270]]]
  if (o !== OUTFITS.hoodie) {
    layer(g, 'rgba(0,0,0,.55)', 7, zip)
    layer(g, o.trim, 2.2, o.coat ? lapel : zip)
    layer(g, o.trim, 2, [...chest, ...cuffs.slice(0, 2)])
    if (o.coat) layer(g, o.trim, 1.6, cuffs.slice(2))
  }
  const tex = (cv: HTMLCanvasElement) => { const t = new THREE.CanvasTexture(cv); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t }
  if (!o.glow) return { map: tex(c) }
  const gc = document.createElement('canvas'); gc.width = gc.height = S
  const gg = gc.getContext('2d')!; gg.fillStyle = '#000'; gg.fillRect(0, 0, S, S)
  gg.shadowColor = o.glow; gg.shadowBlur = 14
  layer(gg, o.glow, 2.4, [...lapel, ...chest, ...cuffs, ...arms])
  return { map: tex(c), glow: tex(gc) }
}
