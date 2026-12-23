// Molari – jääkiekon torjuntapeli. Mitat metreinä: maaliviiva z=0, lyöjä +z-suunnassa, x oikealle lyöjästä katsoen.
import * as T from './three.min.js?v=2';
const $ = id => document.getElementById(id), { Vector3: V } = T;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), lerp = (a, b, t) => a + (b - a) * t;
const rnd = (a, b) => a + Math.random() * (b - a), pick = a => a[Math.random() * a.length | 0];
const ease = (k, dt) => 1 - Math.exp(-k * dt);
try { await Promise.race([document.fonts.load('900 90px Gabarito'), new Promise(q => setTimeout(q, 1500))]); } catch {}
const GW = .915, GH = 1.22, R = .055;

/* ---------- Näkymä ---------- */
const ren = new T.WebGLRenderer({ canvas: $('c'), antialias: true });
ren.shadowMap.enabled = true; ren.shadowMap.type = T.PCFShadowMap;
ren.toneMapping = T.ACESFilmicToneMapping; ren.toneMappingExposure = 1.02;
let ratio = Math.min(devicePixelRatio, 2);
const scene = new T.Scene(); scene.background = new T.Color('#07202a'); scene.fog = new T.Fog('#07202a', 15, 40);
const cam = new T.PerspectiveCamera(38, 1, .1, 60);
const mat = (color, roughness = .7, o = {}) => new T.MeshStandardMaterial({ color, roughness, ...o });
const mesh = (g, m, p, sh = true) => { const o = new T.Mesh(g, m); o.castShadow = sh; o.receiveShadow = true; p && p.add(o); return o; };
const rbox = (w, h, d, r = .04) => new T.RoundedBoxGeometry(w, h, d, 3, r);
const canvasTex = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; };

{ const pm = new T.PMREMGenerator(ren); scene.environment = pm.fromScene(new T.RoomEnvironment(), .04).texture; scene.environmentIntensity = .42; }
const glowTex = canvasTex(64, 64, g => { const a = g.createRadialGradient(32, 32, 0, 32, 32, 32); a.addColorStop(0, '#fff'); a.addColorStop(.18, '#dff4ffcc'); a.addColorStop(1, '#0000'); g.fillStyle = a; g.fillRect(0, 0, 64, 64); });
scene.add(new T.HemisphereLight('#dff5ff', '#8fb9c8', .75));
const sun = new T.DirectionalLight('#fff3e0', 2.9); sun.position.set(-4, 11, 8.5); sun.target.position.set(0, 0, 4.5); sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -6, right: 6, top: 8, bottom: -8, near: 1, far: 24 }); sun.shadow.bias = -.0005; sun.shadow.normalBias = .025; sun.shadow.radius = 3;
const rim = new T.DirectionalLight('#7fd4ff', 1.5); rim.position.set(3, 5, -7); scene.add(sun, sun.target, rim);

// Jää: x ±9, z -4 … 22. Pinta heijastaa kentän: sama näkymä piirretään ensin peilikuvana
const refl = { on: true, rt: new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType }), uR: { value: null }, uS: { value: new T.Vector2() }, uK: { value: 1 } }; refl.uR.value = refl.rt.texture;
const iceMat = mat('#ffffff', .38, { envMapIntensity: .5, map: canvasTex(1600, 2312, (g, W, H) => {
  const s = W / 18, X = x => (x + 9) * s, Y = z => (z + 4) * s;
  const bg = g.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#dcedf4'); bg.addColorStop(1, '#cfe4ee'); g.fillStyle = bg; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 60; i++) { const x = Math.random() * W, y = Math.random() * H, q = rnd(120, 380), a = g.createRadialGradient(x, y, 0, x, y, q); a.addColorStop(0, `rgba(${i % 2 ? '255,255,255' : '150,195,215'},.16)`); a.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = a; g.fillRect(x - q, y - q, q * 2, q * 2); }
  const crease = () => { g.beginPath(); g.moveTo(X(-1.22), Y(0)); g.lineTo(X(-1.22), Y(1.37)); g.quadraticCurveTo(X(0), Y(2.35), X(1.22), Y(1.37)); g.lineTo(X(1.22), Y(0)); };
  g.fillStyle = '#5fbbe3'; crease(); g.fill(); g.strokeStyle = '#cf1f2b'; g.lineWidth = .05 * s; g.stroke();
  g.beginPath(); g.moveTo(0, Y(0)); g.lineTo(W, Y(0)); g.stroke();
  for (const x of [-6.7, 6.7]) { g.beginPath(); g.arc(X(x), Y(6), 4.5 * s, 0, 7); g.stroke(); g.fillStyle = '#cf1f2b'; g.beginPath(); g.arc(X(x), Y(6), .3 * s, 0, 7); g.fill();
    for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { g.beginPath(); g.moveTo(X(x + a * .6), Y(6 + b * 1.4)); g.lineTo(X(x + a * .6), Y(6 + b * .3)); g.lineTo(X(x + a * 1.5), Y(6 + b * .3)); g.stroke(); } }
  g.fillStyle = '#1d5fc0'; g.fillRect(0, Y(17.3), W, .3 * s);
  g.lineCap = 'round';
  for (let i = 0; i < 1500; i++) { // luistimen jälkiä, eniten maalin edessä
    const near = i % 3, x = near ? X(rnd(-4, 4)) : Math.random() * W, y = near ? Y(rnd(.4, 9)) : Math.random() * H, a = Math.random() * 7, l = rnd(20, 170), b = rnd(-.6, .6);
    g.strokeStyle = `rgba(${Math.random() < .62 ? '255,255,255' : '95,145,168'},${rnd(.12, .5)})`; g.lineWidth = rnd(.6, 2.2);
    g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * l / 2, y + Math.sin(a) * l / 2, x + Math.cos(a + b) * l, y + Math.sin(a + b) * l); g.stroke();
  }
}) });
iceMat.onBeforeCompile = q => { q.uniforms.uR = refl.uR; q.uniforms.uS = refl.uS; q.uniforms.uK = refl.uK;
  q.fragmentShader = 'uniform sampler2D uR; uniform vec2 uS; uniform float uK;\n' + q.fragmentShader.replace('#include <opaque_fragment>', `
  { vec2 u = gl_FragCoord.xy / uS; u.x += (diffuseColor.g - .87) * .05; vec3 rf = vec3(0.); for (int i = -3; i <= 3; i++) rf += texture2D(uR, u + vec2(float(i) * .0011, float(i) * .0042)).rgb;
    float fr = pow(1. - clamp(dot(normalize(vViewPosition), normal), 0., 1.), 2.5); outgoingLight = mix(outgoingLight, rf / 7., uK * (.1 + .5 * fr)); }
  #include <opaque_fragment>`); };
const ice = mesh(new T.PlaneGeometry(18, 26), iceMat, scene, false); ice.rotation.x = -Math.PI / 2; ice.position.z = 9;

