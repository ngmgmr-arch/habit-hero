import type { GameState } from './types'
import { defaultState } from './defaults'
import { rollover } from './rollover'
import { dayKey } from './dates'
import { daysFromLogs } from './journey'
import { GEAR } from './gear'

export const KEY = 'habit-hero:state'
type Store = Pick<Storage, 'getItem' | 'setItem'>

const isObj = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x)
const STATS = ['faith', 'fitness', 'knowledge', 'language', 'focus']
const bad = (): never => { throw new Error('ليس ملف نسخة احتياطية صالحاً') }

function validate(r: Record<string, unknown>) {
  if (r.version !== 1 || !Array.isArray(r.habits) || !r.habits.length) bad()
  for (const h of r.habits as unknown[]) {
    if (!isObj(h) || typeof h.id !== 'string' || typeof h.name !== 'string' || typeof h.icon !== 'string'
      || !STATS.includes(h.stat as string) || (h.kind !== 'build' && h.kind !== 'quit')
      || typeof h.weeklyTarget !== 'number' || h.weeklyTarget < 1 || h.weeklyTarget > 7) bad()
  }
  for (const k of ['challenges', 'badges', 'scars', 'wins', 'slips']) if (r[k] !== undefined && !Array.isArray(r[k])) bad()
  for (const c of (r.challenges as unknown[] | undefined) || []) if (!isObj(c) || !STATS.includes(c.stat as string) || typeof c.openedDay !== 'string' || typeof c.deadlineDay !== 'string') bad()
  if (r.logs !== undefined && !isObj(r.logs)) bad()
  const strs = (x: unknown) => Array.isArray(x) && x.every(v => typeof v === 'string')
  const num = (x: unknown) => typeof x === 'number' && Number.isFinite(x)
  if (r.journey !== undefined && (!isObj(r.journey) || !strs(r.journey.days) || !strs(r.journey.opened))) bad()
  if (r.gear !== undefined && (!isObj(r.gear) || !strs(r.gear.owned) || !isObj(r.gear.equipped) || !num(r.gear.spent) || !num(r.gear.bonus))) bad()
  if (r.xp !== undefined && typeof r.xp !== 'number') bad()
  if (r.stats !== undefined) { if (!isObj(r.stats)) bad(); for (const v of Object.values(r.stats as object)) if (!isObj(v) || typeof v.value !== 'number' || typeof v.peak !== 'number') bad() }
}

/** Merge a parsed save over defaults so missing fields (older versions) get sane values. */
function hydrate(raw: unknown, now: Date): GameState {
  if (!isObj(raw)) bad()
  validate(raw as Record<string, unknown>)
  const d = defaultState(now)
  const r = raw as Partial<GameState>
  const s = {
    ...d, ...r,
    stats: { ...d.stats, ...(r.stats || {}) },
    settings: { ...d.settings, ...(r.settings || {}), appearance: { ...d.settings.appearance, ...(r.settings?.appearance || {}) } },
    logs: r.logs || {}, challenges: r.challenges || d.challenges,
    badges: r.badges || [], scars: r.scars || [], wins: r.wins || [], slips: r.slips || [],
  } as GameState
  if (!r.journey) s.journey = { days: daysFromLogs(s), opened: [] }
  s.gear = { ...s.gear, equipped: Object.fromEntries(Object.entries(s.gear.equipped).filter(([slot, id]) => s.gear.owned.includes(id!) && GEAR.some(g => g.id === id && g.slot === slot))) }
  return s
}

export function load(ls: Store, now: Date): GameState {
  const txt = ls.getItem(KEY)
  if (!txt) return defaultState(now)
  try { return hydrate(JSON.parse(txt), now) } catch {
    try { ls.setItem(`habit-hero:corrupt:${now.getTime()}`, txt) } catch { /* quota */ }
    return defaultState(now)
  }
}
/** Load and run the daily rollover; any failure → defaults, keeping a raw copy. Never throws. */
export function loadAndRoll(ls: Store, now: Date): GameState {
  const txt = ls.getItem(KEY)
  try {
    const s = load(ls, now)
    return rollover(s, dayKey(now, s.settings.dayStartHour))
  } catch {
    try { if (txt) ls.setItem(`habit-hero:corrupt:${now.getTime()}`, txt) } catch { /* quota */ }
    const d = defaultState(now)
    return rollover(d, dayKey(now, 0))
  }
}

export const save = (ls: Store, s: GameState) => ls.setItem(KEY, JSON.stringify(s))
export const exportJson = (s: GameState) => JSON.stringify(s, null, 1)
export function importJson(txt: string): GameState {
  let raw: unknown
  try { raw = JSON.parse(txt) } catch { throw new Error('الملف غير صالح') }
  return hydrate(raw, new Date())
}
