import { useLayoutEffect, useRef, useState } from 'preact/hooks'
import type { GameState } from '../../core/types'
import { REGIONS, chestsFor, nextStop, readyChests, regionOf, stepsOf, type Chest, type RegionId } from '../../core/journey'
import { gearItem } from '../../core/gear'
import { ICONS, type IconName } from '../icons'
import { AROUND, KSA } from '../ksa'
import { ar, Icon, Modal, Panel } from '../bits'
import { daysWord } from './Today'

/** Real positions on the map; Jeddah and Makkah are nudged apart so both can be read. */
const NODES: Record<RegionId, { x: number; y: number }> = {
  buraydah: { x: 217, y: 171 }, riyadh: { x: 275, y: 211 }, khobar: { x: 346, y: 172 }, abha: { x: 187, y: 362 },
  jeddah: { x: 113, y: 288 }, makkah: { x: 163, y: 266 }, madinah: { x: 124, y: 208 }, alula: { x: 86, y: 146 },
}
/** One small silhouette per city, in a 32-unit box. */
const SIGHTS: Record<RegionId, string> = {
  buraydah: 'M16 2a8.500 8.500 0 0 1 4 16l-1 6 3 5H10l3-5-1-6a8.500 8.500 0 0 1 4-16ZM8.500 11.500v1.600h15v-1.600Z',
  riyadh: 'M9 2C7 12 8 22 11 30h10c3-8 4-18 2-28ZM11.300 4.500h9.400C20 11 18.500 15 16 15s-4-4-4.700-10.500Z',
  khobar: 'M1 17h30v3H1ZM4 20h3v9H4ZM11 20h3v9h-3ZM18 20h3v9h-3ZM25 20h3v9h-3ZM3 17Q16 3 29 17h-3Q16 7 6 17Z',
  abha: 'M1 28 11 7l6 11 4-6 10 16ZM11 7l-3.500 7.500L11 13l2.600 2Z',
  jeddah: 'M7 27h18v3H7ZM14.600 26 15 5q1-4 2 0l.4 21ZM18 6q8 5 6.500 18h-1.600Q23 13 17.800 9ZM14 6q-8 5-6.500 18h1.600Q9 13 14.200 9Z',
  makkah: 'M4 19h5v11H4ZM23 19h5v11h-5ZM11 15h10v15H11ZM10 6h12v9H10ZM16 7.500a3 3 0 1 0 0 6 3 3 0 0 0 0-6ZM13 5.500 16 0l3 5.500Z',
  madinah: 'M15.300 1h1.400v4h-1.400ZM7 18C6 10 12 8 16 4.500 20 8 26 10 25 18ZM6 19.500h20V30H6ZM13.500 30v-4a2.500 2.500 0 0 1 5 0v4Z',
  alula: 'M2 29V15C3 7 11 4 19 5c8 1 10 7 9 14l2 10h-7c1-6 0-10-2.500-10S17 23 17 29Z',
}
/** The road follows the Sarawat mountains between Abha and Jeddah instead of cutting across the sea. */
const STOPS = REGIONS.flatMap(r => r.id === 'abha' ? [[NODES.abha.x, NODES.abha.y], [170, 326]] : [[NODES[r.id].x, NODES[r.id].y]])
const PATH = STOPS.slice(0, -1).reduce((d, p, i) => { const a = STOPS[i - 1] ?? p, n = STOPS[i + 1], b = STOPS[i + 2] ?? n; return `${d}C${p[0] + (n[0] - a[0]) / 7} ${p[1] + (n[1] - a[1]) / 7} ${n[0] - (b[0] - p[0]) / 7} ${n[1] - (b[1] - p[1]) / 7} ${n[0]} ${n[1]}` }, `M${STOPS[0].join(' ')}`)
const Peak = ({ x, y, k }: { x: number; y: number; k: number }) => <path transform={`translate(${x} ${y}) scale(${k})`} d="M-9 6 0-8 9 6ZM0-8 3 0-1 2-2-3Z" fill="#5f7a4c" stroke="#33452f" stroke-width="1" />
const Palm = ({ x, y, k = 1 }: { x: number; y: number; k?: number }) => <g transform={`translate(${x} ${y}) scale(${k})`} fill="none" stroke-linecap="round"><path d="M0 8Q-1 2 0-4" stroke="#7a5a35" stroke-width="2" /><path d="M0-4Q-5-9-9-3M0-4Q5-9 9-3M0-4Q-4-12-7-10M0-4Q4-12 7-10M0-4V-11" stroke="#6f9a4c" stroke-width="2" /></g>
const Dune = ({ x, y, k = 1 }: { x: number; y: number; k?: number }) => <path transform={`translate(${x} ${y}) scale(${k})`} d="M-16 4Q-6-7 0-5 8-3 16 4M-1-5Q-3 0-7 4" fill="none" stroke="#a58550" stroke-width="1.500" stroke-linecap="round" />

