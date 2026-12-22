/* Ruskamaa – kuvitus. Kaikki piirretään koodilla: rakennukset, puut ja kivet pysyvät
   pystyssä vaikka laatta kääntyy, ja valo tulee aina vasemmalta ylhäältä. */
(function () {
'use strict';
const { T, C, R, W, F, M, G, rotP, bez3, rng } = RM;
const TAU = Math.PI * 2;

const INK = {
  ground: '#84b84a', groundHi: '#9bca5c', groundLo: '#73a740', crop: '#a7d168', crop2: '#6a9e3b', heath: '#b8502c', heath2: '#d06a34', tick: '#568a30',
  water: '#1f6377', waterHi: '#3b8ea0', bank: '#5d8a38', foam: '#a9d8da',
  asphalt: '#4a4f57', asphaltHi: '#5b616a', verge: '#c3b88f', line: '#f7f4e6', concrete: '#d5d8d3',
  yard: '#6a4644', yardHi: '#815853', post: '#a06a41', postHi: '#d39a63', postLo: '#3b2320',
  wall: '#b23a2a', wallLo: '#842418', trim: '#f6ead2', turf: '#86a24a', turfHi: '#a9c15f', turfLo: '#5c7a35',
  gold: '#f4bd3a', goldLo: '#b97a16', stone: '#cfd3cd', stoneLo: '#7f8a88', moss: '#8d9d5a',
  spruce: '#2f5a43', spruceLo: '#1e4032', spruceHi: '#4a7a57', birch: '#f5cf47', birchLo: '#d99a25', bark: '#fbf5e8',
  leaf: '#4c7d3d', leafLo: '#36602f', berry: '#f47a1c', berryHi: '#ffc070', shadow: 'rgba(25,45,20,.34)', birchTip: '#ffe58a', redTip: '#e88a4a', row: '#8cbd4f', row2: '#93c355', bloom: '#ffd84a', flora: '', lawn: '#a9cf6d', yardLo: '#5b3a3a',
  sea: '#17454e', seaLine: '#1f5560', shore: '#3f7f86', deep: '#0c2f37',
};
/* Maiden värimaailmat: sama kuvitus, eri värit */
const BASE = { ...INK }, LANDS = {
  jarvi: { ground: '#69ad5c', groundHi: '#86c776', groundLo: '#57994f', crop: '#b7d97a', crop2: '#5f9a48', tick: '#3f8046', row: '#9cc761', row2: '#a5cf6a', bloom: '#c79be8', heath: '#b7cfa4', heath2: '#eff5e2', redTip: '#ffffff', birch: '#86c94f', birchLo: '#54993a', birchTip: '#c0ec84',
    water: '#2580b0', waterHi: '#63bcdc', bank: '#4a8d4a', foam: '#e2f6fb', turf: '#6fa650', turfHi: '#97c96a', turfLo: '#4b7d3a', sea: '#22698d', seaLine: '#3180a5', shore: '#7cc6d6', deep: '#0f3d58' },
  aavikko: { flora: 'aavikko', ground: '#e2ba70', groundHi: '#eecb88', groundLo: '#d0a357', crop: '#c6c572', crop2: '#a9a04e', tick: '#b48742', row: '#aeb055', row2: '#b6b85e', bloom: '#ff7f5c', lawn: '#c3c76c', yard: '#8a4a34', yardHi: '#a35f42', yardLo: '#743c2b', post: '#c9a06a', postHi: '#efcf98', postLo: '#6d4524',
    wall: '#f3e2bd', wallLo: '#cbb082', trim: '#4f8b95', turf: '#d5763c', turfHi: '#ee9b5c', turfLo: '#a44f28', shadow: 'rgba(90,50,15,.3)', sea: '#a5642f', seaLine: '#bb7a42', shore: '#f2d79c', deep: '#5e3317' },
  tulivuori: { flora: 'tulivuori', ground: '#6d656c', groundHi: '#80777e', groundLo: '#5b535a', crop: '#8d8069', crop2: '#6b5f50', tick: '#494149', row: '#75694f', row2: '#7c7056', bloom: '#ff9b45', lawn: '#8b8578', yard: '#a3512f', yardHi: '#bd6a41', yardLo: '#873f23', post: '#4d4650', postHi: '#8d8590', postLo: '#221d25',
    wall: '#e6ddd0', wallLo: '#ab9f92', trim: '#ffb347', turf: '#454a58', turfHi: '#6b7284', turfLo: '#2f333e', verge: '#d9bf86', asphalt: '#2b2d34', asphaltHi: '#3b3e47', water: '#f0601a', waterHi: '#ffc83e', bank: '#33242a', foam: '#fff4bd', shadow: 'rgba(15,5,10,.4)', sea: '#2b1a22', seaLine: '#4b2730', shore: '#9a4527', deep: '#120a0e' },
};
let landNow = null;
function land(id) { if (landNow === id) return; landNow = id; Object.assign(INK, BASE, LANDS[id] || {}); cache.clear(); }

function pathOf(ctx, pts, S) { ctx.moveTo(pts[0][0] * S, pts[0][1] * S); for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0] * S, pts[i][1] * S); }
function poly(ctx, S, pts, fill) { ctx.beginPath(); pathOf(ctx, pts, S); ctx.closePath(); ctx.fillStyle = fill; ctx.fill(); }
function ell(ctx, S, x, y, rx, ry, fill, a = 0) { ctx.beginPath(); ctx.ellipse(x * S, y * S, rx * S, ry * S, a, 0, TAU); ctx.fillStyle = fill; ctx.fill(); }
function stroke(ctx, S, pts, w, col, dash, off) { ctx.beginPath(); pathOf(ctx, pts, S); ctx.lineWidth = w * S; ctx.strokeStyle = col; ctx.setLineDash(dash ? dash.map(d => d * S) : []); ctx.lineDashOffset = (off || 0) * S; ctx.stroke(); ctx.setLineDash([]); }

