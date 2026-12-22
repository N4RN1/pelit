/* Ruskamaa – pelimoottori: laatat, säännöt, pisteytys ja tekoäly.
   Ei riipu selaimesta, joten samaa tiedostoa voi ajaa myös Nodessa (testit). */
(function (root) {
'use strict';

/* ---------- Vakiot ---------- */
// Alueiden lajit
const C = 1, R = 2, W = 3, F = 4, M = 5, G = 6;
// linnake, tie, joki, pelto, kirkko, marjamaa
const KIND = { 1: 'city', 2: 'road', 3: 'river', 4: 'field', 5: 'circle', 6: 'berry' };
// Reunat: 0 pohjoinen, 1 itä, 2 etelä, 3 länsi. Puolikkaat: 2e ja 2e+1 myötäpäivään.
const DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0];
const SPAN = 145, MID = 72;
const DK = [-SPAN, 1, SPAN, -1];
const keyOf = (x, y) => (y + MID) * SPAN + (x + MID);

/* ---------- Laatat ----------
   n  = kappalemäärä, c = linnakealueiden reunat, a = missä linnakkeissa on aitta,
   r  = tiet (reunat), end = mihin yksireunainen tie päättyy, fire = liikenneympyrä risteyksessä,
   m  = kirkko, w = joki, g = marjamaa (vain erakko-lisäosassa) */
const DEF = [
  { id: 'kirkko', n: 3, o: 4, m: 1 },
  { id: 'kirkko-tie', n: 2, o: 2, m: 1, r: [[2]] },
  { id: 'kirkko-kaksi', n: 1, m: 1, r: [[1], [3]] },
  { id: 'linna4', n: 1, o: 1, c: [[0, 1, 2, 3]], a: [0] },
  { id: 'linna3', n: 2, o: 2, c: [[3, 0, 1]] },
  { id: 'linna3-aitta', n: 1, o: 1, c: [[3, 0, 1]], a: [0] },
  { id: 'linna3-portti', n: 2, o: 1, c: [[3, 0, 1]], r: [[2]], end: [[.5, .74]] },
  { id: 'linna3-portti-aitta', n: 1, o: 2, c: [[3, 0, 1]], a: [0], r: [[2]], end: [[.5, .74]] },
  { id: 'kulma', n: 2, o: 1, c: [[0, 1]], g: 1 },
  { id: 'kulma-aitta', n: 2, o: 1, c: [[0, 1]], a: [0] },
  { id: 'kulma-tie', n: 2, o: 3, c: [[0, 1]], r: [[2, 3]] },
  { id: 'kulma-tie-aitta', n: 2, o: 2, c: [[0, 1]], a: [0], r: [[2, 3]] },
  { id: 'käytävä', n: 2, o: 1, c: [[0, 2]] },
  { id: 'käytävä-aitta', n: 1, o: 2, c: [[0, 2]], a: [0] },
  { id: 'käytävä-portit', n: 1, c: [[0, 2]], r: [[1], [3]], end: [[.76, .5], [.24, .5]] },
  { id: 'vastakkain', n: 2, o: 1, c: [[0], [2]], g: 1 },
  { id: 'vastakkain-tie', n: 2, c: [[0], [2]], r: [[1, 3]] },
  { id: 'kaksi-kulmaa', n: 2, o: 1, c: [[0], [1]], g: 1 },
  { id: 'kaksi-kulmaa-tie', n: 2, c: [[0], [1]], r: [[2, 3]] },
  { id: 'kolmikko', n: 1, c: [[0], [1], [3]] },
  { id: 'päätylinna', n: 1, o: 4, c: [[0]] },
  { id: 'päätylinna-marja', n: 2, o: 1, c: [[0]], g: 1 },
  { id: 'aloitus', n: 4, o: 4, c: [[0]], r: [[1, 3]] },
  { id: 'linna-vasen', n: 3, o: 3, c: [[0]], r: [[2, 3]] },
  { id: 'linna-oikea', n: 3, o: 3, c: [[0]], r: [[1, 2]] },
  { id: 'linna-risteys', n: 3, o: 3, c: [[0]], r: [[1], [2], [3]], fire: 1 },
  { id: 'linna-portti', n: 2, c: [[0]], r: [[2]], end: [[.5, .26]] },
  { id: 'suora', n: 5, o: 7, r: [[0, 2]] },
  { id: 'suora-marja', n: 1, o: 1, r: [[0, 2]], g: 1 },
  { id: 'mutka', n: 5, o: 8, r: [[2, 3]] },
  { id: 'mutka-marja', n: 2, o: 1, r: [[2, 3]], g: 1 },
  { id: 'haara', n: 3, o: 4, r: [[1], [2], [3]], fire: 1 },
  { id: 'risteys', n: 1, o: 1, r: [[0], [1], [2], [3]], fire: 1 },
  { id: 'kaksi-mutkaa', n: 2, r: [[0, 1], [2, 3]] },
  { id: 'lato', n: 1, r: [[2]], fire: 1 },
  // Joki
  { id: 'lähde', river: 1, w: [[2]] },
  { id: 'järvi', river: 1, w: [[0]], lake: 1 },
  { id: 'joki-suora', river: 1, w: [[0, 2]], g: 1 },
  { id: 'joki-mutka', river: 2, o: 1, w: [[2, 3]] },
  { id: 'joki-silta', river: 1, o: 1, w: [[0, 2]], r: [[1, 3]] },
  { id: 'joki-linnat', river: 1, o: 1, w: [[0, 2]], c: [[1], [3]] },
  { id: 'joki-kääntö', river: 1, w: [[0, 2]], c: [[1]], r: [[3]], end: [[.27, .5]], fire: [[.27, .5]] },
  { id: 'joki-kulma', river: 1, o: 1, w: [[2, 3]], c: [[0, 1]] },
  { id: 'joki-tie', river: 1, o: 1, w: [[2, 3]], r: [[0, 1]] },
  { id: 'joki-kirkko', river: 1, w: [[2, 3]], m: [.63, .37] },
  { id: 'joki-porttisilta', river: 1, o: 1, w: [[0, 2]], c: [[1]], r: [[3]], end: [[.74, .5]] },
  { id: 'joki-parit', river: 1, w: [[2, 3]], c: [[0], [1]] },
  // Vain aidossa sarjassa (o): samat reunat ja lukumäärät kuin alkuperäisessä lautapelissä.
  // Uudet laatat lisätään aina loppuun, jotta tallennetut pelit aukeavat samanlaisina.
  { id: 'linna3-marja', n: 0, o: 1, c: [[3, 0, 1]], g: 1 },
  { id: 'kulma-sileä', n: 0, o: 2, c: [[0, 1]] },
  { id: 'kulma-aitta-marja', n: 0, o: 1, c: [[0, 1]], a: [0], g: 1 },
  { id: 'vastakkain-sileä', n: 0, o: 2, c: [[0], [2]] },
  { id: 'kaksi-kulmaa-sileä', n: 0, o: 1, c: [[0], [1]] },
  { id: 'joki-suora-sileä', river: 1, n: 0, o: 2, w: [[0, 2]] },
  { id: 'joki-mutka-marja', river: 1, n: 0, o: 1, w: [[2, 3]], g: 1 },
  { id: 'joki-kirkko-tie', river: 1, n: 0, o: 1, w: [[1, 3]], bend: .25, m: [.5, .33], r: [[2]], end: [[.5, .5]] },
  { id: 'lähde-tie', river: 1, n: 0, w: [[2]], r: [[0, 1]] }, // tien kurvi lähteen vieressä jakaa pellot
  { id: 'järvi-kirkko', river: 1, n: 0, w: [[0]], lake: 1, at: [.47, .39], m: [.7, .7] },
];
const START = DEF.findIndex(d => d.id === 'aloitus');
const SOURCE = DEF.findIndex(d => d.id === 'lähde');
const LAKE = DEF.findIndex(d => d.id === 'järvi');
const SOURCE2 = DEF.findIndex(d => d.id === 'lähde-tie'), LAKE2 = DEF.findIndex(d => d.id === 'järvi-kirkko');
const ENDS = [SOURCE, LAKE, SOURCE2, LAKE2];
// Montako laattaa t pelissä on alussa. cfg.aito = vain alkuperäisen pelin laatat, cfg.v = sääntöversio (2: uusi lähde)
function countIn(cfg, t) {
  const d = DEF[t]; if (d.river) return !cfg.river || ENDS.includes(t) ? 0 : cfg.aito ? d.o || 0 : d.n ?? d.river;
  const n = (cfg.aito ? d.o : d.n) || 0; return (cfg.short ? Math.ceil(n / 2) : n) - (!cfg.river && t === START ? 1 : 0);
}
const deckSize = cfg => DEF.reduce((a, d, t) => a + countIn(cfg, t), cfg.river ? 1 : 0);

/* ---------- Geometria (yhteinen kuvitukselle ja säännöille) ---------- */
const EDGE_MID = [[.5, 0], [1, .5], [.5, 1], [0, .5]];
const CORNER = [[0, 0], [1, 0], [1, 1], [0, 1]]; // reunan e alku on CORNER[e]

function bez3(a, b, c, d, n) {
  const out = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, u = 1 - t;
    out.push([u * u * u * a[0] + 3 * u * u * t * b[0] + 3 * u * t * t * c[0] + t * t * t * d[0],
              u * u * u * a[1] + 3 * u * u * t * b[1] + 3 * u * t * t * c[1] + t * t * t * d[1]]);
  }
  return out;
}
// Pisteen kierto laatan sisällä r neljänneskierrosta myötäpäivään
function rotP(p, r) {
  let [x, y] = p;
  for (let i = 0; i < (r & 3); i++) [x, y] = [1 - y, x];
  return [x, y];
}
// Linnakkeen muurit: kaaret peräkkäisten ei-linnakereunojen yli
function cityWalls(edges) {
  const has = e => edges.includes((e + 4) & 3), walls = [];
  if (edges.length === 4) return walls;
  for (let e = 0; e < 4; e++) {
    if (!has(e) || has(e + 1)) continue;
    let len = 1; while (!has(e + 1 + len)) len++;
    // Kaari alkaa reunan e lopusta; lasketaan e=0-asennossa ja kierretään
    let a = [1, 0], b, c, d;
    if (len === 3) { b = [.82, .37]; c = [.18, .37]; d = [0, 0]; }
    else if (len === 2) { a = [1, 0]; b = [.66, .22]; c = [.22, .66]; d = [0, 1]; }
    else { b = [.72, .2]; c = [.72, .8]; d = [1, 1]; }
    walls.push([a, b, c, d].map(p => rotP(p, e)));
  }
  return walls;
}
function cityPoly(edges) {
  if (edges.length === 4) return CORNER.slice();
  const has = e => edges.includes((e + 4) & 3), walls = cityWalls(edges), pts = [];
  let w = 0;
  for (let e = 0; e < 4; e++) {
    if (!has(e)) continue;
    pts.push(CORNER[e], CORNER[(e + 1) & 3]);
    if (!has(e + 1)) pts.push(...bez3(...walls[w++], 20).slice(1));
  }
  return pts;
}
function linePath(edges, end) {
  const a = EDGE_MID[edges[0]];
  if (edges.length === 1) {
    const e = end || [.5, .5], out = [];
    for (let i = 0; i <= 12; i++) out.push([a[0] + (e[0] - a[0]) * i / 12, a[1] + (e[1] - a[1]) * i / 12]);
    return out;
  }
  const b = EDGE_MID[edges[1]], m = [.5, .5];
  const q = p => [p[0] + (m[0] - p[0]) * .72, p[1] + (m[1] - p[1]) * .72];
  return bez3(a, q(a), q(b), b, 24);
}
function inPoly(p, poly) {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if ((yi > p[1]) !== (yj > p[1]) && p[0] < (xj - xi) * (p[1] - yi) / (yj - yi) + xi) c = !c;
  }
  return c;
}
function distPath(p, path) {
  let best = 9;
  for (let i = 1; i < path.length; i++) {
    const [ax, ay] = path[i - 1], [bx, by] = path[i], dx = bx - ax, dy = by - ay;
    let t = ((p[0] - ax) * dx + (p[1] - ay) * dy) / (dx * dx + dy * dy || 1e-9);
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    const d = Math.hypot(p[0] - ax - t * dx, p[1] - ay - t * dy);
    if (d < best) best = d;
  }
  return best;
}

