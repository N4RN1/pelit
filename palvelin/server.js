/* Aarnin pelipalvelin. Ei riippuvuuksia: Node ja pelin oma moottori.
   Caddy ohjaa tänne osoitteet /api/*. Selaimelle päin SSE-virta, selaimelta POST. */
'use strict';
const http = require('http'), fs = require('fs'), path = require('path'), crypto = require('crypto');
const ENGINE = path.join(__dirname, '../ruskamaa/engine.js');
const X = require(ENGINE);
const PORT = +process.env.PORT || 8080, DATA = path.join(process.env.STATE_DIRECTORY || process.env.DATA || '/tmp', 'ruskamaa.json');
const MAXP = 6, MAXROOMS = 200, MIN = 60e3, DAY = 864e5;
const OFFLINE_BOT = +process.env.OFFLINE_BOT || 20e3, SLOW_BOT = +process.env.SLOW_BOT || 120e3, BOT_MS = +process.env.BOT_MS || 700;
const BOTS = ['Vilja', 'Otso', 'Hilla', 'Tuisku', 'Kuura'], ABC = 'BCDFGHJKLMNPRSTVWXYZ';
const rooms = new Map();
class Err extends Error {}
const fail = m => { throw new Err(m); };
const clean = s => String(s ?? '').normalize('NFC').replace(/[^\p{L}\p{N} _.-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 12).trim();
const hash = t => crypto.createHash('sha256').update(t).digest('hex');

/* ---------- Tallennus: pelit säilyvät uudelleenkäynnistyksen yli ---------- */
let saveT = null;
function saveNow() {
  clearTimeout(saveT); saveT = null;
  const out = [...rooms.values()].map(r => ({ code: r.code, cfg: r.cfg, seed: r.seed, gid: r.gid, log: r.game ? r.game.log : null, used: r.used, players: r.players.map(p => ({ name: p.name, key: p.key, bot: p.bot, lv: p.lv, sub: p.sub, left: p.left, host: p.host })) }));
  try { fs.writeFileSync(DATA + '.uusi', JSON.stringify(out)); fs.renameSync(DATA + '.uusi', DATA); } catch (e) { console.error('tallennus:', e.message); }
}
const save = () => { saveT = saveT || setTimeout(saveNow, 1000); };
function load() {
  let d; try { d = JSON.parse(fs.readFileSync(DATA, 'utf8')); } catch { return; }
  for (const r of d) try {
    const room = { ...r, game: null, think: 0, turnAt: Date.now(), players: r.players.map(p => ({ ...p, res: null, seen: Date.now() })) };
    if (r.log) room.game = X.Game.load({ cfg: gameCfg(room), log: r.log });
    delete room.log; rooms.set(r.code, room);
  } catch (e) { console.error('huone', r.code, 'ei auennut:', e.message); }
}
const gameCfg = r => ({ ...r.cfg, np: r.players.length, seed: r.seed });

/* ---------- Huoneet ---------- */
const online = p => !!p.res;
const pub = r => ({ code: r.code, gid: r.gid, started: !!r.game, cfg: r.cfg, players: r.players.map(p => ({ name: p.name, bot: p.bot, lv: p.lv, sub: p.sub, left: p.left, host: p.host, on: p.bot || online(p) })) });
const send = (p, ev, d) => { if (p.res) p.res.write(`event: ${ev}\ndata: ${JSON.stringify(d)}\n\n`); };
const cast = (r, ev, d) => r.players.forEach(p => send(p, ev, d));
const castRoom = r => cast(r, 'huone', pub(r));
function full(r, p) { return { me: r.players.indexOf(p), room: pub(r), game: r.game ? { gid: r.gid, cfg: { ...r.cfg, np: r.players.length }, log: r.game.log, feed: r.game.hist } : null }; }
function newCode() { for (;;) { let c = ''; for (let i = 0; i < 4; i++) c += ABC[crypto.randomInt(ABC.length)]; if (!rooms.has(c)) return c; } }
function person(name, host) { const key = crypto.randomBytes(18).toString('base64url'); return [{ name, key: hash(key), bot: false, lv: 2, sub: false, left: false, host, res: null, seen: Date.now() }, key]; }
function uniq(r, name) { if (!r.players.some(p => p.name.toLowerCase() === name.toLowerCase())) return name; for (let i = 2; ; i++) { const n = name.slice(0, 10) + ' ' + i; if (!r.players.some(p => p.name === n)) return n; } }
const bySelf = (r, token) => { const h = hash(String(token || '')); return r.players.find(p => !p.bot && !p.left && p.key === h); };
const humans = r => r.players.filter(p => !p.bot && !p.left);
function handHost(r) { if (humans(r).some(p => p.host)) return; r.players.forEach(p => p.host = false); const n = humans(r).find(online) || humans(r)[0]; if (n) n.host = true; }
function drop(r) { r.think++; r.players.forEach(p => p.res && p.res.end()); rooms.delete(r.code); save(); }

/* ---------- Pelin kulku ---------- */
function legalMove(g, m) {
  for (const k of ['r', 'x', 'y', 'seg']) if (!Number.isInteger(m[k])) return false;
  const S = g.S, pl = X.placements(S, g.drawn).find(q => q.r === m.r && q.x === m.x && q.y === m.y); if (!pl) return false;
  const j = X.mark(), cell = X.placeTile(S, pl.t, pl.r, pl.x, pl.y), ok = X.pieceOptions(S, cell, S.turn).some(o => o.seg === m.seg && !!o.h === !!m.h && !!o.recall === !!m.recall);
  X.undo(j); return ok;
}
function apply(r, m) {
  const i = r.game.log.length; r.game.play(m); r.turnAt = Date.now(); r.used = Date.now();
  cast(r, 'siirto', { gid: r.gid, i, m: r.game.log[i], d: r.game.hist[i + 1] }); save(); bots(r);
}
async function bots(r) { // tietokone pelaa, jos vuorossa on tietokone tai poistuneen paikka
  const id = ++r.think, g = r.game; if (!g || g.over) return;
  const p = r.players[g.S.turn]; if (!(p.bot || p.sub || p.left)) return;
  if (!humans(r).some(online)) return; // ketään ei ole katsomassa: odotetaan
  const t0 = Date.now(), ok = () => id === r.think && r.game === g;
  await new Promise(q => setTimeout(q, BOT_MS / 2)); if (!ok()) return;
  const it = X.think(g.S, g.drawn, g.S.turn, p.lv, Math.random); let q = it.next();
  while (!q.done) { const s = Date.now(); while (!q.done && Date.now() - s < 20) q = it.next(); if (!q.done) { await new Promise(setImmediate); if (!ok()) return; } }
  await new Promise(z => setTimeout(z, Math.max(0, BOT_MS - (Date.now() - t0)))); if (!ok()) return;
  apply(r, q.value);
}

const act = {
  asetus(r, p, d) { host(r, p); if (!['river', 'hermit', 'farm', 'short'].includes(d.k)) fail('Tuntematon asetus'); r.cfg[d.k] = !!d.v; castRoom(r); },
  botti(r, p) { host(r, p); if (r.players.length >= MAXP) fail('Peli on täynnä'); const n = BOTS.find(b => !r.players.some(q => q.name === b)); r.players.push({ name: n, key: '', bot: true, lv: 1, sub: false, left: false, host: false, res: null, seen: 0 }); castRoom(r); },
  taso(r, p, d) { host(r, p); const b = r.players[d.i]; if (b && b.bot) b.lv = (b.lv + 1) % 4; castRoom(r); },
  poista(r, p, d) { host(r, p); const b = r.players[d.i]; if (!b || b === p || b.name !== d.name) return; r.players.splice(d.i, 1); send(b, 'loppu', { m: 'Sinut poistettiin pelistä' }); if (b.res) b.res.end(); sync(r); },
  aloita(r, p) { host(r, p); if (r.players.length < 2) fail('Tarvitaan vähintään kaksi pelaajaa'); r.seed = crypto.randomInt(2 ** 32); r.gid++; r.game = new X.Game(gameCfg(r)); r.turnAt = Date.now(); sync(r); bots(r); },
  siirto(r, p, d) {
    const g = r.game; if (!g || g.over || d.gid !== r.gid) fail('Peli on jo päättynyt');
    if (d.i !== g.log.length || r.players[g.S.turn] !== p) fail('Ei ole sinun vuorosi');
    if (!d.m || !legalMove(g, d.m)) fail('Siirto ei käy'); if (p.sub) { p.sub = false; castRoom(r); } apply(r, d.m);
  },
  sijainen(r, p) { // tietokone tuuraa poissa olevaa tai kauan miettivää
    const g = r.game; if (!g || g.over) return; const q = r.players[g.S.turn]; if (q === p || q.bot || q.sub || q.left) return;
    const need = online(q) ? SLOW_BOT - (Date.now() - r.turnAt) : OFFLINE_BOT - (Date.now() - Math.max(q.seen, r.turnAt));
    if (need > 0) fail(`Odotetaan vielä ${Math.ceil(need / 1000)} s`); q.sub = true; castRoom(r); bots(r);
  },
  palaa(r, p) { if (p.sub) { p.sub = false; r.think++; castRoom(r); } },
  uusi(r, p) { host(r, p); if (!r.game || !r.game.over) fail('Peli on vielä kesken'); r.game = null; r.think++; r.players = r.players.filter(q => !q.left); r.players.push(r.players.shift()); r.players.forEach(q => q.sub = false); sync(r); },
  poistu(r, p) {
    const s = p.res; p.res = null; if (s) s.end();
    if (r.game) { p.left = true; p.key = ''; } else r.players.splice(r.players.indexOf(p), 1);
    p.host = false; if (!humans(r).length) return drop(r); handHost(r); r.game ? castRoom(r) : sync(r); bots(r);
  },
};
function host(r, p) { if (!p.host) fail('Vain pelin järjestäjä voi tehdä tämän'); }
const LOBBY = ['asetus', 'botti', 'taso', 'poista', 'aloita'];
const sync = r => r.players.forEach(p => send(p, 'tila', full(r, p)));

/* ---------- HTTP ---------- */
const hits = new Map(); // ip+laji -> [määrä, nollautuu]
function limit(ip, kind, max, ms) { const k = kind + ip, n = Date.now(); let h = hits.get(k); if (!h || h[1] < n) hits.set(k, h = [0, n + ms]); if (++h[0] > max) fail('Liian monta yritystä, odota hetki'); }
const ipOf = q => String(q.headers['x-forwarded-for'] || q.socket.remoteAddress).split(',').pop().trim();
const room = c => rooms.get(String(c || '').toUpperCase()) || fail('Peliä ei löydy. Tarkista koodi.');
const body = q => new Promise((ok, no) => { let s = ''; q.on('data', c => { s += c; if (s.length > 2000) { no(new Err('Liian iso pyyntö')); q.destroy(); } }); q.on('end', () => { try { const d = JSON.parse(s); d && typeof d === 'object' ? ok(d) : no(new Err('Virheellinen pyyntö')); } catch { no(new Err('Virheellinen pyyntö')); } }); q.on('error', no); });

const srv = http.createServer(async (q, s) => {
  const json = (c, d) => { s.writeHead(c, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }); s.end(JSON.stringify(d)); };
  try {
    const u = new URL(q.url, 'http://x'), ip = ipOf(q);
    if (q.method === 'GET' && u.pathname === '/api/tila') { let on = 0; rooms.forEach(r => r.players.forEach(p => p.res && on++)); return json(200, { ok: true, aika: new Date().toISOString().slice(0, 19) + 'Z', huoneita: rooms.size, pelaajia: on, kaynnissa_s: Math.round(process.uptime()), muisti_mb: Math.round(process.memoryUsage().rss / 1048576) }); }
    if (q.method === 'GET' && u.pathname === '/api/ruskamaa/virta') {
      const r = rooms.get(String(u.searchParams.get('k')).toUpperCase()), p = r && bySelf(r, u.searchParams.get('t'));
      s.writeHead(200, { 'content-type': 'text/event-stream; charset=utf-8', 'cache-control': 'no-store, no-transform', 'x-accel-buffering': 'no' });
      if (!p) { s.write(`event: loppu\ndata: ${JSON.stringify({ m: 'Peliä ei enää ole' })}\n\n`); return s.end(); }
      if (p.res) p.res.end(); p.res = s; p.sub = false; r.used = Date.now();
      s.on('close', () => { if (p.res === s) { p.res = null; p.seen = Date.now(); castRoom(r); } }); s.on('error', () => {});
      send(p, 'tila', full(r, p)); castRoom(r); bots(r); return;
    }
    if (q.method !== 'POST') return json(404, { m: 'Ei löydy' });
    const d = await body(q);
    if (u.pathname === '/api/ruskamaa/uusi') {
      limit(ip, 'u', 30, 60 * MIN); if (rooms.size >= MAXROOMS) fail('Palvelin on täynnä, yritä myöhemmin');
      const name = clean(d.name) || fail('Kirjoita nimesi'), [p, key] = person(name, true), code = newCode();
      rooms.set(code, { code, cfg: { river: d.river !== false, hermit: !!d.hermit, farm: d.farm !== false, short: !!d.short }, seed: 0, gid: 0, game: null, players: [p], think: 0, turnAt: 0, used: Date.now() }); save();
      return json(200, { code, token: key });
    }
    if (u.pathname === '/api/ruskamaa/liity') {
      limit(ip, 'l', 60, 10 * MIN); const name = clean(d.name) || fail('Kirjoita nimesi'), r = room(d.code);
      if (r.game) { // sama pelaaja toisella selaimella: poissa olevan paikan saa takaisin omalla nimellä
        const p = humans(r).find(p => p.name.toLowerCase() === name.toLowerCase() && !online(p)); if (!p) fail('Peli on jo alkanut. Jos olit mukana, kirjoita sama nimi kuin aiemmin.');
        const key = crypto.randomBytes(18).toString('base64url'); p.key = hash(key); save(); return json(200, { code: r.code, token: key });
      }
      if (r.players.length >= MAXP) fail('Peli on täynnä');
      const [p, key] = person(uniq(r, name), false); r.players.push(p); r.used = Date.now(); castRoom(r); save(); return json(200, { code: r.code, token: key });
    }
    if (u.pathname === '/api/ruskamaa/teko') {
      const r = room(d.code), p = bySelf(r, d.token) || fail('Et ole enää mukana tässä pelissä');
      if (!Object.hasOwn(act, d.a)) fail('Tuntematon teko'); if (LOBBY.includes(d.a) && r.game) fail('Peli on jo käynnissä');
      act[d.a](r, p, d); r.used = Date.now(); save(); return json(200, { ok: true });
    }
    json(404, { m: 'Ei löydy' });
  } catch (e) { if (!(e instanceof Err)) console.error(e); if (!s.headersSent) json(e instanceof Err ? 400 : 500, { m: e instanceof Err ? e.message : 'Palvelimella tapahtui virhe' }); }
});

