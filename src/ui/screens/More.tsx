import { useState } from 'preact/hooks'
import type { GameState } from '../../core/types'
import { exportJson } from '../../core/storage'
import { Habits } from './Habits'
import type { Habit } from '../../core/types'
import { Panel } from '../bits'
import { enablePush, pushConfigured, pushSupported } from '../../push/client'

export const SKINS = ['#f1c9a5', '#d9a77c', '#c68c5a', '#9a6440', '#6b4428']
type A = { settings(p: Partial<GameState['settings']>): void; importText(t: string): void; openInstall(): void; openReminders(): void; saveHabit(h: Habit): void; archive(id: string): void }

const ListEdit = ({ items, onChange, placeholder }: { items: string[]; onChange(x: string[]): void; placeholder: string }) => {
  const [v, setV] = useState('')
  return (
    <div>
      {items.map((t, i) => <div class="row between li"><span>{t}</span><button class="link danger" onClick={() => onChange(items.filter((_, j) => j !== i))}>حذف</button></div>)}
      <div class="row gap"><input value={v} placeholder={placeholder} onInput={e => setV(e.currentTarget.value)} />
        <button class="ghost" onClick={() => { if (v.trim()) { onChange([...items, v.trim()]); setV('') } }}>إضافة</button></div>
    </div>
  )
}

function Choice<T extends string>({ label, value, options, onPick }: { label: string; value: T; options: Array<[T, string]>; onPick(v: T): void }) {
  return <div class="choice" role="group" aria-label={label}><b class="small">{label}</b><div class="tabs">{options.map(([id, name]) => <button aria-pressed={value === id} class={value === id ? 'on' : ''} onClick={() => onPick(id)}>{name}</button>)}</div></div>
}

export function More({ s, a }: { s: GameState; a: A }) {
  const st = s.settings
  const look = st.appearance, setLook = (p: Partial<typeof look>) => a.settings({ appearance: { ...look, ...p } })
  const [msg, setMsg] = useState('')
  const download = () => {
    const blob = new Blob([exportJson(s)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const el = document.createElement('a'); el.href = url; el.download = `habit-hero-${new Date().toISOString().slice(0, 10)}.json`; el.click()
    URL.revokeObjectURL(url)
  }
  const upload = (f?: File) => { f?.text().then(t => {
    if (!confirm('الاسترجاع يستبدل بياناتك الحالية بالنسخة. نحفظ نسخة من الحالية احتياطاً. تكمل؟')) return
    try { a.importText(t); setMsg('✓ تم استرجاع النسخة') } catch (e) { setMsg(String((e as Error).message)) } }) }
  return (
    <div class="screen more">
      <div class="title"><h1>عاداتك</h1></div>
      <Habits s={s} save={a.saveHabit} archive={a.archive} />
      <h2 class="sec">الإعدادات</h2>
      <Panel>
        <h3>مظهر الشخصية</h3>
        <Choice label="الشخصية" value={look.hero ?? 'anime'} options={[['anime', 'بطل أنمي'], ['painted', 'مرسوم بالثوب']]} onPick={hero => setLook(hero === 'painted' && !look.hero ? { hero, skin: SKINS[1] } : { hero })} />
        {look.hero === 'painted' && <>
          <Choice label="اللبس" value={look.attire ?? 'thobe'} options={[['thobe', 'ثوب وشماغ'], ['game', 'زي مرحلتي']]} onPick={attire => setLook({ attire })} />
          <Choice label="النظارة" value={look.glasses ? 'on' : 'off'} options={[['off', 'بدون'], ['on', 'نظارة']]} onPick={g => setLook({ glasses: g === 'on' })} />
        </>}
        <b class="small">لون البشرة</b>
        <div class="row gap">{SKINS.map(c => <button class={`swatch ${st.appearance.skin === c ? 'on' : ''}`} style={{ background: c }} aria-label="لون البشرة" onClick={() => setLook({ skin: c })} />)}</div>
      </Panel>
      <Panel>
        <h3>التذكيرات</h3>
        <button class="big" onClick={a.openReminders}>أضف مواعيدي لتقويم الآيفون</button>
        <label>موعد مراجعة اليوم<input type="time" value={st.lastChanceTime} onInput={e => a.settings({ lastChanceTime: e.currentTarget.value })} /></label>
        {!pushConfigured() ? null : pushSupported() ? <>
          <button class="ghost" onClick={async () => { const m = await enablePush(s); setMsg(m); if (m.startsWith('✅')) a.settings({ notifications: true }) }}>{st.notifications ? 'تحديث الإشعارات الذكية' : 'فعّل الإشعارات الذكية'}</button>
        </> : <><p class="muted">التذكيرات تشتغل بعد إضافة الموقع للشاشة الرئيسية.</p><button class="ghost" onClick={a.openInstall}>كيف أضيفه؟</button></>}
        <button class="ghost" onClick={a.openInstall}>كيف أضيف التطبيق للشاشة الرئيسية؟</button>
        {msg && <p class="note">{msg}</p>}
      </Panel>
      <Panel>
        <h3>بداية اليوم</h3>
        <label>اليوم يبدأ الساعة<select value={st.dayStartHour} onChange={e => a.settings({ dayStartHour: Number(e.currentTarget.value) })}>
          {[0, 1, 2, 3, 4, 5].map(h => <option value={h}>{h === 0 ? 'منتصف الليل' : `${h.toLocaleString('ar-SA')} فجراً`}</option>)}</select></label>
        <p class="muted small">إذا تسهر، خلّها ٤ فجراً عشان الوتر بعد ١٢ يُحسب لنفس اليوم.</p>
      </Panel>
      <Panel>
        <h3>الحصن</h3>
        <label>سببك الشخصي (يظهر لك وقت الرغبة)<textarea rows={3} value={st.reason} placeholder="ليش تبي تترك؟ اكتبها بكلامك." onInput={e => a.settings({ reason: e.currentTarget.value })} /></label>
        <b class="small">أفعال بديلة سريعة</b>
        <ListEdit items={st.emergencyActions} onChange={x => a.settings({ emergencyActions: x })} placeholder="فعل جديد" />
        <b class="small">محفزاتك</b>
        <ListEdit items={st.triggers} onChange={x => a.settings({ triggers: x })} placeholder="محفّز جديد" />
      </Panel>
      <Panel>
        <h3>النسخة الاحتياطية</h3>
        <p class="muted small">بياناتك محفوظة على جوالك فقط. خذ نسخة كل فترة.</p>
        <div class="row gap"><button class="ghost" onClick={download}>تنزيل نسخة</button>
          <label class="ghost file">استرجاع نسخة<input type="file" accept="application/json,.json" onChange={e => upload(e.currentTarget.files?.[0])} /></label></div>
      </Panel>
      <p class="muted small center">الشخصية: VRoid (CC0). العالم: Quaternius (CC0). الأيقونات: Lorc وDelapouite وآخرون، game-icons.net (CC BY 3.0)</p>
    </div>
  )
}
