/* Aarnin pelipalvelin. Ei riippuvuuksia: Node ja pelin oma moottori.
   Caddy ohjaa tänne osoitteet /api/*. Selaimelle päin SSE-virta, selaimelta POST. */
'use strict';
const http = require('http'), fs = require('fs'), path = require('path'), crypto = require('crypto');
const ENGINE = path.join(__dirname, '../ruskamaa/engine.js');
const X = require(ENGINE), PUSH = path.join(__dirname, 'push.js'), push = require(PUSH), DAILY = path.join(__dirname, 'paiva.js'), PUZZLE = path.join(__dirname, '../ruskamaa/puzzle.js'), I18N = path.join(__dirname, '../ruskamaa/i18n.js'), SCORES = path.join(__dirname, 'tulokset.js');
const PORT = +process.env.PORT || 8080, DATA = path.join(process.env.STATE_DIRECTORY || process.env.DATA || '/tmp', 'ruskamaa.json'), KEYS = path.join(path.dirname(DATA), 'push-avain.json');
const CONTACT = process.env.CONTACT || 'https://62-83-194-227.sslip.io/';
const TIMES = [0, 5, 10, 20, 30, 60, 120, 180, 300, 600, 3600, 10800, 43200, 86400, 172800, 259200, 604800, ...(process.env.TEST_TIME ? [+process.env.TEST_TIME] : [])];
const BANK = { '180+2': [180, 2], '3+2': [3, 2] }; // shakkikello: oma aika ja lisä joka siirrosta
const MAXP = 5, MAXROOMS = 200, MIN = 60e3, DAY = 864e5, IDLE = +process.env.IDLE || 30 * MIN;
const OFFLINE_BOT = +process.env.OFFLINE_BOT || 120e3, SLOW_BOT = +process.env.SLOW_BOT || 120e3, BOT_MS = +process.env.BOT_MS || 700;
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
  const out = [...rooms.values()].map(r => ({ code: r.code, cfg: r.cfg, seed: r.seed, gid: r.gid, log: r.game ? r.game.log : null, used: r.used, turnAt: r.turnAt, warned: r.warned, players: r.players.map(p => ({ name: p.name, key: p.key, bot: p.bot, lv: p.lv, sub: p.sub, left: p.left, host: p.host, push: p.push || null, kieli: p.kieli, miss: p.miss || 0, clock: p.clock })) }));
  try { fs.writeFileSync(DATA + '.uusi', JSON.stringify(out), { mode: 0o600 }); fs.renameSync(DATA + '.uusi', DATA); } catch (e) { console.error('tallennus:', e.message); }
}
const save = () => { saveT = saveT || setTimeout(saveNow, 1000); };
function load() {
  let d; try { d = JSON.parse(fs.readFileSync(DATA, 'utf8')); } catch { return; }
  for (const r of d) try {
    const room = { ...r, game: null, think: 0, turnAt: r.turnAt || Date.now(), grace: Date.now() + 30e3, players: r.players.map(p => ({ ...p, res: null, seen: Date.now() })) };
    if (r.log) room.game = X.Game.load({ cfg: gameCfg(room), log: r.log });
    delete room.log; rooms.set(r.code, room);
  } catch (e) { console.error('huone', r.code, 'ei auennut:', e.message); }
}
let keys; // ilmoitusten allekirjoitusavain syntyy ensimmäisellä käynnistyksellä ja pysyy palvelimella
try { keys = JSON.parse(fs.readFileSync(KEYS, 'utf8')); } catch { keys = push.newKeys(); try { fs.writeFileSync(KEYS, JSON.stringify(keys), { mode: 0o600 }); } catch (e) { console.error('avain:', e.message); } }
const daily = require(DAILY)(path.dirname(DATA));
const gameCfg = r => ({ ...r.cfg, np: r.players.length, seed: r.seed });

