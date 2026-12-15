import { describe, it, expect } from 'vitest'
import { defaultState } from '../../src/core/defaults'
import { logHabit } from '../../src/core/engine'
import { refreshChallenges, resumeFrozen } from '../../src/core/challenges'
import { rollover, logSlip } from '../../src/core/rollover'

const base = () => defaultState(new Date(2026, 11, 1, 9))
const open = (s: ReturnType<typeof base>, stat: string) => s.challenges.find(c => c.stat === stat && (c.status === 'open' || c.status === 'frozen'))!

describe('challenges', () => {
  it('first fitness challenge (4 walk days in 7) passes → badge, +40 XP, next tier opens', () => {
    let s = base()
    for (const d of ['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04']) s = logHabit(s, 'walk', 'min', d)
    s = refreshChallenges(s, '2026-12-04')
    expect(s.badges.map(b => b.title)).toContain('٤ مشيات في أسبوع')
    expect(s.xp).toBe(16 + 40)
    expect(open(s, 'fitness').tier).toBe(1)
    expect(s.challenges.filter(c => c.stat === 'fitness' && c.status === 'open')).toHaveLength(1)
  })
  it('deadline passed while present → failed, scar, same tier reopens', () => {
    let s = base()
    s = refreshChallenges(s, '2026-12-08') // fitness deadline 12-07
    expect(s.challenges.find(c => c.stat === 'fitness')!.status).toBe('failed')
    expect(s.scars.filter(x => x.stat === 'fitness')).toHaveLength(1)
    expect(open(s, 'fitness').tier).toBe(0)
    expect(open(s, 'fitness').openedDay).toBe('2026-12-08')
  })
  it('passing heals the oldest scar of that stat', () => {
    let s = refreshChallenges(base(), '2026-12-08')
    for (const d of ['2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11']) s = logHabit(s, 'walk', 'full', d)
    s = refreshChallenges(s, '2026-12-11')
    expect(s.scars.find(x => x.stat === 'fitness')!.healed).toBe(true)
  })
  it('return challenge passes after 3 held days, heals the scar and reopens the fortress chain at the failed tier', () => {
    let s = logSlip(base(), '2026-12-01', {})
    for (const d of ['2026-12-02', '2026-12-03', '2026-12-04']) s = logHabit(s, 'fortress', 'held', d)
    s = refreshChallenges(s, '2026-12-04')
    expect(s.scars.every(x => x.healed)).toBe(true)
    const c = open(s, 'focus')
    expect(c.kind).toBe('days'); expect(c.tier).toBe(0)
  })
  it('return challenge never fails', () => {
    let s = logSlip(base(), '2026-12-01', {})
    s = refreshChallenges(s, '2027-03-01')
    expect(open(s, 'focus').kind).toBe('return')
  })
  it('frozen challenges keep their progress window: resume extends deadlines by the gap', () => {
    let s = base(); s.lastSeenDay = '2026-12-01'; s.lastDecayDay = '2026-11-30'
    s = rollover(s, '2026-12-11') // gap 10
    s = resumeFrozen(s, 'resume', '2026-12-11')
    const c = open(s, 'fitness')
    expect(c.status).toBe('open'); expect(c.deadlineDay).toBe('2026-12-17')
  })
  it('choosing the easy return restarts frozen challenges one tier lower from today', () => {
    let s = base(); s.lastSeenDay = '2026-12-01'; s.lastDecayDay = '2026-11-30'
    s = rollover(s, '2026-12-11')
    s = resumeFrozen(s, 'return', '2026-12-11')
    const c = open(s, 'fitness')
    expect(c.status).toBe('open'); expect(c.openedDay).toBe('2026-12-11'); expect(c.tier).toBe(0)
    expect(s.welcomePending).toBe(false)
  })
})
