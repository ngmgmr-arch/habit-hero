import type { GameState, LogValue, StatId } from './types'
import { NUM, STAT_IDS, newId } from './defaults'
import { addDays, diffDays } from './dates'
import { activeHabits, addStat, clone, isDone, recordBest, setLog, startDay } from './engine'
import { addScar, refreshChallenges } from './challenges'

const statDone = (s: GameState, stat: StatId, day: string) => {
  const logs = s.logs[day] || {}
  return s.habits.some(h => h.stat === stat && isDone(logs[h.id]))
}

/** Run once per app open. Idempotent for the same `today`. */
export function rollover(s0: GameState, today: string): GameState {
  let s = clone(s0)
  const last = s.lastSeenDay ?? today
  const gap = diffDays(last, today)
  if (gap - 1 >= NUM.absentDays) {
    for (const c of s.challenges) if (c.status === 'open') {
      c.status = 'frozen'
      c.deadlineDay = addDays(c.deadlineDay, gap)
    }
    s.welcomePending = true
  }
  // decay over completed days not yet processed
  const startDecay = addDays(s.lastDecayDay ?? addDays(today, -1), 1)
  for (let d = startDecay; diffDays(d, today) > 0; d = addDays(d, 1)) {
    for (const stat of STAT_IDS) {
      const empty = [0, 1, 2].every(k => !statDone(s, stat, addDays(d, -k)))
      if (empty && s.stats[stat].value > 0) addStat(s, stat, -1)
    }
  }
  s.lastDecayDay = addDays(today, -1)
  s.lastSeenDay = today
  s = refreshChallenges(s, today)
  return s
}

/** Active habits with no log yesterday (only for days after the app started). */
export function yesterdayQuestions(s: GameState, today: string): string[] {
  const y = addDays(today, -1)
  if (diffDays(startDay(s), y) < 0) return []
  const logs = s.logs[y] || {}
  return activeHabits(s).filter(h => !logs[h.id]).map(h => h.id)
}

export function answerYesterday(s: GameState, habitId: string, value: LogValue, today: string): GameState {
  const y = addDays(today, -1)
  if (value === 'slip') return logSlip(s, y, {})
  return refreshChallenges(setLog(s, habitId, value, y), today)
}

const fortressId = (s: GameState) => s.habits.find(h => h.kind === 'quit')?.id

export function logSlip(s0: GameState, day: string, info: { trigger?: string; nextStep?: string }): GameState {
  const fid = fortressId(s0)
  if (!fid) return s0
  // Mark the day as a slip WITHOUT taking back any gains already earned that day (e.g. "held" in the evening).
  const s = clone(s0)
  recordBest(s, s0, fid, day)
  s.logs[day] = { ...(s.logs[day] || {}), [fid]: 'slip' }
  addStat(s, 'focus', -NUM.slipFocusLoss)
  const slip: GameState['slips'][number] = { day }
  if (info.trigger) slip.trigger = info.trigger
  if (info.nextStep) slip.nextStep = info.nextStep
  s.slips.push(slip)
  const live = s.challenges.find(c => c.stat === 'focus' && (c.status === 'open' || c.status === 'frozen'))
  let tier = 0
  if (live) {
    tier = live.tier
    live.status = 'failed'
    if (live.kind !== 'return') addScar(s, 'focus', day)
  }
  s.challenges.push({
    id: newId('ch'), stat: 'focus', title: 'عقبة الرجوع: ٣ أيام', kind: 'return', target: NUM.returnTarget,
    progress: 0, status: 'open', openedDay: addDays(day, 1), deadlineDay: addDays(day, 3650), tier,
  })
  return s
}

export function logEmergencyWin(s0: GameState, day: string): GameState {
  const s = clone(s0)
  s.wins.push({ day })
  s.xp += NUM.xpWin
  addStat(s, 'focus', NUM.statWin)
  return s
}
