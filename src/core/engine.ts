import type { GameState, Habit, LogValue, StatId } from './types'
import { NUM } from './defaults'
import { addDays, dayKey, diffDays, weekKey, weekdayIndex } from './dates'

export const clone = <T>(x: T): T => structuredClone(x)

const DONE: LogValue[] = ['full', 'min', 'held']
export const isDone = (v?: LogValue) => !!v && DONE.includes(v)

function gains(v?: LogValue): { xp: number; stat: number } {
  if (v === 'full') return { xp: NUM.xpFull, stat: NUM.statFull }
  if (v === 'min') return { xp: NUM.xpMin, stat: NUM.statMin }
  if (v === 'held') return { xp: NUM.xpHeld, stat: NUM.statHeld }
  return { xp: 0, stat: 0 }
}

export function addStat(s: GameState, stat: StatId, delta: number) {
  const st = s.stats[stat]
  const floor = Math.floor(st.peak * NUM.floorRatio)
  // losses never push a stat below its floor (or lower it further if already under)
  st.value = delta >= 0 ? st.value + delta : Math.max(Math.min(st.value, floor), st.value + delta, 0)
  st.peak = Math.max(st.peak, st.value)
}

/** Reverse of a gain (unlogging): exact subtraction, not limited by the floor. */
function removeStat(s: GameState, stat: StatId, delta: number) {
  s.stats[stat].value = Math.max(0, s.stats[stat].value - delta)
}

/** Set a habit's log for `day`. Logging the same value again removes it (toggle). */
export function setLog(s0: GameState, habitId: string, value: LogValue | undefined, day: string): GameState {
  const s = clone(s0)
  const habit = s.habits.find(h => h.id === habitId)
  if (!habit) return s0
  const prev = s.logs[day]?.[habitId]
  const g0 = gains(prev), g1 = gains(value)
  s.xp = Math.max(0, s.xp - g0.xp + g1.xp)
  if (g0.stat) removeStat(s, habit.stat, g0.stat)
  if (g1.stat) addStat(s, habit.stat, g1.stat)
  const dayLogs = { ...(s.logs[day] || {}) }
  if (value) dayLogs[habitId] = value; else delete dayLogs[habitId]
  if (Object.keys(dayLogs).length) s.logs[day] = dayLogs; else delete s.logs[day]
  return s
}

export function logHabit(s: GameState, habitId: string, value: 'full' | 'min' | 'held', day: string): GameState {
  const prev = s.logs[day]?.[habitId]
  if (prev === 'slip') return s // a recorded slip is not overwritten by "held"
  const next = setLog(s, habitId, prev === value ? undefined : value, day)
  recordBest(next, s, habitId, day)
  return next
}

/** Store the best streak (computed on `from`, before a change) into `into`. */
export function recordBest(into: GameState, from: GameState, habitId: string, day: string) {
  const b = streakOf(from, habitId, day).best
  into.bestStreaks = { ...(into.bestStreaks || {}) }
  if (b > (into.bestStreaks[habitId] || 0)) into.bestStreaks[habitId] = b
}

export function levelOf(xp: number): number {
  let level = 1, need = 50, acc = 0
  while (xp >= acc + need) { acc += need; level++; need = 50 * level }
  return level
}
export function levelProgress(xp: number) {
  const level = levelOf(xp)
  const start = 25 * level * (level - 1) // sum_{k<level} 50k
  return { level, into: xp - start, need: 50 * level }
}

export const STAGES = [
  { id: 'novice', name: 'مبتدئ', from: 1 },
  { id: 'warrior', name: 'محارب', from: 5 },
  { id: 'knight', name: 'فارس', from: 10 },
  { id: 'leader', name: 'قائد', from: 17 },
  { id: 'legend', name: 'أسطورة', from: 25 },
] as const
export type StageId = typeof STAGES[number]['id']
export function stageOf(level: number) {
  let st: typeof STAGES[number] = STAGES[0]
  for (const x of STAGES) if (level >= x.from) st = x
  return st
}

const logOf = (s: GameState, id: string, day: string) => s.logs[day]?.[id]

/** The local day the user started (from createdAt). */
export const startDay = (s: GameState) => dayKey(new Date(s.createdAt), 0)

export function weekProgress(s: GameState, habitId: string, day: string) {
  const h = s.habits.find(x => x.id === habitId)!
  const start = weekKey(day)
  let done = 0
  for (let i = 0; i < 7; i++) if (isDone(logOf(s, habitId, addDays(start, i)))) done++
  let target = h.weeklyTarget
  const first = startDay(s)
  if (weekKey(first) === start) target = Math.min(target, Math.ceil((target * (7 - weekdayIndex(first))) / 7))
  return { done, target }
}

const firstDay = (s: GameState) => {
  const days = Object.keys(s.logs).sort()
  return days[0]
}

export function streakOf(s: GameState, habitId: string, today: string): { current: number; best: number } {
  const h = s.habits.find(x => x.id === habitId)
  const first = firstDay(s)
  const stored = s.bestStreaks?.[habitId] || 0
  if (!h || !first) return { current: 0, best: stored }
  if (h.kind === 'quit') {
    let best = 0, run = 0
    for (let d = first; diffDays(d, today) >= 0; d = addDays(d, 1)) {
      const v = logOf(s, habitId, d)
      if (v === 'held') { run++; best = Math.max(best, run) }
      else if (v === 'slip' || (!v && d !== today)) run = 0
      // 'unknown' (answered "don't remember") neither grows nor breaks the streak
    }
    return { current: run, best: Math.max(best, stored) }
  }
  let best = 0, run = 0
  const thisWeek = weekKey(today)
  for (let w = weekKey(first); diffDays(w, thisWeek) >= 0; w = addDays(w, 7)) {
    const wp = weekProgress(s, habitId, w)
    const met = wp.done >= wp.target
    if (met) { run++; best = Math.max(best, run) }
    else if (w !== thisWeek) run = 0
  }
  return { current: run, best: Math.max(best, stored) }
}

/** 'ok' | today is required and yesterday was done ('missed-once') | required two days running ('missed-twice'). */
export function missState(s: GameState, habitId: string, today: string): 'ok' | 'missed-once' | 'missed-twice' {
  const h = s.habits.find(x => x.id === habitId)
  if (!h || h.kind === 'quit' || isDone(logOf(s, habitId, today))) return 'ok'
  const { done, target } = weekProgress(s, habitId, today)
  const remaining = 7 - weekdayIndex(today)
  if (remaining - (target - done) > 0) return 'ok'
  const y = addDays(today, -1)
  return isDone(logOf(s, habitId, y)) || diffDays(startDay(s), y) < 0 ? 'missed-once' : 'missed-twice'
}

const hasHistory = (s: GameState, id: string) => Object.values(s.logs).some(l => l[id] !== undefined)

/** Add or edit a habit. Records stay: best streak is frozen before the edit, and the stat of a habit with history is fixed. */
export function upsertHabit(s0: GameState, h: Habit, today?: string): GameState {
  const s = clone(s0)
  const i = s.habits.findIndex(x => x.id === h.id)
  if (i >= 0) {
    const old = s.habits[i]
    if (today) recordBest(s, s0, h.id, today)
    s.habits[i] = { ...h, stat: hasHistory(s0, h.id) ? old.stat : h.stat, kind: old.kind }
  } else s.habits.push({ ...h })
  return s
}
export function archiveHabit(s0: GameState, id: string): GameState {
  const s = clone(s0)
  const h = s.habits.find(x => x.id === id)
  if (h) h.archived = true
  return s
}
export const activeHabits = (s: GameState) => s.habits.filter(h => !h.archived)