/* Laatan alueet johdetaan suoraan kuvasta: ruudukko täytetään linnakkeilla, teillä ja
   joella, ja loput ruudut tulvatäytetään pelloiksi. Näin kuva ja säännöt eivät voi erota. */
const GN = 50;
function build(def) {
  const N = GN, lab = new Int8Array(N * N).fill(-1), segs = [], roadW = .036, rivW = .075;
  const pt = i => [((i % N) + .5) / N, (Math.floor(i / N) + .5) / N];
  const geo = { cities: [], roads: [], rivers: [], fires: [], circle: null, berry: null, aittas: [] };
  (def.c || []).forEach((e, i) => {
    const poly = cityPoly(e);
    geo.cities.push({ edges: e, poly, walls: cityWalls(e) });
    segs.push({ k: C, e, sh: (def.a || []).includes(i) ? 1 : 0, poly });
  });
  (def.r || []).forEach((e, i) => {
    let end = (def.end || [])[i];
    if (def.m && e.length === 1 && !end) { const a = EDGE_MID[e[0]]; end = [.5 + (a[0] - .5) * .42, .5 + (a[1] - .5) * .42]; }
    const path = linePath(e, end);
    geo.roads.push(path); segs.push({ k: R, e, path });
  });
  const mid = def.at || [.5, .5];
  (def.w || []).forEach(e => { const path = def.bend ? Array.from({ length: 25 }, (_, i) => [1 - i / 24, .5 + def.bend * Math.sin(i / 24 * Math.PI) ** 2]) : linePath(e, def.at); geo.rivers.push(path); segs.push({ k: W, e, path }); });
  if (def.fire) geo.fires = def.fire === 1 ? [[.5, .5]] : def.fire;
  if (def.m) { geo.circle = def.m === 1 ? [.5, .5] : def.m; segs.push({ k: M, e: [], pos: geo.circle }); }
  for (let i = 0; i < N * N; i++) {
    const p = pt(i);
    segs.forEach((s, j) => {
      if (s.k === C && inPoly(p, s.poly)) lab[i] = j;
      else if (s.k === W && (distPath(p, s.path) < rivW || (s.e.length === 1 && Math.hypot(p[0] - mid[0], p[1] - mid[1]) < .2))) lab[i] = j;
      else if (s.k === M && Math.hypot(p[0] - s.pos[0], p[1] - s.pos[1]) < .19) lab[i] = j;
    });
    segs.forEach((s, j) => { if (s.k === R && distPath(p, s.path) < roadW) lab[i] = j; });
    if (geo.fires.some(f => Math.hypot(p[0] - f[0], p[1] - f[1]) < .06) && lab[i] < 0) lab[i] = 99;
  }
  // Pellot tulvatäytöllä
  const base = segs.length;
  for (let i = 0; i < N * N; i++) {
    if (lab[i] !== -1) continue;
    const id = segs.length, st = [i], h = new Set(), touch = {}; let size = 0;
    lab[i] = id;
    while (st.length) {
      const j = st.pop(), x = j % N, y = Math.floor(j / N); size++;
      if (y === 0) h.add(x < N / 2 ? 0 : 1);
      if (x === N - 1) h.add(y < N / 2 ? 2 : 3);
      if (y === N - 1) h.add(x >= N / 2 ? 4 : 5);
      if (x === 0) h.add(y >= N / 2 ? 6 : 7);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const a = x + dx, b = y + dy; if (a < 0 || b < 0 || a >= N || b >= N) continue;
        const q = b * N + a;
        if (lab[q] === -1) { lab[q] = id; st.push(q); }
        else if (lab[q] >= 0 && lab[q] < base && segs[lab[q]].k === C) touch[lab[q]] = (touch[lab[q]] || 0) + 1;
      }
    }
    const cityEdge = new Set((def.c || []).flat());
    const halves = [...h].filter(q => !cityEdge.has(q >> 1)).sort((a, b) => a - b);
    if (size < 12) { continue; }
    segs.push({ k: F, e: [], h: halves, adj: Object.keys(touch).filter(q => touch[q] > 3).map(Number), size });
  }
  // Paikat nappuloille: piste, joka on kauimpana alueen reunoista (etäisyysmuunnos)
  const pole = (id, avoid) => {
    const D = new Float32Array(N * N), at = (x, y) => x < 0 || y < 0 || x >= N || y >= N ? .6 : D[y * N + x];
    let cx = 0, cy = 0, cn = 0;
    for (let i = 0; i < N * N; i++) if (lab[i] === id) { D[i] = 99; const p = pt(i); cx += p[0]; cy += p[1]; cn++; }
    cx /= cn; cy /= cn;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = y * N + x; if (D[i]) D[i] = Math.min(D[i], at(x - 1, y) + 1, at(x, y - 1) + 1, at(x - 1, y - 1) + 1.414, at(x + 1, y - 1) + 1.414); }
    for (let y = N - 1; y >= 0; y--) for (let x = N - 1; x >= 0; x--) { const i = y * N + x; if (D[i]) D[i] = Math.min(D[i], at(x + 1, y) + 1, at(x, y + 1) + 1, at(x + 1, y + 1) + 1.414, at(x - 1, y + 1) + 1.414); }
    let best = -9, bp = [.5, .5];
    for (let i = 0; i < N * N; i++) {
      if (lab[i] !== id) continue;
      const p = pt(i); let d = Math.min(D[i] / N, .26);
      for (const a of avoid) d = Math.min(d, Math.hypot(p[0] - a[0], p[1] - a[1]) - .13);
      d -= .06 * Math.hypot(p[0] - cx, p[1] - cy);
      if (d > best) { best = d; bp = p; }
    }
    return bp;
  };
  segs.forEach((s, j) => {
    if (s.k === C) {
      const av = [];
      if (s.sh) { const q = s.e.length === 4 ? [.72, .28] : s.e.length === 3 ? [.8, .2] : s.e.length === 2 && (s.e[0] + s.e[1]) % 2 ? [.84, .16] : [.5, .2]; geo.aittas.push(q); av.push(q); }
      s.pos = pole(j, av);
    } else if (s.k === R) {
      s.pos = s.e.length === 2 ? s.path[Math.floor(s.path.length / 2)] : s.path[def.fire === 1 ? 4 : 6];
    }
  });
  if (def.g) {
    const fs = segs.map((s, j) => [s, j]).filter(a => a[0].k === F).sort((a, b) => b[0].size - a[0].size);
    geo.berry = pole(fs[0][1], []);
  }
  segs.forEach((s, j) => { if (s.k === F) s.pos = pole(j, geo.berry ? [geo.berry] : []); });
  if (geo.berry) segs.push({ k: G, e: [], pos: geo.berry });
  // Reunatyypit: 1 pelto, 2 linnake, 3 tie, 4 joki
  const et = [1, 1, 1, 1];
  segs.forEach(s => { if (s.k === C) s.e.forEach(e => et[e] = 2); if (s.k === R) s.e.forEach(e => et[e] = 3); if (s.k === W) s.e.forEach(e => et[e] = 4); });
  // Kierretyt versiot valmiiksi
  const rot = [0, 1, 2, 3].map(r => {
    const e2s = [-1, -1, -1, -1], h2s = Array(8).fill(-1);
    segs.forEach((s, j) => {
      if (s.k === F) s.h.forEach(h => h2s[(h + 2 * r) & 7] = j); else s.e.forEach(e => e2s[(e + r) & 3] = j);
    });
    return { et: [0, 1, 2, 3].map(e => et[(e - r + 4) & 3]), e2s, h2s, se: segs.map(s => s.e.map(e => (e + r) & 3)) };
  });
  // Symmetriset kierrot karsitaan
  const sig = r => {
    const q = rot[r], name = j => j < 0 ? '-' : KIND[segs[j].k] + (segs[j].sh || '');
    const grp = {}; const id = j => j < 0 ? '-' : (grp[j] = grp[j] ?? Object.keys(grp).length) + name(j);
    return q.e2s.map(id).join() + '|' + q.h2s.map(j => j < 0 ? '-' : id(j) + '(' + segs[j].adj.map(id) + ')').join();
  };
  const seen = new Set(), rots = [];
  for (let r = 0; r < 4; r++) { const s = sig(r); if (!seen.has(s)) { seen.add(s); rots.push(r); } }
  return { ...def, segs, geo, rot, rots, lab, N };
}
const T = DEF.map(build);
const NT = T.length;