/* ---------- Huoneet ---------- */
const online = p => !!p.res;
const pub = r => ({ ver: 5, code: r.code, gid: r.gid, started: !!r.game, cfg: r.cfg, players: r.players.map(p => ({ name: p.name, bot: p.bot, lv: p.lv, sub: p.sub, left: p.left, host: p.host, on: p.bot || online(p) })), jaa: leftOf(r), k: clocks(r) });
const robot = p => p.bot || p.sub || p.left;
const quick = r => !!r.cfg.time && (!!r.cfg.inc || r.cfg.time <= 20), slack = r => quick(r) ? 700 : 2000; // verkon viive ei vie aikaa
const setTime = (cfg, v) => { if (BANK[v]) [cfg.time, cfg.inc] = BANK[v]; else if (TIMES.includes(v)) { cfg.time = v; cfg.inc = 0; } else return false; return true; };
const span = r => r.cfg.inc ? r.players[r.game.S.turn].clock ?? r.cfg.time * 1000 : r.cfg.time * 1000;
function deadline(r) { const g = r.game; if (!r.cfg.time || !g || g.over || robot(r.players[g.S.turn])) return 0; return Math.max(r.turnAt + span(r) + slack(r), r.grace || 0); }
function leftOf(r) { const d = deadline(r); return d ? Math.max(0, d - Date.now() - (quick(r) ? slack(r) : 0)) : null; }
const clocks = r => r.cfg.inc && r.game ? r.players.map(p => p.clock ?? r.cfg.time * 1000) : undefined;
function useClock(r, auto) { // siirron tehneen kello: käytetty aika pois, lisä päälle
  const p = r.players[r.game.S.turn]; if (!r.cfg.inc || robot(p)) return; const all = p.clock ?? r.cfg.time * 1000; p.clock = (auto ? 0 : Math.max(0, all - Math.max(0, Date.now() - r.turnAt - 300))) + r.cfg.inc * 1000;
}
// Jos selain ei lue viestejään, yhteys katkaistaan, jottei jono täytä muistia. Selain yhdistää itse uudelleen.
const send = (p, ev, d) => { const s = p.res; if (!s || s.destroyed) return; if (s.writableLength > 262144) return void s.destroy(); s.write(`event: ${ev}\ndata: ${JSON.stringify(d)}\n\n`); };
const cast = (r, ev, d) => r.players.forEach(p => send(p, ev, d));
const castRoom = r => cast(r, 'huone', pub(r));
function full(r, p) { return { me: r.players.indexOf(p), room: pub(r), game: r.game ? { gid: r.gid, cfg: { ...r.cfg, np: r.players.length }, log: r.game.log, feed: r.game.hist } : null }; }
function newCode() { for (;;) { let c = ''; for (let i = 0; i < 4; i++) c += ABC[crypto.randomInt(ABC.length)]; if (!rooms.has(c)) return c; } }
function person(name, host) { const key = crypto.randomBytes(18).toString('base64url'); return [{ name, key: hash(key), bot: false, lv: 2, sub: false, left: false, host, res: null, seen: Date.now() }, key]; }
function uniq(r, name) { if (!r.players.some(p => p.name.toLowerCase() === name.toLowerCase())) return name; for (let i = 2; ; i++) { const n = name.slice(0, 10) + ' ' + i; if (!r.players.some(p => p.name === n)) return n; } }
const bySelf = (r, token) => { const h = hash(String(token || '')); return r.players.find(p => !p.bot && !p.left && p.key === h); };
const humans = r => r.players.filter(p => !p.bot && !p.left);
function handHost(r) { if (humans(r).some(p => p.host)) return; r.players.forEach(p => p.host = false); const n = humans(r).find(online) || humans(r)[0]; if (n) n.host = true; }
// Täydellä palvelimella uusi peli saa hylätyn huoneen paikan. Aloitettua peliä, jossa on toinenkin ihminen, ei poisteta.
function makeRoom() {
  if (rooms.size < MAXROOMS) return true; const n = Date.now(); let old = null;
  rooms.forEach(r => { const busy = r.game && !r.game.over && humans(r).length > 1; if (!busy && !r.players.some(online) && n - r.used > IDLE && (!old || r.used < old.used)) old = r; });
  if (old) drop(old); return !!old;
}
function drop(r) { r.think++; r.players.forEach(p => p.res && p.res.end()); rooms.delete(r.code); save(); }

