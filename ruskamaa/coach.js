/* Ruskamaa – valmentaja: siirtojen vertailu, selitykset, vihjeet ja harjoitusten haku.
   Kaikki luvut tulevat moottorin arviosta, joten selitys ja arvio eivät voi olla eri mieltä. */
(function (root) {
'use strict';
const X = root.RM, { C, R, F, M, G, find, winners, NT } = X;

const ALUE = { [C]: ['linnake', 'linnakkeen', 'linnaketta', 'linnakkeeseen'], [R]: ['tie', 'tien', 'tietä', 'tielle'], [M]: ['kirkko', 'kirkon', 'kirkkoa', 'kirkkoon'], [G]: ['leikkipuisto', 'leikkipuiston', 'leikkipuistoa', 'leikkipuistoon'], [F]: ['pelto', 'pellon', 'peltoa', 'pellolle'] };
const GEN = { Vilja: 'Viljan', Otso: 'Otson', Hilla: 'Hillan', Tuisku: 'Tuiskun' }, INTO = { [C]: 'linnakkeeseen', [R]: 'tiehen', [F]: 'peltoon', [M]: 'kirkkoon', [G]: 'leikkipuistoon' };
const num = (v, d = 1) => (Math.round(v * 10 ** d) / 10 ** d).toFixed(d).replace('.', ',').replace(/,0$/, '');
const pct = v => Math.round(Math.max(0, Math.min(.99, v)) * 100) + ' %';
const same = (a, b) => a.x === b.x && a.y === b.y && a.r === b.r && a.seg === b.seg && !!a.h === !!b.h && !!a.recall === !!b.recall;

/* Eri teemat: johdatteleva kysymys (vihje 1) ja periaate, jota siirto noudattaa */
const THEME = {
  close: { name: 'Sulkeminen', q: 'Onko jokin alueesi yhden laatan päässä valmiista? Mieti, mitä saat sulkemisesta pisteiden lisäksi.',
    p: 'Valmis linnake antaa 2 p laatalta, keskeneräinen lopussa vain 1 p. Tien pistemäärä ei muutu, mutta kummassakin kulkija palaa käteen ja voit aloittaa sillä uuden alueen. Siksi pieni varma sulkeminen voittaa usein ison epävarman suunnitelman.' },
  block: { name: 'Estäminen', q: 'Mikä vastustajan alue on arvokkain? Voisitko tehdä sen sulkemisesta niin hankalaa, että sopivia laattoja on enää vähän?',
    p: 'Keinoja on kaksi. Voit asettaa laatan aukon viereen, jolloin aukko vaatii useamman oikean reunan, tai liittää alueeseen laatan, joka avaa lisää aukkoja. Kummassakin sopivien laattojen määrä romahtaa ja kulkija jää jumiin.' },
  join: { name: 'Liittyminen', q: 'Voisitko aloittaa oman alueen, joka myöhemmin kasvaa kiinni vastustajan alueeseen?',
    p: 'Varattuun alueeseen ei saa asettaa kulkijaa, mutta kaksi erillistä aluetta saa yhdistää. Tasatilanteessa molemmat saavat täydet pisteet, joten vastustajan iso etu katoaa kokonaan.' },
  farm: { name: 'Talonpojan ajoitus', q: 'Mikä pelto koskettaa eniten linnakkeita, ja onko se vielä vapaa?',
    p: 'Talonpoika ei palaa käteen koskaan. Aikaisin asetettu maksaa siis monta käyttökertaa, myöhään asetettu ei ehdi enää parhaalle pellolle. Hyvä hetki on silloin, kun pellon ympärillä on jo valmiita linnakkeita ja joku muu voisi ehtiä ensin.' },
  circle: { name: 'Kirkko', q: 'Kuinka monta ympäröivää ruutua on jo täynnä, ja täyttyvätkö loput muiden siirroilla ilmaiseksi?',
    p: 'Kirkko tuottaa pisteen jokaisesta ympärilleen tulevasta laatasta, myös vastustajien asettamista. Aseta kirkko tiiviiseen kohtaan ja jatka muuta rakentamista sen vieressä: yksi laatta tekee silloin kaksi asiaa.' },
  start: { name: 'Uusi alue', q: 'Missä uusi kulkija palaisi nopeimmin takaisin? Katso aukkoja, joihin sopii moni laatta.',
    p: 'Kulkijan arvo on siinä, kuinka usein sitä ehtii käyttää. Aloita alue, jonka sulkee moni jäljellä oleva laatta, ja vältä alueita, joissa on monta avointa reunaa yhtä aikaa.' },
  grow: { name: 'Kasvattaminen', q: 'Voisitko lisätä pisteitä alueeseen, jossa sinulla on jo kulkija?',
    p: 'Jo varatun alueen kasvattaminen tuottaa pisteitä ilman uutta kulkijaa. Se kannattaa niin kauan kuin aukkojen määrä ei kasva: jokainen uusi aukko pienentää valmistumisen todennäköisyyttä.' },
  save: { name: 'Kulkijan säästäminen', q: 'Tarvitseeko tähän laattaan kulkijaa ollenkaan? Laske, montako sinulla on vielä kädessä.',
    p: 'Viimeinen kulkija kädessä on arvokas, koska ilman sitä et voi hyödyntää seuraavaa hyvää laattaa. Kahden pisteen tie ei ole sen arvoinen, jos kulkija jää sinne pitkäksi aikaa.' },
  place: { name: 'Laatta ilman kulkijaa', q: 'Kädessä ei ole kulkijaa. Kenelle tästä laatasta on hyötyä, ja kenelle siitä voisi olla haittaa?',
    p: 'Laatta tekee työtä ilman kulkijaakin: se voi tukkia vastustajan aukon, täyttää oman kirkon ympäristöä tai pitää omat aukkosi helppoina sulkea.' },
  recall: { name: 'Apostolin kutsuminen', q: 'Tuottaako apostolisi vielä uusia pisteitä siellä missä se on?',
    p: 'Apostolin saa kutsua takaisin milloin vain vuorolla, jolla ei aseta kulkijaa. Kun ympäriltä puuttuu enää hankalia ruutuja, pisteet kannattaa ottaa heti ja lähettää apostoli uuteen paikkaan.' },
};

/* Mitä siirto konkreettisesti tekee */
function facts(S, mv, p) {
  X.analyse(S);
  const pre = [], seen = new Set();
  for (let i = 0; i < S.nc; i++) for (const s of S.cells[i].sf) {
    const f = find(s); if (seen.has(f) || !f.ps.length || f.done) continue; seen.add(f);
    pre.push({ f, p: f.k === F ? 0 : f.p, n: f.k >= M ? f.n : f.tl ? f.tl.length + f.sh : 0, w: f.w.slice(), k: f.k, m: f.sl ? f.sl.length : 0 });
  }
  const m = X.mark(), ev = [], cell = X.doMove(S, mv, p, ev), ap = X.appraise(S), o = { ev: ev.map(e => ({ k: e.k, pts: e.pts, win: e.win, back: e.ps.filter(q => q.p === p).length, recall: e.recall })), block: null, join: null, grow: null, piece: null };
  for (const a of pre) {
    const g = find(a.f); if (g.done || a.k === F && g.w[p] === a.w[p]) continue;
    const mine = a.w[p] > 0, opp = a.w.findIndex((v, i) => v > 0 && i !== p);
    if (!mine && g.w[p] > 0) { if (!o.join || a.n > o.join.n) o.join = { k: a.k, q: opp, n: a.n }; continue; }
    if (a.k >= F && a.k !== C) continue;
    const val = (a.k === C ? 2 : 1) * a.n;
    if (!mine && opp >= 0 && g.p < a.p - .1) { const d = (a.p - g.p) * val; if (!o.block || d > o.block.d) o.block = { k: a.k, q: opp, from: a.p, to: g.p, d, n: a.n }; }
    const n = g.tl.length + g.sh;
    if (mine && n > a.n && (!o.grow || n > o.grow.n)) o.grow = { k: a.k, n, add: n - a.n, p: g.p, from: a.p, m: g.sl.length };
  }
  if (mv.seg >= 0) {
    const f = find(cell.sf[mv.seg]);
    if (!f.done) {
      o.piece = { k: f.k, h: mv.h, p: f.p, n: f.k >= M ? f.n : f.tl.length, m: f.sl ? f.sl.length : 0, cl: f.cl || 0, ex: f.ex || 0, op: f.open };
      if (f.k === F) { const s = new Set(f.adj.map(find)); let a = 0, b = 0; s.forEach(c => c.done ? a++ : b++); o.piece.done = a; o.piece.open = b; }
    }
  }
  o.left = S.left[p]; o.bag = S.total; o.turns = Math.round(S.total / S.np);
  const oth = X.utility(ap, p) - ap[p].sum;
  o.parts = { now: ap[p].score - S.score0, open: ap[p].city + ap[p].road + ap[p].circle, field: ap[p].field, hand: ap[p].hand, opp: oth };
  X.undo(m);
  return o;
}
function themeOf(f, mv, p) {
  if (mv.recall) return 'recall';
  const own = f.ev.filter(e => e.win.includes(p)).reduce((a, e) => a + e.pts, 0);
  if (own >= 4) return 'close';
  if (f.join && f.join.k !== R && f.join.n >= 3) return 'join';
  if (f.block && f.block.d > 2.5) return 'block';
  if (own) return 'close';
  if (f.piece) return f.piece.k === F ? 'farm' : f.piece.k >= M ? 'circle' : 'start';
  if (f.grow) return 'grow';
  return f.left ? 'save' : 'place';
}
/* Lauseet: mitä siirto tekee, luvut mukana */
function tell(f, mv, p, names) {
  const out = [];
  for (const e of f.ev) {
    if (e.recall) out.push(`Apostoli palaa ja tuo ${e.pts} p heti.`);
    else if (e.win.includes(p)) out.push(`Sulkee ${ALUE[e.k][1]}: +${e.pts} p heti${e.back ? ', ja kulkija palaa käteen' : ''}.`);
    else if (e.win.length) out.push(`Sulkee ${GEN[names[e.win[0]]]} ${ALUE[e.k][1]}, josta hän saa ${e.pts} p.`);
  }
  if (f.join) out.push(`Yhdistää sinut ${GEN[names[f.join.q]]} ${INTO[f.join.k]}, joten hänen etunsa siinä katoaa tai siirtyy enemmistölle.`);
  if (f.block && f.block.d > .8) out.push(`${GEN[names[f.block.q]]} ${ALUE[f.block.k][1]} valmistuminen vaikeutuu: ${pct(f.block.from)} → ${pct(f.block.to)}.`);
  if (f.grow) out.push(`Kasvattaa omaa ${ALUE[f.grow.k][2]} (${f.grow.k === C ? 'koko' : 'pituus'} nyt ${f.grow.n}). ${f.grow.p < .05 ? 'Se jää luultavasti kesken, mutta tuo silti pisteen laatalta.' : `Se valmistuu noin ${pct(f.grow.p)} todennäköisyydellä.`}`);
  if (f.piece) {
    const q = f.piece;
    if (q.k === F) out.push(`Talonpoika pellolle. ${q.done ? `Reunalla on jo ${q.done === 1 ? 'yksi valmis linnake' : q.done + ' valmista linnaketta'} (${3 * q.done} p)${q.open ? ` ja ${q.open} kesken` : ''}.` : q.open ? `Reunalla on ${q.open === 1 ? '' : q.open + ' '}${q.open === 1 ? 'yksi keskeneräinen linnake, 3 p jos se valmistuu' : 'keskeneräistä linnaketta, 3 p jokaisesta valmistuvasta'}.` : 'Linnakkeita ei vielä ole.'}${q.op >= 5 && f.turns > 5 ? ` Avoimia reunoja on ${Math.ceil(q.op / 2)}, joten pelto ehtii vielä kasvaa.` : ''}`);
    else if (q.k >= M) out.push(`${q.h ? 'Apostoli' : 'Kulkija'} ${ALUE[q.k][3]}: ${q.n}/9 laattaa paikallaan, odotus noin ${num(q.n + q.ex, 0)} p.`);
    else out.push(`Uusi kulkija ${ALUE[q.k][3]}: ${q.m === 1 ? `yksi aukko, jonka sulkee ${q.cl} pussin ${f.bag} laatasta` : `${q.m} avointa kohtaa`}, ${q.p < .05 ? 'jää luultavasti kesken' : `valmistuu noin ${pct(q.p)} todennäköisyydellä`}.`);
  } else if (mv.seg < 0 && !mv.recall && !f.ev.length) out.push(f.left ? `Kulkija jää käteen (${f.left} jäljellä, vuoroja noin ${f.turns}).` : `Ei kulkijaa asetettavaksi, vuoroja jäljellä noin ${f.turns}.`);
  if (!out.length) out.push('Täyttää paikan avaamatta mitään vastustajille.');
  return out;
}

/* Kaikki siirrot arvoineen; parhaille lisäksi vastustajan parhaan vastauksen vaikutus */
function* evaluate(S, t, p, extra) {
  const all = X.allMoves(S, t, p, X.deep).sort((a, b) => b.v - a.v);
  yield;
  if (!all.length) return { all, top: [] };
  const top = all.slice(0, 6);
  if (extra) { const e = all.find(m => same(m, extra)); if (e && !top.includes(e)) top.push(e); }
  for (const m of top) m.raw = m.v;
  if (S.total > 0) yield* X.refine(S, p, top, { top: top.length, tiles: 7, ms: 1e9 });
  top.sort((a, b) => b.v - a.v);
  return { all, top };
}
function explain(S, mv, p, names) {
  S.score0 = S.score[p];
  const f = facts(S, mv, p), th = themeOf(f, mv, p);
  const parts = { ...f.parts, reply: (mv.v ?? 0) - (mv.raw ?? mv.v ?? 0) };
  return { theme: th, f, parts, lines: tell(f, mv, p, names) };
}
const GRADES = [[.6, 'Paras tai lähes paras', 'a'], [1.8, 'Hyvä siirto', 'b'], [4, 'Epätarkka', 'c'], [99, 'Kallis siirto', 'd']];
const grade = loss => GRADES.find(g => loss <= g[0]) || GRADES[3];

/* Harjoituksen haku: pelataan tietokoneiden kesken ja etsitään tilanne, jossa
   houkutteleva siirto on selvästi huonompi kuin paras. */
function* puzzle(seed, want, names, cfg0) {
  for (let k = 0; k < 60; k++) {
    const sd = seed + k * 7919, rnd = X.rng(sd), cfg = { np: 2, river: false, hermit: rnd() < .4, farm: true, short: rnd() < .5, seed: sd, ...cfg0 };
    const g = new X.Game(cfg), from = 8 + Math.floor(rnd() * 26);
    let n = 0;
    while (!g.over && n < from) { g.play(X.run(X.think(g.S, g.drawn, g.S.turn, 2, g.ai))); if (++n % 6 === 0) yield; }
    for (let tries = 0; tries < 4 && !g.over; tries++) {
      if (g.S.turn === 0) {
        const z = yield* pick(g, want, names); if (z) return z;
      }
      g.play(X.run(X.think(g.S, g.drawn, g.S.turn, 2, g.ai))); if (!g.over && g.S.turn !== 0) g.play(X.run(X.think(g.S, g.drawn, g.S.turn, 2, g.ai)));
      yield;
    }
  }
  return null;
}
function* pick(g, want, names) {
  const S = g.S, r = yield* evaluate(S, g.drawn, 0), best = r.top[0]; if (!best) return null;
  const ex = explain(S, best, 0, names); if (want && ex.theme !== want) return null;
  const nv = X.allMoves(S, g.drawn, 0, X.naive).sort((a, b) => b.v - a.v);
  const dec = [], far = (a, b) => a.x !== b.x || a.y !== b.y || a.seg !== b.seg;
  for (const c of [nv[0], nv[1], nv[2], ...r.all.slice(4, 40)]) {
    if (!c || same(c, best) || !far(c, best) || dec.some(d => !far(c, d))) continue;
    const rr = yield* evaluateOnly(S, 0, r.all.find(m => same(m, c)), g.drawn);
    if (best.v - rr.v < 2.2 || best.v - rr.v > 14) continue;
    dec.push(rr); if (dec.length === 2) break;
  }
  if (dec.length < 2) return null;
  return { cfg: g.cfg, log: g.log.slice(), theme: ex.theme, best, dec };
}
function* evaluateOnly(S, p, mv) {
  if (mv.raw === undefined) { mv.raw = mv.v; if (S.total > 0) yield* X.refine(S, p, [mv], { one: 1, tiles: 7, ms: 1e9 }); }
  return mv;
}

root.COACH = { THEME, facts, themeOf, tell, evaluate, explain, grade, same, num, pct, puzzle, pick, ALUE };
if (typeof module !== 'undefined') module.exports = root.COACH;
})(typeof self !== 'undefined' ? self : globalThis);
