/* Ruskamaa – käyttöliittymä: lauta, vuorot, valmentaja, harjoitukset, tallennus */
{
const X = RM, { T, C, R, F, M, G, find } = X, K = COACH, $ = id => document.getElementById(id);
const LANG = I18N.lang, tr = s => I18N.tr(s);
const FOLKS = ART.FOLK, RED = FOLKS[1], BOTS = ['Vilja', 'Otso', 'Hilla', 'Tuisku'], LEVELS = ['Helppo', 'Keski', 'Vaikea', 'Mestari'];
let NAMES = ['Sinä', ...BOTS], me = 0, net = null; // me = oma paikka, net = nettipelin yhteys
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const wait = ms => new Promise(r => setTimeout(r, ms));
const mem = { get(k, d) { try { return JSON.parse(localStorage.getItem('ruskamaa.' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('ruskamaa.' + k, JSON.stringify(v)); } catch {} } };
const opt = { np: 3, lv: [1, 1, 1, 1], river: true, hermit: false, farm: true, coach: true, short: false, aito: false, sound: true, fast: false, tausta: 0, time: 0, push: false, ...mem.get('opt', {}) };
if (!opt.v2) { opt.v2 = 1; opt.hermit = true; } // apostoli ja leikkipuistot mukaan oletuksena
const keep = () => mem.set('opt', opt);

/* ---------- Äänet ---------- */
let ac = null;
/* Äänet: tyokalut/aanet.py laskee tiedostot, tämä soittaa ne. at = kohta näytöllä 0–1 (panorointi) */
const SND = { laatta: ['laatta1', 'laatta2', 'laatta3'], nappula: ['nappula1', 'nappula2'], kaanto: 1, napautus: 1, viesti: 1, kello: 1, halytys: 1, varoitus: 1, vuoro: 1, pisteet1: 1, pisteet2: 1, pisteet3: 1, oikein: 1, vaarin: 1, tahti: 1, saavutus: 1, voitto: 1, havio: 1, savu: 1, laava: 1, pelastus: 1 };
const bufs = new Map(); let out = null, amb = null, last3 = {};
function audio() { // syntyy ensimmäisestä kosketuksesta, koska selain vaatii sen
  if (ac) { if (ac.state !== 'running') ac.resume().catch(() => {}); return ac; }
  try { if (navigator.audioSession) navigator.audioSession.type = 'ambient'; ac = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' }); } catch { return null; }
  const c = ac.createDynamicsCompressor(); c.threshold.value = -10; c.ratio.value = 5; c.attack.value = .003; c.release.value = .18; out = ac.createGain(); out.gain.value = 1.25; out.connect(c).connect(ac.destination); if (ac.state !== 'running') ac.resume().catch(() => {});
  if (opt.sound) Object.entries(SND).forEach(([k, v]) => (v === 1 ? [k] : v).forEach(load)); ambience(); return ac;
}
function load(f) { // mp3:n alkuun jäävä hiljaisuus ohitetaan, jotta ääni osuu kosketukseen
  if (!bufs.has(f)) bufs.set(f, fetch(`aanet/${f}.mp3?v=1`).then(r => { if (!r.ok) throw 0; return r.arrayBuffer(); }).then(b => new Promise((a, e) => ac.decodeAudioData(b, a, e))).then(b => { const d = b.getChannelData(0), m = Math.min(d.length, 9000); let i = 0; while (i < m && Math.abs(d[i]) < .002) i++; const o = { b, at: i < m ? i / b.sampleRate : 0 }; bufs.set(f, o); return o; }).catch(() => { bufs.delete(f); return null; }));
  return bufs.get(f);
}
function snd(kind, at = .5, vol = 1, wait = 0) {
  if (!opt.sound || !audio()) return; const v = SND[kind]; if (!v) return; let f = kind; if (v !== 1) { do f = v[Math.floor(Math.random() * v.length)]; while (v.length > 2 && f === last3[kind]); last3[kind] = f; }
  const b = load(f), t = ac.currentTime + wait, go = o => {
    if (!o || ac.currentTime - t > .35) return; const q = ac.createBufferSource(), g = ac.createGain(); q.buffer = o.b; if (v !== 1) q.playbackRate.value = .96 + Math.random() * .08; g.gain.value = vol * (v !== 1 ? .88 + Math.random() * .2 : 1); let e = g;
    if (ac.createStereoPanner && at !== .5) { e = ac.createStereoPanner(); e.pan.value = Math.max(-.7, Math.min(.7, (at - .5) * 1.3)); g.connect(e); } q.connect(g); e.connect(out); q.start(Math.max(t, ac.currentTime), o.at);
  }; b instanceof Promise ? b.then(go) : go(b);
}
const ambVol = () => (opt.tausta / 100) ** 2 * .45; // liukusäädin 0–100, oletuksena pois
function ambience() { // äänimaisema: maan oma polulla, metsä muissa peleissä
  if (!ac || !out) return; const play = !$('home').hidden ? $('home').dataset.v === 'kampanja' : !!game, id = opt.sound && opt.tausta > 0 && !document.hidden && play ? landId || 'metsa' : null; if ((amb && amb.id) === id) return;
  const t = ac.currentTime; if (amb && amb.g) { const o = amb; o.g.gain.cancelScheduledValues(t); o.g.gain.setTargetAtTime(0, t, .4); setTimeout(() => { try { o.q.stop(); } catch {} }, 2500); } amb = null; if (!id) return;
  const me2 = amb = { id }; Promise.resolve(load(id)).then(o => { if (!o || amb !== me2) return; const q = ac.createBufferSource(), g = ac.createGain(); q.buffer = o.b; q.loop = true; q.loopStart = o.at + .05; q.loopEnd = Math.min(o.b.duration, o.at + 24.05); g.gain.value = 0; g.gain.setTargetAtTime(ambVol(), ac.currentTime, .8); q.connect(g).connect(out); q.start(0, o.at + .05); me2.q = q; me2.g = g; });
}
for (const e of ['pointerup', 'touchend', 'keydown']) addEventListener(e, () => { if (opt.sound) audio(); }, { passive: true });
document.addEventListener('visibilitychange', () => ambience());

/* ---------- Laudan näkymä ---------- */
const cv = $('board'), cx = cv.getContext('2d');
let W = 0, H = 0, D = 1, dirty = true, cam = { x: .5, y: .5, z: 84 }, fly = null, V = null; // V = näytettävä tilanne
const anims = [], masks = new Map();
let wave = null;
function resize() {
  W = innerWidth; H = innerHeight; D = Math.min(3, devicePixelRatio || 1, Math.sqrt(7e6 / (W * H))); layout(); cv.width = W * D; cv.height = H * D; dirty = true; water();
}
function water() {
  const n = 120; wave = document.createElement('canvas'); wave.width = wave.height = n * D; const c = wave.getContext('2d'); c.scale(D, D);
  c.fillStyle = ART.INK.sea; c.fillRect(0, 0, n, n); c.strokeStyle = ART.INK.seaLine; c.lineWidth = 2.4; c.lineCap = 'round';
  for (const [a, b, w] of [[18, 26, 26], [74, 52, 32], [30, 86, 22], [86, 106, 18]]) { c.beginPath(); c.moveTo(a, b); c.quadraticCurveTo(a + w / 4, b - 6, a + w / 2, b); c.quadraticCurveTo(a + w * .75, b + 6, a + w, b); c.stroke(); }
}
/* Asettelu näytön koon mukaan: pysty = ohjaimet alhaalla, leveä = paneeli oikealla.
   Laitteen nimeä ei arvata, vaan ratkaisevat tila ja osoitintapa (sormi, kynä, hiiri). */
let mode = 'pysty', landId = null, glowT = 0;
function layout() {
  mode = W >= 900 && H >= 700 ? 'iso' : W > H && W >= 560 ? 'matala' : 'pysty';
  document.body.classList.toggle('side', mode !== 'pysty'); document.body.classList.toggle('tall', mode === 'iso');
}
function inset() { // paljonko ohjaimet peittävät lautaa; kulkijarivin tila varataan aina, jottei lauta hypi
  const d = $('dock'), h = $('hud'); if (h.hidden) return { t: 0, b: 0, r: 0 };
  if (mode !== 'pysty') return { t: mode === 'iso' ? 0 : h.offsetHeight, b: 0, r: $('panel').offsetWidth };
  const p = $('picks'); return { t: h.offsetHeight, r: 0, b: d.hidden ? 0 : $('coach').hidden && !$('play').hidden ? d.offsetHeight - (p.hidden ? 0 : p.offsetHeight) + 54 : d.offsetHeight };
}
const view = { t: 0, b: 0, r: 0 };
function ease(snap) { const i = inset(); for (const k of ['t', 'b', 'r']) { const d = i[k] - view[k]; if (!d) continue; view[k] = snap || calm || Math.abs(d) < .5 ? i[k] : view[k] + d * .22; dirty = true; } }
const mid = () => [(W - view.r) / 2, view.t + (H - view.t - view.b) / 2];
const toS = (x, y) => { const m = mid(); return [m[0] + (x - cam.x) * cam.z, m[1] + (y - cam.y) * cam.z]; };
const toW = (px, py) => { const m = mid(); return [(px - m[0]) / cam.z + cam.x, (py - m[1]) / cam.z + cam.y]; };
function goTo(x, y, z = cam.z) { if (calm) { cam = { x, y, z }; dirty = true; return; } fly = { a: { ...cam }, b: { x, y, z }, t: performance.now() }; dirty = true; }
function bounds(S, extra) { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (let i = 0; i < S.nc; i++) { const q = S.cells[i]; a = Math.min(a, q.x); b = Math.min(b, q.y); c = Math.max(c, q.x + 1); d = Math.max(d, q.y + 1); } for (const q of extra || []) { a = Math.min(a, q.x); b = Math.min(b, q.y); c = Math.max(c, q.x + 1); d = Math.max(d, q.y + 1); } return [a, b, c, d]; }
function fit(extra) { const [a, b, c, d] = bounds(V.S, extra), i = inset(), z = Math.min((W - i.r - 28) / (c - a + .9), (H - i.t - i.b - 20) / (d - b + .9), 118); goTo((a + c) / 2, (b + d) / 2, Math.max(26, z)); }
function focus(ms) { // rajaa näkymä vertailtaviin siirtoihin ja niiden ympäristöön
  let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const q of ms) { a = Math.min(a, q.x - 1.3); b = Math.min(b, q.y - 1.3); c = Math.max(c, q.x + 2.3); d = Math.max(d, q.y + 2.3); }
  const i = inset(), z = Math.min((W - i.r - 12) / (c - a), (H - i.t - i.b - 12) / (d - b), 112); goTo((a + c) / 2, (b + d) / 2, Math.max(38, z));
}
function show(x, y, minZ = 0) { // pidä ruutu näkyvissä
  const i = inset(), [px, py] = toS(x + .5, y + .5), z = Math.max(cam.z, minZ), pad = z * .75;
  if (z !== cam.z || px < pad || px > W - i.r - pad || py < i.t + pad || py > H - i.b - pad) goTo(z !== cam.z ? x + .5 : cam.x + (px < pad ? (px - pad) : px > W - i.r - pad ? px - W + i.r + pad : 0) / cam.z, z !== cam.z ? y + .5 : cam.y + (py < i.t + pad ? py - i.t - pad : py > H - i.b - pad ? py - H + i.b + pad : 0) / cam.z, z);
}
function mask(t, seg, col) {
  const k = t + ':' + seg + ':' + col; let c = masks.get(k); if (c) return c;
  const d = T[t], N = d.N; c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d'); x.fillStyle = col;
  if (d.segs[seg].k === G) { x.beginPath(); x.arc(d.segs[seg].pos[0] * N, d.segs[seg].pos[1] * N, N * .15, 0, 7); x.fill(); }
  else for (let i = 0; i < N * N; i++) if (d.lab[i] === seg) x.fillRect(i % N, Math.floor(i / N), 1, 1);
  masks.set(k, c); return c;
}
function paintMask(cell, seg, col, a) {
  const [px, py] = toS(cell.x + .5, cell.y + .5); cx.save(); cx.globalAlpha = a; cx.translate(px, py); cx.rotate(cell.r * Math.PI / 2);
  cx.drawImage(mask(cell.t, seg, col), -cam.z / 2, -cam.z / 2, cam.z, cam.z); cx.restore();
}
function paintFeature(S, f, col, a) { f = find(f); for (let i = 0; i < S.nc; i++) { const c = S.cells[i]; c.sf.forEach((s, j) => { if (find(s) === f) paintMask(c, j, col, a); }); } }
function rr(x, y, w, h, r) { cx.beginPath(); cx.roundRect(x, y, w, h, r); }
let budget = 0; // montako uutta laattakuvaa tässä ruudunpäivityksessä saa vielä piirtää
const nth = new WeakMap(); // monesko samanlainen laatta: siitä tulee vaakuna
function copyOf(S, t, cell) { if (cell && nth.has(cell)) return nth.get(cell); let n = 0; for (let i = 0; i < S.nc && S.cells[i] !== cell; i++) if (S.cells[i].t === t) n++; if (cell) nth.set(cell, n); return n; }
const spr = (t, r, cell) => { // uusi koko piirretään muutama laatta kerrallaan, jottei zoomaus nyi
  const v = copyOf(V.S, t, cell), q = cam.z * D, want = q <= 110 ? 112 : q <= 200 ? 200 : 300, h = V.S.hermit; if (ART.has(t, r, want, h, v)) return ART.sprite(t, r, want, h, v);
  if (budget-- <= 0) { again = true; for (const z of [300, 200, 112]) if (ART.has(t, r, z, h, v)) return ART.sprite(t, r, z, h, v); } return ART.sprite(t, r, want, h, v);
};
let again = false;
const spotOf = (cell, seg) => { const s = T[cell.t].segs[seg], p = X.rotP(s.pos, cell.r), m = s.k === M; return [cell.x + p[0] + (m ? .13 : 0), cell.y + p[1] + (m ? .18 : 0)]; }; // kirkossa nappula seisoo oven edessä
function drawFolk(cell, pc, o = {}) { const [wx, wy] = spotOf(cell, pc.seg), [px, py] = toS(wx, wy), lie = T[cell.t].segs[pc.seg].k === F; ART.folk(cx, px, py - (lie ? 0 : cam.z * .03), Math.max(16, cam.z * (o.s || .3)), pc.p, { lie, herm: pc.h, alpha: o.alpha }); }
function tileAt(t, r, x, y, a = 1, s = 1, cell) { const [px, py] = toS(x + .5, y + .5), z = cam.z * s; cx.globalAlpha = a; cx.drawImage(spr(t, r, cell), px - z / 2, py - z / 2, z, z); cx.globalAlpha = 1; }

function draw(now) {
  requestAnimationFrame(draw);
  if (fly) { const k = Math.min(1, (now - fly.t) / 320), e = 1 - (1 - k) ** 3; for (const q of ['x', 'y', 'z']) cam[q] = fly.a[q] + (fly.b[q] - fly.a[q]) * e; if (k === 1) fly = null; dirty = true; }
  if (anims.length || (V && V.pulse && !calm)) dirty = true;
  ease(); if (!dirty || !V) return; dirty = false; budget = 5; again = false;
  cx.setTransform(D, 0, 0, D, 0, 0);
  const o = toS(0, 0), pat = cx.createPattern(wave, 'repeat'); pat.setTransform(new DOMMatrix().translate(o[0] % 120, o[1] % 120).scale(1 / D)); cx.fillStyle = pat; cx.fillRect(0, 0, W, H);
  const S = V.S, z = cam.z, vis = c => { const [a, b] = toS(c.x, c.y); return a < W + z && b < H + z && a > -z * 2 && b > -z * 2; };
  const cells = []; for (let i = 0; i < S.nc; i++) if (vis(S.cells[i])) cells.push(S.cells[i]);
  const hide = new Set(anims.filter(a => a.tile && now < a.t0 + a.d).map(a => a.tile));
  cx.fillStyle = ART.INK.shore; for (const c of cells) { if (hide.has(c)) continue; const [a, b] = toS(c.x, c.y); rr(a - z * .07, b - z * .07, z * 1.14, z * 1.14, z * .12); cx.fill(); }
  cx.fillStyle = ART.INK.deep; for (const c of cells) { if (hide.has(c)) continue; const [a, b] = toS(c.x, c.y); rr(a - z * .015, b + z * .03, z * 1.03, z * 1.03, z * .04); cx.fill(); }
  const bump = c => { const a = anims.find(q => q.bump === c); if (!a || now < a.t0) return 1; const k = Math.min(1, (now - a.t0) / a.d); return 1 + a.a * Math.sin(k * 6.3) * (1 - k); };
  for (const c of cells) if (!hide.has(c)) tileAt(c.t, c.r, c.x, c.y, 1, bump(c), c);
  if (showOwn) for (const c of cells) if (!hide.has(c)) c.sf.forEach((s, j) => { // alueiden omistajat
    const f = find(s); if (f.done || !f.ps.length || f.k === X.W) return; const w = X.winners(f); paintMask(c, j, w.length > 1 ? '#fff3b0' : FOLKS[w[0]].c, .55); });
  // Tarkasteltava alue
  if (V.look) paintFeature(S, V.look, '#ffffff', .5);
  for (const a of anims) if (a.f && now > a.t0 && now < a.t0 + a.d) { const k = (now - a.t0) / a.d; paintFeature(S, a.f, '#fff3b0', .75 * Math.sin(k * Math.PI)); }
  // Viimeisimmät siirrot
  for (const l of V.last || []) { const c = l.cell; if (hide.has(c)) continue; const [a, b] = toS(c.x, c.y); cx.lineWidth = Math.max(2, z * .035); cx.strokeStyle = l.p === 3 ? '#4a4660' : FOLKS[l.p].hi; rr(a + 1, b + 1, z - 2, z - 2, z * .05); cx.stroke(); }
  if (S.lava) { // Tulivuori: sulkeutuneet ruudut, purkaus ja savuava ruutu (laava.js)
    const out = (a, b) => a > W + z * .2 || b > H + z * .2 || a < -z * 1.2 || b < -z * 1.2; let live = false;
    for (const k of S.lava) { const [a, b] = toS(X.kx(k), X.ky(k)); if (out(a, b)) continue; live = true; const e = anims.find(q => q.lava === k); if (e && now < e.t0) LAAVA.smoking(cx, a, b, z, k, 1, now, calm); else LAAVA.crust(cx, a, b, z, k, now, calm, e ? now - e.t0 : null); }
    if (S.smoke) { const k = S.smoke.key, [a, b] = toS(X.kx(k), X.ky(k)), e = anims.find(q => q.smoke === k), g = e && !calm ? Math.max(0, Math.min(1, (now - e.t0) / e.d)) : 1, n = S.smoke.at - game.log.length; if (!out(a, b)) { live = true; cx.globalAlpha = g; if (g > 0) LAAVA.smoking(cx, a, b, z, k, n, now, calm); cx.globalAlpha = 1;
      if (g === 1) { cx.beginPath(); cx.arc(a + z / 2, b + z / 2, z * .2, 0, 7); cx.fillStyle = 'rgba(28,10,14,.88)'; cx.fill(); cx.lineWidth = Math.max(1.5, z * .025); cx.strokeStyle = n < 2 ? '#ff5a1a' : '#ffb03a'; cx.stroke(); cx.fillStyle = '#ffe08a'; cx.font = `800 ${Math.max(13, z * .27)}px "Alegreya Sans",sans-serif`; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.fillText(n, a + z / 2, b + z * .515); } } }
    if (live && !calm && !glowT) glowT = setTimeout(() => { glowT = 0; dirty = true; }, 45); // hehku sykkii noin 20 kertaa sekunnissa
  }
  // Paikat
  if (V.slots) for (const s of V.slots) {
    if (V.sel && V.sel.x === s.x && V.sel.y === s.y) continue; const [a, b] = toS(s.x, s.y), hot = s.hot, g = z * .07, fire = S.smoke && X.kx(S.smoke.key) === s.x && X.ky(S.smoke.key) === s.y; if (fire && !hot && !s.mark) continue; // savuava ruutu näkyy sellaisenaan
    cx.fillStyle = s.mark ? 'rgba(255,138,36,.55)' : hot ? 'rgba(253,246,228,.34)' : 'rgba(253,246,228,.13)'; rr(a + g, b + g, z - 2 * g, z - 2 * g, z * .1); if (!fire || s.mark) cx.fill();
    cx.lineWidth = s.mark ? 3 : 1.8; cx.strokeStyle = s.mark ? '#ff8a24' : hot ? '#fdf6e4' : 'rgba(253,246,228,.42)'; cx.setLineDash(hot || s.mark ? [] : [5, 5]); cx.stroke(); cx.setLineDash([]);
  }
  if (V.fits) { cx.textAlign = 'center'; cx.textBaseline = 'middle'; for (const s of V.fits) { if (V.sel && V.sel.x === s.x && V.sel.y === s.y) continue; const [a, b] = toS(s.x + .5, s.y + .5); if (a < 0 || a > W || b < 0 || b > H) continue; cx.fillStyle = s.n === 0 ? '#ff8f7a' : s.q < .12 ? '#ffc46b' : '#bfe77c'; cx.beginPath(); cx.arc(a, b, z * .24, 0, 7); cx.fill(); cx.fillStyle = '#12313a'; cx.font = `800 ${Math.max(11, z * .27)}px "Alegreya Sans",sans-serif`; cx.fillText(tr(String(s.n)), a, b + z * .02); } }
  // Ehdotukset ja valittu laatta
  const ghost = (g) => { tileAt(g.t, g.r, g.x, g.y, g.a ?? 1); const [a, b] = toS(g.x, g.y); cx.lineWidth = Math.max(3, z * .06); cx.strokeStyle = g.col; rr(a, b, z, z, z * .06); cx.stroke();
    if (g.seg >= 0) drawFolk(g, { seg: g.seg, p: g.p || 0, h: g.h }, { s: .32 });
    if (g.tag) { const fs = Math.max(14, z * .22); cx.font = `800 ${fs}px "Alegreya Sans",sans-serif`; const w = cx.measureText(tr(String(g.tag))).width + fs * .8; cx.fillStyle = g.col; rr(a + z / 2 - w / 2, b - fs * .95, w, fs * 1.35, fs * .4); cx.fill(); cx.fillStyle = '#2b1204'; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.fillText(tr(String(g.tag)), a + z / 2, b - fs * .24); } };
  for (const g of V.ghosts || []) ghost(g);
  const sel = V.sel;
  if (sel) ghost({ ...sel, seg: -1, col: '#ff8a24' });
  // Kulkijat
  const ps = []; for (const c of cells) if (c.pc && !hide.has(c)) ps.push(c);
  ps.sort((a, b) => spotOf(a, a.pc.seg)[1] - spotOf(b, b.pc.seg)[1]);
  for (const c of ps) { const pop = anims.find(a => a.pop === c); if (pop && now < pop.t0) continue; const k = pop ? Math.min(1, (now - pop.t0) / 200) : 1; drawFolk(c, c.pc, { s: .3 * (pop ? .5 + .5 * k + .25 * Math.sin(k * 3.14) : 1) }); }
  if (sel && sel.spots) for (const s of sel.spots) {
    const [wx, wy] = spotOf(sel, s.seg), [px, py] = toS(wx, wy), on = sel.pick === s;
    if (!on) { const k = calm ? .5 : .5 + .5 * Math.sin(now / 260); cx.beginPath(); cx.arc(px, py, Math.max(13, z * .105) + z * .015 * k, 0, 7); cx.fillStyle = 'rgba(255,255,255,.86)'; cx.fill(); cx.lineWidth = 2.5; cx.strokeStyle = s.h ? '#ff8a24' : FOLKS[me].c; cx.stroke(); ART.folk(cx, px, py, Math.max(20, z * .16), me, { flat: 1, lie: T[sel.t].segs[s.seg].k === F, herm: s.h, alpha: .8 }); }
    else drawFolk(sel, { seg: s.seg, p: me, h: s.h }, { s: .34 });
  }
  if (V.hover && !sel) tileAt(game.drawn, rotFor(V.hover), V.hover.x, V.hover.y, .62);
  placeTurn(sel);
  // Animaatiot
  for (let i = anims.length - 1; i >= 0; i--) {
    const a = anims[i], k = (now - a.t0) / a.d; if (k >= 1 && !(a.pop)) { anims.splice(i, 1); continue; } if (a.lava != null) { if (k >= 0) { const [u, v] = toS(X.kx(a.lava), X.ky(a.lava)); LAAVA.burst(cx, u, v, z, a.lava, now - a.t0); } continue; } if (a.pop && now > a.t0 + 260) { anims.splice(i, 1); continue; } if (k < 0) continue;
    if (a.tile) { const e = 1 - (1 - k) ** 2; tileAt(a.tile.t, a.tile.r, a.tile.x, a.tile.y - (1 - e) * .5, Math.min(1, k * 2.4), 1.35 - .35 * e, a.tile); }
    if (a.text) { const [px, py] = toS(a.x, a.y - k * .55); cx.globalAlpha = k > .7 ? (1 - k) / .3 : 1; cx.font = `800 ${a.small ? Math.max(20, z * .26) : Math.max(26, z * .42)}px Skranji,"Alegreya Sans",sans-serif`; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.lineWidth = 7; cx.lineJoin = 'round'; cx.strokeStyle = '#0d2f37'; cx.strokeText(tr(String(a.text)), px, py); cx.fillStyle = a.col; cx.fillText(tr(String(a.text)), px, py); cx.globalAlpha = 1; }
  }
  if (again) dirty = true;
}

/* ---------- Kosketus, kynä ja hiiri ----------
   Napautus tulkitaan sen mukaan, missä lauta oli sormen osuessa. Vasta selvä liike siirtää lautaa. */
const pts = new Map(); let down = null, pan = false, pinch = null;
const SLOP = { mouse: 5, pen: 10 }, slop = e => SLOP[e.pointerType] || 14;
cv.addEventListener('pointerdown', e => {
  if (e.button) return; if (e.isPrimary) pts.clear(); try { cv.setPointerCapture(e.pointerId); } catch {}
  pts.set(e.pointerId, [e.clientX, e.clientY]); pinch = null; pan = pts.size > 1;
  down = pts.size === 1 ? { x: e.clientX, y: e.clientY, w: toW(e.clientX, e.clientY), z: cam.z, mouse: e.pointerType === 'mouse' } : null;
});
cv.addEventListener('pointermove', e => {
  const p = pts.get(e.pointerId), n = [e.clientX, e.clientY]; if (!p) return hover(e);
  if (pts.size === 1) {
    if (!pan && down && Math.hypot(n[0] - down.x, n[1] - down.y) > slop(e)) { pan = true; fly = null; }
    if (pan) { cam.x -= (n[0] - p[0]) / cam.z; cam.y -= (n[1] - p[1]) / cam.z; dirty = true; } pts.set(e.pointerId, n);
  } else { pts.set(e.pointerId, n); fly = null; const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]), c = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; if (pinch) zoomAt(c, d / pinch.d, pinch.c); pinch = { d, c }; }
});
function zoomAt(c, k, from = c) { const w = toW(from[0], from[1]); cam.z = Math.max(22, Math.min(190, cam.z * k)); const m = mid(); cam.x = w[0] - (c[0] - m[0]) / cam.z; cam.y = w[1] - (c[1] - m[1]) / cam.z; dirty = true; }
const up = e => { const had = pts.delete(e.pointerId), d = down; pinch = null; if (pts.size) return; down = null; if (had && e.type === 'pointerup' && d && !pan) tap(d.w[0], d.w[1], d.z, d.mouse); pan = false; };
cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
cv.addEventListener('wheel', e => { e.preventDefault(); fly = null; zoomAt([e.clientX, e.clientY], Math.exp(-Math.max(-60, Math.min(60, e.deltaY * (e.deltaMode ? 20 : 1))) * (e.ctrlKey ? .011 : .003))); }, { passive: false });
{ let g = 1; const f = e => { e.preventDefault(); if (e.type === 'gesturestart') g = 1; else if (!pts.size) zoomAt([e.clientX, e.clientY], e.scale / g); g = e.scale; }; for (const t of ['gesturestart', 'gesturechange', 'gestureend']) document.addEventListener(t, f, { passive: false }); } // Safarin nipistys
cv.addEventListener('contextmenu', e => { e.preventDefault(); if (matchMedia('(hover:hover)').matches) rotate(); });
let hx = null; // hiirellä laatta näkyy haaleana paikassa ennen napsautusta
function hover(e) { if (e.pointerType === 'touch' || !V) return; hx = [e.clientX, e.clientY]; const w = toW(...hx), s = phase === 'mine' && !V.sel ? slotNear(w[0], w[1], 4 / cam.z) : null; if (s !== (V.hover || null)) { V.hover = s; dirty = true; } cv.style.cursor = phase === 'mine' && slotNear(w[0], w[1], 4 / cam.z) ? 'pointer' : 'grab'; }
cv.addEventListener('pointerleave', () => { if (V && V.hover) { V.hover = null; dirty = true; } });
// Lähin vapaa paikka, jos napautus osui siihen tai enintään r ruudun päähän
function slotNear(x, y, r) { let best = null, bd = r; const full = V.S.grid[X.keyOf(Math.floor(x), Math.floor(y))]; for (const s of V.slots || []) { const d = Math.hypot(Math.max(s.x - x, 0, x - s.x - 1), Math.max(s.y - y, 0, y - s.y - 1)); if (d <= (full ? bd * .4 : bd) && (!best || d < bd)) { bd = d; best = s; } } return best; }
function placeTurn(sel) { // kääntönappi valitun laatan viereen
  const b = $('turnB'), s = sel && phase === 'mine' && V.slots && V.slots.find(q => q.x === sel.x && q.y === sel.y); if (!s || s.rs.length < 2) { b.hidden = true; return; }
  const [a, t] = toS(sel.x, sel.y), z = cam.z, R = 27, right = W - view.r; let x = a + z + R + 9; if (x + R > right - 4) x = a - R - 9; const y = Math.max(view.t + R + 4, Math.min(H - view.b - R - 4, t + z / 2));
  b.hidden = x < R || x + R > right || t + z < view.t || t > H - view.b; b.style.transform = `translate(${Math.round(x - R)}px,${Math.round(y - R)}px)`;
}
let rsT = 0; addEventListener('resize', () => { const m = mode; resize(); if (m !== mode && V && !$('hud').hidden) { ease(true); hud(); if (!$('dock').hidden) dock(); fit(phase === 'mine' ? legal : null); } clearTimeout(rsT); rsT = setTimeout(() => { if ($('home').hidden) return; const v = $('home').dataset.v; if (v === 'kampanja') campMap(); else if (v !== 'puzzlet') hero(); }, 120); });

/* ---------- Pelin tila ---------- */
let game = null, phase = 'home', run = 0, handR = 0, legal = [], brain = null, hintLv = 0, reviews = [], lesson = null, showFits = false, showOwn = false;
const S = () => game.S;
const slot = g => g.camp ? 'cgame' : 'game';
function saveGame() { if (game && !lesson && !net && !game.pz) mem.set(slot(game), game.over ? null : game.camp ? { ...game.save(), camp: game.camp } : { ...game.save(), lv: opt.lv, coach: opt.coach, reviews }); }
function solo() { me = 0; NAMES = ['Sinä', ...BOTS]; FOLKS[1] = RED; setLand(null); }
function newGame() {
  solo();   lesson = null; game = new X.Game({ np: opt.np, river: opt.river, hermit: opt.hermit, farm: opt.farm, short: opt.short, aito: opt.aito, v: 2, seed: (Date.now() ^ Math.random() * 1e9) >>> 0 });
  game.lv = opt.lv.slice(); game.coach = opt.coach; reviews = []; enter(); saveGame();
}
function loadGame(d) { solo(); lesson = null; game = X.Game.load(d); game.lv = d.lv; game.coach = d.coach; reviews = d.reviews || []; enter(); }
function enter() {
  run++; $('home').hidden = true; $('hud').hidden = $('dock').hidden = false; closeSheet(); $('coach').hidden = true;
  guard(); V = { S: S(), last: [] }; anims.length = 0; hud(); turn(); ease(true); fit(); cam = { ...(fly ? fly.b : cam) }; fly = null;
}
function hud() {
  const s = S(), sc = game.over && game.before && !game.shown ? game.before : s.score;
  const fresh = put($('seats'), sc.map((v, p) => `<button class="seat${p === s.turn && !game.over ? ' on' : ''}" data-p="${p}" aria-label="${NAMES[p]}: ${v} pistettä, ${s.left[p]} kulkijaa jäljellä"><canvas width="78" height="90"></canvas><b>${v}</b><small>${s.left[p]}${s.hermit && s.herm[p] ? ' + A' : ''} kädessä</small><em><span>${NAMES[p]}</span>${net && net.room.cfg.inc ? '<u class="ck"></u>' : ''}</em></button>`).join(''));
  $('seats').classList.toggle('net', !!net); $('seats').classList.toggle('camp', !!game.camp); if (net) $('seats').querySelectorAll('.seat').forEach((e, p) => e.classList.toggle('off', !net.room.players[p].on || net.room.players[p].sub || net.room.players[p].left));
  if (fresh) $('seats').querySelectorAll('canvas').forEach((c, p) => ART.folk(c.getContext('2d'), 39, 44, 74, p, { flat: 1 }));
  $('seats').classList.toggle('many', s.np > 3); document.body.style.setProperty('--hh', $('hud').offsetHeight + 'px');
  $('seats').querySelectorAll('small').forEach((e, p) => e.innerHTML = `<svg width="11" height="13" viewBox="0 0 11 13" aria-hidden="true"><path fill="currentColor" d="M5.500 0a2.700 2.700 0 0 1 1.600 4.900c.4 3 2.900 3.300 2.900 6.600 0 2-9 2-9 0 0-3.300 2.500-3.600 2.900-6.600A2.700 2.700 0 0 1 5.500 0z"/></svg>${s.left[p]}${s.hermit && s.herm[p] ? '+A' : ''}`);
}
$('seats').onclick = e => { const b = e.target.closest('.seat'); if (!b) return; const p = +b.dataset.p, n = net ? NAMES[p] + (net.room.players[p].bot || net.room.players[p].left || net.room.players[p].sub ? ' (tietokone)' : net.room.players[p].on ? '' : ' (poissa)') : p ? game.pz ? 'Vastustaja' : `${NAMES[p]} (${game.camp ? KAMPANJA.foe(game.camp).job.toLowerCase() : LEVELS[game.lv[p - 1]].toLowerCase()})` : 'Sinä'; pill(`${n}: ${S().score[p]} p, ${S().left[p]} kulkijaa kädessä${game.over ? '' : `. Jos peli loppuisi nyt: ${PZ.finalOf(S())[p]} p`}`, '', 3600); };
let pillT = 0;
function pill(t, cls = '', ms = 2300) { const e = $('pill'); e.textContent = t; e.className = cls; e.hidden = false; clearTimeout(pillT); pillT = setTimeout(() => e.hidden = true, ms); }

/* ---------- Vuoro ---------- */
async function turn() {
  const id = run; hud(); saveGame(); if (game.camp) campCheck();
  if (game.over) return finish();
  if (S().turn === me) return mine();
  document.title = 'Ruskamaa'; phase = 'bot'; V.slots = null; V.sel = null; V.pulse = false; V.fits = null; V.ghosts = null; dock();
  if (net) return; // siirto tulee palvelimelta
  const p = S().turn, t0 = performance.now(), g = X.think(S(), game.drawn, p, game.lv[p - 1], game.ai);
  let r = g.next();
  while (!r.done) { const s = performance.now(); while (!r.done && performance.now() - s < 11) r = g.next(); if (!r.done) { await new Promise(requestAnimationFrame); if (id !== run) return; } }
  const min = opt.fast ? 120 : 560, sp = performance.now() - t0; if (sp < min) await wait(min - sp);
  if (id !== run) return;
  await play(r.value, id); if (id !== run) return;
  turn();
}
function mine() {
  phase = 'mine'; handR = 0; hintLv = 0; brain = null; V.ghosts = null; V.look = null;
  legal = X.placements(S(), game.drawn); setSlots(); setSel(null); if (net) snd('vuoro'); if (net) { document.title = 'Sinun vuorosi – Ruskamaa'; navigator.vibrate?.(120); } dock();
  if (game.coach) thinkAhead();
  // Jos suurin osa paikoista jää ruudun ulkopuolelle, näytä koko lauta
  const i = inset(), seen = V.slots.filter(s => { const q = toS(s.x + .5, s.y + .5); return q[0] > 0 && q[0] < W - i.r && q[1] > i.t && q[1] < H - i.b; }).length;
  if (seen < V.slots.length * .6) fit(legal);
}
function setSlots(marks) {
  const by = new Map(); for (const m of legal) { const k = m.x + ',' + m.y, s = by.get(k) || { x: m.x, y: m.y, rs: [] }; s.rs.push(m.r); by.set(k, s); }
  V.slots = [...by.values()]; const sg = r => T[game.drawn].rot[r].et.join();
  for (const s of V.slots) { s.hot = s.rs.some(r => sg(r) === sg(handR)); s.mark = marks && marks.some(m => m.x === s.x && m.y === s.y); }
  dirty = true;
}
function setSel(s) {
  if (s) {
    const m = X.mark(), cell = X.placeTile(S(), s.t, s.r, s.x, s.y); s.info = {};
    s.spots = X.pieceOptions(S(), cell, me).filter(o => o.seg >= 0 || o.recall).map(o => {
      if (o.recall) return o; const f = find(cell.sf[o.seg]); return { ...o, k: f.k, n: f.k >= M ? f.n : f.tl.length, open: f.open, done: f.k === F ? new Set(f.adj.map(find).filter(c => c.done || c.open === 0)).size : 0 };
    });
    X.undo(m); s.recalls = s.spots.find(o => o.recall); s.spots = s.spots.filter(o => !o.recall); s.pick = null;
  }
  V.sel = s; V.pulse = !!(s && s.spots.length); dirty = true;
}
const rotFor = s => { const sg = r => T[game.drawn].rot[r].et.join(); return s.rs.includes(handR) ? handR : s.rs.find(q => sg(q) === sg(handR)) ?? s.rs[0]; };
function rotate() {
  if (phase !== 'mine') return; snd('kaanto');
  if (V.sel) { const s = V.slots.find(q => q.x === V.sel.x && q.y === V.sel.y), i = s.rs.indexOf(V.sel.r); if (s.rs.length < 2) return pill('Vain tämä asento sopii tähän'); handR = s.rs[(i + 1) % s.rs.length]; const k = V.sel.pick; setSel({ t: game.drawn, r: handR, x: s.x, y: s.y }); if (k) V.sel.pick = k.recall ? V.sel.recalls || null : V.sel.spots.find(q => q.seg === k.seg && q.h === k.h) || null; }
  else handR = (handR + 1) & 3;
  setSlots(V.marks); dock();
}
function tap(wx, wy, z, mouse) {
  if (!V) return; const x = Math.floor(wx), y = Math.floor(wy), fat = (mouse ? 6 : 26) / z; V.look = null; V.hover = null; dirty = true;
  if (phase === 'mine') {
    const q = V.sel; if (q) {
      const out = Math.hypot(Math.max(q.x - wx, 0, wx - q.x - 1), Math.max(q.y - wy, 0, wy - q.y - 1));
      if (out < 10 / z) { // kulkijan paikka: lähin riittää. Laatan muu osa ei tee mitään.
        let best = null, bd = Math.max(.2, (mouse ? 16 : 28) / z); for (const s of q.spots) { const p = spotOf(q, s.seg), m = s.k === M ? .1 : 0, d = Math.min(Math.hypot(p[0] - wx, p[1] - wy), Math.hypot(p[0] - m - wx, p[1] - m * 1.8 - wy)); if (d < bd) { bd = d; best = s; } }
        if (best) { q.pick = q.pick === best ? null : best; snd('nappula'); return dock(); }
        if (!out) return;
      }
    }
    const s = slotNear(wx, wy, fat);
    if (s && !(q && q.x === s.x && q.y === s.y)) { const r = rotFor(s); handR = r; V.ghosts = null; setSel({ t: game.drawn, r, x: s.x, y: s.y }); setSlots(V.marks); snd('kaanto', .5, .8); dock(); show(s.x, s.y, Math.min(118, (W - inset().r) * .3)); return; }
  }
  if (phase === 'lesson' || phase === 'mine' || phase === 'bot' || phase === 'over' || phase === 'review') inspect(x, y, wx, wy);
}
function inspect(x, y, wx, wy) {
  const c = V.S.grid[X.keyOf(x, y)];
  if (!c) { const k = X.keyOf(x, y), s = V.S; if (s.lava && s.lava.has(k)) pill('Jähmettynyt laava. Tähän ei voi enää rakentaa.', '', 3200); else if (s.smoke && s.smoke.key === k) pill(`Savuava ruutu sulkeutuu ${s.smoke.at - game.log.length} siirron päästä`, '', 3200); return; }
  const p = X.rotP([wx - x, wy - y], (4 - c.r) & 3), d = T[c.t]; let j = -1, bd = .2;
  d.segs.forEach((s, i) => { if (s.k === X.G && V.S.hermit && Math.hypot(s.pos[0] - p[0], s.pos[1] - p[1]) < .14) { j = i; bd = 0; } if (s.k === R) { const q = Math.min(...s.path.map(a => Math.hypot(a[0] - p[0], a[1] - p[1]))); if (q < .09 && q < bd) { bd = q; j = i; } } });
  if (j < 0) { const l = d.lab[Math.floor(p[1] * d.N) * d.N + Math.floor(p[0] * d.N)]; if (l >= 0 && l < d.segs.length) j = l; }
  if (j < 0 || d.segs[j].k === X.W) return;
  const f = find(c.sf[j]); X.analyse(V.S); V.look = f; dirty = true;
  const own = f.ps.length ? f.w.map((n, q) => n ? `${NAMES[q]} ${n}` : '').filter(Boolean).join(', ') : 'vapaa';
  let t = K.ALUE[f.k][0]; t = t[0].toUpperCase() + t.slice(1);
  const arms = f.k === C ? V.S.cells.slice(0, V.S.nc).filter(q => T[q.t].a && q.sf.some((z, i) => T[q.t].segs[i].sh && find(z) === f)).map(q => ART.ARMS[ART.armOf(q.t, copyOf(V.S, q.t, q))]) : [];
  if (f.k === F) { const s = new Set(f.adj.map(find)); let n = 0; s.forEach(q => q.done && n++); t += ` (${own}): ${n} valmista linnaketta = ${n * 3} p`; }
  else if (f.done) t += ': valmis'; else if (f.k >= M) t += ` (${own}): ${f.n}/9`;
  else t += ` (${own}): ${f.k === C ? f.tl.length + f.sh : f.tl.length} p, auki ${f.sl.length}` + (game.coach || lesson ? `, valmistuu ${K.pct(f.p)}` : '');
  if (arms.length) t += `. ${arms.length > 1 ? 'Vaakunat' : 'Vaakuna'}: ${arms.join(', ')}`;
  pill(t, '', 4200);
}

const SPOT = { [C]: 'Linnake', [R]: 'Tie', [F]: 'Pelto', [M]: 'Kirkko', [G]: 'Leikkipuisto' };
function dock() {
  const my = phase === 'mine', sel = V.sel;
  $('play').hidden = !(my || phase === 'bot'); $('tools').hidden = !(my || phase === 'bot');
  if (!$('play').hidden) {
    const h = $('hand').getContext('2d'); h.clearRect(0, 0, 228, 228);
    if (game.drawn != null) h.drawImage(ART.sprite(game.drawn, my ? handR : 0, 228, S().hermit, copyOf(S(), game.drawn)), 0, 0);
    $('hand').style.opacity = my ? 1 : .55;
    $('say').textContent = my ? (sel ? (sel.spots.length ? 'Aseta kulkija tai jätä ilman' : S().left[me] ? 'Tähän ei voi asettaa kulkijaa' : 'Ei vapaita kulkijoita. Palaava kulkija on käytössä vasta seuraavalla vuorollasi.') : 'Sinun vuorosi') : waitText();
    $('acts').style.visibility = my ? 'visible' : 'hidden';
    $('ok').disabled = !sel; $('ok').textContent = !sel ? 'Valitse paikka' : sel.pick ? (sel.pick.recall ? 'Kutsu apostoli' : 'Laatta + kulkija') : 'Aseta laatta';
    }
  if (!game.pz) $('pzBar').hidden = true;
  const pk = $('picks'); pk.hidden = !(my && sel && (sel.spots.length || sel.recalls));
  if (!pk.hidden) {
    const all = [null, ...(sel.recalls ? [sel.recalls] : []), ...sel.spots];
    pk.innerHTML = all.map((s, i) => `<button data-i="${i}" class="${sel.pick === s ? 'on' : ''}" aria-pressed="${sel.pick === s}">${s ? '<canvas width="72" height="84"></canvas>' : ''}<span>${!s ? 'Ei kulkijaa' : s.recall ? 'Kutsu apostoli' : (s.h ? 'Apostoli: ' : '') + SPOT[s.k]}<small>${!s ? 'säästä käteen' : s.recall ? `+${find(S().hermAt[me].sf[S().hermAt[me].pc.seg]).n} p nyt` : s.k === F ? `${s.done} valmista linnaa` : s.k >= M ? `${s.n}/9` : s.open === 0 ? 'valmistuu heti' : s.n + (s.n === 1 ? ' laatta' : ' laattaa')}</small></span></button>`).join('');
    pk.querySelectorAll('canvas').forEach((c, i) => { const s = all[i + 1]; ART.folk(c.getContext('2d'), 36, 42, s.k === F ? 60 : 68, me, { flat: 1, lie: s.k === F, herm: s.h || s.recall }); });
    pk.onclick = e => { const b = e.target.closest('button'); if (!b) return; sel.pick = all[+b.dataset.i]; snd('nappula'); dirty = true; dock(); };
  }
  if (!$('tools').hidden) {
    let tb = (game.coach && my ? `<button id="tHint"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18h6M10 21.5h4M8 14.5a6 6 0 1 1 8 0c-.7.7-1 1.500-1 3.500H9c0-2-.3-2.800-1-3.500z"/></svg>Vihje${hintLv ? ` ${Math.min(3, hintLv + 1)}/3` : ''}</button>` : '') +
      `<button id="tFit" class="${showFits ? 'on' : ''}" aria-pressed="${showFits}">Sopivuus</button><button id="tOwn" class="${showOwn ? 'on' : ''}" aria-pressed="${showOwn}">Alueet</button><button id="tBag">Pussi ${game.tilesLeft()}</button>`; if (game.pz) { tb = pzTools(my); pzBar(); }
    if (net && !my) { const q = net.room.players[S().turn], mine = net.room.players[me]; if (S().turn === me && mine.sub) tb = '<button id="tBack">Pelaan itse</button>' + tb; else if (q && !q.bot && !q.left && !q.sub && !net.room.cfg.time && (!q.on || net.slow)) tb = '<button id="tSub">Tietokone tuuraa</button>' + tb; put($('tools'), tb); if ($('tSub')) $('tSub').onclick = () => act('sijainen'); if ($('tBack')) $('tBack').onclick = () => act('palaa'); }
    put($('tools'), tb); if ($('tHint')) $('tHint').onclick = hint;
    if (game.pz) { if ($('zHint')) $('zHint').onclick = pzHint; if ($('zSol')) $('zSol').onclick = pzSolve; if ($('zRul')) $('zRul').onclick = rules; } else $('tFit').onclick = () => { showFits = !showFits; fits(); dock(); if (showFits) pill('Luku kertoo, moniko pussin laatta sopii aukkoon', '', 3200); };
    if ($('tOwn')) $('tOwn').onclick = () => { showOwn = !showOwn; dirty = true; dock(); if (showOwn) pill('Väri kertoo, kuka saa alueen pisteet. Vaalea on jaettu.', '', 3400); };
    if ($('tBag')) $('tBag').onclick = bagSheet;
  }
  fits();
}
function fits() {
  if (!showFits || !V || !game) { if (V) V.fits = null; dirty = true; return; }
  const s = V.S; V.fits = X.frontier(s).map(k => { const n = X.countOf(s, X.patFits(X.patternAt(s, k)).map(a => a[0])); return { x: X.kx(k), y: X.ky(k), n, q: n / Math.max(1, s.total) }; }); dirty = true;
}
$('rot').onclick = $('turnB').onclick = rotate;
$('ok').onclick = () => { if (phase === 'mine' && V.sel) commit({ t: V.sel.t, r: V.sel.r, x: V.sel.x, y: V.sel.y, seg: V.sel.pick && !V.sel.pick.recall ? V.sel.pick.seg : -1, h: !!(V.sel.pick && V.sel.pick.h), recall: !!(V.sel.pick && V.sel.pick.recall) }); };

/* Siirto laudalle animaatioineen */
async function play(mv, id) {
  const p = S().turn, far = p !== me; V.look = null; if (!far) V.last = [];
  const r = game.play(mv), now = performance.now(), q = bullet() ? .15 : opt.fast ? .6 : 1; V.S = S();
  V.last = [...(V.last || []).filter(l => l.p !== p), { cell: r.cell, p }];
  if (far) { anims.push({ tile: r.cell, t0: now, d: 260 }); show(mv.x, mv.y); }
  if (r.cell.pc) anims.push({ pop: r.cell, t0: now + (far ? 260 : 0), d: 220 });
  if (r.lava) { const l = r.lava; if (l.smoke) { LAAVA.prep(l.smoke); if (!calm) anims.push({ smoke: l.smoke, t0: now + 500, d: 700 }); } if (l.saved) pill(p === me ? 'Pelastit savuavan ruudun!' : `${NAMES[p]} pelasti savuavan ruudun`, p === me ? 'ga' : ''); else if (l.hard) { pill('Laava sulki ruudun'); if (!calm) { anims.push({ lava: l.hard, t0: now + 340, d: 1700 }); setTimeout(() => { if (id === run) { $('board').animate([[0, 0], [-4, 3], [5, -3], [-3, -2], [3, 2], [-1, 1], [0, 0]].map(([a, b]) => ({ transform: `translate(${a}px,${b}px)` })), { duration: 420 }); navigator.vibrate?.([30, 40, 90]); } }, 340); } } else if (l.smoke && !mem.get('lavaSeen', 0)) { mem.set('lavaSeen', 1); pill('Ruutu savuaa! Se sulkeutuu neljän siirron päästä, ellei siihen aseteta laattaa.', '', 5200); } }
  { const t1 = now + (far ? 230 : 0), nb = [[0, -1], [1, 0], [0, 1], [-1, 0]].map(([a, b]) => S().grid[X.keyOf(mv.x + a, mv.y + b)]).filter(Boolean); if (!calm) { anims.push({ bump: r.cell, a: .1, t0: t1, d: 300 }); nb.forEach(c => anims.push({ bump: c, a: .035, t0: t1 + 40, d: 260 })); }
    if (nb.length === 4 && !far && !game.pz) { const q = stats(); q.full++; mem.set('st', q); anims.push({ text: 'Napakymppi!', small: 1, x: mv.x + .5, y: mv.y, col: '#ffd23f', t0: t1, d: 1300 }); } }
  dirty = true; { const px = toS(mv.x + .5, mv.y + .5)[0] / W; snd('laatta', px, 1, far && !calm ? .2 : 0); if (r.cell.pc) snd('nappula', px, 1, far && !calm ? .5 : .28); if (r.lava) { if (r.lava.saved) snd('pelastus', .5, 1, .35); else if (r.lava.hard) snd('laava', .5, 1, .3); else if (r.lava.smoke) snd('savu', .5, 1, .4); } }
  await wait((far ? 420 : 160) * q); if (id !== run) return;
  let n = 0;
  for (const e of r.ev) {
    if (!e.win.length) { anims.push({ f: e.f, t0: performance.now(), d: 600 }); continue; }
    n++; const c = V.S.grid[e.cells[Math.floor(e.cells.length / 2)]] || r.cell, t0 = performance.now();
    anims.push({ f: e.f, t0, d: 1000 * Math.max(q, .6) }); e.win.forEach((w, i) => anims.push({ text: '+' + e.pts, x: c.x + .5 + i * .7, y: c.y + .4, col: w === 3 ? '#cfcbe6' : FOLKS[w].hi, t0, d: 1300 * Math.max(q, .6) }));
    { const mine = e.win.includes(me); snd(e.pts >= 10 ? 'pisteet3' : e.pts >= 4 ? 'pisteet2' : 'pisteet1', toS(c.x + .5, c.y)[0] / W, mine ? 1 : .45); } hud(); await wait(560 * q); if (id !== run) return;
  }
  if (n) await wait(360 * q); else if (far) await wait(180 * q);
}

/* ---------- Valmentaja ---------- */
async function drive(g, id, budget = 9) { // generaattori viipaleina, jotta kosketus pysyy sulavana
  let r = g.next();
  while (!r.done) { const s = performance.now(); while (!r.done && performance.now() - s < budget) r = g.next(); if (!r.done) { await new Promise(requestAnimationFrame); if (id !== run) return null; } }
  return r.value;
}
const copy = drop => { const d = game.save(); return X.Game.load({ cfg: d.cfg, log: drop ? d.log.slice(0, -drop) : d.log.slice() }); };
function thinkAhead() { const id = run, g = copy(0), b = brain = { g, res: null }; b.job = drive(K.evaluate(g.S, g.drawn, 0), id, 6).then(r => { b.res = r; return r; }); }
/* Vuorokello */
const left = ms => { const q = Math.max(0, Math.ceil(ms / 1000)); return q >= 86400 ? `${Math.floor(q / 86400)} vrk ${Math.floor(q % 86400 / 3600)} t` : q >= 3600 ? `${Math.floor(q / 3600)} t ${Math.floor(q % 3600 / 60)} min` : `${Math.floor(q / 60)}:${String(q % 60).padStart(2, '0')}`; };
let tick = -1, warn = { key: '', ms: 0, done: '' };
const bullet = () => !!(net && net.room && net.room.cfg.time && (net.room.cfg.inc || net.room.cfg.time <= 20)); // nopea peli: lyhyet animaatiot, kymmenykset, valinta lähtee itse
function clock() {
  const ks = net && game && net.room.cfg.inc && net.clk; if (ks) $('seats').querySelectorAll('.ck').forEach((e, p) => { const run2 = p === S().turn && net.dl && !game.over; e.textContent = left(run2 ? net.dl - Date.now() : ks[p]); });
  const e = $('clock'), on = net && game && !game.over && net.dl && !$('play').hidden; e.hidden = !on; if (!on) { $('count').hidden = true; tick = -1; return; }
  const ms = net.dl - Date.now(), q = Math.ceil(ms / 1000), { time, inc } = net.room.cfg, fast = bullet(), low = ms < (inc ? Math.min(10000, time * 1000) : Math.min(15000, time * 300)); e.textContent = fast && ms < 10000 ? (Math.max(0, ms) / 1000).toFixed(1).replace('.', LANG === 'en' || LANG === 'zh' || LANG === 'hi' ? '.' : ',') : left(ms);
  if (fast && ms <= 0 && phase === 'mine' && V.sel) $('ok').click(); // valittu paikka ehtii vielä mukaan e.className = low ? 'low' : '';
  // Aikaa jäljellä 20 %: oma äänimerkki kerran vuorossa, shakkikellossa kerran pelissä
  const wk = net.gid + ':' + (inc ? '' : game.log.length), lim = time * 200; if (phase === 'mine') { if (warn.key === net.gid + ':' + game.log.length && warn.ms > lim && ms <= lim && ms > 0 && warn.done !== wk) { warn.done = wk; snd('varoitus'); navigator.vibrate?.([80, 50, 80]); if (!calm) e.animate([{ transform: 'scale(1.5)' }, { transform: 'scale(1)' }], { duration: 420, easing: 'ease-out' }); } warn.key = net.gid + ':' + game.log.length; warn.ms = ms; } else warn.key = '';
  // Viimeiset viisi sekuntia: iso punainen laskuri ja äänimerkki
  const c = $('count'), last = phase === 'mine' && q > 0 && q <= (fast && time <= 10 ? 3 : 5); c.hidden = !last;
  if (last && q !== tick) { snd(!fast && (tick > 5 || tick < 0) ? 'halytys' : 'kello', .5, q <= 2 ? 1.35 : 1); navigator.vibrate?.(fast ? 30 : tick > 5 ? [120, 60, 120] : 60); c.textContent = q; if (!calm) c.animate([{ transform: 'scale(1.35)', opacity: .5 }, { transform: 'scale(1)', opacity: 1 }], { duration: 260, easing: 'cubic-bezier(.2,.8,.3,1)' }); }
  tick = q;
}
setInterval(clock, 100);
const BANKS = [['180+2', '3 min + 2 s siirrosta'], ['3+2', '3 s + 2 s siirrosta']];
const TIMES = [[5, '5 sekuntia'], [10, '10 sekuntia'], [20, '20 sekuntia'], [30, '30 sekuntia'], [60, '1 minuutti'], [120, '2 minuuttia'], [180, '3 minuuttia'], [300, '5 minuuttia'], [600, '10 minuuttia'], [3600, '1 tunti'], [10800, '3 tuntia'], [43200, '12 tuntia'], [86400, '1 vuorokausi'], [172800, '2 vuorokautta'], [259200, '3 vuorokautta'], [604800, '7 vuorokautta']];
async function commit(mv) {
  if (net) return netCommit(mv); if (game.pz) return pzCommit(mv);
  const id = run, b = brain; phase = 'busy'; V.sel = null; V.slots = null; V.ghosts = null; V.marks = null; V.pulse = false; $('coach').hidden = true; $('ok').disabled = true;
  await play(mv, id); if (id !== run) return; hud();
  if (game.coach && b) {
    $('play').hidden = $('tools').hidden = false; $('say').textContent = 'Valmentaja arvioi…'; $('acts').style.visibility = 'hidden'; $('picks').hidden = true;
    let r = await b.job; if (id !== run || !r) return;
    let my = r.top.find(m => K.same(m, mv));
    if (!my) { my = r.all.find(m => K.same(m, mv)); if (my) { my.raw = my.v; if (b.g.S.total > 0) await drive(X.refine(b.g.S, 0, [my], { one: 1, tiles: 7, ms: 1e9 }), id, 14); if (id !== run) return; } }
    if (my) {
      const best = r.top[0], loss = Math.max(0, best.v - my.v), gr = K.grade(loss), eb = K.explain(b.g.S, best, 0, NAMES), em = K.explain(b.g.S, my, 0, NAMES), n = game.log.length - 1;
      const rev = { n, loss: +loss.toFixed(2), theme: eb.theme, best: slim(best), my: slim(my) };
      reviews = reviews.filter(q => q.n !== n).concat(rev); saveGame();
      if (loss > 1.8) { await verdict(b.g, best, my, eb, em, loss, gr, id); if (id !== run) return; }
      else pill(loss < .05 ? 'Paras siirto' : `${gr[1]}${loss >= .6 ? ` (−${K.num(loss)} p)` : ''}`, 'g' + gr[2], 1900);
    }
  }
  $('coach').hidden = true; turn();
}
const slim = m => ({ t: m.t, r: m.r, x: m.x, y: m.y, seg: m.seg, h: m.h, recall: m.recall });
function compare(em, eb) {
  const rows = [['Pisteet heti', 'now'], ['Keskeneräiset', 'open'], ['Pellot', 'field'], ['Kulkijat', 'hand'], ['Vastustajat', 'opp'], ['Vastaus siirtoon', 'reply']].map(([n, k]) => [n, em.parts[k] - (k === 'opp' ? 0 : 0), eb.parts[k]]).filter(r => Math.abs(r[1] - r[2]) >= .25);
  const mx = Math.max(1, ...rows.map(r => Math.abs(r[2] - r[1])));
  return `<div class="cmp"><div class="hd"><span>Mistä ero syntyy</span><span></span><b></b><b>ero</b></div>${rows.map(([n, a, b]) => { const d = b - a, w = Math.abs(d) / mx * 50; return `<div><span>${n}</span><i><u style="${d > 0 ? 'left:50%' : `left:${50 - w}%`};width:${w}%;background:${d > 0 ? 'var(--good)' : 'var(--bad)'}"></u></i><b></b><b>${d > 0 ? '+' : '−'}${K.num(Math.abs(d))}</b></div>`; }).join('')}</div><p class="tip" style="margin-top:7px">Vihreä: parempi siirto voittaa tässä. Punainen: oma siirtosi oli tässä parempi.</p>`;
}
function verdict(g, best, my, eb, em, loss, gr, id) {
  return new Promise(res => {
    const el = $('coach'), th = K.THEME[eb.theme]; let open = false;
    $('play').hidden = $('tools').hidden = true;
    const paint = () => {
      el.hidden = false;
      el.innerHTML = `<h3>${gr[1]}<span class="g${gr[2]}">−${K.num(loss)} p</span></h3>` + (open
        ? `<p><b>Oma siirtosi.</b> ${em.lines[0]}</p><p><b>Parempi.</b></p><ul>${eb.lines.map(l => `<li>${l}</li>`).join('')}</ul>${compare(em, eb)}<p style="margin-top:9px"><b>${th.name}.</b> ${th.p}</p>`
        : `<p>${th.q}</p>`) +
        `<div class="row">${open ? '' : '<button class="alt" data-a="see">Näytä parempi</button>'}<button class="alt" data-a="again">Yritä uudelleen</button><button class="go" data-a="go">Jatka</button></div>`;
      dirty = true;
    };
    paint();
    el.onclick = e => {
      const a = e.target.dataset.a; if (!a) return;
      if (a === 'see') { open = true; V.S = g.S; V.last = []; V.ghosts = [{ ...slim(my), col: FOLKS[0].hi, tag: 'Sinä', a: .9 }, { ...slim(best), col: '#a9d35f', tag: 'Parempi' }]; paint(); el.scrollTop = 0; requestAnimationFrame(() => focus([my, best])); }
      if (a === 'go') { V.S = S(); V.ghosts = null; el.onclick = null; dirty = true; res(); }
      if (a === 'again') { const g2 = copy(1); g2.lv = game.lv; g2.coach = true; game = g2; V = { S: S(), last: [] }; run++; el.hidden = true; hud(); saveGame(); mine(); res(); }
    };
  });
}
async function hint() {
  if (phase !== 'mine' || !brain) return; const id = run, b = brain; if (!b.res) { pill('Lasken vaihtoehtoja…'); await b.job; if (id !== run || phase !== 'mine') return; }
  const best = b.res.top[0], e = K.explain(b.g.S, best, 0, NAMES), el = $('coach'); hintLv = Math.min(3, hintLv + 1); el.hidden = false; el.onclick = null;
  if (hintLv === 1) el.innerHTML = `<h3>Mieti tätä</h3><p>${K.THEME[e.theme].q}</p>`;
  if (hintLv === 2) {
    const ms = [best]; for (const m of [...b.res.top, ...b.res.all]) if (ms.length < 3 && !ms.some(q => q.x === m.x && q.y === m.y)) ms.push(m);
    V.marks = ms; setSel(null); setSlots(ms); el.innerHTML = `<h3>${ms.length === 1 ? 'Paikka on tässä' : 'Yksi näistä on paras'}</h3><p>Vertaa oransseja paikkoja: mitä jokainen avaa sinulle, ja mitä se avaa vastustajille?</p>`; focus(ms);
  }
  if (hintLv === 3) { V.marks = null; setSel(null); setSlots(); V.ghosts = [{ ...slim(best), col: '#a9d35f', tag: 'Paras' }]; el.innerHTML = `<h3>Paras siirto</h3><ul>${e.lines.map(l => `<li>${l}</li>`).join('')}</ul><p class="why">${K.THEME[e.theme].p}</p>`; focus([best]); }
  el.insertAdjacentHTML('afterbegin', '<button id="hx" aria-label="Sulje vihje"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.800" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg></button>'); $('hx').onclick = () => { el.hidden = true; dirty = true; }; dock(); dirty = true;
}

/* ---------- Loppu ---------- */
async function finish() {
  phase = 'over'; V.slots = null; V.sel = null; V.pulse = false; V.fits = null; $('dock').hidden = true; if (!net) mem.set(slot(game), null); record(); if (game.camp) campDone(); fit(); const id = run;
  for (const e of game.final || []) { if (!e.win.length || !e.pts) continue; const c = V.S.grid[e.f.ps[0].key], t0 = performance.now(); anims.push({ f: e.f, t0, d: 700 }); e.win.forEach((w, i) => anims.push({ text: '+' + e.pts, x: c.x + .5 + i * .7, y: c.y + .4, col: w === 3 ? '#cfcbe6' : FOLKS[w].hi, t0, d: 1100 })); await wait(opt.fast ? 120 : 260); if (id !== run) return; }
  await wait(700); if (id !== run) return; game.shown = true; hud(); snd(S().score[me] === Math.max(...S().score) ? 'voitto' : 'havio'); endSheet(); if (S().score[me] === Math.max(...S().score)) confetti(); achCheck(4300);
}
function peek() { closeSheet(); $('dock').hidden = false; dock(); $('coach').hidden = false; $('coach').innerHTML = '<button class="go" style="width:100%" id="back">Takaisin tuloksiin</button>'; $('back').onclick = () => { $('dock').hidden = true; $('coach').hidden = true; endSheet(); }; }
function endSheet() {
  if (game.camp) return campEnd();
  const s = S(), mx = Math.max(...s.score), w = s.score.map((v, i) => v === mx ? i : -1).filter(i => i >= 0), st = game.stats;
  const rows = [['Linnakkeet', 'city'], ['Tiet', 'road'], ['Kirkot', 'circle'], ...(s.hermit ? [['Leikkipuistot', 'berry']] : []), ...(s.farm ? [['Pellot', 'field']] : [])];
  const tot = reviews.reduce((a, r) => a + r.loss, 0), by = {}; for (const r of reviews) by[r.theme] = (by[r.theme] || 0) + r.loss;
  const worst = [...reviews].filter(r => r.loss > 1.8).sort((a, b) => b.loss - a.loss).slice(0, 4), th = Object.entries(by).sort((a, b) => b[1] - a[1])[0];
  sheet(`<h2>${w.includes(me) ? (w.length > 1 ? 'Jaettu voitto' : 'Voitit pelin!') : w.length > 1 ? `${w.map(i => NAMES[i]).join(' ja ')} voittivat` : `${NAMES[w[0]]} voitti`}</h2>
  <table><thead><tr><th></th>${s.score.map((v, i) => `<th><canvas width="84" height="99"></canvas>${net ? `<span class="nm">${NAMES[i]}</span>` : ''}</th>`).join('')}</tr></thead><tbody>${rows.map(([n, k]) => `<tr><td>${n}</td>${st.map(q => `<td>${q[k]}</td>`).join('')}</tr>`).join('')}</tbody><tfoot><tr><td>Yhteensä</td>${s.score.map(v => `<td>${v}</td>`).join('')}</tr></tfoot></table>
  ${reviews.length ? `<h3>Valmentajan analyysi</h3><p><span class="big">${K.num(tot / reviews.length)}</span> p menetit keskimäärin siirtoa kohti (${reviews.length} siirtoa).</p>${th && th[1] > 3 ? `<p>Eniten jäi saamatta teemassa <b>${K.THEME[th[0]].name.toLowerCase()}</b> (${K.num(th[1])} p). ${K.THEME[th[0]].p}</p>` : ''}
  ${worst.length ? `<h3>Kalleimmat siirrot</h3><div class="list">${worst.map(r => `<button class="les" data-n="${r.n}"><b>${K.THEME[r.theme].name}</b><i class="gd">−${K.num(r.loss)} p</i><small>Laatta ${r.n + 1}. Katso tilanne ja parempi siirto.</small></button>`).join('')}</div>` : ''}` : ''}
  <div class="stack2">${net && !net.room.players[me].host ? '<p class="tip">Pelin järjestäjä voi aloittaa uuden pelin samalla porukalla.</p>' : `<button class="go" id="eNew">${net ? 'Uusi peli samalla porukalla' : 'Uusi peli'}</button>`}<button class="alt" id="eBoard">Katso lautaa</button><button class="alt" id="eHome">Alkuvalikko</button></div>`, false);
  $('sheet').querySelectorAll('thead canvas').forEach((c, p) => ART.folk(c.getContext('2d'), 42, 48, 80, p, { flat: 1 }));
  if ($('eNew')) $('eNew').onclick = net ? () => act('uusi') : newGame; $('eHome').onclick = net ? leaveAsk : home; $('sheet').classList.toggle('six', s.np > 4); $('eBoard').onclick = peek;
  $('sheet').querySelectorAll('.les').forEach(b => b.onclick = () => review(reviews.find(r => r.n === +b.dataset.n)));
}
function review(r) {
  const g = X.Game.load({ cfg: game.cfg, log: game.log.slice(0, r.n) }); phase = 'review'; closeSheet(); $('dock').hidden = false; dock();
  const e = K.explain(g.S, r.best, 0, NAMES), m = K.explain(g.S, r.my, 0, NAMES), el = $('coach'); V = { S: g.S, last: [], ghosts: [{ ...r.my, col: FOLKS[0].hi, tag: 'Sinä', a: .9 }, { ...r.best, col: '#a9d35f', tag: 'Parempi' }] };
  el.hidden = false; el.innerHTML = `<h3>${K.THEME[e.theme].name}<span class="gd">−${K.num(r.loss)} p</span></h3><p><b>Oma siirtosi.</b> ${m.lines[0]}</p><p><b>Parempi.</b></p><ul>${e.lines.map(l => `<li>${l}</li>`).join('')}</ul><p class="why">${K.THEME[e.theme].p}</p><div class="row"><button class="go" id="rb">Takaisin tuloksiin</button></div>`;
  $('rb').onclick = () => { V = { S: S(), last: [] }; phase = 'over'; el.hidden = true; $('dock').hidden = true; fit(); endSheet(); }; requestAnimationFrame(() => focus([r.my, r.best]));
}

/* ---------- Harjoitukset ---------- */
const doneL = () => mem.get('lessons', {});
let pzLast = false; // avattiinko harjoitukset puzzlenäkymästä
function lessonsSheet() {
  if (!$('home').hidden) pzLast = $('home').dataset.v === 'puzzlet';
  const d = doneL();
  sheet(`<h2>Strategiaharjoitukset</h2><p>Tilanteet ovat oikeista peleistä. Valitse kolmesta siirrosta paras, niin näet miksi se voittaa.</p><div class="list" style="margin-top:14px">${LESSONS.map((l, i) => `<button class="les" data-i="${i}"><b>${l.title}</b><i>${d[i] === 1 ? 'Oikein' : d[i] === 0 ? 'Uudelleen' : ''}</i><small>${l.sub}</small></button>`).join('')}</div><div class="stack2"><button class="go" id="lRnd">Arvo uusi tilanne</button><button class="alt" id="lX">Sulje</button></div>`);
  $('sheet').querySelectorAll('.les').forEach(b => b.onclick = () => startLesson(LESSONS[+b.dataset.i], +b.dataset.i)); $('lRnd').onclick = randomLesson; $('lX').onclick = closeSheet;
}
async function randomLesson() {
  sheet('<h2>Etsin tilannetta…</h2><p>Tietokoneet pelaavat keskenään, kunnes vastaan tulee kiinnostava valinta.</p>', false); const id = ++run;
  const z = await drive(K.puzzle((Math.random() * 1e9) | 0, null, NAMES), id, 12); if (id !== run) return; if (!z) return lessonsSheet();
  startLesson({ title: 'Arvottu tilanne', ...z }, -1);
}
function startLesson(l, i) {
  solo(); const g = X.Game.load({ cfg: l.cfg, log: l.log }); game = g; g.lv = [2, 2, 2, 2]; g.coach = false; run++; lesson = l; phase = 'lesson'; closeSheet();
  $('home').hidden = true; $('hud').hidden = $('dock').hidden = false; V = { S: g.S, last: [] }; anims.length = 0; hud(); dock();
  const rnd = X.rng(g.cfg.seed + l.log.length), o = [l.best, ...l.dec].map((m, q) => ({ ...slim(m), v: m.v, raw: m.raw, ok: q === 0 })); for (let q = 2; q > 0; q--) { const j = Math.floor(rnd() * (q + 1)); [o[q], o[j]] = [o[j], o[q]]; }
  let cur = 0, ans = -1; const el = $('coach'), L = ['A', 'B', 'C'];
  const what = m => (m.recall ? 'Kutsu apostoli takaisin' : m.seg < 0 ? 'Laatta ilman kulkijaa' : `${m.h ? 'Apostoli' : 'Kulkija'}: ${SPOT[T[m.t].segs[m.seg].k].toLowerCase()}`);
  const paint = () => {
    V.ghosts = [{ ...o[cur], col: ans < 0 ? '#ff8a24' : o[cur].ok ? '#a9d35f' : '#ff8f7a', tag: L[cur] }]; dirty = true; el.hidden = false;
    const e = ans < 0 ? null : K.explain(g.S, o[cur], 0, NAMES), b = o.find(m => m.ok), th = K.THEME[l.theme], done = ans >= 0;
    el.innerHTML = `<h3>${done ? (o[ans].ok ? 'Oikein!' : `Paras oli ${L[o.indexOf(b)]}`) : l.title}</h3>
    ${done ? '' : `<p>${l.sub || 'Mikä näistä siirroista on paras?'} Vaihda vaihtoehtoa ja vertaa laudalla.</p>`}
    <div class="seg" style="margin-top:9px">${o.map((m, q) => `<button aria-pressed="${q === cur}" data-q="${q}">${L[q]}${done ? ` ${m.ok ? 'paras' : '−' + K.num(b.v - m.v)}` : ''}</button>`).join('')}</div>
    <p style="margin-top:8px"><b>${what(o[cur])}</b></p>
    ${done ? `<ul>${e.lines.map(t => `<li>${t}</li>`).join('')}</ul>${o[cur].ok ? `<p style="margin-top:8px">${l.why ? l.why + ' ' : ''}<b>${th.name}.</b> ${th.p}</p>` : compare(e, K.explain(g.S, b, 0, NAMES))}` : ''}
    <div class="row">${done ? '<button class="alt" data-a="list">Harjoitukset</button><button class="go" data-a="next">Seuraava</button>' : '<button class="alt" data-a="list">Poistu</button><button class="go" data-a="ans">Valitse ' + L[cur] + '</button>'}</div>`;
  };
  el.onclick = e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.q) { cur = +b.dataset.q; paint(); show(o[cur].x, o[cur].y); }
    if (b.dataset.a === 'ans') { ans = cur; snd(o[cur].ok ? 'oikein' : 'vaarin'); if (i >= 0) { const d = doneL(); d[i] = o[cur].ok ? 1 : d[i] === 1 ? 1 : 0; mem.set('lessons', d); } if (!o[cur].ok) cur = o.findIndex(m => m.ok); paint(); el.scrollTop = 0; requestAnimationFrame(() => focus(o)); }
    if (b.dataset.a === 'list') { home(); lessonsSheet(); }
    if (b.dataset.a === 'next') i >= 0 && i + 1 < LESSONS.length ? startLesson(LESSONS[i + 1], i + 1) : randomLesson();
  };
  paint(); requestAnimationFrame(() => focus(o));
}

