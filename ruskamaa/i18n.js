/* Ruskamaa – kielet. Suomi on lähdekieli: koodissa tekstit ovat suomeksi, ja tämä moduuli
   kääntää kaiken näkyvän. kieli/xx.json: { "suomeksi {0}": "käännös {0}" }, ja {0|yksikkö|monikko}
   valitsee muodon luvun mukaan. Toimii selaimessa ja Nodessa (ilmoitukset). */
(function (root) {
'use strict';
const LANGS = { fi: 'Suomi', en: 'English', zh: '中文', hi: 'हिन्दी', es: 'Español', fr: 'Français' }, WORD = /\p{L}/u;
function make(dict) {
  const exact = new Map(), fold = new Map(), pats = [], known = new Map(); let cache = new Map();
  for (const [k, v] of Object.entries(dict)) {
    if (!/\{\d\}/.test(k)) { exact.set(k, v); if (!fold.has(k.toLowerCase())) fold.set(k.toLowerCase(), v); continue; }
    const esc = k.replace(/[.*+?^$()|[\]\\]/g, '\\$&'), re = g => new RegExp('^' + esc.replace(/\{\d\}/g, `([\\s\\S]*${g})`) + '$', 'u'); pats.push({ a: re('?'), b: re(''), v, n: k.replace(/\{\d\}/g, '').length });
  }
  pats.sort((a, b) => b.n - a.n); const and = dict[' ja '] || ' & ';
  const one = s => { if (!s || !WORD.test(s)) return s; if (exact.has(s)) return exact.get(s); if (known.has(s)) return known.get(s); const l = s.toLowerCase(); if (fold.has(l)) { const v = fold.get(l); return s === l ? v.toLowerCase() : v; } return null; };
  // strict: kaikki aukot pitää osata kääntää. Väljä haku hyväksyy tuntemattomat (nimet, koodit).
  const list = s => { for (const [c, j] of [[' ja ', and], [', ', dict[', '] || ', ']]) { if (!s.includes(c)) continue; const p = s.split(c).map(q => full(q, true) ?? list(q)); if (p.every(q => q != null)) return p.join(j); } return null; };
  const arg = (t, strict, d) => one(t) ?? full(t, true, d + 1) ?? list(t) ?? (strict ? null : full(t, false, d + 1));
  function full(s, strict, d = 0) {
    const e = one(s); if (e != null || d > 4) return e;
    for (const p of pats) { let hit = null; for (const re of [p.a, p.b]) {
      const m = re.exec(s); if (!m) continue; let ok = 0; const args = m.slice(1).map(a => { const t = a.trim(), r = !t ? '' : arg(t, strict, d); if (r != null) ok++; return r == null ? a.split(' ja ').join(and) : a.replace(t, () => r); });
      const out = p.v.replace(/\{(\d)(?:\|([^|}]*)\|([^}]*))?\}/g, (_, i, x, y) => x === undefined ? args[i] ?? '' : +String(args[i]).replace(/\D/g, '') === 1 ? x : y);
      if (ok === args.length) return out; if (!strict && p.n >= 3 && !hit && !args.some(a => /[.!?] /.test(a))) hit = out;
    } if (hit) return hit; }
    return null;
  }
  const any = s => full(s, true) ?? full(s, false);
  const parts = (s, re, f) => { const p = s.split(re); if (p.length < 2) return null; let hit = 0; const o = p.map(q => { const r = f(q); if (r != null) hit++; return r ?? q; }); return hit ? o.join(dict[' '] || ' ') : null; };
  const body = s => full(s, true) ?? parts(s, /(?<=[.!?])\s+/, q => full(q, true) ?? parts(q, /(?<=:)\s+/, any) ?? any(q)) ?? parts(s, /(?<=:)\s+/, any) ?? list(s) ?? full(s, false);
  const quoted = s => { const m = /^”([\s\S]*)”$/.exec(s), r = m && body(m[1]); return r ? '“' + r + '”' : null; };
  function tr(s) {
    if (typeof s !== 'string' || !WORD.test(s)) return s; const c = cache.get(s); if (c !== undefined) return c;
    const [, a, b, z] = /^(\s*)([\s\S]*?)(\s*)$/.exec(s), t = b.replace(/\s+/g, ' '), r = quoted(t) ?? body(t); if (r == null) root.I18N && root.I18N.miss && root.I18N.miss.add(t);
    if (cache.size > 3000) cache = new Map(); const out = r == null ? s : a + r + z; cache.set(s, out); return out;
  }
  tr.names = o => { for (const [k, v] of Object.entries(o)) known.set(k, v); cache = new Map(); }; return tr;
}
if (typeof document === 'undefined') { module.exports = { make, LANGS }; return; }
let lang; try { lang = JSON.parse(localStorage.getItem('ruskamaa.lang')); } catch {}
if (!LANGS[lang]) lang = (navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language || '']).map(l => l.toLowerCase().split('-')[0]).find(l => LANGS[l]) || 'en';
const H = document.documentElement, I = root.I18N = { lang, LANGS, tr: s => s, make, ready: Promise.resolve() }; H.lang = lang;
if (lang === 'fi') return;
H.classList.add('kieli'); const done = new WeakMap(), ATTR = ['aria-label', 'placeholder', 'title', 'alt', 'label'];
const text = n => { if (done.get(n) === n.nodeValue) return; const v = I.tr(n.nodeValue); done.set(n, v); if (v !== n.nodeValue) n.nodeValue = v; };
const attr = (e, a) => { const s = e.getAttribute(a); if (!s) return; let m = done.get(e); if (!m) done.set(e, m = {}); if (m[a] === s) return; const v = m[a] = I.tr(s); if (v !== s) e.setAttribute(a, v); };
function visit(n) { if (n.nodeType === 3) return text(n); if (n.nodeType !== 1 || n.tagName === 'SCRIPT' || n.tagName === 'STYLE') return; for (const a of ATTR) if (n.hasAttribute(a)) attr(n, a); for (const c of n.childNodes) visit(c); }
const dom = new Promise(r => document.readyState === 'loading' ? addEventListener('DOMContentLoaded', r) : r());
I.ready = Promise.all([fetch(`kieli/${lang}.json?v=4`).then(r => r.json()), dom]).then(([d]) => {
  I.tr = make(d); I.tr.names({ Vilja: 'Vilja', Viljan: 'Vilja', Otso: 'Otso', Otson: 'Otso', Hilla: 'Hilla', Hillan: 'Hilla', Tuisku: 'Tuisku', Tuiskun: 'Tuisku', Ruskamaa: 'Ruskamaa' }); const K = root.KAMPANJA; if (K) for (const l of K.LANDS) for (const f of l.foes) I.tr.names({ [f.gen]: f.name, [f.name]: f.name }); document.title = I.tr(document.title); visit(document.body);
  new MutationObserver(l => { for (const m of l) if (m.type === 'childList') m.addedNodes.forEach(visit); else if (m.type === 'characterData') text(m.target); else attr(m.target, m.attributeName); }).observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTR });
}).catch(() => { I.lang = 'fi'; }).finally(() => H.classList.remove('kieli')); setTimeout(() => H.classList.remove('kieli'), 3000);
})(typeof self !== 'undefined' ? self : globalThis);
