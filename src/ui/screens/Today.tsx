import type { GameState } from '../../core/types'
import { activeHabits, levelProgress, stageOf, streakOf, weekProgress, missState, isDone } from '../../core/engine'
import { liveChallenges } from '../../core/challenges'
import { coachMessage } from '../../core/coach'
import { STAT_INFO } from '../../core/defaults'
import { Bar, Card, ar } from '../bits'

type A = { log(id: string, v: 'full' | 'min' | 'held'): void; openSlip(): void; openEmergency(): void }

export function Today({ s, today, a }: { s: GameState; today: string; a: A }) {
  const lp = levelProgress(s.xp)
  const stage = stageOf(lp.level)
  const coach = coachMessage(s, today)
  const logs = s.logs[today] || {}
  const habits = activeHabits(s)
  const doneCount = habits.filter(h => isDone(logs[h.id])).length
  return (
    <div class="screen">
      <Card class="level">
        <div class="row between"><b>المستوى {ar(lp.level)} · {stage.name}</b><span class="muted">⚡ {ar(s.xp)}</span></div>
        <Bar value={lp.into} max={lp.need} color="linear-gradient(90deg,#8a6cff,#f5c451)" />
        <div class="muted small">{ar(lp.need - lp.into)} نقطة للمستوى التالي · اليوم {ar(doneCount)}/{ar(habits.length)}</div>
      </Card>

      <Card class={`coach ${coach.kind}`}><span class="coach-ico">🧭</span><p>{coach.text}</p></Card>

      <div class="habits">
        {habits.map(h => {
          const v = logs[h.id]
          if (h.kind === 'quit') {
            const st = streakOf(s, h.id, today)
            return (
              <Card class={`habit fortress ${v === 'held' ? 'done' : ''}`} key={h.id}>
                <div class="row between">
                  <div class="h-title"><span class="ico">{h.icon}</span><b>{h.name}</b></div>
                  <div class="streak">🔥 {ar(st.current)} <span class="muted small">· الأطول {ar(st.best)}</span></div>
                </div>
                <button class={`big ${v === 'held' ? 'on' : ''}`} disabled={v === 'slip'} onClick={() => a.log(h.id, 'held')}>
                  {v === 'held' ? '✓ صمدت اليوم' : 'صمدت اليوم 🛡️'}
                </button>
                <button class="ghost wide" onClick={a.openEmergency}>⚔️ جاتني رغبة الحين</button>
                {v === 'slip' ? <p class="muted small center">سُجّلت زلة اليوم. بكرة يوم جديد 💪</p> : <button class="link" onClick={a.openSlip}>زلّيت؟</button>}
              </Card>
            )
          }
          const wp = weekProgress(s, h.id, today)
          const ms = missState(s, h.id, today)
          const st = streakOf(s, h.id, today)
          return (
            <Card class={`habit ${isDone(v) ? 'done' : ''} ${ms !== 'ok' ? 'warn' : ''}`} key={h.id}>
              <div class="row between">
                <div class="h-title"><span class="ico">{h.icon}</span><div><b>{h.name}</b>
                  <div class="muted small">{STAT_INFO[h.stat].icon} {STAT_INFO[h.stat].name} · الأسبوع {ar(wp.done)}/{ar(wp.target)} · 🔥 {ar(st.current)} أسبوع</div></div></div>
                <button class={`check ${v === 'full' ? 'on' : ''}`} aria-label="سجّل" onClick={() => a.log(h.id, 'full')}>{v === 'full' ? '✓' : ''}</button>
              </div>
              <div class="dots">{Array.from({ length: wp.target }, (_, i) => <i class={i < wp.done ? 'on' : ''} />)}</div>
              {h.minimumLabel && <button class={`chip ${v === 'min' ? 'on' : ''}`} onClick={() => a.log(h.id, 'min')}>
                {v === 'min' ? '✓ ' : ''}حد أدنى: {h.minimumLabel}</button>}
              {ms === 'missed-twice' && <div class="warn-note">⚡ لا تفوّتها مرتين</div>}
            </Card>
          )
        })}
      </div>

      <h3 class="sec">⚔️ العقبات الحالية</h3>
      <div class="challenges">
        {liveChallenges(s).map(c => (
          <Card class={`challenge ${c.status}`} key={c.id}>
            <div class="row between"><b>{STAT_INFO[c.stat].icon} {c.title}</b>
              <span class="muted small">{c.status === 'frozen' ? '❄️ مجمّدة' : c.kind === 'return' ? 'بلا وقت' : `حتى ${c.deadlineDay.slice(5).replace('-', '/')}`}</span></div>
            <Bar value={c.progress} max={c.target} color={STAT_INFO[c.stat].color} />
            <div class="muted small">{ar(c.progress)} / {ar(c.target)}</div>
          </Card>
        ))}
      </div>

    </div>
  )
}