// Laita kiertää kentän pyöristetyin kulmin
const path = [[-9, 22]]; for (let i = 0; i <= 12; i++) { const a = i / 12 * Math.PI / 2; path.push([-9 + 3.4 * (1 - Math.cos(a)), -.6 - 3.4 * Math.sin(a)]); } for (let i = 12; i >= 0; i--) { const a = i / 12 * Math.PI / 2; path.push([9 - 3.4 * (1 - Math.cos(a)), -.6 - 3.4 * Math.sin(a)]); } path.push([9, 22]);
const ribbon = (y0, y1, m, out = 0, slope = 0) => { const ps = [], uv = [], ix = []; let u = 0; const mid = path.length / 2; path.forEach(([x, z], i) => { if (i) u += Math.hypot(x - path[i - 1][0], z - path[i - 1][1]); const l = Math.hypot(x, z - 6) || 1, nx = x / l, nz = (z - 6) / l; ps.push(x + nx * out, y0, z + nz * out, x + nx * (out + slope), y1, z + nz * (out + slope)); uv.push(u, 0, u, 1); if (i) { const k = i * 2; ix.push(k - 2, k, k - 1, k - 1, k, k + 1); } });
  const c = u / 2; for (let i = 0; i < uv.length; i += 2) uv[i] = (uv[i] - c) / 12 + .5; const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(ps, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); const o = mesh(g, m, scene, false); m.side = T.DoubleSide; return o; };
const boardTex = canvasTex(2048, 176, (g, W, H) => { g.fillStyle = '#eef4f6'; g.fillRect(0, 0, W, H); g.textAlign = 'center'; g.textBaseline = 'middle';
  [['Ruskamaa', '#e58a1f', '#fff3dc'], ['Molari', '#0e6172', '#fff3dc'], ['Impostori', '#e2403a', '#fff3dc'], ['Aarnin pelit', '#1d4fd0', '#ffffff']].forEach(([t, b, c], i) => { const x = (i + .5) * W / 4 - W / 8, dr = q => { g.fillStyle = b; g.fillRect(q - 205, 16, 410, 116); g.fillStyle = c; g.font = '900 78px Gabarito,Arial'; g.fillText(t, q, 77); }; dr(x + W / 8); });
  g.fillStyle = '#ffc928'; g.fillRect(0, 146, W, 30); g.fillStyle = '#00000022'; g.fillRect(0, 143, W, 3); }); boardTex.wrapS = T.RepeatWrapping;
ribbon(0, 1, mat('#ffffff', .35, { map: boardTex }));
ribbon(1, 1.06, mat('#0e6172', .4)); ribbon(1.06, 1.061, mat('#12798d', .4), 0, .16);
const glass = ribbon(1.06, 2.7, new T.MeshBasicMaterial({ color: '#bfe9f7', transparent: true, opacity: .07, depthWrite: false })); glass.renderOrder = 2; ribbon(2.68, 2.71, mat('#a9c3cc', .3, { metalness: .5 }));
{ const g = new T.BoxGeometry(.035, 1.65, .035), m = mat('#9fbac2', .35, { metalness: .5 }), pts = []; for (let x = -4.8; x <= 4.9; x += 2.4) pts.push([x, -4]); for (let z = 0; z < 22; z += 2.4) pts.push([-9, z], [9, z]); for (const [x, z] of pts) mesh(g, m, scene, false).position.set(x, 1.88, z); }

// Yleisö hämärässä katsomossa
const N = 840, dim = new T.MeshStandardMaterial({ roughness: 1, envMapIntensity: .3 }), crowd = new T.InstancedMesh(new T.SphereGeometry(.125, 12, 10), dim, N), hair = new T.InstancedMesh(new T.SphereGeometry(.137, 12, 6, 0, 6.3, 0, 1.35), dim, N), bodies = new T.InstancedMesh(new T.CapsuleGeometry(.2, .3, 4, 10), dim, N), seats = [];
{ const skin = ['#e8b796', '#c98e68', '#8a5a3c', '#f1c9ac'], cl = ['#ff7a1a', '#0e6172', '#0e6172', '#f4f1e6', '#d9a520', '#8f2a30', '#27566a', '#15323b', '#22343b'], hr = ['#2b1c12', '#5a3a20', '#b98a4a', '#14100d', '#7d7a76', '#ff7a1a'], c = new T.Color();
  for (let i = 0; i < N; i++) { const q = i / 120 | 0, j = i % 120, side = j < 44 ? 0 : j < 82 ? 3 : 4, u = (side ? (j - 44) % 38 - 14 : j - 21.5) * .56 + (q % 2) * .28 + rnd(-.07, .07), d = 1.1 + q * .8 + rnd(-.06, .06), y = 1.0 + q * .44 + rnd(-.05, .05);
    seats.push(side < 3 ? [u, y, -4 - d] : [side === 3 ? -9 - d : 9 + d, y, 4 + u]); const f = .5 * Math.pow(.8, q);
    crowd.setColorAt(i, c.set(pick(skin)).multiplyScalar(f)); hair.setColorAt(i, c.set(pick(hr)).multiplyScalar(f)); bodies.setColorAt(i, c.set(pick(cl)).multiplyScalar(f * .8)); } scene.add(crowd, bodies, hair);
  const step = mat('#0a1a20', 1, { envMapIntensity: .1 }); for (let q = 0; q < 7; q++) { const h = .75 + q * .44; mesh(new T.BoxGeometry(34, h, .8), step, scene, false).position.set(0, h / 2, -5.1 - q * .8); for (const s of [-1, 1]) mesh(new T.BoxGeometry(.8, h, 26), step, scene, false).position.set(s * (10.1 + q * .8), h / 2, 9); } }
let cheer = 0; const m4 = new T.Matrix4();
const drawCrowd = t => { for (let i = 0; i < N; i++) { const s = seats[i], y = s[1] + Math.max(0, Math.sin(t * 9 + i * 1.7)) * .28 * cheer; m4.makeTranslation(s[0], y + .47, s[2]); crowd.setMatrixAt(i, m4); m4.makeTranslation(s[0], y + .485, s[2] - (Math.abs(s[0]) < 13 && s[2] < -4 ? .015 : 0)); hair.setMatrixAt(i, m4); m4.makeTranslation(s[0], y, s[2]); bodies.setMatrixAt(i, m4); } crowd.instanceMatrix.needsUpdate = hair.instanceMatrix.needsUpdate = bodies.instanceMatrix.needsUpdate = true; };
drawCrowd(0); for (const o of [crowd, bodies, hair]) o.frustumCulled = false;
// Kameran salamat katsomossa
const flashes = Array.from({ length: 7 }, () => { const o = mesh(new T.PlaneGeometry(.7, .7), new T.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending, fog: false, map: glowTex }), scene, false); o.receiveShadow = false; return o; });

