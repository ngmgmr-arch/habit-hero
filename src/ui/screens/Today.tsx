import { useState } from 'preact/hooks'
import type { GameState, Habit } from '../../core/types'
import { activeHabits, streakOf, weekProgress, missState, isDone } from '../../core/engine'
import { liveChallenges } from '../../core/challenges'
import { coachMessage } from '../../core/coach'
import { dayCounts, readyChests } from '../../core/journey'
import { STAT_INFO } from '../../core/defaults'
import { Bar, HabitIcon, Icon, Panel, STAT_ICON, Tick, ar } from '../bits'

type A = { log(id: string, v: 'full' | 'min' | 'held'): void; openSlip(): void; openEmergency(): void; goJourney(): void }

export const weeks = (n: number) => n === 1 ? 'أسبوع' : n === 2 ? 'أسبوعين' : n <= 10 ? `${ar(n)} أسابيع` : `${ar(n)} أسبوع`
export const daysWord = (n: number) => n === 1 ? 'يوم واحد' : n === 2 ? 'يومين' : n >= 3 && n <= 10 ? `${ar(n)} أيام` : `${ar(n)} يوم`

export function Today({ s, today, a }: { s: GameState; today: string; a: A }) {
  const [open, setOpen] = useState<string | null>(null)
  const logs = s.logs[today] || {}, habits = activeHabits(s)
  const done = habits.filter(h => isDone(logs[h.id])).length, need = Math.ceil(habits.length / 2)
  const coach = coachMessage(s, today), chest = readyChests(s)[0]

  return (
    <div class="screen today">
      <div class="head"><h2>مهام اليوم</h2><span>أنجزت {ar(done)} من {ar(habits.length)}</span></div>
      {chest && <button class="chest-call" onClick={a.goJourney}><Icon n="locked-chest" /> {chest.name} ينتظرك. افتحه</button>}
      <Panel class="quests">
        {habits.map(h => <Quest key={h.id} h={h} s={s} today={today} a={a} open={open === h.id} toggle={() => setOpen(open === h.id ? null : h.id)} />)}
      </Panel>
      <p class="step-note">{dayCounts(s, today) ? 'تقدمت خطوة في الرحلة اليوم.' : `أنجز ${need - done === 1 ? 'مهمة واحدة' : need - done === 2 ? 'مهمتين' : `${ar(need - done)} مهام`} وتتقدم خطوة في الرحلة. الحد الأدنى يُحسب.`}</p>
      <Panel class={`coach ${coach.kind}`}><Icon n="compass" /><p>{coach.text}</p></Panel>

      <h2 class="sec">العقبات الحالية</h2>
      <Panel class="challenges">
        {liveChallenges(s).map(c => (
          <div class={`challenge ${c.status}`} key={c.id}>
            <Icon n={STAT_ICON[c.stat]} />
            <div>
              <div class="row between"><b>{c.title}</b><small>{c.status === 'frozen' ? 'مجمّدة' : `${ar(Math.min(c.progress, c.target))} من ${ar(c.target)}`}</small></div>
              <Bar value={c.progress} max={c.target} color={STAT_INFO[c.stat].color} />
            </div>
          </div>
        ))}
      </Panel>
    </div>
  )
}

function Quest({ h, s, today, a, open, toggle }: { h: Habit; s: GameState; today: string; a: A; open: boolean; toggle(): void }) {
  const v = s.logs[today]?.[h.id], st = streakOf(s, h.id, today), quit = h.kind === 'quit'
  const wp = weekProgress(s, h.id, today), late = missState(s, h.id, today) === 'missed-twice'
  const slip = v === 'slip', done = isDone(v)
  const sub = quit
    ? slip ? 'سُجّلت زلة اليوم. بكرة يوم جديد' : st.current ? `${daysWord(st.current)} من الثبات` : 'ابدأ أول يوم ثبات'
    : v === 'min' ? 'سجّلت الحد الأدنى' : late ? `فاتتك أمس. ${h.minimumLabel ? `${h.minimumLabel} تكفي اليوم` : 'لا تفوّتها اليوم'}`
      : `${ar(wp.done)} من ${ar(wp.target)} هذا الأسبوع${st.current > 1 ? `، ثابت ${weeks(st.current)}` : ''}`
  return (
    <div class={`quest ${done ? 'done' : ''} ${late ? 'late' : ''} ${open ? 'open' : ''}`}>
      <div class="q-row">
        <button class="q-main" aria-expanded={open} onClick={toggle}>
          <span class="q-ico"><HabitIcon e={h.icon} /></span>
          <span class="q-text"><b>{h.name}</b><small>{sub}</small></span>
        </button>
        <button class={`check ${done ? 'on' : ''}`} disabled={slip} aria-pressed={done} aria-label={quit ? 'صمدت اليوم' : `سجّل ${h.name}`}
          onClick={() => a.log(h.id, v === 'min' ? 'min' : quit ? 'held' : 'full')}><span>{done && <Tick />}</span></button>
      </div>
      {open && <div class="q-more">
        {quit ? <>
          <button class="ghost" onClick={a.openEmergency}>جاتني رغبة الحين</button>
          {!slip && <button class="link" onClick={a.openSlip}>زلّيت؟</button>}
          <small>أطول ثبات لك: {st.best ? daysWord(st.best) : 'ما بدأ بعد'}</small>
        </> : <>
          {v === 'min' && <button class="ghost" onClick={() => a.log(h.id, 'full')}>كمّلتها كاملة</button>}
          {h.minimumLabel && v !== 'full' && <button class={`ghost ${v === 'min' ? 'on' : ''}`} onClick={() => a.log(h.id, 'min')}>{v === 'min' ? 'إلغاء الحد الأدنى' : `سويت الحد الأدنى: ${h.minimumLabel}`}</button>}
          <small>تقوّي {STAT_INFO[h.stat].name}. الأطول: {st.best ? weeks(st.best) : 'ما بدأ بعد'}</small>
        </>}
      </div>}
    </div>
  )
}
