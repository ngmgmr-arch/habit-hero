import type { GameState } from './types'
import { activeHabits } from './engine'

export interface Reminder { id: string; time: string; title: string }

/** Everything worth a phone alert. The fortress is only ever called "a moment of steadiness". */
export function calendarReminders(s: GameState): Reminder[] {
  const list = activeHabits(s).filter(h => /^\d\d:\d\d$/.test(h.reminderTime || '')).map(h => (
    { id: h.kind === 'quit' ? 'steady' : h.id, time: h.reminderTime!, title: h.kind === 'quit' ? 'لحظة ثبات' : h.name }))
  if (/^\d\d:\d\d$/.test(s.settings.lastChanceTime)) list.push({ id: 'review', time: s.settings.lastChanceTime, title: 'سجّل يومك في بطل العادات' })
  return list.sort((a, b) => a.time.localeCompare(b.time))
}

const esc = (t: string) => t.replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/([,;])/g, '\\$1')
/** RFC 5545: lines are at most 75 octets, continued with a leading space, never splitting a character. */
function fold(line: string): string {
  const enc = new TextEncoder(), out: string[] = []
  let cur = '', size = 0
  for (const ch of line) {
    const n = enc.encode(ch).length
    if (size + n > (out.length ? 74 : 75)) { out.push(cur); cur = ''; size = 0 }
    cur += ch; size += n
  }
  out.push(cur)
  return out.join('\r\n ')
}

/** Daily repeating events in the phone's own local time, each with an alert at its start. */
export function buildIcs(reminders: Reminder[], day: string, now: Date): string {
  const d = day.replace(/-/g, ''), stamp = now.toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '')
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//habit-hero//AR', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH']
  for (const r of reminders) lines.push(
    'BEGIN:VEVENT', `UID:${r.id}@habit-hero`, `DTSTAMP:${stamp}`, `DTSTART:${d}T${r.time.replace(':', '')}00`, 'DURATION:PT5M',
    'RRULE:FREQ=DAILY', `SUMMARY:${esc(r.title)}`, 'TRANSP:TRANSPARENT',
    'BEGIN:VALARM', 'ACTION:DISPLAY', 'TRIGGER:PT0S', `DESCRIPTION:${esc(r.title)}`, 'END:VALARM', 'END:VEVENT')
  lines.push('END:VCALENDAR')
  return lines.map(fold).join('\r\n') + '\r\n'
}
