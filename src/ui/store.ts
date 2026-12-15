import { useEffect, useMemo, useRef, useState } from 'preact/hooks'
import type { GameState, Habit, LogValue } from '../core/types'
import { load, save, importJson } from '../core/storage'
import { dayKey } from '../core/dates'
import { logHabit, upsertHabit, archiveHabit, levelOf, stageOf } from '../core/engine'
import { refreshChallenges, resumeFrozen } from '../core/challenges'
import { rollover, answerYesterday, logSlip, logEmergencyWin } from '../core/rollover'
import { syncDone } from '../push/client'

export type Fx = { kind: 'celebrate' | 'evolve' | 'level' | 'badge'; text?: string; at: number }

export function useGame() {
  const [s, setS] = useState<GameState>(() => load(localStorage, new Date()))
  const [fx, setFx] = useState<Fx | null>(null)
  const today = dayKey(new Date(), s.settings.dayStartHour)
  const first = useRef(true)

  // run daily rollover on open and when the app comes back to foreground
  useEffect(() => {
    const run = () => setS(cur => rollover(cur, dayKey(new Date(), cur.settings.dayStartHour)))
    run()
    const vis = () => { if (document.visibilityState === 'visible') run() }
    document.addEventListener('visibilitychange', vis)
    return () => document.removeEventListener('visibilitychange', vis)
  }, [])

  useEffect(() => {
    if (first.current) { first.current = false; return }
    save(localStorage, s)
  }, [s])

  const commit = (next: GameState, opts: { celebrate?: boolean } = {}) => {
    const before = s
    const lv0 = levelOf(before.xp), lv1 = levelOf(next.xp)
    const st0 = stageOf(lv0).id, st1 = stageOf(lv1).id
    const newBadge = next.badges.length > before.badges.length ? next.badges[next.badges.length - 1] : null
    setS(next)
    save(localStorage, next)
    const at = Date.now()
    if (st1 !== st0 && lv1 > lv0) setFx({ kind: 'evolve', text: `تطوّرت إلى مرحلة ${stageOf(lv1).name}!`, at })
    else if (newBadge) setFx({ kind: 'badge', text: `وسام جديد: ${newBadge.title}`, at })
    else if (lv1 > lv0) setFx({ kind: 'level', text: `المستوى ${lv1}!`, at })
    else if (opts.celebrate) setFx({ kind: 'celebrate', at })
    syncDone(next, today)
  }

  const actions = useMemo(() => ({
    log(habitId: string, value: 'full' | 'min' | 'held') {
      const was = s.logs[today]?.[habitId]
      commit(refreshChallenges(logHabit(s, habitId, value, today), today), { celebrate: was !== value })
    },
    slip(info: { trigger?: string; nextStep?: string }) { commit(refreshChallenges(logSlip(s, today, info), today)) },
    answerYesterday(habitId: string, v: LogValue) { commit(answerYesterday(s, habitId, v, today)) },
    win() { commit(logEmergencyWin(s, today), { celebrate: true }) },
    resume(choice: 'resume' | 'return') { commit(resumeFrozen(s, choice, today)) },
    saveHabit(h: Habit) { commit(upsertHabit(s, h)) },
    archive(id: string) { commit(archiveHabit(s, id)) },
    settings(patch: Partial<GameState['settings']>) { commit({ ...s, settings: { ...s.settings, ...patch } }) },
    importText(txt: string) { const n = importJson(txt); commit(rollover(n, dayKey(new Date(), n.settings.dayStartHour))) },
  }), [s, today])

  return { s, today, actions, fx, clearFx: () => setFx(null) }
}
