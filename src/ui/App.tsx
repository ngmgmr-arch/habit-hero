import { useEffect, useState } from 'preact/hooks'
import { useGame } from './store'
import { HeroView } from './HeroView'
import { Hud } from './Hud'
import { Icon } from './bits'
import type { IconName } from './icons'
import { Today } from './screens/Today'
import { Journey } from './screens/Journey'
import { HeroTab } from './screens/HeroTab'
import { Report } from './screens/Report'
import { More } from './screens/More'
import { Emergency, Slip, Yesterday, Welcome, InstallHelp, Onboarding, Reminders } from './dialogs/Dialogs'
import { regionOf, stepsOf } from '../core/journey'
import { yesterdayQuestions } from '../core/rollover'

type Tab = 'today' | 'journey' | 'hero' | 'report' | 'more'
const TABS: Array<[Tab, IconName, string]> = [['today', 'camping-tent', 'اليوم'], ['journey', 'treasure-map', 'الرحلة'], ['hero', 'battle-gear', 'البطل'], ['report', 'calendar', 'التقرير'], ['more', 'cog', 'المزيد']]

export function App() {
  const { s, today, actions: a, fx, clearFx } = useGame()
  const [tab, setTab] = useState<Tab>('today')
  const [dlg, setDlg] = useState<null | 'emergency' | 'slip' | 'install' | 'reminders'>(null)
  const [ySkip, setYSkip] = useState(() => sessionStorage.getItem('y-skip') === today)
  const yq = s.settings.onboarded && !s.welcomePending && !ySkip ? yesterdayQuestions(s, today) : []
  const go = (t: Tab) => { setTab(t); scrollTo(0, 0) }
  const big = fx && (fx.kind === 'evolve' || fx.kind === 'region')

  useEffect(() => { if (fx && fx.kind !== 'celebrate') { const t = setTimeout(clearFx, big ? 4200 : 3200); return () => clearTimeout(t) } }, [fx?.at])

  return (
    <div class={`app on-${tab}`}>
      <div class="stage-wrap" style={{ display: tab === 'today' || tab === 'hero' ? undefined : 'none' }}>
        <HeroView s={s} fx={fx} view={tab === 'hero' ? 'gear' : 'today'} />
        <Hud s={s} onGold={() => go('hero')} />
        <span class="city">{regionOf(stepsOf(s)).name}</span>
        {tab === 'today' && <button class="fab" onClick={() => setDlg('emergency')} aria-label="لحظة ثبات"><Icon n="shield" /></button>}
      </div>
      <main>
        {tab === 'today' && <Today s={s} today={today} a={{ log: a.log, openSlip: () => setDlg('slip'), openEmergency: () => setDlg('emergency'), goJourney: () => go('journey') }} />}
        {tab === 'journey' && <Journey s={s} openChest={a.openChest} />}
        {tab === 'hero' && <HeroTab s={s} a={{ buy: a.buy, equip: a.equip, attire: a.attire }} />}
        {tab === 'report' && <Report s={s} today={today} openReminders={() => setDlg('reminders')} />}
        {tab === 'more' && <More s={s} a={{ settings: a.settings, attire: a.attire, importText: a.importText, openInstall: () => setDlg('install'), openReminders: () => setDlg('reminders'), saveHabit: a.saveHabit, archive: a.archive }} />}
      </main>
      <nav class="nav">{TABS.map(([id, ico, name]) => <button class={tab === id ? 'on' : ''} aria-current={tab === id ? 'page' : undefined} onClick={() => go(id)}><Icon n={ico} />{name}</button>)}</nav>

      <div aria-live="polite">
        {fx?.text && (big ? <button class={`moment ${fx.kind}`} onClick={clearFx}><Icon n={fx.kind === 'evolve' ? 'upgrade' : 'treasure-map'} /><strong>{fx.text}</strong><small>{fx.kind === 'evolve' ? s.gear.equipped.outfit ? 'زي المرحلة الجديدة صار متاح لك' : 'زيّك الجديد عليك الحين' : 'صندوقك ينتظرك في صفحة الرحلة'}</small></button>
          : <div class="toast"><Icon n={fx.kind === 'badge' ? 'medal' : 'upgrade'} /> {fx.text}</div>)}
      </div>

      {!s.settings.onboarded && <Onboarding s={s} onDone={p => a.settings(p)} />}
      {s.settings.onboarded && s.welcomePending && <Welcome onChoose={a.resume} />}
      {yq.length > 0 && !dlg && <Yesterday s={s} ids={yq} onAnswer={a.answerYesterday} onClose={() => { sessionStorage.setItem('y-skip', today); setYSkip(true) }} />}
      {dlg === 'emergency' && <Emergency s={s} onWin={a.win} onClose={() => setDlg(null)} />}
      {dlg === 'slip' && <Slip s={s} onSave={a.slip} onClose={() => setDlg(null)} />}
      {dlg === 'install' && <InstallHelp onClose={() => setDlg(null)} />}
      {dlg === 'reminders' && <Reminders s={s} today={today} onClose={() => setDlg(null)} />}
    </div>
  )
}
