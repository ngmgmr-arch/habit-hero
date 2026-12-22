import type { GameState, Habit, StatId, Challenge, ChallengeKind } from './types'
import { dayKey, addDays } from './dates'

export const STAT_IDS: StatId[] = ['faith', 'fitness', 'knowledge', 'language', 'focus']

export const STAT_INFO: Record<StatId, { name: string; icon: string; color: string }> = {
  faith: { name: 'الإيمان', icon: '🕌', color: '#e0b356' },
  fitness: { name: 'اللياقة', icon: '💪', color: '#d9694f' },
  knowledge: { name: 'المعرفة', icon: '📚', color: '#6fa6d6' },
  language: { name: 'اللغة', icon: '🌍', color: '#86b574' },
  focus: { name: 'التركيز', icon: '🎯', color: '#a68cdb' },
}

export const NUM = {
  xpFull: 10, xpMin: 4, xpHeld: 12, xpWin: 5, xpChallenge: 40,
  statFull: 3, statMin: 1, statHeld: 3, statWin: 2, slipFocusLoss: 5,
  decayGraceDays: 2, floorRatio: 0.6, absentDays: 3, returnTarget: 3,
}

export const DEFAULT_HABITS: Habit[] = [
  { id: 'quran', name: 'قراءة جزء من القرآن', icon: '📖', stat: 'faith', kind: 'build', weeklyTarget: 6, minimumLabel: 'صفحة واحدة', reminderTime: '05:30' },
  { id: 'witr', name: 'صلاة الوتر', icon: '🌙', stat: 'faith', kind: 'build', weeklyTarget: 7, minimumLabel: 'ركعة واحدة', reminderTime: '22:30' },
  { id: 'book', name: 'قراءة كتاب ١٥ دقيقة', icon: '📚', stat: 'knowledge', kind: 'build', weeklyTarget: 5, minimumLabel: 'صفحتان', reminderTime: '21:00' },
  { id: 'walk', name: 'المشي', icon: '🚶', stat: 'fitness', kind: 'build', weeklyTarget: 5, minimumLabel: '١٠ دقائق', reminderTime: '17:30' },
  { id: 'english', name: 'سماع مقطع بالإنجليزي', icon: '🎧', stat: 'language', kind: 'build', weeklyTarget: 5, minimumLabel: 'دقيقتان', reminderTime: '20:00' },
  { id: 'fortress', name: 'الحصن', icon: '🛡️', stat: 'focus', kind: 'quit', weeklyTarget: 7, minimumLabel: '', reminderTime: '23:00' },
]

export interface ChallengeTemplate { title: string; kind: Exclude<ChallengeKind, 'return'>; target: number; durationDays: number }

export const CHALLENGE_TEMPLATES: Record<StatId, ChallengeTemplate[]> = {
  faith: [
    { title: '٥ أيام نور', kind: 'days', target: 5, durationDays: 7 },
    { title: '٢٠ ورداً كاملاً', kind: 'count', target: 20, durationDays: 21 },
    { title: '٢١ يوماً من الثبات', kind: 'days', target: 21, durationDays: 28 },
    { title: '٦٠ ورداً كاملاً', kind: 'count', target: 60, durationDays: 45 },
  ],
  fitness: [
    { title: '٤ مشيات في أسبوع', kind: 'days', target: 4, durationDays: 7 },
    { title: '١٢ مشية كاملة', kind: 'count', target: 12, durationDays: 21 },
    { title: '٢٠ يوم حركة', kind: 'days', target: 20, durationDays: 30 },
  ],
  knowledge: [
    { title: '٤ جلسات قراءة', kind: 'days', target: 4, durationDays: 7 },
    { title: '١٢ جلسة كاملة', kind: 'count', target: 12, durationDays: 21 },
    { title: '٢٠ يوم قراءة', kind: 'days', target: 20, durationDays: 30 },
  ],
  language: [
    { title: '٤ مقاطع في أسبوع', kind: 'days', target: 4, durationDays: 7 },
    { title: '١٢ مقطعاً كاملاً', kind: 'count', target: 12, durationDays: 21 },
    { title: '٢٠ يوم إنجليزي', kind: 'days', target: 20, durationDays: 30 },
  ],
  focus: [
    { title: '٣ أيام ثبات', kind: 'days', target: 3, durationDays: 3 },
    { title: '٧ أيام ثبات', kind: 'days', target: 7, durationDays: 7 },
    { title: '١٤ يوم ثبات', kind: 'days', target: 14, durationDays: 14 },
    { title: '٣٠ يوم ثبات', kind: 'days', target: 30, durationDays: 30 },
    { title: '٤٠ يوم ثبات', kind: 'days', target: 40, durationDays: 40 },
    { title: '٩٠ يوم ثبات', kind: 'days', target: 90, durationDays: 90 },
  ],
}

let idSeq = 0
export const newId = (p: string) => `${p}_${Date.now().toString(36)}_${(idSeq++).toString(36)}`

export function makeChallenge(stat: StatId, tier: number, day: string): Challenge {
  const list = CHALLENGE_TEMPLATES[stat]
  const t = list[Math.min(tier, list.length - 1)]
  const extra = Math.max(0, tier - (list.length - 1))
  const target = Math.round(t.target * (1 + extra * 0.5))
  const duration = Math.round(t.durationDays * (1 + extra * 0.5))
  return {
    id: newId('ch'), stat, title: extra ? `${t.title} +${extra}` : t.title, kind: t.kind, target, progress: 0,
    status: 'open', openedDay: day, deadlineDay: addDays(day, duration - 1), tier,
  }
}

export function defaultState(now: Date): GameState {
  const day = dayKey(now, 0)
  return {
    version: 1, createdAt: now.toISOString(),
    habits: DEFAULT_HABITS.map(h => ({ ...h })),
    logs: {}, xp: 0,
    stats: Object.fromEntries(STAT_IDS.map(id => [id, { value: 0, peak: 0 }])) as GameState['stats'],
    challenges: STAT_IDS.map(id => makeChallenge(id, 0, day)),
    badges: [], scars: [], wins: [], slips: [],
    lastSeenDay: day, lastDecayDay: day,
    journey: { days: [], opened: [] }, gear: { owned: [], equipped: {}, spent: 0, bonus: 0 },
    settings: {
      dayStartHour: 0, lastChanceTime: '22:00', reason: '', notifications: false,
      triggers: ['الجوال في الغرفة بالليل', 'السهر', 'الملل', 'الوحدة', 'التعب'],
      emergencyActions: ['قم من مكانك الآن', 'توضأ', 'امشِ ٥ دقائق', 'اطلع من الغرفة', 'كلّم أحداً تحبه', 'اقرأ صفحة من القرآن'],
      appearance: { skin: '#c68c5a', preset: 'classic' }, onboarded: false,
    },
  }
}
