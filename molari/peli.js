// Molari – jääkiekon torjuntapeli. Mitat metreinä: maaliviiva z=0, lyöjä +z-suunnassa, x oikealle lyöjästä katsoen.
import * as T from './three.min.js';
const $ = id => document.getElementById(id), { Vector3: V } = T;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), lerp = (a, b, t) => a + (b - a) * t;
const rnd = (a, b) => a + Math.random() * (b - a), pick = a => a[Math.random() * a.length | 0];
const ease = (k, dt) => 1 - Math.exp(-k * dt);
const GW = .915, GH = 1.22, R = .055;

/* ---------- Näkymä ---------- */
const ren = new T.WebGLRenderer({ canvas: $('c'), antialias: true });
ren.shadowMap.enabled = true; ren.shadowMap.type = T.PCFShadowMap;
ren.toneMapping = T.ACESFilmicToneMapping; ren.toneMappingExposure = 1.12;
let ratio = Math.min(devicePixelRatio, 2);
const scene = new T.Scene(); scene.background = new T.Color('#0b2a33'); scene.fog = new T.Fog('#0b2a33', 12, 34);
const cam = new T.PerspectiveCamera(38, 1, .1, 60);
const mat = (color, roughness = .7, o = {}) => new T.MeshStandardMaterial({ color, roughness, ...o });
const mesh = (g, m, p, sh = true) => { const o = new T.Mesh(g, m); o.castShadow = sh; o.receiveShadow = true; p && p.add(o); return o; };
const rbox = (w, h, d, r = .04) => new T.RoundedBoxGeometry(w, h, d, 3, r);
const canvasTex = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; };

scene.add(new T.HemisphereLight('#e9faff', '#9fc4cf', 1.5));
const sun = new T.DirectionalLight('#fff6e8', 2.6); sun.position.set(-2.5, 8, 5); sun.target.position.set(0, 0, 1.5); sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -4.5, right: 4.5, top: 5, bottom: -5, near: 1, far: 18 }); sun.shadow.bias = -.0006; sun.shadow.normalBias = .02;
scene.add(sun, sun.target);

// Jää: 16 x 16 m, z -4 … 12
mesh(new T.PlaneGeometry(16, 16), mat('#ffffff', .32, { map: canvasTex(2048, 2048, (g, W) => {
  const s = W / 16, X = x => (x + 8) * s, Y = z => (z + 4) * s;
  g.fillStyle = '#e6f3f7'; g.fillRect(0, 0, W, W);
  g.fillStyle = '#7cc8e8'; g.beginPath(); g.moveTo(X(-1.22), Y(0)); g.lineTo(X(-1.22), Y(1.37)); g.quadraticCurveTo(X(0), Y(2.35), X(1.22), Y(1.37)); g.lineTo(X(1.22), Y(0)); g.fill();
  g.strokeStyle = '#d3232c'; g.lineWidth = .05 * s; g.stroke();
  g.beginPath(); g.moveTo(0, Y(0)); g.lineTo(W, Y(0)); g.stroke();
  for (const x of [-6.7, 6.7]) { g.beginPath(); g.arc(X(x), Y(6), 4.5 * s, 0, 7); g.stroke(); g.fillStyle = '#d3232c'; g.beginPath(); g.arc(X(x), Y(6), .3 * s, 0, 7); g.fill(); }
  g.lineCap = 'round';
  for (let i = 0; i < 520; i++) { // luistimen jälkiä
    const x = Math.random() * W, y = Math.random() * W, a = Math.random() * 7, l = rnd(20, 190), b = rnd(-.5, .5);
    g.strokeStyle = `rgba(${Math.random() < .5 ? '255,255,255' : '120,165,180'},${rnd(.12, .4)})`; g.lineWidth = rnd(.8, 2.4);
    g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * l / 2, y + Math.sin(a) * l / 2, x + Math.cos(a + b) * l, y + Math.sin(a + b) * l); g.stroke();
  }
}) }), scene, false).rotation.x = -Math.PI / 2;
scene.children.at(-1).position.z = 4;

// Laidat, lasi ja yleisö
const wall = (w, x, z, ry) => {
  const g = new T.Group(); g.position.set(x, 0, z); g.rotation.y = ry; scene.add(g);
  mesh(new T.BoxGeometry(w, 1, .12), mat('#f7fbfc', .5), g, false).position.y = .5;
  mesh(new T.BoxGeometry(w, .18, .13), mat('#ffc928', .6), g, false).position.y = .09;
  mesh(new T.BoxGeometry(w, .06, .16), mat('#0e6172', .5), g, false).position.y = 1.02;
  const gl = mesh(new T.PlaneGeometry(w, 1.5), new T.MeshBasicMaterial({ color: '#cfeef7', transparent: true, opacity: .09, depthWrite: false }), g, false); gl.position.y = 1.8;
  for (let i = -w / 2; i <= w / 2; i += 2) mesh(new T.BoxGeometry(.04, 1.5, .04), mat('#9fbac2'), g, false).position.set(i, 1.8, 0);
};
wall(16, 0, -4, 0); wall(16, -8, 4, Math.PI / 2); wall(16, 8, 4, -Math.PI / 2);
const N = 700, crowd = new T.InstancedMesh(new T.SphereGeometry(.17, 8, 6), new T.MeshStandardMaterial({ roughness: 1 }), N), bodies = new T.InstancedMesh(rbox(.46, .6, .3, .1), new T.MeshStandardMaterial({ roughness: 1 }), N), seats = [];
{ const skin = ['#e8b796', '#c98e68', '#8a5a3c', '#f1c9ac'], cl = ['#ff7a1a', '#0e6172', '#f4f1e6', '#ffc928', '#c8323a', '#27566a', '#15323b'], c = new T.Color();
  for (let i = 0; i < N; i++) { const r = i / 100 | 0, j = i % 100, side = j < 40 ? 0 : j < 70 ? 3 : 4, u = (side ? (j - 40) % 30 - 14.5 : j - 19.5) * .6 + (r % 2) * .3 + rnd(-.05, .05), d = 1 + r * .75 + rnd(-.05, .05), y = 1.05 + r * .42;
    seats.push(side < 3 ? [u, y, -4 - d] : [side === 3 ? -8 - d : 8 + d, y, 4 + u, 1]);
    crowd.setColorAt(i, c.set(pick(skin)).multiplyScalar(.62)); bodies.setColorAt(i, c.set(pick(cl)).multiplyScalar(.55)); } scene.add(crowd, bodies); }
