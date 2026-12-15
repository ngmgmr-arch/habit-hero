import type { GameState } from './types'
import { defaultState } from './defaults'

export const KEY = 'habit-hero:state'
type Store = Pick<Storage, 'getItem' | 'setItem'>

const isObj = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x)

/** Merge a parsed save over defaults so missing fields (older versions) get sane values. */
function hydrate(raw: unknown, now: Date): GameState {
  if (!isObj(raw) || raw.version !== 1 || !Array.isArray(raw.habits)) throw new Error('ليس ملف نسخة احتياطية صالحاً')
  const d = defaultState(now)
  const r = raw as Partial<GameState>
  return {
    ...d, ...r,
    stats: { ...d.stats, ...(r.stats || {}) },
    settings: { ...d.settings, ...(r.settings || {}), appearance: { ...d.settings.appearance, ...(r.settings?.appearance || {}) } },
    logs: r.logs || {}, challenges: r.challenges || d.challenges,
    badges: r.badges || [], scars: r.scars || [], wins: r.wins || [], slips: r.slips || [],
  } as GameState
}

export function load(ls: Store, now: Date): GameState {
  const txt = ls.getItem(KEY)
  if (!txt) return defaultState(now)
  try { return hydrate(JSON.parse(txt), now) } catch {
    ls.setItem(`habit-hero:corrupt:${now.getTime()}`, txt)
    return defaultState(now)
  }
}
export const save = (ls: Store, s: GameState) => ls.setItem(KEY, JSON.stringify(s))
export const exportJson = (s: GameState) => JSON.stringify(s, null, 1)
export function importJson(txt: string): GameState {
  let raw: unknown
  try { raw = JSON.parse(txt) } catch { throw new Error('الملف غير صالح') }
  return hydrate(raw, new Date())
}