/* ---------- Ikkunat ---------- */
const put = (e, h) => { if (e._h === h && e.children.length) return false; e._h = h; e.innerHTML = h; return true; };
function sheet(html, close = true) { $('sheet').innerHTML = html; $('veil').hidden = false; $('veil').onclick = close ? e => { if (e.target === $('veil')) closeSheet(); } : null; $('sheet').scrollTop = 0; $('sheet').focus({ preventScroll: true }); }
function closeSheet() { $('veil').hidden = true; }
addEventListener('keydown', e => { if (e.key === 'Escape' && $('veil').onclick) closeSheet(); if (!$('veil').hidden || $('hud').hidden || e.ctrlKey || e.metaKey || e.altKey) return; const k = e.key, st = 70 / cam.z, mv = { ArrowLeft: [-st, 0], ArrowRight: [st, 0], ArrowUp: [0, -st], ArrowDown: [0, st] }[k];
  if (mv) { e.preventDefault(); fly = null; cam.x += mv[0]; cam.y += mv[1]; dirty = true; }
  else if (k === 'r' || k === 'R') rotate(); else if (k === '+' || k === '-') { const m = mid(); zoomAt(m, k === '+' ? 1.2 : 1 / 1.2); } else if (k === 'f') fit();
  else if (k === 'Escape' && phase === 'mine' && V.sel) { setSel(null); dock(); } else if (k === 'Enter' && !e.target.closest('button') && phase === 'mine' && V.sel) $('ok').click(); });