let cheer = 0; const m4 = new T.Matrix4();
const drawCrowd = t => { for (let i = 0; i < N; i++) { const s = seats[i], y = s[1] + Math.max(0, Math.sin(t * 9 + i * 1.7)) * .3 * cheer; m4.makeTranslation(s[0], y + .42, s[2]); crowd.setMatrixAt(i, m4); m4.makeTranslation(s[0], y, s[2]); bodies.setMatrixAt(i, m4); } crowd.instanceMatrix.needsUpdate = bodies.instanceMatrix.needsUpdate = true; };
drawCrowd(0); crowd.computeBoundingSphere(); bodies.computeBoundingSphere();

// Maali
const goal = new T.Group(), red = mat('#dc1f2a', .35); scene.add(goal);
for (const s of [-1, 1]) mesh(new T.CylinderGeometry(.035, .035, GH + .035, 14), red, goal).position.set(s * (GW + .035), GH / 2 + .017, 0);
{ const b = mesh(new T.CylinderGeometry(.035, .035, GW * 2 + .14, 14), red, goal); b.rotation.z = Math.PI / 2; b.position.y = GH + .035; }
const net = new T.Group(); goal.add(net);
{ const tex = (u, v) => { const t = canvasTex(64, 64, g => { g.strokeStyle = '#fff'; g.lineWidth = 7; g.strokeRect(0, 0, 64, 64); }); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(u / .07, v / .07); return t; };
  const pl = (w, h, f) => { const o = mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: tex(w, h), alphaTest: .35, transparent: true, side: T.DoubleSide, color: '#dcebf0' }), net, false); f(o); };
  pl(GW * 2, GH, o => o.position.set(0, GH / 2, -.85)); pl(GW * 2, .85, o => { o.position.set(0, GH, -.425); o.rotation.x = Math.PI / 2; });
  for (const s of [-1, 1]) pl(.85, GH, o => { o.position.set(s * GW, GH / 2, -.425); o.rotation.y = Math.PI / 2; }); }

/* ---------- Maalivahti ---------- */
const col = { jersey: '#0e6172', dark: '#0b2a33', pad: '#ff7a1a', cream: '#fff3dc' };
const M = { j: mat(col.jersey, .8), d: mat(col.dark, .7), p: mat(col.pad, .55), c: mat(col.cream, .55), y: mat('#ffc928', .5), s: mat('#c7d4d8', .3, { metalness: .6 }), w: mat('#d9b27a', .6) };
const goalie = new T.Group(); scene.add(goalie);
const colliders = [];
// Törmäyskappale: laatikko, jonka puolikasmitat ovat h ja osan nimi type
const part = (type, w, h, d) => { const o = new T.Object3D(); o.type2 = type; o.h = new V(w / 2, h / 2, d / 2); o.inv = new T.Matrix4(); goalie.add(o); colliders.push(o); return o; };
const torso = part('rinta', .56, .54, .32);
mesh(rbox(.56, .5, .32, .12), M.j, torso); mesh(rbox(.58, .09, .33, .04), M.c, torso).position.y = -.1; mesh(rbox(.58, .035, .335, .015), M.p, torso).position.y = -.1;
for (const s of [-1, 1]) { const o = mesh(rbox(.25, .22, .3, .1), M.j, torso); o.position.set(s * .28, .19, 0); }
{ const num = mesh(new T.PlaneGeometry(.24, .24), new T.MeshStandardMaterial({ transparent: true, roughness: .8, map: canvasTex(128, 128, g => { g.fillStyle = col.cream; g.font = '900 118px Gabarito,Arial'; g.textAlign = 'center'; g.fillText('1', 64, 106); }) }), torso, false); num.position.set(0, .09, .163); }
const hips = part('rinta', .5, .26, .3); mesh(rbox(.5, .3, .32, .1), M.d, hips);
const head = part('maski', .24, .28, .26);
{ mesh(new T.SphereGeometry(.15, 24, 18), M.c, head).scale.set(.92, 1.08, 1);
  const f = mesh(new T.SphereGeometry(.152, 24, 18, 0, 6.3, 0, 1.05), M.p, head); f.scale.set(.92, 1.08, 1.01);
  const face = mesh(new T.SphereGeometry(.142, 20, 14), M.d, head); face.scale.set(.66, .62, 1.0); face.position.set(0, -.015, .022);
  for (let i = -2; i <= 2; i++) { const b = mesh(new T.TorusGeometry(.148, .005, 6, 18, 1.35), M.s, head, false); b.position.set(0, i * .032 - .015, .012); b.rotation.set(Math.PI / 2, 0, Math.PI / 2 - .675); b.scale.setScalar(1.02 - Math.abs(i) * .025); }
  for (const x of [-.055, 0, .055]) { const b = mesh(new T.TorusGeometry(.15, .005, 6, 14, 1), M.s, head, false); b.position.set(x, -.015, .012 - Math.abs(x) * .18); b.rotation.set(0, -Math.PI / 2, -.5, 'YXZ'); } }
const mkPad = () => { const o = part('patja', .29, .82, .17);
  mesh(rbox(.29, .82, .15, .06), M.p, o); mesh(rbox(.2, .3, .05, .02), M.c, o).position.set(0, .2, .07);
  for (const y of [-.02, -.12, -.22]) mesh(rbox(.292, .035, .16, .015), M.c, o).position.set(0, y, .005);
  mesh(rbox(.24, .1, .22, .04), M.d, o).position.set(0, -.4, .02); return o; };
