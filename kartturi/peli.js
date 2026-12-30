'use strict';
/* Kartturi: Suomen maakuntien, kuntien ja kaupunkien sekä maailman maiden opettelupeli */
const $ = i => document.getElementById(i), TAU = Math.PI * 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const el = (t, c, h) => { const e = document.createElement(t); if (c) e.className = c; if (h !== undefined) e.innerHTML = h; return e; };
const shuffle = (a, r = Math.random) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const map = $('map'), cx = map.getContext('2d'), over = $('over'), ox = over.getContext('2d');
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches, wide = () => matchMedia('(min-width:820px),(max-height:500px) and (orientation:landscape)').matches; // sama ehto kuin tyyli.css:ssä

/* ---------- Tallennus ---------- */
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('kartturi.' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('kartturi.' + k, JSON.stringify(v)); } catch {} } };
const know = store.get('osaaminen', { k: {}, v: {} }), best = store.get('ennatykset', {}), daily = store.get('paiva', { last: '', streak: 0, res: null });
const conf = Object.assign({ set: 'm', area: 17, snd: true, type: false, borders: true, warea: 'w1', name: '' }, store.get('asetukset', {}));
const saveConf = () => store.set('asetukset', conf);
const addDays = (d, o) => new Date(Date.parse(d) + o * 864e5).toISOString().slice(0, 10); // päivämäärästä laskien, koska kellojen siirtopäivä ei ole 24 tuntia
const day = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Helsinki' });
const dayNo = () => Math.floor(Date.parse(day()) / 864e5), GAP = [0, 1, 2, 5, 12, 30];
const level = (skill, id) => know[skill][id]?.[0] ?? 0;
function learn(skill, id, ok) { // Leitner-laatikot: oikein siirtää eteenpäin, väärin taaksepäin
  const o = know[skill][id] || [0, 0], d = dayNo();
  if (ok) { if (o[0] < 2 || o[1] !== d) o[0] = Math.min(5, o[0] + 1); } else o[0] = Math.max(0, o[0] - 2);
  o[1] = d; know[skill][id] = o; store.set('osaaminen', know);
}

/* ---------- Kartan aineisto ---------- */
const dec = a => { const p = [[a[0], a[1]]]; for (let i = 2; i < a.length; i += 2) { const q = p[p.length - 1]; p.push([q[0] + a[i], q[1] + a[i + 1]]); } return p; };
const ARCS = DATA.a.map(dec), I = {}, KUNNAT = [], MAAK = [];
const line = (P, p, close) => { P.moveTo(p[0][0], p[0][1]); for (let i = 1; i < p.length; i++) P.lineTo(p[i][0], p[i][1]); if (close) P.closePath(); };
const polyPath = l => { const P = new Path2D(); l.forEach(a => line(P, dec(a), 1)); return P; };
const LAKES = polyPath(DATA.l), NEIGH = polyPath(DATA.n);
const owners = ARCS.map(() => []);
for (const [code, name, sv, reg, pop, city, lx, ly, polys] of DATA.k) {
  const it = { id: '' + code, name, sv, reg, pop, city, lx, ly, path: new Path2D(), bb: [1e9, 1e9, -1e9, -1e9], coat: code === 564 ? null : 'vaakunat/' + code + '.webp' };
  for (const poly of polys) for (const ring of poly) {
    const pts = []; for (const i of ring) { const a = i >= 0 ? ARCS[i] : ARCS[~i].slice().reverse(), n = i >= 0 ? i : ~i; if (!owners[n].includes(it)) owners[n].push(it); for (let j = pts.length ? 1 : 0; j < a.length; j++) pts.push(a[j]); }
    line(it.path, pts, 1); for (const [x, y] of pts) { it.bb[0] = Math.min(it.bb[0], x); it.bb[1] = Math.min(it.bb[1], y); it.bb[2] = Math.max(it.bb[2], x); it.bb[3] = Math.max(it.bb[3], y); }
  }
  it.edge = it.path; KUNNAT.push(I[it.id] = it);
}
const join = bs => bs.reduce((a, b) => [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])], [1e9, 1e9, -1e9, -1e9]);
const arcsWhere = f => { const P = new Path2D(); owners.forEach((o, i) => f(o) && line(P, ARCS[i])); return P; };
for (const [code, name, sv, cap] of DATA.m) {
  const own = KUNNAT.filter(k => k.reg === code), it = { id: 'm' + code, code, name, sv, cap, own, isReg: true, pop: own.reduce((s, k) => s + k.pop, 0), path: new Path2D(), bb: join(own.map(k => k.bb)), coat: 'vaakunat/m' + code + '.webp' };
  own.forEach(k => it.path.addPath(k.path)); it.edge = arcsWhere(o => o.filter(k => k.reg === code).length === 1); it.inner = arcsWhere(o => o.length === 2 && o.every(k => k.reg === code));
  const big = own.slice().sort((a, b) => area(b.bb) - area(a.bb)); it.lx = own.reduce((s, k) => s + k.lx * area(k.bb), 0) / own.reduce((s, k) => s + area(k.bb), 0); it.ly = own.reduce((s, k) => s + k.ly * area(k.bb), 0) / own.reduce((s, k) => s + area(k.bb), 0);
  if (!own.some(k => inside(k, it.lx, it.ly))) { it.lx = big[0].lx; it.ly = big[0].ly; }
  MAAK.push(I[it.id] = it);
}
function area(b) { return (b[2] - b[0]) * (b[3] - b[1]); }
const REG = c => I['m' + c], ALLBB = join(KUNNAT.map(k => k.bb));
const E_COAST = arcsWhere(o => o.length === 1), E_REG = arcsWhere(o => o.length === 2 && o[0].reg !== o[1].reg), E_MUN = arcsWhere(o => o.length === 2 && o[0].reg === o[1].reg);
// Poliittisen kartan väritys: naapurit aina eri värisiä
const TINT = ['#f6c945', '#86c166', '#4fb8a8', '#a48ad8', '#f2994b', '#ee8fb2'];
(() => {
  const adj = new Map(), radj = new Map(), add = (m, a, b) => { if (!m.has(a)) m.set(a, new Set()); m.get(a).add(b); };
  owners.forEach(o => { if (o.length !== 2) return; add(adj, o[0], o[1]); add(adj, o[1], o[0]); if (o[0].reg !== o[1].reg) { add(radj, REG(o[0].reg), REG(o[1].reg)); add(radj, REG(o[1].reg), REG(o[0].reg)); } });
  const paint = (list, m) => { const use = TINT.map(() => 0); list.slice().sort((a, b) => (m.get(b)?.size || 0) - (m.get(a)?.size || 0)).forEach(k => { const bad = new Set([...(m.get(k) || [])].map(q => q.tint)); let c = -1; TINT.forEach((_, i) => { if (!bad.has(i) && (c < 0 || use[i] < use[c])) c = i; }); k.tint = Math.max(0, c); use[k.tint]++; }); };
  paint(MAAK, radj); paint(KUNNAT, adj); KUNNAT.forEach(k => k.adj = adj.get(k) || new Set());
})();
const mix = (c, t) => { const n = parseInt(c.slice(1), 16); return `rgb(${[16, 8, 0].map(s => Math.round(255 + ((n >> s & 255) - 255) * t)).join()})`; };
const imgs = {}; function img(it) { if (!it.coat) return null; if (!imgs[it.id]) { const i = imgs[it.id] = new Image(); i.onload = () => { i.ok = true; dirty = true; }; i.src = it.coat; } return imgs[it.id]; }

/* ---------- Maailma: ladataan vasta tarvittaessa. Joka maanosalla on oma projektionsa. ---------- */
const MAAT = [], MANT = [['w1', 'Eurooppa'], ['w2', 'Aasia'], ['w3', 'Afrikka'], ['w4', 'Pohjois- ja Väli-Amerikka'], ['w5', 'Etelä-Amerikka'], ['w6', 'Oseania']].map(([code, name]) => I['m' + code] = { id: 'm' + code, code, name, world: true, own: [] });
let WG = null, geo = 'fi', loading = null; const geos = {};
function loadWorld() {
  return loading ||= new Promise((ok, no) => { const e = document.createElement('script'); e.src = 'maailma.js?v=1'; e.onload = ok; e.onerror = no; document.head.append(e); }).then(() => {
    for (const [id, name, sv, reg, size, tint] of window.MAAILMA.k) { const k = { id, name, sv, reg, pop: size, tint, world: true, coat: null, bb: [0, 0, 0, 0] }; MAAT.push(I[id] = k); REG(reg).own.push(k); }
  }).catch(e => { loading = null; throw e; });
}
function setGeo(key) { // vaihtaa maiden muodot valitun kartan projektioon
  if (geo === key) return; geo = key; if (key === 'fi') { WG = null; return; }
  if (!geos[key]) {
    const g = window.MAAILMA.g[key], arcs = g.a.map(dec), own = arcs.map(() => 0), shapes = new Map(), ctx = new Path2D(), coast = new Path2D(), inner = new Path2D(), ctxLine = new Path2D();
    const ring = r => { const o = []; for (const i of r) { const a = i >= 0 ? arcs[i] : arcs[~i].slice().reverse(); for (let j = o.length ? 1 : 0; j < a.length; j++) o.push(a[j]); } return o; };
    for (const p of g.x) for (const r of p) { line(ctx, ring(r), 1); r.forEach(i => line(ctxLine, arcs[i >= 0 ? i : ~i])); }
    for (const [id, lx, ly, ms, bw, polys] of g.k) { const path = new Path2D(), bb = [1e9, 1e9, -1e9, -1e9]; for (const p of polys) for (const r of p) { r.forEach(i => own[i >= 0 ? i : ~i]++); const q = ring(r); line(path, q, 1); for (const [x, y] of q) { bb[0] = Math.min(bb[0], x); bb[1] = Math.min(bb[1], y); bb[2] = Math.max(bb[2], x); bb[3] = Math.max(bb[3], y); } } shapes.set(I[id], { lx, ly, ms, bw, path, edge: path, bb }); }
    arcs.forEach((a, i) => own[i] && line(own[i] > 1 ? inner : coast, a)); geos[key] = { bb: g.b, ctx, ctxLine, coast, inner, shapes };
  }
  WG = geos[key]; WG.shapes.forEach((v, k) => Object.assign(k, v));
}
const tiny = k => k.world && k.ms * cam.z < 9; // näin pieni maa näytetään pisteenä
function at(list, x, y) { // alue ruudun kohdassa; pisteenä näkyvä maa menee ison naapurin edelle
  if (WG) { let b = null, m = 9; for (const k of list) if (tiny(k)) { const [p, q] = sxy(k.lx, k.ly), d = Math.hypot(p - x, q - y); if (d < m) { m = d; b = k; } } if (b) return b; }
  return hit(list, ...wxy(x, y));
}