// Maali
const goal = new T.Group(), red = mat('#dc1f2a', .35); scene.add(goal);
for (const s of [-1, 1]) mesh(new T.CylinderGeometry(.035, .035, GH + .035, 14), red, goal).position.set(s * (GW + .035), GH / 2 + .017, 0);
{ const b = mesh(new T.CylinderGeometry(.035, .035, GW * 2 + .14, 14), red, goal); b.rotation.z = Math.PI / 2; b.position.y = GH + .035; }
for (const s of [-1, 1]) { const b = mesh(new T.CylinderGeometry(.03, .03, .86, 10), mat('#f4f7f8', .4), goal); b.rotation.x = Math.PI / 2; b.position.set(s * (GW + .02), .03, -.43); const v = mesh(new T.CylinderGeometry(.022, .022, GH, 10), mat('#f4f7f8', .4), goal); v.position.set(s * (GW + .02), GH / 2, -.86); }
{ const b = mesh(rbox(GW * 2 + .06, .2, .07, .03), mat('#1d4fd0', .7), goal); b.position.set(0, .1, -.86); const u = mesh(new T.CylinderGeometry(.022, .022, GW * 2 + .06, 10), mat('#f4f7f8', .4), goal); u.rotation.z = Math.PI / 2; u.position.set(0, GH, -.86); }
const net = new T.Group(); goal.add(net);
{ const tex = (u, v) => { const t = canvasTex(64, 64, g => { g.strokeStyle = '#fff'; g.lineWidth = 5; g.beginPath(); g.moveTo(32, 0); g.lineTo(64, 32); g.lineTo(32, 64); g.lineTo(0, 32); g.closePath(); g.stroke(); }); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(u / .07, v / .07); return t; };
  const pl = (w, h, f) => { const o = mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: tex(w, h), transparent: true, depthWrite: false, side: T.DoubleSide, color: '#f2fafc' }), net, false); f(o); };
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
const cloth = canvasTex(256, 256, g => { g.fillStyle = '#808080'; g.fillRect(0, 0, 256, 256); for (let i = 0; i < 26; i++) { const x = rnd(0, 256), y = rnd(0, 256), a = g.createLinearGradient(x - 14, 0, x + 14, 0); a.addColorStop(0, '#80808000'); a.addColorStop(.5, i % 2 ? '#d0d0d088' : '#30303088'); a.addColorStop(1, '#80808000'); g.save(); g.translate(x, y); g.rotate(rnd(-.5, .5)); g.translate(-x, -y); g.fillStyle = a; g.fillRect(x - 14, y - 90, 28, 180); g.restore(); } });
const lathe = (pts, m, z, p) => { const o = mesh(new T.LatheGeometry(pts.map(q => new T.Vector2(q[0], q[1])), 40, Math.PI), m, p); o.scale.z = z; return o; };
lathe([[.305, -.33], [.3, -.3], [.285, -.16], [.285, 0], [.3, .1], [.3, .17], [.26, .235], [.17, .28], [.09, .3], [.02, .3]], mat('#fff', .85, { bumpMap: cloth, bumpScale: 2.2, map: canvasTex(1024, 512, (g, W, H) => { // v alhaalta ylös; etupuoli keskellä
  g.fillStyle = col.jersey; g.fillRect(0, 0, W, H); g.fillStyle = col.cream; g.fillRect(0, H * .78, W, 46); g.fillStyle = col.pad; g.fillRect(0, H * .78 + 13, W, 20); g.fillStyle = '#0a4552'; g.fillRect(0, 0, W, H * .2);
  g.textAlign = 'center'; g.fillStyle = '#0a4552'; g.font = '900 190px Gabarito,Arial'; g.fillText('1', W / 2 + 5, H * .7 + 5); g.fillStyle = col.cream; g.fillText('1', W / 2, H * .7); }) }), .66, torso);
for (const s of [-1, 1]) { const o = mesh(new T.SphereGeometry(.135, 20, 14), mat(col.jersey, .85, { bumpMap: cloth, bumpScale: 2 }), torso); o.position.set(s * .265, .17, 0); o.scale.set(1.05, .86, 1); }
mesh(new T.CylinderGeometry(.085, .11, .1, 16), M.d, torso).position.set(0, .32, .02);
const hips = part('rinta', .5, .26, .3); mesh(rbox(.48, .28, .33, .13), M.d, hips);
const head = part('maski', .24, .28, .26);
{ mesh(new T.SphereGeometry(.15, 32, 24, -Math.PI / 2), mat('#fff', .22, { map: canvasTex(512, 256, g => { g.fillStyle = col.cream; g.fillRect(0, 0, 512, 256); g.fillStyle = col.jersey; for (const [x, d] of [[60, 1], [452, -1], [0, 1], [512, -1]]) { g.beginPath(); g.moveTo(x, 60); g.quadraticCurveTo(x + d * 90, 100, x + d * 60, 170); g.quadraticCurveTo(x + d * 30, 130, x, 220); g.fill(); } }) }), head).scale.set(.92, 1.08, 1);
  const f = mesh(new T.SphereGeometry(.152, 24, 18, 0, 6.3, 0, 1.05), M.p, head); f.scale.set(.92, 1.08, 1.01);
  const face = mesh(new T.SphereGeometry(.142, 20, 14), M.d, head); face.scale.set(.66, .62, 1.0); face.position.set(0, -.015, .022);
  for (let i = -2; i <= 2; i++) { const b = mesh(new T.TorusGeometry(.148, .005, 6, 18, 1.35), M.s, head, false); b.position.set(0, i * .032 - .015, .012); b.rotation.set(Math.PI / 2, 0, Math.PI / 2 - .675); b.scale.setScalar(1.02 - Math.abs(i) * .025); }
  for (const x of [-.055, 0, .055]) { const b = mesh(new T.TorusGeometry(.15, .005, 6, 14, 1), M.s, head, false); b.position.set(x, -.015, .012 - Math.abs(x) * .18); b.rotation.set(0, -Math.PI / 2, -.5, 'YXZ'); } }
const padTex = canvasTex(256, 720, (g, W, H) => { g.fillStyle = col.pad; g.fillRect(0, 0, W, H);
  g.fillStyle = col.cream; g.beginPath(); g.moveTo(0, 60); g.lineTo(W, 0); g.lineTo(W, 190); g.lineTo(0, 290); g.fill(); g.beginPath(); g.moveTo(0, 470); g.lineTo(W, 380); g.lineTo(W, 430); g.lineTo(0, 520); g.fill(); g.fillStyle = col.jersey; g.beginPath(); g.moveTo(0, 310); g.lineTo(W, 212); g.lineTo(W, 262); g.lineTo(0, 362); g.fill(); g.beginPath(); g.moveTo(0, 545); g.lineTo(W, 455); g.lineTo(W, 478); g.lineTo(0, 570); g.fill();
  g.strokeStyle = '#0005'; g.lineWidth = 4; for (const y of [150, 330, 410, 495, 600]) { g.beginPath(); g.moveTo(0, y); g.quadraticCurveTo(W / 2, y + 12, W, y); g.stroke(); g.strokeStyle = '#fff6'; g.lineWidth = 2; g.setLineDash([9, 7]); g.beginPath(); g.moveTo(0, y + 8); g.quadraticCurveTo(W / 2, y + 20, W, y + 8); g.stroke(); g.setLineDash([]); g.strokeStyle = '#0005'; g.lineWidth = 4; }
  const a = g.createLinearGradient(0, 0, W, 0); a.addColorStop(0, '#0004'); a.addColorStop(.2, '#fff2'); a.addColorStop(.6, '#0000'); a.addColorStop(1, '#0004'); g.fillStyle = a; g.fillRect(0, 0, W, H); });
const padFront = mat('#fff', .42, { map: padTex });
const mkPad = s => { const o = part('patja', .29, .82, .17); mesh(rbox(.28, .82, .15, .065), [M.p, M.p, M.p, M.p, padFront, M.d], o);
  const e = mesh(new T.CapsuleGeometry(.035, .72, 6, 12), M.c, o); e.position.set(s * .125, .01, .06);
  for (const y of [.13, .06, -.01]) { const k = mesh(new T.CapsuleGeometry(.03, .16, 6, 12), M.d, o); k.rotation.z = Math.PI / 2; k.position.set(-s * .02, y, .066); k.scale.set(1, 1, .55); }
  mesh(rbox(.2, .12, .24, .05), M.d, o).position.set(0, -.4, .02); mesh(rbox(.025, .05, .3, .01), M.s, o).position.set(0, -.465, .02); return o; };