function bagSheet() {
  const s = S(), start = {}; game.bag0.forEach((n, t) => { if (n) start[t] = n; });
  const inHand = phase === 'mine' ? game.drawn : -1, l = Object.keys(start).map(Number).sort((a, b) => s.bag[b] - s.bag[a]);
  sheet(`<h2>Pussissa ${s.total} laattaa</h2><p>${game.riverLeft ? `Ensin asetetaan vielä ${game.riverLeft} jokilaattaa. ` : ''}Luku on jäljellä olevien laattojen määrä. Himmeät ovat loppuneet, eli niiden varaan ei kannata enää suunnitella.</p><div class="bag" style="margin-top:14px">${l.map(t => `<div class="${s.bag[t] ? '' : 'z'}"><canvas width="160" height="160" data-t="${t}"></canvas><b>${s.bag[t]}</b></div>`).join('')}</div><div class="stack2"><button class="go" id="bx">Sulje</button></div>`);
  $('sheet').querySelectorAll('.bag canvas').forEach(c => c.getContext('2d').drawImage(ART.sprite(+c.dataset.t, 0, 160, s.hermit), 0, 0)); $('bx').onclick = closeSheet;
}
function menu() {
  sheet(`<h2>Valikko</h2><div class="list"><button class="alt" id="mFit">Näytä koko lauta</button><button class="alt" id="mPts">Pisteytys lyhyesti</button>${game.camp ? '<button class="alt" id="mGoal">Tavoitteet</button>' : ''}${canUndo() ? '<button class="alt" id="mUndo">Peru viime siirtoni</button>' : ''}${lesson || net || game.camp || game.pz ? '' : `<button class="alt" id="mCo">Valmentaja: ${game.coach ? 'päällä' : 'pois'}</button>`}${net ? `<button class="alt" id="mInv">Pelin koodi ${net.code}</button><button class="alt" id="mPush">${pushText()}</button>` : ''}<button class="alt" id="mSp">Vastustajien tahti: ${opt.fast ? 'nopea' : 'rauhallinen'}</button><button class="alt" id="mSn">Äänet: ${opt.sound ? 'päällä' : 'pois'}</button>${opt.sound ? `<label class="vol"><span>Taustaäänet</span><output id="mAv">${opt.tausta ? opt.tausta + ' %' : 'pois'}</output><input type="range" id="mAm" min="0" max="100" step="5" value="${opt.tausta}"></label>` : ''}<button class="alt" id="mHome">${lesson ? 'Alkuvalikko' : game.pz ? 'Pulmavalikkoon' : net ? 'Poistu pelistä' : 'Tallenna ja poistu'}</button>${lesson || net || game.over || game.pz ? '' : `<button class="alt" id="mDel">${game.camp ? 'Luovuta ottelu' : 'Poista peli'}</button>`}<button class="go" id="mX">Jatka</button></div>`);
  if ($('mUndo')) $('mUndo').onclick = undoMove; $('mFit').onclick = () => { closeSheet(); fit(); }; $('mPts').onclick = rules; $('mX').onclick = closeSheet;
  if ($('mCo')) $('mCo').onclick = () => { game.coach = opt.coach = !game.coach; keep(); saveGame(); if (game.coach && phase === 'mine') thinkAhead(); if (!game.coach) $('coach').hidden = phase !== 'over'; if (phase === 'mine') dock(); menu(); };
  $('mSp').onclick = () => { opt.fast = !opt.fast; keep(); menu(); }; $('mSn').onclick = () => { opt.sound = !opt.sound; keep(); audio(); ambience(); snd('laatta'); menu(); }; if ($('mAm')) $('mAm').oninput = e => { opt.tausta = +e.target.value; $('mAv').textContent = opt.tausta ? opt.tausta + ' %' : 'pois'; keep(); audio(); if (amb && amb.g && opt.tausta) amb.g.gain.setTargetAtTime(ambVol(), ac.currentTime, .06); else ambience(); }; $('mHome').onclick = net ? leaveAsk : home; if ($('mDel')) $('mDel').onclick = () => game.camp ? askQuit() : askDelete(dropSolo, menu); if ($('mGoal')) $('mGoal').onclick = goalSheet; if ($('mInv')) { $('mInv').onclick = invite; $('mPush').onclick = pushToggle; }
}
function rules() {
  sheet(`<h2>Pisteytys lyhyesti</h2><table><thead><tr><th>Alue</th><th>Valmis</th><th>Lopussa kesken</th></tr></thead><tbody><tr><td>Linnake, laatta</td><td>2 p</td><td>1 p</td></tr><tr><td>Linnake, vaakuna</td><td>+2 p</td><td>+1 p</td></tr><tr><td>Tie, laatta</td><td>1 p</td><td>1 p</td></tr><tr><td>Kirkko</td><td>9 p</td><td>1 p / laatta</td></tr><tr><td>Leikkipuisto</td><td>9 p</td><td>1 p / laatta</td></tr><tr><td>Pelto, valmis linnake</td><td>–</td><td>3 p</td></tr></tbody></table>
  <p style="margin-top:14px">Pisteet saa se, jolla on alueella eniten kulkijoita. Tasatilanteessa kaikki saavat täydet pisteet. Leikkipuistoon pääsee vain apostoli, ja apostolin saa kutsua pois vuorolla, jolla ei aseta kulkijaa.</p><p>Napauta mitä tahansa aluetta laudalla, niin näet sen omistajan ja koon.</p><div class="stack2"><button class="go" id="rx">Sulje</button></div>`); $('rx').onclick = closeSheet;
}
$('menuB').onclick = menu;

