import { useEffect, useState } from 'preact/hooks'
import type { GameState, LogValue } from '../../core/types'
import { Modal } from '../bits'
import { SKINS } from '../screens/Settings'

export function Emergency({ s, onWin, onClose }: { s: GameState; onWin(): void; onClose(): void }) {
  const [left, setLeft] = useState(600)
  // based on wall time so a locked/backgrounded phone still counts down correctly
  useEffect(() => { const end = Date.now() + 600_000; const t = setInterval(() => setLeft(Math.max(0, Math.ceil((end - Date.now()) / 1000))), 500); return () => clearInterval(t) }, [])
  const mm = String(Math.floor(left / 60)).padStart(2, '0'), ss = String(left % 60).padStart(2, '0')
  return (
    <Modal>
      <div class="emergency">
        <h2>لحظة ثبات 🛡️</h2>
        <p class="muted">الرغبة موجة. تعلو ثم تنزل. اصمد معها هالدقائق.</p>
        <div class="timer" style={{ '--p': `${(1 - left / 600) * 100}%` } as Record<string, string>}><span>{mm}:{ss}</span></div>
        {s.settings.reason && <blockquote>«{s.settings.reason}»</blockquote>}
        <b>سوّ واحد الحين:</b>
        <ul class="actions">{s.settings.emergencyActions.map(x => <li>{x}</li>)}</ul>
        <button class="big" disabled={left > 0} onClick={() => { onWin(); onClose() }}>{left > 0 ? 'اصمد حتى ينتهي المؤقت…' : 'صمدت ✓ (+٥ ⚡ +٢ 🎯)'}</button>
        <button class="link" onClick={onClose}>إغلاق</button>
      </div>
    </Modal>
  )
}

export function Slip({ s, onSave, onClose }: { s: GameState; onSave(i: { trigger?: string; nextStep?: string }): void; onClose(): void }) {
  const [trigger, setTrigger] = useState<string>()
  const [other, setOther] = useState('')
  const [step, setStep] = useState('')
  return (
    <Modal onClose={onClose}>
      <h3>صار وصار. المهم الخطوة الجاية 🤝</h3>
      <p class="muted small">مستواك وأوسمتك وأطول سلسلة لك باقية كما هي. يبدأ عدّاد الحصن من جديد، وتنفتح لك عقبة رجوع سهلة (٣ أيام).</p>
      <b>وش اللي صار قبلها؟</b>
      <div class="chips">{s.settings.triggers.map(t => <button class={`chip ${trigger === t ? 'on' : ''}`} onClick={() => setTrigger(t)}>{t}</button>)}</div>
      <input placeholder="شيء ثاني..." value={other} onInput={e => { setOther(e.currentTarget.value); setTrigger(undefined) }} />
      <label>خطوة وحدة لبكرة<input value={step} placeholder="مثلاً: الجوال خارج الغرفة الساعة ١١" onInput={e => setStep(e.currentTarget.value)} /></label>
      <button class="big" onClick={() => { onSave({ trigger: trigger || other.trim() || undefined, nextStep: step.trim() || undefined }); onClose() }}>سجّل وابدأ من جديد</button>
      <button class="link" onClick={onClose}>إلغاء</button>
    </Modal>
  )
}

export function Yesterday({ s, ids, onAnswer, onClose }: { s: GameState; ids: string[]; onAnswer(id: string, v: LogValue): void; onClose(): void }) {
  const habits = ids.map(id => s.habits.find(h => h.id === id)!).filter(Boolean)
  return (
    <Modal onClose={onClose}>
      <h3>أمس 🌙</h3>
      <p class="muted small">ما سجّلت هذي أمس. وش صار؟</p>
      {habits.map(h => (
        <div class="y-row">
          <b>{h.icon} {h.name}</b>
          <div class="row gap">
            {h.kind === 'quit' ? <>
              <button class="chip" onClick={() => onAnswer(h.id, 'held')}>صمدت</button>
              <button class="chip" onClick={() => onAnswer(h.id, 'slip')}>زلّيت</button>
            </> : <>
              <button class="chip" onClick={() => onAnswer(h.id, 'full')}>سويتها</button>
              {h.minimumLabel && <button class="chip" onClick={() => onAnswer(h.id, 'min')}>الحد الأدنى</button>}
            </>}
            <button class="chip muted" onClick={() => onAnswer(h.id, 'unknown')}>ما أذكر</button>
          </div>
        </div>
      ))}
      <button class="link" onClick={onClose}>لاحقاً</button>
    </Modal>
  )
}

export function Welcome({ onChoose }: { onChoose(c: 'resume' | 'return'): void }) {
  return (
    <Modal>
      <h2>أهلاً بعودتك! 🌅</h2>
      <p>غيابك ما مسح شيء: مستواك وأوسمتك باقية، والعقبات تجمّدت تنتظرك. هذي بداية جديدة.</p>
      <button class="big" onClick={() => onChoose('return')}>ابدأ بعقبات أسهل (أنصح فيها)</button>
      <button class="ghost" onClick={() => onChoose('resume')}>أكمل عقباتي من حيث وقفت</button>
    </Modal>
  )
}

export function InstallHelp({ onClose }: { onClose(): void }) {
  return (
    <Modal onClose={onClose}>
      <h3>أضف الموقع للشاشة الرئيسية 📲</h3>
      <ol>
        <li>افتح الموقع في <b>Safari</b>.</li>
        <li>اضغط زر المشاركة <b>⬆️</b> تحت.</li>
        <li>اختر <b>"إضافة إلى الشاشة الرئيسية"</b>.</li>
        <li>افتح التطبيق من أيقونته، وفعّل التذكيرات من الإعدادات.</li>
      </ol>
      <button class="big" onClick={onClose}>تمام</button>
    </Modal>
  )
}

export function Onboarding({ s, onDone }: { s: GameState; onDone(p: Partial<GameState['settings']>): void }) {
  const [step, setStep] = useState(0)
  const [reason, setReason] = useState(s.settings.reason)
  const [skin, setSkin] = useState(s.settings.appearance.skin)
  return (
    <Modal>
      {step === 0 && <>
        <h2>أهلاً يا بطل ⚔️</h2>
        <p>هذي شخصيتك. كل عادة تسويها تقوّي صفة فيها، وتشوف التغيير بعينك: العضلات، والنور، والكتب حولك.</p>
        <p class="muted small">ثلاث قواعد: سجّل بضغطة · الحد الأدنى يحمي السلسلة · الزلة ما تمسح شيء.</p>
        <button class="big" onClick={() => setStep(1)}>يلا نبدأ</button>
      </>}
      {step === 1 && <>
        <h3>اختر لون البشرة</h3>
        <div class="row gap">{SKINS.map(c => <button class={`swatch ${skin === c ? 'on' : ''}`} style={{ background: c }} onClick={() => setSkin(c)} />)}</div>
        <button class="big" onClick={() => setStep(2)}>التالي</button>
      </>}
      {step === 2 && <>
        <h3>ليش تبي تتغير؟</h3>
        <p class="muted small">اكتب سببك بكلامك. يظهر لك في لحظات الضعف فقط.</p>
        <textarea rows={3} value={reason} onInput={e => setReason(e.currentTarget.value)} placeholder="أبي أكون أقرب لله، وأقوى، وأركز في حياتي..." />
        <button class="big" onClick={() => onDone({ reason, appearance: { ...s.settings.appearance, skin }, onboarded: true })}>ابدأ الرحلة</button>
      </>}
    </Modal>
  )
}
