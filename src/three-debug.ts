// Dev viewer: /debug.html?tier=0..4&stage=novice..legend&region=buraydah..alula&outfit=&weapon=&head=&cape=&companion=&scars=&badges=&view=gear&turn=&painted=1&shemagh=1&glasses=1&cheer=1
import { createScene } from './three/scene'
import { STAGE_OUTFIT, type OutfitId, type Tier, type Visuals } from './core/visuals'
const q = new URLSearchParams(location.search), g = (k: string) => q.get(k) || undefined
const tier = Number(q.get('tier') ?? 0) as Tier, stage = (q.get('stage') ?? 'novice') as Visuals['stage']
const v: Visuals = { stage, outfit: (g('outfit') as OutfitId) ?? STAGE_OUTFIT[stage], weapon: g('weapon'), head: g('head'), cape: g('cape'), companion: g('companion'), region: (g('region') as Visuals['region']) ?? 'buraydah',
  tiers: { faith: tier, fitness: tier, knowledge: tier, language: tier, focus: tier }, muscle: 1 + tier * 0.0875, aura: tier / 4, badges: Number(q.get('badges') ?? 0), scars: Number(q.get('scars') ?? 0), skin: q.get('skin') ?? '#d9a77c', legend: stage === 'legend', painted: q.has('painted'), shemagh: q.has('shemagh'), glasses: q.has('glasses') }
const s = createScene(document.getElementById('hero')!)
s.view((g('view') as 'gear') ?? 'today')
s.update(v).then(() => setTimeout(() => { if (q.has('cheer')) s.celebrate(); document.title = 'ready' }, 1500), e => console.log('ERR', e))
