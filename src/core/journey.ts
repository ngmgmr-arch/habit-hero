import type { GameState } from './types'
import { activeHabits, clone, isDone } from './engine'

export type RegionId = 'camp' | 'village' | 'forest' | 'mountain' | 'castle'
/** A step is a day with at least half the active habits done. Steps are never taken back by slips or absence. */
export const REGIONS: Array<{ id: RegionId; name: string; to: string; at: number }> = [
  { id: 'camp', name: 'المخيم', to: 'المخيم', at: 0 },
  { id: 'village', name: 'القرية', to: 'القرية', at: 7 },
  { id: 'forest', name: 'الغابة', to: 'الغابة', at: 21 },
  { id: 'mountain', name: 'ممر الجبل', to: 'ممر الجبل', at: 45 },
  { id: 'castle', name: 'القلعة', to: 'القلعة', at: 90 },
]
/** After the castle a supply chest arrives every LOOP steps. */
export const LOOP = 30

export function dayCounts(s: GameState, day: string): boolean {
  const n = activeHabits(s).length, logs = s.logs[day] || {}
  return n > 0 && activeHabits(s).filter(h => isDone(logs[h.id])).length >= Math.ceil(n / 2)
}

/** Re-check one day after its logs changed. Only an explicit un-log (`canRemove`) may take a step back. */
export function settleDay(s0: GameState, day: string, canRemove = false): GameState {
  const has = s0.journey.days.includes(day), ok = dayCounts(s0, day)
  if (has === ok || (has && !canRemove)) return s0
  const s = clone(s0)
  s.journey.days = ok ? [...s.journey.days, day].sort() : s.journey.days.filter(d => d !== day)
  return s
}

/** Steps for saves made before the journey existed. */
export const daysFromLogs = (s: GameState) => Object.keys(s.logs).filter(d => dayCounts(s, d)).sort()

export const stepsOf = (s: GameState) => s.journey.days.length
export function regionOf(steps: number) {
  let r = REGIONS[0]
  for (const x of REGIONS) if (steps >= x.at) r = x
  return r
}
export function nextStop(steps: number): { name: string; at: number; left: number } {
  const r = REGIONS.find(x => x.at > steps)
  const at = r ? r.at : 90 + (Math.floor((steps - 90) / LOOP) + 1) * LOOP
  return { name: r ? r.to : 'صندوق المؤن', at, left: at - steps }
}

export interface Chest { id: string; at: number; name: string; gold: number; items: string[] }
const REGION_CHESTS: Chest[] = [
  { id: 'village', at: 7, name: 'صندوق القرية', gold: 50, items: ['wolf'] },
  { id: 'forest', at: 21, name: 'صندوق الغابة', gold: 100, items: ['cape_forest'] },
  { id: 'mountain', at: 45, name: 'صندوق الجبل', gold: 150, items: ['royal'] },
  { id: 'castle', at: 90, name: 'صندوق القلعة', gold: 300, items: ['crown', 'sword_gold'] },
]
export function chestsFor(steps: number): Chest[] {
  const list = [...REGION_CHESTS]
  for (let at = 90 + LOOP; at <= Math.max(steps, 90) + LOOP; at += LOOP) list.push({ id: `supply_${at}`, at, name: 'صندوق المؤن', gold: 200, items: [] })
  return list
}
export const readyChests = (s: GameState) => chestsFor(stepsOf(s)).filter(c => c.at <= stepsOf(s) && !s.journey.opened.includes(c.id))

export function openChest(s0: GameState, id: string): GameState {
  const c = readyChests(s0).find(x => x.id === id)
  if (!c) return s0
  const s = clone(s0)
  s.journey.opened.push(c.id)
  s.gear.bonus += c.gold
  s.gear.owned = [...new Set([...s.gear.owned, ...c.items])]
  return s
}