/* ---------- Kuviot: mitkä laatat sopivat mihinkin aukkoon ---------- */
// kuvio = reunavaatimukset 4 reunalle kantaluvussa 5, 0 = tyhjä naapuri
const patCache = new Map();
function patFits(p) {
  let v = patCache.get(p);
  if (v) return v;
  const q = [Math.floor(p / 125), Math.floor(p / 25) % 5, Math.floor(p / 5) % 5, p % 5];
  v = [];
  for (let t = 0; t < NT; t++) {
    const rs = T[t].rots.filter(r => T[t].rot[r].et.every((e, i) => !q[i] || q[i] === e));
    if (rs.length) v.push([t, rs]);
  }
  patCache.set(p, v);
  return v;
}
// Mitkä laatat sulkevat alueen aukossa (mask = alueen reunat aukossa päin katsottuna)
const closeCache = new Map();
function closers(p, mask, kind) {
  const id = p * 128 + mask * 8 + kind;
  let v = closeCache.get(id);
  if (v) return v;
  const q = [Math.floor(p / 125), Math.floor(p / 25) % 5, Math.floor(p / 5) % 5, p % 5];
  v = { fit: [], close: [] };
  for (const [t, rs] of patFits(p)) {
    let cl = false;
    for (const r of rs) {
      const o = T[t].rot[r]; let ok = true;
      for (let e = 0; e < 4 && ok; e++) if (mask >> e & 1) for (const e2 of o.se[o.e2s[e]]) if (!q[e2]) { ok = false; break; }
      if (ok) { cl = true; break; }
    }
    (cl ? v.close : v.fit).push(t);
  }
  closeCache.set(id, v);
  return v;
}

