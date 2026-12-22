import { useState } from 'preact/hooks'
import type { Attire, GameState, GearSlot } from '../../core/types'
import { STAT_IDS, STAT_INFO } from '../../core/defaults'
import { levelOf, stageOf, STAGES } from '../../core/engine'
import { isHoly, tierOf } from '../../core/visuals'
import { regionOf, stepsOf } from '../../core/journey'
import { GEAR, SLOTS, goldOf, owns, type GearItem } from '../../core/gear'
import { AttirePicker, Bar, Icon, Modal, Panel, STAT_ICON, ar } from '../bits'
import type { IconName } from '../icons'

type Tab = 'power' | GearSlot
type A = { buy(id: string): void; equip(slot: GearSlot, id?: string): void; attire(v: Attire): void }
const NONE_ICON: Record<GearSlot, IconName> = { weapon: 'padlock', outfit: 'fur-shirt', head: 'person', cape: 'person', companion: 'person' }

export function HeroTab({ s, a }: { s: GameState; a: A }) {
  const [tab, setTab] = useState<Tab>('power'), [ask, setAsk] = useState<GearItem | null>(null)
  const painted = s.settings.appearance.hero === 'painted'
  const slot = SLOTS.find(x => x.id === tab), gold = goldOf(s)
  const tap = (g: GearItem) => owns(s, g.id) ? a.equip(g.slot, s.gear.equipped[g.slot] === g.id ? undefined : g.id) : setAsk(g)
  return (
    <div class="screen hero-tab">
      <div class="tabs" role="tablist">{([['power', 'القوة'], ...SLOTS.map(x => [x.id, x.name])] as Array<[Tab, string]>).map(([id, name]) => <button role="tab" aria-selected={tab === id} class={tab === id ? 'on' : ''} onClick={() => setTab(id)}>{name}</button>)}</div>
      {slot ? <>
        {slot.id === 'outfit' && painted && <AttirePicker s={s} onPick={a.attire} />}
        <div class="slots">
          <button class={`slot ${s.gear.equipped[slot.id] ? '' : 'on'}`} aria-pressed={!s.gear.equipped[slot.id]} onClick={() => a.equip(slot.id)}><Icon n={NONE_ICON[slot.id]} /><b>{slot.id === 'outfit' && painted && s.settings.appearance.attire !== 'game' ? 'الثوب' : slot.none}</b></button>
          {GEAR.filter(g => g.slot === slot.id).map(g => {
            const mine = owns(s, g.id), on = s.gear.equipped[slot.id] === g.id
            return <button class={`slot ${on ? 'on' : mine ? '' : 'locked'}`} aria-pressed={on} onClick={() => tap(g)}><Icon n={g.icon as IconName} /><b>{g.name}</b>
              <small>{on ? 'ملبوس' : mine ? 'البسه' : g.price ? <><Icon n="two-coins" /> {ar(g.price)}</> : `صندوق ${g.from}`}</small></button>
          })}
        </div>
        {(slot.id === 'weapon' || slot.id === 'companion') && isHoly(regionOf(stepsOf(s)).id) && <p class="muted">في مكة والمدينة ما يظهر السلاح ولا الرفيق احتراماً للمكان. يرجعون لك أول ما تكمل الطريق.</p>}
        <p class="muted">الذهب يجي من عاداتك فقط، والقطع النادرة من صناديق الرحلة.</p>
      </> : <Power s={s} />}
      {ask && <Modal onClose={() => setAsk(null)} label={ask.name}><div class="loot"><Icon n={ask.icon as IconName} class="huge" /><h2>{ask.name}</h2>
        {!ask.price ? <><p>هذي قطعة نادرة. تلقاها في صندوق {ask.from} لما توصل هناك في رحلتك.</p><button class="big" onClick={() => setAsk(null)}>تمام</button></>
          : gold >= ask.price ? <><p>السعر {ar(ask.price)} ذهبة. يبقى معك {ar(gold - ask.price)}.</p><button class="big" onClick={() => { a.buy(ask.id); setAsk(null) }}>اشترِ والبس</button><button class="link" onClick={() => setAsk(null)}>لاحقاً</button></>
            : <><p>باقي لك {ar(ask.price - gold)} ذهبة. كل عادة كاملة تعطيك ١٠.</p><button class="big" onClick={() => setAsk(null)}>تمام</button></>}
      </div></Modal>}
    </div>
  )
}

const TIERS = ['بداية', 'صاعد', 'ثابت', 'متمكّن', 'أسطوري']
function Radar({ s }: { s: GameState }) {
  const R = 86, c = 120, n = STAT_IDS.length
  const pt = (i: number, r: number) => { const a = -Math.PI / 2 + (i / n) * Math.PI * 2; return [c + Math.cos(a) * r, c + Math.sin(a) * r] }
  const poly = STAT_IDS.map((id, i) => pt(i, 8 + Math.min(1, s.stats[id].value / 100) * (R - 8)).join(',')).join(' ')
  return (
    <svg viewBox="0 0 240 226" class="radar" role="img" aria-label="مخطط نقاط القوة">
      {[0.25, 0.5, 0.75, 1].map(k => <polygon points={STAT_IDS.map((_, i) => pt(i, R * k).join(',')).join(' ')} class="grid" />)}
      {STAT_IDS.map((_, i) => { const [x, y] = pt(i, R); return <line x1={c} y1={c} x2={x} y2={y} class="grid" /> })}
      <polygon points={poly} class="area" />
      {STAT_IDS.map((id, i) => { const [x, y] = pt(i, R + 17); return <svg x={x - 12} y={y - 12} width="24" height="24" style={{ color: STAT_INFO[id].color }}><Icon n={STAT_ICON[id]} /></svg> })}
    </svg>
  )
}

function Power({ s }: { s: GameState }) {
  const lv = levelOf(s.xp), stage = stageOf(lv), scars = s.scars.filter(x => !x.healed)
  return <>
    <Panel><h2>نقاط القوة</h2><Radar s={s} />
      {STAT_IDS.map(id => <div class="stat" key={id}><Icon n={STAT_ICON[id]} /><div><div class="row between"><b>{STAT_INFO[id].name}</b><small>{TIERS[tierOf(s.stats[id].value)]}، {ar(s.stats[id].value)}</small></div><Bar value={s.stats[id].value} max={100} color={STAT_INFO[id].color} /></div></div>)}
    </Panel>
    <Panel><h2>المراحل</h2><ol class="ladder">{STAGES.map(st => <li class={st.id === stage.id ? 'now' : lv >= st.from ? 'past' : ''}><b>{st.name}</b><small>مستوى {ar(st.from)}</small></li>)}</ol></Panel>
    <Panel><h2>الأوسمة</h2>{s.badges.length ? <div class="badges">{[...s.badges].reverse().map(b => <div class="badge"><Icon n="medal" /><div><b>{b.title}</b><small>{STAT_INFO[b.stat].name}</small></div></div>)}</div> : <p class="muted">اجتز أول عقبة وتحصل على أول وسام.</p>}</Panel>
    {scars.length > 0 && <Panel><h2>الندبات</h2><p class="muted">الندبة أثر عقبة ما اكتملت. تطيب أول ما تجتاز العقبة اللي بعدها.</p>{scars.map(x => <div class="line"><Icon n="sticking-plaster" /><div><b>{STAT_INFO[x.stat].name}</b></div></div>)}</Panel>}
  </>
}