const padL = mkPad(), padR = mkPad();
const limb = r => { const o = part('käsi', r * 2, 1, r * 2); o.m = mesh(new T.CylinderGeometry(r, r * .85, 1, 14), M.j, o); return o; };
const armL = limb(.085), armR = limb(.085), thL = limb(.11), thR = limb(.11); thL.m.material = thR.m.material = M.d; thL.type2 = thR.type2 = 'patja';
const blocker = part('kilpi', .23, .4, .09); mesh(rbox(.23, .4, .06, .03), M.p, blocker); mesh(rbox(.15, .29, .02, .01), M.c, blocker).position.z = .03; mesh(rbox(.13, .15, .14, .05), M.d, blocker).position.z = -.07;
const glove = part('räpylä', .32, .34, .16);
{ const cup = mesh(new T.SphereGeometry(.17, 20, 12, 0, 6.3, 0, 1.5), M.p, glove); cup.rotation.x = -Math.PI / 2; cup.scale.set(1, .75, 1.05); cup.material = mat(col.pad, .55, { side: T.DoubleSide });
  const ri = mesh(new T.TorusGeometry(.168, .026, 8, 26), M.c, glove); ri.scale.y = 1.05; mesh(rbox(.2, .13, .1, .04), M.c, glove).position.set(-.03, -.17, 0);
  const web = mesh(new T.RingGeometry(.0, .1, 6), M.d, glove, false); web.position.set(.03, .06, -.09); }
const paddle = part('maila', .07, 1, .035); paddle.m = mesh(new T.BoxGeometry(.07, 1, .03), M.w, paddle);
const blade = part('maila', .36, .09, .035); mesh(rbox(.36, .09, .03, .012), M.c, blade);
const up = new V(0, 1, 0), tv = new V(), tq = new T.Quaternion();
const stretch = (o, a, b) => { tv.subVectors(b, a); const l = tv.length(); o.position.addVectors(a, b).multiplyScalar(.5); o.quaternion.setFromUnitVectors(up, tv.divideScalar(l)); o.m.scale.y = l; o.h.y = l / 2; };

const keys = {}, G = { x: 0, z: .7, vx: 0, vz: 0, down: 0, L: 0, R: 0, five: 0, stL: 1, stR: 1, stF: 1, yaw: 0 };
const handL = new V(), handR = new V(), shL = new V(), shR = new V(), bl = new V();
const on = k => !!keys[k];
function moveGoalie(dt, look) {
  const dn = on(' '), a = on('a'), d = on('d'), s = dn && on('s');
  // Ojennus on täysi hetken ja hiipuu sitten: ajoitus ratkaisee, ei napin pitäminen pohjassa
  const st = (v, act) => clamp(v + (act ? -dt / 1.5 : dt / .5), .3, 1);
  G.stL = st(G.stL, a); G.stR = st(G.stR, d); G.stF = st(G.stF, s);
  const reach = v => Math.min(1, v * 1.7);
  G.down = lerp(G.down, dn ? 1 : 0, ease(dn ? 17 : 7, dt));
  G.L = lerp(G.L, a ? reach(G.stL) : 0, ease(a ? 19 : 11, dt)); G.R = lerp(G.R, d ? reach(G.stR) : 0, ease(d ? 19 : 11, dt));
  G.five = lerp(G.five, s ? reach(G.stF) : 0, ease(19, dt));
  const ix = clamp((on('ArrowRight') ? 1 : 0) - (on('ArrowLeft') ? 1 : 0) + joy.x, -1, 1), iz = clamp((on('ArrowUp') ? 1 : 0) - (on('ArrowDown') ? 1 : 0) - joy.y, -1, 1);
  const sp = lerp(2.7, 1.15, G.down);
  G.vx = lerp(G.vx, ix * sp, ease(11, dt)); G.vz = lerp(G.vz, iz * sp * .8, ease(9, dt));
  G.x = clamp(G.x + G.vx * dt, -1, 1); G.z = clamp(G.z + G.vz * dt, .3, 1.9);
  G.yaw = lerp(G.yaw, clamp(Math.atan2(look.x - G.x, look.z - G.z), -.6, .6), ease(8, dt));
}
function poseGoalie(t) {
  const { down: q, L, R: Rr, five: f } = G, sway = Math.sin(t * 3) * .008;
  goalie.position.set(G.x, 0, G.z); goalie.rotation.y = G.yaw;
  const hip = lerp(.68, .4, q) + sway, tilt = clamp(G.vx * -.05, -.14, .14) + (L - Rr) * .1;
  hips.position.set(0, hip, 0); torso.position.set(-tilt * .4, hip + .3, .05); torso.rotation.set(.2, 0, tilt);
  head.position.set(-tilt * .8, hip + .7, .11); head.rotation.set(.1, 0, tilt * .5);
  for (const [o, s, e, th] of [[padL, -1, L, thL], [padR, 1, Rr, thR]]) {
    const k = e * (1 - f * .6), roll = lerp(.12 + Math.abs(G.vx) * .02, lerp(lerp(1.08, 1.5, k), 1.4, f * (1 - k)), q);
    o.position.set(s * lerp(.235, lerp(lerp(.47, .6, k), .4, f), q), lerp(.42, lerp(lerp(.255, .16, k), .18, f), q), lerp(.08, .16, q));
    o.rotation.set(lerp(-.1, 0, q), 0, s * roll);
    shL.set(s * .15, hip - .03, 0); shR.set(s * lerp(.2, lerp(.22, .12, f), q), lerp(.62, .34, q), .06); stretch(th, shL, shR);
  }
  shL.set(-.3, hip + .47, .05); shR.set(.3, hip + .47, .05);
  const hand = (v, s, e) => v.set(s * lerp(lerp(.5, .5, q), lerp(.82, .8, q), e), lerp(lerp(.8, .6, q), lerp(1.06, .5, q), e) + sway, lerp(.3, .22, e));
  hand(handL, -1, L); hand(handR, 1, Rr);
  shL.x -= tilt * .4; shR.x -= tilt * .4; stretch(armL, shL, handL); stretch(armR, shR, handR);
  blocker.position.copy(handL); blocker.position.z += .09; blocker.rotation.set(0, -.1, lerp(.05, .22, L) * (1 - q));
  glove.position.copy(handR); glove.position.z += .09; glove.rotation.set(-.05, -.1, lerp(-.1, -.35, Rr));
  bl.set(lerp(lerp(-.02, -.2, q), -.5, L * .8), lerp(.05, lerp(.05, .3, 1 - q), L * .8), lerp(.5, .42, q));
  blade.position.copy(bl); blade.rotation.set(-.1, 0, L * .3 * (1 - q)); bl.x -= .16; bl.y += .03; shL.copy(handL); shL.y -= .05; stretch(paddle, shL, bl);
  goalie.updateMatrixWorld(true); for (const c of colliders) c.inv.copy(c.matrixWorld).invert();
}