/* ---------- Nettipeli ----------
   Palvelin nostaa laatat ja tarkistaa siirrot. Selain toistaa samat siirrot omalla moottorillaan. */
const API = '/api/ruskamaa/';
const safe = t => String(t ?? '').replace(/[^\p{L}\p{N} _.-]/gu, '').slice(0, 14);
async function post(p, d) {
  let r; try { r = await fetch(API + p, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(d), signal: AbortSignal.timeout(12000) }); } catch { throw new Error('Ei yhteyttä palvelimeen'); }
  let j; try { j = await r.json(); } catch { throw new Error('Nettipeli ei ole nyt käytettävissä'); }
  if (!r.ok) throw new Error(j.m || 'Jokin meni vikaan'); return j;
}
async function act(a, d = {}) { const n = net; if (!n) return false; try { await post('teko', { ...d, code: n.code, token: n.token, a }); return true; } catch (e) { if (net === n) pill(e.message, 'gd', 3200); return false; } }
function waitText() {
  const t = S().turn; if (!net) return `${NAMES[t]} miettii…`;
  const p = net.room.players[t]; if (net.down) return 'Yhteys katkesi, yritän uudelleen…';
  if (t === me) return p.sub ? 'Tietokone pelaa puolestasi' : 'Lähetän siirtoa…';
  return p.bot || p.sub || p.left ? `${NAMES[t]} miettii… (tietokone)` : p.on ? `Vuorossa ${NAMES[t]}` : `${NAMES[t]} on poissa, odotetaan`;
}
function connect(code, token) {
  if (net) hangUp(); solo();
  net = { code, token, room: null, q: [], es: null, down: false, last: Date.now(), slow: false, dl: 0 }; mem.set('games', [{ code, token }, ...games().filter(g => g.code !== code)].slice(0, 12)); history.replaceState(history.state, '', '?peli=' + code); dial();
  sheet(`<h2>Yhdistän peliin ${code}…</h2><div class="stack2"><button class="alt" id="nx">Peru</button></div>`, false); $('nx').onclick = () => { hangUp(); home(); };
}
function dial() {
  const n = net; if (!n) return; clearTimeout(n.re); if (n.es) n.es.close(); n.last = Date.now();
  const es = n.es = new EventSource(`${API}virta?k=${n.code}&t=${n.token}${document.hidden ? '&h=1' : ''}`), n0 = (n.halt = false), on = (k, f) => es.addEventListener(k, e => { if (net !== n || n.es !== es) return; n.last = Date.now(); if (n.down) { n.down = false; if (game && !$('dock').hidden) dock(); } f(JSON.parse(e.data)); });
  on('pulssi', () => {}); on('tila', gotState); on('huone', gotRoom); on('siirto', gotMove); on('viesti', gotSay);
  on('korvattu', () => { n.halt = true; es.close(); clearTimeout(n.re); pill('Peli on auki toisessa ikkunassa', '', 6000); });
  on('loppu', d => { forget(n.code); hangUp(); home(); pill(d.m, 'gd', 4000); });
  es.onerror = () => { if (net !== n || n.es !== es) return; es.close(); n.down = true; if (game && phase === 'bot') dock(); clearTimeout(n.re); n.re = setTimeout(dial, 2500); };
}
function hangUp() { const n = net; if (!n) return; net = null; me = 0; clearTimeout(n.re); clearTimeout(n.slowT); if (n.es) n.es.close(); run++; game = null; history.replaceState(history.state, '', location.pathname); document.title = 'Ruskamaa'; }
const games = () => mem.get('games', []), forget = c => mem.set('games', games().filter(g => g.code !== c)), due = ms => { net.dl = ms == null ? 0 : Date.now() + ms; };
function setRoom(r) { net.room = r; due(r.jaa); net.clk = r.k; r.players.forEach(p => p.name = safe(p.name)); NAMES = r.players.map((p, i) => i === me ? 'Sinä' : p.name); }
const VER = 5;
function gotState(d) {
  if (d.room.ver > VER) { let n = 0; try { n = +sessionStorage.getItem('uusin') || 0; if (n < d.room.ver) sessionStorage.setItem('uusin', d.room.ver); } catch { n = 1e9; } if (n < d.room.ver) return location.reload(); }
  me = d.me; setRoom(d.room); if (opt.push && !net.pushed) { net.pushed = 1; syncPush(); }
  if (!d.game) { game = null; return lobby(); }
  const g = d.game, same = game && net.gid === g.gid && !lesson, miss = same ? g.log.length - game.log.length : -1;
  if (same && miss >= 0 && miss <= g.cfg.np) { // jatka siitä mihin jäätiin
    net.q = []; for (let i = game.log.length; i < g.log.length; i++) net.q.push({ gid: g.gid, i, m: g.log[i], d: g.feed[i + 1] });
    hud(); if (miss) return pump(); if (phase === 'busy' || phase === 'bot') { if (net.pump !== run) turn(); } return;
  }
  net.gid = g.gid; net.q = []; lesson = null; reviews = []; game = X.Game.load({ cfg: { ...g.cfg, feed: g.feed }, log: g.log }); game.coach = false; game.lv = []; enter();
}
function gotRoom(r) { setRoom(r); if (!r.started) return lobby(); if (!game) return; hud(); if (!$('dock').hidden && phase !== 'over') dock(); if (phase === 'over' && game.shown && !$('veil').hidden && $('eBoard')) endSheet(); }
function gotMove(d) { if (!game || d.gid !== net.gid) return; due(d.jaa); net.clk = d.k; net.q.push(d); pump(); }
async function pump() {
  if (!net || net.pump === run) return; const n = net, id = n.pump = run;
  while (net === n && id === run && n.q.length) {
    const { i, m: [r, x, y, seg, h, recall], d, auto } = n.q.shift(), who = S().turn; if (i < game.log.length) continue; if (i > game.log.length) { n.pump = -1; return dial(); }
    game.cfg.feed[i + 1] = d; phase = 'busy'; V.sel = null; V.slots = null; V.ghosts = null; V.pulse = false; V.fits = null; $('picks').hidden = true;
    await play({ r, x, y, seg, h: !!h, recall: !!recall }, id); if (id !== run) return; hud();
    if (auto) pill(who === me ? 'Aikasi loppui, tietokone siirsi puolestasi' : `Pelaajan ${NAMES[who]} aika loppui, tietokone siirsi`, '', 3600);
  }
  if (net !== n || id !== run) return; n.pump = -1; n.slow = false; clearTimeout(n.slowT); n.slowT = setTimeout(() => { if (net === n) { n.slow = true; if (phase === 'bot') dock(); } }, 121e3); turn();
}
async function netCommit(mv) {
  const id = run, i = game.log.length; phase = 'busy'; V.pulse = false; $('ok').disabled = true; $('picks').hidden = true; $('say').textContent = 'Lähetän siirtoa…';
  if (!await act('siirto', { gid: net.gid, i, m: { r: mv.r, x: mv.x, y: mv.y, seg: mv.seg, h: mv.h, recall: mv.recall } }) && id === run && net && phase === 'busy' && game.log.length === i && net.pump !== run) { phase = 'mine'; setSlots(); dock(); }
}
function lobby() {
  const r = net.room, host = r.players[me].host, n = r.players.length; run++; phase = 'lobby'; game = null; $('home').hidden = false; $('hud').hidden = $('dock').hidden = $('coach').hidden = true;
  const at = $('veil').hidden ? 0 : $('sheet').scrollTop, tg = (k, t, d) => `<button class="tog slim" aria-pressed="${!!r.cfg[k]}" data-k="${k}" ${host ? '' : 'disabled'}><span><b>${t}</b>${d ? `<small>${d}</small>` : ''}</span><i></i></button>`;
  const html = `<h2>Peli kaverien kanssa</h2><div class="code"><span>Koodi</span><b>${r.code}</b></div><button class="go" id="lInv" style="width:100%">Kutsu kaverit</button>
  <h3>Pelaajat ${n}/5</h3><div class="ppl">${r.players.map((p, i) => `<div class="${p.on ? '' : 'off'}"><canvas width="84" height="99"></canvas><span><b>${p.name}${i === me ? ' (sinä)' : ''}</b><small>${p.bot ? 'Tietokone' : !p.on ? 'Ei yhteyttä' : p.host ? 'Järjestäjä' : 'Mukana'}</small></span>${host && p.bot ? `<button class="alt" data-lv="${i}" aria-label="Vaihda pelaajan ${p.name} tasoa">${LEVELS[p.lv]}</button>` : ''}${host && i !== me ? `<button class="x" data-rm="${i}" aria-label="Poista ${p.name}"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg></button>` : ''}</div>`).join('')}</div>
  ${host && n < 5 ? '<button class="alt" id="lBot" style="width:100%;margin-top:9px">Lisää tietokone</button>' : ''}
  <h3>Pelin asetukset</h3>${tg('river', 'Joki') + tg('hermit', 'Apostoli') + tg('farm', 'Talonpojat') + tg('short', 'Lyhyt peli') + tg('aito', 'Vain aidot laatat', 'Sama laattavalikoima kuin alkuperäisessä lautapelissä.')}
  <button class="tog slim" aria-pressed="${!!r.cfg.time}" id="lTime" ${host ? '' : 'disabled'}><span><b>Ajastettu</b><small>${r.cfg.inc ? 'Jokaisella on oma kello, joka käy vain omalla vuorolla. Kun aika loppuu, tietokone siirtää puolestasi.' : r.cfg.time ? 'Kun aika loppuu, tietokone siirtää puolestasi.' : 'Miettimisaikaa ei ole rajattu.'}</small></span><i></i></button>
  ${r.cfg.time ? `<label class="pick">Aika<select id="lSel" ${host ? '' : 'disabled'}><optgroup label="Aikaa siirtoon">${TIMES.map(([v, t]) => `<option value="${v}" ${v === r.cfg.time && !r.cfg.inc ? 'selected' : ''}>${t}</option>`).join('')}</optgroup><optgroup label="Shakkikello">${BANKS.map(([v, t]) => `<option value="${v}" ${v === `${r.cfg.time}+${r.cfg.inc}` ? 'selected' : ''}>${t}</option>`).join('')}</optgroup></select></label>` : ''}
  <button class="alt" id="lPush" style="width:100%;margin-top:12px">${pushText()}</button>
  <div class="stack2">${host ? `<button class="go" id="lGo" ${n < 2 ? 'disabled' : ''}>${n < 2 ? 'Odotetaan kavereita' : `Aloita ${n} pelaajalla`}</button>` : '<p class="tip">Järjestäjä aloittaa pelin, kun kaikki ovat mukana.</p>'}<button class="alt" id="lX">Poistu</button></div>`;
  if (!$('veil').hidden && $('sheet')._lobby === html && $('lX')) return; sheet(html, false); $('sheet')._lobby = html;
  const q = $('sheet'); q.scrollTop = at; q.querySelectorAll('.ppl canvas').forEach((c, p) => ART.folk(c.getContext('2d'), 42, 48, 80, p, { flat: 1 }));
  $('lPush').onclick = pushToggle; $('lTime').onclick = () => act('asetus', { k: 'time', v: r.cfg.time ? 0 : opt.lastTime || 60 }); if ($('lSel')) $('lSel').onchange = e => { opt.lastTime = e.target.value.includes('+') ? e.target.value : +e.target.value; keep(); act('asetus', { k: 'time', v: opt.lastTime }); };
  $('lInv').onclick = invite; $('lX').onclick = leave; if ($('lBot')) $('lBot').onclick = () => act('botti'); if ($('lGo')) $('lGo').onclick = () => { snd('laatta'); act('aloita'); };
  q.querySelectorAll('[data-k]').forEach(b => b.onclick = () => act('asetus', { k: b.dataset.k, v: !r.cfg[b.dataset.k] })); q.querySelectorAll('[data-lv]').forEach(b => b.onclick = () => act('taso', { i: +b.dataset.lv }));
  q.querySelectorAll('[data-rm]').forEach(b => b.onclick = () => act('poista', { i: +b.dataset.rm, name: r.players[+b.dataset.rm].name }));
}
async function invite() {
  const url = location.origin + location.pathname + '?peli=' + net.code, text = tr(`Tule pelaamaan Ruskamaata! Koodi ${net.code}`);
  try { if (navigator.share) return await navigator.share({ title: 'Ruskamaa', text, url }); await navigator.clipboard.writeText(url); pill('Linkki kopioitu'); } catch (e) { if (e.name !== 'AbortError') pill('Koodi on ' + net.code, '', 5000); }
}
async function leave() { const n = net; await act('poistu'); if (net === n) { forget(n.code); hangUp(); } home(); }
/* Keskeneräisen pelin poisto: vain kun vastassa on pelkkiä tietokoneita */
const onlyBots = () => !!net && net.room.players.every((p, i) => i === me || p.bot || p.left);
function askDelete(yes, back = closeSheet) {
  sheet(`<h2>Poistetaanko peli?</h2><p>Keskeneräinen peli häviää pysyvästi, eikä sitä voi palauttaa.</p><div class="stack2"><button class="go" id="dY">Poista peli</button><button class="alt" id="dN">Säilytä</button></div>`);
  $('dN').onclick = back; $('dY').onclick = async () => { $('dY').disabled = true; if (await yes() === false) $('dY') && ($('dY').disabled = false); };
}
const X_ICON = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>';
function dropSolo() { mem.set('game', null); game = null; home(); pill('Peli poistettu'); }
async function dropNet(c) {
  const d = games().find(g => g.code === c); if (!d) return;
  try { await post('teko', { code: d.code, token: d.token, a: 'poistu' }); } catch (e) { if (/yhteyttä|käytettävissä/.test(e.message)) { pill(e.message, 'gd', 3200); return false; } } // muu virhe: peliä ei enää ole
  forget(c); closeSheet(); netButtons(); pill('Peli poistettu');
}
function savedSolo() { // tallennettu yksinpeli alkuvalikossa
  const d = mem.get('game', null); $('resume').hidden = !d;
  $('sSolo').innerHTML = d ? `<div class="mrow"><button class="mine" data-go><b>Kesken oleva peli</b><small>${d.cfg.np} pelaajaa, ${d.log.length} siirtoa pelattu</small></button><button class="x" data-del aria-label="Poista kesken oleva peli">${X_ICON}</button></div>` : '';
}
$('sSolo').onclick = e => { const b = e.target.closest('button'); if (!b) return; if ('del' in b.dataset) askDelete(dropSolo); else { const d = mem.get('game', null); if (d) loadGame(d); } };
function leaveAsk() {
  if (game && game.over) return leave();
  if (onlyBots()) {
    sheet(`<h2>Poistutaanko pelistä?</h2><p>Alkuvalikosta pääset takaisin tähän peliin milloin vain. Vastassa on vain tietokoneita, joten voit myös poistaa pelin.</p><div class="stack2"><button class="go" id="qS">Jatka pelaamista</button><button class="alt" id="qP">Alkuvalikkoon, jatkan myöhemmin</button><button class="alt" id="qL">Poista peli</button></div>`);
    $('qS').onclick = closeSheet; $('qP').onclick = () => { hangUp(); home(); }; $('qL').onclick = () => askDelete(leave, leaveAsk); return;
  }
  sheet(`<h2>Poistutaanko pelistä?</h2><p>Alkuvalikosta pääset takaisin tähän peliin milloin vain. Jos luovutat, tietokone pelaa pelisi loppuun.</p><div class="stack2"><button class="go" id="qS">Jatka pelaamista</button><button class="alt" id="qP">Alkuvalikkoon, jatkan myöhemmin</button><button class="alt" id="qL">Luovuta ja poistu</button></div>`);
  $('qS').onclick = closeSheet; $('qP').onclick = () => { hangUp(); home(); }; $('qL').onclick = leave;
}
function nameSheet(code) { // code = null: uusi peli, '' = kysy koodi
  const make = code === null;
  sheet(`<h2>${make ? 'Uusi nettipeli' : 'Liity peliin'}</h2><form id="nf">${make ? '' : `<label>Pelin koodi<input id="nc" value="${safe(code).slice(0, 4)}" maxlength="4" autocapitalize="characters" autocomplete="off" autocorrect="off" spellcheck="false"></label>`}<label>Nimesi<input id="nn" value="${safe(mem.get('name', ''))}" maxlength="12" autocomplete="nickname" autocorrect="off" spellcheck="false"></label><p class="gd" id="ne" role="alert"></p><div class="stack2"><button class="go">${make ? 'Luo peli' : 'Liity'}</button><button type="button" class="alt" id="nb">Peru</button></div></form>`);
  $('nb').onclick = closeSheet; const f = make || code ? $('nn') : $('nc'); f.focus({ preventScroll: true });
  $('nf').onsubmit = async e => {
    e.preventDefault(); const name = $('nn').value.trim(), c = make ? '' : $('nc').value.trim().toUpperCase(), b = $('nf').querySelector('.go'); if (!name) { $('ne').textContent = 'Kirjoita nimesi'; return $('nn').focus(); }
    b.disabled = true; mem.set('name', name);
    try { const d = await post(make ? 'uusi' : 'liity', make ? { name, river: opt.river, hermit: opt.hermit, farm: opt.farm, short: opt.short, aito: opt.aito, time: 0 } : { name, code: c }); document.activeElement.blur(); connect(d.code, d.token); } catch (x) { if ($('ne')) $('ne').textContent = x.message; b.disabled = false; }
  };
}
async function netButtons() { // omat kesken olevat pelit
  const el = $('nList'), g = games(); if (!g.length) { mineNow = 0; playSub(); return el.innerHTML = ''; }
  const line = (c, a, b, hot, del) => `<div class="mrow"><button class="mine${hot ? ' hot' : ''}" data-c="${c}"><b>${a}</b><small>${b}</small></button>${del ? `<button class="x" data-del="${c}" aria-label="Poista peli ${c}">${X_ICON}</button>` : ''}</div>`;
  if (!el.children.length) el.innerHTML = g.map(z => line(safe(z.code), 'Peli ' + safe(z.code), 'Haen tilannetta…')).join('');
  let r; try { r = (await post('omat', { g })).g; } catch { return el.innerHTML = g.map(z => line(safe(z.code), 'Peli ' + safe(z.code), 'Ei yhteyttä')).join(''); }
  mineNow = r.filter(z => z && z.oma && !z.ohi).length; playSub(); if (net) return; const gone = g.filter((z, i) => !r[i]).map(z => z.code); if (gone.length) mem.set('games', games().filter(z => !gone.includes(z.code)));
  const nm = t => String(t).replace(/[^\p{L}\p{N} _.,-]/gu, '');
  el.innerHTML = r.filter(Boolean).sort((x, y) => (y.oma - x.oma) || (x.ohi - y.ohi)).map(z => line(safe(z.code), nm(z.muut) || 'Peli ' + safe(z.code), z.ohi ? 'Päättynyt, katso tulokset' : !z.alkanut ? 'Odottaa aloitusta' : (z.oma ? 'Sinun vuorosi' : `Vuorossa ${nm(z.vuoro)}`) + (z.jaa != null ? `, aikaa ${left(z.jaa)}` : ''), z.oma, z.poistettava)).join('');
}
const openGame = c => { const d = games().find(g => g.code === c); if (d) connect(d.code, d.token); return !!d; };
$('nList').onclick = e => { const b = e.target.closest('button'); if (b) b.dataset.del ? askDelete(() => dropNet(b.dataset.del)) : openGame(b.dataset.c); };
$('nNew').onclick = () => nameSheet(null); $('nJoin').onclick = () => nameSheet('');
function netBoot() {
  const old = mem.get('net', null); if (old && old.code) { mem.set('games', [old, ...games().filter(g => g.code !== old.code)]); mem.set('net', null); }
  const u = new URLSearchParams(location.search), c = (u.get('peli') || '').toUpperCase(), t = u.get('avain'), tuo = u.get('tuo'); if (tuo) { history.replaceState(history.state, '', location.pathname); bringSheet(tuo); } if (!c) return netButtons();
  if (openGame(c)) return; if (t) { const used = mem.get('used', []); if (!used.includes(t)) { mem.set('used', [t, ...used].slice(0, 20)); return connect(c, t); } history.replaceState(history.state, '', location.pathname); return netButtons(); }
  netButtons(); nameSheet(c);
}