/* ---------- Satunnaisuus (siemen, jotta peli voidaan toistaa tallenteesta) ---------- */
function rng(seed) {
  let a = seed >>> 0;
  return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
function shuffle(a, rnd) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

/* ---------- Pelitila ja peruttavat muutokset ---------- */
const J = [];
const set = (o, k, v) => { J.push(o, k, o[k]); o[k] = v; };
const mark = () => J.length;
function undo(m) { while (J.length > m) { const v = J.pop(), k = J.pop(), o = J.pop(); o[k] = v; } }

function newState(cfg) {
  const np = cfg.np;
  return {
    np, farm: !!cfg.farm, hermit: !!cfg.hermit, river: !!cfg.river,
    grid: new Array(SPAN * SPAN), cells: [], nc: 0,
    score: Array(np).fill(0), left: Array(np).fill(cfg.men || 7), herm: Array(np).fill(cfg.hermit ? 1 : 0),
    hermAt: Array(np).fill(null),
    bag: Array(NT).fill(0), total: 0, turn: 0,
    lava: cfg.lava ? new Set() : null, smoke: null, // Tulivuori: suljetut ruudut ja savuava ruutu {key, at}
    rv: null, // joen pää: {key, dir}
    fid: 0,
  };
}
const find = f => { while (f.par) f = f.par; return f; };
const zero = np => Array(np).fill(0);

function patternAt(S, key) {
  let p = 0;
  for (let e = 0; e < 4; e++) {
    const nb = S.grid[key + DK[e]];
    p = p * 5 + (nb ? T[nb.t].rot[nb.r].et[(e + 2) & 3] : 0);
  }
  return p;
}
function union(S, a, b) { // a voittaa
  a = find(a); b = find(b);
  if (a === b) return a;
  if (b.tl.length > a.tl.length) { const c = a; a = b; b = c; }
  set(b, 'par', a);
  set(a, 'open', a.open + b.open);
  if (a.k !== F) { const tl = a.tl.slice(); for (const t of b.tl) if (!tl.includes(t)) tl.push(t); set(a, 'tl', tl); set(a, 'sh', a.sh + b.sh); }
  else if (b.adj.length) set(a, 'adj', a.adj.concat(b.adj));
  if (b.ps.length) { set(a, 'ps', a.ps.concat(b.ps)); set(a, 'w', a.w.map((v, i) => v + b.w[i])); }
  return a;
}
function placeTile(S, t, r, x, y) {
  const key = keyOf(x, y), def = T[t], o = def.rot[r], np = S.np;
  const cell = { t, r, x, y, key, sf: null, pc: null, by: S.turn };
  cell.sf = def.segs.map((s, j) => ({
    id: ++S.fid, k: s.k, par: null, open: s.k === F ? s.h.length : s.e.length, tl: [key], sh: s.sh || 0,
    ps: [], w: zero(np), adj: s.k === F ? s.adj : null, done: false, n: 1, key, sj: j, ep: 0, sl: null, p: 0,
  }));
  def.segs.forEach((s, j) => { if (s.k === F) cell.sf[j].adj = s.adj.map(a => cell.sf[a]); });
  set(S.grid, key, cell); set(S.cells, S.nc, cell); set(S, 'nc', S.nc + 1);
  for (let e = 0; e < 4; e++) {
    const nb = S.grid[key + DK[e]]; if (!nb) continue;
    const no = T[nb.t].rot[nb.r], e2 = (e + 2) & 3;
    const a = o.e2s[e];
    if (a >= 0) { const f = union(S, nb.sf[no.e2s[e2]], cell.sf[a]); set(f, 'open', f.open - 2); }
    if (o.et[e] !== 2) {
      const f1 = union(S, nb.sf[no.h2s[e2 * 2 + 1]], cell.sf[o.h2s[e * 2]]); set(f1, 'open', f1.open - 2);
      const f2 = union(S, nb.sf[no.h2s[e2 * 2]], cell.sf[o.h2s[e * 2 + 1]]); set(f2, 'open', f2.open - 2);
    }
  }
  // Kirkot ja marjamaat laskevat ympäröiviä laattoja
  const own = cell.sf.filter(f => f.k >= M);
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    if (!dx && !dy) continue;
    const nb = S.grid[key + dy * SPAN + dx]; if (!nb) continue;
    for (const f of own) f.n++;
    for (const f of nb.sf) if (f.k >= M) set(f, 'n', f.n + 1);
  }
  if (def.w) { // joen pää siirtyy
    let dir = -1;
    for (const e of o.se[o.e2s.findIndex((s, i) => s >= 0 && def.segs[s].k === W) >= 0 ? def.segs.findIndex(s => s.k === W) : 0]) if (!S.grid[key + DK[e]]) dir = e;
    set(S, 'rv', dir < 0 ? null : { key: key + DK[dir], dir, x: x + DX[dir], y: y + DY[dir] });
  }
  return cell;
}
function canPiece(S, cell, j, p, herm) {
  const f = find(cell.sf[j]), k = f.k;
  if (k === W || f.ps.length) return false;
  if (herm) return S.herm[p] > 0 && (k === M || k === G);
  if (S.left[p] <= 0) return false;
  return k === C || k === R || k === M || (k === F && S.farm);
}
function placePiece(S, cell, j, p, herm) {
  const f = find(cell.sf[j]), pc = { p, h: !!herm, key: cell.key, seg: j };
  set(f, 'ps', f.ps.concat(pc)); const w = f.w.slice(); w[p]++; set(f, 'w', w);
  set(cell, 'pc', pc);
  if (herm) { set(S.herm, p, 0); set(S.hermAt, p, cell); } else set(S.left, p, S.left[p] - 1);
}
function winners(f) { const m = Math.max(...f.w); return m > 0 ? f.w.map((v, i) => v === m ? i : -1).filter(i => i >= 0) : []; }
function giveBack(S, f) {
  for (const pc of f.ps) {
    set(S.grid[pc.key], 'pc', null);
    if (pc.h) { set(S.herm, pc.p, 1); set(S.hermAt, pc.p, null); } else set(S.left, pc.p, S.left[pc.p] + 1);
  }
}
const valueOf = (f, done) => f.k === C ? (done ? 2 : 1) * (f.tl.length + f.sh) : f.k === R ? f.tl.length : f.n;