/* ---------- Pelin kulku ---------- */
function legalMove(g, m) {
  for (const k of ['r', 'x', 'y', 'seg']) if (!Number.isInteger(m[k])) return false;
  const S = g.S, pl = X.placements(S, g.drawn).find(q => q.r === m.r && q.x === m.x && q.y === m.y); if (!pl) return false;
  const j = X.mark(), cell = X.placeTile(S, pl.t, pl.r, pl.x, pl.y), ok = X.pieceOptions(S, cell, S.turn).some(o => o.seg === m.seg && !!o.h === !!m.h && !!o.recall === !!m.recall);
  X.undo(j); return ok;
}
function apply(r, m, auto) {
  const i = r.game.log.length; useClock(r, auto); r.game.play(m); r.turnAt = r.used = Date.now(); r.grace = 0; r.warned = false;
  cast(r, 'siirto', { gid: r.gid, i, m: r.game.log[i], d: r.game.hist[i + 1], auto, jaa: leftOf(r), k: clocks(r) }); save(); bots(r); turnNote(r);
}
/* Ilmoitukset menevät niille, joilla peli ei ole juuri nyt näkyvissä */
const { make, LANGS } = require(I18N), sanat = {};
function kieli(l) { // ilmoitukset pelaajan kielellä
  if (!l || l === 'fi' || !Object.hasOwn(LANGS, l)) return s => s; try { return sanat[l] = sanat[l] || make(JSON.parse(fs.readFileSync(path.join(__dirname, '../ruskamaa/kieli', l + '.json'), 'utf8'))); } catch { return s => s; }
}
function note(r, p, title, body, ttl) {
  if (!p || p.bot || p.left || !p.push || (online(p) && !p.hidden)) return;
  const sub = p.push, tr = kieli(p.kieli); push.push(keys, CONTACT, sub, { title: tr(title), body: tr(body), code: r.code }, ttl, 'ruskamaa-' + r.code).then(ok => { if (!ok && p.push === sub) { p.push = null; save(); } }, e => console.error('push:', e.message));
}
const dur = s => s >= 86400 ? `${Math.round(s / 86400)} vrk` : s >= 3600 ? `${Math.round(s / 3600)} t` : s >= 60 ? `${Math.round(s / 60)} min` : `${Math.round(s)} s`;
const others = (r, p) => r.players.filter(q => q !== p).map(q => q.name).join(', ');
function turnNote(r) {
  const g = r.game; if (g.over) { const mx = Math.max(...g.S.score), w = r.players.filter((p, i) => g.S.score[i] === mx).map(p => p.name).join(' ja '); r.players.forEach((p, i) => note(r, p, 'Peli päättyi', `Voittaja: ${w}. Sinulla ${g.S.score[i]} p.`, 604800)); return; }
  const p = r.players[g.S.turn]; if (robot(p) || quick(r)) return;
  note(r, p, 'Sinun vuorosi', `Pelissä: ${others(r, p)}.${r.cfg.time ? ` Aikaa ${dur(r.cfg.time)}.` : ''}`, r.cfg.time || 604800);
}
// Yhden huoneen vika ei saa kaataa muiden pelejä: huoneen kello pysähtyy, ja vika kirjataan kerran
const vika = (r, e) => { if (!r.vika) console.error('huone', r.code, e); r.vika = true; };
function clock() { const n = Date.now(); rooms.forEach(r => { if (!r.vika) try { tick(r, n); } catch (e) { vika(r, e); } }); }
function tick(r, n) { // ajan loputtua tietokone tekee yhden siirron pelaajan puolesta
  const d = deadline(r); if (!d) return; const g = r.game, p = r.players[g.S.turn], T0 = r.cfg.time * 1000;
  if (n < d) { if (T0 >= 3600e3 && !r.warned && d - n < Math.min(T0 * .25, 3 * 3600e3)) { r.warned = true; note(r, p, 'Aikasi on loppumassa', `Siirrä ennen kuin ${dur((d - n) / 1000)} kuluu, muuten tietokone siirtää puolestasi.`, (d - n) / 1000); save(); } return; }
  p.miss = (p.miss || 0) + 1; const out = p.miss >= (quick(r) ? 4 : 2);
  const mv = X.run(X.think(g.S, g.drawn, g.S.turn, 1, Math.random));
  if (out) { p.sub = true; castRoom(r); }
  if (out || !quick(r)) note(r, p, 'Aikasi loppui', out ? 'Tietokone pelaa nyt puolestasi. Avaa peli, niin pääset takaisin.' : 'Tietokone teki siirron puolestasi.', 86400);
  apply(r, mv, 1);
}
const bots = r => botti(r).catch(e => vika(r, e));
async function botti(r) { // tietokone pelaa, jos vuorossa on tietokone tai poistuneen paikka
  const id = ++r.think, g = r.game; if (!g || g.over) return;
  const p = r.players[g.S.turn]; if (!robot(p)) return;
  if (!r.players.some(q => !robot(q)) && !humans(r).some(online)) return; // jäljellä vain tietokoneita eikä katsojia
  const t0 = Date.now(), ok = () => id === r.think && r.game === g;
  await new Promise(q => setTimeout(q, BOT_MS / 2)); if (!ok()) return;
  const it = X.think(g.S, g.drawn, g.S.turn, p.lv, Math.random); let q = it.next();
  while (!q.done) { const s = Date.now(); while (!q.done && Date.now() - s < 20) q = it.next(); if (!q.done) { await new Promise(setImmediate); if (!ok()) return; } }
  await new Promise(z => setTimeout(z, Math.max(0, BOT_MS - (Date.now() - t0)))); if (!ok()) return;
  apply(r, q.value);
}

