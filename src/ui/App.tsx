import { useEffect, useState } from 'preact/hooks'
import { useGame } from './store'
import { HeroView } from './HeroView'
import { Today } from './screens/Today'
import { HeroScreen } from './screens/HeroScreen'
import { Habits } from './screens/Habits'
import { Settings } from './screens/Settings'
import { Emergency, Slip, Yesterday, Welcome, InstallHelp, Onboarding } from './dialogs/Dialogs'
import { yesterdayQuestions } from '../core/rollover'

type Tab = 'today' | 'hero' | 'habits' | 'settings'
const TABS: Array<[Tab, string, string]> = [['today', '✅', 'اليوم'], ['hero', '🧍', 'الشخصية'], ['habits', '📋', 'العادات'], ['settings', '⚙️', 'الإعدادات']]

export function App() {
  const { s, today, actions: a, fx, clearFx } = useGame()
  const [tab, setTab] = useState<Tab>('today')
  const [dlg, setDlg] = useState<null | 'emergency' | 'slip' | 'install'>(null)
  const [ySkip, setYSkip] = useState(() => sessionStorage.getItem('y-skip') === today)
  const yq = s.settings.onboarded && !s.welcomePending && !ySkip ? yesterdayQuestions(s, today) : []

  useEffect(() => { if (fx && fx.kind !== 'celebrate') { const t = setTimeout(clearFx, 3200); return () => clearTimeout(t) } }, [fx?.at])

  return (
    <div class="app">
      {<div class="hero-wrap" style={{ display: tab === 'today' || tab === 'hero' ? 'block' : 'none' }}>
        <HeroView s={s} fx={fx} compact={tab === 'today'} />
        <button class="fab" onClick={() => setDlg('emergency')} aria-label="لحظة ثبات">🛡️</button>
      </div>}
      {fx && fx.text && <div class={`toast ${fx.kind}`}>{fx.kind === 'evolve' ? '✨ ' : fx.kind === 'badge' ? '🏅 ' : '⬆️ '}{fx.text}</div>}
      <main>
        {tab === 'today' && <Today s={s} today={today} a={{ log: a.log, openSlip: () => setDlg('slip'), openEmergency: () => setDlg('emergency') }} />}
        {tab === 'hero' && <HeroScreen s={s} today={today} />}
        {tab === 'habits' && <Habits s={s} save={a.saveHabit} archive={a.archive} />}
        {tab === 'settings' && <Settings s={s} a={{ settings: a.settings, importText: a.importText, openInstall: () => setDlg('install') }} />}
      </main>
      <nav class="tabs">{TABS.map(([id, ico, name]) => <button class={tab === id ? 'on' : ''} onClick={() => { setTab(id); scrollTo(0, 0) }}><span>{ico}</span>{name}</button>)}</nav>

      {!s.settings.onboarded && <Onboarding s={s} onDone={p => a.settings(p)} />}
      {s.settings.onboarded && s.welcomePending && <Welcome onChoose={a.resume} />}
      {yq.length > 0 && !dlg && <Yesterday s={s} ids={yq} onAnswer={a.answerYesterday} onClose={() => { sessionStorage.setItem('y-skip', today); setYSkip(true) }} />}
      {dlg === 'emergency' && <Emergency s={s} onWin={a.win} onClose={() => setDlg(null)} />}
      {dlg === 'slip' && <Slip s={s} onSave={a.slip} onClose={() => setDlg(null)} />}
      {dlg === 'install' && <InstallHelp onClose={() => setDlg(null)} />}
    </div>
  )
}
