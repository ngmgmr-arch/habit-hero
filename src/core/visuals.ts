import type { GameState, StatId } from './types'
import { STAT_IDS } from './defaults'
import { levelOf, stageOf, type StageId } from './engine'
import { regionOf, stepsOf, type RegionId } from './journey'

export type OutfitId = 'hoodie' | 'hunter' | 'shadow' | 'captain' | 'monarch' | 'sand' | 'crimson' | 'royal' | 'thobe'
export type Tier = 0 | 1 | 2 | 3 | 4
export interface Visuals {
  stage: StageId; outfit: OutfitId; weapon?: string; head?: string; cape?: string; companion?: string; region: RegionId; tiers: Record<StatId, Tier>
  muscle: number; aura: number; badges: number; scars: number; skin: string; legend: boolean; painted: boolean; shemagh: boolean; glasses: boolean
}
export const STAGE_OUTFIT: Record<StageId, OutfitId> = { novice: 'hoodie', warrior: 'hunter', knight: 'shadow', leader: 'captain', legend: 'monarch' }

export const isHoly = (r: RegionId) => r === 'makkah' || r === 'madinah'
export const tierOf = (v: number): Tier => (v >= 100 ? 4 : v >= 50 ? 3 : v >= 25 ? 2 : v >= 10 ? 1 : 0)

export function deriveVisuals(s: GameState): Visuals {
  const stage = stageOf(levelOf(s.xp)).id, on = s.gear.equipped, look = s.settings.appearance
  // The painted hero wears his thobe, with or without the shemagh, until an outfit from the wardrobe is put on; a crown or band replaces the shemagh.
  const painted = look.hero === 'painted', thobe = painted && look.attire !== 'game' && !on.outfit
  // Weapons and animals stay outside the two holy cities.
  const region = regionOf(stepsOf(s)).id, holy = isHoly(region)
  return {
    stage, outfit: thobe ? 'thobe' : (on.outfit as OutfitId | undefined) ?? STAGE_OUTFIT[stage], weapon: holy ? undefined : on.weapon, head: on.head, cape: on.cape, companion: holy ? undefined : on.companion, region,
    tiers: Object.fromEntries(STAT_IDS.map(id => [id, tierOf(s.stats[id].value)])) as Record<StatId, Tier>,
    muscle: 1 + (Math.min(s.stats.fitness.value, 150) / 150) * 0.35,
    aura: Math.min(1, s.stats.faith.value / 100),
    badges: s.badges.length, scars: s.scars.filter(x => !x.healed).length,
    skin: s.settings.appearance.skin, legend: stage === 'legend',
    painted, shemagh: thobe && look.attire !== 'bare' && !on.head, glasses: painted && !!look.glasses,
  }
}