function settle(S, cell, ev) { // valmistuneet alueet
  const seen = [];
  const close = f => {
    if (f.done || seen.includes(f)) return; seen.push(f);
    set(f, 'done', true);
    const pts = valueOf(f, true), win = winners(f);
    for (const p of win) set(S.score, p, S.score[p] + pts);
    if (ev) ev.push({ k: f.k, pts, win, ps: f.ps, cells: f.k >= M ? [f.key] : f.tl, f });
    if (f.ps.length) giveBack(S, f);
  };
  for (const s of cell.sf) { const f = find(s); if ((f.k === C || f.k === R) && f.open === 0) close(f); }
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    const nb = S.grid[cell.key + dy * SPAN + dx]; if (!nb) continue;
    for (const f of nb.sf) if (f.k >= M && f.n === 9) close(f);
  }
}
function recall(S, p, ev) {
  const cell = S.hermAt[p]; if (!cell) return;
  const f = find(cell.sf[cell.pc.seg]), pts = f.n;
  set(S.score, p, S.score[p] + pts);
  if (ev) ev.push({ k: f.k, pts, win: [p], ps: f.ps, cells: [f.key], f, recall: true });
  giveBack(S, f); set(f, 'ps', []); set(f, 'w', zero(S.np));
}

/* ---------- Lailliset paikat ---------- */
let EP = 1; const slotEp = new Int32Array(SPAN * SPAN), slotPat = new Int32Array(SPAN * SPAN);
function frontier(S) {
  const ep = ++EP, out = [];
  for (let i = 0; i < S.nc; i++) {
    const k = S.cells[i].key;
    for (let e = 0; e < 4; e++) { const q = k + DK[e]; if (!S.grid[q] && slotEp[q] !== ep && !(S.lava && S.lava.has(q))) { slotEp[q] = ep; slotPat[q] = patternAt(S, q); out.push(q); } }
  }
  return out;
}
const kx = k => k % SPAN - MID, ky = k => Math.floor(k / SPAN) - MID;
const isRiver = t => !!T[t].river;
function placements(S, t) {
  const out = [], d = T[t];
  if (isRiver(t)) {
    if (!S.rv) return out;
    const { key, x, y, dir } = S.rv, q = patternAt(S, key), back = (dir + 2) & 3;
    for (const [tt, rs] of patFits(q)) if (tt === t) for (const r of rs) {
      const o = d.rot[r], ws = o.se[d.segs.findIndex(s => s.k === W)], ex = ws.filter(e => e !== back);
      if (!ws.includes(back)) continue;
      // Joki virtaa aina alas tai sivuille, eikä voi kääntyä itseään päin
      if (ex.length) {
        const q2 = key + DK[ex[0]];
        if (ex[0] === 0 || S.grid[q2] || DK.some((k, e) => e !== ((ex[0] + 2) & 3) && S.grid[q2 + k])) continue;
      }
      out.push({ t, r, x, y });
    }
    return out;
  }
  for (const k of frontier(S)) {
    const p = slotPat[k];
    for (const r of d.rots) {
      const et = d.rot[r].et;
      const a = Math.floor(p / 125), b = Math.floor(p / 25) % 5, c = Math.floor(p / 5) % 5, e = p % 5;
      if ((!a || a === et[0]) && (!b || b === et[1]) && (!c || c === et[2]) && (!e || e === et[3])) out.push({ t, r, x: kx(k), y: ky(k) });
    }
  }
  return out;
}
function pieceOptions(S, cell, p) {
  const out = [{ seg: -1 }];
  T[cell.t].segs.forEach((s, j) => {
    if (canPiece(S, cell, j, p, false)) out.push({ seg: j, h: false });
    if (S.hermit && canPiece(S, cell, j, p, true)) out.push({ seg: j, h: true });
  });
  if (S.hermit && S.hermAt[p] && !S.rvBusy) out.push({ seg: -1, recall: true });
  return out;
}

/* ---------- Arviointi: odotettu loppupistemäärä ----------
   Jokaisen keskeneräisen alueen todennäköisyys valmistua lasketaan pussiin jääneistä
   laatoista. Samoja lukuja käyttävät sekä vastustajat että valmentaja. */
