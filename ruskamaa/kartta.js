/* Ruskamaa – kampanjan kuvitus: haastajien kasvot ja maan kartta */
(function () {
'use strict';
const e = (x, y, rx, ry, f, o = '') => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${f}" ${o}/>`, p = (d, f, o = '') => `<path d="${d}" fill="${f}" ${o}/>`, l = (d, c, w) => p(d, 'none', `stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"`);
const eyes = (y, c = '#2b211c', g = 11) => e(50 - g, y, 2.7, 3.3, c) + e(50 + g, y, 2.7, 3.3, c) + e(49 - g, y - 1.2, .9, 1, '#fff') + e(49 + g, y - 1.2, .9, 1, '#fff');
const head = (skin, lo, y = 47) => p(`M41 ${y + 14}h18v17c-4 6-14 6-18 0z`, lo) + e(29, y + 2, 4.5, 6, lo) + e(71, y + 2, 4.5, 6, lo) + p(`M29 ${y - 6}c0-30 42-30 42 0c0 19-8 30-21 30s-21-11-21-30z`, skin) + p(`M62 ${y - 24}c12 6 11 24 7 32c-4 10-11 15-19 16c12-9 17-28 12-48z`, lo, 'opacity=".55"');
const FACE = {
  aino: () => p('M8 104c2-24 20-30 42-30s40 6 42 30z', '#d8433f') + p('M36 75l14 14 14-14-3 25H39z', '#fbf1dc') + // huivi, letit ja pisamat
    p('M27 45c-9 14-9 32-6 42c3 6 9 5 10-1c-2-12-1-26 3-36z', '#f0b94a') + p('M73 45c9 14 9 32 6 42c-3 6-9 5-10-1c2-12 1-26-3-36z', '#d99a2c') + e(26, 84, 5, 3, '#d8433f') + e(74, 84, 5, 3, '#a92b30') +
    head('#fbd3ae', '#eeb288') + p('M28 44c4-14 16-16 24-16c10 0 17 5 20 16c-9-2-14-6-18-11c-5 6-14 10-26 11z', '#f6c75c') +
    p('M24 42c0-38 52-38 52 0c-8-17-44-17-52 0z', '#e2504a') + p('M62 17c10 5 15 14 14 25c-3-7-8-10-13-12z', '#b5343a') + [[36, 25], [48, 20], [60, 24], [68, 33], [31, 34]].map(q => e(q[0], q[1], 2, 2, '#fff3d6')).join('') +
    eyes(47) + e(36, 56, 5, 3, '#f59a86', 'opacity=".7"') + e(64, 56, 5, 3, '#f08a78', 'opacity=".7"') + [[43, 53], [47, 55], [53, 55], [57, 53]].map(q => e(q[0], q[1], .9, .9, '#c98254')).join('') + p('M42 59c4 7 12 7 16 0z', '#a8322f') + p('M44 59.500h12l-1.500 2h-9z', '#fff'),
  veikko: () => p('M8 104c2-24 20-30 42-30s40 6 42 30z', '#2456a4') + p('M37 75l13 12 13-12 3 6-16 14-16-14z', '#e8effa') + p('M47 86h6l3 18H44z', '#f3bf12') + l('M22 80L70 104', '#7a4a22', 6) + // lakki, viikset ja laukun hihna
    head('#f3bf96', '#d99a70', 49) + p('M29 47c-2-8 2-14 5-16h32c4 3 7 9 5 16l-4-7H33z', '#8a5a34') +
    p('M24 33c2-22 50-22 52 0c-10-5-42-5-52 0z', '#2f6bc4') + p('M60 17c10 3 15 9 16 16c-4-2-8-3-13-3.500z', '#1d4688') + p('M24 32c12-5 40-5 52 0l1 6c-14-5-40-5-54 0z', '#f3bf12') + p('M23 38c14-6 40-6 54 0c-8 5-15 6-27 6s-19-1-27-6z', '#173a70') + p('M44 21h12v8H44z', '#f3bf12') + l('M44 21l6 4.500 6-4.500', '#173a70', 1.4) +
    eyes(50) + e(39, 50, 7.500, 7, 'rgba(255,255,255,.22)', 'stroke="#4a3322" stroke-width="1.8"') + e(61, 50, 7.500, 7, 'rgba(255,255,255,.22)', 'stroke="#4a3322" stroke-width="1.8"') + l('M46.500 49.500q3.500-2 7 0', '#4a3322', 1.8) + p('M46 55c1 5 7 5 8 0z', '#dd9468') + p('M50 59c-6-3-14-1-19 6c7 2 14 1 19-3c5 4 12 5 19 3c-5-7-13-9-19-6z', '#8a5a34') + l('M45 68q5 3 10 0', '#8c3b2e', 2),
  lempi: () => p('M8 104c2-24 20-30 42-30s40 6 42 30z', '#6f3fa0') + p('M34 76c4 8 28 8 32 0l4 8c-8 10-32 10-40 0z', '#f4ecff') + p('M46 88h8v5c5 2 5 7 5 9H41c0-2 0-7 5-9z', '#f0b93a') + // nuttura, kaulus ja kello
    e(50, 13, 13, 10, '#c9ccd6') + e(54, 14, 8, 7, '#a9adbb') + p('M24 50c-4-40 56-40 52 0c2 8 0 14-3 16c0-14-2-24-10-29c-8-5-18-5-26 0c-8 5-10 15-10 29c-3-2-5-8-3-16z', '#d7dae3') + head('#f8d6bd', '#e3ae90', 49) + p('M28 47c0-28 44-28 44 0c-5-10-12-14-22-14s-17 4-22 14z', '#d7dae3') + p('M52 27c13 0 20 9 20 20c-3-7-8-11-14-13z', '#b6bac8') +
    l('M34 43q5-4 10-1M56 42q5-3 10 1', '#9a9dab', 2) + eyes(51, '#30405a') + e(39, 51, 8.500, 8.500, 'rgba(255,255,255,.25)', 'stroke="#c08a1e" stroke-width="1.7"') + e(61, 51, 8.500, 8.500, 'rgba(255,255,255,.25)', 'stroke="#c08a1e" stroke-width="1.7"') + l('M47.500 50q2.500-2 5 0', '#c08a1e', 1.7) + e(35, 61, 4.500, 2.700, '#ee9d92', 'opacity=".7"') + e(65, 61, 4.500, 2.700, '#e58d84', 'opacity=".7"') + l('M43 65q7 5.500 14 0', '#a5444a', 2.300) + l('M31 57q-1 3 1 5M69 57q1 3-1 5', '#d79c80', 1.300),
  taisto: () => p('M2 104c2-26 22-32 48-32s46 6 48 32z', '#3a3f4c') + l('M22 82v22M78 82v22', '#1f2330', 5) + p('M30 74l20 12 20-12 4 5-24 17-24-17z', '#c0392f') + // parta, pipo ja timpurinkynä
    head('#eab38c', '#cc8a62', 46) + p('M27 46c0 34 10 44 23 44s23-10 23-44c-3 8-7 11-12 11c-6 0-7-3-11-3s-5 3-11 3c-5 0-9-3-12-11z', '#7a4424') + p('M73 46c0 34-10 44-23 44c12-8 15-22 15-33c3-1 6-4 8-11z', '#5a2f18') + l('M38 68q2 8 6 13M61 66q-1 9-5 15M50 72v12', '#9a5c34', 1.700) +
    p('M38 60c5-5 9-4 12-2c3-2 7-3 12 2c-5 4-9 3-12 2c-3 1-7 2-12-2z', '#93552d') + l('M45 65q5 2.500 10 0', '#4a1d14', 2.400) + p('M24 38c-2-34 54-34 52 0c-12-6-40-6-52 0z', '#4f7a4a') + p('M58 12c13 4 19 14 18 26c-4-2-7-3-11-3.800z', '#365a35') + p('M23 34c14-6 40-6 54 0v8c-14-6-40-6-54 0z', '#6c9b62') + l('M32 33v7M41 31v7M50 30.500v7M59 31v7M68 33v7', '#4f7a4a', 2) +
    l('M33 43l11 2M67 43l-11 2', '#5a2f18', 3) + eyes(49) + p('M46 51c-1 6 9 6 8 0z', '#d28d66') + p('M70 38l16-9 2 3-16 9z', '#e23b2f') + p('M86 29l4-1-2 4z', '#f3d9a8'),
  ahti: () => p('M6 104c2-26 20-32 44-32s42 6 44 32z', '#1f7a6a') + l('M18 92q8-5 16 0t16 0t16 0t16 0M14 100q9-5 18 0t18 0t18 0t18 0', '#5cc0ab', 2) + // kaislakruunu, vihreä parta ja lumme
    p('M22 52c-8 22-4 36 4 44h48c8-8 12-22 4-44z', '#4f8f86') + head('#cfe3cf', '#9cc3b4', 48) + p('M27 48c-3 40 10 52 23 52s26-12 23-52c-3 9-7 12-12 12c-6 0-7-3-11-3s-5 3-11 3c-5 0-9-3-12-12z', '#7fc0ae') + p('M73 48c3 40-10 52-23 52c12-9 16-26 15-40c3-1 6-4 8-12z', '#559c8d') + l('M36 70q0 14 6 22M44 73q0 13 3 22M57 72q1 12-3 22M65 68q1 14-6 23', '#a9ddcd', 1.700) +
    p('M37 62c5-6 10-5 13-3c3-2 8-3 13 3c-5 4-10 3-13 2c-3 1-8 2-13-2z', '#a9ddcd') + l('M45 67q5 2.500 10 0', '#2a5a52', 2.200) + p('M26 44c0-28 48-28 48 0c-6-11-14-13-24-13s-18 2-24 13z', '#6aaf9f') +
    [[28, 34, 20, 4], [38, 29, 34, 0], [50, 28, 50, -3], [62, 29, 66, 0], [72, 34, 80, 4]].map(q => l(`M${q[0]} ${q[1]}L${q[2]} ${q[3] + 6}`, '#7fae3d', 2.600) + l(`M${(q[0] + q[2]) / 2} ${(q[1] + q[3]) / 2 + 3}L${q[2]} ${q[3] + 7}`, '#7a4a22', 5)).join('') + p('M23 38c15-9 39-9 54 0l-2 6c-14-8-36-8-50 0z', '#c8a24a') +
    p('M50 44c-9-1-13-6-13-11c4 0 6 1 8 3c0-4 2-7 5-9c3 2 5 5 5 9c2-2 4-3 8-3c0 5-4 10-13 11z', '#fff') + p('M50 44c-4-2-5-6-4-9l4-5 4 5c1 3 0 7-4 9z', '#ffe3ee') + e(50, 40, 2.500, 2, '#f6c33a') + l('M33 47q6-4 11 0M56 47q6-4 11 0', '#4f8f86', 3) + eyes(52, '#0f5f73'),
};
const BG = { aino: ['#ffe2a6', '#f3a95c'], veikko: ['#d7ecff', '#7db7ea'], lempi: ['#f3dcff', '#b890dd'], taisto: ['#ffe0c2', '#d98e54'], ahti: ['#bff0e2', '#2f8f9b'] };
let uid = 0;
function face(id) { const i = 'f' + ++uid, b = BG[id]; return `<svg class="face" viewBox="0 0 100 100" aria-hidden="true"><defs><clipPath id="${i}"><circle cx="50" cy="50" r="50"/></clipPath><linearGradient id="${i}g" x1="0" y1="0" x2="0" y2="1"><stop stop-color="${b[0]}"/><stop offset="1" stop-color="${b[1]}"/></linearGradient></defs><g clip-path="url(#${i})"><rect width="100" height="100" fill="url(#${i}g)"/>${FACE[id]()}</g></svg>`; }
const STAR = 'M12 2.200l3 6.300 6.900.9-5 4.800 1.200 6.800L12 17.700 5.900 21l1.200-6.800-5-4.800 6.900-.9z';
const star = on => `<svg viewBox="0 0 24 24" class="star${on ? ' on' : ''}" aria-hidden="true"><path d="${STAR}"/></svg>`;
const stars = (b, big) => `<span class="stars${big ? ' big' : ''}" role="img" aria-label="${(b & 1) + (b >> 1 & 1) + (b >> 2 & 1)} tähteä kolmesta">${[1, 2, 4].map(q => star(b & q)).join('')}</span>`;

/* Järvimaan kartta: kesäyön järvi ja viisi saarta. pos = saarten paikat (0–1) */
function paint(cv, D, pos, won, top) {
  const w = cv.clientWidth, h = cv.clientHeight; if (!w) return; cv.width = w * D; cv.height = h * D; const c = cv.getContext('2d'); c.scale(D, D);
  const A = ART, g = c.createLinearGradient(0, 0, 0, h), y0 = top; g.addColorStop(0, '#8fb9d9'); g.addColorStop(y0 / h * .55, '#ffd3a1'); g.addColorStop(y0 / h * .98, '#ffb27c'); g.addColorStop(y0 / h, '#e9a58a'); g.addColorStop(Math.min(1, y0 / h + .12), '#4f9dba'); g.addColorStop(1, '#1b5f86'); c.fillStyle = g; c.fillRect(0, 0, w, h);
  A.ell(c, 1, w * .5, y0 - 12, 26, 26, '#fff1c4');
  const hill = (y, a, f, col, ph) => { c.beginPath(); c.moveTo(0, y0); for (let i = 0; i <= 60; i++) { const u = i / 60; c.lineTo(u * w, y - a * (Math.sin(u * f + ph) * .6 + Math.sin(u * f * 2.7 + ph * 2) * .4)); } c.lineTo(w, y0); c.fillStyle = col; c.fill(); };
  hill(y0 - 13, 13, 6, '#7d9fb0', .4); hill(y0 - 6, 7, 9, '#4c7f7c', 2.3);
  c.fillStyle = 'rgba(255,232,180,.5)'; for (let i = 0; i < 11; i++) { const ww = 74 - i * 4 + (i % 3) * 14; c.fillRect(w * .5 - ww / 2 + (i % 2 ? 7 : -6), y0 + 5 + i * 8, ww, 2.200); }
  c.strokeStyle = 'rgba(190,228,240,.34)'; c.lineWidth = 2; c.lineCap = 'round'; const r = RM.rng(7); for (let i = 0; i < w * h / 5200; i++) { const x = r() * w, y = y0 + 26 + r() * (h - y0 - 30), q = 9 + r() * 14; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + q / 2, y - 5, x + q, y); c.stroke(); }
  const P = pos.map(q => [q[0] * w, q[1] * h]);
  for (let i = 0; i + 1 < P.length; i++) { const [a, b] = [P[i], P[i + 1]], mx = (a[0] + b[0]) / 2 + (b[1] - a[1]) * .22, my = (a[1] + b[1]) / 2 + (h > w ? 14 : 0); c.beginPath(); c.moveTo(a[0], a[1]); c.quadraticCurveTo(mx, my, b[0], b[1]); c.setLineDash([2, 13]); c.lineWidth = 6; c.strokeStyle = i < won ? '#ffd45c' : 'rgba(255,255,255,.55)'; c.stroke(); c.setLineDash([]); }
  const lily = (x, y, s, fl) => { A.ell(c, 1, x + 1, y + 2, s, s * .5, 'rgba(8,45,66,.35)'); c.beginPath(); c.moveTo(x, y); c.ellipse(x, y, s, s * .5, 0, .35, 5.900); c.closePath(); c.fillStyle = '#5da84f'; c.fill(); if (fl) { for (const q of [-.5, 0, .5]) A.ell(c, 1, x + q * s * .7, y - s * .32, s * .26, s * .4, '#fff', q); A.ell(c, 1, x, y - s * .25, s * .16, s * .14, '#ffd45c'); } };
  const reed = (x, y, s) => { c.lineCap = 'round'; for (const [a, b] of [[-6, -26], [-1, -34], [5, -29], [10, -22]]) { c.beginPath(); c.moveTo(x + a * .4 * s, y); c.lineTo(x + a * s, y + b * s); c.lineWidth = 2 * s; c.strokeStyle = '#6f9c3c'; c.stroke(); c.beginPath(); c.moveTo(x + a * .95 * s, y + b * s); c.lineTo(x + a * .85 * s, y + (b + 9) * s); c.lineWidth = 4.500 * s; c.strokeStyle = '#7a4a22'; c.stroke(); } };
  const rock = (x, y, s) => { A.ell(c, 1, x + 3, y + 2, s, s * .42, 'rgba(8,45,66,.35)'); A.ell(c, 1, x, y - s * .25, s, s * .6, '#7f8a8e'); A.ell(c, 1, x - s * .2, y - s * .42, s * .66, s * .36, '#b9c3c4'); };
  const deco = [
    (x, y, R) => { A.birch(c, 1, x - R * .82, y - 2, 52); A.birch(c, 1, x + R * .74, y - 8, 58); A.spruce(c, 1, x + R * .93, y + 9, 44); for (const [a, b] of [[-.6, .2], [-.72, .3], [-.5, .42], [.6, .3]]) { A.ell(c, 1, x + a * R, y + b * 46, 9, 7, '#4b8b3c'); for (const q of [-4, 1, 5]) A.ell(c, 1, x + a * R + q, y + b * 46 - 1 + q % 3, 2, 2, '#3b4fa8'); } },
    (x, y, R) => { c.beginPath(); c.moveTo(x - R * .95, y + 20); c.quadraticCurveTo(x, y + 44, x + R * .96, y + 12); c.lineWidth = 13; c.strokeStyle = '#c3b88f'; c.stroke(); c.lineWidth = 9; c.strokeStyle = '#4a4f57'; c.stroke(); c.setLineDash([7, 7]); c.lineWidth = 1.500; c.strokeStyle = '#f7f4e6'; c.stroke(); c.setLineDash([]); A.house(c, 1, x + R * .74, y + 2, 44); A.birch(c, 1, x - R * .8, y - 4, 50); A.poly(c, 1, [[x - R * .56, y + 14], [x - R * .52, y + 14], [x - R * .52, y - 6], [x - R * .56, y - 6]], '#6b4a2c'); A.poly(c, 1, [[x - R * .64, y - 5], [x - R * .44, y - 5], [x - R * .44, y - 18], [x - R * .64, y - 18]], '#f3bf12'); },
    (x, y, R) => { A.church(c, 1, x + R * .72, y + 12, 58); A.spruce(c, 1, x - R * .86, y, 54); A.birch(c, 1, x - R * .66, y + 14, 42, 1); for (let i = 0; i < 6; i++) rock(x + R * (.42 + i * .1), y + 26 - i * 2.500, 5); },
    (x, y, R) => { A.aitta(c, 1, x + R * .78, y + 10, 46); A.house(c, 1, x - R * .76, y + 4, 46, 1); for (let i = 0; i < 9; i++) { const q = x - R * .7 + i * R * .175, z = y + 30 + Math.sin(i / 8 * 3.140) * 8; A.poly(c, 1, [[q - 4, z], [q + 4, z], [q + 4, z - 15], [q, z - 20], [q - 4, z - 15]], '#a06a41'); A.poly(c, 1, [[q - 4, z], [q - 1, z], [q - 1, z - 18], [q - 4, z - 15]], '#d39a63'); } },
    (x, y, R) => { rock(x - R * .8, y + 14, 17); rock(x + R * .82, y + 6, 20); rock(x + R * .6, y + 24, 11); reed(x - R * .95, y + 4, 1.100); reed(x + R * 1.040, y + 20, 1.150); reed(x - R * .56, y + 34, .9); A.spruce(c, 1, x + R * .58, y - 6, 48); lily(x - R * 1.120, y + 34, 13, 1); lily(x + R * .86, y + 46, 12, 1); lily(x + R * 1.180, y + 38, 9); },
  ];
  const R = Math.min(112, w * (h > w || pos[1][0] > .5 ? .27 : .115));
  P.forEach(([x, y], i) => {
    A.ell(c, 1, x, y + 13, R * 1.230, 56, 'rgba(130,205,222,.35)'); A.ell(c, 1, x, y + 14, R * 1.100, 48, '#8a6a42'); A.ell(c, 1, x, y + 8, R * 1.100, 47, '#ecd49a'); A.ell(c, 1, x, y + 4, R * 1.010, 41, '#5c9b50'); A.ell(c, 1, x - 4, y + 1, R * .95, 36, '#77b862'); A.ell(c, 1, x + R * .3, y - 8, R * .4, 13, '#92cc78');
    deco[i](x, y, R);
  });
  for (const [a, b, s, f] of [[.86, .335, 12, 1], [.93, .35, 8, 0], [.09, .465, 12, 1], [.17, .482, 8, 0], [.9, .635, 11, 1], [.1, .775, 12, 1], [.88, .9, 10, 0]]) if (h > w) lily(a * w, b * h, s, f);
}
window.KARTTA = { face, star, stars, paint };
})();
