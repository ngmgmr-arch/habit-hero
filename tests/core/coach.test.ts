import { describe, it, expect } from 'vitest'
import { defaultState } from '../../src/core/defaults'
import { logHabit } from '../../src/core/engine'
import { coachMessage } from '../../src/core/coach'

const base = () => defaultState(new Date(2026, 11, 1, 9))

describe('coach', () => {
  it('welcomes a returning user first', () => {
    const s = base(); s.welcomePending = true
    expect(coachMessage(s, '2026-12-15').kind).toBe('welcome')
  })
  it('after a slip yesterday or today: encouragement, never blame', () => {
    const s = base(); s.slips = [{ day: '2026-12-14' }]
    const m = coachMessage(s, '2026-12-15')
    expect(m.kind).toBe('after-slip')
    expect(m.text).not.toMatch(/فشل|خربت/)
  })
  it('warns gently when a habit is about to be missed twice', () => {
    const m = coachMessage(base(), '2026-12-03') // witr 7/7 nothing yesterday
    expect(m.kind).toBe('miss-twice')
    expect(m.text).toContain('صلاة الوتر')
  })
  it('celebrates when everything for today is done', () => {
    let s = base()
    for (const h of s.habits) s = logHabit(s, h.id, h.kind === 'quit' ? 'held' : 'full', '2026-12-03')
    expect(coachMessage(s, '2026-12-03').kind).toBe('all-done')
  })
})