/* ---------- Puzzlet ---------- */
const PZ = PUZZLE, pzMem = () => ({ r: 800, n: 0, ok: 0, solved: {}, best: 0, fast: 0, day: { last: '', str: 0, max: 0, done: {} }, ...mem.get('pz', {}) }), pzSave = d => mem.set('pz', d);
let pz = null, pool = null, today = null;
const getPool = async () => pool = pool || (await (await fetch('puzzlet.json?v=1')).json());
async function getDay(d) { const r = await fetch(`${API}paiva${d ? '?d=' + d : ''}`, { signal: AbortSignal.timeout(9000) }); if (!r.ok) throw 0; const j = await r.json(); if (!d) today = j; return j; }
const dayBefore = d => new Date(Date.parse(d + 'T12:00:00Z') - 864e5).toISOString().slice(0, 10), nice = d => { return new Date(d + 'T12:00:00Z').toLocaleDateString(LANG === 'en' ? navigator.languages?.find(l => /^en/i.test(l)) || 'en-GB' : LANG, { day: 'numeric', month: 'numeric', timeZone: 'UTC' }); };
const streak = t => { const d = pzMem().day; return d.last === t || d.last === dayBefore(t) ? d.str : 0; };
const aim = z => ['', 'Voita yhdellä siirrolla', 'Varmista voitto', 'Voita kahdella siirrolla'][z.L];
function miniBoard(cv, z) { // tilanne pienoiskuvana
  const g = X.Game.load({ cfg: z.c, log: z.l }), s = g.S, [a, b, c, d] = bounds(s), w = cv.width, h = cv.height, q = Math.min(w / (c - a + .4), h / (d - b + .4), 130), x = cv.getContext('2d'), ox = (w - (c - a) * q) / 2, oy = (h - (d - b) * q) / 2; x.clearRect(0, 0, w, h);
  for (let i = 0; i < s.nc; i++) { const e = s.cells[i]; x.drawImage(ART.sprite(e.t, e.r, 112, s.hermit), ox + (e.x - a) * q, oy + (e.y - b) * q, q + .5, q + .5); }
  for (let i = 0; i < s.nc; i++) { const e = s.cells[i]; if (!e.pc) continue; const p = spotOf(e, e.pc.seg); ART.folk(x, ox + (p[0] - a) * q, oy + (p[1] - b) * q, q * .42, e.pc.p, { lie: T[e.t].segs[e.pc.seg].k === F, herm: e.pc.h }); }
}
function pzHome() {
  FOLKS[1] = RED; const d = pzMem(); $('zR').textContent = d.r; $('zRs').textContent = d.n ? `${d.ok}/${d.n} oikein ensimmäisellä yrityksellä` : 'Taso mukautuu osaamiseesi'; $('zB').textContent = d.best ? `Ennätys ${d.best}` : 'Yksi virhe lopettaa putken'; $('zF').textContent = d.fast ? `Ennätys ${d.fast}` : 'Viisi minuuttia, kolme virhettä';
  $('zT').innerHTML = Object.entries(PZ.THEMES).map(([k, n]) => `<button data-t="${k}">${n}</button>`).join(''); getPool().catch(() => 0); dayCard();
}
function tillNew() { const [h, m] = new Date().toLocaleTimeString('fi-FI', { timeZone: 'Europe/Helsinki', hour: '2-digit', minute: '2-digit', hour12: false }).split(/\D/).map(Number), k = 1440 - (h % 24) * 60 - m; return k >= 60 ? `${Math.floor(k / 60)} t ${k % 60} min` : `${k} min`; }
async function dayCard() {
  const paint = () => {
    const t = today.tanaan, d = pzMem().day, z = today.z, done = d.done[t], s = streak(t); $('zWeek').hidden = false; $('zDt').textContent = nice(t); $('zDs').textContent = !z ? 'Pulmaa lasketaan vielä. Kokeile hetken päästä uudelleen.' : done ? `Ratkaistu! Uusi pulma ${tillNew()} päästä.` : aim(z); $('zDgo').disabled = !z; $('zDgo').textContent = done ? 'Katso uudelleen' : 'Ratkaise'; $('zDgo').className = done ? 'alt' : 'go';
    $('zStr').innerHTML = !s ? '' : `<b>${s}</b><span>${s === 1 ? 'päivä' : 'päivää'} putkeen</span>`; $('zStr').classList.toggle('on', !!done);
    $('zWeek').innerHTML = [6, 5, 4, 3, 2, 1, 0].map(n => { let q = t; for (let i = 0; i < n; i++) q = dayBefore(q); return `<button data-d="${q}" ${today.paivat.includes(q) ? '' : 'disabled'} class="${d.done[q] ? 'on' : ''}${n ? '' : ' now'}" aria-label="${nice(q)}${d.done[q] ? ', ratkaistu' : ''}"><small>${['su', 'ma', 'ti', 'ke', 'to', 'pe', 'la'][new Date(q + 'T12:00:00Z').getUTCDay()]}</small><i>${d.done[q] ? '✓' : +q.slice(8)}</i></button>`; }).join(''); if (z) miniBoard($('zMini'), z);
  };
  if (today) paint(); try { await getDay(); if ($('home').dataset.v === 'puzzlet') paint(); } catch { if (!today) $('zDs').textContent = 'Päivän pulmaa ei saatu haettua. Tarkista yhteys.'; }
}
$('zDgo').onclick = () => today && today.z && pzStart(today.z, { mode: 'paiva', date: today.tanaan });
$('zWeek').onclick = async e => { const b = e.target.closest('button'); if (!b || b.disabled) return; const d = b.dataset.d; if (today && d === today.tanaan) return $('zDgo').click(); try { const j = await getDay(d); j.z ? pzStart(j.z, { mode: 'paiva', date: d }) : pill('Tätä pulmaa ei ole'); } catch { pill('Ei yhteyttä palvelimeen', 'gd'); } };
$('zGo').onclick = () => pzNext({ mode: 'luokitus' }); $('zRun').onclick = () => pzRun('putki'); $('zFast').onclick = () => pzRun('pika'); $('zT').onclick = e => { const t = e.target.dataset.t; if (t) pzNext({ mode: 'teema', th: t }); }; $('zLes').onclick = lessonsSheet;
function pzRun(mode) { pzNext({ mode, got: 0, miss: 0, used: {}, end: mode === 'pika' ? Date.now() + 3e5 : 0 }); }
async function pzNext(ctx) {
  let l; try { l = await getPool(); } catch { return pill('Pulmia ei saatu haettua. Tarkista yhteys.', 'gd', 3500); }
  const d = pzMem(), used = ctx.used, want = used ? 480 + ctx.got * (ctx.mode === 'pika' ? 42 : 55) : d.r; if (ctx.th) l = l.filter(z => z.th === ctx.th);
  let c = l.filter(z => used ? !used[z.id] : !d.solved[z.id]); if (!c.length) { if (used) return pzRunEnd(ctx); for (const z of l) delete d.solved[z.id]; pzSave(d); c = l; pill('Olet ratkaissut nämä kaikki! Aloitetaan alusta.', '', 3500); }
  c = c.slice().sort((a, b) => Math.abs(a.r - want) - Math.abs(b.r - want)).slice(0, used ? 7 : 5); const z = c[Math.floor(Math.random() * c.length)]; if (used) used[z.id] = 1; pzStart(z, ctx);
}
function pzStart(z, ctx) { solo(); lesson = null; reviews = []; pz = { z, ctx, step: 0, miss: 0, hint: 0, rated: false }; pzLoad(); }
function pzLoad() { const z = pz.z; game = X.Game.load({ cfg: z.c, log: z.l }); game.pz = true; game.lv = [2]; game.coach = false; NAMES = ['Sinä', 'Vastustaja']; pz.step = 0; enter(); }
function pzBar() {
  const b = $('pzBar'), z = pz.z, f = PZ.finalOf(S()), c = pz.ctx, q = Array.from(game.deck), n = 3 - c.miss; b.hidden = phase !== 'mine'; if (b.hidden) return;
  const head = c.mode === 'putki' ? `Putkessa ${c.got}` : c.mode === 'pika' ? `<span id="zClk">${left(c.end - Date.now())}</span>, oikein ${c.got}, yrityksiä ${n}` : c.mode === 'paiva' ? `Päivän pulma ${nice(c.date)}` : `Vaikeus ${z.r}`;
  if (put(b, `<div><small>${head}</small><b>${pz.step ? 'Viimeistele voitto' : aim(z)}</b><span>Jos peli loppuisi nyt: <strong>${f[0]}–${f[1]}</strong></span></div>${q.length ? `<div class="nx"><small>Seuraavaksi</small><div>${q.map((t, i) => `<figure><canvas width="112" height="112"></canvas><figcaption>${i % 2 ? 'Sinä' : 'Vastustaja'}</figcaption></figure>`).join('')}</div></div>` : ''}`)) b.querySelectorAll('canvas').forEach((k, i) => k.getContext('2d').drawImage(ART.sprite(q[i], 0, 112, S().hermit), 0, 0));
}
const pzTools = my => !my ? '' : `${pz.ctx.used ? '' : `<button id="zHint">Vihje${pz.hint ? ` ${pz.hint}/2` : ''}</button>`}<button id="zRul">Pisteytys</button>${pz.miss && !pz.ctx.used ? '<button id="zSol">Ratkaisu</button>' : ''}`;
const unpack = a => ({ r: a[0], x: a[1], y: a[2], seg: a[3], h: !!a[4], recall: !!a[5] });
function pzWinner() { // oikea siirto nykyisessä vaiheessa
  if (!pz.step) return { t: game.drawn, ...unpack(pz.z.w[0]) };
  let best = null; PZ.each(S(), game.drawn, 0, m => { const d = PZ.diff(S()); if (!best || d > best.d) best = { ...m, d }; }); return best;
}
function pzHint() {
  if (phase !== 'mine') return; pz.hint = Math.min(2, pz.hint + 1);
  if (pz.hint === 1) { pill({ kaappaus: 'Yhdistä kulkijasi vastustajan alueeseen.', linnake: 'Katso, minkä linnakkeen voit saada valmiiksi.', tie: 'Tie ratkaisee.', pelto: 'Laske, kenelle pellot tuottavat lopussa.', kirkko: 'Katso kirkkoja, leikkipuistoja ja apostolia.', torjunta: 'Tärkeintä on, mitä vastustaja menettää.' }[pz.z.th], '', 4500); return dock(); }
  const w = pzWinner(), o = V.slots.filter(s => s.x !== w.x || s.y !== w.y).sort(() => Math.random() - .5).slice(0, 2); V.marks = [w, ...o]; setSel(null); setSlots(V.marks); dock(); focus(V.marks); pill(o.length ? 'Oikea paikka on yksi oransseista' : 'Oikea paikka on oranssi', '', 3000);
}
async function pzTally(id) { // loppulaskenta näkyviin
  for (const e of game.final || []) { if (!e.win.length || !e.pts) continue; const c = V.S.grid[e.f.ps[0].key], t0 = performance.now(); anims.push({ f: e.f, t0, d: 700 }); e.win.forEach((w, i) => anims.push({ text: '+' + e.pts, x: c.x + .5 + i * .7, y: c.y + .4, col: FOLKS[w].hi, t0, d: 1000 })); await wait(140); if (id !== run) return; }
  await wait(450); if (id !== run) return; game.shown = true; hud();
}
async function pzCommit(mv) {
  const id = run, z = pz.z, wi = pz.step ? 0 : z.w.findIndex(a => PZ.same(a, mv)), th = PZ.theme(S(), { ...mv, t: game.drawn }); let ans = false;
  phase = 'busy'; V.sel = null; V.slots = null; V.ghosts = null; V.marks = null; V.pulse = false; $('ok').disabled = true; $('picks').hidden = $('tools').hidden = $('pzBar').hidden = true; $('say').textContent = ''; $('acts').style.visibility = 'hidden';
  await play(mv, id); if (id !== run) return; hud();
  if (!game.over && S().turn !== 0) { // vastustajan paras vastaus
    $('say').textContent = 'Vastustaja vastaa…'; await wait(300); if (id !== run) return; let a = wi >= 0 && z.re[wi]; if (a) a = unpack(a); else { const b = PZ.reply(S(), [game.drawn, ...game.deck]); a = b && b.m; }
    if (a) { await play(a, id); if (id !== run) return; hud(); ans = true; }
  }
  if (!game.over && wi >= 0 && !pz.step) { pz.step = 1; pill('Oikein! Vielä yksi siirto.', 'ga', 2200); snd('oikein'); return mine(); }
  if (game.over) { await pzTally(id); if (id !== run) return; }
  const sc = game.over ? S().score : PZ.finalOf(S()); pzResult(game.over && sc[0] > sc[1], sc, th, ans);
}
function pzRate(good) { // luokitus muuttuu vain ensimmäisestä yrityksestä
  const d = pzMem(), z = pz.z, c = pz.ctx, q = d.day; let txt = '';
  if (!pz.rated && (c.mode === 'luokitus' || c.mode === 'teema')) { d.n++; if (good && !pz.hint) d.ok++; const e = 1 / (1 + 10 ** ((z.r - d.r) / 400)), k = d.n < 15 ? 48 : 24, dl = good ? (pz.hint ? 0 : Math.round(k * (1 - e))) : -Math.round(k * e), old = d.r; d.r = Math.max(200, d.r + dl); txt = `Luokitus ${d.r} (${d.r >= old ? '+' : '−'}${Math.abs(d.r - old)})`; }
  pz.rated = true;
  if (good && c.mode !== 'paiva') d.solved[z.id] = 1;
  if (good && c.mode === 'paiva' && !pz.shown && !q.done[c.date]) {
    q.done[c.date] = 1; for (const k of Object.keys(q.done).sort().slice(0, -60)) delete q.done[k]; txt = 'Ratkaistu!';
    if (today && c.date === today.tanaan) { q.str = q.last === dayBefore(c.date) ? q.str + 1 : 1; q.last = c.date; q.max = Math.max(q.max, q.str); txt = `Putki: ${q.str} ${q.str === 1 ? 'päivä' : 'päivää'}`; }
  }
  pzSave(d); return txt;
}
const pzWhy = (th, now) => [th.me > 0 && (now ? `tuo sinulle ${th.me} p` : `toi sinulle ${th.me} p`), th.opp < 0 && (now ? `vie vastustajalta ${-th.opp} p` : `vei vastustajalta ${-th.opp} p`)].filter(Boolean).join(' ja ');
function pzResult(good, sc, th, ans) {
  const c = pz.ctx, z = pz.z, txt = pzRate(good), el = $('coach'), why = pz.step ? '' : pzWhy(th); phase = 'review'; $('play').hidden = $('tools').hidden = $('pzBar').hidden = true; snd(good ? 'oikein' : 'vaarin'); navigator.vibrate?.(good ? 60 : [50, 50, 50]);
  if (c.used) { if (good) c.got++; else c.miss++; } if (!good) pz.miss++; const dead = c.used && (c.mode === 'putki' ? !good : c.miss >= 3 || Date.now() > c.end), b = (a, t, k) => `<button class="${k}" data-a="${a}">${t}</button>`;
  el.hidden = false; el.innerHTML = `<h3>${good ? 'Oikein!' : game.over && sc[0] === sc[1] ? 'Tasapeli ei riitä' : 'Ei aivan'}<span class="${good ? 'ga' : 'gd'}">${sc[0]}–${sc[1]}</span></h3><p>${good ? `${why ? `Siirtosi ${why}. ` : ''}${ans && z.L === 2 ? 'Vastustajan paras vastauskaan ei auttanut. ' : ''}Teema: <b>${PZ.THEMES[z.th]}</b>` : game.over ? `${ans ? 'Vastustaja vastasi parhaalla siirrollaan. ' : ''}Loppulaskennassa voitto jäi saamatta.` : 'Vastustajan vastauksen jälkeen et voi enää varmistaa voittoa.'}</p>${txt ? `<p class="why">${txt}</p>` : ''}
  <div class="row">${dead ? b('sol', 'Ratkaisu', 'alt') + b('end', 'Tulos', 'go') : c.used ? b('next', 'Seuraava', 'go') : good ? b('home', 'Pulmat', 'alt') + b(c.mode === 'paiva' ? 'more' : 'next', c.mode === 'paiva' ? 'Lisää pulmia' : 'Seuraava', 'go') : b('sol', 'Ratkaisu', 'alt') + b('again', 'Yritä uudelleen', 'go')}</div>`;
  if (good && c.mode === 'paiva' && !pz.shown) { const s = document.createElement('button'); s.className = 'alt'; s.textContent = 'Jaa tulos'; s.onclick = async e => { e.stopPropagation(); const n = pz.miss + 1, q = streak(c.date), text = `${tr(`Ruskamaan päivän pulma ${nice(c.date)}`)}\n${n <= 6 ? '🟥'.repeat(n - 1) + '🟩' : `${n} × 🟥🟩`}${pz.hint ? ' 💡' : ''}${q > 1 ? `\n🔥 ${tr(`${q} päivää putkeen`)}` : ''}`, url = location.origin + location.pathname; try { if (navigator.share) return await navigator.share({ text, url }); await navigator.clipboard.writeText(text + '\n' + url); pill('Tulos kopioitu'); } catch (x) { if (x.name !== 'AbortError') pill('Jakaminen ei onnistunut'); } }; el.querySelector('.row').prepend(s); }
  if (dead && good) el.querySelector('[data-a=sol]').remove(); pzAct(el, c); fit(); if (good) { if (c.mode === 'paiva' && txt) confetti(); achCheck(2600); }
}
function pzAct(el, c) { el.onclick = e => { const a = e.target.dataset.a; if (!a) return; el.onclick = null; ({ again: pzLoad, sol: pzSolve, home, more: () => pzNext({ mode: 'luokitus' }), next: () => pzNext(c), end: () => pzRunEnd(c) })[a](); }; }
function pzSolve() { // näytä ratkaisu laudalla
  pz.shown = true; pzLoad(); const id = run, z = pz.z, c = pz.ctx, m = pzWinner(), th = PZ.theme(S(), m), why = pzWhy(th, 1), el = $('coach'); phase = 'review'; V.slots = null; V.ghosts = [{ ...m, col: '#a9d35f', tag: 'Ratkaisu' }]; $('play').hidden = $('tools').hidden = $('pzBar').hidden = true; dirty = true;
  el.hidden = false; el.innerHTML = `<h3>Ratkaisu</h3><p>${m.seg < 0 ? (m.recall ? 'Laatta tähän, ja apostoli kutsutaan takaisin.' : 'Laatta tähän ilman kulkijaa.') : `Laatta tähän ja ${m.h ? 'apostoli' : 'kulkija'} alueelle: ${SPOT[T[m.t].segs[m.seg].k].toLowerCase()}.`}${why ? ` Siirto ${why}.` : ''}${z.L > 1 ? ' Mikään vastustajan vastaus ei enää estä voittoasi.' : ''}</p><div class="row">${c.used ? '<button class="go" data-a="end">Tulos</button>' : `<button class="alt" data-a="again">Kokeile itse</button><button class="go" data-a="${c.mode === 'paiva' ? 'home">Pulmat' : 'next">Seuraava'}</button>`}</div>`;
  pzAct(el, c); requestAnimationFrame(() => id === run && focus([m]));
}
function pzRunEnd(c) {
  if (c.ended) return; c.ended = true; const d = pzMem(), k = c.mode === 'putki' ? 'best' : 'fast', rec = c.got > d[k]; if (rec) { d[k] = c.got; pzSave(d); } run++; phase = 'review';
  sheet(`<h2>${rec ? 'Uusi ennätys!' : c.mode === 'putki' ? 'Putki katkesi' : Date.now() > c.end ? 'Aika loppui' : 'Kolme virhettä'}</h2><p><span class="big">${c.got}</span> oikein.${rec ? '' : ` Ennätyksesi on ${d[k]}.`}</p><div class="stack2"><button class="go" id="rA">Uusi yritys</button><button class="alt" id="rH">Pulmat</button></div>`, false); snd(rec ? 'voitto' : 'havio'); $('rA').onclick = () => { closeSheet(); pzRun(c.mode); }; $('rH').onclick = home;
}
setInterval(() => { const e = $('zClk'); if (!e || !pz || !game || !game.pz || pz.ctx.mode !== 'pika' || !$('home').hidden || pz.ctx.ended) return; const ms = pz.ctx.end - Date.now(); e.textContent = left(ms); if (ms <= 0 && phase === 'mine') pzRunEnd(pz.ctx); }, 250);

