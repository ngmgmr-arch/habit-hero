import { describe, it, expect } from 'vitest'
import { defaultState, STAT_IDS } from '../../src/core/defaults'

describe('defaultState', () => {
  const s = defaultState(new Date(2026, 11, 15, 10))
  it('has the six habits from the spec, fortress as quit habit', () => {
    expect(s.habits.map(h => h.name)).toEqual([
      'قراءة جزء من القرآن', 'صلاة الوتر', 'قراءة كتاب ١٥ دقيقة', 'المشي', 'سماع مقطع بالإنجليزي', 'الحصن',
    ])
    const f = s.habits.find(h => h.kind === 'quit')!
    expect(f.name).toBe('الحصن')
    expect(f.stat).toBe('focus')
  })
  it('starts at zero with version 1', () => {
    expect(s.version).toBe(1)
    expect(s.xp).toBe(0)
    for (const id of STAT_IDS) expect(s.stats[id].value).toBe(0)
  })
  it('opens one challenge per stat', () => {
    for (const id of STAT_IDS) expect(s.challenges.filter(c => c.stat === id && c.status === 'open').length).toBe(1)
  })
  it('never mentions the hidden habit name', () => {
    expect(JSON.stringify(s)).not.toContain('السرية')
  })
})