const padL = mkPad(-1), padR = mkPad(1);
const limb = r => { const o = part('käsi', r * 2, 1, r * 2); o.m = mesh(new T.CylinderGeometry(r, r * .85, 1, 14), M.j, o); return o; };
// Hihat: näkyvä käsi taipuu kyynärpäästä, törmäyskappale on suora
const mkSleeve = () => { const jm = mat(col.jersey, .85, { bumpMap: cloth, bumpScale: 2 }), q = (a, b, m) => { const o = new T.Group(); goalie.add(o); o.h = new V(); o.m = mesh(new T.CylinderGeometry(b, a, 1, 18), m, o); return o; }, e = mesh(new T.SphereGeometry(.093, 16, 12), jm, goalie);
  const cuff = mat('#fff', .85, { map: canvasTex(8, 128, g => { g.fillStyle = col.jersey; g.fillRect(0, 0, 8, 128); g.fillStyle = col.cream; g.fillRect(0, 30, 8, 44); g.fillStyle = col.pad; g.fillRect(0, 43, 8, 18); }) }); return { u: q(.105, .092, jm), l: q(.092, .075, cuff), e }; };
const slL = mkSleeve(), slR = mkSleeve(), elb = new V();
const sleeve = (o, a, b, s) => { const d = a.distanceTo(b), n = Math.sqrt(Math.max(.0004, .1 - d * d / 4)); elb.addVectors(a, b).multiplyScalar(.5); elb.x += s * n * .75; elb.y -= n * .55; elb.z -= n * .2; stretch(o.u, a, elb); stretch(o.l, elb, b); o.e.position.copy(elb); };
const armL = limb(.085), armR = limb(.085), thL = limb(.11), thR = limb(.11); thL.m.material = thR.m.material = M.d; armL.m.visible = armR.m.visible = false; thL.type2 = thR.type2 = 'patja';
const blocker = part('kilpi', .23, .4, .09); mesh(rbox(.23, .4, .06, .028), [M.c, M.c, M.c, M.c, mat('#fff', .4, { map: canvasTex(230, 400, (g, W, H) => { g.fillStyle = col.pad; g.fillRect(0, 0, W, H); g.fillStyle = col.cream; g.beginPath(); g.moveTo(0, 90); g.lineTo(W, 20); g.lineTo(W, 170); g.lineTo(0, 250); g.fill(); g.fillStyle = col.jersey; g.beginPath(); g.moveTo(0, 275); g.lineTo(W, 195); g.lineTo(W, 235); g.lineTo(0, 315); g.fill(); g.strokeStyle = '#fff7'; g.lineWidth = 3; g.setLineDash([9, 7]); g.strokeRect(16, 16, W - 32, H - 32); }) }), M.d], blocker); mesh(rbox(.13, .15, .14, .05), M.d, blocker).position.z = -.07;
const glove = part('räpylä', .32, .34, .16);
{ const cup = mesh(new T.SphereGeometry(.17, 20, 12, 0, 6.3, 0, 1.5), M.p, glove); cup.rotation.x = -Math.PI / 2; cup.scale.set(1, .75, 1.05); cup.material = mat(col.pad, .55, { side: T.DoubleSide });
  const ri = mesh(new T.TorusGeometry(.168, .026, 8, 26), M.c, glove); ri.scale.y = 1.05; mesh(rbox(.2, .13, .1, .04), M.c, glove).position.set(-.03, -.17, 0);
  const web = mesh(new T.RingGeometry(.0, .1, 6), M.d, glove, false); web.position.set(.03, .06, -.09); web.visible = false;
  const lace = mat('#fff3dc', .6), tw = new T.Group(); glove.add(tw); tw.position.set(-.05, .1, -.035); tw.rotation.z = .5; for (let i = -2; i <= 2; i++) { const a = mesh(new T.CylinderGeometry(.005, .005, .17 - Math.abs(i) * .025, 6), lace, tw); a.position.x = i * .026; const b = mesh(new T.CylinderGeometry(.005, .005, .15 - Math.abs(i) * .025, 6), lace, tw); b.rotation.z = Math.PI / 2; b.position.y = i * .028; }
  const th = mesh(new T.CapsuleGeometry(.04, .12, 6, 12), M.p, glove); th.position.set(-.16, .03, .02); th.rotation.z = -.25; mesh(rbox(.21, .1, .115, .03), M.p, glove).position.set(-.03, -.215, -.01); }
const paddle = part('maila', .07, 1, .035); paddle.m = mesh(new T.BoxGeometry(.07, 1, .03), M.w, paddle);
const blade = part('maila', .36, .09, .035); mesh(rbox(.36, .09, .03, .012), M.c, blade);
mesh(rbox(.2, .095, .034, .012), M.d, blade).position.x = -.02;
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
  const ix = clamp((on('ArrowRight') ? 1 : 0) - (on('ArrowLeft') ? 1 : 0) + joy.x, -1, 1), iz = clamp((on('ArrowDown') ? 1 : 0) - (on('ArrowUp') ? 1 : 0) + joy.y, -1, 1);
  const sp = lerp(2.7, 1.15, G.down);
  G.vx = lerp(G.vx, ix * sp, ease(11, dt)); G.vz = lerp(G.vz, iz * sp * .8, ease(9, dt));
  if (G.down < .6 && Math.abs(ix * sp - G.vx) > 2.2) spray(G.x + Math.sign(G.vx) * .3, .02, G.z + .15, 2, .5, G.vx * .5, .4);
  if (dn && G.down < .5 && G.down > .1) spray(G.x + rnd(-.7, .7), .02, G.z + .3, 3, .7);
  G.x = clamp(G.x + G.vx * dt, -1, 1); G.z = clamp(G.z + G.vz * dt, .3, 1.9);
  G.yaw = lerp(G.yaw, clamp(Math.atan2(look.x - G.x, look.z - G.z), -.95, .95), ease(8, dt));
}
function poseGoalie(t) {
  const { down: q, L, R: Rr, five: f } = G, sway = Math.sin(t * 3) * .008;
  goalie.position.set(G.x, 0, G.z); goalie.rotation.y = G.yaw;
  // Linkkuveitsi: lantio takana ja alhaalla, ylävartalo taittuu eteen, jalat leveällä
  const lean = lerp(.74, .3, q), hz = lerp(-.2, -.04, q), up1 = d => hip + d * Math.cos(lean), fw = d => hz + d * Math.sin(lean);
  const hip = lerp(.64, .4, q) + sway, tilt = clamp(G.vx * -.05, -.14, .14) + (L - Rr) * .1;
  hips.position.set(0, hip, hz); hips.rotation.x = lean * .5; torso.position.set(-tilt * .4, up1(.3), fw(.3)); torso.rotation.set(lean, 0, tilt);
  head.position.set(-tilt * .8, up1(.66) + .06, fw(.66) + .05); head.rotation.set(.1, 0, tilt * .5);
  for (const [o, s, e, th] of [[padL, -1, L, thL], [padR, 1, Rr, thR]]) {
    const k = e * (1 - f * .6), roll = lerp(.34 + Math.abs(G.vx) * .02, lerp(lerp(1.08, 1.5, k), 1.4, f * (1 - k)), q);
    o.position.set(s * lerp(.36, lerp(lerp(.47, .6, k), .4, f), q), lerp(.41, lerp(lerp(.255, .16, k), .18, f), q), lerp(.08, .16, q));
    o.rotation.set(lerp(.22, 0, q), 0, s * roll);
    shL.set(s * .15, hip - .03, hz); shR.set(s * lerp(.25, lerp(.22, .12, f), q), lerp(.66, .34, q), lerp(.08, .06, q)); stretch(th, shL, shR);
  }
  shL.set(-.29, up1(.46), fw(.46)); shR.set(.29, up1(.46), fw(.46));
  const hand = (v, s, e) => v.set(s * lerp(lerp(.56, .5, q), lerp(.84, .8, q), e), lerp(lerp(.74, .6, q), lerp(1.05, .5, q), e) + sway, lerp(lerp(.4, .32, q), .28, e));
  hand(handL, -1, L); hand(handR, 1, Rr);
  shL.x -= tilt * .4; shR.x -= tilt * .4; stretch(armL, shL, handL); stretch(armR, shR, handR); sleeve(slL, shL, handL, -1); sleeve(slR, shR, handR, 1);
  blocker.position.copy(handL); blocker.position.z += .09; blocker.rotation.set(0, -.1, lerp(.05, .22, L) * (1 - q));
  glove.position.copy(handR); glove.position.z += .09; glove.rotation.set(-.05, -.1, lerp(-.1, -.35, Rr));
  bl.set(lerp(lerp(-.02, -.2, q), -.5, L * .8), lerp(.05, lerp(.05, .3, 1 - q), L * .8), lerp(.62, .46, q));
  blade.position.copy(bl); blade.rotation.set(-.1, 0, L * .3 * (1 - q)); bl.x -= .16; bl.y += .03; shL.copy(handL); shL.y -= .05; stretch(paddle, shL, bl);
  goalie.updateMatrixWorld(true); for (const c of colliders) c.inv.copy(c.matrixWorld).invert();
}