const act = {
  asetus(r, p, d) { host(r, p); if (d.k === 'time') { if (!setTime(r.cfg, d.v)) fail('Tuntematon aika'); return castRoom(r); } if (!['river', 'hermit', 'farm', 'short', 'aito'].includes(d.k)) fail('Tuntematon asetus'); r.cfg[d.k] = !!d.v; castRoom(r); },
  botti(r, p) { host(r, p); if (r.players.length >= MAXP) fail('Peli on täynnä'); const n = BOTS.find(b => !r.players.some(q => q.name === b)); r.players.push({ name: n, key: '', bot: true, lv: 1, sub: false, left: false, host: false, res: null, seen: 0 }); castRoom(r); },
  taso(r, p, d) { host(r, p); const b = r.players[d.i]; if (b && b.bot) b.lv = (b.lv + 1) % 4; castRoom(r); },
  poista(r, p, d) { host(r, p); const b = r.players[d.i]; if (!b || b === p || b.name !== d.name) return; r.players.splice(d.i, 1); send(b, 'loppu', { m: 'Sinut poistettiin pelistä' }); if (b.res) b.res.end(); sync(r); },
  aloita(r, p) { host(r, p); if (r.players.length < 2) fail('Tarvitaan vähintään kaksi pelaajaa'); r.cfg.v = 2; r.seed = crypto.randomInt(2 ** 32); r.gid++; r.game = new X.Game(gameCfg(r)); r.turnAt = Date.now(); r.grace = 0; r.warned = r.vika = false; r.players.forEach(q => { q.miss = 0; q.clock = r.cfg.time * 1000; }); sync(r); bots(r); turnNote(r); },
  siirto(r, p, d) {
    const g = r.game; if (!g || g.over || d.gid !== r.gid) fail('Peli on jo päättynyt');
    if (d.i !== g.log.length || r.players[g.S.turn] !== p) fail('Ei ole sinun vuorosi');
    if (!d.m || !legalMove(g, d.m)) fail('Siirto ei käy'); p.miss = 0; if (p.sub) { p.sub = false; castRoom(r); } apply(r, d.m);
  },
  sijainen(r, p) { // tietokone tuuraa poissa olevaa tai kauan miettivää
    const g = r.game; if (!g || g.over) return; const q = r.players[g.S.turn]; if (q === p || q.bot || q.sub || q.left) return;
    if (r.cfg.time) fail('Ajastetussa pelissä odotetaan kelloa');
    const need = online(q) ? SLOW_BOT - (Date.now() - r.turnAt) : OFFLINE_BOT - (Date.now() - Math.max(q.seen, r.turnAt));
    if (need > 0) fail(`Odotetaan vielä ${Math.ceil(need / 1000)} s`); q.sub = true; castRoom(r); bots(r);
  },
  palaa(r, p) { if (p.sub) { p.sub = false; p.miss = 0; if (r.cfg.inc) p.clock = Math.max(p.clock || 0, 5000); r.think++; if (r.game && r.players[r.game.S.turn] === p) r.turnAt = Date.now(); castRoom(r); } },
  viesti(r, p, d) { const n = Date.now(); if (!r.game || !Number.isInteger(d.v) || d.v < 0 || d.v > 9 || n - (p.said || 0) < 2000) return; p.said = n; cast(r, 'viesti', { p: r.players.indexOf(p), v: d.v }); },
  nakyvissa(r, p, d) { p.hidden = !d.v; },
  ilmoitus(r, p, d) { if (d.sub && !push.check(d.sub)) fail('Ilmoitukset eivät toimi tällä selaimella'); p.push = push.check(d.sub); p.kieli = typeof d.kieli === 'string' && Object.hasOwn(LANGS, d.kieli) ? d.kieli : 'fi'; },
  uusi(r, p) { host(r, p); if (!r.game || !r.game.over) fail('Peli on vielä kesken'); r.game = null; r.think++; r.players = r.players.filter(q => !q.left); r.players.push(r.players.shift()); r.players.forEach(q => q.sub = false); sync(r); },
  poistu(r, p) {
    const s = p.res; p.res = null; if (s) s.end();
    if (r.game) { p.left = true; p.key = ''; p.push = null; } else r.players.splice(r.players.indexOf(p), 1);
    p.host = false; if (!humans(r).length) return drop(r); handHost(r); r.game ? castRoom(r) : sync(r); bots(r);
  },
};
function host(r, p) { if (!p.host) fail('Vain pelin järjestäjä voi tehdä tämän'); }
const LOBBY = ['asetus', 'botti', 'taso', 'poista', 'aloita'];
const sync = r => r.players.forEach(p => send(p, 'tila', full(r, p)));