/* ---------- Kiekko, lyöjän maila, ohjuri ---------- */
const puck = mesh(new T.CylinderGeometry(.048, .048, .032, 24), mat('#0c1012', .5), scene); 
const trail = Array.from({ length: 9 }, (_, i) => { const o = mesh(new T.SphereGeometry(.04 * (1 - i / 11), 8, 6), new T.MeshBasicMaterial({ color: '#12343f', transparent: true, opacity: .34 * (1 - i / 9), depthWrite: false }), scene, false); o.p = new V(); return o; });
const pv = new V(), P = puck.position; P.set(0, .02, 4.4);
const ring = mesh(new T.RingGeometry(.1, .135, 32), new T.MeshBasicMaterial({ color: '#ff2f3a', transparent: true, opacity: 0, depthTest: false }), scene, false); ring.renderOrder = 5;
const shooter = new T.Group(), club = new T.Group(), sBlade = new T.Group(); scene.add(shooter); shooter.add(club);
{ const piv = new V(.42, 1.0, 1.42), heel = new V(.1, .05, .03).sub(piv), top = new V(.12, .32, .42); club.position.copy(piv);
  const rod = (a, b, r, m) => { const o = mesh(new T.CylinderGeometry(r, r, 1, 10), m, club); tv.subVectors(b, a); o.scale.y = tv.length(); o.position.addVectors(a, b).multiplyScalar(.5); o.quaternion.setFromUnitVectors(up, tv.normalize()); return o; };
  rod(heel, top, .017, mat('#20272a', .4)); const g = mat('#c8323a', .7), low = heel.clone().multiplyScalar(.3);
  for (const p of [low, top]) { const o = mesh(rbox(.13, .15, .17, .05), g, club); o.position.copy(p); o.rotation.x = .7; const c = mesh(rbox(.14, .13, .12, .05), M.c, club); c.position.copy(p).add(tv.set(.03, .06, .12)); c.rotation.x = .7; }
  sBlade.position.copy(heel); club.add(sBlade); const b = mesh(rbox(.3, .075, .02, .009), mat('#20272a', .45), sBlade); b.position.set(-.13, 0, 0); mesh(rbox(.2, .08, .024, .01), M.c, sBlade).position.set(-.14, 0, 0); }
const mate = new T.Group(); scene.add(mate); mate.visible = false;
{ const r = mat('#c8323a', .8), k = mat('#1a2225', .7);
  for (const s of [-1, 1]) { mesh(rbox(.17, .72, .2, .07), k, mate).position.set(s * .16, .42, 0); mesh(rbox(.1, .1, .3, .03), k, mate).position.set(s * .16, .06, .0); }
  mesh(rbox(.48, .56, .28, .12), r, mate).position.y = 1.02; mesh(rbox(.49, .08, .29, .03), M.c, mate).position.y = .86; mesh(new T.SphereGeometry(.14, 18, 14), M.c, mate).position.y = 1.45;
  for (const s of [-1, 1]) { const a = mesh(rbox(.13, .44, .14, .06), r, mate); a.position.set(s * .28, .98, .1); a.rotation.x = -.7; }
  mate.rod = mesh(new T.CylinderGeometry(.014, .014, 1.05, 8), k, mate); mate.rod.position.set(.3, .46, .15); mate.rod.rotation.z = .5; mate.b = mesh(rbox(.28, .075, .02, .009), k, mate); mate.b.position.set(.62, .05, .15); }

/* ---------- Äänet (lasketaan lennossa) ---------- */
let AC, mute = false, amb; try { mute = localStorage.getItem('molari.mute') === '1'; } catch {}
function audio() { if (AC) { AC.resume(); return; } const C = window.AudioContext || window.webkitAudioContext; if (!C) return; AC = new C(); AC.out = AC.createGain(); AC.out.gain.value = mute ? 0 : .8; AC.out.connect(AC.destination);
  const b = AC.nb = AC.createBuffer(1, AC.sampleRate * 2, AC.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const s = AC.createBufferSource(), f = AC.createBiquadFilter(); s.buffer = b; s.loop = true; f.type = 'bandpass'; f.frequency.value = 650; f.Q.value = .5; amb = AC.createGain(); amb.gain.value = .025; s.connect(f).connect(amb).connect(AC.out); s.start(); }
const env = (v, d) => { const g = AC.createGain(), t = AC.currentTime; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0008, t + d); g.connect(AC.out); return g; };
const noise = (f, v, d, type = 'lowpass') => { if (!AC) return; const s = AC.createBufferSource(), q = AC.createBiquadFilter(); s.buffer = AC.nb; q.type = type; q.frequency.value = f; s.connect(q).connect(env(v, d)); s.start(0, Math.random()); s.stop(AC.currentTime + d); };
const tone = (f, v, d, type = 'sine', to) => { if (!AC) return; const o = AC.createOscillator(); o.type = type; o.frequency.value = f; if (to) o.frequency.exponentialRampToValueAtTime(to, AC.currentTime + d); o.connect(env(v, d)); o.start(); o.stop(AC.currentTime + d); };
const roar = v => { cheer = Math.max(cheer, v); if (amb) { const t = AC.currentTime; amb.gain.cancelScheduledValues(t); amb.gain.setTargetAtTime(.025 + v * .22, t, .06); amb.gain.setTargetAtTime(.025, t + .7, .6); } };
const sfx = { shot: p => { noise(2600, .5 * p, .09, 'highpass'); tone(210, .5 * p, .1, 'triangle', 90); }, soft: () => { noise(420, .9, .16); tone(95, .7, .15, 'sine', 55); }, hard: () => { noise(1300, .5, .09); tone(260, .4, .08, 'triangle', 130); }, catch: () => { noise(1700, .8, .08); tone(130, .6, .12, 'sine', 70); },
  post: () => [1730, 2590, 4120].forEach((f, i) => tone(f, .28 / (i + 1), 1.1 - i * .25)), horn: () => [185, 233, 277].forEach(f => tone(f, .11, 1.3, 'sawtooth')), whistle: () => { tone(2350, .09, .35, 'square'); tone(2420, .09, .35, 'square'); }, tick: () => noise(1800, .12, .04) };

