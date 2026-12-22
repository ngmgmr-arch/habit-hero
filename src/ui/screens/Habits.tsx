import { useState } from 'preact/hooks'
import type { GameState, Habit, StatId } from '../../core/types'
import { STAT_IDS, STAT_INFO, newId } from '../../core/defaults'
import { activeHabits } from '../../core/engine'
import { HabitIcon, HABIT_ICONS, Icon, Modal, Panel, STAT_ICON, ar, arTime } from '../bits'

export function Habits({ s, save, archive }: { s: GameState; save(h: Habit): void; archive(id: string): void }) {
  const [edit, setEdit] = useState<Habit | null>(null)
  return (
    <>
      <p class="muted">اضغط على أي عادة لتعديلها. الحد الأدنى يحمي سلسلتك في أيام التعب.</p>
      <Panel class="rows">{activeHabits(s).map(h => (
        <button class="line" key={h.id} onClick={() => setEdit({ ...h })}><HabitIcon e={h.icon} />
          <div><b>{h.name}</b><small>{h.kind === 'quit' ? 'كل يوم' : `${ar(h.weeklyTarget)} أيام بالأسبوع`}{h.reminderTime ? `، التذكير ${arTime(h.reminderTime)}` : ''}</small></div><Icon n={STAT_ICON[h.stat]} /></button>
      ))}</Panel>
      <button class="big" onClick={() => setEdit({ id: newId('h'), name: '', icon: '⭐', stat: 'knowledge', kind: 'build', weeklyTarget: 5, minimumLabel: '' })}>أضف عادة جديدة</button>
      {edit && <HabitForm h={edit} onClose={() => setEdit(null)} onSave={h => { save(h); setEdit(null) }}
        onArchive={s.habits.some(x => x.id === edit.id) && edit.kind !== 'quit' ? () => { archive(edit.id); setEdit(null) } : undefined} />}
    </>
  )
}

function HabitForm({ h, onClose, onSave, onArchive }: { h: Habit; onClose(): void; onSave(h: Habit): void; onArchive?: () => void }) {
  const [f, setF] = useState(h)
  const up = (p: Partial<Habit>) => setF({ ...f, ...p })
  return (
    <Modal onClose={onClose}>
      <h3>{h.name ? 'تعديل العادة' : 'عادة جديدة'}</h3>
      <label>الاسم<input value={f.name} onInput={e => up({ name: e.currentTarget.value })} /></label>
      <div class="field">الأيقونة<div class="icon-pick">{[...new Set([f.icon, ...HABIT_ICONS])].map(e => <button type="button" class={f.icon === e ? 'on' : ''} aria-pressed={f.icon === e} aria-label={`أيقونة ${e}`} onClick={() => up({ icon: e })}><HabitIcon e={e} /></button>)}</div></div>
      {f.kind === 'build' && <>
        <label>تغذّي صفة<select value={f.stat} disabled={!!h.name} onChange={e => up({ stat: e.currentTarget.value as StatId })}>
          {STAT_IDS.filter(x => x !== 'focus').map(id => <option value={id}>{STAT_INFO[id].name}</option>)}</select></label>
        <label>الهدف الأسبوعي (أيام)<input type="number" min={1} max={7} value={f.weeklyTarget} onInput={e => up({ weeklyTarget: Math.max(1, Math.min(7, Number(e.currentTarget.value) || 1)) })} /></label>
        <label>الحد الأدنى لأيام التعب<input value={f.minimumLabel} placeholder="مثلاً: صفحة واحدة" onInput={e => up({ minimumLabel: e.currentTarget.value })} /></label>
      </>}
      <label>وقت التذكير<input type="time" value={f.reminderTime || ''} onInput={e => up({ reminderTime: e.currentTarget.value || undefined })} /></label>
      <div class="row gap">
        <button class="big" disabled={!f.name.trim()} onClick={() => onSave({ ...f, name: f.name.trim() })}>حفظ</button>
        <button class="ghost" onClick={onClose}>إلغاء</button>
      </div>
      {onArchive && <button class="link danger" onClick={onArchive}>إيقاف هذه العادة (يبقى سجلها)</button>}
    </Modal>
  )
}
