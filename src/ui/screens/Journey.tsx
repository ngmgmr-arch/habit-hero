import { useLayoutEffect, useRef, useState } from 'preact/hooks'
import type { GameState } from '../../core/types'
import { REGIONS, chestsFor, nextStop, readyChests, regionOf, stepsOf, type Chest, type RegionId } from '../../core/journey'
import { gearItem } from '../../core/gear'
import { ICONS, type IconName } from '../icons'
import { ar, Icon, Modal, Panel } from '../bits'
import { daysWord } from './Today'

const NODES: Record<RegionId, { x: number; y: number; icon: IconName }> = {
  camp: { x: 88, y: 620, icon: 'camping-tent' }, village: { x: 302, y: 528, icon: 'medieval-village-01' }, forest: { x: 96, y: 392, icon: 'pine-tree' },
  mountain: { x: 300, y: 256, icon: 'mountain-cave' }, castle: { x: 192, y: 112, icon: 'castle' },
}
const PTS = [[88, 620], [205, 600], [302, 528], [215, 462], [96, 392], [190, 322], [300, 256], [262, 176], [192, 112]]
const PATH = PTS.slice(0, -1).reduce((d, p, i) => { const a = PTS[i - 1] ?? p, n = PTS[i + 1], b = PTS[i + 2] ?? n; return `${d}C${p[0] + (n[0] - a[0]) / 6} ${p[1] + (n[1] - a[1]) / 6} ${n[0] - (b[0] - p[0]) / 6} ${n[1] - (b[1] - p[1]) / 6} ${n[0]} ${n[1]}` }, `M${PTS[0].join(' ')}`)
const Tree = ({ x, y, k = 1, c = '#31503d' }: { x: number; y: number; k?: number; c?: string }) => <g transform={`translate(${x} ${y}) scale(${k})`}><path d="M0-34 13-12H6L16 6H-16L-6-12H-13Z" fill={c} /><rect x="-2.500" y="6" width="5" height="7" fill="#3b2c1c" /></g>
const Peak = ({ x, y, k }: { x: number; y: number; k: number }) => <g transform={`translate(${x} ${y}) scale(${k})`}><path d="M-60 40 0-50 60 40Z" fill="#3a4d55" /><path d="M0-50 60 40H10L-6 0 8-14Z" fill="#2a3a41" /><path d="M0-50-17-24-7-29 0-19 9-28 17-24Z" fill="#e3e8e4" /></g>