/* ---------- Pelin kulku ---------- */
const S = { mode: 'menu', phase: 'gap', t: 0, score: 0, saves: 0, goals: 0, streak: 0, bestStreak: 0, faced: 0, lvl: 1, slow: 0 };
const A = { x: 0, z: 4.4, aim: new V(0, .5, 0), show: new V(0, .5, 0) }; // lyöjän paikka ja tähtäys
let best = 0; try { best = +localStorage.getItem('molari.best') || 0; } catch {}
const say = (t, bad) => { const m = $('msg'); m.textContent = t; m.className = ''; void m.offsetWidth; m.className = 'on' + (bad ? ' bad' : ''); };
const hud = () => { $('score').textContent = S.score; const n = S.saves + S.goals; $('stat').textContent = (n ? `${S.saves} torjuntaa, ${Math.round(S.saves / n * 100)} %` : 'Taso ' + S.lvl) + (S.streak > 2 ? `, putki ${S.streak}` : ''); [...$('lives').children].forEach((e, i) => e.className = i < S.goals ? 'off' : ''); $('lives').setAttribute('aria-label', `Elämiä jäljellä ${3 - S.goals}`); };

const zones = { yv: [-.72, 1.02], yo: [.72, 1.02], av: [-.74, .1], ao: [.74, .1], vali: [0, .09], mv: [-.68, .55], mo: [.68, .55] };
function aimPoint(reb) {
  const smart = clamp((S.lvl - 2) * .13, 0, .7); let k = pick(S.lvl < 2 ? ['yv', 'yo', 'av', 'ao', 'mv', 'mo'] : ['yv', 'yo', 'av', 'ao', 'vali', 'vali', 'mv', 'mo']);
  if (reb) k = pick(['yv', 'yo', 'av', 'ao', 'vali']);
  let [x, y] = zones[k];
  if (k === 'vali') x = clamp(G.x * (1 - G.z / A.z) + A.x * 0, -.7, .7); else if (Math.random() < smart && G.x * x > 0 && Math.abs(G.x) > .2) x = -x;
  return new V(clamp(x + rnd(-.09, .09), -.84, .84), clamp(y + rnd(-.07, .08), .05, 1.13), 0);
}
function newAttack() {
  S.reb = 0; S.phase = 'gap'; S.t = 0; S.touch = null; S.lvl = 1 + Math.floor(S.faced / 5);
  const w = Math.min(2.3, .7 + S.lvl * .3); A.nx = rnd(-w, w); A.nz = rnd(4.1, 5.1); A.ox = A.x; A.oz = A.z;
  const types = ['ranne', 'ranne', 'lämäri']; if (S.lvl > 1) types.push('harhautus', 'lämäri'); if (S.lvl > 2) types.push('ohjuri', 'harhautus');
  S.type = pick(types); mate.visible = S.type === 'ohjuri';
  if (mate.visible) { const s = pick([-1, 1]); mate.position.set(s * 1.05, 0, 2.25); mate.rotation.y = s > 0 ? Math.PI : 0; mate.tip = new V(s * .43, .06, 2.1 ); }
  S.gap = S.faced ? .85 : 1.5; trail.forEach(o => o.visible = false); hud();
}
function windup(reb) {
  S.phase = 'wind'; S.t = 0; A.aim.copy(aimPoint(reb)); A.show.copy(A.aim); A.bx = A.x;
  const f = Math.max(.62, 1 - S.lvl * .04); S.dur = (reb ? .5 : { ranne: .62, 'lämäri': .95, harhautus: .95, ohjuri: .7 }[S.type]) * f;
  if (reb) S.type = 'ranne';
  if (S.type === 'harhautus') { A.show.x = -A.aim.x || .7; A.show.y = rnd(.1, 1); A.slide = clamp(Math.sign(A.aim.x || 1) * 1.15, -2.6 - A.x, 2.6 - A.x); }
}
function launch(to, sp) { const d = tv.subVectors(to, P), t = d.length() / sp; pv.set(d.x / t, d.y / t + 2.4 * t, d.z / t); }
function release() {
  S.phase = 'fly'; S.t = 0; S.touch = null; S.faced++; S.hot = 0; S.defl = S.type === 'ohjuri';
  const sp = ({ ranne: 9.2, 'lämäri': 12.4, harhautus: 9.6, ohjuri: 10 }[S.type] + rnd(-.6, .6)) * (S.reb ? .85 : 1) * Math.min(1.75, .84 + S.lvl * .07);
  S.sp = sp; P.y = .04; launch(S.defl ? mate.tip : A.aim, sp); sfx.shot(S.type === 'lämäri' ? 1 : .6); trail.forEach(o => { o.p.copy(P); o.visible = true; });
}
function done(kind, txt) {
  S.phase = 'end'; S.t = 0; S.kind = kind;
  if (kind === 'goal') { S.goals++; S.streak = 0; say('Maali!', true); sfx.horn(); S.slow = .5; roar(.5); }
  else if (kind === 'save') { S.saves++; S.streak++; S.bestStreak = Math.max(S.streak, S.bestStreak); const m = Math.min(5, 1 + Math.floor(S.streak / 3)); S.score += (100 + (S.touch === 'räpylä' ? 50 : 0) + S.reb * 50) * m; say(txt + (m > 1 ? ` ×${m}` : '')); roar(Math.min(1, .35 + S.streak * .07 + S.reb * .2)); }
  else say(txt); hud();
}
const names = { 'räpylä': 'Räpylään!', kilpi: 'Kilpitorjunta!', patja: 'Patjatorjunta!', rinta: 'Rintaan!', maski: 'Maskiin!', maila: 'Mailalla!', 'käsi': 'Kädellä!' };

