import type { GameState } from '../../core/types'
import { STAT_IDS, STAT_INFO } from '../../core/defaults'
import { levelOf, stageOf, STAGES, streakOf, activeHabits } from '../../core/engine'
import { tierOf } from '../../core/visuals'
import { Bar, Card, ar } from '../bits'

const TIER_NAMES = ['بداية', 'صاعد', 'ثابت', 'متمكّن', 'أسطوري']

function Radar({ s }: { s: GameState }) {
  const R = 90, c = 110, n = STAT_IDS.length
  const pt = (i: number, r: number) => { const a = -Math.PI / 2 + (i / n) * Math.PI * 2; return [c + Math.cos(a) * r, c + Math.sin(a) * r] }
  const val = (id: typeof STAT_IDS[number]) => Math.min(1, s.stats[id].value / 100)
  const poly = STAT_IDS.map((id, i) => pt(i, 8 + val(id) * (R - 8)).join(',')).join(' ')
  return (
    <svg viewBox="0 0 220 220" class="radar" role="img" aria-label="مخطط نقاط القوة">
      {[0.25, 0.5, 0.75, 1].map(k => <polygon points={STAT_IDS.map((_, i) => pt(i, R * k).join(',')).join(' ')} class="grid" />)}
      {STAT_IDS.map((_, i) => { const [x, y] = pt(i, R); return <line x1={c} y1={c} x2={x} y2={y} class="grid" /> })}
      <polygon points={poly} class="area" />
      {STAT_IDS.map((id, i) => { const [x, y] = pt(i, R + 14); return <text x={x} y={y} text-anchor="middle" dominant-baseline="middle">{STAT_INFO[id].icon}</text> })}
    </svg>
  )
}

export function HeroScreen({ s, today }: { s: GameState; today: string }) {
  const lv = levelOf(s.xp), stage = stageOf(lv)
  const scars = s.scars.filter(x => !x.healed)
  return (
    <div class="screen">
      <Card>
        <h3>📊 نقاط القوة</h3>
        <Radar s={s} />
        {STAT_IDS.map(id => (
          <div class="stat" key={id}>
            <div class="row between"><span>{STAT_INFO[id].icon} {STAT_INFO[id].name} <span class="muted small">· {TIER_NAMES[tierOf(s.stats[id].value)]}</span></span><b>{ar(s.stats[id].value)}</b></div>
            <Bar value={s.stats[id].value} max={100} color={STAT_INFO[id].color} />
          </div>
        ))}
      </Card>
      <Card>
        <h3>🪜 المراحل</h3>
        <div class="ladder">{STAGES.map(st => <div class={`step ${st.id === stage.id ? 'now' : lv >= st.from ? 'past' : ''}`}><b>{st.name}</b><span class="muted small">مستوى {ar(st.from)}</span></div>)}</div>
      </Card>
      <Card>
        <h3>🏅 الأوسمة ({ar(s.badges.length)})</h3>
        {s.badges.length ? <div class="badges">{[...s.badges].reverse().map(b => <div class="badge"><span>{STAT_INFO[b.stat].icon}</span><b>{b.title}</b><span class="muted small">{b.day}</span></div>)}</div>
          : <p class="muted">اجتز أول عقبة وتحصل على أول وسام.</p>}
      </Card>
      <Card>
        <h3>🩹 الندبات ({ar(scars.length)})</h3>
        <p class="muted small">الندبة أثر عقبة لم تكتمل. تطيب أول ما تجتاز العقبة اللي بعدها — ما فيه شيء دائم.</p>
        {scars.map(x => <div class="row between small"><span>{STAT_INFO[x.stat].icon} {STAT_INFO[x.stat].name}</span><span class="muted">{x.day}</span></div>)}
      </Card>
      <Card>
        <h3>🏆 أرقامك</h3>
        {activeHabits(s).map(h => { const st = streakOf(s, h.id, today); return <div class="row between small"><span>{h.icon} {h.name}</span><span>الأطول: {ar(st.best)} {h.kind === 'quit' ? 'يوم' : 'أسبوع'}</span></div> })}
        <div class="row between small"><span>⚔️ رغبات قاومتها</span><b>{ar(s.wins.length)}</b></div>
      </Card>
    </div>
  )
}