/* ---------- Kartan piirto ---------- */
let W = 0, H = 0, DPR = 1, dirty = true, cam = { x: 0, y: 0, z: .01 }, goal = null, home = null;
let V = { scope: null, unit: 'm', fill: () => '#fff', label: () => false, mark: null, coats: null, borders: true }; // mitä kartta juuri nyt näyttää
const sxy = (x, y) => [(x - cam.x) * cam.z + W / 2, (y - cam.y) * cam.z + H / 2], wxy = (x, y) => [(x - W / 2) / cam.z + cam.x, (y - H / 2) / cam.z + cam.y];
function inside(it, x, y) { const b = it.bb; return x >= b[0] && x <= b[2] && y >= b[1] && y <= b[3] && cx.isPointInPath(it.path, x, y, 'evenodd'); }
function hit(list, x, y) { cx.save(); cx.setTransform(1, 0, 0, 1, 0, 0); const r = list.find(k => inside(k, x, y)); cx.restore(); return r; }
function resize() {
  W = innerWidth; H = innerHeight; DPR = Math.min(devicePixelRatio || 1, 2.5);
  for (const c of [map, over]) { c.width = W * DPR; c.height = H * DPR; } dirty = true;
}
let pad = { t: 80, r: 20, b: 300, l: 20 };
function camFor(bb) {
  const w = W - pad.l - pad.r, h = H - pad.t - pad.b, z = Math.min(w / (bb[2] - bb[0]), h / (bb[3] - bb[1]));
  return { z, x: (bb[0] + bb[2]) / 2 - (pad.l - pad.r) / 2 / z, y: (bb[1] + bb[3]) / 2 - (pad.t - pad.b) / 2 / z };
}
let shownGeo = 'fi';
function fit(bb, now) { if (geo !== shownGeo) { shownGeo = geo; now = true; } home = camFor(bb); home.bb = bb; const g = { x: home.x, y: home.y, z: home.z }; if (now || calm) { cam = g; goal = null; } else goal = { from: { ...cam }, to: g, t: performance.now() }; dirty = true; }
function zoomAt(f, x = W / 2, y = (pad.t + H - pad.b) / 2) { goal = null; const [a, b] = wxy(x, y), z = clamp(cam.z * f, home.z * .8, WG ? 1.5 : .5); cam.z = z; cam.x = a - (x - W / 2) / z; cam.y = b - (y - H / 2) / z; keep(); dirty = true; }
function keep() { const b = home.bb; cam.x = clamp(cam.x, b[0] - 500, b[2] + 500); cam.y = clamp(cam.y, b[1] - 500, b[3] + 500); if (cam.z <= home.z * 1.01) { cam.x += (home.x - cam.x) * .5; cam.y += (home.y - cam.y) * .5; } }
let hatch;
function draw() {
  const z = cam.z * DPR, lw = p => p / cam.z, R = !WG && V.scope && REG(V.scope), list = V.unit === 'm' ? MAAK : WG ? V.scope ? REG(V.scope).own : MAAT : R ? R.own : KUNNAT;
  cx.setTransform(1, 0, 0, 1, 0, 0); cx.fillStyle = '#9fd0e6'; cx.fillRect(0, 0, map.width, map.height);
  cx.setTransform(z, 0, 0, z, (W / 2 - cam.x * cam.z) * DPR, (H / 2 - cam.y * cam.z) * DPR); cx.lineJoin = cx.lineCap = 'round';
  if (WG) { cx.fillStyle = '#c9d6dd'; cx.fill(WG.ctx, 'evenodd'); cx.strokeStyle = '#b3c3cc'; cx.lineWidth = lw(.8); cx.stroke(WG.ctxLine); } else { cx.fillStyle = '#d9e3e8'; cx.fill(NEIGH, 'evenodd'); }
  if (R) { cx.fillStyle = '#c9d6dd'; MAAK.forEach(m => m !== R && cx.fill(m.path, 'evenodd')); cx.strokeStyle = '#b3c3cc'; cx.lineWidth = lw(1); cx.stroke(E_REG); }
  const [x0, y0] = wxy(0, 0), [x1, y1] = wxy(W, H), vis = list.filter(k => k.bb[2] > x0 && k.bb[0] < x1 && k.bb[3] > y0 && k.bb[1] < y1);
  for (const k of vis) { cx.fillStyle = V.fill(k); cx.fill(k.path, 'evenodd'); if (V.isReg || !V.borders) { cx.strokeStyle = cx.fillStyle; cx.lineWidth = lw(.7); cx.stroke(k.path); } }
  if (V.miss) for (const k of vis) if (V.miss(k)) {
    if (!hatch) { const c = document.createElement('canvas'); c.width = c.height = 12; const q = c.getContext('2d'); q.strokeStyle = '#17324a80'; q.lineWidth = 3; q.beginPath(); for (const o of [-12, 0, 12]) { q.moveTo(o, 12); q.lineTo(o + 12, 0); } q.stroke(); hatch = c; }
    const p = cx.createPattern(hatch, 'repeat'); p.setTransform(new DOMMatrix().scale(.5 / cam.z)); cx.fillStyle = p; cx.fill(k.path, 'evenodd');
  }
  if (WG) {
    if (V.borders) { cx.strokeStyle = '#17324a'; cx.lineWidth = lw(V.scope ? 1.1 : .7); cx.stroke(WG.inner); } cx.strokeStyle = '#17324a'; cx.lineWidth = lw(V.scope ? 1.2 : .7); cx.stroke(WG.coast);
  } else {
  cx.fillStyle = '#6db4d9'; cx.globalAlpha = .62; if (R) { cx.save(); cx.clip(R.path, 'evenodd'); } cx.fill(LAKES); if (R) cx.restore(); cx.globalAlpha = 1;
  if (V.unit === 'k' && V.borders) { cx.strokeStyle = '#35516699'; cx.lineWidth = lw(R ? 1.2 : clamp(cam.z * 40, .4, 1.2)); cx.stroke(R ? R.inner : E_MUN); }
  cx.strokeStyle = '#17324a'; cx.lineWidth = lw(R ? 2.2 : 1.4); if (R) cx.stroke(R.edge); else { if (V.borders || V.unit === 'k') cx.stroke(E_REG); cx.lineWidth = lw(clamp(cam.z * 60, .45, 1.1)); cx.stroke(E_COAST); }
  }
  if (V.mark) { cx.strokeStyle = '#17324a'; cx.lineWidth = lw(4.5); cx.stroke(V.mark.edge); cx.strokeStyle = '#fff'; cx.lineWidth = lw(1.6); cx.stroke(V.mark.edge); }
  // Vaakunat ja nimet ruudun koordinaateissa
  cx.setTransform(DPR, 0, 0, DPR, 0, 0); cx.textAlign = 'center'; cx.textBaseline = 'middle';
  if (WG) for (const k of vis) if (tiny(k)) {
    const [x, y] = sxy(k.lx, k.ly), m = k === V.mark; cx.beginPath(); cx.arc(x, y, m ? 9 : V.scope ? 5 : 3, 0, TAU); cx.fillStyle = V.fill(k); cx.fill(); cx.strokeStyle = '#17324a'; cx.lineWidth = m ? 3 : 1.4; cx.stroke(); if (V.miss && V.miss(k)) { cx.beginPath(); cx.arc(x, y, 2, 0, TAU); cx.fillStyle = '#17324a'; cx.fill(); }
  }
  const box = []; const free = b => box.every(q => b[2] < q[0] || b[0] > q[2] || b[3] < q[1] || b[1] > q[3]) && (box.push(b), true);
  const lab = vis.filter(k => V.label(k)).sort((a, b) => (b === V.mark) - (a === V.mark) || b.pop - a.pop);
  for (const k of lab) {
    const [x, y] = sxy(k.lx, k.ly), dot = tiny(k), bw = (k.bw ?? k.bb[2] - k.bb[0]) * cam.z, ci = V.coats && V.coats(k) && img(k); let ty = dot ? y + 13 : y;
    if (ci && ci.ok) { const h = clamp(Math.min(bw, (k.bb[3] - k.bb[1]) * cam.z) * .55, 16, 46), w = h * ci.naturalWidth / ci.naturalHeight; if (free([x - w / 2, y - h / 2, x + w / 2, y + h / 2])) { cx.drawImage(ci, x - w / 2, y - h / 2, w, h); ty = y + h / 2 + 8; } }
    const f = k.isReg ? 14 : clamp(bw / 6, 12, 15); cx.font = `700 ${f}px Gabarito,sans-serif`;
    const parts = cx.measureText(k.name).width > bw * 1.1 && k.name.includes('-') ? k.name.replace('-', '-\n').split('\n') : [k.name], tw = Math.max(...parts.map(p => cx.measureText(p).width)), th = f * parts.length;
    if (k !== V.mark && !(dot && V.scope) && tw > bw * 1.7 + 14) continue;
    if (!free([x - tw / 2 - 2, ty - th / 2, x + tw / 2 + 2, ty + th / 2])) continue;
    cx.lineWidth = 3.5; cx.strokeStyle = '#ffffffd9'; cx.fillStyle = '#17324a';
    parts.forEach((p, i) => { const yy = ty + (i - (parts.length - 1) / 2) * f; cx.strokeText(p, x, yy); cx.fillText(p, x, yy); });
  }
}
let fx = [], drag = null; // tehosteet ja raahattava pala
function drawOver(t) {
  ox.setTransform(1, 0, 0, 1, 0, 0); ox.clearRect(0, 0, over.width, over.height);
  fx = fx.filter(f => t - f.t < f.d);
  for (const f of fx) { const k = Math.max(0, (t - f.t) / f.d); f.draw(k); }
  if (drag && drag.on) drag.draw();
}
const inMap = () => ox.setTransform(cam.z * DPR, 0, 0, cam.z * DPR, (W / 2 - cam.x * cam.z) * DPR, (H / 2 - cam.y * cam.z) * DPR);
const flash = (it, col, d = 700, n = 1) => fx.push({ t: performance.now(), d: d * n, draw(k) { inMap(); ox.globalAlpha = .75 * Math.abs(Math.sin((n === 1 ? .5 + k / 2 : k * n) * Math.PI)); ox.fillStyle = col; ox.fill(it.path, 'evenodd'); ox.lineJoin = 'round'; ox.strokeStyle = col; ox.lineWidth = 5 / cam.z; ox.stroke(it.edge); ox.globalAlpha = 1; const s = (it.ms ?? Math.min(it.bb[2] - it.bb[0], it.bb[3] - it.bb[1])) * cam.z; if (s < (n > 1 ? 60 : it.world ? 9 : 0)) { ox.setTransform(DPR, 0, 0, DPR, 0, 0); const [x, y] = it.world ? sxy(it.lx, it.ly) : sxy((it.bb[0] + it.bb[2]) / 2, (it.bb[1] + it.bb[3]) / 2); ox.strokeStyle = col; ox.lineWidth = 4; ox.beginPath(); ox.arc(x, y, n > 1 ? 26 + 14 * (1 - (k * n) % 1) : 12, 0, TAU); ox.stroke(); } } });
let hadOver = false;
function frame(t) {
  requestAnimationFrame(frame);
  if (goal) { const k = clamp((t - goal.t) / 520, 0, 1), e = 1 - (1 - k) ** 3, a = goal.from, b = goal.to; cam.z = a.z * (b.z / a.z) ** e; cam.x = a.x + (b.x - a.x) * e; cam.y = a.y + (b.y - a.y) * e; if (k === 1) goal = null; dirty = true; }
  if (drag?.on && G?.left && home && cam.z > home.z * 1.03) { const [x, y] = drag.at(), t = pad.t + 40, b = H - pad.b - 30, l = 40, r = W - pad.r - 30, dx = x < l ? -1 : x > r ? 1 : 0, dy = y < t ? -1 : y > b && y < b + 50 ? 1 : 0; if (dx || dy) { cam.x += dx * 7 / cam.z; cam.y += dy * 7 / cam.z; keep(); dirty = true; } }
  if (dirty) { dirty = false; draw(); document.body.classList.toggle('zoomed', !!home && !goal && cam.z > home.z * 1.03); }
  const need = fx.length || drag?.on; if (need || hadOver) drawOver(t); hadOver = !!need;
}

