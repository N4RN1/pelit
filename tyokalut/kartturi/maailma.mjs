// Maailmankartan aineisto Kartturiin: yksi karttaprojektio joka maanosalle ja yksi koko maailmalle
import fs from 'fs'; import { execFileSync } from 'child_process'; import { createRequire } from 'module';
import { feature, neighbors, merge } from 'topojson-client'; import * as d3 from 'd3-geo'; import { geoProject } from 'd3-geo-projection'; import pl from 'polylabel'; import pc from 'polygon-clipping';
const polylabel = pl.default || pl, req = createRequire(import.meta.url), C = req('world-countries'), T = JSON.parse(fs.readFileSync('node_modules/world-atlas/countries-10m.json'));
// tihennetään kaaret, jotta pitkät suorat rajat (esim. 49. leveyspiiri) kaartuvat oikein ja naapurit pysyvät yhtenevinä
const { scale: s, translate: t } = T.transform; delete T.transform;
T.arcs = T.arcs.map(a => { let x = 0, y = 0; const p = a.map(q => [(x += q[0]) * s[0] + t[0], (y += q[1]) * s[1] + t[1]]), o = [p[0]]; for (let i = 1; i < p.length; i++) { const A = p[i - 1], B = p[i]; let d = B[0] - A[0]; if (d > 180) d -= 360; if (d < -180) d += 360; const n = Math.ceil(Math.max(Math.abs(d), Math.abs(B[1] - A[1])) / 1.5); if (Math.abs(A[1]) < 89 && Math.abs(B[1]) < 89) for (let j = 1; j < n; j++) { let l = A[0] + d * j / n; if (l > 180) l -= 360; if (l < -180) l += 360; o.push([l, A[1] + (B[1] - A[1]) * j / n]); } o.push(B); } return o; });
const G = T.objects.countries.geometries, by = n => G.find(g => g.properties.name === n), pol = g => g.type === 'Polygon' ? [g.arcs] : g.arcs;
const join = (a, b) => { const A = by(a), B = by(b); if (!A || !B) return console.log('puuttuu', a, b); const m = merge.length && T; const arcs = [...pol(A), ...pol(B)]; A.mg = [A.mg || [A], { type: B.type, arcs: B.arcs }].flat(); A.type = 'MultiPolygon'; A.arcs = arcs; G.splice(G.indexOf(B), 1); };
// Krim Ukrainaan (kansainvälinen kanta), ei-tunnustetut osat emämaihinsa
const crimea = pol(by('Russia')).filter(p => { const f = feature(T, { type: 'Polygon', arcs: p }), b = d3.geoBounds(f); return b[0][0] > 32 && b[1][0] < 37 && b[0][1] > 44 && b[1][1] < 46.5; });
console.log('Krimin palasia Venäjässä', crimea.length);
if (crimea.length) { const R = by('Russia'), U = by('Ukraine'); R.arcs = pol(R).filter(p => !crimea.includes(p)); U.arcs = [...pol(U), ...crimea]; U.type = 'MultiPolygon'; }
console.log(G.filter(g => !g.id || !C.some(c => c.ccn3 === g.id)).map(g => g.properties.name + ':' + g.id).join(', '));
for (const [a, b] of [['Somalia', 'Somaliland'], ['Cyprus', 'N. Cyprus'], ['Cyprus', 'Cyprus U.N. Buffer Zone'], ['Cuba', 'USNB Guantanamo Bay'], ['Kazakhstan', 'Baikonur']]) join(a, b);
const EXTRA = ['VA', 'PS', 'XK', 'TW'], WANT = C.filter(c => c.unMember || EXTRA.includes(c.cca2));
const dn = new Intl.DisplayNames('fi', { type: 'region' }), FI = { MM: 'Myanmar', PS: 'Palestiina', SZ: 'Eswatini', CD: 'Kongon demokraattinen tasavalta', CG: 'Kongon tasavalta', VA: 'Vatikaani', TL: 'Itä-Timor', CI: 'Norsunluurannikko', GB: 'Iso-Britannia' };
const EU = 'AL AD AT BY BE BA BG HR CY CZ DK EE FI FR DE GR HU IS IE IT XK LV LI LT LU MT MD MC ME NL MK NO PL PT RO RU SM RS SK SI ES SE CH UA GB VA'.split(' ');
const cont = c => EU.includes(c.cca2) ? 'w1' : c.region === 'Africa' ? 'w3' : c.region === 'Oceania' ? 'w6' : c.region === 'Americas' ? c.subregion === 'South America' ? 'w5' : 'w4' : 'w2';
const byCode = {}, L = [];
for (const c of WANT) { const g = c.cca2 === 'XK' ? by('Kosovo') : G.find(g => g.id === c.ccn3); if (!g) { console.log('EI KARTALLA', c.name.common); continue; } g.k = 'w' + c.cca2; byCode[g.k] = c; L.push([g.k, FI[c.cca2] || dn.of(c.cca2), c.name.common, cont(c), Math.round(c.area)]); }
L.sort((a, b) => a[1].localeCompare(b[1], 'fi')); const count = {}; L.forEach(l => count[l[3]] = (count[l[3]] || 0) + 1); console.log(L.length, count); console.log(L.map(l => l[1]).join(', '));
// naapurit eri värisiksi
const N = neighbors(G), use = Array(6).fill(0), tint = new Map(); [...G.keys()].filter(i => G[i].k).sort((a, b) => N[b].length - N[a].length).forEach(i => { const bad = new Set(N[i].map(j => tint.get(j))); let b = -1; for (let c = 0; c < 6; c++) if (!bad.has(c) && (b < 0 || use[c] < use[b])) b = c; tint.set(i, b); use[b]++; }); L.forEach(l => l.push(tint.get(G.findIndex(g => g.k === l[0]))));
const laea = (lo, la, cut) => d3.geoAzimuthalEqualArea().rotate([-lo, -la]).clipAngle(cut);
const S = { // projektio, rajausikkuna [länsi, etelä, itä, pohjoinen], yleistys km, pienin saari km²
  w0: [d3.geoNaturalEarth1().rotate([-11, 0]), [-179, -56, 180, 84], 14, 700], w1: [laea(14, 52, 62), [-25, 34.5, 48, 71.3], 4, 40], w2: [laea(88, 28, 78), [26, -11, 146, 54], 6.5, 150], w3: [laea(18, 2, 68), [-26, -35, 58, 38], 6, 150],
  w4: [laea(-89, 28, 60), [-119, 6.8, -58.5, 53], 4, 60], w5: [laea(-60, -20, 62), [-82, -56, -34, 13], 5, 150], w6: [laea(162, -14, 66), [112, -47.5, 188, 13], 5, 20] };
