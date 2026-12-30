/* Kartturin tulostaulu. Palvelin arpoo kysymykset, mittaa ajan omalla kellollaan ja tarkistaa vastaukset.
   Selain ei lähetä aikaa eikä pisteitä, vain vastaukset yksi kerrallaan. */
'use strict';
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const K = path.join(__dirname, '../kartturi/data.js'), M = path.join(__dirname, '../kartturi/maailma.js');
const MODES = ['pala', 'etsi', 'nimea', 'parit', 'vkartta', 'vaakuna'], COAT = ['parit', 'vkartta', 'vaakuna'];
const PACE = { pala: 550, vkartta: 550, parit: 450, etsi: 900, nimea: 900, vaakuna: 900 }; // ihmisen alaraja vastausta kohti, ms
const SAMPLE = 20, TOP = 50, MINN = 5, ERR = 5000, SHOW = 15000, MAXRUN = 3600e3, MAXRUNS = 3000;
const BAD = /vittu|perkele|saatana|paska|huora|neeker|homo|hitler|natsi|nazi|fuck|shit|cunt|nigg|fagg|rape|porn|penis|kulli|kyrp|pillu/;
module.exports = (dir, { fail, clean, limit, hash }) => {
  const FILE = path.join(dir, 'kartturi-tulokset.json'), runs = new Map();
  let boards = {}; try { boards = JSON.parse(fs.readFileSync(FILE, 'utf8')); } catch (e) { if (e.code !== 'ENOENT') { console.error('tulokset:', e.message); try { fs.copyFileSync(FILE, FILE + '.rikki'); } catch {} } }
  const read = f => { const s = fs.readFileSync(f, 'utf8'); return JSON.parse(s.slice(s.indexOf('{'), s.lastIndexOf('}') + 1)); };
  const fi = read(K), w = read(M);
  const all = { m: fi.m.map(m => ['m' + m[0], 0, 1]), k: fi.k.map(k => ['' + k[0], k[3], k[0] !== 564]), w: w.k.map(k => [k[0], k[3], 0]) }; all.c = all.k.filter((_, i) => fi.k[i][5]);
  const regs = { m: [], k: fi.m.map(m => m[0]), w: [...new Set(w.k.map(k => k[3]))] }; regs.c = regs.k;
  const items = (mode, set, reg) => all[set].filter(i => (!reg || i[1] === reg) && (!COAT.includes(mode) || i[2])).map(i => i[0]);
  const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = crypto.randomInt(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  function board(d) {
    const { mode, set } = d, reg = d.reg || 0; if (!MODES.includes(mode) || !Object.hasOwn(all, set) || set === 'w' && COAT.includes(mode) || reg && !regs[set].includes(reg)) fail('Tuntematon taulu');
    const list = items(mode, set, reg); return { key: [mode, set, reg].join('.'), list, n: !reg && set !== 'm' ? Math.min(SAMPLE, list.length) : list.length };
  }
  let t = null; const saveNow = () => { if (!t) return; clearTimeout(t); t = null; try { fs.writeFileSync(FILE + '.uusi', JSON.stringify(boards), { mode: 0o600 }); fs.renameSync(FILE + '.uusi', FILE); } catch (e) { console.error('tulokset:', e.message); } }, save = () => { t = t || setTimeout(saveNow, 500); };
  const score = r => Math.round(r.end - r.t0 + r.err * ERR + r.show * SHOW), place = (key, ms) => (boards[key] || []).filter(q => q.ms <= ms).length + 1;
  const view = key => (boards[key] || []).map(q => ({ n: q.n, ms: q.ms, e: q.e, t: q.t }));
  const low = s => s.toLowerCase(), all_ = () => Object.values(boards).flat();
  function human(r) { // liian nopea tai liian tasainen vauhti ei ole ihmisen
    if (r.end - r.t0 < (r.n - 1) * PACE[r.mode]) return false; const g = r.gaps.slice(1); if (g.length < 8) return true;
    const m = g.reduce((a, b) => a + b, 0) / g.length; return Math.sqrt(g.reduce((a, b) => a + (b - m) ** 2, 0) / g.length) > 45;
  }
  const act = {
    alku(d, ip) {
      limit(ip, 'ka', 60, 600e3); const b = board(d); if (b.n < MINN) fail('Liian pieni alue tulostaululle');
      const now = Date.now(); if (runs.size >= MAXRUNS) { runs.forEach((r, i) => now - r.t0 > MAXRUN && runs.delete(i)); if (runs.size >= MAXRUNS) runs.delete(runs.keys().next().value); }
      const id = crypto.randomBytes(15).toString('base64url'), pick = shuffle(b.list).slice(0, b.n);
      runs.set(id, { key: b.key, mode: d.mode, left: new Set(pick), n: b.n, err: 0, show: 0, t0: now, last: now, gaps: [], end: 0 }); return { r: id, items: pick };
    },
    vastaus(d) {
      const r = runs.get(String(d.r)) || fail('Kierros on vanhentunut'), now = Date.now(); if (now - r.t0 > MAXRUN) fail('Kierros on vanhentunut'); if (!Array.isArray(d.e) || d.e.length > 60) fail('Virheellinen pyyntö');
      if (d.i !== (r.seq || 0)) return r.seq > d.i ? result(r) : fail('Vastauksia puuttuu'); r.seq = (r.seq || 0) + 1; // sama lähetys uudelleen ei laske kahdesti
      for (const q of d.e) { if (!Array.isArray(q)) fail('Virheellinen pyyntö'); const [k, a] = q; if (r.end || !r.left.has(k)) continue; if (a === '?') r.show++; else if (a !== k) r.err++; else { r.left.delete(k); r.gaps.push(now - r.last); r.last = now; if (!r.left.size) r.end = now; } }
      return result(r);
    },
    tallenna(d, ip) {
      limit(ip, 'kt', 40, 600e3); const r = runs.get(String(d.r)) || fail('Kierros on vanhentunut'); if (r.saved && r.saved.o === hash(String(d.o))) return { ...r.saved.a, lista: view(r.key) }; if (!r.end || r.used) fail('Tätä kierrosta ei voi tallentaa'); if (!human(r)) fail('Aikaa ei hyväksytty tulostaululle');
      const n = clean(d.name) || fail('Kirjoita nimesi'); if (n.length < 2) fail('Nimi on liian lyhyt'); if (BAD.test(low(n).replace(/[^a-zåäö]/g, ''))) fail('Valitse toinen nimi');
      if (typeof d.o !== 'string' || d.o.length < 16 || d.o.length > 60) fail('Virheellinen pyyntö'); const o = hash(d.o); // laitteen tunniste: sama nimi pysyy samalla laitteella ilman kirjautumista
      if (all_().some(q => low(q.n) === low(n) && q.o !== o)) fail('Nimi on jo käytössä. Valitse toinen.');
      const ms = score(r), B = boards[r.key] = boards[r.key] || [], old = B.find(q => q.o === o); r.used = true;
      const done = a => { r.saved = { o, a }; save(); return { ...a, lista: view(r.key) }; }; // jos vastaus ei mennyt perille, uusi yritys saa saman tuloksen
      if (old && old.ms <= ms) { old.n = n; return done({ sija: B.indexOf(old) + 1, vanha: old.ms }); }
      if (old) B.splice(B.indexOf(old), 1); const e = { n, o, ms, e: r.err + r.show, t: new Date().toISOString().slice(0, 10) }; let i = B.findIndex(q => q.ms > ms); if (i < 0) i = B.length; B.splice(i, 0, e); B.length = Math.min(B.length, TOP);
      return done({ sija: i < TOP ? i + 1 : 0 });
    },
  };
  function result(r) { if (!r.end) return { ok: 1 }; if (!human(r)) return { ok: 1, hylatty: 1 }; const ms = score(r); return { ok: 1, ms, err: r.err, show: r.show, sija: place(r.key, ms), top: TOP }; }
  setInterval(() => { const n = Date.now(); runs.forEach((r, i) => n - r.t0 > MAXRUN + 600e3 && runs.delete(i)); }, 300e3).unref();
  return { act, saveNow, list: q => { const b = board({ mode: q.get('mode'), set: q.get('set'), reg: /^\d+$/.test(q.get('reg')) ? +q.get('reg') : q.get('reg') }); return { lista: view(b.key), n: b.n, pieni: b.n < MINN }; } };
};
module.exports.files = [__filename, K, M];