/* ---------- HTTP ---------- */
const hits = new Map(); // ip+laji -> [määrä, nollautuu]
function limit(ip, kind, max, ms) { const k = kind + ip, n = Date.now(); let h = hits.get(k); if (!h || h[1] < n) hits.set(k, h = [0, n + ms]); if (++h[0] > max) fail('Liian monta yritystä, odota hetki'); }
function ipOf(q) { // IPv6-liittymällä on kokonainen /64-verkko osoitteita, joten se lasketaan yhdeksi kävijäksi
  const a = String(q.headers['x-forwarded-for'] || q.socket.remoteAddress).split(',').pop().trim(); if (!a.includes(':') || a.includes('.')) return a;
  const [h, t] = a.split('::'), x = h ? h.split(':') : [], y = t ? t.split(':') : []; if (t !== undefined) while (x.length + y.length < 8) x.push('0');
  return [...x, ...y].slice(0, 4).map(v => v.replace(/^0+(?=.)/, '')).join(':');
}
const room = c => rooms.get(String(c || '').toUpperCase()) || fail('Peliä ei löydy. Tarkista koodi.');
const body = q => new Promise((ok, no) => { let s = ''; q.on('data', c => { s += c; if (s.length > 3000) { no(new Err('Liian iso pyyntö')); q.destroy(); } }); q.on('end', () => { try { const d = JSON.parse(s); d && typeof d === 'object' ? ok(d) : no(new Err('Virheellinen pyyntö')); } catch { no(new Err('Virheellinen pyyntö')); } }); q.on('error', no); });

let kartturi = null; // Kartturin vika ei saa kaataa Ruskamaata
try { const f = require(SCORES); kartturi = f(path.dirname(DATA), { fail, clean, limit, hash }); kartturi.files = f.files; } catch (e) { console.error('tulostaulu ei auennut:', e.message); }

