import type { GameState } from '../core/types'
import { levelProgress, stageOf } from '../core/engine'
import { goldOf } from '../core/gear'
import { ar, Icon } from './bits'

export function Hud({ s, onGold }: { s: GameState; onGold(): void }) {
  const lp = levelProgress(s.xp)
  return (
    <header class="hud level">
      <div class="rank">
        <div class="ring" style={{ '--p': `${(lp.into / lp.need) * 100}%` } as Record<string, string>}><b>{ar(lp.level)}</b></div>
        <div><h1>{stageOf(lp.level).name}</h1><small>باقي {ar(lp.need - lp.into)} نقطة للمستوى {ar(lp.level + 1)}</small></div>
      </div>
      <button class="gold" onClick={onGold} aria-label={`عندك ${ar(goldOf(s))} ذهبة. افتح العتاد`}><Icon n="two-coins" /> {ar(goldOf(s))}</button>
    </header>
  )
}
