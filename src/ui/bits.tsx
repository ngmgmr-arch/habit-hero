import type { ComponentChildren } from 'preact'
import { STAT_INFO } from '../core/defaults'
import type { StatId } from '../core/types'

export const Bar = ({ value, max, color }: { value: number; max: number; color?: string }) => (
  <div class="bar"><div class="fill" style={{ width: `${Math.min(100, (value / Math.max(1, max)) * 100)}%`, background: color }} /></div>
)
export const Card = ({ children, class: c = '' }: { children: ComponentChildren; class?: string }) => <div class={`card ${c}`}>{children}</div>
export const StatLabel = ({ id }: { id: StatId }) => <span>{STAT_INFO[id].icon} {STAT_INFO[id].name}</span>
export const ar = (n: number) => n.toLocaleString('ar-SA')

export function Modal({ children, onClose }: { children: ComponentChildren; onClose?: () => void }) {
  return (
    <div class="modal-bg" onClick={e => { if (e.target === e.currentTarget) onClose?.() }}>
      <div class="modal">{children}</div>
    </div>
  )
}