const srv = http.createServer(async (q, s) => {
  const json = (c, d) => { s.writeHead(c, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }); s.end(JSON.stringify(d)); };
  try {
    const u = new URL(q.url, 'http://x'), ip = ipOf(q);
    limit(ip, 'k', 300, MIN); // viisi pelaajaa samassa verkossa yhdistää katkon jälkeen yhteensä noin 120 kertaa minuutissa
    if (q.method === 'GET' && u.pathname === '/api/tila') { let on = 0; rooms.forEach(r => r.players.forEach(p => p.res && on++)); return json(200, { ok: true, puzzle: daily.ok(), tulostaulu: !!kartturi, aika: new Date().toISOString().slice(0, 19) + 'Z', huoneita: rooms.size, pelaajia: on, kaynnissa_s: Math.round(process.uptime()), muisti_mb: Math.round(process.memoryUsage().rss / 1048576) }); }
    if (q.method === 'GET' && u.pathname === '/api/ruskamaa/paiva') { const d = u.searchParams.get('d') || ''; return json(200, daily.get(/^\d{4}-\d\d-\d\d$/.test(d) ? d : '')); }
    if (q.method === 'GET' && u.pathname === '/api/ruskamaa/virta') {
      const r = rooms.get(String(u.searchParams.get('k')).toUpperCase()), p = r && bySelf(r, u.searchParams.get('t'));
      s.writeHead(200, { 'content-type': 'text/event-stream; charset=utf-8', 'cache-control': 'no-store, no-transform', 'x-accel-buffering': 'no' });
      if (!p) { s.write(`event: loppu\ndata: ${JSON.stringify({ m: 'Peliä ei enää ole' })}\n\n`); return s.end(); }
      if (p.res) { send(p, 'korvattu', {}); p.res.end(); } p.res = s; p.hidden = u.searchParams.has('h'); r.used = Date.now();
      if (p.sub && !p.hidden) { p.sub = false; p.miss = 0; if (r.cfg.inc) p.clock = Math.max(p.clock || 0, 5000); r.think++; if (r.game && r.players[r.game.S.turn] === p) r.turnAt = Date.now(); }
      s.on('close', () => { if (p.res === s) { p.res = null; p.seen = Date.now(); castRoom(r); } }); s.on('error', () => {});
      send(p, 'tila', full(r, p)); castRoom(r); bots(r); return;
    }
    if (q.method === 'GET' && u.pathname === '/api/ruskamaa/avain') return json(200, { avain: keys.pub });
    if (q.method === 'GET' && u.pathname === '/api/kartturi/tulokset') return json(200, kartturi ? kartturi.list(u.searchParams) : fail('Tulostaulu ei ole käytössä'));
    if (q.method !== 'POST') return json(404, { m: 'Ei löydy' });
    const d = await body(q);
    if (u.pathname.startsWith('/api/kartturi/')) { const a = u.pathname.slice(14); if (!kartturi) fail('Tulostaulu ei ole käytössä'); return Object.hasOwn(kartturi.act, a) ? json(200, kartturi.act[a](d, ip)) : json(404, { m: 'Ei löydy' }); }
    if (u.pathname === '/api/ruskamaa/omat') { // pelaajan omat kesken olevat pelit alkuvalikkoon
      limit(ip, 'o', 600, 10 * MIN); if (!Array.isArray(d.g)) fail('Virheellinen pyyntö');
      return json(200, { g: d.g.slice(0, 12).map(z => { const r = z && rooms.get(String(z.code)), p = r && bySelf(r, z.token); if (!p) return null; const g = r.game, t = g && !g.over ? r.players[g.S.turn] : null; return { code: r.code, muut: others(r, p), alkanut: !!g, ohi: !!(g && g.over), vuoro: t ? t.name : '', oma: t === p, poistettava: !(g && g.over) && r.players.every(q => q === p || q.bot || q.left), jaa: leftOf(r) }; }) });
    }
    if (u.pathname === '/api/ruskamaa/uusi') {
      limit(ip, 'u', 30, 60 * MIN); limit(ip, 'U', 80, DAY); if (!makeRoom()) fail('Palvelin on täynnä, yritä myöhemmin');
      const name = clean(d.name) || fail('Kirjoita nimesi'), [p, key] = person(name, true), code = newCode();
      rooms.set(code, { code, cfg: { river: d.river !== false, hermit: !!d.hermit, farm: d.farm !== false, short: !!d.short, aito: !!d.aito, time: TIMES.includes(d.time) ? d.time : 0 }, seed: 0, gid: 0, game: null, players: [p], think: 0, turnAt: 0, used: Date.now() }); save();
      return json(200, { code, token: key });
    }
    if (u.pathname === '/api/ruskamaa/liity') {
      limit(ip, 'l', 60, 10 * MIN); const name = clean(d.name) || fail('Kirjoita nimesi'), r = rooms.get(String(d.code || '').toUpperCase());
      if (!r) { limit(ip, 'a', 15, 60 * MIN); room(d.code); } // koodien arvailu
      if (r.game) { // sama pelaaja toisella selaimella: poissa olevan paikan saa takaisin omalla nimellä
        const p = humans(r).find(p => p.name.toLowerCase() === name.toLowerCase() && !online(p)); if (!p) limit(ip, 'a', 15, 60 * MIN); if (!p) fail('Peli on jo alkanut. Jos olit mukana, kirjoita sama nimi kuin aiemmin.');
        const key = crypto.randomBytes(18).toString('base64url'); p.key = hash(key); save(); return json(200, { code: r.code, token: key });
      }
      if (r.players.length >= MAXP) fail('Peli on täynnä');
      const [p, key] = person(uniq(r, name), false); r.players.push(p); r.used = Date.now(); castRoom(r); save(); return json(200, { code: r.code, token: key });
    }
    if (u.pathname === '/api/ruskamaa/teko') {
      const r = room(d.code), p = bySelf(r, d.token) || fail('Et ole enää mukana tässä pelissä');
      if (typeof d.a !== 'string' || !Object.hasOwn(act, d.a)) fail('Tuntematon teko'); if (LOBBY.includes(d.a) && r.game) fail('Peli on jo käynnissä');
      act[d.a](r, p, d); r.used = Date.now(); save(); return json(200, { ok: true });
    }
    json(404, { m: 'Ei löydy' });
  } catch (e) { if (!(e instanceof Err)) console.error(e); if (!s.headersSent) json(e instanceof Err ? 400 : 500, { m: e instanceof Err ? e.message : 'Palvelimella tapahtui virhe' }); }
});

