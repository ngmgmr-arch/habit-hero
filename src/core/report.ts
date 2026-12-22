import type { GameState } from './types'
import { activeHabits, isDone, startDay } from './engine'
import { addDays, diffDays, weekKey, weekdayIndex } from './dates'

export const WEEKDAYS = ['السبت', 'الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة']

const firstDay = (s: GameState) => { const l = Object.keys(s.logs).sort()[0], d = startDay(s); return l && l < d ? l : d }
const ratio = (s: GameState, day: string) => {
  const hs = activeHabits(s), logs = s.logs[day] || {}
  return hs.length ? hs.filter(h => isDone(logs[h.id])).length / hs.length : 0
}

/** Calendar shade: 0 nothing, 1 under half, 2 half or more, 3 everything; null outside the user's history. */
export function dayLevel(s: GameState, day: string, today: string): 0 | 1 | 2 | 3 | null {
  if (day > today || day < firstDay(s)) return null
  const r = ratio(s, day)
  return r === 0 ? 0 : r < 0.5 ? 1 : r < 1 ? 2 : 3
}

/** Weeks (Saturday first) covering the month `offset` months from today's; days of other months are null. */
export function monthGrid(today: string, offset: number): { year: number; month: number; days: Array<string | null> } {
  const [y, m] = today.split('-').map(Number)
  const t = y * 12 + (m - 1) + offset, year = Math.floor(t / 12), month = t % 12 + 1
  const first = `${year}-${String(month).padStart(2, '0')}-01`
  const days: Array<string | null> = Array(weekdayIndex(first)).fill(null)
  for (let d = first; d.slice(0, 7) === first.slice(0, 7); d = addDays(d, 1)) days.push(d)
  while (days.length % 7) days.push(null)
  return { year, month, days }
}

export interface WeekReport {
  from: string; to: string; doneDays: number; percent: number; prevPercent: number | null
  improved?: { name: string; now: number; before: number }
  weakDay?: string
  tip: string
}

/** Report on the last finished week (Saturday to Friday). null until the user has one with 3+ days in it. */
export function weekReport(s: GameState, today: string): WeekReport | null {
  const from = addDays(weekKey(today), -7), to = addDays(from, 6), first = firstDay(s)
  const span = (a: string) => Array.from({ length: 7 }, (_, i) => addDays(a, i)).filter(d => d >= first)
  const days = span(from), before = span(addDays(from, -7))
  if (days.length < 3) return null
  const avg = (ds: string[]) => ds.reduce((n, d) => n + ratio(s, d), 0) / ds.length
  const count = (id: string, ds: string[]) => ds.filter(d => isDone(s.logs[d]?.[id])).length
  const habits = activeHabits(s)
  const report: WeekReport = {
    from, to, doneDays: days.filter(d => ratio(s, d) >= 0.5).length,
    percent: Math.round(avg(days) * 100), prevPercent: before.length === 7 ? Math.round(avg(before) * 100) : null, tip: '',
  }
  if (before.length === 7) {
    const best = habits.map(h => ({ name: h.name, now: count(h.id, days), before: count(h.id, before) })).sort((a, b) => (b.now - b.before) - (a.now - a.before))[0]
    if (best && best.now > best.before) report.improved = best
  }
  // Weakest weekday over the last four weeks, if it clearly trails the rest.
  const sums = WEEKDAYS.map(() => ({ n: 0, v: 0 }))
  for (let d = addDays(from, -21); diffDays(d, to) >= 0; d = addDays(d, 1)) if (d >= first) { const w = sums[weekdayIndex(d)]; w.n++; w.v += ratio(s, d) }
  if (sums.every(w => w.n >= 2)) {
    const means = sums.map(w => w.v / w.n), min = Math.min(...means), rest = (means.reduce((a, b) => a + b, 0) - min) / 6
    if (rest - min >= 0.15) report.weakDay = WEEKDAYS[means.indexOf(min)]
  }
  const low = habits.filter(h => h.kind === 'build').map(h => ({ h, r: count(h.id, days) / Math.min(h.weeklyTarget, days.length) })).sort((a, b) => a.r - b.r)[0]
  report.tip = report.weakDay ? `يوم ${report.weakDay}: خلّ هدفك الحد الأدنى فقط، ولا تتركه فاضي.`
    : low && low.r < 0.6 ? `ركّز على «${low.h.name}»: سوّها مباشرة بعد شي تسويه كل يوم، وابدأ بالحد الأدنى${low.h.minimumLabel ? ` (${low.h.minimumLabel})` : ''}.`
      : 'أسبوع ممتاز. كمّل بنفس الطريقة ولا تزيد أهداف جديدة الحين.'
  return report
}