/* ---------- Kiekko, lyöjän maila, ohjuri ---------- */
const puck = mesh(new T.CylinderGeometry(.048, .048, .032, 28), [mat('#0b0e10', .75), mat('#15191c', .4), mat('#15191c', .4)], scene);
const trail = Array.from({ length: 9 }, (_, i) => { const o = mesh(new T.SphereGeometry(.04 * (1 - i / 11), 8, 6), new T.MeshBasicMaterial({ color: '#12343f', transparent: true, opacity: .34 * (1 - i / 9), depthWrite: false }), scene, false); o.p = new V(); return o; });
const pv = new V(), P = puck.position; P.set(0, .02, 4.4);
const ring = mesh(new T.RingGeometry(.1, .135, 32), new T.MeshBasicMaterial({ color: '#ff2f3a', transparent: true, opacity: 0, depthTest: false }), scene, false); ring.renderOrder = 5;
const shooter = new T.Group(), club = new T.Group(), sBlade = new T.Group(); scene.add(shooter); shooter.add(club);
{ const piv = new V(.42, 1.0, 1.42), heel = new V(.1, .05, .03).sub(piv), top = new V(.12, .32, .42); club.position.copy(piv);
  const rod = (a, b, r, m) => { const o = mesh(new T.CylinderGeometry(r, r, 1, 10), m, club); tv.subVectors(b, a); o.scale.y = tv.length(); o.position.addVectors(a, b).multiplyScalar(.5); o.quaternion.setFromUnitVectors(up, tv.normalize()); return o; };
  rod(heel, top, .017, mat('#fff', .35, { map: canvasTex(16, 512, g => { g.fillStyle = '#1b2226'; g.fillRect(0, 0, 16, 512); g.fillStyle = '#c8323a'; g.fillRect(0, 250, 16, 90); g.fillStyle = '#fff3dc'; g.fillRect(0, 236, 16, 8); g.fillRect(0, 346, 16, 8); for (let y = 0; y < 90; y += 7) { g.fillStyle = y % 2 ? '#e9e6dc' : '#d6d2c6'; g.fillRect(0, y, 16, 6); } }) }));
  const g = mat('#b3262f', .55), low = heel.clone().multiplyScalar(.3), sl = mat('#b3262f', .9, { bumpMap: cloth, bumpScale: 2 });
  for (const p of [low, top]) { const o = new T.Group(); club.add(o); o.position.copy(p); o.rotation.set(.75, p === low ? -.15 : .2, .25);
    mesh(rbox(.115, .085, .13, .035), g, o).position.set(0, .035, .03); for (let i = 0; i < 4; i++) { const f = mesh(new T.CapsuleGeometry(.019, .05, 5, 10), g, o); f.rotation.z = Math.PI / 2; f.position.set(0, .012, -.045 + i * .037); const n = mesh(rbox(.05, .02, .03, .008), M.c, o); n.position.set(.0, .082, -.02 + i * .032); }
    const c = mesh(new T.CylinderGeometry(.066, .055, .09, 16), M.c, o); c.rotation.x = Math.PI / 2; c.position.set(.01, .045, .14); const a = mesh(new T.CylinderGeometry(.078, .06, .5, 16), sl, o); a.rotation.x = Math.PI / 2; a.position.set(.01, .045, .42); }
  sBlade.position.copy(heel); club.add(sBlade); const b = mesh(rbox(.3, .075, .02, .009), mat('#20272a', .45), sBlade); b.position.set(-.13, 0, 0); mesh(rbox(.2, .08, .024, .01), M.c, sBlade).position.set(-.14, 0, 0); }