/* ---------- Tilastot ja saavutukset ---------- */
const stats = () => ({ g: 0, w: 0, hi: 0, city: 0, road: 0, field: 0, full: 0, doused: 0, ...mem.get('st', {}) });
function record() { // päättynyt peli tilastoihin, sama nettipeli vain kerran
  if (net) { const k = net.code + ':' + net.gid, seen = mem.get('ended', []); if (seen.includes(k)) return; mem.set('ended', [k, ...seen].slice(0, 40)); }
  const s = stats(), v = S().score, big = k => Math.max(0, ...game.done.filter(d => d.k === k && d.win.includes(me)).map(d => d.n)); s.g++; if (v[me] === Math.max(...v)) s.w++;
  s.hi = Math.max(s.hi, v[me]); s.city = Math.max(s.city, big(C)); s.road = Math.max(s.road, big(R)); s.field = Math.max(s.field, game.stats[me].field); s.doused += game.doused[me] || 0; mem.set('st', s);
}
const ACH = () => {
  const s = stats(), b = camp(), p = pzMem(), n = Object.keys(p.solved).length, boss = i => b[LANDS[i].foes[4].id] & 1;
  return [['Ensimmäinen laatta', 'Pelaa peli loppuun', s.g, 1], ['Voittaja', 'Voita 10 peliä', s.w, 10], ['Linnanherra', 'Valmista 8 laatan linnake', s.city, 8], ['Tietyömaa', 'Valmista 8 laatan tie', s.road, 8], ['Peltojen valtias', 'Saa pelloista 21 pistettä yhdessä pelissä', s.field, 21], ['Satanen', 'Saa 100 pistettä yhdessä pelissä', s.hi, 100], ['Napakymppi', 'Täytä 10 aukkoa, jonka joka sivulla on laatta', s.full, 10],
    ['Järven sankari', 'Voita Ahti', boss(0), 1], ['Aavikon sankari', 'Voita Dyyni', boss(1), 1], ['Vuoren sankari', 'Voita Hiisi', boss(2), 1], ['Palovartija', 'Pelasta 10 savuavaa ruutua', s.doused, 10], ['Tähtitaivas', 'Kerää kaikki 45 tähteä', LANDS.reduce((a, l) => a + starsIn(l), 0), 45],
    ['Pähkäilijä', 'Ratkaise 25 pulmaa', n, 25], ['Mestariratkoja', 'Ratkaise 150 pulmaa', n, 150], ['Viikon putki', 'Ratkaise päivän pulma 7 päivänä peräkkäin', p.day.max, 7], ['Kuukauden putki', 'Ratkaise päivän pulma 30 päivänä peräkkäin', p.day.max, 30], ['Terävä silmä', 'Nosta pulmaluokitus 1200:aan', p.r, 1200], ['Pysäyttämätön', 'Ratkaise 10 pulmaa yhdessä putkessa', p.best, 10]].map(([a, t, v, g]) => ({ a, t, v: Math.min(v, g), g, on: v >= g }));
};
function achCheck(ms = 1500) { const have = mem.get('ach', []), now = ACH().filter(q => q.on).map(q => q.a), fresh = now.filter(a => !have.includes(a)); if (!fresh.length) return; mem.set('ach', [...new Set([...have, ...now])]); setTimeout(() => { pill(`Saavutus: ${fresh.join(', ')}`, 'gc', 4200); snd('saavutus'); }, ms); }
function achSheet() {
  const s = stats(), l = ACH().sort((a, b) => b.on - a.on || b.v / b.g - a.v / a.g), box = (n, t) => `<div><b>${n}</b><small>${t}</small></div>`;
  sheet(`<h2>Tilastot</h2><div class="nums">${box(s.g, 'peliä')}${box(s.g ? Math.round(s.w / s.g * 100) + ' %' : '–', 'voitettu')}${box(s.hi || '–', 'paras tulos')}${box(s.city || '–', 'suurin linna')}${box(s.road || '–', 'pisin tie')}${box(pzMem().day.max || '–', 'pisin putki')}</div><h3>Saavutukset ${l.filter(q => q.on).length}/${l.length}</h3><div class="ach">${l.map(q => `<div class="${q.on ? 'on' : ''}">${KARTTA.star(q.on)}<span><b>${q.a}</b><small>${q.t}</small>${q.on || q.g === 1 ? '' : `<i><u style="width:${q.v / q.g * 100}%"></u></i>`}</span>${q.on || q.g === 1 ? '' : `<em>${q.v}/${q.g}</em>`}</div>`).join('')}</div><div class="stack2"><button class="go" id="aX">Sulje</button></div>`); $('aX').onclick = closeSheet;
}
$('statB').onclick = achSheet;
function confetti() { // voiton kunniaksi
  if (calm) return; const e = document.createElement('div'); e.className = 'conf'; const col = ['#ff8a24', '#ffd23f', '#a9d35f', '#7dbcf5', '#ff7f9c']; e.innerHTML = Array.from({ length: 46 }, (_, i) => `<i style="left:${Math.random() * 100}%;background:${col[i % 5]};animation-delay:${Math.random() * .7}s;animation-duration:${1.8 + Math.random() * 1.4}s;--r:${Math.random() * 900 - 450}deg;--x:${Math.random() * 120 - 60}px"></i>`).join(''); document.body.append(e); setTimeout(() => e.remove(), 4200);
}

