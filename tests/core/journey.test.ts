import { describe, it, expect } from 'vitest'
import { defaultState } from '../../src/core/defaults'
import { addDays } from '../../src/core/dates'
import { logHabit } from '../../src/core/engine'
import { logSlip, answerYesterday } from '../../src/core/rollover'
import { dayCounts, nextStop, openChest, readyChests, regionOf, settleDay, stepsOf } from '../../src/core/journey'
import { buy, equip, GEAR, goldOf } from '../../src/core/gear'
import { importJson, exportJson, load, KEY } from '../../src/core/storage'
import { deriveVisuals } from '../../src/core/visuals'
import type { GameState } from '../../src/core/types'

const D = '2026-12-15'
const base = () => defaultState(new Date(2026, 11, 1, 9))
const withDays = (n: number): GameState => ({ ...base(), journey: { days: Array.from({ length: n }, (_, i) => addDays('2026-01-01', i)), opened: [] } })
const three = () => ['quran', 'walk', 'book'].reduce((s, id) => logHabit(s, id, 'min', D), base())

describe('journey steps', () => {
  it('half of the active habits makes a step, minimum versions included', () => {
    const two = ['quran', 'walk'].reduce((s, id) => logHabit(s, id, 'full', D), base())
    expect(dayCounts(two, D)).toBe(false)
    expect(stepsOf(settleDay(three(), D))).toBe(1)
  })
  it('counts a day once', () => { const s = settleDay(three(), D); expect(settleDay(s, D)).toBe(s) })
  it('a slip never takes a step back', () => {
    let s = ['quran', 'walk'].reduce((x, id) => logHabit(x, id, 'full', D), base())
    s = settleDay(logHabit(s, 'fortress', 'held', D), D, true)
    expect(stepsOf(s)).toBe(1)
    expect(stepsOf(settleDay(logSlip(s, D, {}), D))).toBe(1)
  })
  it('un-logging the same day does take it back', () => {
    const s = settleDay(three(), D, true)
    expect(stepsOf(settleDay(logHabit(s, 'walk', 'min', D), D, true))).toBe(0)
  })
  it('answering for yesterday can complete yesterday', () => {
    const y = '2026-12-14', s = ['quran', 'walk'].reduce((x, id) => logHabit(x, id, 'full', y), base())
    expect(stepsOf(settleDay(answerYesterday(s, 'book', 'min', D), y))).toBe(1)
  })
  it('regions and next stop', () => {
    expect([0, 6, 7, 14, 21, 45, 60, 75, 90, 200].map(n => regionOf(n).id)).toEqual(['buraydah', 'buraydah', 'riyadh', 'khobar', 'abha', 'jeddah', 'makkah', 'madinah', 'alula', 'alula'])
    expect(nextStop(15)).toMatchObject({ name: 'أبها', left: 6 })
    expect(nextStop(90)).toMatchObject({ at: 120, left: 30 })
    expect(nextStop(120)).toMatchObject({ at: 150 })
  })
})

describe('chests and gear', () => {
  it('a chest opens once, when reached', () => {
    expect(openChest(withDays(6), 'village').gear.owned).toEqual([])
    const s = openChest(withDays(7), 'village')
    expect(s.gear.owned).toEqual(['wolf'])
    expect(goldOf(s)).toBe(50)
    expect(openChest(s, 'village')).toBe(s)
    expect(readyChests(s)).toEqual([])
  })
  it('supply chests keep coming after the last city', () => {
    expect(readyChests(withDays(150)).map(c => c.id)).toEqual(['village', 'khobar', 'forest', 'mountain', 'makkah', 'madinah', 'castle', 'supply_120', 'supply_150'])
  })
  it('every chest item exists and is not for sale', () => {
    for (const c of readyChests(withDays(90))) for (const id of c.items) { const g = GEAR.find(x => x.id === id); expect(g?.from).toBeTruthy(); expect(g?.price).toBeUndefined() }
  })
  it('buying needs the gold, spends it, and equips', () => {
    expect(buy({ ...base(), xp: 79 }, 'dagger').gear.owned).toEqual([])
    const s = buy({ ...base(), xp: 100 }, 'dagger')
    expect(goldOf(s)).toBe(20); expect(s.xp).toBe(100); expect(s.gear.equipped.weapon).toBe('dagger')
    expect(buy(s, 'dagger')).toBe(s)
  })
  it('chest-only items cannot be bought and unowned ones cannot be worn', () => {
    const rich = { ...base(), xp: 9999 }
    expect(buy(rich, 'wolf')).toBe(rich)
    expect(equip(rich, 'weapon', 'sword')).toBe(rich)
  })
  it('un-logging after spending never shows negative gold', () => {
    const s = buy({ ...base(), xp: 80 }, 'dagger'); expect(goldOf({ ...s, xp: 60 })).toBe(0)
  })
  it('gear and region drive the visuals', () => {
    const s = buy({ ...withDays(21), xp: 400 }, 'sand')
    expect(deriveVisuals(s)).toMatchObject({ outfit: 'sand', region: 'abha' })
    expect(deriveVisuals(equip(s, 'outfit', undefined)).outfit).toBe('hoodie')
  })
  it('chests opened before the cities existed stay opened', () => {
    const s = withDays(50); s.journey.opened = ['village', 'forest', 'mountain']
    expect(readyChests(s).map(c => c.id)).toEqual(['khobar'])
  })
  it('weapon and companion wait outside the two holy cities', () => {
    const at = (n: number) => { const s = withDays(n); s.gear.equipped = { weapon: 'sword', companion: 'fox', cape: 'cape_black' }; return deriveVisuals(s) }
    for (const n of [60, 75]) { expect(at(n).weapon).toBeUndefined(); expect(at(n).companion).toBeUndefined(); expect(at(n).cape).toBe('cape_black') }
    expect(at(90)).toMatchObject({ weapon: 'sword', companion: 'fox' })
  })
})

describe('saves', () => {
  it('an old save keeps its history as steps', () => {
    const old = JSON.parse(exportJson(three())); delete old.journey; delete old.gear
    const s = load({ getItem: k => (k === KEY ? JSON.stringify(old) : null), setItem() {} }, new Date(2026, 11, 16, 9))
    expect(s.journey.days).toEqual([D]); expect(s.gear.owned).toEqual([]); expect(s.xp).toBe(12)
  })
  it('round-trips and rejects broken gear', () => {
    const s = buy({ ...base(), xp: 100 }, 'dagger')
    expect(importJson(exportJson(s)).gear).toEqual(s.gear)
    expect(() => importJson(JSON.stringify({ ...s, gear: { owned: 'x' } }))).toThrow()
    expect(importJson(JSON.stringify({ ...s, gear: { ...s.gear, equipped: { weapon: 'nope', cape: 'dagger' } } })).gear.equipped).toEqual({})
  })
})
