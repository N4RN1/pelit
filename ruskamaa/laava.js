/* Ruskamaa – Tulivuoren laava. Pinta lasketaan pikseli kerrallaan: Voronoi-laatoista syntyy
   halkeillut kivikuori, ja halkeamien pohjalla hehkuu sula. Kuvat säilyvät muistissa. */
(function () {
'use strict';
const N = 288, M = .16; // kuvan koko ja reunus ruudun ympärillä (hehku ja roiskeet)
const hash = (x, y, s) => { let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(s | 0, 1274126177); h = Math.imul(h ^ (h >>> 13), 1103515245); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const mix = (a, b, t) => a + (b - a) * t, sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
function vn(x, y, s) { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v); return mix(mix(hash(i, j, s), hash(i + 1, j, s), a), mix(hash(i, j + 1, s), hash(i + 1, j + 1, s), a), b); }
const fbm = (x, y, s) => vn(x, y, s) * .55 + vn(x * 2.1 + 7, y * 2.1, s + 1) * .3 + vn(x * 4.3, y * 4.3 + 3, s + 2) * .15;
const RAMP = [[0, 92, 16, 14], [.28, 200, 44, 16], [.52, 255, 106, 26], [.76, 255, 190, 52], [1, 255, 244, 190]];
function heat(t) { t = Math.max(0, Math.min(1, t)); let i = 1; while (RAMP[i][0] < t) i++; const a = RAMP[i - 1], b = RAMP[i], k = (t - a[0]) / (b[0] - a[0]); return [mix(a[1], b[1], k), mix(a[2], b[2], k), mix(a[3], b[3], k)]; }
const cache = new Map();
/* kind: 'kuori' = sulkeutunut ruutu, 'sula' = pelkkä sula, 'kuuma1'–'kuuma4' = savuava ruutu (1 = juuri sulkeutumassa) */
function make(kind, seed) {
  const id = kind + seed; if (cache.has(id)) return cache.get(id);
  const mk = () => { const c = document.createElement('canvas'); c.width = c.height = N; return c; }, A = mk(), B = mk(), a = A.getContext('2d'), b = B.getContext('2d'), I = a.createImageData(N, N), J = b.createImageData(N, N), p = I.data, g = J.data;
  const hot = kind[0] === 'k' && kind[1] === 'u' && kind[2] === 'u' ? +kind[5] : 0, melt = kind === 'sula', G = hot ? 2.5 : 3.7, stage = hot ? [0, 1, .66, .36, .14][hot] : 1, px = (1 + 2 * M) / N;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const u = (x + .5) * px - M, v = (y + .5) * px - M, k = (y * N + x) * 4, wx = u + (fbm(u * 5, v * 5, seed + 11) - .5) * .13, wy = v + (fbm(u * 5 + 9, v * 5, seed + 12) - .5) * .13;
    // reuna: pyöristetty neliö, jota kohina syö
    const R = .13, H = hot ? .455 : .492, dx = Math.abs(u - .5) - H + R, dy = Math.abs(v - .5) - H + R, sd = Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) + Math.min(Math.max(dx, dy), 0) - R + (fbm(u * 9, v * 9, seed + 21) - .5) * (hot ? .035 : .06);
    if (sd > .15) continue;
    const swirl = fbm(wx * 4.5 + Math.sin(wy * 9) * .3, wy * 4.5, seed + 31), magma = .5 + (swirl - .5) * 1.5;
    // kivilaatat
    const gx = Math.floor(wx * G), gy = Math.floor(wy * G); let f1 = 9, f2 = 9, cx = 0, cy = 0, ci = 0;
    for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const qx = (gx + i + .14 + .72 * hash(gx + i, gy + j, seed)) / G, qy = (gy + j + .14 + .72 * hash(gx + i, gy + j, seed + 5)) / G, d = Math.hypot(wx - qx, wy - qy); if (d < f1) { f2 = f1; f1 = d; cx = qx; cy = qy; ci = hash(gx + i, gy + j, seed + 8); } else if (d < f2) f2 = d; }
    const d = (f2 - f1) * .5, mid = 1 - sm(.12, .56, Math.hypot(u - .5, v - .5)), w = (hot ? .0025 + .021 * stage : .0035 + .02 * mid ** 1.4) * (.55 + .9 * vn(u * 6, v * 6, seed + 41));
    const lit = -((wx - cx) * .55 + (wy - cy) * .83) / (f1 + .02), bev = 1 - sm(w, w + .045, d), top = sm(w * .7, w + .012, d);
    let r, gg, bb, em = 0; const cold = hot ? (1 - stage) * .22 : (1 - mid) * .5, mc = heat(melt ? magma + .12 : .52 + (1 - d / (w + .001)) * .5 + (swirl - .5) * .35 - cold);
    if (melt) { r = mc[0]; gg = mc[1]; bb = mc[2]; em = .5; }
    else {
      // kuoren sävy: laattakohtainen, köysimäiset poimut ja viisto valo vasemmalta ylhäältä
      const rope = Math.sin(f1 * 105 + (fbm(u * 7, v * 7, seed + 51) - .5) * 9) * .5 + .5, grain = vn(u * 46, v * 46, seed + 61) - .5; let l = hot ? .37 - .1 * stage + ci * .035 + (fbm(u * 8, v * 8, seed + 71) - .5) * .13 + grain * .07 + lit * .03 * bev : .15 + ci * .11 + rope * .035 + grain * .05 + lit * (.05 + .16 * bev) + (.5 - v) * .04 + mid * .03;
      r = 255 * l * 1.04; gg = 255 * l * .85; bb = 255 * l * .93;
      const spill = Math.exp(-Math.max(0, d - w) / (.016 + .026 * stage * (hot ? 1 : mid + .4))) * (hot ? stage : .12 + .75 * mid); r += 235 * spill * .62; gg += 92 * spill * .5; bb += 22 * spill * .3;
      r = mix(mc[0], r, top); gg = mix(mc[1], gg, top); bb = mix(mc[2], bb, top); em = Math.max(1 - top, spill * .5) * (hot ? .3 + .7 * stage : .35 + .65 * mid);
      if (sd < 0 && !hot) { const e = sm(-.05, 0, sd), q = 1 + e * (((u - .5) * -.55 + (v - .5) * -.83) * .75 - .12); r *= q; gg *= q; bb *= q; }
    }
    const inside = 1 - sm(-.004, .004, sd), sh = Math.exp(-Math.max(0, sd) / .035); // varjo ja hehku ruudun ulkopuolelle
    p[k] = mix(30, r, inside); p[k + 1] = mix(9, gg, inside); p[k + 2] = mix(8, bb, inside); p[k + 3] = 255 * Math.max(inside, (hot ? .25 * stage : .5) * sh);
    const out = (1 - inside) * Math.exp(-Math.max(0, sd) / .045) * (hot ? .5 * stage : .28), ec = inside > .5 ? heat(.5 + em * .22) : [255, 96, 24]; g[k] = ec[0]; g[k + 1] = ec[1]; g[k + 2] = ec[2]; g[k + 3] = 255 * Math.min(1, inside * em * .85 + out);
  }
  a.putImageData(I, 0, 0); b.putImageData(J, 0, 0); const o = { rock: A, glow: B }; if (cache.size > 40) cache.delete(cache.keys().next().value); cache.set(id, o); return o;
}
let puff = null; // pehmeä savupilvi
function smokeImg() { if (puff) return puff; puff = document.createElement('canvas'); puff.width = puff.height = 96; const c = puff.getContext('2d'); for (const [x, y, r, al] of [[48, 50, 40, .5], [36, 42, 24, .4], [60, 40, 26, .4], [50, 32, 20, .35]]) { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(214,200,206,${al})`); g.addColorStop(.6, `rgba(190,172,180,${al * .45})`); g.addColorStop(1, 'rgba(180,160,170,0)'); c.fillStyle = g; c.fillRect(0, 0, 96, 96); } return puff; }
const seedOf = k => 1 + Math.floor(hash(k, k >> 7, 3) * 12) * 13;
const put = (c, img, x, y, z) => c.drawImage(img, x - z * M, y - z * M, z * (1 + 2 * M), z * (1 + 2 * M));
function blob(c, x, y, r, t, wob = .13) { c.moveTo(x + r, y); for (let i = 0; i <= 40; i++) { const a = i / 40 * Math.PI * 2, q = r * (1 + wob * (Math.sin(a * 3 + t) * .5 + Math.sin(a * 5 - t * 1.7) * .3 + Math.sin(a * 8 + 2) * .2)); c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } c.closePath(); }
function sparks(c, x, y, z, now, key, n, dim = 1) { // hitaasti nousevat kipinät
  c.save(); c.globalCompositeOperation = 'lighter'; for (let i = 0; i < n; i++) { const h = hash(key, i, 9), life = 1500 + h * 1700, u = ((now + h * 9e3) % life) / life, n0 = Math.floor((now + h * 9e3) / life), sx = hash(key, i, n0 & 255); c.globalAlpha = Math.sin(u * Math.PI) * dim; c.fillStyle = u < .5 ? '#ffd76a' : '#ff7a22'; c.beginPath(); c.arc(x + z * (.15 + .7 * sx + Math.sin(u * 6 + h * 9) * .04), y + z * (.8 - .3 * h - u * .75), z * (.016 - .009 * u), 0, 7); c.fill(); } c.restore();
}
/* Sulkeutunut ruutu. x,y = vasen yläkulma, z = koko, born = sulkeutumisen aika sitten (ms) tai null */
function crust(c, x, y, z, key, now, calm, born) {
  const s = make('kuori', seedOf(key)), D = 1500, k = born == null || calm ? 1 : Math.max(0, Math.min(1, born / D)), cx = x + z / 2, cy = y + z / 2, pulse = calm ? .4 : .42 + .3 * Math.sin(now / 900 + key % 7) + .1 * Math.sin(now / 310 + key % 5);
  if (k >= 1) { put(c, s.rock, x, y, z); c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = pulse; put(c, s.glow, x, y, z); c.restore(); if (!calm) sparks(c, x, y, z, now, key, 3, .9); return; }
  // purkaus: sula pulppuaa keskeltä, täyttää ruudun ja jähmettyy reunoilta sisäänpäin
  const m = make('sula', seedOf(key)), fill = sm(0, .26, k), cool = sm(.2, .95, k), r = z * (.08 + .82 * fill);
  c.save(); c.globalAlpha = 1 - fill; put(c, make('kuuma1', seedOf(key)).rock, x, y, z); c.restore();
  c.save(); c.beginPath(); blob(c, cx, cy, r, now / 160); c.clip(); put(c, m.rock, x, y, z); c.globalCompositeOperation = 'lighter'; c.globalAlpha = .75 * (1 - cool); put(c, m.glow, x, y, z); c.restore();
  if (cool > 0) { c.save(); c.beginPath(); c.rect(x - z * M, y - z * M, z * (1 + 2 * M), z * (1 + 2 * M)); blob(c, cx, cy, z * .74 * (1 - cool), now / 300, .22); c.clip('evenodd'); put(c, s.rock, x, y, z); c.globalCompositeOperation = 'lighter'; c.globalAlpha = Math.min(1, pulse + 1.1 * (1 - cool)); put(c, s.glow, x, y, z); c.restore();
    if (cool < .96) { c.save(); c.beginPath(); c.rect(x, y, z, z); c.clip(); for (const [w, col, al] of [[.13, '#2a0c0c', .35], [.07, '#6e160c', .6], [.025, '#d8401a', .9]]) { c.beginPath(); blob(c, cx, cy, z * .74 * (1 - cool), now / 300, .22); c.lineWidth = z * w; c.strokeStyle = col; c.globalAlpha = al; c.stroke(); } c.restore(); } }
}
function burst(c, x, y, z, key, born) { // roiskeet, paineaalto ja savu: piirretään kaiken päälle
  const t = born / 1000; if (t < 0 || t > 1.7) return; const cx = x + z / 2, cy = y + z / 2; c.save();
  for (let i = 0; i < 7; i++) { const u = Math.min(1, t / 1.7), h = hash(key, i, 71), a = h * 6.28, r = z * (.12 + .5 * u ** .6), s = z * (.35 + .55 * u); c.globalAlpha = .8 * (1 - u) * sm(0, .12, u); c.drawImage(smokeImg(), cx + Math.cos(a) * r - s / 2, cy + Math.sin(a) * r * .6 - z * .55 * u - s / 2, s, s); }
  c.globalCompositeOperation = 'lighter'; const f = Math.max(0, 1 - t / .3); if (f) { const g = c.createRadialGradient(cx, cy, 0, cx, cy, z * 1.05); g.addColorStop(0, `rgba(255,226,140,${.95 * f})`); g.addColorStop(.4, `rgba(255,130,40,${.55 * f})`); g.addColorStop(1, 'rgba(255,80,20,0)'); c.fillStyle = g; c.fillRect(cx - z * 1.1, cy - z * 1.1, z * 2.2, z * 2.2); }
  const w = t / .5; if (w < 1) { c.globalAlpha = (1 - w) * .8; c.lineWidth = z * .05 * (1 - w) + 1; c.strokeStyle = '#ffb04a'; c.beginPath(); c.arc(cx, cy, z * (.25 + .75 * (1 - (1 - w) ** 2)), 0, 7); c.stroke(); }
  for (let i = 0; i < 26; i++) { const h = hash(key, i, 81), q = hash(key, i, 82), a = h * 6.28, v = z * (1.1 + 1.7 * q), l = .55 + .8 * hash(key, i, 83); if (t > l) continue; const u = t / l, dx = Math.cos(a) * (z * .3 * q + v * .62 * t), dy = Math.sin(a) * (z * .28 * q + v * .42 * t) - v * .95 * t + z * 2.7 * t * t; c.globalAlpha = (1 - u * u) * sm(0, .06, t); c.fillStyle = u < .3 ? '#fff0b0' : u < .65 ? '#ffb03a' : '#ff5a1a'; c.beginPath(); c.arc(cx + dx, cy + dy, z * (.034 - .022 * u) * (.6 + q * .7), 0, 7); c.fill(); }
  c.restore();
}
/* Savuava ruutu: halkeamat avautuvat, kun siirtoja on jäljellä vähemmän */
function smoking(c, x, y, z, key, left, now, calm) {
  const st = Math.max(1, Math.min(4, left)), s = make('kuuma' + st, seedOf(key)); put(c, s.rock, x, y, z); c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = calm ? .5 : .5 + .32 * Math.sin(now / (150 + st * 110)); put(c, s.glow, x, y, z); c.restore();
  if (!calm) sparks(c, x, y, z, now, key, 7 - st, .95);
  c.save(); const n = calm ? 2 : 5; for (let i = 0; i < n; i++) { const u = calm ? .4 + i * .2 : (now / 3400 + i / n) % 1, h = hash(key, i, 91), w = z * (.3 + .5 * u); c.globalAlpha = .75 * Math.sin(Math.PI * Math.min(1, u * 1.05)) ** .8 * (1 - u * .35); c.drawImage(smokeImg(), x + z * (.22 + .56 * h) + Math.sin(u * 4 + i * 2) * z * .1 - w / 2, y + z * (.55 - .85 * u) - w / 2, w, w); } c.restore();
}
/* Lasketaan ruudun kuvat valmiiksi pienissä erissä, ettei purkaus nyi */
function prep(key) { const l = ['kuuma4', 'kuuma3', 'kuuma2', 'kuuma1', 'sula', 'kuori'], go = () => { const k = l.shift(); if (k) { make(k, seedOf(key)); setTimeout(go, 120); } }; setTimeout(go, 60); }
window.LAAVA = { crust, smoking, burst, make, prep };
})();
