/* Ruskamaa – puzzlet: loppupelejä, joissa tulevat laatat näkyvät. Ratkaisu lasketaan
   tarkasti loppuun asti, joten oikea vastaus ei ole kenenkään arvio. Toimii selaimessa ja Nodessa. */
(function (root) {
'use strict';
const X = root.RM || require('./engine.js'), { C, R, F, M, find, winners, valueOf } = X;
let EP = 1;
// Pisteet, jos peli loppuisi tähän
function finalOf(S) {
  const ep = ++EP, out = S.score.slice();
  for (let i = 0; i < S.nc; i++) for (const s of S.cells[i].sf) {
    const f = find(s); if (f.fe === ep) continue; f.fe = ep; if (!f.ps.length || f.done) continue;
    let pts; if (f.k === F) { const q = ++EP; pts = 0; for (const a of f.adj) { const c = find(a); if (c.fq === q) continue; c.fq = q; if (c.done) pts += 3; } } else pts = valueOf(f, false);
    if (pts) for (const p of winners(f)) out[p] += pts;
  }
  return out;
}
const diff = S => { const f = finalOf(S); return f[0] - f[1]; };
// Käy läpi pelaajan p siirrot laatalla t. fn palauttaa true, kun haku voidaan lopettaa.
function each(S, t, p, fn) {
  for (const pl of X.placements(S, t)) {
    const m0 = X.mark(), cell = X.placeTile(S, pl.t, pl.r, pl.x, pl.y), opts = X.pieceOptions(S, cell, p);
    for (const o of opts) {
      const m1 = X.mark(); if (o.recall) X.recall(S, p); if (o.seg >= 0) X.placePiece(S, cell, o.seg, p, o.h); X.settle(S, cell);
      const stop = fn({ t: pl.t, r: pl.r, x: pl.x, y: pl.y, seg: o.seg, h: !!o.h, recall: !!o.recall }); X.undo(m1); if (stop) { X.undo(m0); return true; }
    }
    X.undo(m0);
  }
  return false;
}
class Slow extends Error {}
let dl = Infinity; const tick = () => { if (Date.now() > dl) throw new Slow(); };
const next = (S, q) => { let i = 0; while (i < q.length && !X.placements(S, q[i]).length) i++; return q.slice(i); }; // sopimaton laatta ohitetaan
// Voittaako pelaaja 0 varmasti, kun p on vuorossa ja jono on q?
function win(S, q, p) {
  q = next(S, q); if (!q.length) return diff(S) > 0; tick(); const rest = q.slice(1);
  if (p === 0) return rest.length ? each(S, q[0], 0, () => win(S, rest, 1)) : each(S, q[0], 0, () => diff(S) > 0);
  if (!rest.length) return !each(S, q[0], 1, () => diff(S) <= 0);
  const l = []; each(S, q[0], 1, m => { l.push([diff(S), m]); }); l.sort((a, b) => a[0] - b[0]);
  for (const [, m] of l) { const k = X.mark(); X.doMove(S, m, 1); const w = win(S, rest, 0); X.undo(k); if (!w) return false; }
  return true;
}
// Vastustajan paras vastaus: jättää mahdollisimman vähän voittavia jatkoja, tasoissa pienimmän eron
function reply(S, q) {
  q = next(S, q); if (!q.length) return null; const rest = q.slice(1); let best = null;
  each(S, q[0], 1, m => { let n = 0, v = -1e9; const r = next(S, rest); if (!r.length) { v = diff(S); n = v > 0 ? 1 : 0; } else each(S, r[0], 0, () => { const d = diff(S); if (d > 0) n++; if (d > v) v = d; }); if (!best || n < best.n || (n === best.n && v < best.v)) best = { n, v, m }; });
  return best;
}
const pack = m => [m.r, m.x, m.y, m.seg, m.h ? 1 : 0, m.recall ? 1 : 0], same = (a, m) => a[0] === m.r && a[1] === m.x && a[2] === m.y && a[3] === m.seg && !!a[4] === !!m.h && !!a[5] === !!m.recall;
const THEMES = { kaappaus: 'Kaappaus', linnake: 'Linnake', tie: 'Tie', pelto: 'Pelto', kirkko: 'Kirkko ja apostoli', torjunta: 'Torjunta' };
function theme(S, m) { // mitä voittava siirto tekee
  const a = finalOf(S), k = X.mark(), ev = [], had = new Map(); for (let i = 0; i < S.nc; i++) for (const s of S.cells[i].sf) { const f = find(s); if (f.ps.length && !f.done) had.set(f, winners(f).join()); }
  const cell = X.doMove(S, m, 0, ev), b = finalOf(S), me = b[0] - a[0], opp = b[1] - a[1]; let th;
  const mix = [...cell.sf].map(find).concat(ev.map(e => e.f)).some(f => f.ps.some(q => q.p === 0) && f.ps.some(q => q.p === 1)), kind = m.seg >= 0 ? cell.sf[m.seg].k : 0, big = ev.filter(e => e.win.includes(0)).sort((x, y) => y.pts - x.pts)[0];
  if (mix && winners0(cell, ev)) th = 'kaappaus'; else if (m.recall || (big && big.k >= M) || kind >= M) th = 'kirkko'; else if (opp < 0 && -opp >= me) th = 'torjunta'; else if (kind === F && (!big || big.pts < 4)) th = 'pelto'; else if (big) th = big.k === C ? 'linnake' : 'tie'; else if (kind === R) th = 'tie'; else if (kind === C) th = 'linnake'; else th = me > 0 ? 'pelto' : 'torjunta';
  X.undo(k); return { th, me, opp };
}
const winners0 = (cell, ev) => cell.sf.map(find).concat(ev.map(e => e.f)).some(f => f.ps.some(q => q.p === 1) && f.ps.some(q => q.p === 0) && winners(f).includes(0));

/* Yksi yritys: pelaa pelin loppuun lähes ja tutkii, onko voittavia siirtoja täsmälleen yksi */
function attempt(seed, L, ms = 4000) {
  const r = X.rng(seed), river = r() < .35, D = 2 * (6 + Math.floor(r() * 11)) + (L % 2) + (river ? 6 : 0), cfg = { np: 2, river, hermit: r() < .45, farm: r() < .85, short: false, aito: false, v: 2, max: river ? D - 12 : D, seed: Math.floor(r() * 2 ** 31) };
  if (cfg.max < 6) return null; const g = new X.Game(cfg), lv = r() < .5 ? 1 : 2;
  while (!g.over && g.log.length < D - L) g.play(X.run(X.think(g.S, g.drawn, g.S.turn, lv, r)));
  if (g.over || g.S.turn !== 0 || g.deck.length !== L - 1) return null;
  const S = g.S, now = diff(S); if (L === 1 ? now > 0 || now < -30 : now > 9 || now < -16) return null;
  const q = [g.drawn, ...g.deck], rest = q.slice(1), wins = [], tried = []; dl = Date.now() + ms; const m0 = X.mark(); let imm = 0;
  try { each(S, q[0], 0, m => { const d = diff(S); tried.push(d); if (rest.length ? win(S, rest, 1) : d > 0) wins.push({ m, d }); return wins.length > 3; }); } catch (e) { X.undo(m0); if (e instanceof Slow) return null; throw e; } finally { dl = Infinity; }
  const n = tried.length; if (!wins.length || n < 12) return null; const w0 = wins[0].m;
  if (wins.some(w => w.m.x !== w0.x || w.m.y !== w0.y || w.m.recall !== w0.recall) || wins.length > 2 || wins.some(w => w.m.seg !== w0.seg && wins.length > 1 && w.m.r === w0.r)) return null;
  const re = wins.map(w => { if (!rest.length) return null; const k = X.mark(); X.doMove(S, w.m, 0); const b = reply(S, rest); X.undo(k); return b; });
  const t = theme(S, w0), rank = tried.filter(d => d > wins[0].d).length, near = tried.filter(d => d > wins[0].d - 4).length;
  let rate = [0, 380, 820, 1200][L] + Math.log2(n / 12) * 75 + Math.min(260, rank * 22) + Math.min(110, near * 5) + (S.nc - 12) * 7 + ({ pelto: 130, torjunta: 170, kaappaus: 90, kirkko: 30, tie: 20 }[t.th] || 0) + (w0.recall ? 90 : 0) + (re[0] && L === 3 ? Math.max(0, 5 - re[0].n) * 45 : 0);
  return { c: cfg, l: g.log.slice(), L, w: wins.map(w => pack(w.m)), re: re.map(b => b && pack(b.m)), th: t.th, r: Math.round(Math.max(400, Math.min(2300, rate)) / 10) * 10 };
}
// Ensimmäinen kelvollinen puzzle siemenestä alkaen; lo–hi rajaa vaikeuden
function make(seed, L, lo = 0, hi = 9999, ms = 60e3) { const t0 = Date.now(); let best = null; for (let i = 0; Date.now() - t0 < ms; i++) { const z = attempt((seed + i * 7919) >>> 0, L); if (!z) continue; if (z.r >= lo && z.r <= hi) return z; const e = q => Math.max(lo - q.r, q.r - hi); if (!best || e(z) < e(best)) best = z; } return best; }
// Tarkistus: ratkaisu voittaa ja kaikki muut siirrot häviävät tai jäävät tasan
function verify(z) {
  const g = X.Game.load({ cfg: z.c, log: z.l }), rest = Array.from(g.deck); let ok = 0, bad = 0;
  each(g.S, g.drawn, 0, m => { const w = rest.length ? win(g.S, rest, 1) : diff(g.S) > 0; if (w) z.w.some(a => same(a, m)) ? ok++ : bad++; }); return ok === z.w.length && !bad;
}
root.PUZZLE = { finalOf, diff, each, win, reply, theme, attempt, make, verify, pack, same, THEMES };
if (typeof module !== 'undefined') module.exports = root.PUZZLE;
})(typeof self !== 'undefined' ? self : globalThis);
