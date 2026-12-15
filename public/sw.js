// Offline cache + push notifications
const CACHE = 'habit-hero-v1'
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then(c => c.addAll(['./', './index.html', './manifest.webmanifest']))) })
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())) })
self.addEventListener('fetch', e => {
  const req = e.request
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return
  const isPage = req.mode === 'navigate'
  e.respondWith(caches.open(CACHE).then(async c => {
    const hit = await c.match(isPage ? './index.html' : req)
    const net = fetch(req).then(r => { if (r.ok) c.put(isPage ? './index.html' : req, r.clone()); return r }).catch(() => hit)
    // models and hashed assets never change → cache first; pages → network first
    return isPage ? net.then(r => r || hit) : hit || net
  }))
})
self.addEventListener('push', e => {
  let d = {}
  try { d = e.data ? e.data.json() : {} } catch { d = { body: e.data && e.data.text() } }
  e.waitUntil(self.registration.showNotification(d.title || 'بطل العادات', { body: d.body || '', tag: d.tag || 'hh', icon: './icons/icon-192.png', badge: './icons/icon-192.png', lang: 'ar', dir: 'rtl' }))
})
self.addEventListener('notificationclick', e => {
  e.notification.close()
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(cs => {
    const c = cs.find(x => 'focus' in x)
    return c ? c.focus() : self.clients.openWindow('./')
  }))
})
