import { useEffect, useRef, useState } from 'preact/hooks'
import type { GameState } from '../core/types'
import { deriveVisuals } from '../core/visuals'
import type { HeroScene, View } from '../three/scene'
import type { Fx } from './store'

export function HeroView({ s, fx, view }: { s: GameState; fx: Fx | null; view: View }) {
  const el = useRef<HTMLDivElement>(null)
  const scene = useRef<HeroScene | null>(null)
  const latest = useRef(s); latest.current = s
  const viewRef = useRef(view); viewRef.current = view
  const [status, setStatus] = useState<'loading' | 'ready' | 'failed'>('loading')
  const [attempt, setAttempt] = useState(0)
  const v = deriveVisuals(s)
  const key = JSON.stringify(v)

  useEffect(() => {
    let gone = false
    setStatus('loading')
    import('../three/scene').then(async ({ createScene }) => {
      if (gone || !el.current) return
      const sc = scene.current = createScene(el.current)
      sc.view(viewRef.current)
      await sc.update(deriveVisuals(latest.current))
      if (!gone) setStatus('ready')
    }).catch(() => { if (!gone) setStatus('failed') })
    return () => { gone = true; scene.current?.dispose(); scene.current = null }
  }, [attempt])
  useEffect(() => { scene.current?.update(v).catch(() => {}) }, [key])
  useEffect(() => { scene.current?.view(view) }, [view])
  useEffect(() => {
    if (!fx) return
    if (fx.kind === 'evolve' || fx.kind === 'region') scene.current?.evolve(); else scene.current?.celebrate()
  }, [fx?.at])

  return (
    <div class={`stage ${status}`}>
      <div class="canvas" ref={el} role="img" aria-label="شخصيتك في عالمها" />
      {status === 'loading' && <p class="stage-note">بطلك يتجهز…</p>}
      {status === 'failed' && <div class="stage-note"><p>ما قدرنا نعرض الشخصية. تأكد من الاتصال، ومهامك تحت تشتغل عادي.</p><button class="ghost" onClick={() => setAttempt(attempt + 1)}>حاول مرة ثانية</button></div>}
    </div>
  )
}