const P = { hs: 5.47, hd: .94, ht: 9.8, ret: .48, grow: 9.2, contest: .355, use: .38, ext: .375, opp: 1.06, un: .158, lam: .225, cg: 1.33, cm: 1.5, rg: 1.05 };
// Sovitettu tietokonepelien tilastoihin: kuinka usein n aukon alue oikeasti valmistuu
const CAP = { 1: [.76, .47, .27, .16, .1, .06], 2: [.82, .66, .4, .3, .2, .1] };
const countOf = (S, list) => { let n = 0; for (const t of list) n += S.bag[t]; return n; };

function analyse(S) {
  const ep = ++EP, list = [];
  const slot = q => { if (slotEp[q] !== ep) { slotEp[q] = ep; slotPat[q] = patternAt(S, q); } return slotPat[q]; };
  const R0 = S.total;
  for (let i = 0; i < S.nc; i++) {
    const cell = S.cells[i], d = T[cell.t], o = d.rot[cell.r];
    for (let j = 0; j < d.segs.length; j++) {
      const k = d.segs[j].k; if (k === W) continue;
      if (k === F) { const f = find(cell.sf[j]); if (f.ep !== ep) { f.ep = ep; f.sl = null; if (f.ps.length) list.push(f); } continue; }
      const f = find(cell.sf[j]);
      if (f.done) { f.p = 1; continue; }
      if (f.ep !== ep) { f.ep = ep; f.sl = []; f.sm = []; list.push(f); }
      if (k >= M) {
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const q = cell.key + dy * SPAN + dx; if (!S.grid[q]) f.sl.push(q); }
      } else for (const e of o.se[j]) {
        const q = cell.key + DK[e]; if (S.grid[q]) continue;
        const i2 = f.sl.indexOf(q), bit = 1 << ((e + 2) & 3);
        if (i2 < 0) { f.sl.push(q); f.sm.push(bit); } else f.sm[i2] |= bit;
      }
    }
  }
  // Valmistumistodennäköisyydet
  for (const f of list) {
    if (f.k === F) continue;
    const own = f.ps.length ? f.w.filter(v => v > 0).length : 1;
    const mine = R0 / S.np * own, draws = Math.min(R0, mine + (R0 - mine) * .15);
    if (!R0 || (S.lava && S.lava.size && f.sl.some(q => S.lava.has(q)))) { f.p = 0; f.cl = 0; f.ex = 0; continue; }
    if (f.k >= M) {
      let ex = 0, all = 1; const m = f.sl.length;
      const lam = (P.lam * mine + .1 * (R0 - mine)) / Math.max(1, m * .55);
      for (const q of f.sl) { const n = countOf(S, patFits(slot(q)).map(a => a[0])); const pi = n ? (1 - Math.exp(-lam * Math.min(1, 4 * n / R0))) : 0; ex += pi; all *= pi; }
      f.p = all * .6; f.ex = ex * .93; continue;
    }
    const m = f.sl.length, dr = draws * P.use / (1 + .35 * (m - 1)); let p = 1, minc = 1e9, sumc = 0;
    for (let i = 0; i < m; i++) {
      const c = closers(slot(f.sl[i]), f.sm[i], f.k);
      const a = countOf(S, c.close), b = countOf(S, c.fit), eff = a + P.ext * b;
      sumc += a; if (a + b < minc) minc = a + b;
      p *= eff ? 1 - Math.pow(1 - Math.min(.95, eff / R0), dr) : 0;
    }
    f.p = Math.pow(p, .75) * CAP[f.k][Math.min(5, m - 1)]; f.cl = sumc; f.minc = minc;
  }
  return list;
}
function handValue(h, turns) {
  const f = Math.min(1, turns / P.ht); let v = 0;
  for (let i = 0, w = P.hs; i < 7; i++, w *= P.hd) { const x = h - i; if (x <= 0) break; v += w * Math.min(1, x); }
  return v * f;
}
/* Palauttaa pelaajittain erittelyn: pisteet, linnakkeet, tiet, kirkot, pellot, käsi */
function appraise(S) {
  const np = S.np, list = analyse(S), out = [];
  const back = zero(np), turns = S.total / np;
  for (let p = 0; p < np; p++) out.push({ score: S.score[p], city: 0, road: 0, circle: 0, field: 0, hand: 0 });
  const early = Math.min(1, turns / 10), nx = (S.turn + 1) % np;
  for (const f of list) {
    if (!f.ps.length) { // vapaa alue on tilaisuus seuraavalle pelaajalle
      if (f.k === C || f.k === R) out[nx][f.k === C ? 'city' : 'road'] += P.un * f.p * (f.k === C ? 2 : 1) * (f.tl.length + f.sh) * Math.min(1, S.left[nx]);
      continue;
    }
    const win = winners(f);
    if (f.k === C || f.k === R) {
      const m = f.sl.length, n = f.tl.length;
      const full = f.k === C ? 2 * (n + P.cg + P.cm * (m - 1) * early + f.sh) : n + P.rg + 2 * (m - 1) * early, half = f.k === C ? n + f.sh : n;
      const ev = f.p * full + (1 - f.p) * half;
      for (const p of win) out[p][f.k === C ? 'city' : 'road'] += ev;
      for (const pc of f.ps) if (!pc.h) back[pc.p] += f.p * P.ret;
    } else if (f.k >= M) {
      const pc = f.ps[0];
      out[pc.p].circle += f.n + f.ex;
      if (!pc.h) back[pc.p] += f.p * P.ret; else out[pc.p].hand += 1.2 * Math.min(1, turns / 9);
    } else {
      let v = 0; const ep = ++EP2;
      for (const a of f.adj) { const c = find(a); if (c.e2 === ep) continue; c.e2 = ep; v += c.done ? 3 : 3 * c.p; }
      const phase = Math.min(1, S.total / 72);
      v = (v + P.grow * phase * Math.min(1, f.open / 8)) * (1 - P.contest * phase * (np > 2 ? 1.5 : 1));
      for (const p of win) out[p].field += v;
    }
  }
  for (let p = 0; p < np; p++) {
    out[p].hand += handValue(S.left[p] + back[p], turns) + (S.herm[p] ? 1.6 * Math.min(1, turns / 9) : 0);
    const o = out[p]; o.sum = o.score + o.city + o.road + o.circle + o.field + o.hand;
  }
  return out;
}
let EP2 = 1;
function utility(ap, p) { // oma odotus miinus vastustajien (painottaen kärkeä)
  const np = ap.length; let mx = -1e9, sm = 0;
  for (let q = 0; q < np; q++) if (q !== p) { mx = Math.max(mx, ap[q].sum); sm += ap[q].sum; }
  return ap[p].sum - P.opp * (.55 * mx + .45 * sm / (np - 1));
}