setInterval(() => rooms.forEach(r => r.players.forEach(p => send(p, 'pulssi', {}))), 15e3).unref();
setInterval(() => {
  const n = Date.now(); hits.forEach((h, k) => h[1] < n && hits.delete(k));
  rooms.forEach(r => {
    const on = r.players.some(online); if (!on && n - r.used > (r.game && !r.game.over ? 30 : 2) * DAY) return drop(r);
    const h = r.players.find(p => p.host); // järjestäjän rooli siirtyy, jos hän on ollut pitkään poissa
    if (on && h && !online(h) && n - h.seen > 3 * MIN) { h.host = false; const q = humans(r).find(online); (q || h).host = true; castRoom(r); save(); }
  });
}, 30e3).unref();
// Kun GitHubista tulee uusi versio, tallenna ja sammu: systemd käynnistää uuden koodin
const ver = () => [__filename, ENGINE, PUSH, DAILY, PUZZLE, I18N, SCORES, ...(kartturi ? kartturi.files.slice(1) : [])].map(f => { try { return hash(fs.readFileSync(f)); } catch { return ''; } }).join(); const v0 = ver();
setInterval(clock, 150).unref();
setInterval(() => { const v = ver(); if (v !== v0 && !v.split(',').includes('')) quit(); }, 20e3).unref();
function quit() { saveNow(); if (kartturi) kartturi.saveNow(); process.exit(0); }
process.on('SIGTERM', quit); process.on('SIGINT', quit);
load(); srv.listen(PORT, '127.0.0.1', () => console.log('Pelipalvelin portissa', PORT, '- huoneita', rooms.size));