/* ---------- Esineet (x,y = jalan paikka, u = koko) ---------- */
function limb(c, S, pts, w, col) { c.beginPath(); pathOf(c, pts, S); c.lineWidth = w * S; c.strokeStyle = col; c.lineCap = c.lineJoin = 'round'; c.stroke(); }
function cactus(c, S, x, y, u) {
  ell(c, S, x + u * .16, y + u * .03, u * .34, u * .1, INK.shadow);
  for (const [w, o, col] of [[.2, 0, '#2f6b45'], [.13, -.025, '#4f9a5c'], [.03, -.055, '#a5d694']]) { limb(c, S, [[x + o * u, y], [x + o * u, y - u * .85]], w * u, col); limb(c, S, [[x + o * u, y - u * .32], [x + (o - .27) * u, y - u * .38], [x + (o - .27) * u, y - u * .62]], w * .72 * u, col); limb(c, S, [[x + o * u, y - u * .46], [x + (o + .26) * u, y - u * .52], [x + (o + .26) * u, y - u * .74]], w * .72 * u, col); }
  ell(c, S, x, y - u * .96, u * .08, u * .06, '#ff7f9c'); ell(c, S, x + u * .26, y - u * .82, u * .06, u * .045, '#ffb0c2');
}
function palm(c, S, x, y, u) {
  ell(c, S, x + u * .2, y + u * .02, u * .4, u * .11, INK.shadow); limb(c, S, [[x, y], [x + u * .05, y - u * .4], [x + u * .02, y - u * .78]], u * .1, '#7a4d28'); limb(c, S, [[x - u * .015, y], [x + u * .035, y - u * .4], [x + u * .005, y - u * .78]], u * .045, '#b98350');
  for (const [a, b, k] of [[-.5, -.62, '#3d7f42'], [.52, -.62, '#357240'], [-.42, -.98, '#5aa552'], [.44, -.98, '#4a9148'], [-.12, -1.16, '#79c063'], [.2, -1.14, '#5aa552']]) { c.beginPath(); c.moveTo(x * S, (y - u * .8) * S); c.quadraticCurveTo((x + a * .5 * u) * S, (y + (b - .28) * u) * S, (x + a * u) * S, (y + b * u) * S); c.quadraticCurveTo((x + a * .45 * u) * S, (y + (b + .02) * u) * S, x * S, (y - u * .74) * S); c.fillStyle = k; c.fill(); }
  ell(c, S, x - u * .05, y - u * .74, u * .055, u * .055, '#8a4a22'); ell(c, S, x + u * .07, y - u * .73, u * .05, u * .05, '#6b3518');
}
function snag(c, S, x, y, u) { // palanut kelo
  ell(c, S, x + u * .16, y + u * .02, u * .34, u * .1, INK.shadow); const p = (q, w) => { limb(c, S, q.map(([a, b]) => [x + a * u, y + b * u]), w * u, '#1b161c'); limb(c, S, q.map(([a, b]) => [x + (a - .02) * u, y + b * u]), w * .4 * u, '#5e5560'); };
  p([[0, 0], [.02, -.95]], .12); p([[0, -.38], [-.26, -.62], [-.24, -.78]], .07); p([[.02, -.52], [.25, -.72], [.3, -.92]], .07); p([[.01, -.72], [-.13, -.94]], .05); ell(c, S, x + u * .3, y - u * .95, u * .05, u * .05, '#ff8a2a'); ell(c, S, x - u * .24, y - u * .8, u * .04, u * .04, '#ffc24a');
}
function ember(c, S, x, y, u) { // tulenvärinen pensaspuu
  ell(c, S, x + u * .2, y + u * .02, u * .38, u * .12, INK.shadow); limb(c, S, [[x, y], [x, y - u * .5]], u * .1, '#2a1f24');
  ell(c, S, x + u * .05, y - u * .68, u * .34, u * .36, '#a3321a'); ell(c, S, x - u * .03, y - u * .73, u * .28, u * .3, '#e2572b'); ell(c, S, x - u * .1, y - u * .82, u * .13, u * .13, '#ffa04d');
}
function boulder(c, S, x, y, u) { ell(c, S, x + u * .2, y + u * .04, u * .6, u * .2, INK.shadow); const d = INK.flora === 'aavikko'; poly(c, S, [[x - u * .5, y], [x - u * .38, y - u * .42], [x, y - u * .62], [x + u * .4, y - u * .4], [x + u * .52, y]], d ? '#a9672f' : '#2c242c'); poly(c, S, [[x - u * .5, y], [x - u * .38, y - u * .42], [x, y - u * .62], [x + u * .02, y - u * .2]], d ? '#d69553' : '#564a55'); }
function spruce(c, S, x, y, u) {
  if (INK.flora) return INK.flora === 'aavikko' ? cactus(c, S, x, y, u) : snag(c, S, x, y, u);
  ell(c, S, x + u * .22, y + u * .02, u * .42, u * .13, INK.shadow);
  poly(c, S, [[x - u * .06, y + u * .04], [x + u * .06, y + u * .04], [x + u * .05, y - u * .2], [x - u * .05, y - u * .2]], '#5a3520');
  for (let i = 0; i < 3; i++) {
    const w = u * (.42 - i * .1), b = y - u * (.12 + i * .3), h = u * .5;
    poly(c, S, [[x - w, b], [x + w, b], [x, b - h]], INK.spruce);
    poly(c, S, [[x + w * .1, b], [x + w, b], [x, b - h]], INK.spruceLo);
    poly(c, S, [[x - w, b], [x - w * .55, b], [x, b - h]], INK.spruceHi);
  }
}
function birch(c, S, x, y, u, red) {
  if (INK.flora) return INK.flora === 'aavikko' ? palm(c, S, x, y, u * 1.05) : ember(c, S, x, y, u);
  ell(c, S, x + u * .22, y + u * .02, u * .4, u * .12, INK.shadow);
  poly(c, S, [[x - u * .055, y + u * .04], [x + u * .055, y + u * .04], [x + u * .035, y - u * .6], [x - u * .035, y - u * .6]], INK.bark);
  poly(c, S, [[x - u * .05, y - u * .1], [x + u * .03, y - u * .12], [x + u * .03, y - u * .17]], '#4b3a34');
  const a = red ? INK.heath2 : INK.birch, b = red ? INK.heath : INK.birchLo;
  ell(c, S, x + u * .05, y - u * .72, u * .34, u * .4, b); ell(c, S, x - u * .03, y - u * .77, u * .29, u * .34, a);
  ell(c, S, x - u * .1, y - u * .88, u * .11, u * .13, red ? INK.redTip : INK.birchTip);
}
function house(c, S, x, y, u, flip) { // hirsitupa turvekatolla
  const w = u * .5, h = u * .34, d = u * .34, f = flip ? -1 : 1, X = v => x + v * f;
  ell(c, S, x + u * .12, y + u * .03, u * .66, u * .16, 'rgba(30,12,12,.4)');
  poly(c, S, [[X(-w), y], [X(-w * .1), y], [X(-w * .1), y - h], [X(-w * .55), y - h - d * .75], [X(-w), y - h]], INK.wall);
  poly(c, S, [[X(-w * .1), y], [X(w), y - u * .05], [X(w), y - h], [X(-w * .1), y - h]], INK.wallLo);
  poly(c, S, [[X(-w * .66), y], [X(-w * .42), y], [X(-w * .42), y - h * .62], [X(-w * .66), y - h * .62]], INK.trim);
  poly(c, S, [[X(w * .28), y - h * .35], [X(w * .58), y - h * .4], [X(w * .58), y - h * .8], [X(w * .28), y - h * .78]], '#ffd978');
  poly(c, S, [[X(-w * .55), y - h - d * .95], [X(w * .62), y - h - d * 1.05], [X(w * 1.12), y - h * .85], [X(-w * .02), y - h * .8]], INK.turf);
  poly(c, S, [[X(-w * .55), y - h - d * .95], [X(w * .62), y - h - d * 1.05], [X(w * .75), y - h - d * .75], [X(-w * .42), y - h - d * .62]], INK.turfHi);
  poly(c, S, [[X(-w * .55), y - h - d * .95], [X(-w * 1.13), y - h * .78], [X(-w * .98), y - h * .7], [X(-w * .55), y - h - d * .68], [X(-w * .02), y - h * .8]], INK.turfLo);
}
// Kuntien vaakunat (Wikimedia Commons, PD-Coa-Finland): yksi jokaiselle vaakunalaatalle
const ARMS = ['Kempele', 'Tyrnävä', 'Liminka', 'Muhos', 'Ii', 'Kuusamo', 'Rovaniemi', 'Joensuu', 'Hailuoto', 'Kajaani'], armsImg = new Image(), ARM0 = {};
// saman laatan kappaleet saavat eri vaakunat; aidossa sarjassa laattoja on kymmenen
T.forEach((d, t) => { const i = { 'linna4': [0], 'linna3-aitta': [1], 'linna3-portti-aitta': [2, 8], 'kulma-aitta': [3, 4], 'kulma-aitta-marja': [4], 'kulma-tie-aitta': [5, 6], 'käytävä-aitta': [7, 9] }[d.id]; if (i) ARM0[t] = i; });
armsImg.onload = () => { cache.clear(); window.ART.ready = true; window.ART.onload && window.ART.onload(); }; armsImg.src = 'vaakunat.webp?v=5';
const armOf = (t, v) => ARM0[t] === undefined ? -1 : ARM0[t][Math.min(v || 0, ARM0[t].length - 1)];
function arms(c, S, x, y, w, i) { // kilpi, jonka keskikohta on (x, y)
  const h = w * 1.15, X = x - w / 2, Y = y - h / 2, sh = (g) => { c.beginPath(); c.moveTo((X - g) * S, (Y - g) * S); c.lineTo((X + w + g) * S, (Y - g) * S); c.lineTo((X + w + g) * S, (Y + h * .55) * S); c.bezierCurveTo((X + w + g) * S, (Y + h * .86) * S, (x + w * .26) * S, (Y + h + g) * S, x * S, (Y + h + g) * S); c.bezierCurveTo((x - w * .26) * S, (Y + h + g) * S, (X - g) * S, (Y + h * .86) * S, (X - g) * S, (Y + h * .55) * S); c.closePath(); };
  c.save(); c.translate(S * .009, S * .013); sh(.012); c.fillStyle = 'rgba(25,8,8,.5)'; c.fill(); c.restore();
  sh(.013); c.fillStyle = '#f6e3b0'; c.fill(); c.strokeStyle = '#6b4a1a'; c.lineWidth = Math.max(.6, S * .006); c.stroke();
  if (armsImg.complete && armsImg.naturalWidth) { c.imageSmoothingQuality = 'high'; c.drawImage(armsImg, i * 160, 0, 160, 184, X * S, Y * S, w * S, h * S); } else { sh(0); c.fillStyle = '#2c5aa0'; c.fill(); }
}
function playground(c, S, x, y) { // suomalainen leikkipuisto: hiekka, keinut, liukumäki, hiekkalaatikko
  const P = (pts, f) => poly(c, S, pts.map(([a, b]) => [x + a, y + b]), f), L = (a, b, d, e, w, col) => { c.beginPath(); c.moveTo((x + a) * S, (y + b) * S); c.lineTo((x + d) * S, (y + e) * S); c.lineWidth = w * S; c.strokeStyle = col; c.lineCap = 'round'; c.stroke(); };
  ell(c, S, x + .008, y + .022, .152, .118, INK.shadow); ell(c, S, x, y + .012, .15, .115, '#a8743c'); ell(c, S, x, y + .01, .138, .104, '#ecd49a');
  // keinut
  L(-.112, .035, -.09, -.085, .012, '#c8202c'); L(-.068, .035, -.09, -.085, .012, '#e23a3f'); L(-.002, .035, .02, -.085, .012, '#c8202c'); L(.042, .035, .02, -.085, .012, '#e23a3f'); L(-.092, -.085, .022, -.085, .014, '#2f6fd0');
  for (const [q, k] of [[-.055, -.008], [-.015, .01]]) { L(q - .011, -.082, q - .011 + k, .002, .004, '#4a4a55'); L(q + .011, -.082, q + .011 + k, .002, .004, '#4a4a55'); L(q - .014 + k, .003, q + .014 + k, .003, .012, '#2b2f3a'); }
  // liukumäki
  L(.066, .05, .066, -.055, .01, '#3f8f4a'); L(.092, .045, .092, -.055, .01, '#357a40'); for (const b of [.025, 0, -.025]) L(.067, b, .091, b, .006, '#d9efc9');
  P([[.056, -.055], [.102, -.055], [.079, -.098]], '#e23a3f'); P([[.09, -.05], [.104, -.052], [.135, .035], [.112, .045]], '#f5b81c'); P([[.09, -.05], [.095, -.051], [.12, .042], [.112, .045]], '#c98a08');
  // hiekkalaatikko
  P([[-.05, .05], [.035, .05], [.048, .098], [-.064, .098]], '#8a5a2c'); P([[-.041, .057], [.027, .057], [.036, .09], [-.051, .09]], '#fbeec4'); ell(c, S, x - .012, y + .072, .017, .011, '#e6cb86'); P([[.006, .064], [.024, .064], [.021, .082], [.009, .082]], '#2f6fd0');
}
function aitta(c, S, x, y, u) { // riista-aitta jalkojen päällä, kultainen katto
  ell(c, S, x + u * .08, y + u * .02, u * .5, u * .14, 'rgba(30,12,12,.42)');
  for (const q of [-.28, .28]) poly(c, S, [[x + (q - .05) * u, y], [x + (q + .05) * u, y], [x + (q + .1) * u, y - u * .3], [x + (q - .1) * u, y - u * .3]], '#4a2a1c');
  poly(c, S, [[x - u * .38, y - u * .28], [x + u * .38, y - u * .28], [x + u * .38, y - u * .62], [x, y - u * 1.02], [x - u * .38, y - u * .62]], '#8f5a34');
  poly(c, S, [[x - u * .1, y - u * .28], [x + u * .1, y - u * .28], [x + u * .1, y - u * .56], [x - u * .1, y - u * .56]], '#3a2019');
  poly(c, S, [[x, y - u * 1.18], [x - u * .56, y - u * .56], [x - u * .42, y - u * .47], [x, y - u * .92]], INK.gold);
  poly(c, S, [[x, y - u * 1.18], [x + u * .56, y - u * .56], [x + u * .42, y - u * .47], [x, y - u * .92]], INK.goldLo);
  ell(c, S, x, y - u * 1.2, u * .09, u * .09, '#ffe9a6');
}
function church(c, S, x, y, u) { // valkoinen puukirkko: torni vasemmalla, runko oikealla
  const P = (pts, f) => poly(c, S, pts.map(([a, b]) => [x + a * u, y + b * u]), f);
  ell(c, S, x + u * .14, y + u * .02, u * .66, u * .15, 'rgba(25,45,20,.4)');
  P([[-.12, 0], [.6, -.04], [.6, -.34], [-.12, -.34]], '#e2d8bf');
  for (const w of [.04, .22, .4]) { P([[w, -.1], [w + .09, -.105], [w + .09, -.25], [w + .045, -.3], [w, -.25]], '#37505e'); P([[w, -.1], [w + .03, -.1], [w + .03, -.27], [w, -.25]], '#6f93a3'); }
  P([[-.16, -.31], [.68, -.31], [.5, -.68], [-.06, -.68]], '#4b4552');
  P([[-.06, -.68], [.5, -.68], [.53, -.61], [-.08, -.61]], '#6f687a');
  P([[-.46, 0], [-.1, 0], [-.1, -.72], [-.46, -.72]], '#fdf8ea');
  P([[-.19, 0], [-.1, 0], [-.1, -.72], [-.19, -.72]], '#d9cdb1');
  P([[-.36, 0], [-.22, 0], [-.22, -.18], [-.29, -.25], [-.36, -.18]], '#8a4a2a');
  ell(c, S, x - .29 * u, y - .53 * u, .075 * u, .075 * u, '#37505e'); ell(c, S, x - .29 * u, y - .53 * u, .05 * u, .05 * u, '#fdf8ea');
  P([[-.52, -.7], [-.04, -.7], [-.13, -.84], [-.43, -.84]], '#3f8f7c');
  P([[-.41, -.84], [-.15, -.84], [-.28, -1.3]], '#4fa892'); P([[-.26, -.84], [-.15, -.84], [-.28, -1.3]], '#2f7566');
  P([[-.3, -1.24], [-.26, -1.24], [-.26, -1.52], [-.3, -1.52]], '#e6ad2e'); P([[-.36, -1.4], [-.2, -1.4], [-.2, -1.44], [-.36, -1.44]], '#e6ad2e');
}
function barn(c, S, x, y, u) { // harmaantunut heinälato
  const P = (pts, f) => poly(c, S, pts.map(([a, b]) => [x + a * u, y + b * u]), f);
  ell(c, S, x + u * .12, y + u * .02, u * .62, u * .15, 'rgba(25,45,20,.4)');
  P([[-.45, 0], [.5, 0], [.56, -.42], [-.51, -.42]], '#a58d70'); for (const q of [-.3, -.12, .3, .42]) P([[q, 0], [q + .025, 0], [q + .025, -.42], [q, -.42]], '#7d6850');
  P([[-.02, 0], [.22, 0], [.22, -.32], [-.02, -.32]], '#3c2c20'); P([[.02, 0], [.18, 0], [.16, -.14], [.05, -.16]], '#e9c558');
  P([[-.62, -.38], [.66, -.38], [.48, -.78], [-.44, -.78]], '#8f4433'); P([[-.44, -.78], [.48, -.78], [.52, -.69], [-.48, -.69]], '#b8604a');
}
function bale(c, S, x, y, u) { // valkoinen paalimuovikäärö
  if (INK.flora) return boulder(c, S, x, y, u);
  ell(c, S, x + u * .25, y + u * .05, u * .62, u * .24, 'rgba(25,45,20,.35)');
  ell(c, S, x, y - u * .3, u * .5, u * .4, '#c9d0cf'); ell(c, S, x - u * .06, y - u * .34, u * .42, u * .34, '#f6f8f5'); ell(c, S, x + u * .2, y - u * .28, u * .2, u * .28, '#dde3e1');
}
function roundabout(c, S, x, y, tree) {
  ell(c, S, x, y, .112, .112, INK.verge); ell(c, S, x, y, .102, .102, INK.asphalt);
  if (!tree) return;
  ell(c, S, x, y, .052, .052, INK.line); ell(c, S, x, y, .044, .044, INK.groundHi);
}

