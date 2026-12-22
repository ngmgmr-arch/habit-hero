import { useEffect, useMemo, useRef, useState } from 'preact/hooks'
import type { Attire, GameState, GearSlot, Habit, LogValue } from '../core/types'
import { loadAndRoll, save, importJson, exportJson } from '../core/storage'
import { addDays, dayKey } from '../core/dates'
import { logHabit, upsertHabit, archiveHabit, levelOf, stageOf } from '../core/engine'
import { refreshChallenges, resumeFrozen } from '../core/challenges'
import { rollover, answerYesterday, logSlip, logEmergencyWin } from '../core/rollover'
import { settleDay, openChest, regionOf, stepsOf } from '../core/journey'
import { buy, equip } from '../core/gear'
import { syncDone } from '../push/client'

export type Fx = { kind: 'celebrate' | 'evolve' | 'level' | 'badge' | 'region'; text?: string; at: number }

export function useGame() {
  const [s, setS] = useState<GameState>(() => loadAndRoll(localStorage, new Date()))
  const [fx, setFx] = useState<Fx | null>(null)
  const today = dayKey(new Date(), s.settings.dayStartHour)
  const first = useRef(true)

  // run daily rollover on open and when the app comes back to foreground
  useEffect(() => {
    // re-run when the day changes while open, and when the app comes back to foreground
    const run = () => setS(cur => {
      const d = dayKey(new Date(), cur.settings.dayStartHour)
      return d === cur.lastSeenDay ? cur : rollover(cur, d)
    })
    const vis = () => { if (document.visibilityState === 'visible') run() }
    document.addEventListener('visibilitychange', vis)
    const t = setInterval(run, 30_000)
    return () => { document.removeEventListener('visibilitychange', vis); clearInterval(t) }
  }, [])

  useEffect(() => {
    if (first.current) { first.current = false; return }
    save(localStorage, s)
  }, [s])

  /** The current app day, computed at the moment of the action (never a stale render value). */
  const now = () => dayKey(new Date(), s.settings.dayStartHour)
  /** State rolled over to the current day before applying an action. */
  const fresh = () => { const d = now(); return d === s.lastSeenDay ? s : rollover(s, d) }

  const commit = (next: GameState, opts: { celebrate?: boolean } = {}) => {
    const before = s
    const lv0 = levelOf(before.xp), lv1 = levelOf(next.xp)
    const st0 = stageOf(lv0).id, st1 = stageOf(lv1).id
    const r0 = regionOf(stepsOf(before)), r1 = regionOf(stepsOf(next))
    const newBadge = next.badges.length > before.badges.length ? next.badges[next.badges.length - 1] : null
    setS(next)
    save(localStorage, next)
    const at = Date.now()
    if (st1 !== st0 && lv1 > lv0) setFx({ kind: 'evolve', text: `تطوّرت إلى مرحلة ${stageOf(lv1).name}!`, at })
    else if (r1.id !== r0.id && stepsOf(next) > stepsOf(before)) setFx({ kind: 'region', text: `وصلت ${r1.name}!`, at })
    else if (newBadge) setFx({ kind: 'badge', text: `وسام جديد: ${newBadge.title}`, at })
    else if (lv1 > lv0) setFx({ kind: 'level', text: `المستوى ${lv1.toLocaleString('ar-SA')}!`, at })
    else if (opts.celebrate) setFx({ kind: 'celebrate', at })
    syncDone(next, now())
  }

  const actions = useMemo(() => ({
    log(habitId: string, value: 'full' | 'min' | 'held') {
      const d = now(), cur = fresh()
      const was = cur.logs[d]?.[habitId]
      commit(settleDay(refreshChallenges(logHabit(cur, habitId, value, d), d), d, was === value), { celebrate: was !== value && was !== 'slip' })
    },
    slip(info: { trigger?: string; nextStep?: string }) { const d = now(); commit(settleDay(refreshChallenges(logSlip(fresh(), d, info), d), d)) },
    answerYesterday(habitId: string, v: LogValue) {
      const d = now(); const next = settleDay(answerYesterday(fresh(), habitId, v, d), addDays(d, -1))
      commit(next); syncDone(next, addDays(d, -1))
    },
    win() { commit(logEmergencyWin(fresh(), now()), { celebrate: true }) },
    resume(choice: 'resume' | 'return') { commit(resumeFrozen(fresh(), choice, now())) },
    openChest(id: string) { commit(openChest(fresh(), id), { celebrate: true }) },
    buy(id: string) { commit(buy(fresh(), id), { celebrate: true }) },
    equip(slot: GearSlot, id?: string) { commit(equip(fresh(), slot, id)) },
    /** Clothes for the painted hero. One commit: also takes off wardrobe pieces that would hide them. */
    attire(attire: Attire) {
      let f = fresh(); if (f.gear.equipped.outfit) f = equip(f, 'outfit', undefined); if (attire === 'thobe' && f.gear.equipped.head) f = equip(f, 'head', undefined)
      commit({ ...f, settings: { ...f.settings, appearance: { ...f.settings.appearance, attire } } })
    },
    saveHabit(h: Habit) { commit(upsertHabit(s, h, now())) },
    archive(id: string) { commit(archiveHabit(s, id)) },
    settings(patch: Partial<GameState['settings']>) { commit({ ...s, settings: { ...s.settings, ...patch } }) },
    importText(txt: string) {
      const n = importJson(txt) // throws on invalid file
      try { localStorage.setItem(`habit-hero:backup:${Date.now()}`, exportJson(s)) } catch { /* quota */ }
      commit(rollover(n, dayKey(new Date(), n.settings.dayStartHour)))
    },
  }), [s, today])

  return { s, today, actions, fx, clearFx: () => setFx(null) }
}