const lp = new V(), qn = new V(), nn = new V();
function hitGoalie() {
  for (const c of colliders) {
    lp.copy(P).applyMatrix4(c.inv); const h = c.h; qn.set(clamp(lp.x, -h.x, h.x), clamp(lp.y, -h.y, h.y), clamp(lp.z, -h.z, h.z)); nn.subVectors(lp, qn); let l = nn.length();
    if (l > R + .012) continue;
    if (l < 1e-5) { nn.set(0, 0, 1); l = lp.z - h.z; } else nn.divideScalar(l);
    nn.transformDirection(c.matrixWorld); const vn = pv.dot(nn); P.addScaledVector(nn, R + .013 - l); if (vn >= 0) continue;
    const hard = -vn > 3, k = c.type2; if (hard || !S.touch) { S.touch = k; S.hot = 0; }
    if (k === 'räpylä' && hard) { S.held = glove; pv.set(0, 0, 0); sfx.catch(); if (G.R > .6) S.slow = .28; return true; }
    if ((k === 'rinta' || k === 'käsi') && hard && Math.random() < .5) { S.held = torso; pv.set(0, 0, 0); sfx.soft(); return true; }
    const e = { rinta: .12, 'käsi': .2, patja: .38, kilpi: .5, maila: .4, maski: .4 }[k] ?? .3; pv.addScaledVector(nn, -(1 + e) * vn);
    if (k === 'kilpi') pv.x -= 2.2; if (k === 'patja') pv.x += (c === padL ? -1 : 1) * rnd(.2, 1.6); pv.multiplyScalar(k === 'rinta' ? .5 : .8);
    if (hard) (k === 'kilpi' || k === 'maila' || k === 'maski' ? sfx.hard : sfx.soft)();
  } return false;
}
const pipe = (dx, dy, dz, ax) => { const l = Math.hypot(dx, dy, dz), r = .035 + .035; if (l > r || l < 1e-6) return; nn.set(dx / l, dy / l, dz / l); const vn = pv.dot(nn); if (vn < 0) { pv.addScaledVector(nn, -1.65 * vn); if (vn < -2) { sfx.post(); S.post = true; roar(.3); } } P.addScaledVector(nn, r - l); };
function fly(dt) {
  const n = Math.max(1, Math.ceil(pv.length() * dt / .025)), h = dt / n;
  for (let i = 0; i < n; i++) {
    const oz = P.z; P.addScaledVector(pv, h); if (P.y > .021 || pv.y > 0) pv.y -= 4.8 * h;
    if (P.y < .02) { P.y = .02; pv.y = Math.abs(pv.y) > .6 ? Math.abs(pv.y) * .3 : 0; } if (P.y < .03) { const f = Math.exp(-.45 * h); pv.x *= f; pv.z *= f; }
    if (S.defl && P.z <= mate.tip.z) { S.defl = false; launch(A.aim, S.sp * .95); sfx.tick(); sfx.hard(); }
    if (S.scored) { if (P.z < -.8) { P.z = -.8; pv.set(pv.x * .1, 0, .3); } if (Math.abs(P.x) > .86) { P.x = Math.sign(P.x) * .86; pv.x *= -.1; } if (P.y > 1.15) { P.y = 1.15; pv.y = 0; } continue; }
    if (hitGoalie()) return;
    for (const s of [-1, 1]) if (P.y < GH) pipe(P.x - s * (GW + .035), 0, P.z);
    if (Math.abs(P.x) < GW + .05) pipe(0, P.y - GH - .035, P.z);
    if (oz >= -.03 && P.z < -.03 && Math.abs(P.x) < GW && P.y < GH) { S.scored = true; net.kick = 1; pv.multiplyScalar(.5); if (S.phase === 'fly') done('goal'); }
    if (P.z < -.05 && !S.scored && Math.abs(P.x) < GW + .05 && P.y < GH + .05 && P.z > -.9) { const s = Math.sign(P.x); if (Math.abs(P.x) > GW - .1) { P.x = s * (GW + .07); pv.x = s * Math.abs(pv.x) * .4; } }
    if (P.z < -3.85) { P.z = -3.85; pv.z = Math.abs(pv.z) * .35; sfx.tick(); } if (Math.abs(P.x) > 7.85) { P.x = Math.sign(P.x) * 7.85; pv.x *= -.4; } if (P.z > 11) pv.z = 0;
  }
}
function step(dt) {
  S.t += dt; const b = S.t;
  if (S.phase === 'gap') { const k = clamp(b / (S.gap * .75), 0, 1), e = k * k * (3 - 2 * k); A.x = lerp(A.ox, A.nx, e); A.z = lerp(A.oz, A.nz, e); S.scored = false; S.held = null; S.post = false; P.set(A.x + Math.sin(b * 11) * .1, .02, A.z); if (b > S.gap) windup(); }
  else if (S.phase === 'reb') { const k = clamp(b / .3, 0, 1); A.x = lerp(A.ox, P.x, k); A.z = lerp(A.oz, Math.max(P.z, 1.5), k); pv.multiplyScalar(Math.exp(-9 * dt)); P.addScaledVector(pv, dt); if (b > .3) { A.x = P.x; A.z = P.z; windup(true); } }
  else if (S.phase === 'wind') { const k = b / S.dur;
    if (S.type === 'harhautus') { const m = clamp((k - .15) / .6, 0, 1); A.x = A.bx + A.slide * m * m * (3 - 2 * m); if (k > .62) A.show.lerp(A.aim, ease(16, dt)); }
    P.set(A.x, .02, A.z); if (k >= 1) release(); }
  else if (S.phase === 'fly' || S.phase === 'end') {
    if (S.held) { S.held.getWorldPosition(P); P.addScaledVector(tv.set(Math.sin(G.yaw), 0, Math.cos(G.yaw)), S.held === torso ? .19 : .03); if (S.phase === 'fly') done('save', names[S.touch]); }
    else fly(dt);
    if (S.phase === 'fly') { if (S.touch) S.hot += dt; const sp = Math.hypot(pv.x, pv.z);
      if (S.touch && S.hot > .5) { const open = P.z > 1.15 && P.z > G.z + .5 && P.z < 4.6 && Math.abs(P.x) < Math.min(2.4, P.z * 1.1) && P.y < .12;
        if (open && S.reb < 2 && !S.noReb) { S.saves++; S.score += 100; S.reb++; S.streak++; S.bestStreak = Math.max(S.streak, S.bestStreak); say('Reboundi!'); hud(); S.touch = null; A.ox = A.x; A.oz = A.z; S.phase = 'reb'; S.t = 0; sfx.tick(); return; }
        if (S.hot > .8 || sp < .4) done('save', names[S.touch]); }
      else if (!S.touch && (P.z < -.6 || b > 1.6 || (S.post && b > .9))) done('miss', S.post ? 'Tolppa!' : 'Ohi!'); }
    if (S.phase === 'end' && S.t > (S.kind === 'goal' ? 1.5 : 1.05)) { if (S.goals >= 3) return over(); newAttack(); }
  }
}
function start() { audio(); Object.assign(S, { mode: 'play', score: 0, saves: 0, goals: 0, streak: 0, bestStreak: 0, faced: 0, lvl: 1, slow: 0, t: 0 }); Object.assign(G, { x: 0, z: .7, vx: 0, vz: 0, down: 0 }); clearKeys(); show(false); newAttack(); say('Valmiina!'); sfx.whistle(); }
function show(v) { $('menu').hidden = !v; $('hud').hidden = v; $('touch').hidden = v || !touch; if (v) setTimeout(() => $('go').focus({ preventScroll: true }), 0); else $('go').blur(); }
function over() {
  S.mode = 'over'; const rec = S.score > best; if (rec) { best = S.score; try { localStorage.setItem('molari.best', best); } catch {} } roar(.8);
  $('title').outerHTML = `<h2 id="title">${rec ? 'Uusi ennätys!' : 'Peli ohi'}</h2>`; $('lead').textContent = `${S.saves} torjuntaa, pisin putki ${S.bestStreak}. Pääsit tasolle ${S.lvl}.`;
  $('nums').hidden = false; $('nums').innerHTML = `<div><b>${S.score}</b>pistettä</div><div><b>${Math.round(S.saves / (S.saves + S.goals) * 100)} %</b>torjunta</div><div><b>${best}</b>ennätys</div>`;
  $('keys').hidden = $('tkeys').hidden = true; $('go').textContent = 'Uudestaan'; show(true);
}
function pause(v) { if (v && S.mode === 'play') { S.mode = 'pause'; $('title').outerHTML = '<h2 id="title">Tauko</h2>'; $('lead').textContent = `${S.score} pistettä, taso ${S.lvl}.`; $('nums').hidden = true; $('keys').hidden = touch; $('tkeys').hidden = !touch; $('go').textContent = 'Jatka'; show(true); clearKeys(); } else if (!v && S.mode === 'pause') { S.mode = 'play'; audio(); show(false); } }

