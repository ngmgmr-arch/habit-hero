import { describe, expect, it } from 'vitest'
import { drawLayer, type Look } from '../../src/three/hero/drawing'
import { GEAR } from '../../src/core/gear'
import { STAGE_OUTFIT, type OutfitId } from '../../src/core/visuals'

const look = (p: Partial<Look> = {}): Look => ({ outfit: 'thobe', skin: '#d9a77c', shemagh: false, glasses: false, scars: 0, ...p })

const art = (k: Parameters<typeof drawLayer>[0], p?: Partial<Look>) => drawLayer(k, look(p))

describe('drawn hero', () => {
  it('has clothes for every stage and wardrobe outfit', () => {
    const all = [...Object.values(STAGE_OUTFIT), ...GEAR.filter(g => g.slot === 'outfit').map(g => g.id as OutfitId), 'thobe' as const]
    expect(new Set(all.map(outfit => art('body', { outfit }))).size).toBe(all.length)
  })
  it('shows every weapon, headpiece and cape that can be owned', () => {
    for (const [slot, layer] of [['weapon', 'near'], ['head', 'head'], ['cape', 'back']] as const) for (const g of GEAR.filter(x => x.slot === slot)) expect(art(layer, { [slot]: g.id }), g.id).not.toBe(art(layer))
  })
  it('the same look always gives the same drawing, so nothing is repainted for no reason', () => { expect(drawLayer('head', look({ shemagh: true }))).toBe(drawLayer('head', look({ shemagh: true }))) })
})
