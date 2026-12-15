import { buildPushPayload, type PushSubscription, type VapidKeys } from '@block65/webcrypto-web-push'
import { dueNotifications, type SubRecord } from './logic'

interface Env { SUBS: KVNamespace; ALLOWED_ORIGIN: string; VAPID_SUBJECT: string; VAPID_PUBLIC_KEY: string; VAPID_PRIVATE_KEY: string }

const cors = (env: Env) => ({ 'Access-Control-Allow-Origin': env.ALLOWED_ORIGIN, 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Allow-Headers': 'content-type' })
const json = (env: Env, body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', ...cors(env) } })
const validId = (id: unknown): id is string => typeof id === 'string' && /^[a-f0-9-]{36}$/.test(id)

async function send(env: Env, rec: SubRecord, payload: object) {
  const vapid: VapidKeys = { subject: env.VAPID_SUBJECT, publicKey: env.VAPID_PUBLIC_KEY, privateKey: env.VAPID_PRIVATE_KEY }
  const req = await buildPushPayload({ data: JSON.stringify(payload), options: { ttl: 3600, urgency: 'high' } }, rec.subscription as PushSubscription, vapid)
  return fetch(rec.subscription.endpoint, req)
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    if (request.method === 'OPTIONS') return new Response(null, { headers: cors(env) })
    const url = new URL(request.url)
    if (request.method !== 'POST') return json(env, { ok: true, service: 'habit-hero-push' })
    const body = await request.json().catch(() => null) as Record<string, unknown> | null
    if (!body || !validId(body.id)) return json(env, { error: 'bad request' }, 400)
    const key = `sub:${body.id}`
    if (url.pathname === '/subscribe') {
      const old = (await env.SUBS.get<SubRecord>(key, 'json')) || { done: {}, sent: {} }
      const rec: SubRecord = { ...old, subscription: body.subscription as SubRecord['subscription'], tz: String(body.tz || 'Asia/Riyadh'),
        reminders: (body.reminders as SubRecord['reminders']) || [], lastChance: body.lastChance as SubRecord['lastChance'] } as SubRecord
      await env.SUBS.put(key, JSON.stringify(rec))
      if (body.test) await send(env, rec, { title: 'بطل العادات', body: 'تم تفعيل التذكيرات ✅', tag: 'test' })
      return json(env, { ok: true })
    }
    if (url.pathname === '/done') {
      const rec = await env.SUBS.get<SubRecord>(key, 'json')
      if (!rec) return json(env, { error: 'unknown' }, 404)
      rec.done[String(body.day)] = (body.done as string[]) || []
      await env.SUBS.put(key, JSON.stringify(rec))
      return json(env, { ok: true })
    }
    if (url.pathname === '/unsubscribe') { await env.SUBS.delete(key); return json(env, { ok: true }) }
    return json(env, { error: 'not found' }, 404)
  },

  async scheduled(_c: ScheduledController, env: Env): Promise<void> {
    const list = await env.SUBS.list({ prefix: 'sub:' })
    for (const k of list.keys) {
      const rec = await env.SUBS.get<SubRecord>(k.name, 'json')
      if (!rec?.subscription) continue
      const notes = dueNotifications(rec, new Date())
      for (const n of notes) {
        const res = await send(env, rec, n)
        if (res.status === 404 || res.status === 410) { await env.SUBS.delete(k.name); break }
      }
      if (notes.length) await env.SUBS.put(k.name, JSON.stringify(rec))
    }
  },
}