/* ---------- Pikaviestit nettipelissä ---------- */
const SAY = ['👏', '😂', '😱', '🤔', '😤', '🔥', 'Hyvä siirto!', 'Hupsista', 'Hetki vielä', 'Kiitos pelistä!'];
let sayT = 0;
function sayMenu() { sheet(`<h2>Pikaviesti</h2><div class="says">${SAY.map((t, i) => `<button class="${i < 6 ? 'em' : ''}" data-i="${i}">${t}</button>`).join('')}</div><div class="stack2"><button class="alt" id="sX">Sulje</button></div>`); $('sX').onclick = closeSheet; document.querySelector('.says').onclick = e => { const b = e.target.closest('button'); if (!b) return; closeSheet(); if (Date.now() - sayT < 2500) return pill('Odota hetki ennen seuraavaa viestiä'); sayT = Date.now(); act('viesti', { v: +b.dataset.i }); }; }
function gotSay({ p, v }) { // puhekupla lähettäjän pistekortin alle
  if (!SAY[v] || !game || $('hud').hidden) return; const s = $('seats').children[p]; if (!s) return; document.querySelectorAll(`.bub[data-p="${p}"]`).forEach(q => q.remove()); const r = s.getBoundingClientRect(), b = document.createElement('div'); b.className = 'bub' + (v < 6 ? ' em' : ''); b.dataset.p = p; b.textContent = SAY[v]; document.body.append(b);
  const w = b.offsetWidth; b.style.left = Math.max(6, Math.min(innerWidth - w - 6, r.left + r.width / 2 - w / 2)) + 'px'; b.style.top = r.bottom + 8 + 'px'; if (mode === 'iso') { b.style.left = r.left - w - 22 + 'px'; b.style.top = r.top + 4 + 'px'; } snd('viesti', .5, p === me ? .6 : 1); setTimeout(() => b.remove(), 3600);
}
$('sayB').onclick = sayMenu;

/* ---------- Kuvalliset säännöt ---------- */
function howSheet() {
  const id = n => T.findIndex(d => d.id === n), P = [['kulma-tie', 0, 'Aseta laatta', 'Nosta laatta ja aseta se pöydällä olevan viereen. Reunojen pitää sopia yhteen: tie tiehen, linna linnaan, pelto peltoon.', null], ['päätylinna', 0, 'Lähetä kulkija', 'Voit asettaa kulkijan juuri asettamallesi laatalle, jos alueella ei ole vielä ketään. Sinulla on seitsemän kulkijaa.', [.5, .2, 0]], ['linna3-portti-aitta', 0, 'Valmista alueita', 'Valmis linna tuo 2 pistettä laatalta ja vaakunasta 2 lisää. Valmis tie tuo pisteen laatalta. Saat kulkijan takaisin.', null], ['kirkko-tie', 0, 'Ympäröi kirkko', 'Kirkko tuo 9 pistettä, kun sen ympärillä on laatta joka suunnassa. Leikkipuisto toimii samoin, mutta sinne pääsee vain apostoli.', [.62, .55, 0]], ['suora', 1, 'Mene pellolle', 'Pellolla makaava kulkija jää sinne pelin loppuun asti. Se tuo 3 pistettä jokaisesta pellon viereisestä valmiista linnasta.', [.3, .5, 1]]];
  sheet(`<h2>Näin pelaat</h2><div class="how">${P.map(p => `<div><canvas width="200" height="200"></canvas><span><b>${p[2]}</b>${p[3]}</span></div>`).join('')}</div><p style="margin-top:14px"><b>Kuka voittaa?</b> Se, jolla on eniten pisteitä, kun laatat loppuvat. Keskeneräisistä alueista saa lopussa vähemmän pisteitä. Jos samalla alueella on monen kulkijoita, pisteet saa se, jolla niitä on eniten.</p><div class="stack2"><button class="go" id="hP">Pelaa helppo harjoituspeli</button><button class="alt" id="hX">Sulje</button></div>`);
  $('sheet').querySelectorAll('.how canvas').forEach((c, i) => { const [n, r, , , f] = P[i], x = c.getContext('2d'); x.drawImage(ART.sprite(Math.max(0, id(n)), r, 200, true), 0, 0); if (f) ART.folk(x, f[0] * 200, f[1] * 200, 72, 0, { lie: !!f[2] }); });
  $('hX').onclick = closeSheet; $('hP').onclick = () => { if (mem.get('game', null)) { pill('Sinulla on peli kesken. Pelaa tai poista se ensin.', '', 3500); return go2('pelaa'), closeSheet(); } closeSheet(); solo(); lesson = null; reviews = []; game = new X.Game({ np: 2, river: true, hermit: false, farm: false, short: true, aito: false, v: 2, seed: (Math.random() * 2 ** 31) | 0 }); game.lv = [0]; game.coach = true; enter(); saveGame(); };
}
$('howB').onclick = howSheet;

/* ---------- Siirron peruminen, paluuele ja etenemisen siirto ---------- */
const canUndo = () => !net && !lesson && !!game && !game.camp && !game.pz && !game.over && phase === 'mine' && game.log.length >= S().np;
function undoMove() { // takaisin omaan edelliseen vuoroon
  if (!canUndo()) return; const g = copy(S().np); g.lv = game.lv; g.coach = game.coach; game = g; reviews = reviews.filter(q => q.n < g.log.length); closeSheet(); $('coach').hidden = true; run++; V = { S: S(), last: [] }; anims.length = 0; saveGame(); hud(); mine(); pill('Siirto peruttu');
}
let awake = null; // näyttö ei sammu kesken pelin
async function stayAwake() { const want = $('home').hidden && document.visibilityState === 'visible'; try { if (want && !awake && navigator.wakeLock) { awake = await navigator.wakeLock.request('screen'); awake.addEventListener('release', () => awake = null); } else if (!want && awake) await awake.release(); } catch {} }
setInterval(stayAwake, 5000); setInterval(ambience, 600);
document.addEventListener('visibilitychange', () => { if (document.hidden || $('home').hidden) return; const v = $('home').dataset.v; if (v === 'puzzlet') dayCard(); else if (v === 'alku') doors(); }); // päivä on voinut vaihtua
const deepIn = () => $('home').hidden || $('home').dataset.v !== 'alku' || !$('veil').hidden;
function guard() { if (deepIn() && !(history.state && history.state.g)) try { history.pushState({ g: 1 }, ''); } catch {} }
addEventListener('popstate', () => { // puhelimen paluuele vie pelissä taaksepäin eikä ulos sivulta
  if (!deepIn()) return; if (!$('veil').hidden) { if ($('veil').onclick) closeSheet(); } else if ($('home').hidden) { if (net) leaveAsk(); else home(); } else go2('alku'); if (net) history.replaceState(history.state, '', '?peli=' + net.code); guard();
});
const b64 = t => btoa(unescape(encodeURIComponent(t))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''), un64 = t => decodeURIComponent(escape(atob(t.replace(/-/g, '+').replace(/_/g, '/')))), DATE = /^\d{4}-\d\d-\d\d$/;
function moveSheet() {
  const p = pzMem(), url = location.origin + location.pathname + '?tuo=' + b64(JSON.stringify({ c: camp(), m: mem.get('met', {}), p: { r: p.r, n: p.n, ok: p.ok, best: p.best, fast: p.fast, day: p.day } }));
  sheet(`<h2>Siirrä eteneminen</h2><p>Polun tähdet, pulmaluokitus ja putki ovat tallessa vain tällä laitteella. Avaa linkki toisella laitteella, niin ne siirtyvät sinne.</p><div class="stack2"><button class="go" id="vS">Jaa linkki</button></div><form id="nf" style="margin-top:18px"><label>Tai liitä toisen laitteen linkki tähän<input id="vI" autocomplete="off" spellcheck="false"></label><button class="alt">Tuo eteneminen</button></form><div class="stack2"><button class="alt" id="vX">Sulje</button></div>`);
  $('vX').onclick = closeSheet; $('vS').onclick = async () => { try { if (navigator.share) return await navigator.share({ title: tr('Ruskamaan eteneminen'), url }); await navigator.clipboard.writeText(url); pill('Linkki kopioitu'); } catch (e) { if (e.name !== 'AbortError') { $('vI').value = url; $('vI').select(); pill('Kopioi linkki kentästä'); } } };
  $('nf').onsubmit = e => { e.preventDefault(); const t = $('vI').value.trim(); bringSheet((t.match(/tuo=([\w-]+)/) || [0, t])[1]); };
}
function bringSheet(code) {
  let d; try { d = JSON.parse(un64(code)); if (!d || !d.c || !d.p || typeof d.c !== 'object' || typeof d.p !== 'object') throw 0; } catch { return pill('Linkki on viallinen', 'gd', 3500); }
  const num = (v, a, b) => Math.max(a, Math.min(b, Math.round(+v) || 0)), ids = LANDS.flatMap(l => l.foes.map(f => f.id)), st = ids.reduce((a, k) => a + KAMPANJA.countStars(num(d.c[k], 0, 7)), 0);
  sheet(`<h2>Tuodaanko eteneminen?</h2><p>Linkissä on ${st} tähteä ja pulmaluokitus ${num(d.p.r, 200, 3000)}. Ne yhdistetään tämän laitteen tuloksiin, eikä mitään katoa.</p><div class="stack2"><button class="go" id="bY">Tuo eteneminen</button><button class="alt" id="bN">Peru</button></div>`);
  $('bN').onclick = closeSheet; $('bY').onclick = () => {
    const c = camp(), m = mem.get('met', {}), p = pzMem(), q = d.p.day || {}, a = p.day; for (const k of ids) { const v = num(d.c[k], 0, 7); if (v) c[k] = (c[k] || 0) | v; if (d.m && d.m[k]) m[k] = 1; } mem.set('camp', c); mem.set('met', m);
    if (num(d.p.n, 0, 1e6) > p.n) { p.r = num(d.p.r, 200, 3000); p.n = num(d.p.n, 0, 1e6); p.ok = num(d.p.ok, 0, p.n); } p.best = Math.max(p.best, num(d.p.best, 0, 999)); p.fast = Math.max(p.fast, num(d.p.fast, 0, 999));
    if (DATE.test(q.last) && (q.last > a.last || (q.last === a.last && num(q.str, 0, 9999) > a.str))) { a.last = q.last; a.str = num(q.str, 0, 9999); } a.max = Math.max(a.max, a.str, num(q.max, 0, 9999)); for (const k of Object.keys(q.done || {})) if (DATE.test(k)) a.done[k] = 1; pzSave(p); closeSheet(); go2('alku'); pill('Eteneminen tuotu', 'ga', 3000);
  };
}
$('moveB').onclick = moveSheet;
$('langB').textContent = '🌐 ' + I18N.LANGS[LANG]; $('langB').onclick = () => {
  sheet(`<h2>Kieli</h2><div class="stack2">${Object.entries(I18N.LANGS).map(([k, n]) => `<button class="${k === LANG ? 'go' : 'alt'}" data-l="${k}" lang="${k}">${n}</button>`).join('')}</div>`); $('sheet').querySelectorAll('[data-l]').forEach(b => b.onclick = () => { if (b.dataset.l === LANG) return closeSheet(); mem.set('lang', b.dataset.l); location.reload(); });
};

/* ---------- Ilmoitukset ---------- */
const canPush = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const iOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1), asApp = navigator.standalone || matchMedia('(display-mode: standalone)').matches;
const pushOn = () => opt.push && canPush && Notification.permission === 'granted', pushText = () => pushOn() ? 'Vuoroilmoitukset: päällä' : 'Ilmoita, kun on vuoroni';
async function pushSub() {
  const reg = await navigator.serviceWorker.register('sw.js'); await navigator.serviceWorker.ready;
  const k = (await (await fetch(API + 'avain')).json()).avain, raw = Uint8Array.from(atob(k.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)), o = { userVisibleOnly: true, applicationServerKey: raw };
  const cur = await reg.pushManager.getSubscription(); if (cur) { const a = new Uint8Array(cur.options.applicationServerKey || []); if (a.length === raw.length && a.every((v, i) => v === raw[i])) return cur; await cur.unsubscribe(); }
  return reg.pushManager.subscribe(o);
}
const pushAll = sub => Promise.all(games().map(g => post('teko', { code: g.code, token: g.token, a: 'ilmoitus', sub }).catch(() => 0)));
async function syncPush() { if (!pushOn()) return; try { await act('ilmoitus', { sub: (await pushSub()).toJSON(), kieli: LANG }); } catch {} }
async function pushToggle() {
  const again = () => { if (phase === 'lobby') lobby(); else if (!$('veil').hidden) menu(); };
  if (pushOn()) { opt.push = false; keep(); await pushAll(null); pill('Ilmoitukset pois päältä'); return again(); }
  if (iOS && !asApp) return iosSheet();
  if (!canPush) return pill('Tämä selain ei tue ilmoituksia. Kokeile Chromea tai Safaria.', '', 4500);
  const p = await Notification.requestPermission(); if (p !== 'granted') return pill('Ilmoitukset on estetty. Salli ne selaimen tai puhelimen asetuksista.', 'gd', 5000);
  pill('Kytken ilmoituksia…'); try { const s = (await pushSub()).toJSON(); opt.push = true; keep(); await pushAll(s); pill('Saat ilmoituksen, kun on vuorosi', '', 3200); } catch { pill('Ilmoitusten kytkeminen ei onnistunut', 'gd', 4000); }
  again();
}
function iosSheet() { // iPhonella ilmoitukset toimivat vain Koti-valikkoon lisätyssä pelissä; avain siirtää pelin mukana
  if (net) history.replaceState(history.state, '', `?peli=${net.code}&avain=${net.token}`);
  sheet(`<h2>Ilmoitukset iPhoneen</h2><p>iPhone sallii ilmoitukset vain, kun peli on Koti-valikossa.</p><ol class="steps"><li>Avaa tämä sivu Safarissa, jos olet muussa selaimessa.</li><li>Paina selaimen Jaa-painiketta.</li><li>Valitse ”Lisää Koti-valikkoon”.</li><li>Avaa Ruskamaa uudesta kuvakkeesta ja paina ”Ilmoita, kun on vuoroni”.</li></ol>${net ? '<p class="tip">Tämä peli siirtyy kuvakkeen mukana.</p>' : ''}<div class="stack2"><button class="go" id="iX">Selvä</button></div>`, false);
  $('iX').onclick = () => { if (net) history.replaceState(history.state, '', '?peli=' + net.code); closeSheet(); if (net && phase === 'lobby') lobby(); };
}
if (canPush) navigator.serviceWorker.addEventListener('message', e => { const c = e.data && e.data.code; if (c && (!net || net.code !== c)) openGame(c); });
document.addEventListener('visibilitychange', () => { if (net && !net.halt) fetch(API + 'teko', { method: 'POST', keepalive: true, headers: { 'content-type': 'application/json' }, body: JSON.stringify({ code: net.code, token: net.token, a: 'nakyvissa', v: !document.hidden }) }).catch(() => 0); if (!net && phase === 'home' && !document.hidden) netButtons(); });
const wake = () => { if (net && document.visibilityState === 'visible' && (net.halt || net.down || Date.now() - net.last > 20000)) dial(); };
document.addEventListener('visibilitychange', wake); addEventListener('online', wake); setInterval(() => { if (net && !net.halt && Date.now() - net.last > 40000) dial(); }, 5000);

/* ---------- Alkuvalikko ---------- */
function home() {
  $('turnB').hidden = true;   run++; phase = 'home'; if (game && !lesson && !game.over) saveGame(); closeSheet(); $('home').hidden = false; $('hud').hidden = $('dock').hidden = true; $('coach').hidden = true; go2(game && game.pz && !lesson ? 'puzzlet' : game && game.camp && !lesson ? 'kampanja' : lesson && pzLast ? 'puzzlet' : 'pelaa'); netButtons(); savedSolo();
}
/* Alkuvalikon näkymät: alku, pelaa ja kampanja */
function go2(v) {
  const h = $('home'); h.dataset.v = v; h.scrollTop = 0; setLand(v === 'kampanja' ? land().id : null); if (v === 'pelaa') setup(); if (v === 'alku') doors(); if (v === 'kampanja') campMap(); else if (v === 'puzzlet') pzHome(); else hero(); guard();
}
function setLand(id) { // maan värit laattoihin, veteen ja käyttöliittymään
  if (landId === id) return; landId = id; ART.land(id); masks.clear(); for (const l of KAMPANJA.LANDS) document.body.classList.toggle(l.id, id === l.id); document.querySelector('meta[name=theme-color]').content = { jarvi: '#0f3d58', aavikko: '#5e3317', tulivuori: '#1a0f15' }[id] || '#123f49'; water(); dirty = true;
}
function doors() { // alkunäytön kolme ovea
  const q = $('doors').querySelectorAll('canvas'), x = q[0].getContext('2d'), y = q[1].getContext('2d'), id = n => T.findIndex(d => d.id === n); x.drawImage(ART.sprite(id('päätylinna'), 0, 252, true), 0, 0); ART.folk(x, 92, 142, 104, 0, {}); ART.folk(x, 166, 158, 104, 1, {});
  const t = ART.sprite(id('kirkko-tie'), 0, 252, true); y.clearRect(0, 0, 252, 252); for (const [a, b, dx, dy, r] of [[0, 0, 4, 4, -.03], [1, 0, 0, 0, 0], [0, 1, 0, 0, 0]]) { y.save(); y.translate(a * 126 + 63 + dx, b * 126 + 63 + dy); y.rotate(r); y.drawImage(t, a * 126, b * 126, 126, 126, -59, -59, 118, 118); y.restore(); } y.setLineDash([12, 9]); y.lineWidth = 6; y.strokeStyle = '#ffd23f'; y.strokeRect(136, 136, 104, 104); y.setLineDash([]); y.fillStyle = '#ffd23f'; y.font = '800 84px "Alegreya Sans",sans-serif'; y.textAlign = 'center'; y.textBaseline = 'middle'; y.fillText('?', 188, 193);
  const b = camp(), all = LANDS.flatMap(l => l.foes), won = all.filter(f => b[f.id] & 1).length, st = LANDS.reduce((a, l) => a + starsIn(l), 0), nx = all.find(f => !(b[f.id] & 1)) || all[14]; $('dFace').innerHTML = KARTTA.face(nx.id);
  const zd = pzMem(), zt = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Helsinki' }), zs = streak(zt); $('dPz').textContent = zd.day.done[zt] ? `Päivän pulma ratkaistu, putki ${zs}` : zs ? `Putki ${zs}, päivän pulma odottaa` : 'Uusi pulma joka päivä'; $('dPz').classList.toggle('hot', !zd.day.done[zt] && !!zs); $('dCamp').textContent = mem.get('cgame', null) ? 'Ottelu kesken' : !won && !st ? 'Kolme maata, viisitoista haastajaa' : won === 15 ? `Kaikki voitettu, ${st}/45 tähteä` : `Vuorossa ${nx.name}, ${st}/45 tähteä`; playSub();
}
let mineNow = 0;
function playSub() { const n = games().length + (mem.get('game', null) ? 1 : 0); $('dPlay').textContent = mineNow ? (mineNow > 1 ? `Sinun vuorosi ${mineNow} pelissä` : 'Sinun vuorosi nettipelissä') : n ? `${n} ${n > 1 ? 'peliä' : 'peli'} kesken` : 'Kavereita tai tietokonetta vastaan'; $('dPlay').classList.toggle('hot', !!mineNow); }
$('doors').onclick = e => { const b = e.target.closest('button'); if (b && b.dataset.to) { snd('napautus'); go2(b.dataset.to); } }; document.querySelectorAll('.backB').forEach(b => b.onclick = () => go2('alku'));