// Jäähile, kun kiekko lähtee, osuu tai molari jarruttaa
const NF = 110, flake = new T.InstancedMesh(new T.OctahedronGeometry(.012), new T.MeshBasicMaterial({ color: '#ffffff' }), NF), fl = Array.from({ length: NF }, () => ({ p: new V(0, -1, 0), v: new V(), l: 0 })); let fi = 0; scene.add(flake); flake.frustumCulled = false;
const spray = (x, y, z, n, f, dx = 0, dz = 0) => { while (n--) { const o = fl[fi++ % NF]; o.p.set(x + rnd(-.06, .06), y, z + rnd(-.06, .06)); o.v.set(dx + rnd(-f, f), rnd(.3, 1) * f, dz + rnd(-f, f)); o.l = rnd(.3, .7); } };
const drawFlakes = dt => { fl.forEach((o, i) => { if (o.l > 0) { o.l -= dt; o.v.y -= 6 * dt; o.p.addScaledVector(o.v, dt); if (o.p.y < .01) { o.p.y = .01; o.v.set(0, 0, 0); } } const s = Math.max(0, Math.min(1, o.l * 4)); m4.makeScale(s, s, s).setPosition(o.p); flake.setMatrixAt(i, m4); }); flake.instanceMatrix.needsUpdate = true; };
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
// Loputon putki: vaikeus d on torjuntaputken pituus, ja maali vain nollaa sen
const S = { mode: 'menu', phase: 'gap', t: 0, saves: 0, goals: 0, streak: 0, faced: 0, slow: 0, type: 'ranne', gap: 1 };
const A = { x: 0, z: 4.4, aim: new V(0, .5, 0), show: new V(0, .5, 0) }; // lyöjän paikka ja tähtäys
let best = 0; try { best = +localStorage.getItem('molari.putki') || 0; } catch {}
const news = { 3: 'Nyt lyöjä harhauttaa', 6: 'Nyt kiekko kiertää', 9: 'Nyt syötetään poikittain', 12: 'Nyt tulee ohjureita', 16: 'Nyt kiekko sukeltaa', 20: 'Nyt lyöjä huijaa vedolla', 25: 'Nyt kiekko leijuu', 35: 'Nyt kaikki yhtä aikaa', 50: 'Tästä eteenpäin vain legendoille' };
const say = (t, bad, sub) => { const m = $('msg'); m.textContent = t; if (sub) { const e = document.createElement('small'); e.textContent = sub; m.append(e); } m.className = ''; void m.offsetWidth; m.className = 'on' + (bad ? ' bad' : ''); };
const hud = () => { $('score').textContent = S.streak; const n = S.saves + S.goals; $('stat').textContent = `ennätys ${best}`; $('pct').textContent = n ? `Torjunta ${Math.round(S.saves / n * 100)} %` : ''; };
const saved = () => { S.saves++; S.streak++; if (S.streak > best) { best = S.streak; S.rec = true; try { localStorage.setItem('molari.putki', best); } catch {} } hud(); };

const zones = { yv: [-.72, 1.02], yo: [.72, 1.02], av: [-.74, .1], ao: [.74, .1], vali: [0, .09], mv: [-.68, .55], mo: [.68, .55] };
function aimPoint(reb) {
  const smart = clamp(S.streak * .03, 0, .75); let k = pick(S.streak < 2 ? ['yv', 'yo', 'av', 'ao', 'mv', 'mo'] : ['yv', 'yo', 'av', 'ao', 'vali', 'vali', 'mv', 'mo']);
  if (reb) k = pick(['yv', 'yo', 'av', 'ao', 'vali']);
  let [x, y] = zones[k];
  if (k === 'vali') x = clamp(G.x - (A.x - G.x) * G.z / Math.max(1, A.z - G.z), -.7, .7); else if (Math.random() < smart && G.x * x > 0 && Math.abs(G.x) > .2) x = -x;
  return new V(clamp(x + rnd(-.09, .09), -.84, .84), clamp(y + rnd(-.07, .08), .05, 1.13), 0);
}
function newAttack() {
  const d = S.streak; S.reb = 0; S.phase = 'gap'; S.t = 0; S.touch = null; A.ox = A.x; A.oz = A.z;
  // Paikka: läheltä, siniviivan tuntumasta tai kulmasta. Alue laajenee putken mukana
  const w = Math.min(1, .45 + d * .05), far = Math.random(), l = far < .45 ? rnd(4.2, 5.6) : far < .75 ? rnd(5.6, 8) : rnd(8, 8 + 4 * w), a = rnd(-1, 1) * (l < 8 ? .85 : .5) * w;
  A.nx = Math.sin(a) * l; A.nz = Math.max(3, Math.cos(a) * l);
  const types = ['ranne', 'ranne', 'lämäri', 'lämäri']; if (d > 2) types.push('harhautus', 'harhautus'); if (d > 8) types.push('syöttö', 'syöttö'); if (d > 11) types.push('ohjuri', 'ohjuri');
  S.type = pick(types); if (S.type === 'harhautus' && l > 7) S.type = 'lämäri'; mate.visible = S.type === 'ohjuri';
  if (mate.visible) { const s = A.nx > 0 ? -1 : 1; mate.position.set(s * 1.05, 0, 2.25); mate.rotation.y = s > 0 ? Math.PI : 0; mate.tip = new V(s * .43, .06, 2.1); }
  S.gap = S.faced ? Math.max(.5, .8 - d * .008) : 1.4; trail.forEach(o => o.visible = false); hud();
}
function windup(reb) {
  const d = S.streak; S.phase = 'wind'; S.t = 0; A.aim.copy(aimPoint(reb)); A.show.copy(A.aim); A.bx = A.x; A.bz = A.z; if (reb) S.type = 'ranne';
  S.dur = (reb ? .5 : { ranne: .62, 'lämäri': .95, harhautus: .95, 'syöttö': 1, ohjuri: .7 }[S.type]) * (.6 + .4 * Math.exp(-d / 22));
  S.fake = !reb && d > 19 && S.type === 'lämäri' && Math.random() < .5; if (S.fake) S.dur *= 1.6; // valeveto ennen oikeaa
  A.slide = 0;
  if (S.type === 'harhautus') { A.show.x = -A.aim.x || .7; A.show.y = rnd(.1, 1); A.slide = clamp(Math.sign(A.aim.x || 1) * 1.15, -3.5 - A.x, 3.5 - A.x); }
  if (S.type === 'syöttö') { A.slide = (A.x > 0 ? -1 : 1) * rnd(2.4, 3.8); A.show.x = -A.aim.x; }
}
// Lento: a = tasainen kiihtyvyys (kierre x, sukellus y), wob = leijunta. Kaikki on laskettu niin, että kiekko päätyy pisteeseen to
const F = { ax: 0, g: 4.8, wob: 0, w: 0, t: 0, T: 1 };
function launch(to, sp, bend = 0, dip = 0, wob = 0) { const d = tv.subVectors(to, P), t = d.length() / sp; F.t = 0; F.T = t; F.ax = 8 * bend / (t * t); F.g = 4.8 + 8 * dip / (t * t); F.wob = wob; F.w = Math.PI * 2 * Math.max(1, Math.round(t * 2.4)) / t;
  pv.set(d.x / t - F.ax * t / 2 + wob * F.w, d.y / t + F.g * t / 2, d.z / t); }