/* ---------- Laatta ---------- */
function paintTile(ctx, S, t, r, opt = {}) {
  const d = T[t], g = d.geo, rp = p => rotP(p, r), N = d.N, lab = d.lab, rnd = rng(t * 977 + 13);
  const at = p => { const x = Math.floor(p[0] * N), y = Math.floor(p[1] * N); return x < 0 || y < 0 || x >= N || y >= N ? -2 : lab[y * N + x]; };
  const kindAt = p => { const l = at(p); return l >= 0 && l < d.segs.length ? d.segs[l].k : l === -2 ? -2 : 0; };
  ctx.save(); ctx.beginPath(); ctx.rect(0, 0, S, S); ctx.clip(); ctx.lineCap = 'butt'; ctx.lineJoin = 'round';
  // Maa
  ctx.fillStyle = INK.ground; ctx.fillRect(0, 0, S, S);
  for (let i = 0; i < 16; i++) { const p = rp([rnd(), rnd()]); ell(ctx, S, p[0], p[1], .06 + rnd() * .1, .03 + rnd() * .045, i & 1 ? INK.groundHi : INK.groundLo, rnd() * .5 - .25); }
  for (let i = 0; i < 4; i++) { // viljalohkot ja kynnösviivat
    const p = rp([.2 + rnd() * .6, .2 + rnd() * .6]), w = .11 + rnd() * .06, h = .07 + rnd() * .04, a = rnd() * .7 - .35;
    ctx.save(); ctx.translate(p[0] * S, p[1] * S); ctx.rotate(a); ctx.beginPath(); ctx.roundRect(-w * S, -h * S, 2 * w * S, 2 * h * S, .02 * S); ctx.fillStyle = INK.crop; ctx.fill(); ctx.clip();
    ctx.strokeStyle = i & 1 ? INK.row : INK.row2; ctx.lineWidth = .013 * S; for (let y = -h; y < h; y += .032) { ctx.beginPath(); ctx.moveTo(-w * S, y * S); ctx.lineTo(w * S, y * S); ctx.stroke(); } ctx.restore();
  }
  for (let i = 0; i < 26; i++) { const p = rp([rnd(), rnd()]); ell(ctx, S, p[0], p[1], .0075, .007, i % 3 ? '#fff8dc' : INK.bloom); }
  ctx.strokeStyle = INK.tick; ctx.lineWidth = .008 * S;
  for (let i = 0; i < 34; i++) { const p = rp([rnd(), rnd()]); ctx.beginPath(); ctx.moveTo((p[0] - .012) * S, (p[1] - .016) * S); ctx.lineTo(p[0] * S, p[1] * S); ctx.lineTo((p[0] + .012) * S, (p[1] - .02) * S); ctx.stroke(); }
  // Joki
  for (const path of g.rivers) {
    const q = path.map(rp), one = path.length < 20;
    ctx.lineCap = one ? 'round' : 'butt';
    const blob = (rad, col) => { if (one) { const s = d.lake ? 1 : .62, m = rp(d.at || [.5, .5]); ell(ctx, S, m[0], m[1], (.27 * s + rad) , (.24 * s + rad), col); } };
    stroke(ctx, S, q, .2, INK.bank); blob(.03, INK.bank);
    stroke(ctx, S, q, .165, INK.water); blob(.008, INK.water);
    stroke(ctx, S, q, .07, INK.waterHi); blob(-.075, INK.waterHi);
    ctx.lineCap = 'round';
    stroke(ctx, S, q, .012, INK.foam, [.07, .13], .03);
    ctx.lineCap = 'butt';
    if (d.lake) { const m = rp(d.at || [.5, .5]); for (const [a, b] of [[.4, .46], [.58, .54], [.47, .6]].map(z => [z[0] + m[0] - .5, z[1] + m[1] - .5])) { ctx.strokeStyle = INK.foam; ctx.lineWidth = .012 * S; ctx.beginPath(); ctx.moveTo((a - .05) * S, b * S); ctx.quadraticCurveTo(a * S, (b - .02) * S, (a + .05) * S, b * S); ctx.stroke(); } }
  }
  // Asfalttitiet: piennar, päällyste ja katkoviiva
  const roads = g.roads.map(p => p.map(rp));
  for (const q of roads) stroke(ctx, S, q, .112, INK.verge);
  if (g.rivers.length) for (const q of roads) { // betonisilta kaiteineen
    const riv = g.rivers.flatMap(p => p.map(rp)), b = q.filter(p => riv.some(z => Math.hypot(z[0] - p[0], z[1] - p[1]) < .13)); if (b.length < 3) continue;
    stroke(ctx, S, b.map(p => [p[0] + .012, p[1] + .026]), .15, 'rgba(10,30,38,.45)'); stroke(ctx, S, b, .142, '#8f9793'); stroke(ctx, S, b, .126, INK.concrete);
  }
  g.fires.forEach(f => { const p = rp(f); roundabout(ctx, S, p[0], p[1], d.id !== 'lato' && d.id !== 'joki-kääntö'); });
  for (const q of roads) {
    stroke(ctx, S, q, .092, INK.asphalt); stroke(ctx, S, q, .05, INK.asphaltHi);
    stroke(ctx, S, q, .012, INK.line, [.055, .045], .0275);
  }
  g.fires.forEach(f => { const p = rp(f), t = d.id !== 'lato' && d.id !== 'joki-kääntö'; ell(ctx, S, p[0], p[1], .102, .102, INK.asphalt); if (t) { ell(ctx, S, p[0], p[1], .056, .056, INK.line); ell(ctx, S, p[0], p[1], .047, .047, INK.groundHi); } });
  // Linnakkeen piha
  for (const c of g.cities) {
    const pts = c.poly.map(rp);
    ctx.save(); ctx.beginPath(); pathOf(ctx, pts, S); ctx.closePath(); ctx.fillStyle = INK.yard; ctx.fill(); ctx.clip();
    for (let i = 0; i < 30; i++) { const p = rp([rnd(), rnd()]); ell(ctx, S, p[0], p[1], .03 + rnd() * .06, .015 + rnd() * .03, i % 3 ? INK.yardHi : INK.yardLo); }
    ctx.restore();
  }
  // Pystyssä olevat esineet järjestetään y:n mukaan
  const items = [];
  const free = [...d.segs.filter(s => s.k === F || s.k === R || s.k === C).map(s => s.pos)];
  for (const c of g.cities) for (const w of c.walls) {
    const wl = bez3(...w, 60).map(rp); let acc = 0, last = null;
    for (let i = 0; i < wl.length; i++) {
      if (i) acc += Math.hypot(wl[i][0] - wl[i - 1][0], wl[i][1] - wl[i - 1][1]);
      if (last !== null && acc - last < .034) continue; last = acc;
      const p = wl[i], back = rp([.5, .5]);
      const gate = g.roads.some(path => { const e = path[path.length - 1], b = path[0]; return [e, b].some(z => { const k = rp(z); return Math.hypot(k[0] - p[0], k[1] - p[1]) < .058 && path.length < 20; }); });
      if (gate) continue;
      items.push([p[1], () => {
        const x = p[0], y = p[1], h = .075, w2 = .018;
        ell(ctx, S, x + .022, y + .012, .026, .014, INK.shadow);
        poly(ctx, S, [[x - w2, y + .012], [x + w2, y + .012], [x + w2, y - h * .7], [x, y - h], [x - w2, y - h * .7]], INK.postLo);
        poly(ctx, S, [[x - w2 * .75, y + .006], [x + w2 * .75, y + .006], [x + w2 * .75, y - h * .66], [x, y - h * .9], [x - w2 * .75, y - h * .66]], INK.post);
        poly(ctx, S, [[x - w2 * .75, y + .006], [x - w2 * .1, y + .006], [x - w2 * .1, y - h * .8], [x - w2 * .75, y - h * .66]], INK.postHi);
      }]);
    }
  }
  const put = (n, min, ok, draw, tries = 400) => {
    const got = [];
    for (let i = 0; i < tries && got.length < n; i++) {
      const q = [.05 + rnd() * .9, .05 + rnd() * .9]; if (!ok(q)) continue;
      const p = rp(q); if (p[1] < .12) continue;
      if (got.some(z => Math.hypot(z[0] - p[0], z[1] - p[1]) < min)) continue;
      got.push(p); const f = rnd(), h = rnd(); items.push([p[1], () => draw(p[0], p[1], f, h)]);
    }
  };
  const near = (q, list, m) => list.some(z => Math.hypot(z[0] - q[0], z[1] - q[1]) < m);
  const clear = (q, k, m) => { for (let a = 0; a < 8; a++) if (kindAt([q[0] + Math.cos(a * .785) * m, q[1] + Math.sin(a * .785) * m]) !== k) return false; return kindAt(q) === k; };
  // Tuvat
  g.cities.forEach((c, i) => {
    const n = [0, 2, 4, 5, 7][c.edges.length], two = c.edges.length === 1;
    const s = d.segs[i], mine = q => { const l = at(q); return l === i; };
    const keep = [...g.aittas];
    put(n, two ? .2 : .19, q => mine(q) && mine([q[0] + .07, q[1]]) && mine([q[0] - .07, q[1]]) && mine([q[0], q[1] + .04]) && mine([q[0], q[1] - .05]) && !near(q, keep, .17) && !near(q, [s.pos], two ? .13 : .15),
      (x, y, f) => house(ctx, S, x, y + .04, .15, f < .4));
  });
  g.aittas.forEach(a => { const p = rp(a); items.push([9, () => arms(ctx, S, Math.max(.125, Math.min(.875, p[0])), Math.max(.135, Math.min(.865, p[1])), .185, armOf(t, opt.v))]); });
  // Kirkko pihoineen ja kiviaitoineen
  if (g.circle) {
    const p = rp(g.circle), rx = .2, ry = .165, cy = p[1] + .03;
    ell(ctx, S, p[0], cy, rx, ry, INK.lawn); ell(ctx, S, p[0] + .01, cy + .055, .13, .07, '#d9cda3');
    for (let i = 0; i < 26; i++) { const a = i / 26 * TAU, x = p[0] + Math.cos(a) * rx, y = cy + Math.sin(a) * ry; if (roads.some(q => q.some(z => Math.hypot(z[0] - x, z[1] - y) < .06))) continue;
      items.push([y - .02, () => { ell(ctx, S, x + .006, y + .008, .021, .014, INK.shadow); ell(ctx, S, x, y, .021, .016, i % 2 ? INK.stoneLo : '#98a19c'); ell(ctx, S, x - .004, y - .005, .014, .009, INK.stone); }]); }
    items.push([p[1] + .09, () => church(ctx, S, p[0] - .005, p[1] + .105, .265)]);
  }
  if (g.berry && opt.berry) {
    const p = rp(g.berry); const k = d.id === 'linna3-marja' ? .68 : 1, lim = (v, m) => Math.max(m, Math.min(1 - m, v)), x = lim(p[0], .16 * k), y = lim(p[1], .145 * k);
    items.push([p[1], () => { ctx.save(); ctx.translate(x * S, y * S); ctx.scale(k, k); ctx.translate(-x * S, -y * S); playground(ctx, S, x, y); ctx.restore(); }]);
    free.push(g.berry);
  }
  if (d.id === 'lato') { const p = rp([.5, .3]); items.push([p[1] + .06, () => barn(ctx, S, p[0], p[1] + .08, .25)]); }
  else g.fires.forEach(f => { const p = rp(f); if (d.id !== 'joki-kääntö') items.push([p[1] + .02, () => spruce(ctx, S, p[0], p[1] + .025, .11)]); });
  // Metsä
  const busy = [...free, ...(g.circle ? [g.circle] : []), ...g.fires];
  const wood = d.segs.filter(s => s.k === F).reduce((a, s) => a + s.size, 0) / (N * N);
  put(Math.round(3 + wood * 6), .13, q => clear(q, F, .06) && !near(q, busy, .15) && !(d.id === 'lato' && near(q, [[.5, .3]], .22)) && !(g.berry && opt.berry && near(q, [g.berry], .21)) && !(g.circle && near(q, [g.circle], .27)),
    (x, y, f, h) => f < .36 ? spruce(ctx, S, x, y + .05, .15 + h * .04) : f < .76 ? birch(ctx, S, x, y + .05, .14 + h * .03, f > .68) : bale(ctx, S, x, y + .02, .075));
  items.sort((a, b) => a[0] - b[0]).forEach(i => i[1]());
  ctx.restore();
  // Laatan reunat: vaalea yläreuna, tumma alareuna
  const e = Math.max(1, S * .012);
  ctx.fillStyle = 'rgba(255,244,205,.5)'; ctx.fillRect(0, 0, S, e); ctx.fillRect(0, 0, e, S);
  ctx.fillStyle = 'rgba(55,25,12,.42)'; ctx.fillRect(0, S - e, S, e); ctx.fillRect(S - e, 0, e, S);
}