/* ---------- Kosketus kartalla ---------- */
const pts = new Map(); let moved = 0, pinch = 0, tapFn = null;
map.addEventListener('pointerdown', e => { map.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); if (pts.size === 1) moved = 0; else moved = 99; pinch = 0; });
map.addEventListener('pointermove', e => {
  const p = pts.get(e.pointerId); if (!p) return; const n = [e.clientX, e.clientY], dx = n[0] - p[0], dy = n[1] - p[1];
  if (pts.size === 1) { moved += Math.hypot(dx, dy); if (moved > 8) { goal = null; cam.x -= dx / cam.z; cam.y -= dy / cam.z; keep(); dirty = true; } }
  pts.set(e.pointerId, n);
  if (pts.size === 2) { const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]), m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; if (pinch) { zoomAt(d / pinch[0], m[0], m[1]); cam.x -= (m[0] - pinch[1]) / cam.z; cam.y -= (m[1] - pinch[2]) / cam.z; keep(); } pinch = [d, m[0], m[1]]; }
});
const up = e => { if (!pts.delete(e.pointerId)) return; pinch = 0; if (e.type === 'pointerup' && !pts.size && moved <= 8 && tapFn) tapFn(e.clientX, e.clientY); };
map.addEventListener('pointerup', up); map.addEventListener('pointercancel', up);
map.addEventListener('wheel', e => { e.preventDefault(); zoomAt(Math.exp(-e.deltaY * (e.ctrlKey ? .01 : .0016)), e.clientX, e.clientY); }, { passive: false });
$('zin').onclick = () => zoomAt(1.6); $('zout').onclick = () => zoomAt(1 / 1.6); $('zfit').onclick = () => fit(home.bb);
$('brd').onclick = () => { conf.borders = !conf.borders; saveConf(); V.borders = conf.borders; dirty = true; snd('nap'); brd(); say(conf.borders ? 'Rajat näkyvissä' : 'Rajat piilossa, vaikeampi'); };
const brd = () => { $('brd').setAttribute('aria-pressed', !conf.borders); $('brd').hidden = !G || !(['pala', 'vkartta'].includes(G.mode) || G.q?.type === 'etsi') || !$('end').hidden; };

/* ---------- Äänet ---------- */
let ac; function snd(n) {
  if (!conf.snd) return; try {
    ac ||= new (window.AudioContext || webkitAudioContext)(); if (ac.state === 'suspended') ac.resume();
    const S = { ok: [[660, 0, .1], [990, .07, .22]], no: [[190, 0, .16], [150, .09, .2]], nap: [[520, 0, .05]], loppu: [[523, 0, .18], [659, .11, .18], [784, .22, .2], [1047, .33, .5]] }[n];
    for (const [f, t, d] of S) { const o = ac.createOscillator(), g = ac.createGain(), T = ac.currentTime + t; o.type = n === 'no' ? 'triangle' : 'sine'; o.frequency.value = f; g.gain.setValueAtTime(0, T); g.gain.linearRampToValueAtTime(.16, T + .008); g.gain.exponentialRampToValueAtTime(.0008, T + d); o.connect(g).connect(ac.destination); o.start(T); o.stop(T + d + .02); }
  } catch {}
}
let sayT; function say(t, c = '', ms = 1500) { const s = $('say'); s.textContent = t; s.className = 'on ' + c; clearTimeout(sayT); sayT = setTimeout(() => s.className = '', ms); }

/* ---------- Joukot ---------- */
const SETN = { m: 'Maakunnat', k: 'Kunnat', c: 'Kaupungit', w: 'Maailma' }, WHOLE = set => set === 'w' ? 'Koko maailma' : 'Koko Suomi', unitOf = set => set === 'm' ? 'm' : set === 'w' ? 'w' : 'k';
const regsOf = set => set === 'w' ? MANT : MAAK, areaOf = set => set === 'm' ? 0 : set === 'w' ? conf.warea : conf.area, setArea = (set, v) => { if (set === 'w') conf.warea = v; else conf.area = v; };
const areaList = () => G.set === 'm' ? MAAK : G.reg ? REG(G.reg).own : G.set === 'w' ? MAAT : KUNNAT; // mihin kartalla voi osua
const itemsOf = (set, reg) => set === 'm' ? MAAK : set === 'w' ? reg ? REG(reg).own : MAAT : KUNNAT.filter(k => (!reg || k.reg === reg) && (set === 'k' || k.city));
const dist = (a, b) => Math.hypot(a.lx - b.lx, a.ly - b.ly);
const near = (it, pool, n) => pool.filter(k => k !== it).sort((a, b) => dist(it, a) - dist(it, b)).slice(0, n);
const poolFor = it => it.world ? MAAT : it.isReg ? MAAK : KUNNAT;
const known = (list, s = 'k') => list.filter(k => level(s, k.id) >= 2).length;
const show = (...ids) => { for (const i of ['homebar', 'home', 'bar', 'zoom', 'tray', 'dock', 'board', 'end', 'browse']) $(i).hidden = !ids.includes(i); };
let kb = 0; // puhelimen näppäimistön korkeus
function setPad(sheet) { // kartta sovitetaan paneelien väliin
  const s = sheet && $(sheet), k = sheet === 'dock' ? kb : 0, h = (s ? s.offsetHeight : 0) + k;
  if (wide()) pad = { t: $('bar').hidden ? 24 : 92, b: 24 + k, l: $('bar').hidden ? 24 : 24, r: s ? s.offsetWidth + 40 : 24 };
  else pad = { t: (sheet === 'home' ? 68 : $('bar').hidden ? 24 : 84), b: h + 14, l: 14, r: 14 };
}

