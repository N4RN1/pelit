/* Web Push ilman kirjastoja: VAPID (RFC 8292) ja viestin salaus aes128gcm (RFC 8291). */
'use strict';
const c = require('crypto'), b64 = b => Buffer.from(b).toString('base64url'), un = s => Buffer.from(String(s), 'base64url');
const HOSTS = [/^fcm\.googleapis\.com$/, /\.push\.apple\.com$/, /^updates\.push\.services\.mozilla\.com$/, /\.notify\.windows\.com$/];
function newKeys() { const e = c.createECDH('prime256v1'); e.generateKeys(); return { pub: b64(e.getPublicKey()), prv: b64(Buffer.concat([Buffer.alloc(32), e.getPrivateKey()]).subarray(-32)) }; }
// Hyväksytään vain tunnettujen push-palvelujen osoitteet, jottei palvelinta voi käskeä kutsumaan muuta
function check(s) {
  if (!s || typeof s !== 'object' || !s.keys || typeof s.endpoint !== 'string' || s.endpoint.length > 1000) return null;
  let u; try { u = new URL(s.endpoint); } catch { return null; }
  const test = process.env.PUSH_TEST && u.origin === process.env.PUSH_TEST;
  if (!test && (u.protocol !== 'https:' || u.port || !HOSTS.some(h => h.test(u.hostname)))) return null;
  if (un(s.keys.p256dh).length !== 65 || un(s.keys.auth).length !== 16) return null;
  return { endpoint: s.endpoint, keys: { p256dh: String(s.keys.p256dh), auth: String(s.keys.auth) } };
}
function encrypt(sub, text) {
  const ua = un(sub.keys.p256dh), e = c.createECDH('prime256v1'), as = e.generateKeys(), salt = c.randomBytes(16);
  const hk = (ikm, s, info, n) => Buffer.from(c.hkdfSync('sha256', ikm, s, info, n));
  const ikm = hk(e.computeSecret(ua), un(sub.keys.auth), Buffer.concat([Buffer.from('WebPush: info\0'), ua, as]), 32);
  const g = c.createCipheriv('aes-128-gcm', hk(ikm, salt, 'Content-Encoding: aes128gcm\0', 16), hk(ikm, salt, 'Content-Encoding: nonce\0', 12));
  const head = Buffer.alloc(21); salt.copy(head); head.writeUInt32BE(4096, 16); head[20] = 65;
  return Buffer.concat([head, as, g.update(Buffer.concat([Buffer.from(text), Buffer.from([2])])), g.final(), g.getAuthTag()]);
}
function jwt(keys, aud, sub) {
  const p = un(keys.pub), key = c.createPrivateKey({ format: 'jwk', key: { kty: 'EC', crv: 'P-256', x: b64(p.subarray(1, 33)), y: b64(p.subarray(33)), d: keys.prv } });
  const t = b64('{"typ":"JWT","alg":"ES256"}') + '.' + b64(JSON.stringify({ aud, exp: Math.floor(Date.now() / 1000) + 43200, sub }));
  return t + '.' + b64(c.sign('sha256', Buffer.from(t), { key, dsaEncoding: 'ieee-p1363' }));
}
// Palauttaa false, jos tilaus on vanhentunut ja sen voi unohtaa
async function push(keys, contact, sub, data, ttl, topic) {
  const r = await fetch(sub.endpoint, { method: 'POST', redirect: 'error', signal: AbortSignal.timeout(15000), body: encrypt(sub, JSON.stringify(data)),
    headers: { ttl: String(Math.max(60, Math.round(ttl))), urgency: 'high', topic, 'content-type': 'application/octet-stream', 'content-encoding': 'aes128gcm', authorization: `vapid t=${jwt(keys, new URL(sub.endpoint).origin, contact)}, k=${keys.pub}` } });
  if (r.status >= 400) console.error('push', new URL(sub.endpoint).hostname, r.status, (await r.text()).slice(0, 120));
  return !(r.status === 404 || r.status === 410);
}
module.exports = { newKeys, check, encrypt, jwt, push };
