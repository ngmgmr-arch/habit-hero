import { describe, it, expect } from 'vitest'
import { dayKey, addDays, diffDays, weekKey } from '../../src/core/dates'

describe('dates', () => {
  it('counts early hours before dayStartHour as the previous day', () => {
    expect(dayKey(new Date(2026, 11, 16, 1, 30), 4)).toBe('2026-12-15')
    expect(dayKey(new Date(2026, 11, 16, 4, 0), 4)).toBe('2026-12-16')
    expect(dayKey(new Date(2026, 11, 16, 0, 5), 0)).toBe('2026-12-16')
  })
  it('adds and diffs days across months', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28')
    expect(diffDays('2026-12-01', '2026-12-11')).toBe(10)
  })
  it('weeks start on Saturday', () => {
    // 2026-12-19 is Saturday, 2026-12-25 is Friday
    expect(weekKey('2026-12-25')).toBe('2026-12-19')
    expect(weekKey('2026-12-19')).toBe('2026-12-19')
    expect(weekKey('2026-12-18')).toBe('2026-12-12')
  })
})
