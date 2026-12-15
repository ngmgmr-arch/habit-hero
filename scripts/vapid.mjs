// Generates VAPID keys for push (run: node scripts/vapid.mjs)
const { subtle } = globalThis.crypto
const k = await subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify'])
const b64u = b => Buffer.from(b).toString('base64url')
const pub = b64u(await subtle.exportKey('raw', k.publicKey))
const jwk = await subtle.exportKey('jwk', k.privateKey)
console.log('VAPID_PUBLIC_KEY=' + pub)
console.log('VAPID_PRIVATE_KEY=' + jwk.d)
