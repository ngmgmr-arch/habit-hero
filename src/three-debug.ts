// Debug entry: /debug.html?tier=0..4&stage=novice|warrior|knight|leader|legend&scars=n&badges=n
import { createScene } from './three/scene'
import { setArmAxis, setArmDown } from './three/character'
import type { Visuals, ModelName, Tier } from './core/visuals'
const q = new URLSearchParams(location.search)
const tier = Number(q.get('tier') ?? 2) as Tier
const stage = (q.get('stage') ?? 'novice') as Visuals['stage']
const models: Record<string, ModelName> = { novice: 'Casual', warrior: 'Adventurer', knight: 'Adventurer', leader: 'King', legend: 'King' }
const v: Visuals = { stage, model: models[stage], tiers: { faith: tier, fitness: tier, knowledge: tier, language: tier, focus: tier },
  muscle: 1 + tier * 0.0875, aura: tier / 4, badges: Number(q.get('badges') ?? 0), scars: Number(q.get('scars') ?? 0), skin: q.get('skin') ?? '#c68c5a', legend: stage === 'legend' }
if (q.get('axis')) setArmAxis(q.get('axis') as 'x'); if (q.get('down')) setArmDown(Number(q.get('down')))
const s = createScene(document.getElementById('hero')!)
s.update(v).then(() => setTimeout(() => (document.body.dataset.ready = '1'), 800))
;(window as unknown as { celebrate: () => void }).celebrate = () => s.celebrate()