setInterval(() => rooms.forEach(r => r.players.forEach(p => send(p, 'pulssi', {}))), 15e3).unref();
setInterval(() => {
  const n = Date.now(); hits.forEach((h, k) => h[1] < n && hits.delete(k));
  rooms.forEach(r => {
    const on = r.players.some(online); if (!on && n - r.used > (r.game && !r.game.over ? 7 : 1) * DAY) return drop(r);
    const h = r.players.find(p => p.host); // järjestäjän rooli siirtyy, jos hän on ollut pitkään poissa
    if (on && h && !online(h) && n - h.seen > 3 * MIN) { h.host = false; const q = humans(r).find(online); (q || h).host = true; castRoom(r); save(); }
  });
}, 30e3).unref();
// Kun GitHubista tulee uusi versio, tallenna ja sammu: systemd käynnistää uuden koodin
const ver = () => [__filename, ENGINE].map(f => { try { return hash(fs.readFileSync(f)); } catch { return ''; } }).join(); const v0 = ver();
setInterval(() => { const v = ver(); if (v !== v0 && !v.split(',').includes('')) quit(); }, 20e3).unref();
function quit() { saveNow(); process.exit(0); }
process.on('SIGTERM', quit); process.on('SIGINT', quit);
load(); srv.listen(PORT, '127.0.0.1', () => console.log('Pelipalvelin portissa', PORT, '- huoneita', rooms.size));