function release() {
  const d = S.streak; S.phase = 'fly'; S.t = 0; S.touch = null; S.faced++; S.hot = 0; S.defl = S.type === 'ohjuri'; const l = Math.hypot(A.x, A.z);
  const sp = ({ ranne: 9.2, 'lämäri': 12.2, harhautus: 9.6, 'syöttö': 10, ohjuri: 10 }[S.type] + rnd(-.6, .6)) * (S.reb ? .85 : 1) * (.86 + .85 * (1 - Math.exp(-d / 26))) * (1 + Math.max(0, l - 5) * .055);
  const all = d > 34, room = clamp((l - 2) / 5, .35, 1.3), sg = pick([-1, 1]);
  const bend = !S.reb && d > 5 && Math.random() < Math.min(.85, .4 + d * .015) ? sg * rnd(.5, 1) * Math.min(1.1, .22 + d * .02) * room : 0;
  const dip = d > 15 && A.aim.y > .05 && (all || !bend) && Math.random() < .5 ? rnd(.15, .3 + Math.min(.35, d * .006)) * room : 0;
  const wob = d > 24 && l > 5 && Math.random() < .35 ? pick([-1, 1]) * rnd(.05, .09) : 0;
  S.sp = sp; S.bend = bend; P.y = .04; if (S.defl) launch(mate.tip, sp); else launch(A.aim, sp, bend, dip, wob); sfx.shot(S.type === 'lämäri' ? 1 : .6); spray(P.x, .02, P.z, 14, .8, pv.x * .1, pv.z * .12); trail.forEach(o => { o.p.copy(P); o.visible = true; });
}
function done(kind, txt) {
  S.phase = 'end'; S.t = 0; S.kind = kind;
  if (kind === 'goal') { const n = S.streak; S.goals++; S.streak = 0; say('Maali!', true, n > 2 ? (S.rec ? `Uusi ennätys: putki ${n}` : `Putki oli ${n}`) : ''); S.rec = false; hud(); sfx.horn(); S.slow = .22; roar(.5); }
  else if (kind === 'save') { saved(); say(txt, false, news[S.streak]); roar(Math.min(1, .35 + S.streak * .04 + S.reb * .2)); }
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
    const hard = -vn > 3, k = c.type2; if (hard || !S.touch) { S.touch = k; S.hot = 0; } F.ax = F.wob = 0; F.g = 4.8; if (hard) spray(P.x, P.y, P.z, 8, 1.1);
    if (k === 'räpylä' && hard) { S.held = glove; pv.set(0, 0, 0); sfx.catch(); if (G.R > .6) S.slow = .28; return true; }
    if ((k === 'rinta' || k === 'käsi') && hard && Math.random() < .5) { S.held = torso; pv.set(0, 0, 0); sfx.soft(); return true; }
    const e = { rinta: .12, 'käsi': .2, patja: .38, kilpi: .5, maila: .4, maski: .4 }[k] ?? .3; pv.addScaledVector(nn, -(1 + e) * vn);
    if (k === 'kilpi') pv.x -= 2.2; if (k === 'patja') pv.x += (c === padL ? -1 : 1) * rnd(.2, 1.6); pv.multiplyScalar(k === 'rinta' ? .5 : .8);
    if (hard) (k === 'kilpi' || k === 'maila' || k === 'maski' ? sfx.hard : sfx.soft)();
  } return false;
}
const pipe = (dx, dy, dz, ax) => { const l = Math.hypot(dx, dy, dz), r = .035 + .035; if (l > r || l < 1e-6) return; nn.set(dx / l, dy / l, dz / l); const vn = pv.dot(nn); if (vn < 0) { pv.addScaledVector(nn, -1.65 * vn); if (vn < -2) { sfx.post(); S.post = true; roar(.3); } F.ax = F.wob = 0; } P.addScaledVector(nn, r - l); };
function fly(dt) {
  const n = Math.max(1, Math.ceil(pv.length() * dt / .025)), h = dt / n;
  for (let i = 0; i < n; i++) {
    const oz = P.z; P.addScaledVector(pv, h); if (P.y > .021 || pv.y > 0) pv.y -= F.g * h;
    if (F.ax || F.wob) { F.t += h; pv.x += F.ax * h - F.wob * F.w * F.w * Math.sin(F.w * F.t) * h; if (F.t > F.T) F.ax = F.wob = 0; }
    if (P.y < .02) { P.y = .02; pv.y = Math.abs(pv.y) > .6 ? Math.abs(pv.y) * .3 : 0; } if (P.y < .03) { const f = Math.exp(-.45 * h); pv.x *= f; pv.z *= f; }
    if (S.defl && P.z <= mate.tip.z) { S.defl = false; launch(A.aim, S.sp * .95, S.bend * .3); sfx.tick(); sfx.hard(); }
    if (S.scored) { if (P.z < -.8) { P.z = -.8; pv.set(pv.x * .1, 0, .3); } if (Math.abs(P.x) > .86) { P.x = Math.sign(P.x) * .86; pv.x *= -.1; } if (P.y > 1.15) { P.y = 1.15; pv.y = 0; } continue; }
    if (hitGoalie()) return;
    for (const s of [-1, 1]) if (P.y < GH) pipe(P.x - s * (GW + .035), 0, P.z);
    if (Math.abs(P.x) < GW + .05) pipe(0, P.y - GH - .035, P.z);
    if (oz >= -.03 && P.z < -.03 && Math.abs(P.x) < GW && P.y < GH) { S.scored = true; net.kick = 1; pv.multiplyScalar(.5); if (S.phase === 'fly') done('goal'); }
    if (P.z < -.05 && !S.scored && Math.abs(P.x) < GW + .05 && P.y < GH + .05 && P.z > -.9) { const s = Math.sign(P.x); if (Math.abs(P.x) > GW - .1) { P.x = s * (GW + .07); pv.x = s * Math.abs(pv.x) * .4; } }
    if (P.z < -3.85) { P.z = -3.85; pv.z = Math.abs(pv.z) * .35; sfx.tick(); } if (Math.abs(P.x) > 8.85) { P.x = Math.sign(P.x) * 8.85; pv.x *= -.4; } if (P.z > 16) pv.z = 0;
  }
}
function step(dt) {
  S.t += dt; const b = S.t;
  if (S.phase === 'gap') { const k = clamp(b / (S.gap * .75), 0, 1), e = k * k * (3 - 2 * k); A.x = lerp(A.ox, A.nx, e); A.z = lerp(A.oz, A.nz, e); S.scored = false; S.held = null; S.post = false; P.set(A.x + Math.sin(b * 11) * .1, .02, A.z); if (b > S.gap) windup(); }
  else if (S.phase === 'reb') { const k = clamp(b / .3, 0, 1); A.x = lerp(A.ox, P.x, k); A.z = lerp(A.oz, Math.max(P.z, 1.5), k); pv.multiplyScalar(Math.exp(-9 * dt)); P.addScaledVector(pv, dt); if (b > .3) { A.x = P.x; A.z = P.z; windup(true); } }
  else if (S.phase === 'wind') { const k = b / S.dur;
    if (A.slide) { const m = clamp((k - .15) / .6, 0, 1); A.x = A.bx + A.slide * m * m * (3 - 2 * m); if (k > .62) A.show.lerp(A.aim, ease(16, dt)); }
    if (S.type === 'syöttö') spray(A.x, .02, A.z, k > .15 && k < .75 ? 1 : 0, .3);
    P.set(A.x, .02, A.z); if (k >= 1) release(); }
  else if (S.phase === 'fly' || S.phase === 'end') {
    if (S.held) { S.held.getWorldPosition(P); P.addScaledVector(tv.set(Math.sin(G.yaw), 0, Math.cos(G.yaw)), S.held === torso ? .19 : .03); if (S.phase === 'fly') done('save', names[S.touch]); }
    else fly(dt);
    if (S.phase === 'fly') { if (S.touch) S.hot += dt; const sp = Math.hypot(pv.x, pv.z);
      if (S.touch && S.hot > .5) { const open = P.z > 1.15 && P.z > G.z + .5 && P.z < 5.5 && Math.abs(P.x) < Math.min(3.2, P.z * 1.1) && P.y < .12;
        if (open && S.reb < 2) { S.reb++; saved(); say('Reboundi!', false, news[S.streak]); S.touch = null; A.ox = A.x; A.oz = A.z; S.phase = 'reb'; S.t = 0; sfx.tick(); return; }
        if (S.hot > .8 || sp < .4) done('save', names[S.touch]); }
      else if (!S.touch && (P.z < -.6 || b > F.T + .9 || (S.post && b > .9))) done('miss', S.post ? 'Tolppa!' : 'Ohi!'); }
    if (S.phase === 'end' && S.t > (S.kind === 'goal' ? .85 : .7)) newAttack();
  }
}
function start() { audio(); Object.assign(S, { mode: 'play', saves: 0, goals: 0, streak: 0, faced: 0, slow: 0, t: 0, rec: false }); Object.assign(G, { x: 0, z: .7, vx: 0, vz: 0, down: 0 }); clearKeys(); show(false); newAttack(); say('Valmiina!'); sfx.whistle(); }
function show(v) { $('menu').hidden = !v; $('hud').hidden = v; $('touch').hidden = v || !touch; if (v) setTimeout(() => $('go').focus({ preventScroll: true }), 0); else $('go').blur(); }
function pause(v) { if (v && S.mode === 'play') { S.mode = 'pause'; $('title').outerHTML = '<h2 id="title">Tauko</h2>'; $('lead').textContent = `Putki ${S.streak}, ennätys ${best}.`; $('keys').hidden = touch; $('tkeys').hidden = !touch; $('go').textContent = 'Jatka'; show(true); clearKeys(); } else if (!v && S.mode === 'pause') { S.mode = 'play'; audio(); show(false); } }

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
const cp = new V(); let camA = 0, camD = 7.3, tall = false, baseFov = 40;
function size() { const w = innerWidth, h = innerHeight; ren.setPixelRatio(ratio); ren.setSize(w, h, false); ren.getDrawingBufferSize(refl.uS.value); refl.rt.setSize(refl.uS.value.x >> 1, refl.uS.value.y >> 1); cam.aspect = w / h; tall = cam.aspect < .9;
  baseFov = clamp(2 * Math.atan(Math.tan(.225) / cam.aspect) * 57.3, 34, 62); cam.updateProjectionMatrix(); }
