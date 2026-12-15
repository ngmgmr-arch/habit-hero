import { describe, it, expect } from 'vitest'
import { defaultState } from '../../src/core/defaults'
import { logHabit, streakOf, upsertHabit, levelOf } from '../../src/core/engine'
import { logSlip, yesterdayQuestions } from '../../src/core/rollover'
import { load, loadAndRoll, importJson, KEY } from '../../src/core/storage'
import { doneFlags } from '../../src/push/client'

const base = () => defaultState(new Date(2026, 11, 1, 9))
class Mem { m = new Map<string, string>(); getItem(k: string) { return this.m.get(k) ?? null } setItem(k: string, v: string) { this.m.set(k, v) } }

describe('I1: slip on a held day keeps XP, level and best streak', () => {
  it('held in the evening then slip at night', () => {
    let s = base()
    for (const d of ['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04']) s = logHabit(s, 'fortress', 'held', d)
    s.xp = 50; s.stats.focus = { value: 20, peak: 20 }
    s = logSlip(s, '2026-12-04', {})
    expect(s.xp).toBe(50); expect(levelOf(s.xp)).toBe(2)
    expect(s.stats.focus.value).toBe(15)
    expect(streakOf(s, 'fortress', '2026-12-04')).toEqual({ current: 0, best: 4 })
  })
  it('held cannot overwrite a slip on the same day', () => {
    let s = logSlip(base(), '2026-12-04', {})
    s = logHabit(s, 'fortress', 'held', '2026-12-04')
    expect(s.logs['2026-12-04'].fortress).toBe('slip')
  })
})

describe('I2: editing a habit does not rewrite history', () => {
  const twoWeeks = () => {
    let s = base()
    for (const d of ['2026-12-05', '2026-12-06', '2026-12-07', '2026-12-08', '2026-12-09', '2026-12-12', '2026-12-13', '2026-12-14', '2026-12-15', '2026-12-16'])
      s = logHabit(s, 'walk', 'full', d)
    return s
  }
  it('raising the weekly target keeps the best streak', () => {
    let s = twoWeeks()
    expect(streakOf(s, 'walk', '2026-12-17').best).toBe(2)
    s = upsertHabit(s, { ...s.habits.find(h => h.id === 'walk')!, weeklyTarget: 7 }, '2026-12-17')
    expect(streakOf(s, 'walk', '2026-12-17').best).toBe(2)
  })
  it('the stat of a habit with history cannot change', () => {
    let s = twoWeeks()
    s = upsertHabit(s, { ...s.habits.find(h => h.id === 'walk')!, stat: 'knowledge' }, '2026-12-17')
    expect(s.habits.find(h => h.id === 'walk')!.stat).toBe('fitness')
  })
})

describe('M5: first (prorated) week counts toward the streak', () => {
  it('meeting the prorated target counts', () => {
    let s = defaultState(new Date(2026, 11, 17, 9)) // Thu; walk 5 → ceil(10/7)=2
    s = logHabit(s, 'walk', 'full', '2026-12-17'); s = logHabit(s, 'walk', 'full', '2026-12-18')
    expect(streakOf(s, 'walk', '2026-12-18').current).toBe(1)
  })
})

describe('I4: bad data never bricks the app', () => {
  it('import rejects habits with missing fields', () => {
    expect(() => importJson('{"version":1,"habits":[{"id":"x","kind":"build"}]}')).toThrow()
  })
  it('a parseable but broken save falls back to defaults and keeps a raw copy', () => {
    const ls = new Mem(); const bad = JSON.stringify({ ...base(), challenges: {} })
    ls.setItem(KEY, bad)
    const s = loadAndRoll(ls, new Date(2026, 11, 2, 9))
    expect(Array.isArray(s.challenges)).toBe(true)
    expect([...ls.m.entries()].some(([k, v]) => k.startsWith('habit-hero:corrupt:') && v === bad)).toBe(true)
  })
  it('valid saves still load', () => {
    const ls = new Mem(); const s0 = base(); s0.xp = 7; ls.setItem(KEY, JSON.stringify(s0))
    expect(load(ls, new Date()).xp).toBe(7)
  })
})

describe('I5: install after midnight does not ask about the day before install', () => {
  it('uses the local start day', () => {
    const s = defaultState(new Date(2026, 11, 15, 1, 0)) // 01:00 local (22:00Z previous day in Riyadh)
    expect(yesterdayQuestions(s, '2026-12-15')).toEqual([])
  })
})

describe('I6: done flags for any day', () => {
  it('lists done reminder ids for the given day, fortress as "fortress"', () => {
    let s = logHabit(base(), 'quran', 'full', '2026-12-03')
    s = logHabit(s, 'fortress', 'held', '2026-12-03')
    expect(doneFlags(s, '2026-12-03').sort()).toEqual(['fortress', 'quran'])
  })
})