/* ---------- Valikko ---------- */
let G = null; // käynnissä oleva kierros
let nav = 0, starting = false, homeDay = ''; const move = () => { starting = false; return ++nav; }; // latauksen tai haun odotus raukeaa, jos pelaaja ehtii siirtyä muualle
const MODES = [
  ['pala', 'Aseta kartalle', '<svg viewBox="0 0 34 42"><path d="M17 40C9 28 4 22 4 15a13 13 0 0 1 26 0c0 7-5 13-13 25z" fill="#c02637" stroke="#17324a" stroke-width="2.500" stroke-linejoin="round"/><circle cx="17" cy="15" r="5" fill="#fff"/></svg>', 'big a'],
  ['parit', 'Yhdistä vaakunat', '', 'big b'],
  ['etsi', 'Etsi kartalta', '', ''], ['nimea', 'Nimeä alue', '', ''], ['vkartta', 'Vaakuna kartalle', '', ''], ['vaakuna', 'Tunnista vaakuna', '', ''],
];
const WMODES = [MODES[0], ['nimea', 'Nimeä alue', '<svg viewBox="0 0 46 42"><path d="M4 12l14-7 13 5 11-3-2 20-12 10-14-5-9 2z" fill="#fff" stroke="#17324a" stroke-width="2.500" stroke-linejoin="round"/><path d="M18 18a5 5 0 1 1 7 5c-2 1-2 2-2 4M23 31v.5" fill="none" stroke="#17324a" stroke-width="3" stroke-linecap="round"/></svg>', 'big b'], ['etsi', 'Etsi kartalta', '', 'full']];
function goHome(now) {
  const my = move(); if (conf.set === 'w' && !MAAT.length) return loadWorld().then(() => my === nav && goHome(now), () => { if (my !== nav) return; conf.set = 'm'; goHome(now); say('Maailmankartta ei latautunut', 'bad'); });
  stash(); G = null; $('say').className = ''; drag = null; tapFn = homeTap; document.title = 'Kartturi'; if (!REG(conf.area)) conf.area = conf.set === 'm' ? 17 : 0; saveConf();
  const set = conf.set, reg = areaOf(set), list = itemsOf(set, reg), R = reg && REG(reg), W_ = set === 'w'; setGeo(W_ ? reg || 'w0' : 'fi');
  document.querySelectorAll('#sets button').forEach(b => b.setAttribute('aria-checked', b.dataset.s === set));
  $('area').hidden = false; $('aprev').hidden = $('anext').hidden = set === 'm';
  $('aname').innerHTML = `${R ? R.name : WHOLE(set)}<small>${W_ ? `Osaat ${known(list)}/${list.length} maata` : `Kartta ${known(list)}/${list.length}, vaakunat ${known(list.filter(k => k.coat), 'v')}/${list.filter(k => k.coat).length}`}</small>`;
  $('modes').innerHTML = ''; const ex = list.find(k => k.coat && k.pop > 5000) || list.find(k => k.coat);
  for (const [m, t, ic, c] of W_ ? WMODES : MODES) { const b = el('button', 'mode ' + c, (m === 'parit' && ex ? `<img src="${ex.coat}" alt="">` : ic) + `<span>${t}</span>`); b.onclick = () => start(m); $('modes').append(b); }
  const old = store.get('kesken', null); $('resume').hidden = !old; if (old) { $('resume').innerHTML = `Jatka: ${MODES.find(m => m[0] === old.mode)[1]}, ${old.reg ? REG(old.reg).name : old.set === 'w' ? 'koko maailma' : SETN[old.set].toLowerCase()} <b>${Object.keys(old.res).length}/${old.items.length}</b>`; $('resume').onclick = () => resume(old); }
  homeDay = day(); const due = dueItems(), done = daily.last === homeDay; $('extra').innerHTML = '';
  const add = (t, f) => { const b = el('button', '', t); b.onclick = f; $('extra').append(b); };
  add(done ? `Päivän 10: ${daily.res.filter(Boolean).length}/10` : 'Päivän 10' + (daily.streak && daily.last === addDays(day(), -1) ? `, putki ${daily.streak}` : ''), () => daily.last === day() ? endDaily() : startDaily());
  if (due.length) add(`Kertaa (${Math.min(due.length, 20)})`, startReview); if (!W_) add('Selaa', browse); add('Tulostaulu', () => scores());
  show('homebar', 'home'); setPad('home');
  V = { scope: reg || null, unit: unitOf(set), isReg: set === 'm', borders: true, fill: k => set === 'c' && !k.city ? '#e8eef1' : mix(TINT[k.tint], .22 + .78 * Math.min(level('k', k.id), 4) / 4), label: k => level('k', k.id) >= 2 && (set !== 'c' || k.city) };
  fit(scopeBB(reg), now); dirty = true;
}
function homeTap(x, y) { // kartan napautus valitsee maakunnan
  const W_ = conf.set === 'w', k = at(W_ ? itemsOf('w', conf.warea) : KUNNAT, x, y); if (!k) return; snd('nap'); if (W_) { if (conf.warea) return say(k.name); conf.warea = k.reg; return goHome(); }
  if (conf.set === 'm') return say(REG(k.reg).name); if (conf.area === k.reg) return say(k.name); conf.area = k.reg; goHome();
}
document.querySelectorAll('#sets button').forEach(b => b.onclick = () => { conf.set = b.dataset.s; snd('nap'); if (conf.set === 'w' && !MAAT.length) say('Ladataan maailmaa', '', 4000); goHome(); });
const orderOf = set => [0, ...regsOf(set).map(m => m.code)], step = d => { const o = orderOf(conf.set); setArea(conf.set, o[(o.indexOf(areaOf(conf.set)) + d + o.length) % o.length]); goHome(); };
$('aprev').onclick = () => step(-1); $('anext').onclick = () => step(1);
const bar = (a, n) => `<u style="--p:${n ? a / n * 100 : 0}%"></u>`;
$('aname').onclick = () => {
  if (conf.set === 'm') return; const d = $('areas'); d.innerHTML = '';
  const set = conf.set, W_ = set === 'w'; for (const c of orderOf(set)) { const l = itemsOf(set, c), b = el('button', '', `${c && !W_ ? `<img src="${REG(c).coat}" alt="" loading="lazy">` : '<i></i>'}<span>${c ? REG(c).name : WHOLE(set)}</span><small>${W_ ? `${known(l)}/${l.length} ${bar(known(l), l.length)}` : `Kartta ${bar(known(l), l.length)}Vaakunat ${bar(known(l.filter(k => k.coat), 'v'), l.filter(k => k.coat).length)}`}</small>`); if (W_) { b.firstChild.remove(); b.style.gridTemplateColumns = '1fr auto'; } b.setAttribute('aria-current', c === areaOf(set)); b.onclick = () => { setArea(set, c); d.close(); goHome(); }; d.append(b); }
  d.showModal(); d.querySelector('[aria-current=true]')?.scrollIntoView({ block: 'center' });
};
$('areas').onclick = e => { if (e.target === $('areas')) $('areas').close(); };
const sndIcon = () => { $('wave').style.opacity = conf.snd ? 1 : 0; $('snd').setAttribute('aria-pressed', conf.snd); }; $('snd').onclick = () => { conf.snd = !conf.snd; saveConf(); sndIcon(); snd('ok'); }; sndIcon();

/* ---------- Kierros ---------- */
function pick(list, n, skill) { // heikoimmat ensin, satunnaisuutta mukana
  if (!n || list.length <= n) return shuffle(list); return shuffle(list.map(k => [level(skill, k.id) + Math.random() * 1.6, k]).sort((a, b) => a[0] - b[0]).slice(0, n).map(q => q[1]));
}
/* Väärä arvaus ei paljasta mitään. Kahden virheen jälkeen vastauksen saa näkyviin vain pyytämällä. */
function help(k) { if (G) G.help = k; $('help').hidden = !k; }
$('help').onclick = () => {
  const k = G?.help; if (!k || G.lock) return; help(null); snd('nap'); send(k, '?');
  if (G.left) { flash(k, '#f6a800', 600, 4); return say(`${k.name} kuuluu vilkkuvaan kohtaan`, '', 2400); }
  if (G.boards) return document.querySelector(`.nm[data-id="${k.id}"]`)?.classList.add('hint');
  document.querySelector(`.opt[data-id="${k.id}"]`)?.classList.add('yes'); if ($('typed')) say(k.name, '', 1500); answered(false);
};
function begin(g) {
  move(); G = Object.assign({ hidePool: true, t0: Date.now(), res: {}, tries: 0, total: g.items.length, n: 0 }, g); fx = []; tapFn = null; help(null);
  if (!history.state?.peli) history.pushState({ peli: 1 }, ''); $('prog').style.width = 0; count(); snd('nap');
}
const count = () => { $('count').textContent = `${Math.min(G.n + 1, G.total)}/${G.total}`; $('prog').style.width = G.n / G.total * 100 + '%'; };
const prompt = (a, b) => { $('ptop').textContent = a; $('pname').textContent = b; $('pname').className = b.length > 15 ? 'long' : ''; };
const rkey = (g, it, skill) => g.set === 'x' ? skill + it.id : it.id;
function mark(it, skill, ok, free) { send(it, it.id); const r = rkey(G, it, skill); if (G.res[r] === undefined) { G.res[r] = ok; if (!ok || !free) learn(skill, it.id, ok); } }
const RES = ['pala', 'vkartta', 'parit', 'etsi', 'nimea', 'vaakuna'];
function stash() { // kesken jäänyt kierros talteen
  if (!G || !RES.includes(G.mode) || !$('end').hidden) return; const n = Object.keys(G.res).length;
  if (n && n < G.items.length) store.set('kesken', { mode: G.mode, set: G.set, reg: G.reg, only: G.only, items: G.items.map(k => k.id), res: G.res, s: (hid || Date.now()) - G.t0 }); else if (n) store.set('kesken', null);
}
addEventListener('pagehide', stash);
async function resume(r) {
  if (r.set === 'w') { const my = move(); try { await loadWorld(); } catch { return my === nav && say('Maailmankartta ei latautunut', 'bad'); } if (my !== nav) return; }
  const items = r.items.map(i => I[i]).filter(Boolean), left = items.filter(k => r.res[k.id] === undefined); conf.set = r.set; if (r.set !== 'm') setArea(r.set, r.reg); saveConf();
  begin({ mode: r.mode, set: r.set, reg: r.reg, skill: ['parit', 'vkartta', 'vaakuna'].includes(r.mode) ? 'v' : 'k', items, only: r.only, res: r.res, n: items.length - left.length, t0: Date.now() - r.s }); launch(left);
}
function launch(list) { setGeo(G.set === 'w' ? G.reg || 'w0' : 'fi'); if (G.mode === 'pala' || G.mode === 'vkartta') startTray(list); else if (G.mode === 'parit') startPairs(list); else startQ(list.map(k => ({ type: G.mode, it: k, scope: G.reg || null }))); }
async function start(mode, only) {
  if (starting) return; const set = only ? G?.set ?? conf.set : conf.set, reg = only ? G?.reg ?? areaOf(set) : areaOf(set), skill = ['parit', 'vkartta', 'vaakuna'].includes(mode) ? 'v' : 'k';
  let list = only || itemsOf(set, reg); if (skill === 'v') list = list.filter(k => k.coat);
  if (!list.length) return say('Tältä alueelta ei ole vaakunoita');
  const my = move(); starting = true; let run = null, items = null; // tulostauluun kelpaavan kierroksen kysymykset arpoo palvelin
  try { if (!only && list.length >= 5) { const a = await api('alku', { mode, set, reg }, 1800); items = a.items.map(i => I[i]); if (items.every(Boolean)) run = { id: a.r, i: 0, q: [], busy: false, res: null }; else items = null; } } catch {} if (my !== nav) return;
  if (run) run.done = new Promise(ok => run.ok = ok); items ||= pick(list, only ? 0 : reg || set === 'm' ? 0 : 20, skill);
  begin({ mode, set, reg, skill, items, only: !!only, run });
  store.set('kesken', null); launch(items);
}