/* ---------- Ohjaus ---------- */
let touch = matchMedia('(pointer:coarse)').matches; const joy = { x: 0, y: 0 };
const clearKeys = () => { for (const k in keys) keys[k] = false; joy.x = joy.y = 0; };
const kmap = { KeyA: 'a', KeyS: 's', KeyD: 'd', Space: ' ', ArrowLeft: 'ArrowLeft', ArrowRight: 'ArrowRight', ArrowUp: 'ArrowUp', ArrowDown: 'ArrowDown' };
addEventListener('keydown', e => { if (e.metaKey || e.ctrlKey) return; if (e.code === 'Escape' || e.code === 'KeyP') return pause(S.mode === 'play'); const k = kmap[e.code]; if (!k || S.mode !== 'play') return; e.preventDefault(); keys[k] = true; });
addEventListener('keyup', e => { const k = kmap[e.code]; if (k) { keys[k] = false; if (S.mode === 'play') e.preventDefault(); } });
addEventListener('blur', () => pause(true)); document.addEventListener('visibilitychange', () => document.hidden && pause(true));
$('go').onclick = () => S.mode === 'pause' ? pause(false) : start(); $('pause').onclick = e => { e.currentTarget.blur(); pause(true); };
const setMute = () => { $('wave').style.display = mute ? 'none' : ''; $('snd').setAttribute('aria-label', mute ? 'Äänet päälle' : 'Äänet pois'); if (AC) AC.out.gain.value = mute ? 0 : .8; };
$('snd').onclick = e => { e.currentTarget.blur(); mute = !mute; try { localStorage.setItem('molari.mute', mute ? '1' : '0'); } catch {} setMute(); }; setMute();
addEventListener('pointerdown', e => { if (e.pointerType === 'touch' && !touch) { touch = true; if (S.mode === 'play') $('touch').hidden = false; } }, true);
const st = $('stick'), nub = st.firstElementChild; let jid = null;
const joyMove = e => { const r = st.getBoundingClientRect(), f = r.width * .32; let x = (e.clientX - r.left - r.width / 2) / f, y = (e.clientY - r.top - r.height / 2) / f; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } joy.x = Math.abs(x) < .15 ? 0 : x; joy.y = Math.abs(y) < .35 ? 0 : y; nub.style.transform = `translate(${x * 75}%,${y * 75}%)`; };
st.onpointerdown = e => { jid = e.pointerId; st.setPointerCapture(jid); joyMove(e); }; st.onpointermove = e => e.pointerId === jid && joyMove(e);
st.onpointerup = st.onpointercancel = () => { jid = null; joy.x = joy.y = 0; nub.style.transform = ''; };
const pads = $('pads'), fingers = new Map();
const press = () => { const v = [...fingers.values()]; for (const s of pads.children) s.classList.toggle('on', v.includes(s)); const j = v.map(s => s ? s.dataset.k : '').join(''); keys.a = j.includes('a'); keys.d = j.includes('d'); keys.s = j.includes('s'); keys[' '] = j.includes('_'); };
const near = e => { let b, m = 1e9; for (const s of pads.children) { const r = s.getBoundingClientRect(), d = Math.hypot(Math.max(r.left - e.clientX, 0, e.clientX - r.right), Math.max(r.top - e.clientY, 0, e.clientY - r.bottom)); if (d < m) { m = d; b = s; } } return m < 60 ? b : null; };
pads.onpointerdown = e => { pads.setPointerCapture(e.pointerId); fingers.set(e.pointerId, near(e)); press(); };
pads.onpointermove = e => { if (fingers.has(e.pointerId)) { fingers.set(e.pointerId, near(e)); press(); } };
pads.onpointerup = pads.onpointercancel = e => { fingers.delete(e.pointerId); press(); };
document.addEventListener('contextmenu', e => e.preventDefault());
$('keys').hidden = touch; $('tkeys').hidden = !touch;

