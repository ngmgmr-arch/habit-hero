import type { GameState } from './types'
import { activeHabits, clone, isDone } from './engine'

export type RegionId = 'buraydah' | 'riyadh' | 'khobar' | 'abha' | 'jeddah' | 'makkah' | 'madinah' | 'alula'
/** A step is a day with at least half the active habits done. Steps are never taken back by slips or absence. */
export const REGIONS: Array<{ id: RegionId; name: string; sight: string; at: number }> = [
  { id: 'buraydah', name: 'بريدة', sight: 'برج المياه وسوق التمور', at: 0 },
  { id: 'riyadh', name: 'الرياض', sight: 'برج المملكة والفيصلية وقصر المصمك', at: 7 },
  { id: 'khobar', name: 'الخبر', sight: 'جسر الملك فهد وبرج الخبر ومركز إثراء', at: 14 },
  { id: 'abha', name: 'أبها', sight: 'جبال السروات وبيوت رجال ألمع', at: 21 },
  { id: 'jeddah', name: 'جدة', sight: 'النافورة ومسجد الرحمة وجدة البلد', at: 45 },
  { id: 'makkah', name: 'مكة المكرمة', sight: 'منارات المسجد الحرام وبرج الساعة', at: 60 },
  { id: 'madinah', name: 'المدينة المنورة', sight: 'القبة الخضراء ومظلات المسجد النبوي', at: 75 },
  { id: 'alula', name: 'العلا', sight: 'جبل الفيل وقصر الفريد', at: 90 },
]
/** After the last city a supply chest arrives every LOOP steps. */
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
  return { name: r ? r.name : 'صندوق المؤن', at, left: at - steps }
}

export interface Chest { id: string; at: number; name: string; gold: number; items: string[] }
/** Chest ids are kept in saves: the older ones still carry the names of the places these cities replaced. */
const REGION_CHESTS: Chest[] = [
  { id: 'village', at: 7, name: 'صندوق الرياض', gold: 50, items: ['wolf'] },
  { id: 'khobar', at: 14, name: 'صندوق الخبر', gold: 75, items: [] },
  { id: 'forest', at: 21, name: 'صندوق أبها', gold: 100, items: ['cape_forest'] },
  { id: 'mountain', at: 45, name: 'صندوق جدة', gold: 150, items: ['royal'] },
  { id: 'makkah', at: 60, name: 'صندوق مكة', gold: 200, items: [] },
  { id: 'madinah', at: 75, name: 'صندوق المدينة', gold: 200, items: [] },
  { id: 'castle', at: 90, name: 'صندوق العلا', gold: 300, items: ['crown', 'sword_gold'] },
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
