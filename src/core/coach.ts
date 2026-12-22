import type { GameState } from './types'
import { activeHabits, isDone, missState, streakOf } from './engine'
import { diffDays } from './dates'

export interface CoachMsg { kind: 'welcome' | 'after-slip' | 'miss-twice' | 'all-done' | 'streak' | 'tip'; text: string }

const TIPS = [
  'العادة تُبنى بالتكرار لا بالكمال. يوم ناقص أفضل من يوم ضائع.',
  'اربط عادتك بوقت ثابت: "بعد صلاة الفجر أقرأ وردي".',
  'الحد الأدنى ليس غشاً، هو حماية للسلسلة في أيام التعب.',
  'الرغبة موجة: تعلو ثم تنزل خلال دقائق. اصبر عليها وستمر.',
  'أبعد المحفّز قبل أن يأتيك: الجوال خارج الغرفة بالليل.',
  'لا تقارن نفسك بغيرك. قارن نفسك بنفسك قبل شهر.',
  'نوم مبكر = إرادة أقوى. السهر عدو الحصن.',
  'كل مهمة تسجلها وعد وفيت به لنفسك.',
]

export function coachMessage(s: GameState, today: string): CoachMsg {
  if (s.welcomePending) return { kind: 'welcome', text: 'أهلاً بعودتك! ما فات مات. هذي صفحة جديدة، وشخصيتك تنتظرك.' }
  const recentSlip = s.slips.some(x => diffDays(x.day, today) <= 1 && diffDays(x.day, today) >= 0)
  if (recentSlip) return { kind: 'after-slip', text: 'الزلة لا تعرّفك. الأهم الحين: خطوة واحدة صغيرة اليوم، والحصن يرجع أقوى.' }
  const habits = activeHabits(s)
  const twice = habits.filter(h => missState(s, h.id, today) === 'missed-twice')
  if (twice.length) return { kind: 'miss-twice', text: `لا تفوّتها مرتين: ${twice.map(h => h.name).join('، ')}. ولو بالحد الأدنى.` }
  const logs = s.logs[today] || {}
  if (habits.length && habits.every(h => isDone(logs[h.id]))) return { kind: 'all-done', text: 'يوم كامل! هذا بالضبط الشخص اللي تبني نفسك عليه.' }
  const f = habits.find(h => h.kind === 'quit')
  if (f) {
    const st = streakOf(s, f.id, today).current
    if (st >= 3) return { kind: 'streak', text: `ثباتك في الحصن وصل ${st.toLocaleString('ar-SA')} ${st <= 10 ? 'أيام' : 'يوم'}. كل يوم يقوّي إرادتك أكثر من اللي قبله.` }
  }
  const idx = Math.abs(diffDays('2026-01-01', today)) % TIPS.length
  return { kind: 'tip', text: TIPS[idx] }
}