const LAB = { w1: { wRU: [41, 56] }, w6: { wKI: [172.98, 1.4], wFJ: [178, -17.8] }, w0: { wKI: [172.98, 1.4], wFJ: [178, -17.8] }, w4: { wUS: [-99, 39.5], wCA: [-97, 51.3], wMX: [-102.5, 24] } };
fs.mkdirSync('tmpw', { recursive: true }); const out = {};
for (const [id, [P, win, simp, isl]] of Object.entries(S)) {
  P.scale(12742).translate([0, 0]).precision(0); // yksikkö on puoli kilometriä
  const fc = { type: 'FeatureCollection', features: [] };
  for (const g of G) { if (g.properties.name === 'Antarctica') continue; const parts = g.mg || [g]; const f = feature(T, g); f.properties = { k: g.k || '' }; f.properties.i = g.k || 'x'; delete f.id; const pp = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates; f.geometry = { type: 'MultiPolygon', coordinates: pp.map(p => p.map((r, i) => { const a = d3.geoArea({ type: 'Polygon', coordinates: [r] }); return (a > 2 * Math.PI) !== (i > 0) ? r.slice().reverse() : r; })).filter(p => d3.geoArea({ type: 'Polygon', coordinates: [p[0]] }) > 1e-12) }; if (g.k === 'wMA' || g.properties.name === 'W. Sahara') { const M = f.geometry.coordinates, north = [[[-20, 27.667], [0, 27.667], [0, 40], [-20, 40], [-20, 27.667]]], fix = m => m.map(p => p.map(r => { const a = d3.geoArea({ type: 'Polygon', coordinates: [r] }); return r; }));
      const orient = m => ({ type: 'MultiPolygon', coordinates: m.map(p => p.map((r, i) => (d3.geoArea({ type: 'Polygon', coordinates: [r] }) > 2 * Math.PI) !== (i > 0) ? r.slice().reverse() : r)) });
      if (g.k) { const S = pc.difference(M, north); f.geometry = orient(pc.intersection(M, north)); const e = geoProject({ type: 'Feature', properties: { k: '', i: 'x' }, geometry: orient(S) }, P); if (e?.geometry) fc.features.push(e); } }
    let q = geoProject({ type: 'Feature', properties: f.properties, geometry: f.geometry }, P); if (q && q.geometry) fc.features.push(q); }
  fs.writeFileSync(`tmpw/${id}.json`, JSON.stringify(fc));
  execFileSync('node_modules/.bin/mapshaper', [`tmpw/${id}.json`, '-snap', 'interval=0.3', '-dissolve', 'i', '-clean', '-simplify', 'weighted', 'keep-shapes', `interval=${simp * 2}`, '-o', `tmpw/${id}.topo.json`, 'format=topojson', 'no-quantization'], { stdio: ['ignore', 'ignore', 'pipe'] });
  const t = JSON.parse(fs.readFileSync(`tmpw/${id}.topo.json`)), g0 = Object.values(t.objects)[0].geometries, R = v => Math.round(v);
  let arcs = t.arcs.map(a => { const o = []; for (const [x, y] of a) { const p = [R(x), R(y)]; if (!o.length || o.at(-1)[0] !== p[0] || o.at(-1)[1] !== p[1]) o.push(p); } if (o.length < 2) o.push(o[0]); return o; });
  const ring = r => r.flatMap((i, n) => { const a = i >= 0 ? t.arcs[i] : t.arcs[~i].slice().reverse(); return n ? a.slice(1) : a; }), ar = r => Math.abs(r.reduce((s, p, i) => { const q = r[(i + 1) % r.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0) / 2);
  const own = new Set(L.filter(l => id === 'w0' || l[3] === id).map(l => l[0])), K = []; let ctx = []; const bb = [1e9, 1e9, -1e9, -1e9];
  for (const g of g0) {
    let ps = (g.type === 'Polygon' ? [g.arcs] : g.arcs || []); const k = g.properties.i, sz = ps.map(p => ar(ring(p[0]))), mxs = Math.max(...sz); ps = ps.filter((p, i) => sz[i] >= isl * 4 || own.has(k) && sz[i] === mxs); if (!own.has(k)) { ctx.push(...ps); continue; }
    const big = ps.map(p => [ar(ring(p[0])), p]).sort((a, b) => b[0] - a[0])[0]; if (!big) { console.log('tyhjä', id, k); continue; }
    const lab = LAB[id]?.[k] ? P(LAB[id][k]) : (() => { const q = polylabel(big[1].map(ring), 2); return [q[0], q[1]]; })(); const xs = ring(big[1][0]).map(p => p[0]);
    K.push([k, R(lab[0]), R(lab[1]), R(Math.sqrt(big[0])), R(Math.max(...xs) - Math.min(...xs)), ps]);
    const ll = P.invert; for (const p of ps) for (const [x, y] of ring(p[0])) { let [lo, la] = P.invert([x, y]); if (lo < win[0]) lo += 360; if (lo >= win[0] && lo <= win[2] && la >= win[1] && la <= win[3]) { bb[0] = Math.min(bb[0], x); bb[1] = Math.min(bb[1], y); bb[2] = Math.max(bb[2], x); bb[3] = Math.max(bb[3], y); } }
  }
  for (const k of own) if (!K.some(q => q[0] === k)) { const c = P(byCode[k].latlng.slice().reverse()); if (k === 'wVA') { const v = P([12.453, 41.903]); c[0] = v[0]; c[1] = v[1]; } console.log('lisätään', id, k); const [x, y] = c.map(R); arcs.push([[x - 1, y - 1], [x + 1, y - 1], [x + 1, y + 1], [x - 1, y + 1], [x - 1, y - 1]]); t.arcs.push(arcs.at(-1)); K.push([k, x, y, 2, 2, [[[arcs.length - 1]]]]); }
  // vain käytetyt kaaret, ja kartan ulkopuolelle jäävät taustamaat pois
  const mx = (bb[2] - bb[0]) * .9, my = (bb[3] - bb[1]) * .9; ctx = ctx.filter(p => ring(p[0]).some(([x, y]) => x > bb[0] - mx && x < bb[2] + mx && y > bb[1] - my && y < bb[3] + my));
  const map = new Map(), re = i => { const n = i >= 0 ? i : ~i; if (!map.has(n)) map.set(n, map.size); return i >= 0 ? map.get(n) : ~map.get(n); }, rp = ps => ps.map(p => p.map(r => r.map(re)));
  K.forEach(k => k[5] = rp(k[5])); ctx = rp(ctx); const A = []; map.forEach((n, i) => { const a = arcs[i]; A[n] = a.flatMap((p, j) => j ? [p[0] - a[j - 1][0], p[1] - a[j - 1][1]] : p); });
  out[id] = { b: bb.map(R), a: A, k: K, x: ctx }; console.log(id, K.length, 'pisteitä', A.reduce((s, a) => s + a.length / 2, 0), JSON.stringify(out[id]).length);
}
const js = '// Maat: Natural Earth (public domain), yleistetty. Luettelo: YK:n jäsenmaat sekä Kosovo, Palestiina, Taiwan ja Vatikaani.\nwindow.MAAILMA=' + JSON.stringify({ k: L, g: out }) + ';\n'; fs.writeFileSync('/home/claude/pelit/kartturi/maailma.js', js); console.log(js.length);