/* ---------- Tulostaulu: palvelin mittaa ajan, selain lähettää vain vastaukset ---------- */
async function api(path, d, ms = 8000) {
  const c = new AbortController(), t = setTimeout(() => c.abort(), ms); try { const r = await fetch('../api/kartturi/' + path, d ? { method: 'POST', body: JSON.stringify(d), signal: c.signal } : { signal: c.signal }), j = await r.json(); if (!r.ok) throw Object.assign(new Error(j.m || 'Virhe'), { palvelin: true }); return j; } finally { clearTimeout(t); }
}
function send(k, a) { const r = G?.run; if (!r || r.dead) return; r.q.push([k.id, a]); flush(r); }
async function flush(r) { // vastaukset lähtevät järjestyksessä; katkon jälkeen yritetään uudelleen
  if (r.busy || !r.q.length) return; r.busy = true; const e = r.q.slice(0, 50);
  for (let n = 0; ; n++) try { const a = await api('vastaus', { r: r.id, i: r.i, e }); r.i++; r.q.splice(0, e.length); if (a.ms || a.hylatty) r.ok(r.res = a); break; } catch (x) { if (x.palvelin || n > 7) { r.dead = true; r.ok(null); break; } await new Promise(z => setTimeout(z, 400 + n * 500)); }
  r.busy = false; if (!r.dead) flush(r);
}
const time1 = ms => `${Math.floor(ms / 60000)}.${String(Math.floor(ms / 1000) % 60).padStart(2, '0')},${Math.floor(ms / 100) % 10}`;
const owner = () => { let o = store.get('laite', ''); if (o.length < 16) { o = [...crypto.getRandomValues(new Uint8Array(18))].map(b => b.toString(16).padStart(2, '0')).join(''); store.set('laite', o); } return o; };
function rankBox(g) { // kierroksen virallinen aika ja tallennus nimellä
  const D = $('rank'), here = () => G === g && $('rank') === D, re = () => { setPad('end'); fit(home.bb); }; if (!g.run) { D.hidden = true; return; }
  const slow = setTimeout(() => here() && g.run.q.length && (D.textContent = 'Yhteys pätkii, lähetetään vastauksia…'), 2500);
  g.run.done.then(r => { clearTimeout(slow); if (!here()) return; if (!r) { D.textContent = 'Yhteys katkesi, joten aikaa ei voi tallentaa tulostauluun.'; return re(); } if (r.hylatty) { D.textContent = 'Aikaa ei hyväksytty tulostauluun.'; return re(); }
    const pen = r.err * 5 + r.show * 15; $('ltime').textContent = ''; D.innerHTML = `<p><b>Aika ${time1(r.ms)}</b>${pen ? `, josta sakkoa ${pen} s` : ''}. ${r.sija <= r.top ? `Tulostaulussa sija ${r.sija}.` : ''}</p>`; if (r.sija > r.top) return re();
    const f = el('form', 'row', '<input type="text" id="who" maxlength="12" autocomplete="nickname" placeholder="Nimesi" aria-label="Nimesi"><button class="btn go">Tallenna</button>'), i = f.firstChild; i.value = conf.name; D.append(f); re();
    f.onsubmit = async e => { e.preventDefault(); const name = i.value.trim(); if (name.length < 2) return say('Kirjoita nimesi'); f.lastChild.disabled = true; try { const a = await api('tallenna', { r: g.run.id, name, o: owner() }); conf.name = name; saveConf(); if (!here()) return; D.innerHTML = `<p><b>${a.vanha ? `Parempi aikasi ${time1(a.vanha)} on jo taulussa, sija ${a.sija}.` : a.sija ? `Tallennettu, sija ${a.sija}.` : 'Tallennettu.'}</b></p>`; const b = el('button', 'btn', 'Katso tulostaulu'); b.onclick = () => scores(g.mode, g.set, g.reg); D.append(b); snd('ok'); re(); } catch (x) { f.lastChild.disabled = false; say(x.palvelin ? x.message : 'Ei yhteyttä, yritä uudelleen', 'bad', 2400); } };
  });
}
function scores(mode, set = conf.set, reg = areaOf(set)) {
  const d = $('scores'); mode ||= store.get('taulu', 'pala'); d.innerHTML = '<div class="top"><h2>Tulostaulu</h2><button class="ic flat" aria-label="Sulje"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div><div class="row"><select aria-label="Pelitila"></select><select aria-label="Alue"></select></div><ol></ol><p class="note">Nopein aika voittaa. Väärä vastaus lisää 5 s ja Näytä 15 s.</p>';
  const [ms, as] = d.querySelectorAll('select'), ol = d.querySelector('ol'); d.querySelector('button').onclick = () => d.close();
  const opt = (v, t) => { const o = new Option(t, v); return o; }, group = (t, l) => { const g = document.createElement('optgroup'); g.label = t; g.append(...l); as.append(g); };
  as.append(opt('m.0', 'Maakunnat')); for (const c of ['w', 'k', 'c']) group(SETN[c], orderOf(c).filter(r => c !== 'c' || !r || itemsOf('c', r).length >= 5).map(r => opt(c + '.' + r, r ? c === 'c' ? REG(r).name + ', kaupungit' : REG(r).name : c === 'w' ? 'Koko maailma, 20 maata' : `Koko Suomi, 20 ${c === 'c' ? 'kaupunkia' : 'kuntaa'}`)));
  as.value = set + '.' + reg; if (!as.value) as.value = set + '.0'; let turn = 0;
  const modes = () => { const w = as.value[0] === 'w', v = ms.value || mode; ms.replaceChildren(...(w ? WMODES : MODES).map(m => opt(m[0], m[1]))); ms.value = v; if (!ms.value) ms.value = 'pala'; };
  const load = async () => { const t = ++turn, [a, r] = as.value.split('.'); store.set('taulu', ms.value); ol.innerHTML = '<li class="tyhja">Haetaan tuloksia…</li>';
    try { const j = await api(`tulokset?mode=${ms.value}&set=${a}&reg=${r}`); if (t !== turn) return; ol.innerHTML = ''; if (!j.lista.length) ol.append(el('li', 'tyhja', 'Ei vielä aikoja. Ota ensimmäinen sija!')); j.lista.forEach((q, i) => { const li = el('li', q.n === conf.name ? 'oma' : '', `<b>${i + 1}</b><span></span><small>${q.e ? `${q.e} ${q.e === 1 ? 'virhe' : 'virhettä'}` : ''}</small><strong>${time1(q.ms)}</strong>`); li.children[1].textContent = q.n; ol.append(li); }); } catch { if (t === turn) ol.innerHTML = '<li class="tyhja">Tulostaulu ei vastaa. Tarkista yhteys.</li>'; } };
  as.onchange = () => { modes(); load(); }; ms.onchange = load; modes(); load(); if (!d.open) d.showModal();
}
$('scores').onclick = e => { if (e.target === $('scores')) $('scores').close(); };
const gameView = o => { V = Object.assign({ scope: G.reg || null, unit: unitOf(G.set), isReg: G.set === 'm', borders: conf.borders || G.mode === 'nimea', fill: k => G.res[k.id] !== undefined && G.shown?.has(k.id) ? TINT[k.tint] : G.hidePool || G.pool.has(k.id) ? '#fff' : '#e3eaee', miss: k => G.shown?.has(k.id) && G.res[k.id] === false, label: k => G.shown?.has(k.id) }, o); dirty = true; };
const scopeBB = s => WG ? WG.bb : s ? REG(s).bb : ALLBB;

