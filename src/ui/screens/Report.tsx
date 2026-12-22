import { useState } from 'preact/hooks'
import type { GameState } from '../../core/types'
import { activeHabits, streakOf } from '../../core/engine'
import { dayLevel, monthGrid, weekReport } from '../../core/report'
import { HabitIcon, Icon, Panel, ar } from '../bits'
import { daysWord, weeks } from './Today'

const date = (d: string) => { const [y, m, n] = d.split('-').map(Number); return new Date(y, m - 1, n).toLocaleDateString('ar-SA-u-ca-gregory', { day: 'numeric', month: 'long' }) }
const LETTERS = ['سبت', 'أحد', 'اثن', 'ثلا', 'أرب', 'خمي', 'جمع']
const LEVEL = ['ما سجّلت شي', 'أقل من النصف', 'النصف أو أكثر', 'يوم كامل']

export function Report({ s, today, openReminders }: { s: GameState; today: string; openReminders(): void }) {
  const [off, setOff] = useState(0), g = monthGrid(today, off), r = weekReport(s, today)
  const title = new Date(g.year, g.month - 1, 1).toLocaleDateString('ar-SA-u-ca-gregory', { month: 'long', year: 'numeric' })
  return (
    <div class="screen report">
      <div class="title"><h1>تقريرك</h1></div>
      <Panel class="cal-panel">
        <div class="cal-head"><button onClick={() => setOff(off - 1)} aria-label="الشهر السابق">‹</button><h2>{title}</h2><button disabled={off >= 0} onClick={() => setOff(off + 1)} aria-label="الشهر التالي">›</button></div>
        <div class="cal">{LETTERS.map(l => <span>{l}</span>)}
          {g.days.map(d => { if (!d) return <i class="none" />; const l = dayLevel(s, d, today), n = Number(d.slice(8)); return <i class={`${l === null ? 'out' : `l${l}`} ${d === today ? 'now' : ''}`} aria-label={`${ar(n)}${l === null ? '' : `، ${LEVEL[l]}`}`}>{ar(n)}</i> })}</div>
        <div class="legend">{LEVEL.map((t, i) => <span><i class={`l${i}`} />{t}</span>)}</div>
      </Panel>
      {r ? <>
        <h2 class="sec">من {date(r.from)} إلى {date(r.to)}</h2>
        <Panel class="rows">
          <div class="line"><Icon n="walking-boot" /><div><b>أنجزت {ar(r.percent)}٪ من مهامك</b><small>{r.prevPercent === null ? `${daysWord(r.doneDays)} حسبت لك خطوة` : r.percent > r.prevPercent ? `أعلى من الأسبوع اللي قبله (${ar(r.prevPercent)}٪)` : r.percent < r.prevPercent ? `الأسبوع اللي قبله كان ${ar(r.prevPercent)}٪` : 'مثل الأسبوع اللي قبله'}</small></div></div>
          {r.improved && <div class="line"><Icon n="laurels" /><div><b>تحسنت في «{r.improved.name}»</b><small>{daysWord(r.improved.now)} بدل {r.improved.before ? daysWord(r.improved.before) : 'لا شي'}</small></div></div>}
          {r.weakDay && <div class="line"><Icon n="candle-flame" /><div><b>أضعف أيامك {r.weakDay}</b><small>على آخر أربعة أسابيع</small></div></div>}
        </Panel>
        <Panel class="coach"><Icon n="compass" /><p>{r.tip}</p></Panel>
      </> : <Panel class="coach"><Icon n="compass" /><p>أول تقرير أسبوعي يطلع لك يوم السبت بعد ما يكتمل أسبوعك. لين ذاك الوقت، لوّن تقويمك.</p></Panel>}
      <Panel class="remind"><div><h2>تذكيرات الجوال</h2><small>تنضاف لتقويم الآيفون وتنبهك كل يوم</small></div><button class="big" onClick={openReminders}>أضف للتقويم</button></Panel>
      <h2 class="sec">أرقامك</h2>
      <Panel class="rows">
        {activeHabits(s).map(h => { const b = streakOf(s, h.id, today).best; return <div class="line"><HabitIcon e={h.icon} /><div><b>{h.name}</b></div><span>{b ? `الأطول ${h.kind === 'quit' ? daysWord(b) : weeks(b)}` : 'ما بدأ بعد'}</span></div> })}
        <div class="line"><Icon n="crossed-swords" /><div><b>رغبات قاومتها</b></div><span>{ar(s.wins.length)}</span></div>
      </Panel>
    </div>
  )
}
