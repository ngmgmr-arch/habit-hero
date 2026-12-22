import { describe, it, expect } from 'vitest'
import { defaultState } from '../../src/core/defaults'
import { deriveVisuals, tierOf } from '../../src/core/visuals'

const base = () => defaultState(new Date(2026, 11, 1, 9))

describe('visuals', () => {
  it('tiers follow 10/25/50/100 thresholds', () => {
    expect([0, 9, 10, 24, 25, 49, 50, 99, 100, 500].map(tierOf)).toEqual([0, 0, 1, 1, 2, 2, 3, 3, 4, 4])
  })
  it('new hero is a casual novice with no muscle boost', () => {
    const v = deriveVisuals(base())
    expect(v.outfit).toBe('hoodie'); expect(v.stage).toBe('novice'); expect(v.muscle).toBe(1)
  })
  it('stage picks the outfit; fitness scales muscle up to 1.35', () => {
    const s = base(); s.xp = 2250; s.stats.fitness = { value: 150, peak: 150 } // level 10
    const v = deriveVisuals(s)
    expect(v.outfit).toBe('shadow'); expect(v.stage).toBe('knight'); expect(v.muscle).toBeCloseTo(1.35)
    expect(v.tiers.fitness).toBe(4)
  })
  it('counts unhealed scars and badges, aura from faith', () => {
    const s = base(); s.stats.faith = { value: 50, peak: 50 }
    s.scars = [{ id: 'a', stat: 'focus', day: 'x', healed: false }, { id: 'b', stat: 'focus', day: 'x', healed: true }]
    s.badges = [{ id: 'c', stat: 'faith', title: 't', day: 'x' }]
    const v = deriveVisuals(s)
    expect(v.scars).toBe(1); expect(v.badges).toBe(1); expect(v.aura).toBeCloseTo(0.5)
  })
  it('the stock hero is untouched by thobe and glasses settings', () => {
    const s = base(); s.settings.appearance.attire = 'thobe'; s.settings.appearance.glasses = true
    expect(deriveVisuals(s)).toMatchObject({ painted: false, outfit: 'hoodie', shemagh: false, glasses: false })
  })
  it('the painted hero wears thobe and shemagh until gear replaces them', () => {
    const s = base(); s.settings.appearance.hero = 'painted'
    expect(deriveVisuals(s)).toMatchObject({ painted: true, outfit: 'thobe', shemagh: true })
    s.settings.appearance.attire = 'bare'; expect(deriveVisuals(s)).toMatchObject({ outfit: 'thobe', shemagh: false }); s.settings.appearance.attire = 'thobe'
    s.gear.equipped = { head: 'crown' }; expect(deriveVisuals(s)).toMatchObject({ outfit: 'thobe', shemagh: false, head: 'crown' })
    s.gear.equipped = { outfit: 'crimson' }; expect(deriveVisuals(s)).toMatchObject({ outfit: 'crimson', shemagh: false })
    s.gear.equipped = {}; s.settings.appearance.attire = 'game'; s.settings.appearance.glasses = true
    expect(deriveVisuals(s)).toMatchObject({ outfit: 'hoodie', shemagh: false, glasses: true })
  })
})
