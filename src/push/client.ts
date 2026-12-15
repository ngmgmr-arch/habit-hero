// Implemented fully in Task 8. Best-effort, never throws.
import type { GameState } from '../core/types'
export function syncDone(_s: GameState, _day: string) {}
export const pushSupported = () => 'PushManager' in window && 'serviceWorker' in navigator && (navigator as Navigator & { standalone?: boolean }).standalone !== false
export async function enablePush(_s: GameState): Promise<string> { return 'التذكيرات غير مفعلة بعد' }
