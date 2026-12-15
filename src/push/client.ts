// Web Push client. Sends the server only: subscription, reminder times + neutral texts, and per-day done flags.
import type { GameState } from '../core/types'
import { activeHabits, isDone } from '../core/engine'

const PUSH_URL = (import.meta.env.VITE_PUSH_URL as string | undefined)?.replace(/\/$/, '')
const VAPID = import.meta.env.VITE_VAPID_PUBLIC_KEY as string | undefined
const ID_KEY = 'habit-hero:push-id'
const SCHED_KEY = 'habit-hero:push-sched'

export const pushConfigured = () => !!PUSH_URL && !!VAPID
export const isStandalone = () => matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true
export const pushSupported = () => 'serviceWorker' in navigator && 'PushManager' in window && isStandalone()

function pushId() {
  let id = localStorage.getItem(ID_KEY)
  if (!id) { id = crypto.randomUUID(); localStorage.setItem(ID_KEY, id) }
  return id
}

export function schedule(s: GameState) {
  return {
    tz: Intl.DateTimeFormat().resolvedOptions().timeZone,
    reminders: activeHabits(s).filter(h => h.reminderTime).map(h => ({
      id: h.kind === 'quit' ? 'fortress' : h.id, time: h.reminderTime!,
      text: h.kind === 'quit' ? 'لحظة ثبات 🛡️' : `${h.icon} ${h.name}`,
    })),
    lastChance: { time: s.settings.lastChanceTime, text: 'آخر فرصة اليوم' },
  }
}

const b64ToBytes = (b64: string) => {
  const s = atob((b64 + '='.repeat((4 - (b64.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/'))
  return Uint8Array.from(s, c => c.charCodeAt(0))
}

async function post(path: string, body: object) {
  const r = await fetch(`${PUSH_URL}${path}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
  if (!r.ok) throw new Error(String(r.status))
}

/** Ask permission, subscribe, send schedule. Returns a message for the user. */
export async function enablePush(s: GameState): Promise<string> {
  if (!pushConfigured()) return 'خادم التذكيرات ما تجهّز بعد (خطوة النشر).'
  if (!pushSupported()) return 'أضف الموقع للشاشة الرئيسية أولاً، وافتحه من أيقونته.'
  const perm = await Notification.requestPermission()
  if (perm !== 'granted') return 'ما سمحت بالتنبيهات. فعّلها من إعدادات الآيفون ← الإشعارات.'
  try {
    const reg = await navigator.serviceWorker.ready
    const sub = (await reg.pushManager.getSubscription()) || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToBytes(VAPID!) })
    const sched = schedule(s)
    await post('/subscribe', { id: pushId(), subscription: sub.toJSON(), ...sched, test: true })
    localStorage.setItem(SCHED_KEY, JSON.stringify(sched))
    return '✅ تم! وصلك تنبيه تجريبي.'
  } catch (e) { return `صار خطأ: ${(e as Error).message}` }
}

/** After each change: send today's done flags; re-send the schedule if it changed. Never throws. */
export function doneFlags(s: GameState, day: string): string[] {
  const logs = s.logs[day] || {}
  return activeHabits(s).filter(h => isDone(logs[h.id])).map(h => (h.kind === 'quit' ? 'fortress' : h.id))
}

export function syncDone(s: GameState, day: string) {
  if (!pushConfigured() || !s.settings.notifications || !localStorage.getItem(ID_KEY)) return
  post('/done', { id: pushId(), day, done: doneFlags(s, day) }).catch(() => {})
  const sched = schedule(s)
  if (JSON.stringify(sched) !== localStorage.getItem(SCHED_KEY)) {
    navigator.serviceWorker?.ready.then(reg => reg.pushManager.getSubscription()).then(sub => {
      if (!sub) return
      return post('/subscribe', { id: pushId(), subscription: sub.toJSON(), ...sched }).then(() => localStorage.setItem(SCHED_KEY, JSON.stringify(sched)))
    }).catch(() => {})
  }
}
