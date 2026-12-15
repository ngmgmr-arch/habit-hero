const pad = (n: number) => String(n).padStart(2, '0')
const fmt = (y: number, m: number, d: number) => `${y}-${pad(m)}-${pad(d)}`
const parse = (k: string) => { const [y, m, d] = k.split('-').map(Number); return { y, m, d } }
// Use UTC noon internally for pure calendar math (no DST effects)
const toUtc = (k: string) => { const { y, m, d } = parse(k); return Date.UTC(y, m - 1, d, 12) }
const fromUtc = (t: number) => { const x = new Date(t); return fmt(x.getUTCFullYear(), x.getUTCMonth() + 1, x.getUTCDate()) }

/** Local calendar day of `d`, where hours before dayStartHour belong to the previous day. */
export function dayKey(d: Date, dayStartHour: number): string {
  const local = fmt(d.getFullYear(), d.getMonth() + 1, d.getDate())
  return d.getHours() < dayStartHour ? addDays(local, -1) : local
}
export const addDays = (k: string, n: number) => fromUtc(toUtc(k) + n * 86400000)
export const diffDays = (a: string, b: string) => Math.round((toUtc(b) - toUtc(a)) / 86400000)
/** Saturday that starts the week containing k. */
export function weekKey(k: string): string {
  const dow = new Date(toUtc(k)).getUTCDay() // 0 Sun .. 6 Sat
  return addDays(k, -((dow + 1) % 7))
}
export const weekdayIndex = (k: string) => diffDays(weekKey(k), k) // 0 = Saturday
