import type { GameState, GearSlot } from './types'
import { clone } from './engine'

export interface GearItem { id: string; slot: GearSlot; name: string; icon: string; price?: number; from?: string }
/** `price` items are bought with gold; `from` items only come out of a journey chest. */
export const GEAR: GearItem[] = [
  { id: 'dagger', slot: 'weapon', name: 'خنجر', icon: 'plain-dagger', price: 80 },
  { id: 'sword', slot: 'weapon', name: 'سيف حديدي', icon: 'broadsword', price: 250 },
  { id: 'claymore', slot: 'weapon', name: 'السيف القرمزي', icon: 'relic-blade', price: 600 },
  { id: 'sword_gold', slot: 'weapon', name: 'السيف الذهبي', icon: 'shining-sword', from: 'القلعة' },
  { id: 'sand', slot: 'outfit', name: 'رحّال الصحراء', icon: 'robe', price: 350 },
  { id: 'crimson', slot: 'outfit', name: 'المعطف القرمزي', icon: 'leather-armor', price: 650 },
  { id: 'royal', slot: 'outfit', name: 'الزي الملكي', icon: 'breastplate', from: 'الجبل' },
  { id: 'band', slot: 'head', name: 'عصابة حمراء', icon: 'ninja-head', price: 60 },
  { id: 'circlet', slot: 'head', name: 'طوق ذهبي', icon: 'jewel-crown', price: 400 },
  { id: 'crown', slot: 'head', name: 'تاج', icon: 'crown', from: 'القلعة' },
  { id: 'cape_black', slot: 'cape', name: 'عباءة الليل', icon: 'cape', price: 200 },
  { id: 'cape_crimson', slot: 'cape', name: 'عباءة قرمزية', icon: 'cloak', price: 450 },
  { id: 'cape_frost', slot: 'cape', name: 'عباءة الثلج', icon: 'wing-cloak', price: 700 },
  { id: 'cape_forest', slot: 'cape', name: 'عباءة الغابة', icon: 'cape-armor', from: 'الغابة' },
  { id: 'wolf', slot: 'companion', name: 'ذئب', icon: 'wolf-head', from: 'القرية' },
  { id: 'fox', slot: 'companion', name: 'ثعلب', icon: 'fox-head', price: 300 },
  { id: 'husky', slot: 'companion', name: 'هاسكي', icon: 'sitting-dog', price: 500 },
  { id: 'horse', slot: 'companion', name: 'حصان', icon: 'horse-head', price: 900 },
]
export const SLOTS: Array<{ id: GearSlot; name: string; none: string }> = [
  { id: 'weapon', name: 'السلاح', none: 'بدون سلاح' },
  { id: 'outfit', name: 'الزي', none: 'زي مرحلتك' },
  { id: 'head', name: 'الرأس', none: 'بدون' },
  { id: 'cape', name: 'العباءة', none: 'بدون عباءة' },
  { id: 'companion', name: 'الرفيق', none: 'بدون رفيق' },
]
export const gearItem = (id: string | undefined) => GEAR.find(g => g.id === id)

/** Gold mirrors XP earned, plus chest gold, minus what was spent. */
export const goldOf = (s: GameState) => Math.max(0, s.xp + s.gear.bonus - s.gear.spent)
export const owns = (s: GameState, id: string) => s.gear.owned.includes(id)

export function buy(s0: GameState, id: string): GameState {
  const g = gearItem(id)
  if (!g?.price || owns(s0, id) || goldOf(s0) < g.price) return s0
  const s = clone(s0)
  s.gear.spent += g.price
  s.gear.owned.push(id)
  s.gear.equipped[g.slot] = id
  return s
}
export function equip(s0: GameState, slot: GearSlot, id: string | undefined): GameState {
  if (id && (!owns(s0, id) || gearItem(id)?.slot !== slot)) return s0
  const s = clone(s0)
  if (id) s.gear.equipped[slot] = id; else delete s.gear.equipped[slot]
  return s
}