/* ---------- Siirrot ---------- */
function doMove(S, mv, p, ev) { // mv: {t,r,x,y,seg,h,recall}
  const cell = placeTile(S, mv.t, mv.r, mv.x, mv.y);
  if (mv.recall) recall(S, p, ev);
  if (mv.seg >= 0) placePiece(S, cell, mv.seg, p, mv.h);
  settle(S, cell, ev);
  return cell;
}
function allMoves(S, t, p, score) {
  const out = [];
  for (const pl of placements(S, t)) {
    const m0 = mark(), cell = placeTile(S, pl.t, pl.r, pl.x, pl.y), opts = pieceOptions(S, cell, p);
    for (const o of opts) {
      const m1 = mark();
      if (o.recall) recall(S, p);
      if (o.seg >= 0) placePiece(S, cell, o.seg, p, o.h);
      settle(S, cell);
      out.push({ ...pl, seg: o.seg, h: !!o.h, recall: !!o.recall, v: score(S, p) });
      undo(m1);
    }
    undo(m0);
  }
  return out;
}
const deep = (S, p) => utility(appraise(S), p);

// Yksinkertaisempi arvio alemmille tasoille: ei vastustajia, ei laattojen laskemista
function naive(S, p) {
  const list = analyse(S); let v = S.score[p] * 1.15;
  for (const f of list) {
    if (!f.w[p] || !winners(f).includes(p)) continue;
    if (f.k === C) v += (f.tl.length + f.sh) * (1 + 1 / (1 + f.sl.length));
    else if (f.k === R) v += f.tl.length;
    else if (f.k >= M) v += f.n + 2;
    else { const s = new Set(f.adj.map(find)); let n = 0; s.forEach(c => { if (c.done) n++; }); v += 3 * n * .8 - 1.5; }
  }
  return v + [0, 2, 3.2, 4, 4.6, 5, 5.2, 5.3][S.left[p]] * Math.min(1, S.total / S.np / 6);
}
function gauss(rnd) { return Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(6.283185 * rnd()); }

/* Mestari: parhaille ehdokkaille kokeillaan todennäköisimpiä seuraavia laattoja ja
   vastustajan parasta vastausta niihin. Generaattori, jotta puhelin ei jumitu. */
function* refine(S, p, moves, opt) {
  const top = moves.slice(0, opt.top || 7);
  if (S.total < 1 || (top.length < 2 && !opt.one)) return top;
  const cand = []; for (let t = 0; t < NT; t++) if (S.bag[t]) cand.push(t);
  cand.sort((a, b) => S.bag[b] - S.bag[a]);
  const use = cand.slice(0, opt.tiles || 9); let wsum = 0; for (const t of use) wsum += S.bag[t];
  const q = (p + 1) % S.np, acc = top.map(() => 0);
  const t0 = now(); let done = 0;
  for (const t of use) {
    if (now() - t0 > (opt.ms || 1500)) break;
    const w = S.bag[t]; done += w;
    for (let i = 0; i < top.length; i++) {
      const m = mark(); doMove(S, top[i], p);
      set(S.bag, t, S.bag[t] - 1); set(S, 'total', S.total - 1);
      let best = null;
      for (const r of allMoves(S, t, q, (s) => { const a = appraise(s); return [utility(a, q), utility(a, p)]; })) if (!best || r.v[0] > best.v[0]) best = r;
      acc[i] += w * (best ? best.v[1] : top[i].v);
      undo(m);
      yield;
    }
  }
  if (done) top.forEach((m, i) => { m.v1 = m.v; m.v = .45 * m.v + .55 * acc[i] / done; });
  // Samalle asteikolle kuin muut siirrot
  top.sort((a, b) => b.v - a.v);
  return top;
}
const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());

/* Kampanjan haastajat pelaavat omalla tyylillään: tyyli painottaa samaa arviota eri tavoin.
   st = { w: {city, road, circle, field, hand}, opp: paljonko häiritsee muita, sd: huolimattomuus, no: alueet joihin ei mene, max: linnakkeen koko jota ei vielä sulje, quick: into sulkea linnakkeita } */
function styled(S, t, p, st, rnd) {
  const out = [], w = st.w || {}, g = k => w[k] ?? 1;
  for (const pl of placements(S, t)) {
    const m0 = mark(), cell = placeTile(S, pl.t, pl.r, pl.x, pl.y), opts = pieceOptions(S, cell, p);
    for (const o of opts) {
      if (st.no && o.seg >= 0 && st.no.includes(T[cell.t].segs[o.seg].k)) continue;
      const m1 = mark(), ev = [];
      if (o.recall) recall(S, p, ev);
      if (o.seg >= 0) placePiece(S, cell, o.seg, p, o.h);
      settle(S, cell, ev);
      const ap = appraise(S), a = ap[p]; let v = a.score, opp = 0;
      for (const k of ['city', 'road', 'circle', 'field', 'hand']) v += g(k) * a[k];
      for (const e of ev) if (e.win.includes(p)) v += e.pts * ((e.k === C ? g('city') : e.k === R ? g('road') : g('circle')) - 1) - (e.k === C && st.max && e.cells.length < st.max ? 7 : 0) + (e.k === C ? st.quick || 0 : 0);
      for (let q = 0; q < S.np; q++) if (q !== p) opp = Math.max(opp, ap[q].sum);
      out.push({ ...pl, seg: o.seg, h: !!o.h, recall: !!o.recall, v: v - (st.opp || 0) * opp + gauss(rnd) * (st.sd || 0) });
      undo(m1);
    }
    undo(m0);
  }
  return out.length ? out.reduce((a, b) => b.v > a.v ? b : a) : null;
}
function* think(S, t, p, level, rnd) {
  if (typeof level === 'object') return styled(S, t, p, level, rnd);
  if (level <= 1) {
    const ms = allMoves(S, t, p, naive); if (!ms.length) return null;
    const sd = level === 0 ? 3.2 : .9;
    for (const m of ms) { m.v += gauss(rnd) * sd; if (level === 0 && m.seg >= 0 && T[m.t].segs[m.seg].k === F) m.v -= 2; }
    return ms.reduce((a, b) => b.v > a.v ? b : a);
  }
  const ms = allMoves(S, t, p, deep); if (!ms.length) return null;
  ms.sort((a, b) => b.v - a.v);
  if (level === 2) return ms[0];
  yield;
  const top = yield* refine(S, p, ms, {});
  return top[0];
}
const run = g => { let r; do r = g.next(); while (!r.done); return r.value; };