function Map({ steps }: { steps: number }) {
  const line = useRef<SVGPathElement>(null), [at, setAt] = useState({ ...NODES.buraydah, len: 0, total: 1 })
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
    <svg class="map" viewBox="0 0 390 430" role="img" aria-label={`خريطة رحلتك في السعودية. أنت الآن في ${regionOf(steps).name} بعد ${ar(steps)} خطوة`}>
      <rect width="390" height="430" fill="#1b4352" />
      <path d={AROUND} fill="#2a3a38" stroke="#1a2726" stroke-width="1" stroke-linejoin="round" />
      <path d={KSA} fill="#0c1a1c" transform="translate(0 4)" opacity=".5" /><path d={KSA} fill="#7c6a42" stroke="#d3a853" stroke-width="1.600" stroke-linejoin="round" />
      {[[62, 122, .8], [194, 318, .9], [208, 336, 1.1], [216, 360, 1], [232, 346, .8]].map(([x, y, k]) => <Peak x={x} y={y} k={k} />)}
      {[[262, 330], [300, 312, 1.1], [330, 345], [285, 356, .9], [345, 300, .8], [160, 118], [135, 98, .8], [235, 275, .9]].map(([x, y, k]) => <Dune x={x} y={y} k={k} />)}
      {[[246, 154, .9], [190, 190, .8], [318, 200, .9], [312, 236, .8], [152, 226, .7], [112, 126, .7]].map(([x, y, k]) => <Palm x={x} y={y} k={k} />)}
      <g class="sea"><text transform="translate(42 262) rotate(58)" text-anchor="middle">البحر الأحمر</text><text transform="translate(352 112) rotate(38)" text-anchor="middle">الخليج العربي</text></g>
      <path d={PATH} fill="none" stroke="#0e1516" stroke-width="9" stroke-linecap="round" opacity=".75" />
      <path ref={line} d={PATH} fill="none" stroke="#e9dcb4" stroke-width="3.500" stroke-dasharray="1 9" stroke-linecap="round" />
      <path d={PATH} fill="none" stroke="#f0c457" stroke-width="5" stroke-linecap="round" stroke-dasharray={`${at.len} ${at.total + 20}`} opacity={at.len ? 1 : 0} />
      {REGIONS.map(r => {
        const n = NODES[r.id], st = r.id === here ? 'here' : steps >= r.at ? 'past' : 'far'
        return <g class={`node ${st}`} transform={`translate(${n.x} ${n.y})`}><circle r="18" />
          <path d={SIGHTS[r.id]} transform="translate(-12 -12.500) scale(.75)" fill="currentColor" fill-rule="evenodd" />
          <text x={r.id === 'makkah' ? 58 : 0} y={r.id === 'makkah' ? 6 : 33} text-anchor="middle">{r.name}</text></g>
      })}
      {!REGIONS.some(r => r.at === steps) && steps < 90 && <g class="me" transform={`translate(${at.x} ${at.y})`}><circle r="12" /><svg x="-8.5" y="-8.5" width="17" height="17" viewBox="0 0 512 512" dangerouslySetInnerHTML={{ __html: ICONS['walking-boot'] }} /></g>}
    </svg>
  )
}

export function Journey({ s, openChest }: { s: GameState; openChest(id: string): void }) {
  const steps = stepsOf(s), next = nextStop(steps), ready = readyChests(s), [got, setGot] = useState<Chest | null>(null)
  const here = regionOf(steps), list = chestsFor(steps).filter(c => c.at <= next.at)
  return (
    <div class="screen journey">
      <div class="title"><h1>الطريق إلى {next.name}</h1><p>أنت الآن في {here.name}: {here.sight}.</p><p>{steps ? `مشيت ${daysWord(steps)}. ` : ''}باقي {daysWord(next.left)} وتوصل، وهناك صندوق ينتظرك.</p></div>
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
