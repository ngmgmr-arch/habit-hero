import { describe, it, expect } from 'vitest'
import { defaultState } from '../../src/core/defaults'
import { logHabit, levelOf, levelProgress, stageOf, streakOf, weekProgress, missState, archiveHabit, upsertHabit } from '../../src/core/engine'

const D = '2026-12-15' // Tuesday
const base = () => defaultState(new Date(2026, 11, 1, 9))

describe('logging', () => {
  it('full log gives 10 XP and +3 to the habit stat', () => {
    const s = logHabit(base(), 'quran', 'full', D)
    expect(s.xp).toBe(10)
    expect(s.stats.faith).toEqual({ value: 3, peak: 3 })
    expect(s.logs[D].quran).toBe('full')
  })
  it('minimum log gives 4 XP and +1', () => {
    const s = logHabit(base(), 'walk', 'min', D)
    expect(s.xp).toBe(4)
    expect(s.stats.fitness.value).toBe(1)
  })
  it('logging the same value twice is net zero (double tap safe)', () => {
    let s = logHabit(base(), 'quran', 'full', D)
    s = logHabit(s, 'quran', 'full', D)
    expect(s.xp).toBe(0)
    expect(s.stats.faith.value).toBe(0)
    expect(s.logs[D]?.quran).toBeUndefined()
  })
  it('switching min to full only applies the difference', () => {
    let s = logHabit(base(), 'quran', 'min', D)
    s = logHabit(s, 'quran', 'full', D)
    expect(s.xp).toBe(10)
    expect(s.stats.faith.value).toBe(3)
  })
  it('does not mutate the input state', () => {
    const b = base()
    logHabit(b, 'quran', 'full', D)
    expect(b.xp).toBe(0)
  })
  it('held on the fortress gives 12 XP and +3 focus', () => {
    const s = logHabit(base(), 'fortress', 'held', D)
    expect(s.xp).toBe(12)
    expect(s.stats.focus.value).toBe(3)
  })
})

describe('levels and stages', () => {
  it('level n to n+1 costs 50*n XP', () => {
    expect(levelOf(0)).toBe(1); expect(levelOf(49)).toBe(1); expect(levelOf(50)).toBe(2)
    expect(levelOf(150)).toBe(3); expect(levelOf(300)).toBe(4)
    expect(levelProgress(75)).toEqual({ level: 2, into: 25, need: 100 })
  })
  it('maps levels to stages', () => {
    expect(stageOf(1).id).toBe('novice'); expect(stageOf(5).id).toBe('warrior')
    expect(stageOf(10).id).toBe('knight'); expect(stageOf(17).id).toBe('leader'); expect(stageOf(25).id).toBe('legend')
  })
})

describe('streaks', () => {
  it('fortress streak counts consecutive held days, best survives a slip', () => {
    let s = base()
    for (const d of ['2026-12-10', '2026-12-11', '2026-12-12', '2026-12-13']) s = logHabit(s, 'fortress', 'held', d)
    s.logs['2026-12-14'] = { ...(s.logs['2026-12-14'] || {}), fortress: 'slip' }
    s = logHabit(s, 'fortress', 'held', D)
    expect(streakOf(s, 'fortress', D)).toEqual({ current: 1, best: 4 })
  })
  it('today not logged yet does not break the current streak', () => {
    let s = base()
    for (const d of ['2026-12-13', '2026-12-14']) s = logHabit(s, 'fortress', 'held', d)
    expect(streakOf(s, 'fortress', D).current).toBe(2)
  })
  it('build habit streak counts weeks meeting the weekly target', () => {
    let s = base() // walk target 5/week; weeks start Saturday
    for (const d of ['2026-11-28', '2026-11-29', '2026-11-30', '2026-12-01', '2026-12-02']) s = logHabit(s, 'walk', 'full', d)
    for (const d of ['2026-12-05', '2026-12-06', '2026-12-07', '2026-12-08', '2026-12-09']) s = logHabit(s, 'walk', 'min', d)
    expect(streakOf(s, 'walk', D)).toEqual({ current: 2, best: 2 })
  })
})

describe('week progress and missing', () => {
  it('counts done days this week', () => {
    let s = base()
    s = logHabit(s, 'book', 'full', '2026-12-13')
    s = logHabit(s, 'book', 'min', '2026-12-14')
    expect(weekProgress(s, 'book', D)).toEqual({ done: 2, target: 5 })
  })
  it('rest days inside the weekly target are ok', () => {
    // Tuesday: 4 days left (Tue..Fri), book needs 5 → slack -1? no logs → must do
    let s = base()
    s = logHabit(s, 'book', 'full', '2026-12-12')
    s = logHabit(s, 'book', 'full', '2026-12-13')
    expect(missState(s, 'book', D)).toBe('ok') // needs 3 in 4 days
  })
  it('second needed day in a row is missed-twice', () => {
    const s = base() // witr 7/7, nothing logged yesterday
    expect(missState(s, 'witr', D)).toBe('missed-twice')
    const s2 = logHabit(base(), 'witr', 'full', '2026-12-14')
    expect(missState(s2, 'witr', D)).toBe('missed-once')
    expect(missState(logHabit(s2, 'witr', 'full', D), 'witr', D)).toBe('ok')
  })
})

describe('first days of use', () => {
  it('no miss warnings for days before the app existed', () => {
    const s = defaultState(new Date(2026, 11, 17, 9)) // Thursday, started today
    expect(missState(s, 'witr', '2026-12-17')).toBe('missed-once')
    expect(missState(s, 'quran', '2026-12-17')).not.toBe('missed-twice')
  })
  it('first week target is prorated to the days available', () => {
    const s = defaultState(new Date(2026, 11, 17, 9)) // Thu: Thu+Fri left → quran 6/7 → needs ceil(6*2/7)=2
    expect(weekProgress(s, 'quran', '2026-12-17').target).toBe(2)
    expect(weekProgress(s, 'quran', '2026-12-20').target).toBe(6)
  })
})

describe('editing habits', () => {
  it('archiving keeps history and stats', () => {
    let s = logHabit(base(), 'walk', 'full', D)
    s = archiveHabit(s, 'walk')
    expect(s.habits.find(h => h.id === 'walk')!.archived).toBe(true)
    expect(s.logs[D].walk).toBe('full')
    expect(s.stats.fitness.value).toBe(3)
  })
  it('upsert adds a new habit and edits existing', () => {
    let s = upsertHabit(base(), { id: 'x', name: 'تمرين', icon: '🏋️', stat: 'fitness', kind: 'build', weeklyTarget: 3, minimumLabel: '' })
    expect(s.habits.length).toBe(7)
    s = upsertHabit(s, { ...s.habits[0], name: 'ورد' })
    expect(s.habits[0].name).toBe('ورد')
  })
})
