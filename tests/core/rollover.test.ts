import { describe, it, expect } from 'vitest'
import { defaultState } from '../../src/core/defaults'
import { logHabit, setLog, streakOf } from '../../src/core/engine'
import { rollover, yesterdayQuestions, answerYesterday, logSlip, logEmergencyWin } from '../../src/core/rollover'

const base = () => defaultState(new Date(2026, 11, 1, 9))

describe('rollover after absence', () => {
  const setup = () => {
    let s = logHabit(base(), 'quran', 'full', '2026-12-05')
    s.stats.faith = { value: 40, peak: 40 }
    s.lastSeenDay = '2026-12-05'; s.lastDecayDay = '2026-12-04'
    return s
  }
  it('decays 1/day after 2 grace days, applied once however often it runs', () => {
    let s = rollover(setup(), '2026-12-15')
    // empty days 06..14; grace 06,07; decay 08..14 = 7
    expect(s.stats.faith.value).toBe(33)
    s = rollover(s, '2026-12-15'); s = rollover(s, '2026-12-15')
    expect(s.stats.faith.value).toBe(33)
  })
  it('never decays below 60% of peak', () => {
    const s0 = setup(); s0.lastSeenDay = '2026-11-01'; s0.lastDecayDay = '2026-10-31'; s0.logs = {}
    expect(rollover(s0, '2026-12-15').stats.faith.value).toBe(24)
  })
  it('freezes open challenges and flags welcome back', () => {
    const s = rollover(setup(), '2026-12-15')
    expect(s.challenges.every(c => c.status === 'frozen')).toBe(true)
    expect(s.welcomePending).toBe(true)
    expect(s.scars.length).toBe(0)
  })
  it('short gaps do not freeze or welcome', () => {
    const s0 = setup(); s0.lastSeenDay = '2026-12-13'; s0.lastDecayDay = '2026-12-12'
    const s = rollover(s0, '2026-12-15')
    expect(s.welcomePending).toBeFalsy()
    expect(s.challenges.some(c => c.status === 'frozen')).toBe(false)
  })
})

describe('yesterday prompt', () => {
  it('asks about habits not logged yesterday', () => {
    let s = base()
    s = logHabit(s, 'quran', 'full', '2026-12-14')
    const q = yesterdayQuestions(s, '2026-12-15')
    expect(q).not.toContain('quran')
    expect(q).toContain('fortress')
  })
  it('unknown gives nothing and does not break the fortress streak', () => {
    let s = base()
    s = logHabit(s, 'fortress', 'held', '2026-12-13')
    s = answerYesterday(s, 'fortress', 'unknown', '2026-12-15')
    s = logHabit(s, 'fortress', 'held', '2026-12-15')
    expect(s.xp).toBe(24)
    expect(streakOf(s, 'fortress', '2026-12-15').current).toBe(2)
    expect(yesterdayQuestions(s, '2026-12-15')).not.toContain('fortress')
  })
})

describe('slip', () => {
  it('resets current streak only, keeps XP/best, costs 5 focus, opens a return challenge, fails fortress challenge with a scar', () => {
    let s = base()
    for (const d of ['2026-12-01', '2026-12-02', '2026-12-03']) s = logHabit(s, 'fortress', 'held', d)
    s.stats.focus = { value: 20, peak: 20 }
    const xp = s.xp
    s = logSlip(s, '2026-12-04', { trigger: 'السهر', nextStep: 'الجوال خارج الغرفة' })
    expect(s.xp).toBe(xp)
    expect(s.stats.focus.value).toBe(15)
    expect(streakOf(s, 'fortress', '2026-12-04')).toEqual({ current: 0, best: 3 })
    const focus = s.challenges.filter(c => c.stat === 'focus')
    expect(focus.some(c => c.status === 'failed')).toBe(true)
    const ret = focus.find(c => c.status === 'open')!
    expect(ret.kind).toBe('return'); expect(ret.target).toBe(3); expect(ret.openedDay).toBe('2026-12-05')
    expect(s.scars).toHaveLength(1); expect(s.scars[0].healed).toBe(false)
    expect(s.slips[0]).toEqual({ day: '2026-12-04', trigger: 'السهر', nextStep: 'الجوال خارج الغرفة' })
  })
  it('focus loss respects the floor', () => {
    let s = base(); s.stats.focus = { value: 13, peak: 20 }
    s = logSlip(s, '2026-12-04', {})
    expect(s.stats.focus.value).toBe(12)
  })
  it('a slip replaces a held log of the same day but keeps what was earned', () => {
    let s = logHabit(base(), 'fortress', 'held', '2026-12-04')
    s = logSlip(s, '2026-12-04', {})
    expect(s.logs['2026-12-04'].fortress).toBe('slip')
    expect(s.xp).toBe(12)
  })
})

describe('emergency win', () => {
  it('adds a win, 5 XP, 2 focus', () => {
    const s = logEmergencyWin(base(), '2026-12-04')
    expect(s.wins).toEqual([{ day: '2026-12-04' }])
    expect(s.xp).toBe(5); expect(s.stats.focus.value).toBe(2)
  })
})

void setLog