/* Palat: muodot tai vaakunat raahataan kartalle */
function startTray(list) {
  G.left = list.slice(); G.shown = new Set(Object.keys(G.res)); G.sel = null; G.err = {}; G.pool = new Set(itemsOf(G.set, G.reg).map(k => k.id)); show('bar', 'zoom', 'tray'); fillTray(); setPad('tray');
  brd(); prompt(G.mode === 'pala' ? 'Vedä nimi paikalleen' : 'Vedä vaakuna kunnalleen', G.reg ? REG(G.reg).name : G.set === 'w' ? 'Koko maailma' : SETN[G.set]); if (G.mode === 'vkartta' && G.set === 'm') $('ptop').textContent = 'Vedä vaakuna maakunnalleen';
  gameView({ coats: G.mode === 'vkartta' ? k => G.shown.has(k.id) : null }); fit(scopeBB(G.reg)); tapFn = (x, y) => { if (!G.sel) return say(G.mode === 'pala' ? 'Valitse ensin nimi listasta' : 'Valitse ensin vaakuna listasta'); drop(G.sel, x, y); };
}
function fillTray() {
  const T = $('tray'), max = 40; for (const k of G.left.slice(0, max)) { if (T.querySelector(`[data-id="${k.id}"]`)) continue; T.append(piece(k)); }
  [...T.children].forEach(b => { if (!G.left.some(k => k.id === b.dataset.id)) b.remove(); });
}
function piece(k) {
  const b = el('button', 'pc'); b.dataset.id = k.id;
  if (G.mode === 'pala') {
    b.className = 'pc nimi'; b.innerHTML = `<svg viewBox="0 0 34 42" aria-hidden="true"><path d="M17 40C9 28 4 22 4 15a13 13 0 0 1 26 0c0 7-5 13-13 25z"/><circle cx="17" cy="15" r="5"/></svg><span>${k.name}</span>`;
  } else { b.innerHTML = `<img src="${k.coat}" alt="Vaakuna">`; b.setAttribute('aria-label', 'Vaakuna'); img(k); }
  b.addEventListener('pointerdown', e => {
    if (drag?.on) return; const s = [e.clientX, e.clientY], id = e.pointerId, own = drag = { on: false, k, id }; if (e.pointerType === 'mouse') b.setPointerCapture(id);
    const move = ev => { if (ev.pointerId !== id || drag !== own) return; const dx = ev.clientX - s[0], dy = ev.clientY - s[1]; if (!drag.on) { const mouse = ev.pointerType === 'mouse'; if (mouse ? Math.hypot(dx, dy) < 6 : wide() ? dx > -7 : dy > -7) return; lift(k, b, ev.pointerType !== 'mouse'); try { b.setPointerCapture(id); } catch {} } drag.x = ev.clientX; drag.y = ev.clientY; };
    const stop = ev => { if (ev.pointerId !== id) return; b.removeEventListener('pointermove', move); b.removeEventListener('pointerup', stop); b.removeEventListener('pointercancel', stop); const d = drag === own ? own : null; if (d) drag = null; b.classList.remove('lift'); if (ev.type === 'pointerup' && d?.on) { b.dataset.dragged = 1; setTimeout(() => delete b.dataset.dragged, 50); const [x, y] = d.at(); const r = $('tray').getBoundingClientRect(); if (wide() ? x < r.left : y < r.top) drop(k, x, y); } };
    b.addEventListener('pointermove', move); b.addEventListener('pointerup', stop); b.addEventListener('pointercancel', stop);
  });
  b.onclick = () => { if (b.dataset.dragged) return; G.sel = G.sel === k ? null : k; document.querySelectorAll('.pc').forEach(p => p.classList.toggle('sel', p.dataset.id === G.sel?.id)); snd('nap'); if (G.sel) say('Napauta oikeaa kohtaa kartalla'); };
  return b;
}
function lift(k, b, touch) {
  b.classList.add('lift'); const ci = img(k), up = touch ? 48 : 0;
  Object.assign(drag, { on: true, at: () => [drag?.x ?? d.x, (drag?.y ?? d.y) - up], draw() {
    const [x, y] = this.at();
    if (conf.borders) { const o = y > pad.t - 10 && at(areaList(), x, y); if (o && tiny(o)) { const [p, q] = sxy(o.lx, o.ly); ox.setTransform(DPR, 0, 0, DPR, 0, 0); ox.strokeStyle = '#17324a'; ox.lineWidth = 3.5; ox.beginPath(); ox.arc(p, q, 9, 0, TAU); ox.stroke(); } else if (o) { inMap(); ox.strokeStyle = '#17324a'; ox.lineWidth = 3.5 / cam.z; ox.lineJoin = 'round'; ox.stroke(o.edge); } }
    if (G.mode === 'pala') {
      ox.setTransform(DPR, 0, 0, DPR, x * DPR, y * DPR); ox.lineJoin = 'round'; ox.beginPath(); ox.moveTo(0, 0); ox.bezierCurveTo(-8, -13, -14, -19, -14, -27); ox.arc(0, -27, 14, Math.PI, 0); ox.bezierCurveTo(14, -19, 8, -13, 0, 0); ox.fillStyle = '#c02637'; ox.fill(); ox.strokeStyle = '#fff'; ox.lineWidth = 2; ox.stroke(); ox.fillStyle = '#fff'; ox.beginPath(); ox.arc(0, -27, 5, 0, TAU); ox.fill();
      ox.font = '800 17px Gabarito,sans-serif'; ox.textAlign = 'center'; ox.textBaseline = 'middle'; const w = ox.measureText(k.name).width + 22, mx = clamp(x, w / 2 + 6, W - w / 2 - 6) - x; ox.fillStyle = '#17324a'; ox.beginPath(); ox.roundRect(mx - w / 2, -78, w, 32, 9); ox.fill(); ox.fillStyle = '#fff'; ox.fillText(k.name, mx, -61);
    }
    else if (ci?.ok) { const H1 = 62, w1 = H1 * ci.naturalWidth / ci.naturalHeight; ox.setTransform(DPR, 0, 0, DPR, 0, 0); ox.drawImage(ci, x - w1 / 2, y - H1 - 8, w1, H1); ox.fillStyle = '#17324a'; ox.beginPath(); ox.moveTo(x - 6, y - 9); ox.lineTo(x + 6, y - 9); ox.lineTo(x, y); ox.fill(); }
  } }); const d = drag; snd('nap');
}
function targetHit(k, x, y) { // onko piste kohteessa; rajan tuntuma ja pikkukunnan keskusta kelpaavat
  const [a, b] = wxy(x, y); if (hit([k], a, b)) return true;
  for (let i = 0; i < 8; i++) { const [p, q] = wxy(x + 7 * Math.cos(i * TAU / 8), y + 7 * Math.sin(i * TAU / 8)); if (hit([k], p, q)) return true; }
  const [lx, ly] = sxy(k.lx, k.ly); return Math.hypot(x - lx, y - ly) < 16;
}
function drop(k, x, y) {
  if (!G || !G.left.includes(k)) return;
  if (targetHit(k, x, y)) {
    if (G.help === k) help(null); mark(k, G.skill, !G.err[k.id], G.left.length === 1 && G.total > 1 && G.set !== 'c' && (!!G.reg || G.set === 'm')); G.shown.add(k.id); G.left = G.left.filter(q => q !== k); G.n++; if (G.sel === k) G.sel = null; count(); snd('ok'); navigator.vibrate?.(12); flash(k, '#ffffff', 420); dirty = true;
    if (G.mode === 'vkartta' || tiny(k)) say(k.name, 'ok'); fillTray(); if (!G.left.length) { const g = G; setTimeout(() => G === g && finish(), 900); } return;
  }
  const o = at(areaList(), x, y); if (!o) return say(WG ? 'Ei osunut maahan' : 'Ei osunut kartalle'); send(k, o.id);
  G.err[k.id] = (G.err[k.id] || 0) + 1; snd('no'); navigator.vibrate?.([30, 40, 30]); flash(o, '#c02637', 600);
  say(G.mode === 'pala' ? `${k.name} ei ole tässä` : 'Vaakuna ei kuulu tähän', 'bad'); if (G.err[k.id] >= 2) help(k);
}

/* Kysymykset: etsi, nimeä, vaakuna */
function startQ(qs) { G.qs = qs; G.shown = new Set(); G.pool = new Set(); show('bar', 'zoom'); $('dock').innerHTML = ''; ask(); }
function ask(same) { // same: vastaustapa vaihtui, kysymys ja sen virheet pysyvät
  const q = G.q = G.qs[0]; if (!q) return finish(); if (!same) G.tries = 0; G.lock = G.told = false; G.shown.clear(); V.mark = null; count(); const k = q.it, D = $('dock'), keep = q.type === 'nimea' && conf.type && !G.daily && $('typed');
  const set = k.isReg ? 'm' : G.set === 'x' ? k.world ? 'w' : 'k' : G.set; setGeo(k.world ? q.scope || 'w0' : 'fi'); G.pool = new Set(itemsOf(set, q.scope).map(i => i.id)); const scope = q.scope; if (!keep) D.innerHTML = '';
  const view = { scope, unit: k.world ? 'w' : k.isReg ? 'm' : 'k', isReg: !!k.isReg }, again = q.again ? 'Vielä kerran: ' : '';
  if (q.type === 'etsi') {
    prompt(again + (q.scope && G.set === 'x' ? `Etsi (${REG(q.scope).name})` : again ? 'etsi' : 'Etsi kartalta'), k.name); const b = el('button', 'link', 'En tiedä, näytä'); b.onclick = () => reveal(); D.append(b); tapFn = tapFind;
  } else {
    if (q.type === 'vaakuna') { prompt(again + (again ? 'kenen vaakuna?' : 'Kenen vaakuna?'), k.isReg ? 'Maakunta' : REG(k.reg).name); D.append(el('div', 'dcoat', `<img src="${k.coat}" alt="Vaakuna">`)); }
    else prompt(again + (again ? k.world ? 'mikä maa?' : 'mikä alue?' : k.world ? 'Mikä maa on korostettu?' : 'Mikä alue on korostettu?'), scope ? REG(scope).name : WHOLE(set));
    const same = q.type === 'vaakuna' && !k.isReg ? KUNNAT.filter(i => i.reg === k.reg && (G.set !== 'c' || i.city)) : itemsOf(set, scope); let alt = shuffle(near(k, same, 7), G.rnd).slice(0, 3); if (alt.length < 3) alt = [...alt, ...near(k, (k.isReg ? MAAK : REG(k.reg).own).filter(i => !alt.includes(i)), 3 - alt.length)];
    if (q.type === 'nimea' && conf.type && !G.daily) { typing(D); } else {
    const box = el('div', 'opts'); for (const o of shuffle([k, ...alt], G.rnd)) { const b = el('button', 'opt', o.name); b.dataset.id = o.id; b.onclick = () => choose(o, b); box.append(b); } D.append(box); if (q.type === 'nimea' && !G.daily) { const l = el('button', 'link', 'Kirjoita nimi itse'); l.onclick = () => { if (G.lock) return; conf.type = true; saveConf(); ask(true); $('typed').focus(); }; D.append(l); } } tapFn = null;
  }
  show('bar', 'zoom', 'dock'); brd(); setPad('dock'); gameView(view);
  if (q.type === 'nimea') { V.mark = k; const f = V.fill; V.fill = i => i === k ? TINT[k.tint] : f(i); V.label = i => i !== k && G.shown.has(i.id); }
  if (q.type === 'vaakuna') { V.label = i => G.shown.has(i.id); }
  if (!home || home.bb !== scopeBB(scope) || home.pb !== pad.b || cam.z > home.z * 1.03 || closeUp(q)) fitQ();
}
const closeUp = q => q.type === 'nimea' && WG && !q.scope; // koko maailmassa korostettu maa tuodaan lähelle
function fitQ() {
  const q = G.q, k = q.it, r = 5000; fit(scopeBB(q.scope)); home.pb = pad.b;
  if (closeUp(q)) { fit([k.lx - r, k.ly - r, k.lx + r, k.ly + r]); home = { ...camFor(WG.bb), bb: WG.bb, pb: pad.b }; }
}
const norm = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[\s-]+/g, ' ').trim();
function typing(D) { // kenttä säilyy kysymysten välillä, jotta näppäimistö pysyy auki
  let i = $('typed'); if (i) { i.value = ''; i.className = ''; return; }
  const f = el('form', 'row', `<input type="text" id="typed" autocomplete="off" autocorrect="off" autocapitalize="words" spellcheck="false" enterkeyhint="done" placeholder="Alueen nimi" aria-label="Alueen nimi"><button class="btn go">Vastaa</button>`); i = f.firstChild;
  const l = el('button', 'link', 'Näytä vaihtoehdot'); l.onclick = () => { if (G.lock) return; conf.type = false; saveConf(); $('dock').innerHTML = ''; ask(true); }; D.append(f, l); f.lastChild.onpointerdown = e => e.preventDefault();
  f.onsubmit = e => {
    e.preventDefault(); if (G.lock) return; const v = norm(i.value), k = G.q.it, same = o => norm(o.name) === v || norm(o.sv) === v || norm(o.name).replace(/ (kunta|tl)$/, '') === v; if (!v) return say('Kirjoita ensin nimi');
    if (same(k)) { snd('ok'); say(k.name, 'ok', 900); flash(k, '#ffffff', 420); return answered(!G.tries); }
    const o = poolFor(k).find(same); G.tries++; if (!G.q.again) send(k, '-'); snd('no'); i.select(); say(o ? `Ei ole ${o.name}` : 'Ei ihan, yritä vielä', 'bad'); if (G.tries >= 2) help(k);
  };
}
function answered(ok) {
  const q = G.q, k = q.it; G.lock = true; help(null); if (!q.again) { mark(k, q.type === 'vaakuna' ? 'v' : 'k', ok); G.n++; if (!ok && !G.daily && G.qs.length > 2) G.qs.push({ ...q, again: true }); } G.log?.push(ok); G.shown = new Set([k.id]); if (V.mark !== k) { const f = V.fill; V.fill = i => i === k ? TINT[k.tint] : f(i); } G.qs.shift(); const g = G; dirty = true; count();
  setTimeout(() => G === g && ask(), ok ? 850 : 1500);
}
function tapFind(x, y) {
  if (G.lock) return; const k = G.q.it, o = at(k.isReg ? MAAK : G.q.scope ? REG(G.q.scope).own : poolFor(k), x, y);
  if (o === k || targetHit(k, x, y)) { snd('ok'); navigator.vibrate?.(12); flash(k, '#ffffff', 420); say(k.name, 'ok', 900); return answered(!G.tries && !G.told); }
  if (!o) return; snd('no'); flash(o, '#c02637', 700); G.tries++; send(k, o.id); if (!G.told) say(`${k.name} ei ole tässä`, 'bad');
}
function reveal() { if (G.lock || G.told) return; G.told = true; const k = G.q.it, g = G; send(k, '?'); say(`${k.name} on tässä. Napauta sitä.`, '', 2600); const loop = () => { if (G === g && G.told && G.q?.it === k && !G.lock) { flash(k, '#f6a800', 600, 2); setTimeout(loop, 1400); } }; loop(); }
function choose(o, b) {
  if (G.lock) return; const k = G.q.it; if (o === k) { b.classList.add('yes'); snd('ok'); if (G.q.type === 'nimea') flash(k, '#ffffff', 420); return answered(!G.tries); }
  if (b.classList.contains('no')) return; b.classList.add('no'); G.tries++; send(k, o.id); snd('no'); navigator.vibrate?.([30, 40, 30]); if (G.tries >= 2) help(k);
}

