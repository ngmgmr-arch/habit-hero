import type { GameState, StatId } from './types'
import { STAT_IDS } from './defaults'
import { levelOf, stageOf, type StageId } from './engine'

export type ModelName = 'Casual' | 'Adventurer' | 'KnightCharacter' | 'King'
export type Tier = 0 | 1 | 2 | 3 | 4
export interface Visuals {
  stage: StageId; model: ModelName; tiers: Record<StatId, Tier>
  muscle: number; aura: number; badges: number; scars: number; skin: string; legend: boolean
}
const MODEL: Record<StageId, ModelName> = { novice: 'Casual', warrior: 'Adventurer', knight: 'KnightCharacter', leader: 'King', legend: 'King' }

export const tierOf = (v: number): Tier => (v >= 100 ? 4 : v >= 50 ? 3 : v >= 25 ? 2 : v >= 10 ? 1 : 0)

export function deriveVisuals(s: GameState): Visuals {
  const stage = stageOf(levelOf(s.xp)).id
  return {
    stage, model: MODEL[stage],
    tiers: Object.fromEntries(STAT_IDS.map(id => [id, tierOf(s.stats[id].value)])) as Record<StatId, Tier>,
    muscle: 1 + (Math.min(s.stats.fitness.value, 150) / 150) * 0.35,
    aura: Math.min(1, s.stats.faith.value / 100),
    badges: s.badges.length, scars: s.scars.filter(x => !x.healed).length,
    skin: s.settings.appearance.skin, legend: stage === 'legend',
  }
}
