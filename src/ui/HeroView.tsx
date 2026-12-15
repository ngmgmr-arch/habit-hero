import { useEffect, useRef } from 'preact/hooks'
import type { GameState } from '../core/types'
import { deriveVisuals } from '../core/visuals'
import type { HeroScene } from '../three/scene'
import type { Fx } from './store'

export function HeroView({ s, fx, compact }: { s: GameState; fx: Fx | null; compact?: boolean }) {
  const el = useRef<HTMLDivElement>(null)
  const scene = useRef<HeroScene | null>(null)
  const v = deriveVisuals(s)
  const key = JSON.stringify(v)

  useEffect(() => {
    let disposed = false
    import('../three/scene').then(({ createScene }) => {
      if (disposed || !el.current) return
      scene.current = createScene(el.current)
      scene.current.update(deriveVisuals(s))
    })
    return () => { disposed = true; scene.current?.dispose(); scene.current = null }
  }, [])
  useEffect(() => { scene.current?.update(v) }, [key])
  useEffect(() => {
    if (!fx) return
    if (fx.kind === 'evolve') scene.current?.evolve(); else scene.current?.celebrate()
  }, [fx?.at])

  return <div class={`hero ${compact ? 'compact' : ''}`} ref={el} aria-label="شخصيتك" />
}