/* Parit: vaakunat ja nimet */
function startPairs(list) {
  const n = list.length, c = Math.ceil(n / 6); G.boards = Array.from({ length: c }, (_, i) => list.slice(Math.round(i * n / c), Math.round((i + 1) * n / c))); show('bar', 'board'); G.err = {}; prompt('Vedä vaakuna nimelle', G.reg ? REG(G.reg).name : G.set === 'w' ? 'Koko maailma' : SETN[G.set]); board();
}
function board() {
  const B = G.boards.shift(); if (!B) return finish(); G.sel = drag = null; G.open = new Set(B.map(k => k.id)); const bin = $('bin'), C = el('div', 'coats'), N = el('div', 'names'); bin.replaceChildren(C, N); C.style.gridTemplateColumns = `repeat(${[0, 1, 2, 3, 2][B.length] || 3},1fr)`;
  const other = k => !B.includes(k) && k.coat, fresh = shuffle(G.boards.flat()), extra = [...new Set([...fresh, ...shuffle(itemsOf(G.set, G.reg).filter(other)), ...near(B[0], (G.reg ? REG(G.reg).own : poolFor(B[0])).filter(other), 6)])].slice(0, Math.max(2, 4 - B.length)), names = [...B, ...extra];
  const add = (box, k, cls, html) => { const b = el('button', cls, html); b.dataset.id = k.id; box.append(b); return b; };
  for (const k of B) { const b = add(C, k, 'ct', `<img src="${k.coat}" alt="Vaakuna" draggable="false">`); img(k); grab(b, k, 'v'); }
  for (const k of shuffle(names)) grab(add(N, k, 'nm', `<span>${k.name}</span>`), k, 'n');
  G.boards[0]?.forEach(img);
}
function grab(b, k, side) {
  b.addEventListener('pointerdown', e => {
    if (!G || b.classList.contains('done') || drag) return; let hov = null; const id = e.pointerId, s = [e.clientX, e.clientY]; b.setPointerCapture(id); drag = { on: false, x: s[0], y: s[1], draw() { const ci = side === 'v' && img(k); ox.setTransform(DPR, 0, 0, DPR, 0, 0); if (ci?.ok) { const h = 96, w = h * ci.naturalWidth / ci.naturalHeight; ox.drawImage(ci, this.x - w / 2, this.y - h * .7, w, h); } else { const r = b.getBoundingClientRect(); ox.strokeStyle = '#17324a'; ox.lineWidth = 5; ox.lineCap = 'round'; ox.beginPath(); ox.moveTo(r.left + r.width / 2, r.top + 4); ox.lineTo(this.x, this.y); ox.stroke(); } } };
    const mv = ev => { if (ev.pointerId !== id || !drag) return; drag.x = ev.clientX; drag.y = ev.clientY; if (!drag.on && Math.hypot(ev.clientX - s[0], ev.clientY - s[1]) > 8) { drag.on = true; b.classList.add('lift'); } if (drag.on) { const o = document.elementFromPoint(ev.clientX, ev.clientY)?.closest(side === 'v' ? '.nm' : '.ct'); if (o !== hov) { hov?.classList.remove('over'); hov = o; if (o && !o.classList.contains('done')) o.classList.add('over'); } } };
    const st = ev => { if (ev.pointerId !== id) return; for (const t of ['pointermove', 'pointerup', 'pointercancel']) b.removeEventListener(t, t === 'pointermove' ? mv : st); b.classList.remove('lift'); hov?.classList.remove('over'); const on = drag?.on; drag = null; if (ev.type === 'pointercancel') return;
      if (on) { const o = document.elementFromPoint(ev.clientX, ev.clientY)?.closest(side === 'v' ? '.nm' : '.ct'); if (o && !o.classList.contains('done')) pair(side === 'v' ? k : I[o.dataset.id], side === 'v' ? I[o.dataset.id] : k); return; }
      if (G.sel && G.sel.side !== side) { const a = G.sel; sel(null); pair(side === 'v' ? k : a.k, side === 'v' ? a.k : k); } else sel(G.sel?.k === k ? null : { k, side, b }); };
    b.addEventListener('pointermove', mv); b.addEventListener('pointerup', st); b.addEventListener('pointercancel', st);
  });
}
function sel(s) { G.sel = s; document.querySelectorAll('#board .sel').forEach(b => b.classList.remove('sel')); if (s) { s.b.classList.add('sel'); snd('nap'); } }
function pair(v, n) {
  const cb = document.querySelector(`.ct[data-id="${v.id}"]`), nb = document.querySelector(`.nm[data-id="${n.id}"]`); sel(null);
  if (v === n) { const ok = !G.err[v.id]; mark(v, 'v', ok); cb.classList.add('done'); nb.classList.add('done'); if (!ok) nb.classList.add('miss'); nb.classList.remove('hint'); if (G.help === v) help(null); nb.innerHTML = `<img src="${v.coat}" alt=""><span>${v.name}</span>`; G.open.delete(v.id); G.n++; count(); snd('ok'); navigator.vibrate?.(12); if (!G.open.size) { const g = G; setTimeout(() => G === g && board(), 1100); } return; }
  G.err[v.id] = (G.err[v.id] || 0) + 1; send(v, n.id); snd('no'); navigator.vibrate?.([30, 40, 30]); nb.classList.add('shake'); setTimeout(() => nb.classList.remove('shake'), 400); say(`Ei ole ${n.name}`, 'bad', 1100); if (G.err[v.id] >= 2) help(v);
}

/* ---------- Loppu ---------- */
const chip = k => `<span class="chip">${k.coat ? `<img src="${k.coat}" alt="">` : '<i></i>'}${k.name}</span>`;
const time = s => `${Math.floor(s / 60)}.${String(s % 60).padStart(2, '0')}`;
function finish() {
  const g = G; if (!g) return; if (g.daily) return finishDaily(); const E = $('end'), bad = g.set === 'x' ? Object.keys(g.res).filter(r => !g.res[r]).map(r => I[r.slice(1)]) : g.items.filter(k => g.res[k.id] === false), miss = [...new Set(bad)], ok = g.items.length - bad.length, sec = Math.round((Date.now() - g.t0) / 1000); snd('loppu'); tapFn = null; store.set('kesken', null);
  let rec = ''; if (!g.only && g.set !== 'x') { const key = [g.mode === 'pala' ? 'nimet' : g.mode, g.set, g.reg].join('.') + (conf.borders || g.skill === 'v' && g.mode !== 'vkartta' ? '' : 'x'), o = best[key]; if (!o || ok > o[0] || ok === o[0] && sec < o[1]) { if (o) rec = 'Uusi ennätys! '; best[key] = [ok, sec]; store.set('ennatykset', best); } else rec = `Ennätys ${o[0]}/${g.items.length}, ${time(o[1])}. `; }
  const all = itemsOf(g.set, g.reg).filter(k => g.skill === 'k' || k.coat), full = g.set !== 'x' && known(all, g.skill) === all.length;
  E.innerHTML = `<h2>${ok}/${g.items.length}</h2><p>${miss.length ? 'Oikein ensiyrityksellä' : 'Kaikki oikein ensiyrityksellä'}.<span id="ltime"> Aika ${time(sec)}. ${rec}</span>${full ? ` <b>${g.reg ? REG(g.reg).name : WHOLE(g.set)} hallussa!</b>` : ''}</p><div id="rank">Lasketaan aikaa…</div>` + (miss.length ? `<p>Näitä kannattaa kerrata:</p><div class="chips">${miss.map(chip).join('')}</div>` : '') + '<div class="acts"></div>';
  const A = E.querySelector('.acts'), add = (t, f, c = '') => { const b = el('button', 'btn ' + c, t); b.onclick = f; A.append(b); };
  if (miss.length && g.mode !== 'kertaus') add('Kertaa virheet', () => start(g.mode, miss), 'go wide');
  else if (g.reg && !g.only) { const kn = m => { const l = itemsOf(g.set, m.code); return known(l, g.skill) / l.length; }, me = REG(g.reg), nx = regsOf(g.set).filter(m => m !== me).sort((a, b) => (kn(a) > .8) - (kn(b) > .8) || (me.world ? kn(a) - kn(b) : dist(me, a) - dist(me, b)))[0]; add(`Seuraava: ${nx.name}`, () => { setArea(g.set, nx.code); saveConf(); start(g.mode); }, 'go wide'); }
  add('Valikko', leave); if (g.mode !== 'kertaus') add('Uudestaan', () => { start(g.mode); });
  show('end'); setPad('end'); if (g.mode !== 'kertaus') { G.hidePool = false; G.shown = new Set(Object.keys(g.res)); G.pool = new Set(itemsOf(g.set, g.reg).map(k => k.id)); gameView({ coats: g.skill === 'v' ? k => G.shown.has(k.id) : null }); fit(scopeBB(g.reg)); }
  rankBox(g);
}
const leave = () => history.state?.peli ? history.back() : goHome(); $('quit').onclick = leave;
addEventListener('popstate', () => { for (const d of ['areas', 'scores']) if ($(d).open) $(d).close(); goHome(); });