function Map({ steps }: { steps: number }) {
  const line = useRef<SVGPathElement>(null), [at, setAt] = useState({ x: 88, y: 620, len: 0, total: 1 })
  useLayoutEffect(() => {
    const p = line.current!, total = p.getTotalLength()
    const samples = Array.from({ length: 201 }, (_, i) => ({ l: total * i / 200, p: p.getPointAtLength(total * i / 200) }))
    const where = (id: RegionId) => samples.reduce((b, q) => (Math.hypot(q.p.x - NODES[id].x, q.p.y - NODES[id].y) < Math.hypot(b.p.x - NODES[id].x, b.p.y - NODES[id].y) ? q : b)).l
    const i = REGIONS.reduce((n, r, k) => (steps >= r.at ? k : n), 0), r = REGIONS[i], n = REGIONS[i + 1]
    const len = n ? where(r.id) + (where(n.id) - where(r.id)) * (steps - r.at) / (n.at - r.at) : total
    const q = p.getPointAtLength(len); setAt({ x: q.x, y: q.y, len, total })
  }, [steps])
  const here = regionOf(steps).id
  return (
    <svg class="map" viewBox="0 0 390 690" role="img" aria-label={`خريطة الرحلة. أنت الآن بعد ${ar(steps)} خطوة`}>
      <rect width="390" height="690" fill="#1c2836" />
      {[[40, 60], [330, 40], [280, 90], [70, 130], [350, 150], [120, 30]].map(([x, y]) => <circle cx={x} cy={y} r="1.500" fill="#dfe5df" opacity=".6" />)}
      <path d="M0 205Q130 165 260 205T390 185V400H0Z" fill="#26363f" /><Peak x={62} y={262} k={1.05} /><Peak x={352} y={218} k={.8} /><Peak x={132} y={232} k={.7} />
      <path d="M0 330Q140 290 250 325T390 305V560H0Z" fill="#21392e" /><path d="M0 500Q120 455 220 490T390 460V690H0Z" fill="#2d3f2c" />
      {[[30, 372, 1], [168, 372, .9], [206, 395, 1], [245, 372, 1.1], [330, 372, 1.1], [362, 400, .9], [32, 440, 1], [150, 452, .8], [350, 440, .8], [285, 420, .9]].map(([x, y, k]) => <Tree x={x} y={y} k={k} />)}
      {[[30, 560, .9], [355, 610, .9], [250, 640, .8], [180, 660, .7], [330, 660, .8]].map(([x, y, k]) => <Tree x={x} y={y} k={k} c="#4b683c" />)}
      <path d={PATH} fill="none" stroke="#0e1516" stroke-width="13" stroke-linecap="round" />
      <path ref={line} d={PATH} fill="none" stroke="#66654d" stroke-width="6" stroke-dasharray="2 13" stroke-linecap="round" />
      <path d={PATH} fill="none" stroke="#d3a853" stroke-width="7" stroke-linecap="round" stroke-dasharray={`${at.len} ${at.total + 20}`} opacity={at.len ? 1 : 0} />
      {REGIONS.map(r => {
        const n = NODES[r.id], st = r.id === here ? 'here' : steps >= r.at ? 'past' : 'far'
        return <g class={`node ${st}`} transform={`translate(${n.x} ${n.y})`}><circle r="27" />
          <svg x="-17" y="-17" width="34" height="34" viewBox="0 0 512 512" dangerouslySetInnerHTML={{ __html: ICONS[n.icon] }} />
          <text y="47" text-anchor="middle">{r.name}</text></g>
      })}
      {!REGIONS.some(r => r.at === steps) && steps < 90 && <g class="me" transform={`translate(${at.x} ${at.y})`}><circle r="17" /><svg x="-12" y="-12" width="24" height="24" viewBox="0 0 512 512" dangerouslySetInnerHTML={{ __html: ICONS['walking-boot'] }} /></g>}
    </svg>
  )
}

export function Journey({ s, openChest }: { s: GameState; openChest(id: string): void }) {
  const steps = stepsOf(s), next = nextStop(steps), ready = readyChests(s), [got, setGot] = useState<Chest | null>(null)
  const list = chestsFor(steps).filter(c => c.at <= next.at)
  return (
    <div class="screen journey">
      <div class="title"><h1>الطريق إلى {next.name}</h1><p>{steps ? `مشيت ${daysWord(steps)}. ` : ''}باقي {daysWord(next.left)} وتوصل، وهناك صندوق ينتظرك.</p></div>
      {ready.map(c => <button class="big chest-open" onClick={() => { openChest(c.id); setGot(c) }}><Icon n="locked-chest" /> افتح {c.name}</button>)}
      <div class="map-frame"><Map steps={steps} /></div>
      <p class="muted">كل يوم تنجز فيه نصف مهامك تتقدم خطوة. ما ترجع للوراء أبداً، حتى لو انقطعت أو زلّيت.</p>
      <Panel class="rows">
        {list.map(c => { const opened = s.journey.opened.includes(c.id); return (
          <div class={`line ${opened ? 'dim' : ''}`}><Icon n={opened ? 'open-treasure-chest' : 'locked-chest'} />
            <div><b>{c.name}</b><small>{c.items.map(i => gearItem(i)?.name).concat(`${ar(c.gold)} ذهبة`).join('، ')}</small></div>
            <span>{opened ? 'فتحته' : c.at <= steps ? 'جاهز' : `باقي ${daysWord(c.at - steps)}`}</span></div>) })}
      </Panel>
      {got && <Modal onClose={() => setGot(null)} label={got.name}><div class="loot"><Icon n="open-treasure-chest" class="huge" /><h2>{got.name}</h2>
        <ul>{got.items.map(i => { const g = gearItem(i); return g && <li><Icon n={g.icon as IconName} /> {g.name}</li> })}<li><Icon n="two-coins" /> {ar(got.gold)} ذهبة</li></ul>
        <p class="muted">{got.items.length ? 'تلقى غنيمتك في صفحة البطل، البسها من هناك.' : 'ذهبك زاد. كمّل الطريق.'}</p><button class="big" onClick={() => setGot(null)}>تمام</button></div></Modal>}
    </div>
  )
}
