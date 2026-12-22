import type { ComponentChildren } from 'preact'
import { useEffect, useRef } from 'preact/hooks'
import type { Attire, GameState, StatId } from '../core/types'
import { ICONS, type IconName } from './icons'

export const ar = (n: number) => n.toLocaleString('ar-SA')
/** "05:30" in Arabic digits */
export const arTime = (t: string) => t.replace(/\d/g, d => ar(+d))
export const Icon = ({ n, class: c = '' }: { n: IconName; class?: string }) => <svg class={`i ${c}`} viewBox="0 0 512 512" aria-hidden="true" dangerouslySetInnerHTML={{ __html: ICONS[n] }} />
export const Tick = () => <svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.500 10 17.500 19.500 7" fill="none" stroke="currentColor" stroke-width="3.200" stroke-linecap="round" stroke-linejoin="round" /></svg>

const EMOJI: Record<string, IconName> = { '📖': 'open-book', '🌙': 'moon', '📚': 'book-cover', '🚶': 'walk', '🎧': 'headphones', '🛡️': 'shield', '⭐': 'polar-star', '🏃': 'run', '💧': 'water-drop', '✍️': 'quill-ink', '🍎': 'meal', '🛏️': 'bed', '💪': 'biceps' }
export const HABIT_ICONS = Object.keys(EMOJI)
/** Habits store an emoji; draw ours when we have it, the emoji itself otherwise. */
export const HabitIcon = ({ e }: { e: string }) => EMOJI[e] ? <Icon n={EMOJI[e]} /> : <span class="emoji">{e}</span>
export const STAT_ICON: Record<StatId, IconName> = { faith: 'prayer-beads', fitness: 'biceps', knowledge: 'bookshelf', language: 'world', focus: 'bullseye' }

export const Bar = ({ value, max, color }: { value: number; max: number; color?: string }) => (
  <div class="bar"><div class="fill" style={{ width: `${Math.min(100, (value / Math.max(1, max)) * 100)}%`, background: color }} /></div>
)
export const Panel = ({ children, class: c = '' }: { children: ComponentChildren; class?: string }) => <section class={`panel ${c}`}>{children}</section>

export function Modal({ children, onClose, label }: { children: ComponentChildren; onClose?: () => void; label?: string }) {
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const back = document.activeElement as HTMLElement | null
    box.current?.focus({ preventScroll: true })
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose?.() }
    document.addEventListener('keydown', esc)
    return () => { document.removeEventListener('keydown', esc); back?.focus?.({ preventScroll: true }) }
  }, [])
  return (
    <div class="modal-bg" onClick={e => { if (e.target === e.currentTarget) onClose?.() }}>
      <div class="modal" role="dialog" aria-modal="true" aria-label={label} tabIndex={-1} ref={box}>{children}</div>
    </div>
  )
}

export function Choice<T extends string>({ label, value, options, onPick }: { label: string; value: T; options: Array<[T, string]>; onPick(v: T): void }) {
  return <div class="choice" role="group" aria-label={label}><b class="small">{label}</b><div class="tabs">{options.map(([id, name]) => <button aria-pressed={value === id} class={value === id ? 'on' : ''} onClick={() => onPick(id)}>{name}</button>)}</div></div>
}

/** What the painted hero wears. */
export function AttirePicker({ s, onPick }: { s: GameState; onPick(v: Attire): void }) {
  const on = s.gear.equipped, look = s.settings.appearance.attire ?? 'thobe'
  return <Choice<Attire | ''> label="اللبس" value={on.outfit ? '' : look === 'thobe' && on.head ? 'bare' : look} options={[['thobe', 'ثوب وشماغ'], ['bare', 'ثوب بدون شماغ'], ['game', 'لبس البطل السابق']]} onPick={v => v && onPick(v)} />
}