/* ---------- Peli ---------- */
class Game {
  constructor(cfg) {
    this.cfg = cfg; this.S = newState(cfg); this.log = []; this.drawn = null; this.over = false; this.skipped = []; this.done = []; this.doused = zero(cfg.np); // done = valmistuneet alueet
    this.rnd = rng(cfg.seed); this.ai = rng(cfg.seed ^ 0x5bd1e995);
    const S = this.S, main = [], riv = [];
    T.forEach((d, t) => {
      const n = countIn({ ...cfg, river: true }, t);
      if (!d.river || cfg.river) for (let i = 0; i < n; i++) (d.river ? riv : main).push(t);
    });
    if (!cfg.river) main.splice(main.indexOf(START), 1);
    shuffle(main, this.rnd); shuffle(riv, this.rnd);
    this.lake = cfg.aito ? LAKE2 : LAKE;
    this.deck = cfg.river ? [...riv, this.lake, ...main] : main;
    if (cfg.max && !cfg.feed) { main.length = Math.min(main.length, cfg.max); this.deck = cfg.river ? [...riv, this.lake, ...main] : main; } // kampanjan lyhyet ottelut
    for (const t of main) S.bag[t]++; S.total = main.length; this.bag0 = S.bag.slice();
    this.riverLeft = cfg.river ? riv.length + 1 : 0;
    placeTile(S, cfg.river ? (cfg.v >= 2 ? SOURCE2 : SOURCE) : START, 0, 0, 0); S.cells[0].by = -1;
    this.hist = []; // nostot järjestyksessä: palvelin lähettää ne yksi kerrallaan, joten tulevat laatat eivät vuoda
    this.stats = Array.from({ length: cfg.np }, () => ({ city: 0, road: 0, circle: 0, berry: 0, field: 0, end: 0 }));
    this.draw();
  }
  draw() {
    const S = this.S; J.length = 0;
    let tries = 0; const sk = [];
    if (this.cfg.feed) { // nettipeli: nosto tulee palvelimelta
      const d = this.cfg.feed[this.log.length];
      for (const t of d.sk) { S.bag[t]--; S.total--; this.skipped.push(t); }
      this.deck = { length: d.n };
      if (d.t == null) { this.drawn = null; this.finish(); return null; }
      if (isRiver(d.t)) this.riverLeft--; else { S.bag[d.t]--; S.total--; }
      return this.drawn = d.t;
    }
    while (this.deck.length) {
      const t = this.deck.shift();
      if (!isRiver(t)) { S.bag[t]--; S.total--; }
      if (placements(S, t).length) { this.drawn = t; if (isRiver(t)) this.riverLeft--; this.hist.push({ t, sk, n: this.deck.length }); return t; }
      if (isRiver(t) && t !== this.lake && tries++ < 12) { const i = this.deck.indexOf(this.lake); this.deck.splice(Math.max(0, i), 0, t); continue; }
      this.skipped.push(t); if (!isRiver(t)) sk.push(t);
    }
    this.hist.push({ t: null, sk, n: 0 });
    this.drawn = null; this.finish(); return null;
  }
  tilesLeft() { return this.deck.length; }
  play(mv) {
    const S = this.S, p = S.turn, ev = [];
    const m = { t: this.drawn, r: mv.r, x: mv.x, y: mv.y, seg: mv.seg, h: !!mv.h, recall: !!mv.recall };
    const cell = doMove(S, m, p, ev);
    for (const e of ev) this.done.push({ k: e.k, n: e.k >= M ? 9 : e.f.tl.length, pts: e.pts, win: e.win, ps: e.ps.map(q => q.p), recall: !!e.recall });
    this.log.push([m.r, m.x, m.y, m.seg, m.h ? 1 : 0, m.recall ? 1 : 0]);
    for (const e of ev) for (const w of e.win) this.stats[w][KIND[e.k]] += e.pts;
    S.turn = (p + 1) % S.np; J.length = 0;
    const res = { cell, ev, p, mv: m, lava: this.cfg.lava ? this.erupt(cell, p) : null };
    this.draw();
    return res;
  }
  /* Tulivuori: ruutu alkaa savuta ja sulkeutuu neljän siirron päästä, ellei siihen ehditä asettaa laattaa */
  erupt(cell, p) {
    const S = this.S, n = this.log.length, out = {}; this.lrnd = this.lrnd || rng(this.cfg.seed ^ 0x1a7a);
    if (S.smoke && S.grid[S.smoke.key]) { this.doused[p]++; out.saved = S.smoke.key; S.smoke = null; }
    if (S.smoke && n >= S.smoke.at) { S.lava.add(out.hard = S.smoke.key); S.smoke = null; }
    if (!S.smoke && !this.riverLeft && this.deck.length > 3 && n % 3 === 0) { const f = frontier(S).sort((a, b) => a - b); if (f.length > 5) { S.smoke = { key: out.smoke = f[Math.floor(this.lrnd() * f.length)], at: n + 4 }; } }
    return out;
  }
  finish() {
    if (this.over) return; this.over = true;
    const S = this.S, seen = new Set(), add = zero(S.np); this.final = [];
    for (let i = 0; i < S.nc; i++) for (const s of S.cells[i].sf) {
      const f = find(s); if (seen.has(f) || !f.ps.length || f.done) continue; seen.add(f);
      let pts;
      if (f.k === F) { const c = new Set(f.adj.map(find)); let n = 0; c.forEach(q => { if (q.done) n++; }); pts = 3 * n; f.fc = n; }
      else pts = valueOf(f, false);
      const win = winners(f);
      for (const p of win) { add[p] += pts; this.stats[p][KIND[f.k]] += pts; }
      this.final.push({ k: f.k, pts, win, f });
    }
    this.before = S.score.slice();
    for (let p = 0; p < S.np; p++) S.score[p] += add[p];
  }
  save() { return { cfg: this.cfg, log: this.log }; }
  static load(d) {
    const g = new Game(d.cfg);
    for (const [r, x, y, seg, h, rec] of d.log) g.play({ r, x, y, seg, h: !!h, recall: !!rec });
    return g;
  }
}

root.RM = { C, R, W, F, M, G, KIND, T, NT, DX, DY, SPAN, keyOf, kx, ky, rotP, rng, bez3, find, winners, placements, pieceOptions, placeTile, placePiece, recall, settle,
  doMove, allMoves, appraise, analyse, utility, deep, naive, refine, think, run, Game, mark, undo, set, frontier, patternAt, patFits, closers, countOf, valueOf, isRiver, newState, handValue, P, START, SOURCE, LAKE, countIn, deckSize };
if (typeof module !== 'undefined') module.exports = root.RM;
})(typeof self !== 'undefined' ? self : globalThis);