/* ---------- Kertaus ja päivän kymmenen ---------- */
function dueItems() { const d = dayNo(), r = []; for (const s of ['k', 'v']) for (const id in know[s]) { const [b, t] = know[s][id], it = I[id]; if (it && (s === 'k' || it.coat) && (b < 2 && t < d || d - t >= GAP[b] && b)) r.push([b, s, it]); } return r.sort((a, b) => a[0] - b[0]); }
function startReview() {
  const l = dueItems().slice(0, 20), qs = shuffle(l).map(([b, s, it]) => ({ type: s === 'v' ? 'vaakuna' : b > 1 || Math.random() < .5 ? 'etsi' : 'nimea', it, scope: it.isReg ? null : it.reg }));
  begin({ mode: 'kertaus', set: 'x', reg: 0, skill: 'k', items: qs.map(q => q.it) }); startQ(qs);
}
const rng = s => { let h = 1779033703; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 3432918353), h = h << 13 | h >>> 19; return () => { h = h + 0x6D2B79F5 | 0; let t = Math.imul(h ^ h >>> 15, 1 | h); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
function startDaily() {
  const today = day(), r = rng('kartturi' + today), sorted = KUNNAT.slice().sort((a, b) => b.pop - a.pop), used = new Set(), take = (a, b, v) => { let k; do k = sorted[a + Math.floor(r() * (b - a))]; while (used.has(k) || v && !k.coat); used.add(k); return k; };
  const plan = [['nimea', 0, 60], ['vaakuna', 0, 60], ['etsi', 0, 60], ['nimea', 40, 150], ['vaakuna', 40, 150], ['etsi', 40, 150], ['vaakuna', 100, 230], ['nimea', 100, 308], ['etsi', 100, 308], ['vaakuna', 150, 308]];
  const qs = plan.map(([type, a, b]) => { const it = take(a, b, type === 'vaakuna'); return { type, it, scope: it.reg }; });
  begin({ mode: 'paiva', set: 'x', reg: 0, daily: true, day: today, log: [], rnd: r, items: qs.map(q => q.it) }); startQ(qs);
}
function finishDaily() { snd('loppu'); daily.streak = daily.last === addDays(G.day, -1) ? daily.streak + 1 : 1; daily.last = G.day; daily.res = G.log.map(Number); store.set('paiva', daily); endDaily(); }
function endDaily() {
  move(); tapFn = null;
  const ok = daily.res.filter(Boolean).length, sq = daily.res.map(v => v ? '🟩' : '🟥').join(''), E = $('end'); if (!history.state?.peli) history.pushState({ peli: 1 }, '');
  E.innerHTML = `<h2>${ok}/10</h2><p style="font-size:24px;letter-spacing:2px">${sq}</p><p>Päivän 10 on kaikille sama. Putki: ${daily.streak} ${daily.streak === 1 ? 'päivä' : 'päivää'}. Uudet kysymykset tulevat keskiyöllä.</p><div class="acts"></div>`;
  const A = E.querySelector('.acts'), b = el('button', 'btn go', 'Jaa tulos'), c = el('button', 'btn', 'Valikko'); c.onclick = leave; A.append(b, c);
  b.onclick = async () => { const t = `Kartturi ${daily.last.split('-').reverse().map(Number).join('.')}: ${ok}/10\n${sq}\n${location.href.split(/[?#]/)[0]}`; try { if (navigator.share) await navigator.share({ text: t }); else { await navigator.clipboard.writeText(t); say('Tulos kopioitu', 'ok'); } } catch {} };
  setGeo('fi'); show('end'); setPad('end'); V = { scope: null, unit: 'm', isReg: true, borders: true, fill: k => mix(TINT[k.tint], .5), label: () => false }; fit(ALLBB);
}

/* ---------- Selaus ---------- */
function browse() {
  const reg = conf.set !== 'm' && conf.area; begin({ mode: 'selaa', set: conf.set === 'm' ? 'm' : 'k', reg: 0, items: [] }); show('browse', 'zoom'); let cur = null;
  const B = $('browse'); B.innerHTML = '<div id="card"></div><div class="row"><input type="search" id="find" placeholder="Hae kuntaa tai maakuntaa" autocomplete="off" aria-label="Hae"><button class="btn" id="bhome">Valikko</button></div><div class="chips" id="hits"></div>'; $('bhome').onclick = leave;
  const card = k => {
    cur = k; $('card').innerHTML = k ? `<div class="info">${k.coat ? `<img src="${k.coat}" alt="Vaakuna">` : ''}<div><h2>${k.name}</h2><p>${k.isReg ? `Maakunta, ${k.own.length} kuntaa<br>${k.cap.includes(' ja ') ? 'Maakuntakeskukset' : 'Maakuntakeskus'} ${k.cap}` : `${k.city ? 'Kaupunki' : 'Kunta'}, ${REG(k.reg).name}`}<br>${k.pop.toLocaleString('fi-FI')} asukasta (2022)${k.sv !== k.name ? `<br>ruotsiksi ${k.sv}` : ''}${k.coat ? '' : '<br>Vaakuna puuttuu, koska Oulu vaatii sen käyttöön luvan'}</p></div></div>` : '<div class="info"><p>Napauta karttaa, niin näet alueen tiedot ja vaakunan.</p></div>'; setPad('browse'); V.mark = k; dirty = true;
  };
  const go = k => { G.set = k.isReg ? 'm' : 'k'; view(); card(k); const [p, q, r, t] = k.bb, m = Math.max(r - p, t - q, 1200) * (k.isReg ? 0 : 1); fit([p - m, q - m, r + m, t + m]); home = { ...camFor(ALLBB), bb: ALLBB }; };
  const view = () => { V = { scope: null, unit: G.set, isReg: G.set === 'm', borders: true, fill: k => mix(TINT[k.tint], .75), label: () => true, mark: cur }; dirty = true; };
  view(); card(null); fit(reg ? REG(reg).bb : ALLBB); home = { ...camFor(ALLBB), bb: ALLBB };
  tapFn = (x, y) => { const [a, b] = wxy(x, y), k = hit(G.set === 'm' ? MAAK : KUNNAT, a, b); if (k) { snd('nap'); card(k); } };
  $('find').oninput = e => { const q = norm(e.target.value.trim()), H = $('hits'); H.innerHTML = ''; if (q) [...MAAK, ...KUNNAT].filter(k => norm(k.name).startsWith(q) || norm(k.sv).startsWith(q)).slice(0, 5).forEach(k => { const b = el('button', 'chip', chip(k).replace(/^<span class="chip">|<\/span>$/g, '')); b.onclick = () => { e.target.value = ''; H.innerHTML = ''; e.target.blur(); go(k); }; H.append(b); }); };
}

/* ---------- Käynnistys ---------- */
// Puhelin voi sulkea taustalle jääneen pelin ilmoittamatta, joten kierros tallennetaan jo piiloon mennessä
let hid = 0; document.addEventListener('visibilitychange', () => { if (document.hidden) { hid = Date.now(); stash(); } else { if (hid && G) G.t0 += Date.now() - hid; hid = 0; dirty = true; if (!G && !$('home').hidden && homeDay !== day()) goHome(true); } });
addEventListener('resize', () => { resize(); if (home) { const s = ['home', 'tray', 'dock', 'end', 'browse'].find(i => !$(i).hidden); setPad(s); fit(home.bb, true); } });
document.addEventListener('contextmenu', e => e.preventDefault()); document.addEventListener('gesturestart', e => e.preventDefault());
if (history.state?.peli) history.replaceState(null, '');
addEventListener('keydown', e => { if (e.target.tagName === 'INPUT') { if (e.key === 'Escape') e.target.blur(); return; } if (e.key === 'Escape' && G && !$('areas').open && !$('scores').open) leave(); const o = document.querySelectorAll('.opt')[e.key - 1]; if (o && !$('dock').hidden) o.click(); });
window.visualViewport?.addEventListener('resize', () => { const v = visualViewport, k = Math.max(0, innerHeight - v.height - v.offsetTop); for (const i of ['dock', 'browse']) $(i).style.transform = k > 80 ? `translateY(${-k}px)` : ''; const old = kb; kb = k > 80 ? k : 0; if (kb !== old && !$('dock').hidden && G?.q) { setPad('dock'); fitQ(); } });
resize(); goHome(true); document.fonts?.ready.then(() => { dirty = true; }); requestAnimationFrame(frame);
