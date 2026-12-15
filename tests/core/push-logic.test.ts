import { describe, it, expect } from 'vitest'
import { dueNotifications, localParts, type SubRecord } from '../../push/src/logic'

const rec = (): SubRecord => ({
  subscription: { endpoint: 'https://x', keys: { p256dh: 'a', auth: 'b' } }, tz: 'Asia/Riyadh',
  reminders: [{ id: 'quran', time: '05:30', text: '📖 قراءة جزء من القرآن' }, { id: 'fortress', time: '23:00', text: 'لحظة ثبات 🛡️' }],
  lastChance: { time: '22:00', text: 'آخر فرصة اليوم' }, done: {}, sent: {},
})
// 2026-12-15 05:35 Riyadh = 02:35 UTC
const at = (h: number, m: number, d = 15) => new Date(Date.UTC(2026, 11, d, h - 3, m))

describe('push logic', () => {
  it('local time in the user timezone', () => {
    expect(localParts(at(5, 35), 'Asia/Riyadh')).toEqual({ day: '2026-12-15', minutes: 335 })
  })
  it('sends a due reminder once', () => {
    const r = rec()
    const out = dueNotifications(r, at(5, 35))
    expect(out.map(n => n.tag)).toEqual(['quran'])
    expect(dueNotifications(r, at(5, 40))).toEqual([]) // marked sent
  })
  it('skips reminders already done today', () => {
    const r = rec(); r.done['2026-12-15'] = ['quran']
    expect(dueNotifications(r, at(5, 35))).toEqual([])
  })
  it('does not send stale reminders more than 60 minutes late', () => {
    expect(dueNotifications(rec(), at(7, 0)).map(n => n.tag)).toEqual([])
  })
  it('adds "don\'t miss twice" when also not done yesterday', () => {
    const r = rec(); r.done['2026-12-14'] = []
    expect(dueNotifications(r, at(5, 35))[0].body).toContain('لا تفوّتها مرتين')
  })
  it('fortress text is always neutral', () => {
    const r = rec(); r.done['2026-12-14'] = []
    const n = dueNotifications(r, at(23, 5))
    expect(n.find(x => x.tag === 'fortress')!.body).toBe('لحظة ثبات 🛡️')
  })
  it('last chance only when something is left (fortress excluded)', () => {
    const r = rec(); r.done['2026-12-15'] = ['quran']
    expect(dueNotifications(r, at(22, 1)).map(n => n.tag)).toEqual([])
    const r2 = rec(); r2.sent['2026-12-15'] = ['quran']
    expect(dueNotifications(r2, at(22, 1)).map(n => n.tag)).toEqual(['last-chance'])
  })
})