addEventListener('resize', size); size();
function draw(dt, t) {
  poseGoalie(t);
  // Kamera on lyöjän silmissä kiekon takana ja lentää kaukolaukauksissa kiekon perässä lähemmäs
  const l = Math.hypot(A.x, A.z), back = tall ? 2.4 : 2.9, home = Math.max(6.3, l + back), fly = S.phase === 'fly' || S.phase === 'end', near = Math.min(home, 6.1);
  camD = lerp(camD, fly ? near : home, ease(fly ? 4.5 : 8, dt)); camA = lerp(camA, Math.atan2(A.x, A.z), ease(8, dt));
  const f = clamp((camD - 7.2) / 6, 0, 1), fov = baseFov * (1 - f * .03), hf = fov / 114.6; if (Math.abs(cam.fov - fov) > .01) { cam.fov = fov; cam.updateProjectionMatrix(); }
  S.shake = (S.shake || 0) * Math.exp(-9 * dt); cam.position.set(Math.sin(camA) * camD, 1.42 + Math.sin(t * 70) * S.shake * .03, Math.cos(camA) * camD);
  cam.rotation.set(-Math.atan2(1.42, back) + hf * (tall ? lerp(.38, .53, f) : lerp(.76, .84, f)), camA * .98, 0, 'YXZ');
  shooter.position.set(P.x, 0, P.z); if (S.phase === 'fly' || S.phase === 'end') shooter.position.set(A.x, 0, A.z); shooter.rotation.y = camA; shooter.visible = camD > l + 1.6;
  let sw = 0, wd = 0; const pw = S.type === 'lämäri' ? 1.15 : .38;
  if (S.phase === 'wind') { let q = S.t / S.dur; if (S.fake) q = q < .45 ? q / .45 * .8 : Math.max(0, (q - .45) / .55); wd = Math.min(1, q * 2); sw = q < .82 ? pw * Math.sin(Math.min(1, q / .6) * Math.PI / 2) : pw * (1 - (q - .82) / .18); } else if (S.phase === 'fly') sw = -.55 * Math.sin(Math.min(1, S.t * 5) * Math.PI / 2); else if (S.phase === 'end') sw = -.55 * Math.max(0, 1 - S.t * 2);
  club.rotation.set(sw * .1, 0, sw); sBlade.rotation.set(-wd * clamp(A.show.y, 0, 1.1) * .95, -wd * clamp(A.show.x, -1, 1) * .75, 0);
  const hint = S.mode === 'play' && S.phase === 'wind' && S.faced < 5; ring.material.opacity = lerp(ring.material.opacity, hint ? .95 : 0, ease(14, dt)); ring.position.copy(A.aim); ring.scale.setScalar(1.6 - .6 * clamp(S.t / (S.dur || 1), 0, 1));
  if (S.phase === 'fly' || S.phase === 'end') { let q = P; for (const o of trail) { o.p.lerp(q, ease(75, dt)); o.position.copy(o.p); q = o.p; } } puck.rotation.y += dt * 9; puck.rotation.x = P.y > .1 && !S.held ? Math.sin(t * 22) * .25 : 0;
  net.kick = (net.kick || 0) * Math.exp(-5 * dt); net.scale.z = 1 + net.kick * .22 * Math.abs(Math.cos(t * 26));
  if (cheer > .02) { drawCrowd(t); cheer *= Math.exp(-1.1 * dt); }
  drawFlakes(dt); for (const o of flashes) { o.material.opacity *= Math.exp(-14 * dt); if (Math.random() < dt * (.12 + cheer * 2.5)) { const s = pick(seats); o.position.set(s[0], s[1] + .5, s[2] + .3); o.material.opacity = .9; } o.quaternion.copy(cam.quaternion); }
  if (refl.on) { ice.visible = false; ring.visible = false; scene.scale.y = -1; scene.updateMatrixWorld(true); ren.shadowMap.autoUpdate = false; ren.setRenderTarget(refl.rt); ren.render(scene, cam); ren.setRenderTarget(null); ren.shadowMap.autoUpdate = true; scene.scale.y = 1; ice.visible = ring.visible = true; scene.updateMatrixWorld(true); }
  ren.render(scene, cam);
}
let last = 0, slowFrames = 0, T0 = 0;
function tick(dt) { if (S.slow > 0) { S.slow -= dt; dt *= .3; } T0 += dt; if (S.mode === 'play') { moveGoalie(dt, S.held ? A : P); poseGoalie(T0); step(dt); } else if (S.mode === 'menu') { G.x = Math.sin(T0 * .8) * .35; G.R = Math.max(0, Math.sin(T0 * 1.3)) ** 3; G.L = Math.max(0, -Math.sin(T0 * 1.3)) ** 3; G.down = Math.max(0, Math.sin(T0 * .55)) ** 6; } return dt; }
function loop(now) { const raw = (now - last) / 1000; last = now; const dt = clamp(raw, 0, .033); if (S.mode !== 'pause') draw(tick(dt), T0);
  if (S.mode === 'play' && (ratio > 1 || refl.on)) { slowFrames = raw > .024 ? slowFrames + 1 : Math.max(0, slowFrames - 1); if (slowFrames > 40) { slowFrames = 0; if (ratio > 1.4) ratio = Math.max(1, ratio - .35); else if (refl.on) { refl.on = false; refl.uK.value = 0; } else ratio = 1; size(); } } }
ren.setAnimationLoop(loop);
window.molari = { say, refl, F, mate, goalie, shooter, ring, trail, S, G, A, P, keys, tick, draw, ren, start, cam, zones }; // testejä varten
