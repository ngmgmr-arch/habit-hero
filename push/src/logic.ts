// Pure scheduling logic for the reminder worker. Knows only reminder ids, times, neutral texts and done flags.
export interface Reminder { id: string; time: string; text: string }
export interface SubRecord {
  subscription: { endpoint: string; keys: { p256dh: string; auth: string } }
  tz: string
  reminders: Reminder[]
  lastChance?: { time: string; text: string }
  done: Record<string, string[]>   // day -> reminder ids done
  sent: Record<string, string[]>   // day -> tags sent
}
export interface Note { tag: string; title: string; body: string }

const MAX_LATE = 60
export const FORTRESS_TEXT = 'لحظة ثبات 🛡️'

export function localParts(now: Date, tz: string) {
  const f = new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
  const p = Object.fromEntries(f.formatToParts(now).map(x => [x.type, x.value]))
  return { day: `${p.year}-${p.month}-${p.day}`, minutes: Number(p.hour) * 60 + Number(p.minute) }
}
const mins = (t: string) => { const [h, m] = t.split(':').map(Number); return h * 60 + m }
const prevDay = (day: string) => { const d = new Date(day + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() - 1); return d.toISOString().slice(0, 10) }

/** Notifications due now. Mutates rec.sent so each fires once per day. */
export function dueNotifications(rec: SubRecord, now: Date): Note[] {
  const { day, minutes } = localParts(now, rec.tz)
  const done = new Set(rec.done[day] || [])
  const yDone = rec.done[prevDay(day)]
  const sent = new Set(rec.sent[day] || [])
  const out: Note[] = []
  const due = (t: string) => { const d = minutes - mins(t); return d >= 0 && d <= MAX_LATE }
  for (const r of rec.reminders) {
    if (done.has(r.id) || sent.has(r.id) || !due(r.time)) continue
    const isFortress = r.id === 'fortress'
    const twice = !isFortress && yDone !== undefined && !yDone.includes(r.id)
    out.push({ tag: r.id, title: 'بطل العادات', body: isFortress ? FORTRESS_TEXT : twice ? `⚡ لا تفوّتها مرتين: ${r.text}` : r.text })
    sent.add(r.id)
  }
  if (rec.lastChance && !sent.has('last-chance') && due(rec.lastChance.time)) {
    const left = rec.reminders.filter(r => r.id !== 'fortress' && !done.has(r.id)).length
    if (left > 0) { out.push({ tag: 'last-chance', title: 'بطل العادات', body: `${rec.lastChance.text} (${left} باقية) — ولو بالحد الأدنى` }) }
    sent.add('last-chance')
  }
  rec.sent = { [day]: [...sent] }
  // keep only today and yesterday of done flags
  rec.done = Object.fromEntries(Object.entries(rec.done).filter(([d]) => d === day || d === prevDay(day)))
  return out
}