/* ---------- Kulkijat: sorvatut puunappulat ---------- */
const FOLK = [
  { name: 'Sininen', c: '#2f7fd3', hi: '#7dbcf5', lo: '#143f78' },
  { name: 'Punainen', c: '#d62b3c', hi: '#ff7f86', lo: '#7d0f1f' },
  { name: 'Valkoinen', c: '#f1eadb', hi: '#ffffff', lo: '#8d8069' },
  { name: 'Musta', c: '#3a3844', hi: '#7a7789', lo: '#121118' },
  { name: 'Violetti', c: '#8d48c6', hi: '#c893ee', lo: '#4a1b74' },
  { name: 'Keltainen', c: '#f3bf12', hi: '#ffe98a', lo: '#8a5f00' },
];
function folk(ctx, x, y, h, col, o = {}) {
  const c = FOLK[col]; ctx.save(); ctx.translate(x, y); ctx.scale(h, h); ctx.globalAlpha = o.alpha ?? 1; ctx.lineJoin = 'round';
  if (!o.flat) { ctx.beginPath(); if (o.lie) ctx.ellipse(.04, .2, .5, .13, 0, 0, TAU); else ctx.ellipse(.13, .42, .34, .1, 0, 0, TAU); ctx.fillStyle = 'rgba(15,25,12,.42)'; ctx.fill(); }
  if (o.lie) { ctx.rotate(-1.42); ctx.translate(0, .02); }
  const body = () => { ctx.moveTo(-.085, -.17); ctx.bezierCurveTo(-.09, .06, -.25, .12, -.255, .33); ctx.lineTo(-.255, .4); ctx.bezierCurveTo(-.24, .5, .24, .5, .255, .4); ctx.lineTo(.255, .33); ctx.bezierCurveTo(.25, .12, .09, .06, .085, -.17); ctx.closePath(); };
  const head = () => { ctx.moveTo(.175, -.31); ctx.arc(0, -.31, .175, 0, TAU); };
  const halo = (w, col) => { ctx.beginPath(); ctx.ellipse(0, -.56, .2, .07, 0, 0, TAU); ctx.lineWidth = w; ctx.strokeStyle = col; ctx.stroke(); };
  const all = () => { ctx.beginPath(); body(); head(); };
  all(); ctx.strokeStyle = 'rgba(255,252,238,.85)'; ctx.lineWidth = .13; ctx.stroke();
  all(); ctx.strokeStyle = c.lo; ctx.lineWidth = .055; ctx.stroke();
  const g = ctx.createLinearGradient(-.26, 0, .26, 0); g.addColorStop(0, c.c); g.addColorStop(.26, c.hi); g.addColorStop(.5, c.c); g.addColorStop(1, c.lo);
  ctx.fillStyle = g; ctx.beginPath(); body(); ctx.fill();
  ctx.strokeStyle = c.lo; ctx.globalAlpha *= .5; ctx.lineWidth = .025; ctx.beginPath(); ctx.moveTo(-.25, .33); ctx.quadraticCurveTo(0, .42, .25, .33); ctx.stroke(); ctx.globalAlpha = o.alpha ?? 1;
  ctx.fillStyle = c.lo; ctx.beginPath(); ctx.ellipse(0, -.135, .12, .04, 0, 0, TAU); ctx.fill();
  const r = ctx.createRadialGradient(-.06, -.38, .02, 0, -.31, .2); r.addColorStop(0, c.hi); r.addColorStop(.5, c.c); r.addColorStop(1, c.lo);
  ctx.fillStyle = r; ctx.beginPath(); head(); ctx.fill();
  if (o.herm) { halo(.13, 'rgba(255,252,238,.85)'); halo(.095, '#7a4f06'); halo(.055, '#ffd23f'); }
  ctx.restore();
}

/* ---------- Välimuisti ---------- */
const cache = new Map();
function has(t, r, size, berry, v = 0) { v = ARM0[t] === undefined ? 0 : Math.min(v, ARM0[t].length - 1); return cache.has(t + ':' + r + ':' + size + ':' + (berry ? 1 : 0) + ':' + v); }
function sprite(t, r, size, berry, v = 0) {
  if (ARM0[t] === undefined) v = 0; else v = Math.min(v, ARM0[t].length - 1);
  const k = t + ':' + r + ':' + size + ':' + (berry ? 1 : 0) + ':' + v; let c = cache.get(k);
  if (!c) { c = document.createElement('canvas'); c.width = c.height = size; paintTile(c.getContext('2d'), size, t, r, { berry, v }); cache.set(k, c); }
  return c;
}
window.ART = { land, has, ARMS, armOf, paintTile, sprite, folk, FOLK, INK, spruce, birch, cactus, palm, snag, ember, boulder, limb, house, aitta, church, barn, ell, poly, clear: () => cache.clear() };
})();