/* ---------- Kampanja ---------- */
const LANDS = KAMPANJA.LANDS, PAWN = { hiili: { c: '#4a3035', hi: '#ff9a4a', lo: '#170d10' }, puna: RED, kelta: FOLKS[5], violetti: FOLKS[4], musta: { c: '#45424f', hi: '#aaa6bf', lo: '#16141c' }, vihrea: { c: '#2c9a5c', hi: '#8ee3a6', lo: '#0f4a2a' } };
const camp = () => mem.get('camp', {}), landOpen = n => !n || !!(camp()[LANDS[n - 1].foes[4].id] & 1), starsIn = l => l.foes.reduce((a, f) => a + KAMPANJA.countStars(camp()[f.id] || 0), 0);
const land = () => { const n = LANDS.findIndex(l => l.id === mem.get('land', 'jarvi')); return LANDS[n > 0 && landOpen(n) ? n : 0]; }, foeOpen = i => !i || !!(camp()[land().foes[i - 1].id] & 1);
function travel(id) { mem.set('land', id); snd('napautus'); go2('kampanja'); }
function campMap() {
  const b = camp(), wide = innerWidth >= 760, LA = land(), won = LA.foes.filter(f => b[f.id] & 1).length, st = starsIn(LA), cur = LA.foes.findIndex((f, i) => foeOpen(i) && !(b[f.id] & 1)), on = mem.get('cgame', null);
  const pos = wide ? [[.13, .47], [.315, .77], [.5, .45], [.685, .77], [.87, .47]] : [[.31, .235], [.69, .39], [.31, .545], [.69, .7], [.42, .885]]; $('map').className = wide ? 'wide' : ''; $('campN').textContent = `${st}/15`; $('landT').textContent = LA.name; $('landR').hidden = !LA.rule; $('landR').innerHTML = `<b>Maan sääntö.</b> ${LA.rule}`;
  $('lands').innerHTML = LANDS.map((l, n) => l === LA ? '' : `<button class="${l.id}" data-l="${n}"><b>${l.name}</b><small>${landOpen(n) ? `${starsIn(l)}/15 tähteä` : `Voita ensin ${LANDS[n - 1].foes[4].name}`}</small>${landOpen(n) ? '' : LOCK}</button>`).join('');
  $('nodes').innerHTML = LA.foes.map((f, i) => { const open = foeOpen(i); return `<button class="node${open ? '' : ' lock'}${i === cur ? ' cur' : ''}${f.boss ? ' boss' : ''}" data-i="${i}" style="left:${pos[i][0] * 100}%;top:${pos[i][1] * 100}%" aria-label="${f.name}, ${f.job}${open ? '' : ', lukittu'}"><i>${KARTTA.face(f.id)}${open ? '' : LOCK}</i><b>${f.name}</b>${on && on.camp === f.id ? '<em>Kesken</em>' : open ? KARTTA.stars(b[f.id] || 0) : ''}</button>`; }).join('');
  KARTTA.paint($('mapC'), Math.min(D, 2), pos, won, wide ? 120 : 104, LA.id);
}
const LOCK = '<svg class="lk" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 10V7.500a5 5 0 0 1 10 0V10" fill="none" stroke="#fdf6e4" stroke-width="2.600"/><rect x="4.500" y="10" width="15" height="11" rx="2.500" fill="#fdf6e4"/><circle cx="12" cy="15.200" r="1.900" fill="#0f3d58"/></svg>';
$('lands').onclick = e => { const b = e.target.closest('button'); if (!b) return; const n = +b.dataset.l; landOpen(n) ? travel(LANDS[n].id) : pill(`${LANDS[n].name} aukeaa, kun voitat pomon: ${LANDS[n - 1].foes[4].name}`, '', 3200); };
$('nodes').onclick = e => { const b = e.target.closest('.node'); if (!b) return; const i = +b.dataset.i; if (!foeOpen(i)) return pill(`Voita ensin ${land().foes[i - 1].name}`); snd('napautus'); foeSheet(i); };
const goalList = (f, b) => `<ul class="goals">${['Voita ottelu', ...f.goals.map(g => g.t)].map((t, i) => `<li class="${b & 1 << i ? 'on' : ''}">${KARTTA.star(b & 1 << i)}<span>${t}</span></li>`).join('')}</ul>`;
function foeSheet(i) {
  const f = land().foes[i], b = camp()[f.id] || 0, met = !!(mem.get('met', {})[f.id]), on = mem.get('cgame', null), here = on && on.camp === f.id, c = f.cfg;
  const extra = [c.lava && 'laavajoki', c.lava ? 'savuavat ruudut' : land().river && 'joki', c.hermit && 'apostoli', c.hermit && 'leikkipuistot', c.farm && 'talonpojat'].filter(Boolean);
  sheet(`<div class="foe"><div>${KARTTA.face(f.id)}</div><div><h2>${f.name}</h2><p class="tip">${f.job}</p></div></div><p class="say">”${f.hi}”</p><p><b>Tyyli.</b> ${f.style}</p><p><b>Heikkous.</b> ${met ? f.weak : 'Selviää, kun olet pelannut häntä vastaan.'}</p>${land().rule ? `<p><b>Maan sääntö.</b> ${land().rule}</p>` : ''}<h3>Tähdet</h3>${goalList(f, b)}
  <p class="tip" style="margin-top:12px">Kaksinpeli, ${land().river + c.max} laattaa${c.men ? `, ${c.men} kulkijaa` : ''}. Mukana ${extra.join(', ').replace(/, ([^,]*)$/, ' ja $1')}.</p>
  <div class="stack2">${here ? '<button class="go" id="fC">Jatka ottelua</button><button class="alt" id="fS">Aloita alusta</button>' : `<button class="go" id="fS">Haasta ${f.name}</button>`}<button class="alt" id="fX">Takaisin</button></div>`);
  $('fX').onclick = closeSheet; $('fS').onclick = () => { snd('laatta'); campStart(f); }; if (here) $('fC').onclick = () => campLoad(on);
}
function campSet(g, f) { solo(); lesson = null; game = g; g.camp = f.id; g.lv = [f.ai]; g.coach = false; reviews = []; NAMES = ['Sinä', f.name]; FOLKS[1] = PAWN[f.col]; setLand(KAMPANJA.landOf(f.id).id); mem.set('land', landId); g.hit = KAMPANJA.starsOf(f, g); enter(); }
function campStart(f) { campSet(new X.Game(KAMPANJA.config(f, (Date.now() ^ Math.random() * 1e9) >>> 0)), f); saveGame(); }
function campLoad(d) { const f = KAMPANJA.foe(d.camp); if (f) campSet(X.Game.load(d), f); }
function campCheck() { // kertoo heti, kun lisätavoite täyttyy kesken pelin
  const f = KAMPANJA.foe(game.camp), b = KAMPANJA.starsOf(f, game), n = b & ~game.hit; game.hit = b; if (game.over) return; f.goals.forEach((g, i) => { if (n & 2 << i) { pill(`Tähti! ${g.t}`, 'gc', 3600); snd('tahti'); } });
}
function campDone() { const f = KAMPANJA.foe(game.camp), b = camp(), was = b[f.id] || 0, now = KAMPANJA.starsOf(f, game), m = mem.get('met', {}); game.got = now; game.was = was; b[f.id] = was | now; mem.set('camp', b); m[f.id] = 1; mem.set('met', m); }
function campEnd() {
  const s = S(), LA = KAMPANJA.landOf(game.camp), i = LA.foes.findIndex(f => f.id === game.camp), f = LA.foes[i], onw = game.got & 1 && f.boss && LANDS[LANDS.indexOf(LA) + 1], win = game.got & 1, tie = s.score[0] === s.score[1], all = camp(), next = win && LA.foes[i + 1], st = game.stats;
  const rows = [['Linnakkeet', 'city'], ['Tiet', 'road'], ['Kirkot', 'circle'], ...(s.hermit ? [['Leikkipuistot', 'berry']] : []), ...(s.farm ? [['Pellot', 'field']] : [])];
  sheet(`<div class="foe"><div>${KARTTA.face(f.id)}</div><div><h2>${win ? (f.boss ? `${LA.name} on sinun!` : `Voitit ${f.gen}!`) : tie ? 'Tasapeli' : `${f.name} voitti`}</h2>${KARTTA.stars(game.got, 1)}</div></div><p class="say">”${win ? f.win : f.lose}”</p>${win ? '' : `<p><b>${f.gen} heikkous.</b> ${f.weak}</p>`}
  <table style="margin-top:10px"><thead><tr><th></th>${s.score.map((v, p) => `<th><canvas width="84" height="99"></canvas></th>`).join('')}</tr></thead><tbody>${rows.map(([n, k]) => `<tr><td>${n}</td>${st.map(q => `<td>${q[k]}</td>`).join('')}</tr>`).join('')}</tbody><tfoot><tr><td>Yhteensä</td>${s.score.map(v => `<td>${v}</td>`).join('')}</tr></tfoot></table>
  <h3>Tähdet</h3>${goalList(f, all[f.id])}
  <div class="stack2">${next ? `<button class="go" id="cN">Seuraavaksi ${next.name}</button>` : onw ? `<button class="go" id="cL">Uusi maa: ${onw.name}</button>` : ''}<button class="${next || f.boss && win ? 'alt' : 'go'}" id="cR">${win ? 'Pelaa uudelleen' : 'Uusintaottelu'}</button><button class="${f.boss && win && !onw ? 'go' : 'alt'}" id="cM">Kartalle</button><button class="alt" id="cB">Katso lautaa</button></div>`, false);
  $('sheet').querySelectorAll('thead canvas').forEach((c, p) => ART.folk(c.getContext('2d'), 42, 48, 80, p, { flat: 1 })); $('sheet').classList.remove('six');
  if (onw) $('cL').onclick = () => { home(); travel(onw.id); }; if (next) $('cN').onclick = () => { home(); foeSheet(i + 1); }; $('cR').onclick = () => campStart(f); $('cM').onclick = home; $('cB').onclick = peek;
}
function goalSheet() { const f = KAMPANJA.foe(game.camp); sheet(`<h2>Tähdet</h2>${goalList(f, (camp()[f.id] || 0) | game.hit)}<div class="stack2"><button class="go" id="gX">Jatka</button></div>`); $('gX').onclick = closeSheet; }
function askQuit() {
  sheet(`<h2>Luovutetaanko ottelu?</h2><p>Ottelu häviää, mutta aiemmin saamasi tähdet säilyvät.</p><div class="stack2"><button class="go" id="dN">Jatka pelaamista</button><button class="alt" id="dY">Luovuta</button></div>`); $('dN').onclick = closeSheet; $('dY').onclick = () => { mem.set('cgame', null); game.over = true; home(); };
}
function setup() {
  $('nP').innerHTML = [2, 3, 4, 5].map(n => `<button aria-pressed="${opt.np === n}" data-n="${n}">${n}</button>`).join('');
  $('bots').innerHTML = BOTS.slice(0, opt.np - 1).map((n, i) => `<div class="bot"><canvas width="102" height="120"></canvas><b>${n}</b><div class="seg" role="group" aria-label="Pelaajan ${n} taso">${LEVELS.map((l, q) => `<button aria-pressed="${opt.lv[i] === q}" data-i="${i}" data-q="${q}">${l}</button>`).join('')}</div></div>`).join('');
  $('bots').querySelectorAll('canvas').forEach((c, i) => ART.folk(c.getContext('2d'), 51, 58, 100, i + 1, { flat: 1 }));
  const tog = (k, n, d) => `<button class="tog" aria-pressed="${opt[k]}" data-k="${k}"><canvas width="192" height="192"></canvas><span><b>${n}</b><small>${d}</small></span><i></i></button>`;
  $('mods').innerHTML = tog('river', 'Joki', 'Peli alkaa 12 jokilaatalla, jotka levittävät laudan heti.') + tog('hermit', 'Apostoli', 'Erikoiskulkija, joka käy leikkipuistoissa ja kirkoissa. Sen voi kutsua takaisin.') + tog('farm', 'Talonpojat', 'Pellolla makaava kulkija saa lopussa 3 p jokaisesta valmiista linnakkeesta.');
  $('teach').innerHTML = tog('coach', 'Valmentaja', 'Arvioi jokaisen siirtosi, kertoo mistä ero parhaaseen syntyy ja antaa vihjeitä portaittain.');
  document.querySelectorAll('.tog canvas').forEach(c => {
    const k = c.closest('button').dataset.k, x = c.getContext('2d'), id = n => T.findIndex(d => d.id === n);
    x.drawImage(ART.sprite(id({ river: 'joki-mutka', hermit: 'suora-marja', farm: 'päätylinna', coach: 'kirkko-tie' }[k]), k === 'river' ? 1 : 0, 192, true), 0, 0);
    if (k === 'hermit') ART.folk(x, 48, 44, 78, 0, { herm: 1 }); if (k === 'farm') ART.folk(x, 96, 118, 76, 0, { lie: 1 }); if (k === 'coach') ART.folk(x, 118, 126, 70, 0, {});
  });
  $('len').innerHTML = [['Lyhyt', true], ['Normaali', false]].map(([n, v]) => `<button aria-pressed="${opt.short === v}" data-v="${v ? 1 : ''}">${n} (${X.deckSize({ river: opt.river, short: v, aito: opt.aito })} laattaa)</button>`).join('');
  $('set').innerHTML = [['Ruskamaan omat', false], ['Vain aidot', true]].map(([n, v]) => `<button aria-pressed="${opt.aito === v}" data-v="${v ? 1 : ''}">${n}</button>`).join(''); $('setTip').textContent = opt.aito ? 'Sama laattavalikoima kuin alkuperäisessä lautapelissä: 72 laattaa, 10 vaakunaa ja aito joki.' : 'Mukana on myös itse keksittyjä laattoja.';
}
$('nP').onclick = e => { if (e.target.dataset.n) { opt.np = +e.target.dataset.n; keep(); setup(); } };
$('bots').onclick = e => { const d = e.target.dataset; if (d.q) { opt.lv[+d.i] = +d.q; keep(); setup(); } };
$('mods').onclick = $('teach').onclick = e => { const b = e.target.closest('.tog'); if (b) { opt[b.dataset.k] = !opt[b.dataset.k]; keep(); setup(); } };
$('set').onclick = e => { const b = e.target.closest('button'); if (b) { opt.aito = !!b.dataset.v; keep(); setup(); } };
$('len').onclick = e => { const b = e.target.closest('button'); if (b) { opt.short = !!b.dataset.v; keep(); setup(); } };
$('start').onclick = () => { snd('laatta'); newGame(); }; $('resume').onclick = () => { const d = mem.get('game', null); if (d) loadGame(d); }; $('toLessons').onclick = lessonsSheet;

function hero() { // aito pelitilanne maisemana
  if ($('home').hidden) return; const c = $('heroC'), w = c.clientWidth, h = c.clientHeight; if (!w) return; c.width = w * D; c.height = h * D; const x = c.getContext('2d'); x.scale(D, D);
  const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#f6a245'); g.addColorStop(.3, '#f3c56b'); g.addColorStop(.42, '#2b7280'); g.addColorStop(1, '#17454e'); x.fillStyle = g; x.fillRect(0, 0, w, h);
  const hill = (y, a, f, col, ph) => { x.beginPath(); x.moveTo(0, h * .42); for (let i = 0; i <= 40; i++) { const u = i / 40; x.lineTo(u * w, h * (y - a * (Math.sin(u * f + ph) * .6 + Math.sin(u * f * 2.3 + ph * 2) * .4))); } x.lineTo(w, h * .42); x.fillStyle = col; x.fill(); };
  hill(.32, .07, 5, '#a9b878', .6); hill(.37, .05, 7, '#6f9a5c', 2.2);
  x.fillStyle = '#47754a'; x.fillRect(0, h * .405, w, h * .02);
  x.fillStyle = 'rgba(255,214,130,.35)'; for (let i = 0; i < 9; i++) x.fillRect(w * (.5 - .05 * (9 - i) / 2 - (i % 2) * .03), h * (.45 + i * .02), w * .05 * (9 - i), 2);
  // Laattasaareke: oikeita laattoja, etualalla puut
  const id = n => T.findIndex(d => d.id === n), tl = [['lähde', 3, -2, 0], ['joki-linnat', 1, -1, 0], ['joki-silta', 1, 0, 0], ['joki-suora', 1, 1, 0], ['joki-suora', 1, 2, 0], ['järvi', 3, 3, 0], ['mutka', 2, -2, -1], ['kulma-tie', 1, -1, -1], ['linna3-portti-aitta', 0, 0, -1], ['kaksi-kulmaa', 3, 1, -1], ['päätylinna-marja', 0, 2, -1], ['päätylinna-marja', 2, -2, 1], ['päätylinna', 0, -1, 1], ['suora', 0, 0, 1], ['kirkko', 0, 1, 1], ['päätylinna', 1, 2, 1]];
  const z = Math.min(Math.max(w / 3.3, 120), h * .4), k = .76, ox = w / 2 - z * .5, oy = h * .77 - z * k * .5;
  x.save(); x.translate(ox, oy); x.scale(1, k);
  x.fillStyle = 'rgba(169,216,218,.55)'; tl.forEach(([, , a, b]) => { x.beginPath(); x.roundRect(a * z - 8, b * z - 9, z + 16, z + 26, 14); x.fill(); });
  x.fillStyle = '#5a2c1c'; tl.forEach(([, , a, b]) => x.fillRect(a * z, b * z + 10, z, z + 4));
  tl.forEach(([n, r, a, b]) => x.drawImage(ART.sprite(id(n), r, 300, true), a * z, b * z, z, z)); x.restore();
  const at = (a, b, s, p, o) => ART.folk(x, ox + a * z, oy + b * z * k, z * s, p, o); at(.44, -.45, .36, 1, {}); at(-.35, .3, .36, 2, {}); at(.5, .98, .36, 4, {}); at(1.2, .78, .4, 0, { herm: 1 });
  const tree = (f, a, b, u, red) => f(x, h, a * w / h, b, u, red);
  tree(ART.birch, .055, 1.02, .44); tree(ART.spruce, .955, 1.03, .42); tree(ART.birch, .87, 1.06, .3, 1); tree(ART.spruce, .15, 1.08, .3);
}

/* ---------- Käynnistys ---------- */
resize(); go2('alku'); savedSolo(); requestAnimationFrame(draw); netBoot(); ART.onload = () => { dirty = true; if (!$('home').hidden) { if ($('home').dataset.v === 'pelaa') setup(); if ($('home').dataset.v === 'alku') doors(); hero(); } if (game && !$('dock').hidden) dock(); }; if (window.ART.ready) ART.onload();
if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { dirty = true; });
window.claude?.hot?.snapshot?.(() => ({ in: phase !== 'home' && !lesson && !!game && !game.over }));
const boot = d => { if (d && d.in) { const g = mem.get('game', null); if (g) loadGame(g); } };
window.claude?.hot?.ready ? window.claude.hot.ready(boot) : boot(window.claude?.hot?.data);
window.UI = { snd, get audio() { return { ac, amb, bufs, out }; }, pzStart, get pz() { return pz; }, pzWinner, go2, camp: { start: id => campStart(KAMPANJA.foe(id)) }, get net() { return net; }, get me() { return me; }, get game() { return game; }, get V() { return V; }, tap, get phase() { return phase; }, get legal() { return legal; }, get brain() { return brain; }, toS, commit, opt, get reviews() { return reviews; }, get cam() { return cam; } };
}
