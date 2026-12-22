import { describe, it, expect } from 'vitest'
import { defaultState } from '../../src/core/defaults'
import { addDays, weekdayIndex } from '../../src/core/dates'
import { dayLevel, monthGrid, weekReport } from '../../src/core/report'
import { buildIcs, calendarReminders } from '../../src/core/calendar'
import type { GameState, LogValue } from '../../src/core/types'

const base = () => defaultState(new Date(2026, 10, 14, 9)) // Saturday 14 Nov 2026
const ALL = ['quran', 'witr', 'book', 'walk', 'english', 'fortress']
const fill = (s: GameState, from: string, n: number, pick: (d: string) => string[]) => {
  for (let i = 0; i < n; i++) { const d = addDays(from, i); s.logs[d] = Object.fromEntries(pick(d).map(id => [id, (id === 'fortress' ? 'held' : 'full') as LogValue])) }
  return s
}

describe('calendar', () => {
  it('shades days and hides those outside the history', () => {
    const s = fill(base(), '2026-11-14', 3, d => (d.endsWith('14') ? ALL : d.endsWith('15') ? ALL.slice(0, 3) : ['walk']))
    expect(['2026-11-13', '2026-11-14', '2026-11-15', '2026-11-16', '2026-11-17', '2026-11-18'].map(d => dayLevel(s, d, '2026-11-17'))).toEqual([null, 3, 2, 1, 0, null])
  })
  it('lays months out from Saturday, across years', () => {
    const g = monthGrid('2026-12-22', 0)
    expect(g.days.length % 7).toBe(0); expect(g.days.indexOf('2026-12-01')).toBe(3); expect(g.days.filter(Boolean)).toHaveLength(31)
    expect(monthGrid('2026-12-22', 1)).toMatchObject({ year: 2027, month: 1 })
    expect(monthGrid('2026-01-05', -1)).toMatchObject({ year: 2025, month: 12 })
  })
})

describe('weekly report', () => {
  it('waits for a finished week', () => expect(weekReport(base(), '2026-11-18')).toBeNull())
  it('compares with the week before and names the improved habit', () => {
    const s = fill(fill(base(), '2026-11-14', 7, d => (weekdayIndex(d) < 2 ? ['walk', 'quran'] : ['quran'])), '2026-11-21', 7, d => (weekdayIndex(d) < 5 ? ['walk', 'quran'] : ['quran']))
    const r = weekReport(s, '2026-11-28')!
    expect(r).toMatchObject({ from: '2026-11-21', to: '2026-11-27', improved: { name: 'المشي', now: 5, before: 2 } })
    expect(r.percent).toBeGreaterThan(r.prevPercent!)
  })
  it('finds a clearly weak weekday and builds the tip on it', () => {
    const s = fill(base(), '2026-11-14', 21, d => (weekdayIndex(d) === 6 ? [] : ALL))
    const r = weekReport(s, '2026-12-05')!
    expect(r.weakDay).toBe('الجمعة'); expect(r.tip).toContain('الجمعة')
  })
  it('names no weak day when all days are alike', () => expect(weekReport(fill(base(), '2026-11-14', 21, () => ALL), '2026-12-05')!.weakDay).toBeUndefined())
})

describe('phone calendar file', () => {
  const s = base(), ics = buildIcs(calendarReminders(s), '2026-12-22', new Date(Date.UTC(2026, 11, 22, 10)))
  it('has one daily alert per reminder, in local time', () => {
    expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(7)
    expect(ics.match(/RRULE:FREQ=DAILY/g)).toHaveLength(7)
    expect(ics).toContain('DTSTART:20261222T053000\r\n'); expect(ics).toContain('DTSTAMP:20261222T100000Z')
  })
  it('never names the fortress, even if renamed', () => {
    const r = { ...s, habits: s.habits.map(h => (h.kind === 'quit' ? { ...h, name: 'سر', id: 'سر' } : h)) }
    const out = buildIcs(calendarReminders(r), '2026-12-22', new Date())
    expect(out).toContain('لحظة ثبات'); expect(out).not.toMatch(/سر|الحصن|fortress/)
  })
  it('escapes and folds long Arabic names to 75 octets', () => {
    const out = buildIcs([{ id: 'x', time: '10:00', title: 'اقرأ، ثم; اكتب, ' + 'كلمة '.repeat(30) }], '2026-12-22', new Date())
    for (const l of out.split('\r\n')) expect(new TextEncoder().encode(l).length).toBeLessThanOrEqual(75)
    expect(out.replace(/\r\n /g, '')).toContain('ثم\\; اكتب\\, كلمة')
  })
})