/* ---------- Piirto ---------- */
const cp = new V(0, 1.45, 6.9), look = new V(); let camYaw = 0, tall = false;
function size() { const w = innerWidth, h = innerHeight; ren.setPixelRatio(ratio); ren.setSize(w, h, false); cam.aspect = w / h; tall = cam.aspect < .9;
  cam.fov = clamp(2 * Math.atan(Math.tan(.225) / cam.aspect) * 57.3, 39, 62); cam.updateProjectionMatrix(); }
addEventListener('resize', size); size();
function draw(dt, t) {
  poseGoalie(t);
  // Kamera on lyöjän silmissä, hieman kiekon takana
  const l = Math.hypot(A.x, A.z), back = Math.max(tall ? 2.4 : 2.9, 6.1 - l), k = ease(S.phase === 'reb' ? 9 : 7, dt);
  cp.lerp(tv.set(A.x * (1 + back / l), 1.42, A.z * (1 + back / l)), k); cam.position.copy(cp);
  camYaw = lerp(camYaw, Math.atan2(cp.x * .93, cp.z), k); cam.rotation.set(tall ? -.3 : -.265, camYaw, 0, 'YXZ');
  shooter.position.set(P.x, 0, P.z); if (S.phase === 'fly' || S.phase === 'end') shooter.position.set(A.x, 0, A.z); shooter.rotation.y = Math.atan2(A.x, A.z);
  let sw = 0, wd = 0; const pw = S.type === 'lämäri' ? 1.15 : .38;
  if (S.phase === 'wind') { const q = S.t / S.dur; wd = Math.min(1, q * 2); sw = q < .82 ? pw * Math.sin(Math.min(1, q / .6) * Math.PI / 2) : pw * (1 - (q - .82) / .18); } else if (S.phase === 'fly') sw = -.55 * Math.sin(Math.min(1, S.t * 5) * Math.PI / 2); else if (S.phase === 'end') sw = -.55 * Math.max(0, 1 - S.t * 2);
  club.rotation.set(sw * .1, 0, sw); sBlade.rotation.set(-wd * clamp(A.show.y, 0, 1.1) * .95, -wd * clamp(A.show.x, -1, 1) * .75, 0);
  const hint = S.mode === 'play' && S.phase === 'wind' && S.faced < 5; ring.material.opacity = lerp(ring.material.opacity, hint ? .95 : 0, ease(14, dt)); ring.position.copy(A.aim); ring.scale.setScalar(1.6 - .6 * clamp(S.t / (S.dur || 1), 0, 1));
  if (S.phase === 'fly' || S.phase === 'end') { let q = P; for (const o of trail) { o.p.lerp(q, ease(75, dt)); o.position.copy(o.p); q = o.p; } } puck.rotation.y += dt * 9; puck.rotation.x = P.y > .1 && !S.held ? Math.sin(t * 22) * .25 : 0;
  net.kick = (net.kick || 0) * Math.exp(-5 * dt); net.scale.z = 1 + net.kick * .22 * Math.abs(Math.cos(t * 26));
  if (cheer > .02) { drawCrowd(t); cheer *= Math.exp(-1.1 * dt); }
  ren.render(scene, cam);
}
let last = 0, slowFrames = 0, T0 = 0;
function tick(dt) { if (S.slow > 0) { S.slow -= dt; dt *= .3; } T0 += dt; if (S.mode === 'play') { moveGoalie(dt, S.held ? A : P); poseGoalie(T0); step(dt); } else if (S.mode === 'menu') { G.x = Math.sin(T0 * .8) * .35; G.R = Math.max(0, Math.sin(T0 * 1.3)) ** 3; G.L = Math.max(0, -Math.sin(T0 * 1.3)) ** 3; G.down = Math.max(0, Math.sin(T0 * .55)) ** 6; } return dt; }
function loop(now) { const raw = (now - last) / 1000; last = now; const dt = clamp(raw, 0, .033); if (S.mode !== 'pause') draw(tick(dt), T0);
  if (S.mode === 'play' && ratio > 1) { slowFrames = raw > .024 ? slowFrames + 1 : Math.max(0, slowFrames - 1); if (slowFrames > 40) { ratio = Math.max(1, ratio - .35); slowFrames = 0; size(); } } }
ren.setAnimationLoop(loop);
window.molari = { goalie, shooter, ring, trail, S, G, A, P, keys, tick, draw, ren, start, cam, zones }; // testejä varten
