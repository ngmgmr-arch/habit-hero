import type { Challenge, GameState, StatId } from './types'
import { NUM, makeChallenge, newId } from './defaults'
import { addDays, diffDays } from './dates'
import { clone, isDone } from './engine'

/** Progress of a challenge from logs inside its window, up to `today`. */
export function challengeProgress(s: GameState, c: Challenge, today: string): number {
  const ids = s.habits.filter(h => h.stat === c.stat).map(h => h.id)
  let n = 0
  const end = diffDays(c.deadlineDay, today) > 0 ? c.deadlineDay : today
  for (let d = c.openedDay; diffDays(d, end) >= 0; d = addDays(d, 1)) {
    const logs = s.logs[d] || {}
    if (c.kind === 'count') n += ids.filter(id => logs[id] === 'full' || logs[id] === 'held').length
    else if (ids.some(id => isDone(logs[id]))) n++
  }
  return n
}

function healOldest(s: GameState, stat: StatId | null) {
  const scar = s.scars.find(x => !x.healed && (stat === null || x.stat === stat))
  if (scar) scar.healed = true
}

export function addScar(s: GameState, stat: StatId, day: string) {
  s.scars.push({ id: newId('scar'), stat, day, healed: false })
}

/** Update progress; pass or fail open challenges. Keeps exactly one live challenge per stat. */
export function refreshChallenges(s0: GameState, today: string): GameState {
  const s = clone(s0)
  const opened: Challenge[] = []
  for (const c of s.challenges) {
    if (c.status !== 'open') continue
    c.progress = challengeProgress(s, c, today)
    if (c.progress >= c.target) {
      c.status = 'passed'
      s.xp += NUM.xpChallenge
      if (c.kind === 'return') {
        healOldest(s, null)
        opened.push(makeChallenge(c.stat, c.tier, today))
      } else {
        s.badges.push({ id: newId('badge'), stat: c.stat, title: c.title, day: today })
        healOldest(s, c.stat)
        opened.push(makeChallenge(c.stat, c.tier + 1, today))
      }
    } else if (c.kind !== 'return' && diffDays(c.deadlineDay, today) > 0) {
      c.status = 'failed'
      addScar(s, c.stat, today)
      opened.push(makeChallenge(c.stat, c.tier, today))
    }
  }
  s.challenges.push(...opened)
  // new challenges may already have progress from today's logs
  for (const c of opened) c.progress = challengeProgress(s, c, today)
  return s
}

/** After a long absence: 'resume' continues frozen challenges (deadlines were extended when frozen);
 * 'return' restarts them one tier lower from today. */
export function resumeFrozen(s0: GameState, choice: 'resume' | 'return', today: string): GameState {
  let s = clone(s0)
  const fresh: Challenge[] = []
  for (const c of s.challenges) {
    if (c.status !== 'frozen') continue
    if (choice === 'resume') c.status = 'open'
    else {
      c.status = 'failed' // retired silently: no scar
      fresh.push(c.kind === 'return'
        ? { ...c, id: newId('ch'), status: 'open', openedDay: today, progress: 0 }
        : makeChallenge(c.stat, Math.max(0, c.tier - 1), today))
    }
  }
  s.challenges.push(...fresh)
  s.welcomePending = false
  s = refreshChallenges(s, today)
  return s
}

export const liveChallenges = (s: GameState) => s.challenges.filter(c => c.status === 'open' || c.status === 'frozen')
export const RETURN_TARGET = NUM.returnTarget
