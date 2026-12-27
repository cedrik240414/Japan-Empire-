'use strict';
/* Japan Empire – 3D Open-World-Spiel (Three.js) */
(function () {
const T = THREE;
T.ColorManagement.legacyMode = false;
const $ = id => document.getElementById(id);
const TAU = Math.PI * 2;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
function mulberry(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function strHash(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
function hash2(x, z) { let h = Math.imul(x | 0, 374761393) + Math.imul(z | 0, 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
function vnoise(x, z) { const ix = Math.floor(x), iz = Math.floor(z), fx = x - ix, fz = z - iz, u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz); return lerp(lerp(hash2(ix, iz), hash2(ix + 1, iz), u), lerp(hash2(ix, iz + 1), hash2(ix + 1, iz + 1), u), v); }
function fbm(x, z, o = 4) { let s = 0, a = .5, f = 1, n = 0; for (let i = 0; i < o; i++) { s += a * vnoise(x * f + i * 17.3, z * f - i * 9.1); n += a; f *= 2.03; a *= .5; } return s / n; }
function ridge(x, z) { let s = 0, a = .5, f = 1, n = 0; for (let i = 0; i < 5; i++) { const v = 1 - Math.abs(vnoise(x * f + i * 31.7, z * f + i * 7.3) * 2 - 1); s += a * v * v; n += a; f *= 2.1; a *= .5; } return s / n; }
const TOUCH_DEV = matchMedia('(pointer: coarse)').matches; let isTouch = TOUCH_DEV;
const tick = () => new Promise(r => { let d = false; const f = () => { if (!d) { d = true; r(); } }; requestAnimationFrame(f); setTimeout(f, 60); });
const rand = mulberry(20261218);
const R = (a, b) => a + (b - a) * rand();
const pick = (arr, r = rand) => arr[Math.floor(r() * arr.length)];

/* ================= Renderer & Szene ================= */
const renderer = new T.WebGLRenderer({ antialias: !isTouch, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, isTouch ? 1.5 : 1.75));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFSoftShadowMap;
renderer.outputEncoding = T.sRGBEncoding;
renderer.toneMapping = T.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.3;
$('game').appendChild(renderer.domElement);
const canvas = renderer.domElement;

const scene = new T.Scene();
const FOGC = new T.Color(0xcfe4f5);
scene.fog = new T.Fog(FOGC, 220, 1500);
scene.background = FOGC;
const camera = new T.PerspectiveCamera(70, innerWidth / innerHeight, 0.1, 4200);
scene.add(camera);
const hemi = new T.HemisphereLight(0xdcecff, 0x4f5a38, 0.95); scene.add(hemi);
const SUN_DIR = new T.Vector3(-0.45, 0.85, 0.32).normalize();
const sun = new T.DirectionalLight(0xfff0d8, 2.1);
sun.castShadow = true;
sun.shadow.mapSize.set(isTouch ? 1024 : 2048, isTouch ? 1024 : 2048);
{ const c = sun.shadow.camera; c.left = -70; c.right = 70; c.top = 70; c.bottom = -70; c.near = 1; c.far = 500; }
sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.04;
scene.add(sun, sun.target);

const sky = new T.Mesh(new T.SphereGeometry(3500, 32, 16), new T.ShaderMaterial({
  side: T.BackSide, depthWrite: false, fog: false, uniforms: { sd: { value: SUN_DIR }, hor: { value: FOGC }, zen: { value: new T.Color(.04, .19, .62) }, night: { value: 0 } },
  vertexShader: 'varying vec3 vP;void main(){vP=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: 'varying vec3 vP;uniform vec3 sd;uniform vec3 hor;uniform vec3 zen;uniform float night;float hs(vec3 p){return fract(sin(dot(p,vec3(12.9898,78.233,45.164)))*43758.5453);}void main(){float h=max(vP.y,0.);vec3 c=mix(hor,zen,pow(h,.5));float s=max(dot(vP,sd),0.);c+=(vec3(1.,.85,.6)*pow(s,400.)*8.+vec3(1.,.8,.55)*pow(s,8.)*.18)*(1.-night);vec3 q=floor(vP*260.);float st=step(.9975,hs(q))*night*smoothstep(0.,.2,vP.y);c+=vec3(st);float m=max(dot(vP,sd),0.);c+=vec3(.85,.9,1.)*pow(m,900.)*6.*night;if(vP.y<0.)c=hor;gl_FragColor=vec4(c,1.);\n#include <tonemapping_fragment>\n#include <encodings_fragment>\n}'
}));
sky.frustumCulled = false; sky.renderOrder = -10;
scene.add(sky);

/* ================= Geometrie-Helfer ================= */
const GEO = {
  box: new T.BoxGeometry(1, 1, 1), sph: new T.SphereGeometry(1, 24, 18), sphL: new T.SphereGeometry(1, 9, 7),
  cyl: new T.CylinderGeometry(1, 1, 1, 14), cylL: new T.CylinderGeometry(1, 1, 1, 7), cone: new T.ConeGeometry(1, 1, 12),
  cone6: new T.ConeGeometry(1, 1, 6), pyr: new T.ConeGeometry(Math.SQRT2, 1, 4), prism: new T.CylinderGeometry(1, 1, 1, 3),
  ico: new T.IcosahedronGeometry(1, 1), plane: new T.PlaneGeometry(1, 1),
};
GEO.pyr.rotateY(Math.PI / 4);
GEO.prism.rotateX(-Math.PI / 2); // Dachprisma: First entlang z, Spitze oben
const capCache = {};
const capG = (r, l) => capCache[r + '_' + l] || (capCache[r + '_' + l] = new T.CapsuleGeometry(r, l, 6, 18));
const smCache = {};
const SM = (c, rough = .75, metal = .02) => { const k = c + rough + metal; return smCache[k] || (smCache[k] = new T.MeshStandardMaterial({ color: c, roughness: rough, metalness: metal })); };
const VCOL = new T.MeshStandardMaterial({ vertexColors: true, roughness: .85, metalness: 0 });
const VCOL_DS = new T.MeshStandardMaterial({ vertexColors: true, roughness: .85, metalness: 0, side: T.DoubleSide });
const _m4 = new T.Matrix4(), _q = new T.Quaternion(), _e = new T.Euler(), _v = new T.Vector3(), _v2 = new T.Vector3(), _v3 = new T.Vector3(), _s = new T.Vector3();

function mergeParts(parts) {
  let nv = 0; const gs = [];
  for (const [g0, c, m] of parts) { const g = g0.index ? g0.toNonIndexed() : g0.clone(); g.applyMatrix4(m); gs.push([g, c]); nv += g.attributes.position.count; }
  const P = new Float32Array(nv * 3), Nn = new Float32Array(nv * 3), C = new Float32Array(nv * 3), U = new Float32Array(nv * 2);
  let o = 0; const col = new T.Color();
  for (const [g, c] of gs) {
    const n = g.attributes.position.count;
    P.set(g.attributes.position.array, o * 3); Nn.set(g.attributes.normal.array, o * 3);
    if (g.attributes.uv) U.set(g.attributes.uv.array, o * 2);
    col.set(c);
    for (let i = 0; i < n; i++) { C[(o + i) * 3] = col.r; C[(o + i) * 3 + 1] = col.g; C[(o + i) * 3 + 2] = col.b; }
    o += n; g.dispose();
  }
  const out = new T.BufferGeometry();
  out.setAttribute('position', new T.BufferAttribute(P, 3));
  out.setAttribute('normal', new T.BufferAttribute(Nn, 3));
  out.setAttribute('color', new T.BufferAttribute(C, 3));
  out.setAttribute('uv', new T.BufferAttribute(U, 2));
  out.computeBoundingSphere();
  return out;
}
class PB {
  constructor() { this.parts = []; }
  add(g, c, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0) {
    this.parts.push([g, c, new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)), new T.Vector3(sx, sy, sz))]); return this;
  }
  box(c, x, y, z, w, h, d, ry = 0, rx = 0, rz = 0) { return this.add(GEO.box, c, x, y, z, w, h, d, rx, ry, rz); }
  cyl(c, x, y, z, r, h, rx = 0, ry = 0, rz = 0, g = GEO.cyl) { return this.add(g, c, x, y, z, r, h, r, rx, ry, rz); }
  pyr(c, x, y, z, w, h, d, ry = 0) { return this.add(GEO.pyr, c, x, y, z, w / 2, h, d / 2, 0, ry, 0); }
  sph(c, x, y, z, sx, sy = sx, sz = sx, g = GEO.sph) { return this.add(g, c, x, y, z, sx, sy, sz); }
  geo() { return mergeParts(this.parts); }
  mesh(mat = VCOL, shadow = true) { const m = new T.Mesh(this.geo(), mat); m.castShadow = shadow; m.receiveShadow = true; return m; }
}

function textCanvas(text, { size = 64, color = '#fff', bg = null, pad = 18, stroke = 'rgba(0,0,0,.65)' } = {}) {
  const c = document.createElement('canvas'), x = c.getContext('2d');
  const font = `800 ${size}px "M PLUS Rounded 1c", system-ui, sans-serif`;
  x.font = font; const w = Math.ceil(x.measureText(text).width) + pad * 2;
  c.width = w; c.height = size + pad * 2;
  x.font = font; x.textBaseline = 'middle'; x.textAlign = 'center';
  if (bg) { x.fillStyle = bg; const r = 18; x.beginPath(); x.roundRect ? x.roundRect(0, 0, w, c.height, r) : x.rect(0, 0, w, c.height); x.fill(); }
  if (stroke) { x.lineWidth = size / 7; x.strokeStyle = stroke; x.strokeText(text, w / 2, c.height / 2 + 2); }
  x.fillStyle = color; x.fillText(text, w / 2, c.height / 2 + 2);
  return c;
}
function makeLabel(text, h = 6, opts) {
  const c = textCanvas(text, opts); const tex = new T.CanvasTexture(c);
  tex.encoding = T.sRGBEncoding;
  const s = new T.Sprite(new T.SpriteMaterial({ map: tex, fog: false, depthWrite: false, transparent: true, toneMapped: false }));
  s.scale.set(h * c.width / c.height, h, 1); if (h >= 1) worldLabels.push(s); return s;
}
// Schilder in der Welt nur aus der Nähe zeigen (keine Namen im Himmel)
const worldLabels = []; let labelT = 0;
function updateLabels(dt) {
  if ((labelT -= dt) > 0) return; labelT = .25;
  const px = camera.position.x, pz = camera.position.z;
  for (const l of worldLabels) { if (l.userData.off) { l.visible = false; continue; } const dx = l.position.x - px, dz = l.position.z - pz; const fr = l.userData.far || 95; l.visible = dx * dx + dz * dz < fr * fr; }
}

/* ================= Geografie Japan ================= */
const K = 220, LON0 = 137.6, LAT0 = 38.2, CL = Math.cos(36.5 * Math.PI / 180);
const gx = lon => (lon - LON0) * K * CL, gz = lat => -(lat - LAT0) * K;
const POLYS = [
  // Hokkaido
  [[141.9, 45.5], [142.9, 44.7], [143.9, 44.1], [145.3, 44.3], [145.0, 43.6], [145.8, 43.4], [144.9, 42.95], [143.3, 42.0], [142.3, 42.5], [141.6, 42.6], [141.0, 42.3], [140.7, 42.55], [140.5, 42.2], [141.2, 41.8], [140.9, 41.7], [140.1, 41.4], [139.9, 42.0], [140.2, 42.6], [140.5, 43.0], [141.4, 43.3], [141.6, 44.3], [141.7, 45.3]],
  // Honshu
  [[140.9, 41.5], [141.5, 41.2], [141.4, 40.5], [141.9, 39.6], [142.0, 39.0], [141.5, 38.3], [141.0, 38.2], [141.0, 37.0], [140.6, 36.3], [140.85, 35.7], [140.3, 35.1], [139.85, 34.92], [139.8, 35.6], [139.6, 35.3], [139.1, 35.2], [138.9, 34.6], [138.3, 34.6], [137.3, 34.6], [136.9, 34.7], [136.9, 34.3], [136.3, 34.2], [135.8, 33.45], [135.2, 33.9], [135.3, 34.6], [134.6, 34.75], [133.8, 34.5], [132.6, 34.2], [132.0, 33.9], [130.9, 34.0], [131.0, 34.4], [131.8, 34.7], [132.7, 35.45], [133.6, 35.55], [134.5, 35.62], [135.3, 35.6], [135.9, 35.7], [136.1, 36.3], [136.8, 37.1], [136.9, 37.4], [137.3, 37.5], [137.3, 36.8], [138.4, 37.3], [139.1, 38.0], [139.5, 38.6], [140.0, 39.4], [139.9, 40.2], [140.3, 40.8], [140.6, 41.2]],
  // Shikoku
  [[132.6, 33.0], [132.4, 33.4], [132.9, 34.0], [133.6, 34.2], [134.2, 34.3], [134.7, 34.2], [134.6, 33.8], [134.2, 33.2], [133.6, 33.4], [133.0, 32.75]],
  // Kyushu
  [[129.9, 33.5], [130.4, 33.65], [130.9, 33.9], [131.2, 33.6], [131.7, 33.2], [131.9, 32.6], [131.4, 31.4], [131.1, 31.0], [130.7, 31.0], [130.2, 31.3], [130.3, 31.9], [130.6, 32.6], [130.2, 32.7], [129.8, 32.8], [129.6, 33.2]],
].map(p => p.map(([lo, la]) => [gx(lo), gz(la)]));
function inPoly(x, z, p) { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const xi = p[i][0], zi = p[i][1], xj = p[j][0], zj = p[j][1]; if (((zi > z) !== (zj > z)) && (x < (xj - xi) * (z - zi) / (zj - zi) + xi)) c = !c; } return c; }

const W = 3600, HALF = W / 2, N = 330, NV = N + 1, CELL = W / N;
const H = new Float32Array(NV * NV);
const gridX = i => -HALF + i * CELL;

function distField(mask, val) {
  const d = new Float32Array(NV * NV), S2 = 1.4142;
  for (let i = 0; i < d.length; i++) d[i] = mask[i] === val ? 1e9 : 0;
  for (let z = 0; z <= N; z++) for (let x = 0; x <= N; x++) {
    const i = z * NV + x; if (!d[i]) continue; let v = d[i];
    if (x > 0) v = Math.min(v, d[i - 1] + 1);
    if (z > 0) { v = Math.min(v, d[i - NV] + 1); if (x > 0) v = Math.min(v, d[i - NV - 1] + S2); if (x < N) v = Math.min(v, d[i - NV + 1] + S2); }
    d[i] = v;
  }
  for (let z = N; z >= 0; z--) for (let x = N; x >= 0; x--) {
    const i = z * NV + x; if (!d[i]) continue; let v = d[i];
    if (x < N) v = Math.min(v, d[i + 1] + 1);
    if (z < N) { v = Math.min(v, d[i + NV] + 1); if (x < N) v = Math.min(v, d[i + NV + 1] + S2); if (x > 0) v = Math.min(v, d[i + NV - 1] + S2); }
    d[i] = v;
  }
  return d;
}

function heightAt(x, z) {
  const fx = (x + HALF) / CELL, fz = (z + HALF) / CELL;
  if (fx < 0 || fz < 0 || fx >= N || fz >= N) return -20;
  const ix = fx | 0, iz = fz | 0, u = fx - ix, v = fz - iz, i = iz * NV + ix;
  const a = H[i], b = H[i + NV], c = H[i + NV + 1], d = H[i + 1];
  if (u + v <= 1) return a + (d - a) * u + (b - a) * v;
  return c + (b - c) * (1 - u) + (d - c) * (1 - v);
}

/* Kleine Inseln rund um Japan */
const ISLANDS = [
  { id: 'pirat', name: '🏴‍☠️ Pirateninsel', type: 'pirate', lon: 136.0, lat: 32.0, r: 75 },
  { id: 'schnee', name: '❄️ Schneeinsel', type: 'snow', lon: 144.6, lat: 45.6, r: 70 },
  { id: 'wueste', name: '🏜️ Wüsteninsel', type: 'desert', lon: 141.2, lat: 33.0, r: 85 },
  { id: 'vulkan', name: '🌋 Vulkaninsel', type: 'volcano', lon: 128.9, lat: 32.3, r: 80 },
  { id: 'sakura', name: '🌸 Kirschblüteninsel', type: 'sakura', lon: 135.0, lat: 39.1, r: 60 },
  { id: 'palmen', name: '🌴 Palmeninsel', type: 'paradise', lon: 139.0, lat: 31.6, r: 140 },
  { id: 'rennen', name: '🏁 Rennstrecken-Insel', type: 'race', lon: 144.4, lat: 36.2, r: 200 },
].map(i => Object.assign(i, { x: gx(i.lon), z: gz(i.lat) }));
/* ---------- Rennstrecken-Insel: Streckenverlauf (wird früh gebraucht: Straßenmaske, Karte) ---------- */
const RT = { pts: null };
function raceTrack() {
  if (RT.pts) return RT; const is = ISLANDS.find(i => i.type === 'race'); if (!is) return null;
  const SC = is.r * .8, ctl = [[-.1, .6], [.6, .6], [.82, .45], [.75, .2], [.45, .1], [.35, -.15], [.6, -.35], [.7, -.6], [.45, -.78], [.1, -.62], [-.15, -.35], [-.45, -.55], [-.75, -.45], [-.82, -.1], [-.6, .1], [-.85, .32], [-.7, .58]]
    .map(([a, b]) => new T.Vector3(is.x + a * SC, 0, is.z + b * SC));
  const cur = new T.CatmullRomCurve3(ctl, true, 'centripetal'), N = 720, pts = cur.getSpacedPoints(N); pts.pop();
  const tx = new Float32Array(N), tz = new Float32Array(N), d = new Float32Array(N), k = new Float32Array(N); let L = 0;
  for (let i = 0; i < N; i++) { const a = pts[(i + N - 1) % N], b = pts[(i + 1) % N], l = Math.hypot(b.x - a.x, b.z - a.z) || 1; tx[i] = (b.x - a.x) / l; tz[i] = (b.z - a.z) / l; d[i] = L; L += Math.hypot(pts[(i + 1) % N].x - pts[i].x, pts[(i + 1) % N].z - pts[i].z); }
  for (let i = 0; i < N; i++) { const a = (i + N - 4) % N, b = (i + 4) % N, cr = tx[a] * tz[b] - tz[a] * tx[b], dt = tx[a] * tx[b] + tz[a] * tz[b]; k[i] = Math.atan2(cr, dt) / (8 * L / N); }
  // Kurven-Grenzgeschwindigkeit mit Bremsweg nach vorne (Bots)
  const ds = L / N, vc = i => Math.min(200, 1.55 / Math.max(1e-4, Math.abs(k[i]))), vlim = new Float32Array(N);
  for (let i = 0; i < N; i++) { let v = 200; for (let j = 0; j < 90; j++) v = Math.min(v, Math.sqrt(vc((i + j) % N) ** 2 + 2 * 26 * j * ds)); vlim[i] = v; }
  Object.assign(RT, { is, pts, tx, tz, d, k, L, N, ds, vlim, W: 7 });
  return RT;
}
// Straßenmaske: auf der Strecke wird man nicht wie auf Gras gebremst, und dort wachsen keine Bäume
function raceMask() {
  const R = raceTrack(); if (!R) return;
  for (let i = 0; i < R.N; i++) for (let o = -9.5; o <= 9.5; o += 2) { const x = R.pts[i].x + R.tz[i] * o, z = R.pts[i].z - R.tx[i] * o, mx = ((x + HALF) / RCELL) | 0, mz = ((z + HALF) / RCELL) | 0; if (mx >= 0 && mz >= 0 && mx < RM && mz < RM) roadMask[mz * RM + mx] = 1; }
}
function islandAt(x, z, pad = 0) { for (const i of ISLANDS) if ((x - i.x) ** 2 + (z - i.z) ** 2 < (i.r + pad) ** 2) return i; return null; }
/* Orte */
const PLACE_DEF = [
  ['Tokio', 139.70, 35.68, 'city', 100], ['Osaka', 135.52, 34.69, 'city', 80], ['Kyoto', 135.77, 35.02, 'city', 60], ['Nagoya', 136.91, 35.18, 'city', 64],
  ['Sapporo', 141.35, 43.06, 'city', 66], ['Fukuoka', 130.45, 33.55, 'city', 58], ['Hiroshima', 132.46, 34.42, 'city', 52], ['Sendai', 140.87, 38.27, 'city', 52],
  ['Kagoshima', 130.56, 31.6, 'city', 42], ['Niigata', 139.05, 37.88, 'city', 42], ['Kanazawa', 136.67, 36.55, 'city', 40], ['Aomori', 140.74, 40.8, 'city', 38],
  ['Matsuyama', 132.85, 33.8, 'city', 38], ['Hakodate', 140.75, 41.85, 'city', 36], ['Kumamoto', 130.74, 32.8, 'city', 40],
  ['Nara', 135.84, 34.66, 'temple', 62], ['Nikko', 139.6, 36.75, 'temple', 62], ['Kamakura', 139.55, 35.36, 'temple', 60], ['Koyasan', 135.6, 34.2, 'temple', 60],
  ['Ise', 136.68, 34.45, 'temple', 60], ['Izumo', 132.78, 35.32, 'temple', 60],
  ['Shirakawa-go', 136.91, 36.26, 'village', 28], ['Takayama', 137.25, 36.12, 'village', 32], ['Hakone', 139.05, 35.27, 'village', 28], ['Asahikawa', 142.36, 43.77, 'village', 32],
  ['Akita', 140.15, 39.72, 'village', 30], ['Morioka', 141.15, 39.7, 'village', 30], ['Tottori', 134.24, 35.45, 'village', 28], ['Nagano', 138.19, 36.65, 'village', 32],
  ['Kushiro', 144.38, 43.05, 'village', 30], ['Wakayama', 135.33, 34.17, 'village', 28], ['Miyazaki', 131.4, 31.92, 'village', 30], ['Kochi', 133.53, 33.58, 'village', 30],
  ['Neo-Tokio', 141.1, 39.0, 'metro', 95], ['Militärbasis', 133.6, 35.0, 'military', 70],
  ['Flughafen Narita', 140.39, 35.79, 'airport', 0], ['Flughafen Kansai', 135.38, 34.36, 'airport', 0], ['Flughafen Chitose', 141.68, 42.8, 'airport', 0],
  ['Flughafen Kitakyushu', 130.88, 33.75, 'airport', 0], ['Flughafen Sendai', 140.85, 37.95, 'airport', 0], ['Flughafen Kagoshima', 130.74, 31.82, 'airport', 0],
];
const ENEMY_DEF = [['Aokigahara', 138.62, 35.48], ['Osorezan', 141.09, 41.3], ['Daisetsuzan', 142.85, 43.66], ['Kirishima', 130.87, 31.93], ['Aso', 131.08, 32.9],
  ['Iya-Tal', 133.83, 33.87], ['Dewa Sanzan', 140.0, 38.7], ['Kii-Berge', 135.9, 33.95], ['Shiretoko', 144.9, 43.95], ['Hida-Alpen', 137.6, 36.0],
  ['Bandai', 140.07, 37.6], ['Chugoku-Berge', 132.9, 34.95], ['Tsugaru', 140.35, 40.55], ['Yubari', 142.1, 43.05], ['Chichibu', 138.85, 35.95], ['Ashizuri', 132.98, 32.9]];
const ROADS_DEF = [['Sapporo', 'Asahikawa'], ['Sapporo', 'Hakodate'], ['Asahikawa', 'Kushiro'], ['Sapporo', 'Flughafen Chitose'], ['Hakodate', 'Aomori'], ['Aomori', 'Akita'], ['Aomori', 'Morioka'],
  ['Morioka', 'Neo-Tokio Nord'], ['Neo-Tokio Süd', 'Sendai'], ['Militärbasis Tor', 'Tottori'], ['Akita', 'Niigata'], ['Sendai', 'Flughafen Sendai'], ['Sendai', 'Nikko'], ['Nikko', 'Tokio'], ['Tokio', 'Flughafen Narita'], ['Tokio', 'Kamakura'], ['Kamakura', 'Hakone'],
  ['Hakone', 'Nagoya'], ['Niigata', 'Nagano'], ['Nagano', 'Tokio'], ['Nagano', 'Takayama'], ['Takayama', 'Shirakawa-go'], ['Shirakawa-go', 'Kanazawa'], ['Kanazawa', 'Kyoto'],
  ['Takayama', 'Nagoya'], ['Nagoya', 'Ise'], ['Nagoya', 'Kyoto'], ['Kyoto', 'Osaka'], ['Kyoto', 'Nara'], ['Nara', 'Ise'], ['Osaka', 'Flughafen Kansai'], ['Osaka', 'Wakayama'],
  ['Wakayama', 'Koyasan'], ['Koyasan', 'Nara'], ['Osaka', 'Tottori'], ['Osaka', 'Hiroshima'], ['Tottori', 'Izumo'], ['Izumo', 'Hiroshima'], ['Hiroshima', 'Flughafen Kitakyushu'],
  ['Flughafen Kitakyushu', 'Fukuoka'], ['Hiroshima', 'Matsuyama'], ['Matsuyama', 'Kochi'], ['Fukuoka', 'Kumamoto'], ['Kumamoto', 'Flughafen Kagoshima'], ['Flughafen Kagoshima', 'Kagoshima'],
  ['Kagoshima', 'Miyazaki'], ['Kumamoto', 'Miyazaki'], ['Niigata', 'Sendai']];

const places = [], placeBy = {}, etemples = [], roads = [], colliders = [], reserved = [], interactables = [];
const temples = []; // normale und eigene Tempel (Shops)
const plots = [];
const airports = [];
const colGrid = new Map();
const CG = 24;
function addCollider(c) {
  if (window.__COLDBG) { const st = new Error().stack.split('\n'); c.src = (st[2] || '').trim().split(' ')[1] + '<' + (st[3] || '').trim().split(' ')[1]; }
  colliders.push(c);
  for (let x = Math.floor((c.x - c.hw) / CG); x <= Math.floor((c.x + c.hw) / CG); x++) for (let z = Math.floor((c.z - c.hd) / CG); z <= Math.floor((c.z + c.hd) / CG); z++) {
    const k = x * 100000 + z; let l = colGrid.get(k); if (!l) colGrid.set(k, l = []); l.push(c);
  }
}
function nearColliders(x, z) { return colGrid.get(Math.floor(x / CG) * 100000 + Math.floor(z / CG)); }
function overlapsCollider(x, z, hw, hd, gap, y) {
  for (let gx2 = Math.floor((x - hw - gap) / CG); gx2 <= Math.floor((x + hw + gap) / CG); gx2++) for (let gz2 = Math.floor((z - hd - gap) / CG); gz2 <= Math.floor((z + hd + gap) / CG); gz2++) {
    const l = colGrid.get(gx2 * 100000 + gz2); if (!l) continue;
    for (const c of l) if (Math.abs(c.x - x) < c.hw + hw + gap && Math.abs(c.z - z) < c.hd + hd + gap && (y === undefined || (c.top > y + .5 && (c.bot === undefined || c.bot < y + 1.6)))) return true;
  }
  return false;
}
const inReserved = (x, z, pad) => reserved.some(r => (r.x - x) ** 2 + (r.z - z) ** 2 < (r.r + pad) ** 2);

/* Straßen-Maske */
const RM = 720, RCELL = W / RM, roadMask = new Uint8Array(RM * RM);
function onRoad(x, z) { const ix = ((x + HALF) / RCELL) | 0, iz = ((z + HALF) / RCELL) | 0; return ix >= 0 && iz >= 0 && ix < RM && iz < RM && roadMask[iz * RM + ix] > 0; }
function groundAt(x, z) { const h = heightAt(x, z); return onRoad(x, z) ? Math.max(h, 1.8) + 0.3 : h; }

/* ================= Welt erzeugen ================= */
let terrain, waterMesh, mapCanvas;
const loadBar = $('lbar').firstElementChild, loadText = $('ltext');
const progress = async (p, t) => { loadBar.style.width = (p * 100).toFixed(0) + '%'; loadText.textContent = t; await tick(); };

async function buildWorld() {
  await progress(.03, 'Inseln werden geformt …');
  const LAND = new Uint8Array(NV * NV);
  for (let iz = 0; iz <= N; iz++) {
    for (let ix = 0; ix <= N; ix++) {
      const x = gridX(ix), z = gridX(iz);
      const wx = x + (fbm(x * .012, z * .012, 3) - .5) * 46, wz = z + (fbm(x * .012 + 40, z * .012 - 13, 3) - .5) * 46;
      let l = 0; for (const p of POLYS) if (inPoly(wx, wz, p)) { l = 1; break; }
      if (!l) { const is = islandAt(x, z); if (is && Math.hypot(x - is.x, z - is.z) < is.r * (is.type === 'race' ? .95 : .74 + .34 * fbm(x * .03 + is.lon, z * .03, 2))) l = 1; }
      LAND[iz * NV + ix] = l;
    }
    if (iz % 60 === 0) await progress(.03 + iz / N * .12, 'Inseln werden geformt …');
  }
  const dLand = distField(LAND, 1), dSea = distField(LAND, 0);
  await progress(.17, 'Berge wachsen …');
  const fuji = [gx(138.73), gz(35.36)], alps = [gx(137.55), gz(36.15)], hok = [gx(142.9), gz(43.5)];
  for (let iz = 0; iz <= N; iz++) for (let ix = 0; ix <= N; ix++) {
    const i = iz * NV + ix, x = gridX(ix), z = gridX(iz);
    let h;
    if (LAND[i]) {
      const di = dLand[i] * CELL, inland = clamp(di / 150, 0, 1);
      const mask = smooth(.32, .72, fbm(x * .0011 + 3.1, z * .0011 - 1.7, 3));
      const r = ridge(x * .0045, z * .0045);
      h = 1.3 + Math.min(di, 45) * .055 + inland * (7 * fbm(x * .012, z * .012, 3) + mask * r * r * 105 * inland);
      const da = Math.hypot(x - alps[0], z - alps[1]); h += Math.exp(-da * da / (2 * 170 * 170)) * r * 70 * inland;
      const dh = Math.hypot(x - hok[0], z - hok[1]); h += Math.exp(-dh * dh / (2 * 140 * 140)) * r * 45 * inland;
    } else {
      h = -1.6 - Math.min(dSea[i] * CELL, 70) * .32;
    }
    const df = Math.hypot(x - fuji[0], z - fuji[1]);
    if (df < 95) { h = Math.max(h, 2) + 118 * Math.pow(1 - df / 95, 1.75); if (df < 6) h -= (6 - df) * 2.2; }
    const is = islandAt(x, z, 40);
    if (is) {
      const d = Math.hypot(x - is.x, z - is.z), t = clamp(1 - d / is.r, 0, 1), n = fbm(x * .05, z * .05, 2);
      if (LAND[i]) {
        h = 1.2 + smooth(0, .22, t) * 2.2;
        if (is.type === 'pirate') { h += t * t * 7; const dh = Math.hypot(x - is.x - is.r * .25, z - is.z + is.r * .2); h += Math.exp(-dh * dh / 500) * 9; }
        else if (is.type === 'snow') h += t * 6 + n * 4 * t;
        else if (is.type === 'desert') h += t * 3 + (Math.sin(x * .13) + Math.sin(z * .09 + x * .05)) * 1.3 * t;
        else if (is.type === 'paradise') { h = 1.25 + smooth(.08, .3, t) * 2.6 + t * 2.5 + n * 2.2 * smooth(.3, .6, t); }
        else if (is.type === 'volcano') { h += 55 * Math.pow(Math.min(t, .74) / .74, 1.5) * .9; if (t > .74) h -= Math.min(1, (t - .74) / .08) * 9; }
        else if (is.type === 'race') h = 1.2 + smooth(0, .1, t) * 1.6;
        else h += t * 4 + n * 2 * t;
      } else h = Math.max(h, -1.2 - clamp((d - is.r * .8) / 35, 0, 1) * 16);
    }
    H[i] = h;
  }
  await progress(.24, 'Städte werden gegründet …');
  const snap = (x, z, minD) => {
    const ix = Math.round((x + HALF) / CELL), iz = Math.round((z + HALF) / CELL);
    if (LAND[iz * NV + ix] && dLand[iz * NV + ix] >= minD) return [x, z];
    let best = null, bd = 1e9;
    for (let dz = -18; dz <= 18; dz++) for (let dx = -18; dx <= 18; dx++) {
      const j = (iz + dz) * NV + ix + dx; if (j < 0 || j >= LAND.length) continue;
      if (LAND[j] && dLand[j] >= minD) { const d = dx * dx + dz * dz; if (d < bd) { bd = d; best = [gridX(ix + dx), gridX(iz + dz)]; } }
    }
    return best || [x, z];
  };
  for (const [name, lon, lat, type, size] of PLACE_DEF) {
    const [x, z] = snap(gx(lon), gz(lat), type === 'airport' ? 3 : 2);
    const p = { name, x, z, type, size: type === 'airport' ? 115 : size, npcs: [], npcOn: false };
    places.push(p); placeBy[name] = p;
    if (type === 'metro') { placeBy[name + ' Nord'] = { name: name + ' Nord', x: x + 22, z: z - 114 }; placeBy[name + ' Süd'] = { name: name + ' Süd', x: x - 22, z: z + 114 }; }
    if (type === 'military') placeBy[name + ' Tor'] = { name: name + ' Tor', x, z: z - 66 };
  }
  const flatten = (x, z, R, fall, minH = 2.2, maxH = 70) => {
    const ix = Math.round((x + HALF) / CELL), iz = Math.round((z + HALF) / CELL);
    const target = clamp(H[iz * NV + ix], minH, maxH);
    const rc = Math.ceil((R + fall) / CELL) + 1;
    for (let dz = -rc; dz <= rc; dz++) for (let dx = -rc; dx <= rc; dx++) {
      const jx = ix + dx, jz = iz + dz; if (jx < 0 || jz < 0 || jx > N || jz > N) continue;
      const j = jz * NV + jx, d = Math.hypot(gridX(jx) - x, gridX(jz) - z);
      const t = 1 - smooth(R, R + fall, d); if (t > 0) H[j] = lerp(H[j], target, t);
    }
  };
  for (const p of places) flatten(p.x, p.z, p.type === 'metro' ? 116 : p.type === 'military' ? 90 : p.size + 6, p.type === 'airport' ? 45 : p.type === 'metro' || p.type === 'military' ? 26 : 40);
  for (const [name, lon, lat] of ENEMY_DEF) {
    const [x, z] = snap(gx(lon), gz(lat), 3);
    etemples.push({ name, x, z, id: name });
    flatten(x, z, 26, 30);
  }

  await progress(.3, 'Landschaft wird modelliert …');
  buildTerrain();
  await progress(.4, 'Straßen werden gebaut …');
  buildRoads(); raceMask();
  await progress(.48, 'Tempel werden errichtet …');
  buildTemples();
  await progress(.56, 'Häuser werden gebaut …');
  for (const p of places) buildPlace(p);
  await progress(.62, 'Reisfelder und Strommasten …');
  buildScenery();
  await progress(.68, 'Wälder werden gepflanzt …');
  buildTrees(); buildIslands(); buildSubway(); buildSights(); buildAnimeShops(); buildArcades();
  await progress(.76, 'Wolken ziehen auf …');
  buildClouds();
  buildCoins();
  buildCars();
  buildGrass();
  buildMapCanvas();
  await progress(.82, 'Helden werden gezeichnet …');
}

function buildTerrain() {
  const geo = new T.BufferGeometry();
  const pos = new Float32Array(NV * NV * 3), col = new Float32Array(NV * NV * 3);
  for (let iz = 0; iz <= N; iz++) for (let ix = 0; ix <= N; ix++) { const i = iz * NV + ix; pos[i * 3] = gridX(ix); pos[i * 3 + 1] = H[i]; pos[i * 3 + 2] = gridX(iz); }
  const idx = new Uint32Array(N * N * 6); let k = 0;
  for (let iz = 0; iz < N; iz++) for (let ix = 0; ix < N; ix++) {
    const a = iz * NV + ix, b = a + NV, c = b + 1, d = a + 1;
    idx[k++] = a; idx[k++] = b; idx[k++] = d; idx[k++] = b; idx[k++] = c; idx[k++] = d;
  }
  geo.setAttribute('position', new T.BufferAttribute(pos, 3));
  geo.setIndex(new T.BufferAttribute(idx, 1));
  geo.computeVertexNormals();
  const nrm = geo.attributes.normal.array, c = new T.Color(), tmp = new T.Color();
  const SAND = new T.Color(0xcdb983), GRASS1 = new T.Color(0x5e8f35), GRASS2 = new T.Color(0x3d6a27), FOREST = new T.Color(0x2f5624), ROCK = new T.Color(0x7c7266), SNOW = new T.Color(0xf3f6fa), DEEP = new T.Color(0x2f5e6a), SHAL = new T.Color(0xbfae7c);
  for (let i = 0; i < NV * NV; i++) {
    const x = pos[i * 3], h = pos[i * 3 + 1], z = pos[i * 3 + 2], ny = nrm[i * 3 + 1];
    const n = fbm(x * .02, z * .02, 2);
    const isl = islandAt(x, z, 12);
    if (isl && isl.type === 'race' && h >= 0) { const t = 1 - Math.hypot(x - isl.x, z - isl.z) / isl.r, st = ((Math.floor((x - isl.x) / 9) & 1) ? .93 : 1.04);
      c.copy(tmp.set(0xeadcae)).lerp(tmp.set(0x4f9e3a), smooth(.03, .07, t)); c.multiplyScalar(t > .07 ? st : 1); col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; continue; }
    if (isl && isl.type === 'paradise' && h >= 0) { // weißer Strand außen, sattgrünes Palmenland innen
      const t = 1 - Math.hypot(x - isl.x, z - isl.z) / isl.r;
      c.copy(tmp.set(0xeadcae)).lerp(tmp.set(0x4f9a3a).lerp(GRASS2, n * .6), smooth(.16, .26, t + (n - .5) * .06));
      tmp.copy(c).multiplyScalar(.94 + n * .12); col[i * 3] = tmp.r; col[i * 3 + 1] = tmp.g; col[i * 3 + 2] = tmp.b; continue;
    }
    if (isl && h >= 1.6 && isl.type !== 'pirate' && isl.type !== 'sakura') {
      if (isl.type === 'desert') c.copy(SAND).lerp(tmp.set(0xd9a85a), clamp(n * 1.3, 0, 1));
      else if (isl.type === 'snow') c.copy(SNOW).lerp(tmp.set(0xcfe0f0), clamp(n, 0, 1) * .6).lerp(SAND, smooth(2.6, 1.6, h));
      else c.copy(tmp.set(0x3b3632)).lerp(tmp.set(0x5a4a40), n).lerp(tmp.set(0x7a2a14), smooth(48, 58, h)).lerp(SAND, smooth(2.8, 1.8, h) * .5);
      tmp.copy(c).multiplyScalar(.92 + n * .16); col[i * 3] = tmp.r; col[i * 3 + 1] = tmp.g; col[i * 3 + 2] = tmp.b; continue;
    }
    if (h < 0) c.copy(SHAL).lerp(DEEP, clamp(-h / 14, 0, 1));
    else if (h < 2.1) c.copy(SAND);
    else {
      c.copy(GRASS1).lerp(GRASS2, clamp(n * 1.4 - .2 + h / 60, 0, 1));
      c.lerp(FOREST, smooth(.45, .7, fbm(x * .006, z * .006, 3)) * .6);
      c.lerp(ROCK, clamp(smooth(.86, .7, ny) + smooth(48, 75, h), 0, 1));
      const snowLine = 82 + z * .022;
      c.lerp(SNOW, smooth(snowLine - 6, snowLine + 6, h + n * 10) * (ny > .6 ? 1 : .5));
      if (h < 3.2) c.lerp(SAND, smooth(3.2, 2.1, h));
    }
    tmp.copy(c).multiplyScalar(.92 + n * .16);
    col[i * 3] = tmp.r; col[i * 3 + 1] = tmp.g; col[i * 3 + 2] = tmp.b;
  }
  geo.setAttribute('color', new T.BufferAttribute(col, 3));
  const uv = new Float32Array(NV * NV * 2);
  for (let i = 0; i < NV * NV; i++) { uv[i * 2] = pos[i * 3] / 7; uv[i * 2 + 1] = pos[i * 3 + 2] / 7; }
  geo.setAttribute('uv', new T.BufferAttribute(uv, 2));
  terrain = new T.Mesh(geo, new T.MeshStandardMaterial({ vertexColors: true, map: detailTexture(), roughness: .95, metalness: 0 }));
  terrain.receiveShadow = true;
  scene.add(terrain);
  const wn = waterNormals(); wn.repeat.set(900, 900);
  waterMesh = new T.Mesh(new T.PlaneGeometry(12000, 12000), new T.MeshStandardMaterial({ color: 0x1b5f93, transparent: true, opacity: .86, roughness: .08, metalness: .35, normalMap: wn, normalScale: new T.Vector2(.55, .55) }));
  waterMesh.rotation.x = -Math.PI / 2; waterMesh.position.y = 0;
  scene.add(waterMesh);
}

function detailTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d');
  const img = x.createImageData(256, 256), r = mulberry(31);
  for (let i = 0; i < 256 * 256; i++) {
    const px = i % 256, py = i / 256 | 0;
    let v = .86 + (fbm(px * .06, py * .06, 3) - .5) * .22 + (r() - .5) * .14;
    if (r() < .02) v += .18;
    v = clamp(v, 0, 1) * 255; img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = v; img.data[i * 4 + 3] = 255;
  }
  x.putImageData(img, 0, 0);
  // Grashalm-Striche
  for (let i = 0; i < 900; i++) { const a = r() * 256, b = r() * 256; x.strokeStyle = `rgba(${r() < .5 ? '255,255,235' : '20,30,10'},${.08 + r() * .1})`; x.beginPath(); x.moveTo(a, b); x.lineTo(a + (r() - .5) * 3, b - 3 - r() * 5); x.stroke(); }
  const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; return t;
}
function waterNormals() {
  const S2 = 256, c = document.createElement('canvas'); c.width = c.height = S2; const x = c.getContext('2d'), img = x.createImageData(S2, S2);
  const hgt = (i, j) => { i = (i + S2) % S2; j = (j + S2) % S2; const a = i / S2 * TAU, b = j / S2 * TAU; return Math.sin(a * 3 + Math.sin(b * 2) * 1.5) + Math.sin(b * 5 + a * 2) * .6 + Math.sin((a + b) * 9) * .25 + Math.sin(a * 13 - b * 7) * .15; };
  for (let j = 0; j < S2; j++) for (let i = 0; i < S2; i++) {
    const dx = hgt(i + 1, j) - hgt(i - 1, j), dy = hgt(i, j + 1) - hgt(i, j - 1);
    const n = new T.Vector3(-dx * 2, -dy * 2, 1).normalize(), k = (j * S2 + i) * 4;
    img.data[k] = (n.x * .5 + .5) * 255; img.data[k + 1] = (n.y * .5 + .5) * 255; img.data[k + 2] = (n.z * .5 + .5) * 255; img.data[k + 3] = 255;
  }
  x.putImageData(img, 0, 0);
  const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; return t;
}

/* Gras rund um den Spieler (mit Wind) */
let grass = null, grassCX = 1e9, grassCZ = 1e9;
const grassTime = { value: 0 };
const GS = isTouch ? .95 : .62, GR = isTouch ? 30 : 38;
function buildGrass() {
  const g = new T.PlaneGeometry(.055, .5, 1, 3); g.translate(0, .25, 0);
  const g2 = g.clone(); g2.rotateY(Math.PI / 2);
  const blade = mergeParts([[g, '#ffffff', new T.Matrix4()], [g2, '#ffffff', new T.Matrix4()]]);
  const mat = new T.MeshLambertMaterial({ color: 0x6b9a3a, side: T.DoubleSide });
  mat.onBeforeCompile = sh => {
    sh.uniforms.uTime = grassTime;
    sh.vertexShader = 'uniform float uTime;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvec4 wp=instanceMatrix*vec4(0.,0.,0.,1.);float bend=position.y*position.y;transformed.x+=sin(uTime*2.2+wp.x*.35+wp.z*.2)*.22*bend;transformed.z+=cos(uTime*1.7+wp.z*.3)*.12*bend;');
  };
  const n = Math.ceil((GR * 2 / GS) ** 2);
  grass = new T.InstancedMesh(blade, mat, n); grass.frustumCulled = false; grass.receiveShadow = true;
  scene.add(grass);
}
function updateGrass() {
  if (!grass) return;
  if (Math.abs(P.pos.x - grassCX) < 6 && Math.abs(P.pos.z - grassCZ) < 6) return;
  grassCX = P.pos.x; grassCZ = P.pos.z;
  const i0 = Math.floor((grassCX - GR) / GS), j0 = Math.floor((grassCZ - GR) / GS), cnt = Math.ceil(GR * 2 / GS);
  let k = 0; const col = new T.Color();
  for (let j = 0; j < cnt; j++) for (let i = 0; i < cnt; i++) {
    const ci = i0 + i, cj = j0 + j, r1 = hash2(ci, cj), r2 = hash2(cj + 77, ci - 13);
    const x = (ci + r1) * GS, z = (cj + r2) * GS;
    if ((x - grassCX) ** 2 + (z - grassCZ) ** 2 > GR * GR) continue;
    const h = heightAt(x, z);
    if (h < 2.3 || h > 62 || onRoad(x, z) || insideBuilding(_v.set(x, h, z))) continue;
    if (airports.some(a => Math.abs(x - a.x) < 118 && z > a.z - 12 && z < a.z + 68)) continue;
    const gi = islandAt(x, z); if (gi && gi.type !== 'pirate' && gi.type !== 'sakura' && (gi.type !== 'paradise' || Math.hypot(x - gi.x, z - gi.z) > gi.r * .76)) continue;
    const s = .55 + r1 * .8;
    _m4.compose(_v.set(x, h - .05, z), _q.setFromAxisAngle(_v2.set(0, 1, 0), r2 * TAU), _s.set(s, s * (.7 + r2 * .8), s));
    grass.setMatrixAt(k, _m4); col.setHSL(.2 + r2 * .08, .42 + r1 * .2, .2 + r1 * .12); grass.setColorAt(k, col); k++;
  }
  grass.count = k; grass.instanceMatrix.needsUpdate = true; if (grass.instanceColor) grass.instanceColor.needsUpdate = true;
}

function roadTexture() {
  const c = document.createElement('canvas'); c.width = 64; c.height = 128; const x = c.getContext('2d');
  x.fillStyle = '#3c3c42'; x.fillRect(0, 0, 64, 128);
  for (let i = 0; i < 400; i++) { x.fillStyle = `rgba(${rand() < .5 ? '0,0,0' : '255,255,255'},.06)`; x.fillRect(rand() * 64, rand() * 128, 2, 2); }
  x.fillStyle = '#e9e9e9'; x.fillRect(2, 0, 3, 128); x.fillRect(59, 0, 3, 128);
  x.fillStyle = '#f2c230'; x.fillRect(30, 0, 4, 64);
  const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; t.encoding = T.sRGBEncoding; return t;
}
function buildRoads() {
  const mat = new T.MeshLambertMaterial({ map: roadTexture(), polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const HW = 3.6;
  const list = ROADS_DEF.map(([a, b]) => [placeBy[a], placeBy[b], a, b, false]);
  for (const p of places) if (p.type === 'metro') for (const o of [-110, -66, -22, 22, 66, 110]) {
    list.push([{ x: p.x + o, z: p.z - 114 }, { x: p.x + o, z: p.z + 114 }, p.name + o + 'a', p.name + o + 'b', true]);
    list.push([{ x: p.x - 114, z: p.z + o }, { x: p.x + 114, z: p.z + o }, p.name + o + 'c', p.name + o + 'd', true]);
  }
  for (const p of places) if (p.type === 'military') list.push([{ x: p.x, z: p.z - 66 }, { x: p.x, z: p.z - 26 }, 'mil1', 'mil2', true]);
  for (const [A, B, a, b, straight] of list) {
    if (!A || !B) continue;
    const len = Math.hypot(B.x - A.x, B.z - A.z), n = Math.max(2, Math.ceil(len / 4));
    const dx = (B.x - A.x) / len, dz = (B.z - A.z) / len, rx = dz, rz = -dx;
    const pts = [];
    // leichte Kurven
    const seed = strHash(a + b), amp = straight ? 0 : Math.min(len * .06, 40);
    for (let i = 0; i <= n; i++) {
      const t = i / n, w = Math.sin(t * Math.PI) * amp * Math.sin(t * Math.PI * 2 + seed % 7);
      const x = A.x + (B.x - A.x) * t + rx * w, z = A.z + (B.z - A.z) * t + rz * w;
      pts.push([x, z]);
    }
    const P = [], cum = [0];
    for (let i = 0; i < pts.length; i++) {
      const [x, z] = pts[i];
      const h = Math.max(heightAt(x, z), heightAt(x + rx * HW, z + rz * HW), heightAt(x - rx * HW, z - rz * HW), 1.8) + .3;
      P.push(new T.Vector3(x, h, z));
      if (i) cum.push(cum[i - 1] + P[i].distanceTo(P[i - 1]));
    }
    // Glätten der Höhe
    for (let k = 0; k < 2; k++) for (let i = 1; i < P.length - 1; i++) P[i].y = Math.max(P[i].y, (P[i - 1].y + P[i + 1].y) / 2);
    const verts = new Float32Array(P.length * 6), uvs = new Float32Array(P.length * 4), ind = [];
    for (let i = 0; i < P.length; i++) {
      const p0 = P[Math.max(0, i - 1)], p1 = P[Math.min(P.length - 1, i + 1)];
      let tx = p1.x - p0.x, tz = p1.z - p0.z; const tl = Math.hypot(tx, tz) || 1; tx /= tl; tz /= tl;
      const ox = tz * HW, oz = -tx * HW;
      verts.set([P[i].x + ox, P[i].y, P[i].z + oz, P[i].x - ox, P[i].y, P[i].z - oz], i * 6);
      uvs.set([0, cum[i] / 9, 1, cum[i] / 9], i * 4);
      if (i) { const q = (i - 1) * 2; ind.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); }
      // Maske
      for (let s = -2; s <= 2; s++) {
        const mx = ((P[i].x + tz * s * 1.6 + HALF) / RCELL) | 0, mz = ((P[i].z - tx * s * 1.6 + HALF) / RCELL) | 0;
        if (mx >= 0 && mz >= 0 && mx < RM && mz < RM) roadMask[mz * RM + mx] = 1;
      }
    }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(verts, 3)); g.setAttribute('uv', new T.BufferAttribute(uvs, 2)); g.setIndex(ind); g.computeVertexNormals();
    const m = new T.Mesh(g, mat); m.receiveShadow = true; scene.add(m);
    roads.push({ P, cum, len: cum[cum.length - 1], a, b });
  }
}
function roadPoint(r, s, out) {
  s = clamp(s, 0, r.len); let lo = 0, hi = r.cum.length - 1;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (r.cum[m] <= s) lo = m; else hi = m; }
  const t = (s - r.cum[lo]) / ((r.cum[hi] - r.cum[lo]) || 1);
  out.lerpVectors(r.P[lo], r.P[hi], t); return out;
}

/* ---------- Tempel-Modelle ---------- */
const templeGeoCache = {};
function templeModel(style) {
  if (templeGeoCache[style]) { const m = new T.Mesh(templeGeoCache[style], VCOL); m.castShadow = m.receiveShadow = true; return m; }
  const m = templeModel2(style); templeGeoCache[style] = m.geometry; return m;
}
function templeModel2(style) {
  const S = {
    normal: { wall: '#f3ead6', pillar: '#c8372d', roof: '#3d4249', torii: '#d23a2c', top: '#2a2a2a', stone: '#a29d93', gold: '#d9a521' },
    enemy: { wall: '#231a2b', pillar: '#4d0f5e', roof: '#140c1a', torii: '#5a0f1f', top: '#0b070d', stone: '#3b3540', gold: '#ff2a3a' },
    owned: { wall: '#fffaf0', pillar: '#d4a017', roof: '#1f5d9e', torii: '#d4a017', top: '#7a5a10', stone: '#cfc8bb', gold: '#ffd23f' },
  }[style];
  const b = new PB();
  b.box(S.stone, 0, .6, 0, 20, 1.2, 16).box(S.stone, 0, .35, 9, 7, .7, 2.4);
  b.box(S.wall, 0, 3.3, -.5, 13, 4.2, 9.5);
  for (const x of [-6.6, -2.2, 2.2, 6.6]) for (const z of [4.6, -5.6]) b.cyl(S.pillar, x, 3.3, z, .38, 4.2);
  b.box(S.pillar, 0, 5.6, -.5, 14.4, .55, 11);
  b.pyr(S.roof, 0, 7.3, -.5, 19, 3.2, 15);
  b.box(S.roof, 0, 9.1, -.5, 9, 1.2, 6.2);
  b.pyr(S.roof, 0, 10.4, -.5, 11, 1.6, 8);
  b.sph(S.gold, 0, 11.4, -.5, .45);
  b.box(S.top, 0, 3.4, 4.3, 2.4, 3.2, .2);
  // Pagode
  for (let i = 0; i < 5; i++) { const s = 1 - i * .14, y = 1.2 + i * 3.1; b.box(S.wall, -14, y + 1.1, -4, 4.2 * s, 2.2, 4.2 * s); b.pyr(S.roof, -14, y + 2.6, -4, 7.5 * s, 1.1, 7.5 * s); }
  b.cyl(S.gold, -14, 18.6, -4, .12, 3.2);
  // Torii
  b.cyl(S.torii, -3.8, 3.6, 16, .42, 7.2).cyl(S.torii, 3.8, 3.6, 16, .42, 7.2);
  b.box(S.top, 0, 7.5, 16, 11.4, .6, 1.1).box(S.torii, 0, 6.9, 16, 10.2, .45, .7).box(S.torii, 0, 6.1, 16, 8.6, .4, .5).box(S.top, 0, 6.5, 16, .5, 1.0, .4);
  // Laternen
  for (const x of [-4.5, 4.5]) { b.box(S.stone, x, .4, 11, .9, .8, .9).cyl(S.stone, x, 1.4, 11, .18, 1.6).box(style === 'enemy' ? '#ff3344' : '#fff2c2', x, 2.6, 11, .9, .9, .9).pyr(S.stone, x, 3.3, 11, 1.4, .6, 1.4); }
  return b.mesh();
}
function ruinModel() {
  const b = new PB(); const r = mulberry(5);
  b.box('#4a4450', 0, .6, 0, 20, 1.2, 16);
  for (let i = 0; i < 18; i++) b.box(pick(['#2b2230', '#3d3542', '#5a1f2c']), (r() - .5) * 16, 1.4 + r() * .8, (r() - .5) * 12, 1 + r() * 3, .6 + r() * 1.5, 1 + r() * 3, r() * 3);
  for (const x of [-6.6, 6.6]) b.cyl('#3a2a40', x, 2.2, 4.6, .38, 2 + r() * 1.5);
  return b.mesh();
}
function plotModel() {
  const b = new PB();
  b.box('#b9b2a5', 0, .3, -8, 20, .6, .8).box('#b9b2a5', 0, .3, 8, 20, .6, .8).box('#b9b2a5', -10, .3, 0, .8, .6, 16.8).box('#b9b2a5', 10, .3, 0, .8, .6, 16.8);
  b.box('#c9b27a', 0, .08, 0, 19, .16, 15);
  b.cyl('#6b4a2e', 0, 1.6, 9.5, .12, 3.2).box('#f7efe0', 0, 3, 9.5, 3.2, 1.6, .15);
  return b.mesh();
}

function clearOfRoads(x, z, r) {
  for (let dx = -r; dx <= r; dx += 2.5) for (let dz = -r; dz <= r; dz += 2.5) if (dx * dx + dz * dz <= r * r && onRoad(x + dx, z + dz)) return false;
  return heightAt(x, z) > 1;
}
function findSpot(cx, cz, ang0, d0, r) {
  for (const dd of [0, 8, -6, 16, 24, 32, 48, 64, 90, 120, 160]) for (let k = 0; k < 70; k++) {
    const ang = ang0 + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * .09, d = d0 + dd;
    const x = cx + Math.sin(ang) * d, z = cz + Math.cos(ang) * d;
    if (clearOfRoads(x, z, r) && !inReserved(x, z, r - 6) && !overlapsCollider(x, z, r * .7, r * .7, 1)) return [x, z];
  }
  return [cx + Math.sin(ang0) * d0, cz + Math.cos(ang0) * d0];
}
function placeTempleAt(x, z, yaw, style, extra) {
  const m = templeModel(style); const y = heightAt(x, z) - .2;
  m.position.set(x, y, z); m.rotation.y = yaw; scene.add(m);
  const c = Math.cos(yaw), s = Math.sin(yaw);
  const loc = (lx, lz) => [x + lx * c + lz * s, z - lx * s + lz * c];
  addCollider({ x, z, hw: 8.5, hd: 8.5, top: y + 1.2 });
  const [hx, hz] = loc(0, -.5); addCollider({ x: hx, z: hz, hw: 7.2, hd: 7.2, top: y + 9 });
  const [px, pz] = loc(-14, -4); addCollider({ x: px, z: pz, hw: 2.4, hd: 2.4, top: y + 17 });
  for (const tx of [-3.8, 3.8]) { const [qx, qz] = loc(tx, 16); addCollider({ x: qx, z: qz, hw: .5, hd: .5, top: y + 7 }); }
  const [fx, fz] = loc(0, 10);
  return Object.assign({ mesh: m, x, z, y, yaw, front: new T.Vector3(fx, heightAt(fx, fz), fz) }, extra);
}

function buildTemples() {
  // erst alle Orte reservieren, damit kein Tempel in einem Flughafen o. Ä. landet
  for (const p of places) reserved.push({ x: p.x, z: p.z, r: p.type === 'airport' ? 125 : p.type === 'metro' ? 130 : p.type === 'military' ? 92 : 11 });
  for (const p of places) {
    const facing = (x, z) => Math.atan2(p.x - x, p.z - z);
    const at = (ang, d) => [p.x + Math.sin(ang) * d, p.z + Math.cos(ang) * d];
    const rr = mulberry(strHash(p.name));
    if (p.type === 'city' || p.type === 'village') {
      const ang = rr() * TAU, [x, z] = findSpot(p.x, p.z, ang, p.type === 'city' ? p.size * .42 : p.size * .55 + 8, 19);
      const t = placeTempleAt(x, z, facing(x, z), 'normal', { name: 'Tempel von ' + p.name, place: p, kind: 'shop' });
      temples.push(t); reserved.push({ x, z, r: 24 });
      const lab = makeLabel('Tempel-Shop', 3.2, { color: '#ffe08a' }); lab.position.set(t.front.x, t.y + 14, t.front.z); scene.add(lab);
    }
    if (p.type === 'temple') {
      const base = rr() * TAU;
      for (let k = 0; k < 5; k++) {
        const ang = base + k * TAU / 5, [x, z] = findSpot(p.x, p.z, ang, 40, 15);
        reserved.push({ x, z, r: 24 });
        if (k < 2) {
          const t = placeTempleAt(x, z, facing(x, z), 'normal', { name: (k ? 'Schrein' : 'Großer Tempel') + ' von ' + p.name, place: p, kind: 'shop' });
          temples.push(t);
          const lab = makeLabel('Tempel-Shop', 3.2, { color: '#ffe08a' }); lab.position.set(t.front.x, t.y + 14, t.front.z); scene.add(lab);
        } else {
          const id = p.name + '-' + (k - 1), price = [2500, 4000, 6000][k - 2];
          const m = plotModel(), y = heightAt(x, z); m.position.set(x, y, z); m.rotation.y = facing(x, z); scene.add(m);
          const lab = makeLabel('Grundstück  ¥' + price, 3, { color: '#fff', bg: 'rgba(230,59,46,.9)', stroke: null });
          lab.position.set(x, y + 6.5, z); scene.add(lab);
          plots.push({ id, x, z, y, yaw: m.rotation.y, price, mesh: m, label: lab, place: p, owned: false, front: new T.Vector3(x + Math.sin(m.rotation.y) * 10, y, z + Math.cos(m.rotation.y) * 10) });
        }
      }
      // großes Torii am Eingang
      const tb = new PB(); tb.cyl('#d23a2c', -5, 5, 0, .6, 10).cyl('#d23a2c', 5, 5, 0, .6, 10).box('#2a2a2a', 0, 10.4, 0, 15, .8, 1.4).box('#d23a2c', 0, 8.8, 0, 13, .6, .9);
      const tm = tb.mesh(); const [tx, tz] = at(base + TAU / 10, 14); tm.position.set(tx, heightAt(tx, tz), tz); tm.rotation.y = facing(tx, tz) + Math.PI / 2; scene.add(tm);
    }
    if (p.type === 'airport') buildAirport(p);
    if (['Tokio', 'Kyoto', 'Sapporo', 'Fukuoka', 'Osaka'].includes(p.name)) {
      const [x, z] = findSpot(p.x, p.z, rr() * TAU, p.size * .72, 24);
      buildArena(x, z, Math.atan2(p.x - x, p.z - z), p);
    }
    // Ortsnamen stehen nur auf der Karte, nicht mehr im Himmel
  }
  for (const e of etemples) {
    const yaw = rand() * TAU;
    { // freien Platz suchen (keine Straße, kein anderes Gebäude) – Festungen brauchen mehr Platz für ihre Mauern
      const R = FORTS.includes(e.name) ? 33 : 18, free = (x, z) => clearOfRoads(x, z, R) && !inReserved(x, z, R - 4) && !overlapsCollider(x, z, R * .75, R * .75, 2);
      if (!free(e.x, e.z)) { let f = null; for (let r = 6; r <= 260 && !f; r += 6) for (let k = 0; k < 24; k++) { const a = k / 24 * TAU + r * .07, x = e.x + Math.sin(a) * r, z = e.z + Math.cos(a) * r; if (free(x, z)) { f = [x, z]; break; } } if (f) { e.x = f[0]; e.z = f[1]; } }
    }
    const t = placeTempleAt(e.x, e.z, yaw, 'enemy', {});
    Object.assign(e, t, { hp: 900, max: 900, alive: true, spawnT: 0, enemies: [] });
    if (FORTS.includes(e.name)) { e.fort = true; e.hp = e.max = 2600; buildFortWalls(e); }
    reserved.push({ x: e.x, z: e.z, r: 30 });
    // Aura + Orbs
    const aura = new T.Mesh(GEO.sph, new T.MeshBasicMaterial({ color: 0x9b1fff, transparent: true, opacity: .12, blending: T.AdditiveBlending, depthWrite: false }));
    aura.scale.set(24, 16, 24); aura.position.set(e.x, e.y + 4, e.z); scene.add(aura); e.aura = aura;
    const orbs = new T.Group();
    for (let i = 0; i < 4; i++) { const o = new T.Mesh(GEO.sphL, new T.MeshBasicMaterial({ color: 0xff2040 })); o.scale.setScalar(.8); o.userData.a = i * TAU / 4; orbs.add(o); }
    orbs.position.set(e.x, e.y + 13, e.z); scene.add(orbs); e.orbs = orbs;
    const lab = makeLabel((e.fort ? '🏯 Festungstempel ' : 'Dämonentempel ') + e.name + (e.fort ? ' (stark bewacht)' : ''), 5, { color: e.fort ? '#ff4d4d' : '#ff8b8b' }); lab.position.set(e.x, e.y + 17, e.z); scene.add(lab); e.label = lab;
    e.bar = makeBar(10, 0xff3355); e.bar.position.set(e.x, e.y + 22, e.z); scene.add(e.bar);
  }
}

// Festungstempel: Mauer mit Tor und vier Wachtürmen, doppelt so viele und stärkere Wachen
const FORTS = ['Osorezan', 'Aso', 'Hida-Alpen', 'Daisetsuzan', 'Kii-Berge'];
function buildFortWalls(e) {
  const b = new PB(), R0 = 27, gate = e.yaw, y0 = e.y;
  for (let i = 0; i < 56; i++) {
    const a = i / 56 * TAU; let da = a - gate; da = Math.atan2(Math.sin(da), Math.cos(da)); if (Math.abs(da) < .2) continue;
    const x = Math.sin(a) * R0, z = Math.cos(a) * R0, gy = heightAt(e.x + x, e.z + z) - y0;
    b.box('#5b5560', x, gy + 2.6, z, 3.3, 5.2 + Math.max(0, -gy), 1.4, a).box('#2a2630', x, gy + 5.5, z, 3.4, .5, 1.8, a);
    if (i % 2) b.box('#5b5560', x, gy + 6.1, z, 1.2, .8, 1.4, a);
    addCollider({ x: e.x + x, z: e.z + z, hw: 1.6, hd: 1.6, top: y0 + gy + 5.6 });
  }
  for (let k = 0; k < 4; k++) {
    const a = gate + Math.PI / 4 + k * Math.PI / 2, x = Math.sin(a) * R0, z = Math.cos(a) * R0, gy = heightAt(e.x + x, e.z + z) - y0;
    b.cyl('#4a4450', x, gy + 4.5, z, 2.6, 9).cyl('#2a2630', x, gy + 9.2, z, 3, .5).add(GEO.cone, '#8a1a1a', x, gy + 11, z, 3.2, 3.2, 3.2).sph('#ff3030', x, gy + 7.5, z, .6);
    addCollider({ x: e.x + x, z: e.z + z, hw: 2.6, hd: 2.6, top: y0 + gy + 9.4 });
  }
  // Torbogen
  const gx = Math.sin(gate) * R0, gz = Math.cos(gate) * R0;
  for (const s2 of [-1, 1]) b.box('#3a3440', gx + Math.cos(gate) * 3.6 * s2, 4, gz - Math.sin(gate) * 3.6 * s2, 1.4, 8, 1.8, gate);
  b.box('#8a1a1a', gx, 8.3, gz, 9, 1, 2, gate);
  const m = b.mesh(); m.position.set(e.x, y0, e.z); scene.add(m); e.walls = m;
}
const arenas = [];
function buildArena(x, z, yaw, p) {
  reserved.push({ x, z, r: 26 });
  const y = Math.max(heightAt(x, z), heightAt(x + 12, z), heightAt(x - 12, z), heightAt(x, z + 12), heightAt(x, z - 12));
  const b = new PB();
  b.cyl('#8f8a80', 0, .4, 0, 19, .8, 0, 0, 0).cyl('#c9b27a', 0, .82, 0, 17, .06);
  b.cyl('#b3372d', 0, .86, 0, 6, .04).cyl('#c9b27a', 0, .88, 0, 5.6, .04);
  for (let i = 0; i < 10; i++) {
    const a = i / 10 * TAU, px = Math.sin(a) * 18, pz = Math.cos(a) * 18;
    if (Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) < .2) continue;
    b.cyl('#c8372d', px, 3.2, pz, .35, 5).box('#2a2a2a', px, 5.9, pz, 1.1, .3, 1.1).sph('#ffb347', px, 6.4, pz, .35);
  }
  // Halle hinten
  b.box('#f3ead6', 0, 3.5, -24, 14, 5, 8).pyr('#3d4249', 0, 7.5, -24, 18, 3, 11);
  for (const sx of [-6.5, 6.5]) b.cyl('#c8372d', sx, 3.5, -19.8, .35, 5);
  // Torii-Eingang
  b.cyl('#d23a2c', -4, 4, 22, .45, 8).cyl('#d23a2c', 4, 4, 22, .45, 8).box('#2a2a2a', 0, 8.3, 22, 12, .7, 1.2).box('#d23a2c', 0, 7.1, 22, 10, .45, .7);
  const m = b.mesh(); m.position.set(x, y - .3, z); m.rotation.y = yaw; scene.add(m);
  addCollider({ x, z, hw: 13, hd: 13, top: y + .55 });
  const c = Math.cos(yaw), sn = Math.sin(yaw);
  const hx = x - 24 * sn, hz = z - 24 * c; addCollider({ x: hx, z: hz, hw: 7, hd: 7, top: y + 6 });
  const lab = makeLabel('Duell-Tempel', 4.2, { color: '#ff8b5a' }); lab.position.set(x + sn * 22, y + 11, z + c * 22); scene.add(lab);
  arenas.push({ name: 'Duell-Tempel ' + p.name, x, z, y: y + .55, yaw, front: new T.Vector3(x + sn * 22, y, z + c * 22), place: p });
}
const DUELS = [
  { n: 'Leicht', fee: 0, win: 200, hp: 120, dmg: 7, spd: 7, fire: 3.5 },
  { n: 'Mittel', fee: 100, win: 500, hp: 230, dmg: 11, spd: 8.5, fire: 2.6 },
  { n: 'Schwer', fee: 300, win: 1200, hp: 400, dmg: 15, spd: 10, fire: 1.9 },
  { n: 'Meister', fee: 800, win: 3000, hp: 650, dmg: 20, spd: 12, fire: 1.3 },
];
let duel = null;
function openDuel(a) {
  $('airt').textContent = a.name; $('airy').textContent = '¥ ' + S.yen;
  $('airitems').innerHTML = DUELS.map((d, i) => `<div class="item"><div class="t"><i style="background:${['#62f08b', '#f5c24c', '#ff7a1a', '#e63b2e'][i]}"></i>Duell: ${d.n}</div><p>Gegner mit ${d.hp} Lebenspunkten. Gewinn: ¥${d.win}. Wer den Ring verlässt, verliert.</p><div class="p">Einsatz ¥ ${d.fee}</div><button data-d="${i}" ${S.yen < d.fee ? 'disabled' : ''}>Duell starten</button></div>`).join('');
  $('airitems').querySelectorAll('[data-d]').forEach(b => b.onclick = () => { closeUI(); startDuel(a, DUELS[+b.dataset.d]); });
  G.ui = 'airport'; $('airport').classList.remove('hide'); if (locked) try { document.exitPointerLock(); } catch (e) { }
}
function startDuel(a, d) {
  if (duel) return;
  S.yen -= d.fee;
  const ci = Math.floor(rand() * CHARS.length) === S.char ? (S.char + 5) % CHARS.length : Math.floor(rand() * CHARS.length);
  const cfg = CHARS[ci], h = buildHumanoid(cfg);
  const sn = Math.sin(a.yaw), c = Math.cos(a.yaw);
  P.pos.set(a.x + sn * 9, a.y, a.z + c * 9); P.vel.set(0, 0, 0); C.yaw = a.yaw + Math.PI; P.face = C.yaw; P.hp = P.maxHp; P.mana = P.maxMana; P.fly = false;
  const pos = new T.Vector3(a.x - sn * 9, a.y, a.z - c * 9);
  const e = { h, ninja: true, duel: d, duelName: cfg.name, pos, vel: new T.Vector3(), face: a.yaw, hp: d.hp, max: d.hp, temple: a, atk: 1, throwT: d.fire, punch: 0, side: 0, dead: 0, slow: 0, scale: h.scale, wander: null, bar: makeBar(1.4, 0xff3355) };
  h.root.position.copy(pos); scene.add(h.root); scene.add(e.bar); enemies.push(e);
  duel = { a, d, e, t: 3 };
  particles.emit(_v.copy(pos).setY(pos.y + 1), 60, '#ff8b5a', { speed: 6, size: 1.4, life: .8 });
  msg('Duell gegen ' + cfg.name + ' (' + d.n + ')! Los!', true); sfx('zap');
}
function endDuel(won, why) {
  if (!duel) return; const { d, e, a } = duel; duel = null;
  if (won) { S.yen += d.win; msg('Duell gewonnen! +¥' + d.win, true); sfx('buy'); particles.emit(_v.copy(P.pos).setY(P.pos.y + 2), 120, '#ffd23f', { speed: 10, size: 1.6, life: 1.2, up: 4 }); }
  else {
    msg(why || 'Duell verloren!', true);
    if (!e.dead) { particles.emit(_v.copy(e.pos).setY(e.pos.y + 1), 40, '#ff8b5a', { speed: 5, size: 1.2, life: .6 }); removeEnemy(e); }
    P.hp = P.maxHp; P.dead = 0; P.model.body.rotation.x = 0;
    P.pos.set(a.front.x, groundAt(a.front.x, a.front.z), a.front.z);
  }
  save();
}
function updateDuel() {
  if (!duel) return;
  const { a, e } = duel;
  if (Math.hypot(P.pos.x - a.x, P.pos.z - a.z) > 19.5 || P.veh) endDuel(false, 'Du hast den Ring verlassen – Duell verloren!');
  else if (e.dead) endDuel(true);
  else { $('loc').textContent = `Duell: ${e.duelName} ${Math.max(0, Math.ceil(e.hp))}/${e.max} LP`; }
}
function buildAirport(p) {
  const y = heightAt(p.x, p.z);
  const b = new PB();
  b.box('#2f3236', 0, .15, 0, 230, .3, 18);
  for (let i = -105; i <= 105; i += 14) b.box('#f2f2f2', i, .32, 0, 7, .04, .6);
  b.box('#f2f2f2', 0, .32, 8.4, 230, .04, .4).box('#f2f2f2', 0, .32, -8.4, 230, .04, .4);
  b.box('#3a3d41', 0, .14, 22, 120, .28, 26);
  // Terminal
  // Tower
  b.cyl('#e6e9ed', 44, 12, 50, 2.2, 24).cyl('#3f6f95', 44, 25.5, 50, 4, 3.2).cyl('#cfd5db', 44, 27.5, 50, 4.4, .6);
  // Hangar
  b.add(GEO.cyl, '#b8bec5', -50, 0, 50, 11, 30, 11, 0, 0, Math.PI / 2);
  const m = b.mesh(); m.position.set(p.x, y, p.z); scene.add(m);
  addCollider({ x: p.x + 44, z: p.z + 50, hw: 3, hd: 3, top: y + 28 });
  addCollider({ x: p.x - 50, z: p.z + 50, hw: 15, hd: 11, top: y + 11 });
  // Deko-Flugzeug
  const deco = planeMesh('jet'); deco.position.set(p.x - 30, y + 1.2, p.z + 20); deco.rotation.y = -Math.PI / 2; scene.add(deco);
  const ap = { name: p.name, x: p.x, z: p.z, y, place: p, front: new T.Vector3(p.x - 10, y, p.z + 30) }; airports.push(ap);
  buildTerminal(p, y, ap);
}

/* ---------- Häuser ---------- */
let winTex, facadeTex;
function facadeTexture() {
  const c = document.createElement('canvas'); c.width = 128; c.height = 128; const x = c.getContext('2d');
  x.fillStyle = '#ffffff'; x.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 300; i++) { x.fillStyle = `rgba(0,0,0,${Math.random() * .05})`; x.fillRect(Math.random() * 128, Math.random() * 128, 3, 3); }
  x.fillStyle = '#6b5a48'; x.fillRect(0, 120, 128, 8); x.fillRect(0, 0, 128, 4);
  const win = (wx, wy, ww, wh) => { x.fillStyle = '#5a4634'; x.fillRect(wx - 2, wy - 2, ww + 4, wh + 4); x.fillStyle = '#7d9bb5'; x.fillRect(wx, wy, ww, wh); x.fillStyle = 'rgba(255,255,255,.35)'; x.fillRect(wx, wy, ww / 2, wh / 3); x.strokeStyle = '#e9e2d6'; x.lineWidth = 2; x.beginPath(); x.moveTo(wx + ww / 2, wy); x.lineTo(wx + ww / 2, wy + wh); x.moveTo(wx, wy + wh / 2); x.lineTo(wx + ww, wy + wh / 2); x.stroke(); };
  win(14, 30, 34, 30); win(80, 30, 34, 30);
  x.fillStyle = '#4a3828'; x.fillRect(52, 70, 26, 50); x.fillStyle = '#7a6448'; x.fillRect(55, 73, 20, 44);
  win(14, 78, 26, 24); win(88, 78, 26, 24);
  const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 4; return t;
}
function windowTexture() {
  const c = document.createElement('canvas'); c.width = 64; c.height = 64; const x = c.getContext('2d');
  x.fillStyle = '#ffffff'; x.fillRect(0, 0, 64, 64);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { x.fillStyle = rand() < .2 ? '#e8edf5' : '#5b7894'; x.fillRect(6 + i * 15, 6 + j * 15, 9, 10); }
  const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.encoding = T.sRGBEncoding; t.anisotropy = 4; return t;
}
function buildPlace(p) {
  if (p.type === 'airport') return;
  if (p.type === 'metro') { buildMetro(p); return; }
  if (p.type === 'military') { buildBase(p); return; }
  const rr = mulberry(strHash(p.name) + 7);
  const houses = new PB(), towers = new PB(), roofs = new PB();
  const city = p.type === 'city', trad = p.type !== 'city';
  const big = { Tokio: 70, Osaka: 46, Nagoya: 26, Sapporo: 20, Fukuoka: 20, Hiroshima: 12, Sendai: 12 }[p.name] || (city ? 6 : 0);
  let towersLeft = big;
  const count = Math.round(p.size * p.size / (city ? 48 : 70));
  const baseH = heightAt(p.x, p.z);
  let placed = 0;
  for (let a = 0; a < count * 6 && placed < count; a++) {
    const ang = rr() * TAU, d = 14 + Math.sqrt(rr()) * (p.size - 8);
    const x = p.x + Math.sin(ang) * d, z = p.z + Math.cos(ang) * d;
    const tower = towersLeft > 0 && d < p.size * .55;
    let w = tower ? 10 + rr() * 8 : 6 + rr() * 6, dd = tower ? 10 + rr() * 8 : 6 + rr() * 5;
    if (rr() < .5) [w, dd] = [dd, w];
    if (inReserved(x, z, Math.max(w, dd) * .6)) continue;
    if (onRoad(x, z) || onRoad(x + w / 2 + 1, z + dd / 2 + 1) || onRoad(x - w / 2 - 1, z - dd / 2 - 1) || onRoad(x + w / 2 + 1, z - dd / 2 - 1) || onRoad(x - w / 2 - 1, z + dd / 2 + 1)) continue;
    const hs = [heightAt(x - w / 2, z - dd / 2), heightAt(x + w / 2, z - dd / 2), heightAt(x - w / 2, z + dd / 2), heightAt(x + w / 2, z + dd / 2)];
    const lo = Math.min(...hs), hi = Math.max(...hs);
    if (lo < .9 || hi - lo > 4) continue;
    if (overlapsCollider(x, z, w / 2, dd / 2, 2.5)) continue;
    const y0 = lo - .6;
    if (tower) {
      const h = (p.name === 'Tokio' ? 28 + rr() * 70 : 22 + rr() * 40);
      const g = new T.BoxGeometry(w, h, dd), uv = g.attributes.uv;
      for (let f = 0; f < 6; f++) for (let v = 0; v < 4; v++) {
        const i = f * 4 + v; let u = uv.getX(i), vv = uv.getY(i);
        if (f === 2 || f === 3) { u = .02; vv = .98; } else { u *= (f < 2 ? dd : w) / 4; vv *= h / 4; }
        uv.setXY(i, u, vv);
      }
      towers.add(g, pick(['#d9dde2', '#c4ccd6', '#e8e2d6', '#b7c3cf', '#dadfe6', '#9fb0c2'], rr), x, y0 + h / 2, z);
      addCollider({ x, z, hw: w / 2, hd: dd / 2, top: y0 + h });
      towersLeft--;
    } else {
      const h = trad ? 3.4 + rr() * 1.5 : 4 + rr() * 8 * (d < p.size * .6 ? 1 : .5);
      const wall = trad ? pick(['#efe6d2', '#e7dcc4', '#8a6744', '#f4efe6', '#a7825c'], rr) : pick(['#eae6df', '#d7d2c8', '#f3efe8', '#c9c2b6', '#e0d3c0', '#bfc6cc'], rr);
      houses.box(wall, x, y0 + h / 2, z, w, h, dd);
      const roofC = p.name === 'Shirakawa-go' ? '#8b7448' : trad ? pick(['#3d4249', '#2f3a4a', '#4a3f38', '#5a2b26'], rr) : pick(['#4b5058', '#7a3b2e', '#3a4a5c', '#6b6b6b'], rr);
      if (trad || h < 7) {
        const along = w > dd; // First entlang der längeren Seite
        const span = along ? dd : w, len = along ? w : dd, r = span / 1.732 * 1.18, sy = p.name === 'Shirakawa-go' ? 1.5 : .62;
        roofs.add(GEO.prism, roofC, x, y0 + h + r * .5 * sy, z, r, r * sy, len + 1, 0, along ? Math.PI / 2 : 0, 0);
      } else { roofs.box('#9a9a9a', x, y0 + h + .3, z, w + .4, .6, dd + .4); roofs.box('#bfc3c8', x + w * .2, y0 + h + 1.1, z, 1.6, 1, 1.2); }
      // Getränkeautomat (typisch Japan)
      if (city && rr() < .12) { const sx = x + (w / 2 + .5) * (rr() < .5 ? 1 : -1); roofs.box(pick(['#d8282a', '#1f6fd0', '#f2f2f2'], rr), sx, y0 + .6 + .95, z, .8, 1.9, .9).box('#cfe8ff', sx, y0 + .6 + 1.2, z + .46, .6, .8, .02); }
      addCollider({ x, z, hw: w / 2, hd: dd / 2, top: y0 + h });
    }
    placed++;
  }
  // Platz & Brunnen in der Mitte
  roofs.cyl('#9d978c', p.x, baseH + .05, p.z, 9, .3).cyl('#8fc8e8', p.x, baseH + .35, p.z, 3, .3).cyl('#bdb6aa', p.x, baseH + .4, p.z, 3.4, .5, 0, 0, 0, GEO.cylL);
  // Laternen / Kirschbäume
  for (let i = 0; i < 6; i++) { const a = i * TAU / 6; roofs.cyl('#333', p.x + Math.sin(a) * 10, baseH + 2, p.z + Math.cos(a) * 10, .12, 4).sph('#fff5d0', p.x + Math.sin(a) * 10, baseH + 4.2, p.z + Math.cos(a) * 10, .35); }
  if (houses.parts.length) { facadeTex = facadeTex || facadeTexture(); const m = new T.Mesh(houses.geo(), new T.MeshStandardMaterial({ map: facadeTex, vertexColors: true, roughness: .85 })); m.castShadow = m.receiveShadow = true; scene.add(m); }
  if (roofs.parts.length) scene.add(roofs.mesh());
  if (towers.parts.length) {
    winTex = winTex || windowTexture();
    const m = new T.Mesh(towers.geo(), new T.MeshStandardMaterial({ map: winTex, vertexColors: true, roughness: .55, metalness: .15 }));
    m.castShadow = true; m.receiveShadow = true; scene.add(m);
  }
}

/* ================= Neo-Tokio: Wolkenkratzer-Stadt mit Sky Garden ================= */
const towersList = [], spinners = [];
const TOWER_GLASS = new T.MeshStandardMaterial({ color: 0x8fb6d6, roughness: .08, metalness: .35, transparent: true, opacity: .34, depthWrite: false, side: T.DoubleSide });
const SG_GLASS = new T.MeshStandardMaterial({ color: 0xbfe3ef, roughness: .05, metalness: .2, transparent: true, opacity: .22, depthWrite: false, side: T.DoubleSide });
// Lokale Koordinaten eines Turms: +z ist die Vorderseite (Garagen-Einfahrt)
function towerLocal(t, lx, lz, out = new T.Vector3()) { const c = Math.cos(t.yaw), s = Math.sin(t.yaw); return out.set(t.x + lx * c + lz * s, 0, t.z - lx * s + lz * c); }
function towerToLocal(t, x, z) { const dx = x - t.x, dz = z - t.z, c = Math.cos(t.yaw), s = Math.sin(t.yaw); return [dx * c - dz * s, dx * s + dz * c]; }
function towerCollider(t, lx, lz, hw, hd, bot, top) {
  // Türme stehen immer achsparallel (yaw = 0 oder PI), daher reichen Boxen
  const p = towerLocal(t, lx, lz, _v3); addCollider({ x: p.x, z: p.z, hw, hd, bot, top });
}
function towerDecorFloor(b, t, k, rr, depthAt) {
  const y = t.y0 + k * t.FH + .2, d = depthAt(k), hw = t.W / 2 - 1.2, hd = d / 2 - 1.2, office = rr() < .5;
  const P2 = (lx, lz) => towerLocal(t, lx, lz, _v3);
  if (office) {
    for (let i = 0; i < 6; i++) {
      const lx = -hw + 3 + (i % 3) * (hw - 1.5), lz = (i < 3 ? 1 : -1) * Math.min(hd - 2.5, 4) + 2, q = P2(lx, lz);
      b.box('#8b6b4a', q.x, y + .74, q.z, 1.7, .08, .85).box('#555', q.x, y + .37, q.z, .1, .74, .1).box('#18191c', q.x, y + 1.05, q.z - .2 * Math.cos(t.yaw), .7, .45, .05).box('#2a2d33', q.x, y + .45, q.z + .7 * Math.cos(t.yaw), .55, .1, .55);
    }
    const q = P2(hw - .8, hd - .8); b.cyl('#6b4a2e', q.x, y + .3, q.z, .3, .6).sph('#3f8a3a', q.x, y + 1.1, q.z, .6, .7, .6);
  } else {
    const col = pick(['#c0392b', '#2c3e50', '#7f8c8d', '#16a085', '#8e44ad', '#d35400'], rr);
    let q = P2(-hw + 2, 1); b.box(col, q.x, y + .4, q.z, 1.0, .8, 2.6).box(col, q.x - .45, y + .8, q.z, .2, .8, 2.6);
    q = P2(-hw + 4, 1); b.box('#6d4c41', q.x, y + .25, q.z, 1.0, .45, 1.4).box(pick(['#b23a48', '#3a6ea5', '#e0c068'], rr), q.x, y + .02, q.z, 3.6, .04, 3.2);
    q = P2(-hw + .3, 1); b.box('#0d0e10', q.x, y + 1.5, q.z, .08, .9, 1.6);
    q = P2(hw - 2, -hd + 2.5); b.box('#f4f1ea', q.x, y + .3, q.z, 2, .5, 2.3).box('#ffffff', q.x, y + .62, q.z - .8 * Math.cos(t.yaw), 1.6, .15, .5).box(pick(['#2e86de', '#e84393', '#20bf6b'], rr), q.x, y + .58, q.z + .3 * Math.cos(t.yaw), 2.02, .1, 1.5);
    q = P2(hw - 1, hd - 1); b.cyl('#333', q.x, y + .8, q.z, .05, 1.6).sph('#fff2c4', q.x, y + 1.7, q.z, .3);
    q = P2(2, hd - 1); b.box('#e8e2d6', q.x, y + .45, q.z, 2.4, .9, .6);
  }
}
function buildTower(t) {
  const b = new PB(), gl = new PB(), H = t.NF * t.FH, top = t.y0 + H, W = t.W, D = t.D, hw = W / 2, hd = D / 2, y0 = t.y0, FH = t.FH;
  const rr = mulberry(strHash(t.id));
  const at = (lx, lz) => towerLocal(t, lx, lz, _v3);
  const ry = t.yaw;
  const facade = t.color;
  // Erdgeschoss = Garage (Beton) mit Einfahrt vorne
  let q = at(0, 0); b.box('#4a4d52', q.x, y0 - .15, q.z, W, .3, D, ry);
  q = at(0, -hd + .25); b.box('#8a8f96', q.x, y0 + FH / 2, q.z, W, FH, .5, ry);
  for (const s of [-1, 1]) { q = at(s * (hw - .25), 0); b.box('#8a8f96', q.x, y0 + FH / 2, q.z, .5, FH, D, ry); q = at(s * (hw - 2), hd - .25); b.box('#8a8f96', q.x, y0 + FH / 2, q.z, 4, FH, .5, ry); }
  q = at(0, hd - .25); b.box('#8a8f96', q.x, y0 + 4.65, q.z, W - 8, .7, .5, ry);
  for (let i = -3; i <= 3; i++) { q = at(i * 1.6, hd); b.box(i % 2 ? '#f2c200' : '#1a1a1a', q.x, y0 + 4.2, q.z, 1.6, .2, .1, ry); }
  for (let i = -1; i <= 1; i++) { q = at(i * 6 - 3, 0); b.box('#e8e8e8', q.x, y0 + .02, q.z, .12, .02, 7, ry); q = at(i * 6, -1); b.box('#fff7d6', q.x, y0 + FH - .35, q.z, 2.4, .1, .4, ry); }
  q = at(0, hd + .6); b.box('#1f6fd0', q.x, y0 + 5.6, q.z, 8, 1.1, .2, ry);
  // Etagen: Glas zwischen Stahlbändern
  for (let k = 1; k <= t.NF; k++) {
    const y = y0 + k * FH;
    q = at(0, 0); b.box(k === t.NF ? '#6f747b' : '#d8d2c6', q.x, y, q.z, W - .3, .4, D - .3, ry);
    for (const s of [-1, 1]) { q = at(0, s * (hd - .05)); b.box(facade, q.x, y, q.z, W + .2, .55, .3, ry); q = at(s * (hw - .05), 0); b.box(facade, q.x, y, q.z, .3, .55, D + .2, ry); }
    if (k < t.NF) towerDecorFloor(b, t, k, rr, () => D);
  }
  for (const s of [-1, 1]) {
    q = at(0, s * (hd - .1)); gl.box('#fff', q.x, y0 + FH + (H - FH) / 2, q.z, W - .4, H - FH, .12, ry);
    q = at(s * (hw - .1), 0); gl.box('#fff', q.x, y0 + FH + (H - FH) / 2, q.z, .12, H - FH, D - .4, ry);
    for (let i = -2; i <= 2; i++) { q = at(i * W / 5, s * hd); b.box(facade, q.x, y0 + FH + (H - FH) / 2, q.z, .25, H - FH, .3, ry); q = at(s * hw, i * D / 5); b.box(facade, q.x, y0 + FH + (H - FH) / 2, q.z, .3, H - FH, .25, ry); }
  }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { q = at(sx * hw, sz * hd); b.box(facade, q.x, y0 + H / 2, q.z, .8, H + .6, .8, ry); }
  // Dach: Geländer, Hubschrauber-Landeplatz und Hangar (Garage oben)
  for (const s of [-1, 1]) { q = at(0, s * hd); b.box('#c9ced6', q.x, top + .75, q.z, W, .1, .1, ry); q = at(s * hw, 0); b.box('#c9ced6', q.x, top + .75, q.z, .1, .1, D, ry); }
  const padZ = hd * .45; q = at(0, padZ);
  b.cyl('#2b2d31', q.x, top + .23, q.z, 4.4, .06).cyl('#f2c200', q.x, top + .25, q.z, 4.0, .06).cyl('#2b2d31', q.x, top + .27, q.z, 3.6, .06);
  for (const s of [-1, 1]) { const r = at(s * 1.1, padZ); b.box('#ffffff', r.x, top + .3, r.z, .45, .04, 3.0, ry); }
  q = at(0, padZ); b.box('#ffffff', q.x, top + .3, q.z, 1.8, .04, .45, ry);
  const hz0 = -hd + .3, hz1 = -1.2, hzc = (hz0 + hz1) / 2, hdp = hz1 - hz0;
  q = at(0, hz0 + .2); b.box('#7b8088', q.x, top + 2.6, q.z, W - .6, 5, .4, ry);
  for (const s of [-1, 1]) { q = at(s * (hw - .5), hzc); b.box('#7b8088', q.x, top + 2.6, q.z, .4, 5, hdp, ry); }
  q = at(0, hzc); b.box('#5c6168', q.x, top + 5.2, q.z, W - .4, .4, hdp + .4, ry);
  q = at(0, hz1); b.box('#9aa0a7', q.x, top + 4.6, q.z, W - 1, .8, .3, ry);
  q = at(0, hz1 + .2); b.box('#f2c200', q.x, top + 4.1, q.z, W - 1.4, .15, .05, ry);
  for (let i = 0; i < 3; i++) { q = at(-hw + 2 + i * 1.3, hz0 + 1); b.box('#b0332a', q.x, top + .8, q.z, 1, 1.3, .7, ry); }
  // Aufzugsschacht hinten mittig
  const shZ = -hd + 2.4; q = at(0, shZ);
  b.box('#6c7179', q.x, y0 + (H + 2.4) / 2, q.z, 3, H + 2.4, 3, ry);
  for (let k = 0; k <= t.NF; k++) { const fy = k === 0 ? y0 : k === t.NF ? top + .3 : y0 + k * FH + .2; const r = at(0, shZ + 1.52); b.box('#d6dadf', r.x, fy + 1.2, r.z, 1.7, 2.4, .06, ry).box('#2ecc71', r.x, fy + 2.65, r.z, .35, .18, .07, ry); }
  const mesh = b.mesh(); scene.add(mesh);
  const gm = new T.Mesh(gl.geo(), TOWER_GLASS); gm.renderOrder = 2; scene.add(gm);
  // Kollision
  towerCollider(t, 0, 0, hw, hd, y0 - 3, y0);
  towerCollider(t, 0, -hd + .25, hw, .3, y0 - 2, top);
  for (const s of [-1, 1]) towerCollider(t, s * (hw - .25), 0, .3, hd, y0 - 2, top);
  for (const s of [-1, 1]) towerCollider(t, s * (hw - 2), hd - .25, 2, .3, y0 - 2, y0 + FH);
  towerCollider(t, 0, hd - .25, hw, .3, y0 + 4.3, top);
  for (let k = 1; k <= t.NF; k++) towerCollider(t, 0, 0, hw - .3, hd - .3, y0 + k * FH - .25, y0 + k * FH + .2 + (k === t.NF ? .1 : 0));
  towerCollider(t, 0, shZ, 1.5, 1.5, y0 - 2, top + 2.4);
  towerCollider(t, 0, hz0 + .2, hw, .3, top, top + 5);
  for (const s of [-1, 1]) towerCollider(t, s * (hw - .5), hzc, .3, hdp / 2, top, top + 5);
  t.levels = []; for (let k = 0; k <= t.NF; k++) t.levels.push(k === 0 ? y0 : k === t.NF ? top + .3 : y0 + k * FH + .2);
  t.liftL = [0, shZ + 3.2]; t.top = top; t.padL = [0, padZ];
  finishTower(t);
}
// Sky Garden (London, 20 Fenchurch Street): oben breiter als unten, ganz oben ein Garten unter Glas
function buildSkyGarden(t) {
  const b = new PB(), gl = new PB(), y0 = t.y0, FH = t.FH, NF = t.NF, W = t.W, hw = W / 2, D0 = t.D, Dt = 30;
  const dAt = k => D0 + (Dt - D0) * Math.pow(clamp(k / NF, 0, 1), 1.5);
  const at = (lx, lz) => towerLocal(t, lx, lz, _v3), ry = t.yaw, top = y0 + NF * FH;
  const rr = mulberry(strHash(t.id));
  let q = at(0, 0); b.box('#4a4d52', q.x, y0 - .15, q.z, W, .3, D0, ry);
  const hd0 = D0 / 2;
  q = at(0, -hd0 + .25); b.box('#cfd3d8', q.x, y0 + FH / 2, q.z, W, FH, .5, ry);
  for (const s of [-1, 1]) { q = at(s * (hw - .25), 0); b.box('#cfd3d8', q.x, y0 + FH / 2, q.z, .5, FH, D0, ry); q = at(s * (hw - 2.5), hd0 - .25); b.box('#cfd3d8', q.x, y0 + FH / 2, q.z, 5, FH, .5, ry); }
  q = at(0, hd0 - .25); b.box('#cfd3d8', q.x, y0 + 4.65, q.z, W - 10, .7, .5, ry);
  for (let i = -1; i <= 1; i++) { q = at(i * 6 - 3, 0); b.box('#e8e8e8', q.x, y0 + .02, q.z, .12, .02, 6, ry); }
  for (let k = 1; k <= NF; k++) {
    const y = y0 + k * FH, d = dAt(k), dPrev = dAt(k - 1), hdk = d / 2;
    q = at(0, 0); b.box('#e4e1da', q.x, y, q.z, W - .3, .45, d - .3, ry);
    for (const s of [-1, 1]) {
      q = at(0, s * (hdk - .05)); b.box('#eef1f4', q.x, y, q.z, W + .3, .5, .35, ry);
      q = at(s * (hw - .05), 0); b.box('#eef1f4', q.x, y, q.z, .35, .5, d + .3, ry);
      if (k < NF || true) {
        const band = (k === 1 ? dPrev : dAt(k - 1));
        // Glas des Bandes unter dieser Etage (k-1 .. k)
        if (k > 1) { const dd = dAt(k - 1); q = at(0, s * (dd / 2 - .1)); gl.box('#fff', q.x, y - FH / 2, q.z, W - .4, FH - .5, .12, ry); q = at(s * (hw - .1), 0); gl.box('#fff', q.x, y - FH / 2, q.z, .12, FH - .5, dd - .4, ry);
          for (let i = -7; i <= 7; i++) { q = at(i * W / 15, s * dd / 2); b.box('#d9dde2', q.x, y - FH / 2, q.z, .14, FH, .5, ry); } }
      }
    }
    if (k > 1) for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const dd = dAt(k - 1); q = at(sx * hw, sz * dd / 2); b.box('#eef1f4', q.x, y - FH / 2, q.z, .6, FH, .6, ry); }
    if (k < NF) towerDecorFloor(b, t, k, rr, k2 => dAt(k2 - 1) * .9);
  }
  // Der Garten ganz oben
  const gy = top + .25, hdt = Dt / 2;
  q = at(0, hdt + 4); b.box('#d9d4c8', q.x, top, q.z, W, .5, 8, ry);
  for (let i = 0; i < 4; i++) {
    const lz = -hdt + 2 + i * 2.6, h = 2.6 - i * .6;
    q = at(0, lz); b.box('#b9a98a', q.x, gy + h / 2, q.z, W - 2, h, 2.6, ry).box('#4f8f3a', q.x, gy + h + .1, q.z, W - 2.2, .25, 2.4, ry);
    for (let j = 0; j < 6; j++) { const r = at(-hw + 2.5 + j * (W - 5) / 5 + (rr() - .5), lz); const hh = 1.2 + rr() * 1.6; b.cyl('#5b3a22', r.x, gy + h + hh / 2, r.z, .14, hh).sph(pick(['#3f8a3a', '#56a347', '#2f6e33', '#7cbf4a'], rr), r.x, gy + h + hh + .6, r.z, .9 + rr() * .4, .8, .9 + rr() * .4); }
  }
  for (let i = 0; i < 4; i++) { q = at(-hw + 3 + i * 6, 3); b.box('#7a5a3a', q.x, gy + .45, q.z, 2, .1, .6, ry).box('#555', q.x, gy + .22, q.z, 1.8, .45, .1, ry); }
  q = at(hw - 4, 7); b.box('#2b2d31', q.x, gy + .55, q.z, 4, 1.1, 1.2, ry).box('#f4f1ea', q.x, gy + 1.15, q.z, 4.1, .1, 1.3, ry);
  // Glashaus: hinten 15 m hoch, vorne 8 m, schräges Glasdach mit Bögen
  const hB = 15, hF = 8, slope = Math.atan2(hB - hF, Dt);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 8; i++) { const z0 = -hdt + i * Dt / 8 + Dt / 16, h = hB + (hF - hB) * ((z0 + hdt) / Dt); q = at(s * (hw - .1), z0); gl.box('#fff', q.x, gy + h / 2, q.z, .12, h, Dt / 8, ry); b.box('#eef1f4', q.x, gy + h / 2, q.z + 0, .3, h, .25, ry); }
  }
  q = at(0, -hdt + .1); gl.box('#fff', q.x, gy + hB / 2, q.z, W, hB, .12, ry);
  for (const s of [-1, 1]) { q = at(s * (hw / 2 + 2.2), hdt - .1); gl.box('#fff', q.x, gy + hF / 2, q.z, hw - 4.4 + 2.2, hF, .12, ry); }
  q = at(0, hdt - .1); gl.box('#fff', q.x, gy + hF - 1.5, q.z, 4.4, 3, .12, ry);
  q = at(0, 0); gl.add(GEO.box, '#fff', q.x, gy + (hB + hF) / 2, q.z, W, .15, Math.hypot(Dt, hB - hF), slope, ry, 0);
  for (let i = -4; i <= 4; i++) { q = at(i * W / 8, 0); b.add(GEO.box, '#eef1f4', q.x, gy + (hB + hF) / 2 + .1, q.z, .25, .3, Math.hypot(Dt, hB - hF), slope, ry, 0); }
  // Heli-Terrasse vorne mit kleinem Hangar (Garage oben)
  const padZ = hdt + 4.2; q = at(-2, padZ);
  b.cyl('#2b2d31', q.x, top + .27, q.z, 3.8, .06).cyl('#f2c200', q.x, top + .29, q.z, 3.4, .06).cyl('#2b2d31', q.x, top + .31, q.z, 3.0, .06);
  for (const s of [-1, 1]) { const r = at(-2 + s * 1, padZ); b.box('#fff', r.x, top + .34, r.z, .4, .04, 2.6, ry); }
  q = at(-2, padZ); b.box('#fff', q.x, top + .34, q.z, 1.6, .04, .4, ry);
  q = at(hw - 3.2, padZ); b.box('#7b8088', q.x, top + 2.6, q.z, 5.6, 4.6, 6.5, ry).box('#2b2d31', q.x, top + 1.9, q.z + 3.26 * Math.cos(ry), 4.4, 3.4, .1, ry);
  for (const s of [-1, 1]) { q = at(0, hdt + 4 + s * 4); b.box('#c9ced6', q.x, top + 1, q.z, W, .1, .1, ry); } for (const s of [-1, 1]) { q = at(s * hw, hdt + 4); b.box('#c9ced6', q.x, top + 1, q.z, .1, .1, 8, ry); }
  // Aufzug hinten mittig (durch alle Etagen)
  const shZ = -hd0 + 2.4; q = at(0, shZ); b.box('#9aa0a7', q.x, y0 + (NF * FH) / 2, q.z, 3, NF * FH, 3, ry);
  for (let k = 0; k <= NF; k++) { const fy = k === 0 ? y0 : k === NF ? gy : y0 + k * FH + .25; const r = at(0, shZ + 1.52); b.box('#d6dadf', r.x, fy + 1.2, r.z, 1.7, 2.4, .06, ry).box('#2ecc71', r.x, fy + 2.65, r.z, .35, .18, .07, ry); }
  scene.add(b.mesh());
  const gm = new T.Mesh(gl.geo(), SG_GLASS); gm.renderOrder = 2; scene.add(gm);
  const lab = makeLabel('Sky Garden', 5, { color: '#bfefff' }); const lp = at(0, 0); lab.position.set(lp.x, top + hB + 5, lp.z); scene.add(lab);
  // Kollision
  towerCollider(t, 0, 0, hw, hd0, y0 - 3, y0);
  towerCollider(t, 0, -hd0 + .25, hw, .3, y0 - 2, y0 + FH);
  for (const s of [-1, 1]) { towerCollider(t, s * (hw - .25), 0, .3, hd0, y0 - 2, y0 + FH); towerCollider(t, s * (hw - .25), 0, .3, Dt / 2, y0 + FH, top + hB); towerCollider(t, s * (hw - 2.5), hd0 - .25, 2.5, .3, y0 - 2, y0 + FH); }
  towerCollider(t, 0, hd0 - .25, hw, .3, y0 + 4.3, y0 + FH);
  for (let k = 1; k <= NF; k++) {
    const d = dAt(k), dd = dAt(k - 1), y = y0 + k * FH;
    towerCollider(t, 0, 0, hw - .3, d / 2 - .3, y - .25, y + .25);
    if (k > 1) for (const s of [-1, 1]) towerCollider(t, 0, s * (dd / 2 - .15), hw, .3, y - FH + .25, y - .2);
  }
  towerCollider(t, 0, hdt + 4, hw, 4, top - .3, top + .25);
  towerCollider(t, 0, -hdt + .1, hw, .3, top, top + hB);
  for (const s of [-1, 1]) towerCollider(t, s * (hw / 2 + 2.2), hdt - .1, (hw - 2.2) / 2, .3, top + .2, top + hF);
  towerCollider(t, 0, shZ, 1.5, 1.5, y0 - 2, top);
  t.levels = []; for (let k = 0; k <= NF; k++) t.levels.push(k === 0 ? y0 : k === NF ? gy : y0 + k * FH + .25);
  t.liftL = [0, shZ + 3.2]; t.top = top; t.padL = [-2, padZ]; t.D = Dt; t.hdMax = hdt + 8;
  finishTower(t);
}
function finishTower(t) {
  const lp = towerLocal(t, 0, (t.sky ? t.D0 : t.D) / 2 + 3.5);
  t.front = new T.Vector3(lp.x, t.y0, lp.z);
  t.label = makeLabel(t.name + '  ¥' + t.price.toLocaleString('de-DE'), 2.2, { color: '#fff', bg: 'rgba(31,111,208,.9)', stroke: null });
  t.label.position.set(lp.x, t.y0 + 7.4, lp.z); scene.add(t.label);
  // Autos in der Garage unten
  t.cars = [];
  const kinds = t.sky ? ['super', 'sport', 'suv'] : [pick(['sedan', 'sport', 'suv'], rand), pick(['super', 'offroad', 'kei'], rand), pick(['taxi', 'sport', 'sedan'], rand)];
  kinds.forEach((kind, i) => {
    const p = towerLocal(t, (i - 1) * 4.6, 0);
    const col = pick(['#c0392b', '#f1c40f', '#ecf0f1', '#2c3e50', '#16a085', '#8e44ad', '#e67e22'], rand), m = makeCar(kind, col);
    const c = { kind, mesh: m, ai: false, parked: true, pos: new T.Vector3(p.x, t.y0 + .02, p.z), yaw: t.yaw, pitch: 0, roll: 0, type: 'car', speed: 0, tower: t, def: kind, defCol: col, slot: i };
    m.position.copy(c.pos); m.rotation.set(0, c.yaw, 0); cars.push(c); t.cars.push(c);
  });
  // Hubschrauber oben
  const hp = towerLocal(t, t.padL[0], t.padL[1]), hm = planeMesh('heli'); scene.add(hm);
  const pos = new T.Vector3(hp.x, t.top + .3 + PLANE_INFO.heli.gear, hp.z);
  const hy = t.yaw + Math.PI, hv = { type: 'plane', kind: 'heli', mesh: hm, prop: hm.userData.prop, pos, yaw: hy, pitch: 0, roll: 0, speed: 0, throttle: 0, free: true, tower: t, home: { pos: pos.clone(), yaw: hy } };
  hm.position.copy(pos); hm.rotation.set(0, hy, 0); planes.push(hv); t.heli = hv;
  towersList.push(t);
}
// Oberste Fläche unter einem Punkt (für Hubschrauber auf Dächern)
function surfaceBelow(x, z, y) {
  let g = Math.max(heightAt(x, z), 0); const l = nearColliders(x, z); if (!l) return g;
  for (const c of l) if (Math.abs(x - c.x) < c.hw && Math.abs(z - c.z) < c.hd && c.top <= y + .6 && c.top > g) g = c.top;
  return g;
}
function buildMetro(p) {
  const base = heightAt(p.x, p.z) + .05, rr = mulberry(strHash(p.name) + 3);
  const lights = new PB();
  for (const o of [-110, -66, -22, 22, 66, 110]) for (let s = -112; s <= 112; s += 13) for (const side of [-1, 1]) {
    for (const [x, z, yaw] of [[p.x + o + side * 5.2, p.z + s, 0], [p.x + s, p.z + o + side * 5.2, 1]]) {
      if (Math.abs(((yaw ? x - p.x : z - p.z) + 22) % 44) < 6) continue;
      const h = heightAt(x, z); lights.cyl('#3a3d42', x, h + 3, z, .1, 6).box('#3a3d42', x - (yaw ? 0 : side) * .7, h + 6, z - (yaw ? side : 0) * .7, yaw ? .15 : 1.4, .12, yaw ? 1.4 : .15).box('#fff4cf', x - (yaw ? 0 : side) * 1.2, h + 5.9, z - (yaw ? side : 0) * 1.2, .5, .1, .5);
    }
  }
  scene.add(lights.mesh());
  // 8 kaufbare Wolkenkratzer + Sky Garden in der Mitte
  const blocks = [[-44, -44], [0, -44], [44, -44], [-44, 0], [44, 0], [-44, 44], [0, 44], [44, 44]];
  const names = ['Sakura Tower', 'Kaito Plaza', 'Neo Spire', 'Fuji Heights', 'Ryu Tower', 'Sora Center', 'Kumo Tower', 'Hikari Hills'];
  const cols = ['#d9dde2', '#2c3e50', '#b7c3cf', '#8e6f4e', '#1f2a36', '#c4ccd6', '#5d6d7e', '#e8e2d6'];
  blocks.forEach(([bx, bz], i) => {
    const NF = 8 + ((i * 5) % 9), x = p.x + bx, z = p.z + bz;
    const y0 = Math.max(heightAt(x - 10, z - 10), heightAt(x + 10, z - 10), heightAt(x - 10, z + 10), heightAt(x + 10, z + 10)) + .08;
    buildTower({ id: 'tw' + i, name: names[i], x, z, y0, W: 20, D: 20, NF, FH: 5, yaw: bz > 0 || (bz === 0 && rr() < .5) ? 0 : Math.PI, price: 30000 + NF * 6000, color: cols[i], owned: false });
  });
  // äußerer Ring: noch mehr kaufbare Wolkenkratzer (nur wo Land ist)
  const ring = [], names2 = ['Akari Tower', 'Hoshi Heights', 'Yuki Spire', 'Kaze Plaza', 'Tsuki Tower', 'Hana Center', 'Umi View', 'Kin Tower', 'Ginza Peak', 'Midori Tower', 'Taiyo Heights', 'Kumo Spire', 'Raijin Tower', 'Kitsune Plaza', 'Sakura Peak', 'Shinobi Tower'];
  for (const bx of [-88, -44, 0, 44, 88]) for (const bz of [-88, -44, 0, 44, 88]) if (Math.max(Math.abs(bx), Math.abs(bz)) === 88) ring.push([bx, bz]);
  const cols2 = ['#d9dde2', '#2c3e50', '#b7c3cf', '#8e6f4e', '#1f2a36', '#c4ccd6', '#5d6d7e', '#e8e2d6', '#6b2737', '#1d3b2a', '#a3a7ad', '#3b3355'];
  ring.forEach(([bx, bz], i) => {
    const x = p.x + bx, z = p.z + bz, hs = [heightAt(x - 12, z - 12), heightAt(x + 12, z - 12), heightAt(x - 12, z + 12), heightAt(x + 12, z + 12)];
    if (Math.min(...hs) < 1) return;
    const NF = 7 + ((i * 7) % 12), y0 = Math.max(...hs) + .08;
    buildTower({ id: 'tw' + (8 + i), name: names2[i % names2.length], x, z, y0, W: 20, D: 20, NF, FH: 5, yaw: bz > 0 || (bz === 0 && bx > 0) ? 0 : Math.PI, price: 30000 + NF * 6000, color: cols2[i % cols2.length], owned: false });
  });
  const y0 = Math.max(heightAt(p.x - 12, p.z - 9), heightAt(p.x + 12, p.z - 9), heightAt(p.x - 12, p.z + 9), heightAt(p.x + 12, p.z + 9)) + .08;
  buildSkyGarden({ id: 'skygarden', name: 'Sky Garden', sky: true, x: p.x, z: p.z - 4, y0, W: 24, D: 16, D0: 16, NF: 14, FH: 5, yaw: 0, price: 500000, color: '#eef1f4', owned: false });
}
function towerAt(pos) {
  for (const t of towersList) {
    const [lx, lz] = towerToLocal(t, pos.x, pos.z);
    if (Math.abs(lx) < t.W / 2 && lz > -(t.D / 2) && lz < (t.hdMax || t.D / 2) && pos.y > t.y0 - 1 && pos.y < t.top + 8) return t;
  }
  return null;
}
function towerFloorOf(t, y) { let k = 0; for (let i = 0; i < t.levels.length; i++) if (y >= t.levels[i] - 1.2) k = i; return k; }
function levelName(t, k) {
  if (k === 0) return '🚗 Garage (Autos)';
  if (k === t.NF) return t.sky ? '🌳 Sky Garden & Heli-Terrasse' : '🚁 Dach-Hangar (Hubschrauber)';
  return (t.sky ? '🏢 Büro-Etage ' : '🏠 Etage ') + k;
}
function openLift(t) {
  G.liftT = t; const cur = towerFloorOf(t, P.pos.y);
  $('liftT').textContent = t.name + (t.owned ? ' – dein Turm' : '');
  $('liftB').innerHTML = (t.owned ? '' : `<p class="pnote">Der Turm gehört dir noch nicht. Du kannst ihn anschauen, aber Autos und Hubschrauber gibt es erst nach dem Kauf.</p><button class="opt buy" data-lbuy="1" ${S.yen < t.price ? 'disabled' : ''}>Kaufen für ¥${t.price.toLocaleString('de-DE')}</button>`) +
    (t.owned ? towerSetupHTML(t) : '') +
    `<div class="lfloors">${t.levels.map((y, k) => k).reverse().map(k => `<button class="opt ${k === cur ? 'on' : ''}" data-lift="${k}">${levelName(t, k)}</button>`).join('')}</div>`;
  $('liftB').querySelectorAll('[data-lift]').forEach(x => x.onclick = () => rideLift(t, +x.dataset.lift));
  const bb = $('liftB').querySelector('[data-lbuy]'); if (bb) bb.onclick = () => { buyTower(t); openLift(t); };
  wireTowerSetup(t, $('liftB'), () => openLift(t));
  openUI('lift');
}
function rideLift(t, k) {
  closeUI(); const p = towerLocal(t, t.liftL[0], t.liftL[1]);
  P.pos.set(p.x, t.levels[k] + .05, p.z); P.vel.set(0, 0, 0); P.face = t.yaw; C.yaw = t.yaw + Math.PI;
  sfx('buy'); msg('🛗 ' + levelName(t, k));
}
function buyTower(t) {
  if (t.owned) return; if (propBlock()) return; if (S.yen < t.price) { msg('Dir fehlen noch ¥' + (t.price - S.yen).toLocaleString('de-DE')); return; }
  S.yen -= t.price; ownTower(t, true); save();
}
function ownTower(t, fx) {
  t.owned = true; if (!S.towers.includes(t.id)) S.towers.push(t.id);
  scene.remove(t.label); t.label.userData.off = true;
  t.label = makeLabel('Dein Turm: ' + t.name, 2.2, { color: '#ffd23f', bg: 'rgba(20,14,26,.85)', stroke: null }); t.label.position.copy(t.front).setY(t.y0 + 7.4); scene.add(t.label);
  applyTowerSetup(t);
  if (fx) { particles.emit(_v.copy(t.front).setY(t.y0 + 4), 140, '#ffd23f', { speed: 12, size: 2, life: 1.2, up: 4 }); msg(t.name + ' gehört jetzt dir! Autos unten, Hubschrauber oben – und er bringt dir Miete.', true); }
}

/* ---------- Turm einrichten: eigene Autos in der Garage, Hubschrauber auf dem Dach ---------- */
const HELI_SKINS = { std: ['Standard Orange', '#f2a516'], police: ['Polizei Blau', '#1d4fa0'], rescue: ['Rettung Rot', '#d62828'], vip: ['VIP Schwarz', '#15171b'], army: ['Militär Grün', '#4b5a2a'], white: ['Schnee Weiß', '#eef1f4'], gold: ['Gold', '#d4af37'], pink: ['Sakura Rosa', '#e88aa8'] };
function towerSetup(t) { const a = S.twSetup || (S.twSetup = {}); return a[t.id] || (a[t.id] = { cars: [null, null, null], heli: 'std' }); }
function garageKinds() { return S.vehicles.filter(k => CAR_KINDS[k] && VEH[k] && !CAR_KINDS[k].boat && !CAR_KINDS[k].tank); }
function applyTowerSetup(t) {
  if (!t.owned || !t.cars) return;
  const su = towerSetup(t), mine = garageKinds();
  t.cars.forEach((c, i) => {
    if (P.veh === c) return;
    const v = su.cars[i] || '', norm = v.startsWith('n:') && NORM_CARS[v.slice(2)] ? v.slice(2) : null;
    const sel = !norm && v && mine.includes(v) ? v : null, kind = norm || sel || c.def, tn = sel ? (S.tune[kind] || {}) : {};
    const key = kind + '|' + (sel ? JSON.stringify(tn) : norm ? 'norm' : 'def');
    const p = towerLocal(t, (i - 1) * 4.6, 0);
    c.pos.set(p.x, t.y0 + .02, p.z); c.yaw = t.yaw; c.pitch = c.roll = 0; c.speed = 0; c.parked = true;
    if (c.setKey !== key) {
      const m = makeCar(kind, sel ? (tn.color || VEH[kind].col || '#c62f2f') : norm ? NORM_CARS[norm][1] : (c.defCol || '#c0392b'));
      if (sel) applyTune(m, kind, tn);
      m.visible = c.mesh.visible; scene.remove(c.mesh); scene.add(m); c.mesh = m; c.kind = kind; c.tuned = !!sel; c.setKey = key;
    }
    c.mesh.position.copy(c.pos); c.mesh.rotation.set(0, c.yaw, 0);
  });
  const h = t.heli; if (!h || P.veh === h) return;
  const col = (HELI_SKINS[su.heli] || HELI_SKINS.std)[1], from = h.skinMat || pmat(PLANE_INFO.heli.color), to = pmat(col);
  if (from !== to) { h.mesh.traverse(o => { if (o.material === from) o.material = to; }); h.skinMat = to; }
  h.pos.copy(h.home.pos); h.yaw = h.home.yaw; h.pitch = h.roll = 0; h.speed = h.throttle = 0;
  h.mesh.position.copy(h.pos); h.mesh.rotation.set(0, h.yaw, 0);
}
const NORM_CARS = { sedan: ['Normales Auto', '#b8bcc4'], kei: ['Kleinwagen (Kei)', '#f4f1e8'], taxi: ['Taxi', '#121214'] };
let tSlot = 0;
function tCarName(t, i) { const v = towerSetup(t).cars[i]; if (!v) return 'Standard (' + (VEH[t.cars[i].def] ? VEH[t.cars[i].def].name : t.cars[i].def) + ')'; if (v.startsWith('n:')) return NORM_CARS[v.slice(2)][0]; return VEH[v] ? VEH[v].name : v; }
function tCarCol(t, i) { const v = towerSetup(t).cars[i]; if (!v) return t.cars[i].defCol; if (v.startsWith('n:')) return NORM_CARS[v.slice(2)][1]; return (S.tune[v] || {}).color || (VEH[v] && VEH[v].col) || '#888'; }
function towerSetupHTML(t) {
  const su = towerSetup(t), mine = garageKinds(), cur = su.cars[tSlot] || '';
  const pos = ['links', 'Mitte', 'rechts'];
  const opt = (v, name, col) => `<button class="opt ${cur === v ? 'on' : ''}" data-tcar="${tSlot}|${v}">${col ? `<i style="background:${col}"></i>` : ''}${name}</button>`;
  return `<div class="tset"><h4>🚗 Garage unten</h4><p class="pnote">1. Tippe auf einen Platz &nbsp;2. Wähle das Auto, das dort stehen soll. Steht das Auto schon woanders, tauschen die beiden die Plätze.</p>
    <div class="tgar">${[0, 1, 2].map(i => `<button class="tpl ${i === tSlot ? 'on' : ''}" data-tsl="${i}"><small>Platz ${i + 1} · ${pos[i]}</small><span class="tcar" style="background:${tCarCol(t, i)}"></span><b>${esc(tCarName(t, i))}</b></button>`).join('')}</div>
    <div class="sub2">Auto für Platz ${tSlot + 1} (${pos[tSlot]})</div>
    ${mine.length ? `<div class="tchips">${mine.map(k => opt(k, VEH[k].name, (S.tune[k] || {}).color || VEH[k].col || '#888')).join('')}</div>` : '<p class="pnote">Du hast noch keine eigenen Autos. Kauf welche im Handy unter „Garage“ – dann kannst du sie hier hinstellen.</p>'}
    <div class="sub2">Normale Autos (gratis)</div><div class="tchips">${opt('', 'Standard')}${Object.entries(NORM_CARS).map(([k, [n, c]]) => opt('n:' + k, n, c)).join('')}</div>
    <h4>🚁 Hubschrauber oben</h4><div class="tchips">${Object.entries(HELI_SKINS).map(([k, [n, c]]) => `<button class="opt ${su.heli === k ? 'on' : ''}" data-theli="${k}"><i style="background:${c}"></i>${n}</button>`).join('')}</div></div>`;
}
function setTowerCar(t, i, v) {
  const cs = towerSetup(t).cars; v = v || null;
  if (v && !v.startsWith('n:')) { const j = cs.indexOf(v); if (j >= 0 && j !== i) cs[j] = cs[i]; } // gekaufte Autos gibt es nur einmal → tauschen
  cs[i] = v; applyTowerSetup(t); save();
}
function wireTowerSetup(t, root, rerender) {
  const busy = () => { if (P.veh && P.veh.tower === t) { msg('Steig zuerst aus – dann kannst du umparken.'); return true; } return false; };
  root.querySelectorAll('[data-tsl]').forEach(x => x.onclick = () => { tSlot = +x.dataset.tsl; sfx('beep'); rerender(); });
  root.querySelectorAll('[data-tcar]').forEach(x => x.onclick = () => { if (busy()) return; const [i, k] = x.dataset.tcar.split('|'); setTowerCar(t, +i, k); sfx('buy'); rerender(); });
  root.querySelectorAll('[data-theli]').forEach(x => x.onclick = () => { if (busy()) return; towerSetup(t).heli = x.dataset.theli; applyTowerSetup(t); save(); sfx('buy'); rerender(); });
}

/* ================= Militärbasis ================= */
function makeTank(color) {
  const g = new T.Group(); g.rotation.order = 'YXZ';
  const b = new PB(), c = color || '#4b5320';
  b.box(c, 0, .95, 0, 3.0, .9, 6.2).box(c, 0, 1.25, 2.9, 2.8, .4, .8, 0, -.5).box('#2b2b2b', 1.55, .6, 0, .6, 1.0, 6.6).box('#2b2b2b', -1.55, .6, 0, .6, 1.0, 6.6);
  for (const s of [-1, 1]) for (let i = -2; i <= 2; i++) b.cyl('#3b3b3b', s * 1.55, .5, i * 1.3, .42, .65, 0, 0, Math.PI / 2);
  b.box('#1e1e1e', 0, 1.42, -2.9, 2.4, .1, .3).box('#ffcc66', 1.2, 1.2, 3.12, .25, .15, .05).box('#ffcc66', -1.2, 1.2, 3.12, .25, .15, .05);
  const m = new T.Mesh(b.geo(), new T.MeshStandardMaterial({ vertexColors: true, roughness: .8, metalness: .2 })); m.castShadow = true; g.add(m);
  const tur = new T.Group(); tur.position.set(0, 1.4, -.3); g.add(tur);
  const tb = new PB(); tb.box(c, 0, .45, 0, 2.2, .9, 2.8).cyl(c, 0, .95, -.5, .45, .3).box('#2b2b2b', .6, 1.0, -.4, .3, .2, .5).cyl('#3a3f33', 0, .45, 3.0, .14, 3.6, Math.PI / 2).cyl('#2b2b2b', 0, .45, 4.8, .2, .4, Math.PI / 2);
  const tm = new T.Mesh(tb.geo(), new T.MeshStandardMaterial({ vertexColors: true, roughness: .8, metalness: .2 })); tm.castShadow = true; tur.add(tm);
  g.userData.turret = tur; g.userData.wheels = []; scene.add(g); return g;
}
function buildBase(p) {
  const y = heightAt(p.x, p.z), R = 62, rr = mulberry(strHash(p.name));
  const b = new PB(), at = (lx, lz) => [p.x + lx, heightAt(p.x + lx, p.z + lz), p.z + lz];
  // Zaun mit Tor im Norden
  for (const side of [0, 1, 2, 3]) for (let s = -R; s < R; s += 4) {
    const lx = side < 2 ? s + 2 : (side === 2 ? -R : R), lz = side < 2 ? (side === 0 ? -R : R) : s + 2;
    if (side === 0 && Math.abs(lx) < 8) continue;
    const [x, h, z] = at(lx, lz);
    b.box('#5f6368', x, h + 1.6, z, .15, 3.2, .15).box('#9aa0a6', x, h + 1.2, z, side < 2 ? 4 : .05, .05, side < 2 ? .05 : 4).box('#9aa0a6', x, h + 2.2, z, side < 2 ? 4 : .05, .05, side < 2 ? .05 : 4).box('#7b8088', x, h + 3.2, z, side < 2 ? 4 : .08, .08, side < 2 ? .08 : 4);
    addCollider({ x, z, hw: side < 2 ? 2 : .2, hd: side < 2 ? .2 : 2, top: h + 3.2 });
  }
  { const [x, h, z] = at(11, -R + 3); b.box('#d9d4c8', x, h + 1.5, z, 3, 3, 3).box('#3a3d42', x, h + 3.1, z, 3.6, .3, 3.6).box('#8fb6d6', x, h + 1.8, z - 1.52, 2, 1, .05); addCollider({ x, z, hw: 1.5, hd: 1.5, top: h + 3 }); }
  { const [x, h, z] = at(-7, -R); b.box('#d0201d', x + 3.5, h + 1.1, z, 7, .18, .18).box('#fff', x + 2, h + 1.1, z, 1, .2, .2).box('#fff', x + 5, h + 1.1, z, 1, .2, .2).box('#333', x, h + .55, z, .3, 1.1, .3); }
  const gl = makeLabel('Militärbasis', 3, { color: '#fff', bg: 'rgba(60,70,40,.92)', stroke: null }); { const [x, h, z] = at(0, -R - 1); gl.position.set(x, h + 6, z); scene.add(gl); }
  // Start- und Landebahn
  { const [x, h, z] = at(0, 40); b.box('#33363b', x, h + .06, z, 118, .1, 13); for (let i = -55; i <= 55; i += 8) b.box('#f2f2f2', x + i, h + .13, z, 4, .02, .35); for (const s of [-1, 1]) b.box('#f2f2f2', x, h + .13, z + s * 6, 118, .02, .25); }
  // Hangars (halbrund)
  const hangG = new T.CylinderGeometry(9, 9, 18, 20, 1, true, 0, Math.PI); hangG.rotateZ(Math.PI / 2); hangG.rotateY(Math.PI / 2);
  const hangM = new T.MeshStandardMaterial({ color: 0x5b6248, roughness: .8, metalness: .3, side: T.DoubleSide });
  for (const lx of [-34, -8]) { const [x, h, z] = at(lx, 10); const m = new T.Mesh(hangG, hangM); m.position.set(x, h, z); m.castShadow = true; scene.add(m); b.box('#3a3d42', x, h + .05, z, 18, .1, 18); b.box('#5b6248', x, h + 4.5, z - 9, 18, 9, .3); addCollider({ x, z: z - 9, hw: 9, hd: .3, top: h + 9 }); }
  // Kontrollturm, Kasernen, Wachtürme
  { const [x, h, z] = at(40, 18); b.box('#d9d4c8', x, h + 7, z, 5, 14, 5).box('#8fb6d6', x, h + 15.5, z, 7, 3, 7).box('#3a3d42', x, h + 17.2, z, 7.6, .4, 7.6).cyl('#c0392b', x, h + 19, z, .1, 3.2); addCollider({ x, z, hw: 3.5, hd: 3.5, top: h + 17.4 }); }
  for (let i = 0; i < 3; i++) { const [x, h, z] = at(-42, -40 + i * 13); b.box('#b5ad8f', x, h + 2, z, 22, 4, 8).box('#6b5f45', x, h + 4.3, z, 22.6, .6, 8.6); for (let k = -4; k <= 4; k++) b.box('#2c3e50', x + k * 2.3, h + 2.4, z + 4.02, 1, .9, .05); addCollider({ x, z, hw: 11, hd: 4, top: h + 4.6 }); }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const [x, h, z] = at(sx * (R - 4), sz * (R - 4)); for (const a of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) b.box('#6b5f45', x + a[0] * 1.2, h + 3, z + a[1] * 1.2, .25, 6, .25); b.box('#7a6c50', x, h + 6.6, z, 3.4, 1.2, 3.4).box('#3a3d42', x, h + 7.6, z, 4, .3, 4); }
  // Fahnenmast mit Japan-Flagge, Sandsäcke, Kisten
  { const [x, h, z] = at(0, -20); b.cyl('#cfd3d8', x, h + 6, z, .12, 12).box('#ffffff', x + 1.6, h + 11, z, 3, 2, .05).cyl('#bc002d', x + 1.6, h + 11, z + .03, .6, .02, Math.PI / 2); b.cyl('#9d978c', x, h + .1, z, 6, .2); }
  for (let i = 0; i < 14; i++) { const a = i / 14 * TAU, [x, h, z] = at(Math.sin(a) * 9, -20 + Math.cos(a) * 9); if (i % 7 === 0) continue; b.box('#a89a6a', x, h + .35, z, 1.4, .7, .7, a); }
  for (let i = 0; i < 10; i++) { const [x, h, z] = at(20 + (i % 5) * 2.2, -42 + Math.floor(i / 5) * 2.2); b.box(i % 3 ? '#4b5320' : '#6b5f45', x, h + .6, z, 1.8, 1.2, 1.8); }
  for (let i = 0; i < 3; i++) { const [x, h, z] = at(48, -44 + i * 7); b.box(['#2e5e3e', '#5b6248', '#6b5f45'][i], x, h + 1.3, z, 12, 2.6, 2.5); addCollider({ x, z, hw: 6, hd: 1.25, top: h + 2.6 }); }
  scene.add(b.mesh());
  // Radar dreht sich
  { const [x, h, z] = at(-50, 40); const mast = new PB().cyl('#8a8f96', x, h + 4, z, .3, 8); scene.add(mast.mesh()); const dish = new T.Group(); dish.position.set(x, h + 8.5, z); const dm = new PB().box('#d9dde2', 0, 0, 0, 6, 2.4, .25).box('#8a8f96', 0, 0, -.5, .4, .4, 1); const dmm = dm.mesh(); dmm.rotation.x = -.3; dish.add(dmm); scene.add(dish); spinners.push({ mesh: dish, speed: 1.2 }); }
  // Fahrzeuge der Basis: Panzer, Jeeps, Kampfjets, Hubschrauber
  const park = (kind, lx, lz, yaw, color) => { const [x, h, z] = at(lx, lz), m = makeCar(kind, color); const c = { kind, mesh: m, ai: false, parked: true, pos: new T.Vector3(x, groundAt(x, z), z), yaw, pitch: 0, roll: 0, type: 'car', speed: 0, own: false }; m.position.copy(c.pos); m.rotation.set(0, yaw, 0); cars.push(c); };
  park('panzer', -12, -40, 0, '#4b5320'); park('panzer', -4, -40, 0, '#5a5f3a'); park('panzer', 4, -40, 0, '#6b5f45');
  park('offroad', 22, -28, Math.PI / 2, '#4b5320'); park('offroad', 22, -22, Math.PI / 2, '#4b5320'); park('suv', 22, -16, Math.PI / 2, '#3d4a2c');
  const plane = (kind, lx, lz, yaw) => { const [x, h, z] = at(lx, lz), m = planeMesh(kind); scene.add(m); const pos = new T.Vector3(x, Math.max(h, 0) + PLANE_INFO[kind].gear, z); const v = { type: 'plane', kind, mesh: m, prop: m.userData.prop, pos, yaw, pitch: 0, roll: 0, speed: 0, throttle: 0, free: true, home: { pos: pos.clone(), yaw } }; m.position.copy(pos); m.rotation.set(0, yaw, 0); planes.push(v); };
  plane('fighter', -52, 36, Math.PI / 2); plane('fighter', -52, 45, Math.PI / 2); plane('fighter', -8, 10, 0);
  for (const lx of [32, 50]) { const [x, h, z] = at(lx, -10); const hp = new PB().cyl('#2b2d31', x, h + .05, z, 5, .1).cyl('#f2c200', x, h + .07, z, 4.6, .1).cyl('#2b2d31', x, h + .09, z, 4.2, .1).box('#fff', x - 1.1, h + .12, z, .45, .04, 3).box('#fff', x + 1.1, h + .12, z, .45, .04, 3).box('#fff', x, h + .12, z, 1.8, .04, .45); scene.add(hp.mesh()); plane('heli', lx, -10, 0); }
}

/* ---------- Bäume ---------- */
function buildTrees() {
  const kinds = [
    new PB().cyl('#5b3a22', 0, 1.5, 0, .22, 3, 0, 0, 0, GEO.cylL).add(GEO.cone, '#2f5a2a', 0, 4.6, 0, 1.9, 4.6, 1.9).add(GEO.cone, '#36662e', 0, 6.6, 0, 1.4, 3.4, 1.4).geo(),
    new PB().cyl('#6b4a2e', 0, 1.4, 0, .25, 2.8, 0, 0, 0, GEO.cylL).sph('#4a7f35', 0, 4.2, 0, 2.2, 1.9, 2.2, GEO.ico).sph('#55903c', .9, 4.9, .5, 1.4, 1.2, 1.4, GEO.ico).geo(),
    new PB().cyl('#5a3d33', 0, 1.3, 0, .2, 2.6, 0, 0, 0, GEO.cylL).sph('#f4b6cc', 0, 3.8, 0, 2, 1.6, 2, GEO.ico).sph('#f9cddb', .8, 4.4, -.4, 1.3, 1.1, 1.3, GEO.ico).geo(),
  ];
  const max = [isTouch ? 7000 : 11000, isTouch ? 3500 : 6000, 900];
  const mats = kinds.map(g => new T.InstancedMesh(g, VCOL, max[kinds.indexOf(g)]));
  const cnt = [0, 0, 0], col = new T.Color();
  const tryPlace = (k, x, z, h) => {
    if (cnt[k] >= max[k]) return;
    const s = .75 + rand() * .7;
    _m4.compose(_v.set(x, h - .3, z), _q.setFromAxisAngle(_v2.set(0, 1, 0), rand() * TAU), _s.set(s, s * (.85 + rand() * .4), s));
    mats[k].setMatrixAt(cnt[k], _m4);
    col.setHSL(0, 0, .85 + rand() * .3); mats[k].setColorAt(cnt[k], col);
    cnt[k]++;
  };
  for (let a = 0; a < 140000; a++) {
    const x = (rand() - .5) * W, z = (rand() - .5) * W;
    const h = heightAt(x, z); if (h < 3 || h > 92) continue;
    const f = fbm(x * .006, z * .006, 3);
    if (f < .47 && rand() > .08) continue;
    if (Math.abs(heightAt(x + 3, z) - h) > 2.6 || Math.abs(heightAt(x, z + 3) - h) > 2.6) continue;
    if (onRoad(x, z) || inReserved(x, z, 6) || nearPlace(x, z, 10) || nearColliders(x, z) || islandAt(x, z, 15)) continue;
    tryPlace(h > 40 || z < -900 || rand() < .45 ? 0 : 1, x, z, h);
  }
  // Kirschbäume um Tempel & Orte
  for (const t of temples.concat(plots)) for (let i = 0; i < 14; i++) {
    const a = rand() * TAU, d = 26 + rand() * 16, x = t.x + Math.sin(a) * d, z = t.z + Math.cos(a) * d, h = heightAt(x, z);
    if (h > 1 && !onRoad(x, z) && !inReserved(x, z, 2) && !overlapsCollider(x, z, 1, 1, 1)) tryPlace(2, x, z, h);
  }
  mats.forEach((m, i) => { m.count = cnt[i]; m.castShadow = true; m.receiveShadow = true; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; m.computeBoundingSphere && m.computeBoundingSphere(); scene.add(m); });
}
function buildScenery() {
  // Strommasten mit Leitungen entlang der Straßen
  const poleG = new PB().cyl('#8d8a84', 0, 4.5, 0, .14, 9, 0, 0, 0, GEO.cylL).box('#6b6860', 0, 8.4, 0, 2.2, .12, .12).box('#6b6860', 0, 7.6, 0, 1.6, .1, .1).cyl('#3a3a3a', .55, 8.0, 0, .18, .4, 0, 0, 0, GEO.cylL).geo();
  const poles = [], wires = [];
  for (const r of roads) {
    let prev = null;
    for (let s2 = 10; s2 < r.len - 10; s2 += 34) {
      roadPoint(r, s2, _v); roadPoint(r, s2 + 2, _v2);
      const dx = _v2.x - _v.x, dz = _v2.z - _v.z, l = Math.hypot(dx, dz) || 1, x = _v.x - dz / l * 6, z = _v.z + dx / l * 6;
      const h = heightAt(x, z); if (h < .5 || overlapsCollider(x, z, .4, .4, .3)) { prev = null; continue; }
      const yaw = Math.atan2(dx, dz) + Math.PI / 2; poles.push([x, h, z, yaw]);
      const tops = [-1, -.4, .4, 1].map(o => new T.Vector3(x + Math.sin(yaw) * o, h + 8.35, z + Math.cos(yaw) * o));
      if (prev) for (let k = 0; k < 4; k++) { const a = prev[k], b = tops[k]; for (let q = 0; q < 4; q++) { const t0 = q / 4, t1 = (q + 1) / 4, sag = t => Math.sin(t * Math.PI) * .8; wires.push(a.x + (b.x - a.x) * t0, a.y + (b.y - a.y) * t0 - sag(t0), a.z + (b.z - a.z) * t0, a.x + (b.x - a.x) * t1, a.y + (b.y - a.y) * t1 - sag(t1), a.z + (b.z - a.z) * t1); } }
      prev = tops;
    }
  }
  const pm = new T.InstancedMesh(poleG, VCOL, poles.length);
  poles.forEach(([x, y, z, yaw], i) => { _m4.compose(_v.set(x, y - .2, z), _q.setFromAxisAngle(_v2.set(0, 1, 0), yaw), _s.set(1, 1, 1)); pm.setMatrixAt(i, _m4); });
  pm.castShadow = true; scene.add(pm);
  const wg = new T.BufferGeometry(); wg.setAttribute('position', new T.Float32BufferAttribute(wires, 3));
  scene.add(new T.LineSegments(wg, new T.LineBasicMaterial({ color: 0x2a2a2a })));
  // Reisfelder bei Dörfern & auf dem Land
  const paddy = new T.InstancedMesh(new PB().box('#ffffff', 0, 0, 0, 1, 1, 1).geo(), new T.MeshStandardMaterial({ vertexColors: true, roughness: .35, metalness: .1 }), 1400);
  const dyke = new PB();
  let np = 0; const col = new T.Color();
  const tryPaddy = (x, z) => {
    if (np >= 1400) return;
    const w = 12 + rand() * 8, d = 9 + rand() * 6, h = heightAt(x, z);
    if (h < 2.3 || h > 26) return;
    const hs = [heightAt(x - w / 2, z - d / 2), heightAt(x + w / 2, z - d / 2), heightAt(x - w / 2, z + d / 2), heightAt(x + w / 2, z + d / 2)];
    if (Math.max(...hs) - Math.min(...hs) > 1.6 || onRoad(x, z) || onRoad(x + w / 2, z + d / 2) || onRoad(x - w / 2, z - d / 2) || onRoad(x + w / 2, z - d / 2) || onRoad(x - w / 2, z + d / 2) || inReserved(x, z, 12) || overlapsCollider(x, z, w / 2, d / 2, 1)) return;
    const y = Math.max(...hs) + .08;
    _m4.compose(_v.set(x, y - .25, z), _q.identity(), _s.set(w, .5, d)); paddy.setMatrixAt(np, _m4);
    col.setHSL(.2 + rand() * .08, .45 + rand() * .2, .32 + rand() * .14); if (rand() < .3) col.setHSL(.55, .25, .42); paddy.setColorAt(np, col); np++;
    addCollider({ x, z, hw: w / 2, hd: d / 2, top: y });
    dyke.box('#7a6a4a', x, y - .1, z - d / 2, w + .5, .35, .5).box('#7a6a4a', x, y - .1, z + d / 2, w + .5, .35, .5).box('#7a6a4a', x - w / 2, y - .1, z, .5, .35, d).box('#7a6a4a', x + w / 2, y - .1, z, .5, .35, d);
  };
  for (const p of places) if (p.type === 'village' || p.type === 'temple') for (let k = 0; k < 40; k++) { const a = rand() * TAU, d = p.size + 12 + rand() * 90; tryPaddy(p.x + Math.sin(a) * d, p.z + Math.cos(a) * d); }
  for (let k = 0; k < 900; k++) { const r = pick(roads); roadPoint(r, rand() * r.len, _v3); const a = rand() * TAU, d = 16 + rand() * 50; tryPaddy(_v3.x + Math.sin(a) * d, _v3.z + Math.cos(a) * d); }
  paddy.count = np; paddy.receiveShadow = true; paddy.instanceMatrix.needsUpdate = true; if (paddy.instanceColor) paddy.instanceColor.needsUpdate = true; scene.add(paddy);
  if (dyke.parts.length) { const dm = dyke.mesh(VCOL, false); scene.add(dm); }
  // Felsen & Büsche
  const rock = new T.InstancedMesh(new T.IcosahedronGeometry(1, 0), new T.MeshStandardMaterial({ color: 0x8a8378, roughness: .95, flatShading: true }), 3500);
  const bush = new T.InstancedMesh(new T.IcosahedronGeometry(1, 1), new T.MeshStandardMaterial({ color: 0x3f6a2a, roughness: 1, flatShading: true }), 5000);
  let nr = 0, nb = 0;
  for (let a = 0; a < 90000 && (nr < 3500 || nb < 5000); a++) {
    const x = (rand() - .5) * W, z = (rand() - .5) * W, h = heightAt(x, z);
    if (h < 1.5 || onRoad(x, z) || nearColliders(x, z)) continue;
    const bi = islandAt(x, z, 10); if (bi && (bi.type === 'snow' || bi.type === 'desert' || bi.type === 'volcano' || bi.type === 'race')) continue;
    const slope = Math.abs(heightAt(x + 2, z) - h) + Math.abs(heightAt(x, z + 2) - h);
    if ((h > 35 || slope > 2.2 || h < 2.4) && nr < 3500 && rand() < .5) {
      const s2 = .5 + rand() * rand() * 4; _m4.compose(_v.set(x, h + s2 * .2, z), _q.setFromEuler(_e.set(rand() * 3, rand() * 3, rand() * 3)), _s.set(s2 * (1 + rand()), s2 * (.5 + rand() * .5), s2 * (1 + rand()))); rock.setMatrixAt(nr++, _m4);
    } else if (h > 2.6 && h < 60 && nb < 5000 && fbm(x * .006, z * .006, 3) > .42) {
      const s2 = .6 + rand() * 1.1; _m4.compose(_v.set(x, h + s2 * .3, z), _q.setFromAxisAngle(_v2.set(0, 1, 0), rand() * 6), _s.set(s2 * 1.3, s2 * .8, s2 * 1.2)); bush.setMatrixAt(nb, _m4);
      col.setHSL(.24 + rand() * .07, .45, .22 + rand() * .12); bush.setColorAt(nb++, col);
    }
  }
  rock.count = nr; bush.count = nb; rock.castShadow = bush.castShadow = true; rock.receiveShadow = bush.receiveShadow = true;
  rock.instanceMatrix.needsUpdate = bush.instanceMatrix.needsUpdate = true; if (bush.instanceColor) bush.instanceColor.needsUpdate = true;
  scene.add(rock, bush);
}
function nearPlace(x, z, pad) { for (const p of places) if ((p.x - x) ** 2 + (p.z - z) ** 2 < (p.size + pad) ** 2) return true; return false; }

let cloudMat = null;
function buildClouds() {
  const b = new PB();
  for (let i = 0; i < 90; i++) {
    const x = (rand() - .5) * W * 1.1, z = (rand() - .5) * W * 1.1, y = 190 + rand() * 90, s = 14 + rand() * 22;
    for (let k = 0; k < 5; k++) b.sph('#ffffff', x + (rand() - .5) * s * 2.2, y + rand() * s * .3, z + (rand() - .5) * s * 1.2, s * (.6 + rand() * .5), s * (.35 + rand() * .2), s * (.6 + rand() * .4), GEO.sphL);
  }
  const m = new T.Mesh(b.geo(), new T.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: .92, emissive: 0x9aa6b2 }));
  scene.add(m); cloudMat = m.material;
}

/* ================= Partikel ================= */
const PMAX = 5000;
const particles = (() => {
  const g = new T.BufferGeometry();
  const pos = new Float32Array(PMAX * 3), col = new Float32Array(PMAX * 3), size = new Float32Array(PMAX), alpha = new Float32Array(PMAX);
  g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('pcolor', new T.BufferAttribute(col, 3));
  g.setAttribute('psize', new T.BufferAttribute(size, 1)); g.setAttribute('palpha', new T.BufferAttribute(alpha, 1));
  const mat = new T.ShaderMaterial({
    uniforms: { pr: { value: renderer.getPixelRatio() } }, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
    vertexShader: 'attribute vec3 pcolor;attribute float psize;attribute float palpha;uniform float pr;varying vec3 vC;varying float vA;void main(){vC=pcolor;vA=palpha;vec4 mv=modelViewMatrix*vec4(position,1.);gl_PointSize=psize*pr*(420./max(-mv.z,.1));gl_Position=projectionMatrix*mv;}',
    fragmentShader: 'varying vec3 vC;varying float vA;void main(){float d=length(gl_PointCoord-.5);if(d>.5)discard;gl_FragColor=vec4(vC,vA*(1.-d*2.));}'
  });
  const pts = new T.Points(g, mat); pts.frustumCulled = false; scene.add(pts);
  const vel = new Float32Array(PMAX * 3), life = new Float32Array(PMAX), maxLife = new Float32Array(PMAX), grav = new Float32Array(PMAX), size0 = new Float32Array(PMAX);
  let head = 0; const c = new T.Color();
  return {
    emit(p, n, color, { speed = 6, size: sz = 1, life: lf = .8, grav: gr = 0, spread = 1, up = 0, dir = null } = {}) {
      c.set(color).convertLinearToSRGB();
      for (let k = 0; k < n; k++) {
        const i = head; head = (head + 1) % PMAX;
        pos[i * 3] = p.x + (rand() - .5) * spread; pos[i * 3 + 1] = p.y + (rand() - .5) * spread; pos[i * 3 + 2] = p.z + (rand() - .5) * spread;
        let vx = rand() - .5, vy = rand() - .5, vz = rand() - .5; const l = Math.hypot(vx, vy, vz) || 1; const sp = speed * (.4 + rand() * .6);
        vx = vx / l * sp; vy = vy / l * sp + up; vz = vz / l * sp;
        if (dir) { vx += dir.x; vy += dir.y; vz += dir.z; }
        vel[i * 3] = vx; vel[i * 3 + 1] = vy; vel[i * 3 + 2] = vz;
        col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
        life[i] = maxLife[i] = lf * (.6 + rand() * .6); grav[i] = gr; size0[i] = sz * (.6 + rand() * .7);
      }
    },
    update(dt) {
      for (let i = 0; i < PMAX; i++) {
        if (life[i] <= 0) { if (alpha[i]) { alpha[i] = 0; size[i] = 0; } continue; }
        life[i] -= dt; const t = Math.max(life[i], 0) / maxLife[i];
        vel[i * 3 + 1] -= grav[i] * dt;
        pos[i * 3] += vel[i * 3] * dt; pos[i * 3 + 1] += vel[i * 3 + 1] * dt; pos[i * 3 + 2] += vel[i * 3 + 2] * dt;
        alpha[i] = t; size[i] = size0[i] * (.4 + .6 * t);
      }
      g.attributes.position.needsUpdate = g.attributes.pcolor.needsUpdate = g.attributes.psize.needsUpdate = g.attributes.palpha.needsUpdate = true;
    }
  };
})();

/* ================= Balken über Köpfen ================= */
const barBgMat = new T.MeshBasicMaterial({ color: 0x111111, depthTest: true });
const barFg = new T.PlaneGeometry(1, 1); barFg.translate(.5, 0, 0);
function makeBar(w, color) {
  const g = new T.Group();
  const bg = new T.Mesh(GEO.plane, barBgMat); bg.scale.set(w + .2, w * .1 + .15, 1); g.add(bg);
  const fg = new T.Mesh(barFg, new T.MeshBasicMaterial({ color })); fg.scale.set(w, w * .1, 1); fg.position.set(-w / 2, 0, .01); g.add(fg);
  g.userData = { fg, w }; g.visible = false; return g;
}
function setBar(b, r) { b.userData.fg.scale.x = Math.max(.001, b.userData.w * r); b.visible = r < .999 && r > 0; }

/* ================= Charaktere ================= */
const NAMES = ['Kaito', 'Haruto', 'Yuki', 'Sakura', 'Ren', 'Aoi', 'Hina', 'Sora', 'Riku', 'Mei', 'Daichi', 'Akira', 'Rin', 'Kenta', 'Natsuki', 'Takumi', 'Emi', 'Shiro', 'Kuro', 'Hikari',
  'Yamato', 'Ayame', 'Kazuki', 'Mio', 'Ryo', 'Tsubasa', 'Kaede', 'Jin', 'Hana', 'Shun', 'Nanami', 'Raiden', 'Kohana', 'Itsuki', 'Yume', 'Hayate', 'Suzu', 'Genji', 'Momo', 'Tatsuya',
  'Chiyo', 'Kotaro', 'Airi', 'Masaru', 'Tomoe', 'Hiro', 'Ume', 'Isamu', 'Kiyomi', 'Zen'];
const FEM = new Set(['Sakura', 'Aoi', 'Hina', 'Mei', 'Rin', 'Natsuki', 'Emi', 'Hikari', 'Ayame', 'Mio', 'Kaede', 'Hana', 'Nanami', 'Kohana', 'Yume', 'Suzu', 'Momo', 'Chiyo', 'Airi', 'Tomoe', 'Ume', 'Kiyomi', 'Yuki']);
const ROLES = [['Samurai', 'hakama'], ['Ninja', 'ninja'], ['Feuermagier', 'robe'], ['Eismagier', 'robe'], ['Schüler', 'school'], ['Straßenkämpfer', 'hoodie'], ['Mönch', 'robe'], ['Detektiv', 'coat'],
  ['Pilot', 'jacket'], ['Tempelhüter', 'miko'], ['Schwertkämpfer', 'coat'], ['Geisterjäger', 'coat'], ['Sturmläufer', 'jacket'], ['Kapitän', 'uniform'], ['Drachenritter', 'armor'], ['Hacker', 'hoodie'],
  ['Idol', 'idol'], ['Bogenschütze', 'hakama'], ['Ronin', 'hakama'], ['Agent', 'suit'], ['Rocker', 'jacket'], ['Blitzmagier', 'robe']];
const FEM_ROLE = { Samurai: 'Samurai', Ninja: 'Ninja', Feuermagier: 'Feuermagierin', Eismagier: 'Eismagierin', Schüler: 'Schülerin', Straßenkämpfer: 'Straßenkämpferin', Mönch: 'Nonne', Detektiv: 'Detektivin', Pilot: 'Pilotin', Tempelhüter: 'Tempelhüterin', Schwertkämpfer: 'Schwertkämpferin', Geisterjäger: 'Geisterjägerin', Sturmläufer: 'Sturmläuferin', Kapitän: 'Kapitänin', Drachenritter: 'Drachenritterin', Hacker: 'Hackerin', Idol: 'Idol', Bogenschütze: 'Bogenschützin', Ronin: 'Ronin', Agent: 'Agentin', Rocker: 'Rockerin', Blitzmagier: 'Blitzmagierin' };
const HAIRC = ['#141011', '#2b1b12', '#5a3a22', '#8b5a2b', '#d9b26a', '#ece4d4', '#b9302a', '#2d5fb3', '#7a3fb0', '#e27aa8', '#2f8f5b', '#f4f4f4', '#ff8a2a', '#1d1d3a', '#6ad1e3'];
const SKINS = ['#f7d9c2', '#f1c7a8', '#e8b892', '#d9a07a', '#c08159', '#8f5b3c'];
const EYES = ['#3a2416', '#1f4fa0', '#2f8a4a', '#8a2a2a', '#7a3fb0', '#d39a1a', '#222'];
const CLOTH = ['#1b1b1f', '#f2f2f2', '#c62f2f', '#1f4e9c', '#2f7a43', '#6e3c99', '#e0a020', '#e86aa0', '#2fa6b5', '#5a5a64', '#8b5a2b', '#14284f', '#ff7a1a', '#3b3b44'];
const HAIR_M = ['swept', 'spiky', 'spiky', 'buzz', 'mohawk', 'ponytail', 'long', 'swept', 'messy'];
const HAIR_F = ['long', 'ponytail', 'twintails', 'bob', 'bun', 'long', 'bob', 'messy'];
const DESCS = { suit: 'Elegant und gefährlich – immer im Einsatz.', ninja: 'Lautlos, schnell und tödlich im Schatten.', robe: 'Meister alter Zauberkunst.', school: 'Nach der Schule wird Japan gerettet.', hoodie: 'Kämpft mit Fäusten und Herz.', coat: 'Ein langer Mantel und ein klarer Blick.', jacket: 'Immer unterwegs, immer schnell.', miko: 'Hütet die heiligen Tempel Japans.', uniform: 'Führt mit Ehre und Disziplin.', armor: 'Gepanzert wie ein Drache.', idol: 'Ein Star mit geheimer Kraft.', hakama: 'Ehre, Schwert und Disziplin.' };
// Eigene Manga-Reihen (inspiriert von Anime-Genres, keine echten Serien)
const PACKS = [
  { id: 'sturmwolf', title: 'STURMWOLF', sub: 'Die Piraten-Saga', genre: 'Piraten-Abenteuer', emo: '🏴‍☠️', c1: '#c62f2f', c2: '#f2c14e', ink: '#2a0d0d', price: 24000,
    car: { base: 'sport', col: '#c62f2f', name: 'Sturmwolf-Flitzer' }, plane: { base: 'stunt', col: '#c62f2f', name: 'Sturmwolf-Doppeldecker' }, boat: { base: 'kitsune', col: '#c79a3a', name: 'Sturmwolf-Schiff' } },
  { id: 'fluch', title: 'FLUCH-AKADEMIE', sub: 'Band 1: Das Siegel', genre: 'Fluchmagie', emo: '🌀', c1: '#2a1f5c', c2: '#9b5cff', ink: '#0d0a1f', price: 30000,
    car: { base: 'super', col: '#3a1f7a', name: 'Fluch-Bolide' }, plane: { base: 'fighter', col: '#2a1f5c', name: 'Bann-Jet' }, boat: { base: 'boat', col: '#5a2fb0', name: 'Siegel-Speedboot' } },
  { id: 'shinobi', title: 'SCHATTEN-SHINOBI', sub: 'Der lautlose Pfad', genre: 'Ninja', emo: '🥷', c1: '#1d3a2a', c2: '#9ad0a8', ink: '#08140d', price: 22000,
    car: { base: 'moto', col: '#1d3a2a', name: 'Schatten-Bike' }, plane: { base: 'jet', col: '#1d3a2a', name: 'Nebel-Jet' }, boat: { base: 'jetski', col: '#2f6a4a', name: 'Shinobi-Jetski' } },
  { id: 'mond', title: 'MONDKLINGE', sub: 'Jäger der Oni', genre: 'Samurai gegen Dämonen', emo: '🌙', c1: '#0f4a5a', c2: '#7fe0e0', ink: '#04161c', price: 28000,
    car: { base: 'gt3rs', col: '#0f4a5a', name: 'Mondklingen-Racer' }, plane: { base: 'prop', col: '#0f6a7a', name: 'Mondsichel-Flieger' }, boat: { base: 'wasen', col: '#2a6a7a', name: 'Oni-Jäger-Boot' } },
  { id: 'mecha', title: 'MECHA-STURM ZERO', sub: 'Pilot Nr. 07', genre: 'Roboter', emo: '🤖', c1: '#f2f4f6', c2: '#1f4e9c', ink: '#0a1a33', price: 40000,
    car: { base: 'super', col: '#f2f4f6', name: 'Zero-Prototyp' }, plane: { base: 'fighter', col: '#1f4e9c', name: 'Zero-Abfangjäger' }, boat: { base: 'yacht', col: '#1f4e9c', name: 'Zero-Mutterschiff' } },
  { id: 'geist', title: 'GEISTERJÄGER 7', sub: 'Die Nacht der Laternen', genre: 'Geister & Yōkai', emo: '👻', c1: '#1a1a1f', c2: '#6aff8a', ink: '#050507', price: 20000,
    car: { base: 'offroad', col: '#1f2a1f', name: 'Geister-Jeep' }, plane: { base: 'prop', col: '#2a3a2a', name: 'Laternen-Flieger' }, boat: { base: 'fischer', col: '#1f2f1f', name: 'Nebel-Kutter' } },
  { id: 'idol', title: 'STERNEN-IDOL', sub: 'Live auf der Bühne!', genre: 'Idol & Magie', emo: '⭐', c1: '#ff6aa8', c2: '#ffe14a', ink: '#3a0a22', price: 26000,
    car: { base: 'sport', col: '#ff6aa8', name: 'Glitzer-Cabrio' }, plane: { base: 'jet', col: '#ff6aa8', name: 'Tournee-Jet' }, boat: { base: 'jetski', col: '#ff9ad0', name: 'Sternchen-Jetski' } },
  { id: 'faust', title: 'DRACHENFAUST', sub: 'Turnier der Fäuste', genre: 'Kampfkunst', emo: '🐉', c1: '#b0201a', c2: '#ff9a2a', ink: '#1f0604', price: 34000,
    car: { base: 'super', col: '#b0201a', name: 'Drachen-Rennwagen' }, plane: { base: 'stunt', col: '#ff7a1a', name: 'Feuerdrachen-Flieger' }, boat: { base: 'boat', col: '#b0201a', name: 'Drachen-Speedboot' } },
];
const PACK_SKINS = {
  sturmwolf: { name: 'Kapitän Kaze', f: 0, skin: '#e8b892', hair: 'messy', hairC: '#1a1010', eye: '#3a2416', outfit: 'pirate', top: '#c62f2f', bottom: '#2a3a5a', shoe: '#3a2a1a', acc1: '#f2c14e', shirt: '#f2f2f2', extras: ['tricorn', 'sword'], stats: [5, 5, 3], desc: 'Kapitän der Sturmwolf-Bande. Will der freieste Pirat Japans werden.' },
  fluch: { name: 'Yami Kurose', f: 0, skin: '#f1c7a8', hair: 'spiky', hairC: '#e8e8f0', eye: '#4fc3ff', outfit: 'sorcerer', top: '#0f0f1a', bottom: '#0f0f1a', shoe: '#111', acc1: '#9b5cff', shirt: '#222', extras: ['aura'], glow: '#9b5cff', stats: [5, 4, 5], desc: 'Stärkster Schüler der Fluch-Akademie. Seine Aura ist violett.' },
  shinobi: { name: 'Kage Midori', f: 1, skin: '#f7d9c2', hair: 'ponytail', hairC: '#1d1d1d', eye: '#2f8a4a', outfit: 'ninja', top: '#1d3a2a', bottom: '#1d3a2a', shoe: '#111', acc1: '#9ad0a8', shirt: '#222', extras: ['scarf', 'headband'], stats: [5, 3, 4], desc: 'Die lautloseste Ninja des Schattenclans.' },
  mond: { name: 'Tsuki Hayato', f: 0, skin: '#f1c7a8', hair: 'long', hairC: '#0f2a3a', eye: '#7fe0e0', outfit: 'hakama', top: '#0f4a5a', bottom: '#1a1a22', shoe: '#111', acc1: '#7fe0e0', shirt: '#f2f2f2', extras: ['sword', 'cape'], stats: [4, 5, 4], desc: 'Jagt Oni mit seiner leuchtenden Mondklinge.' },
  mecha: { name: 'Pilotin Rei-07', f: 1, skin: '#f7d9c2', hair: 'bob', hairC: '#3a6ea5', eye: '#c62f2f', outfit: 'uniform', top: '#f2f4f6', bottom: '#1f4e9c', shoe: '#c62f2f', acc1: '#c62f2f', shirt: '#1f4e9c', extras: ['stripes'], stats: [4, 4, 5], desc: 'Steuert den Riesenroboter Zero im Kampf um Neo-Tokio.' },
  geist: { name: 'Hotaru Yoru', f: 1, skin: '#f7d9c2', hair: 'twintails', hairC: '#2a2a2a', eye: '#6aff8a', outfit: 'school', top: '#1a1a1f', bottom: '#1a1a1f', shoe: '#111', acc1: '#6aff8a', shirt: '#f2f2f2', extras: ['aura'], glow: '#6aff8a', stats: [3, 3, 5], desc: 'Sieht Geister und bringt sie mit grünem Licht zur Ruhe.' },
  idol: { name: 'Hoshi Mirai', f: 1, skin: '#f7d9c2', hair: 'twintails', hairC: '#ff9ad0', eye: '#ffb02a', outfit: 'idol', top: '#ff6aa8', bottom: '#ffffff', shoe: '#ff6aa8', acc1: '#ffe14a', shirt: '#ffffff', extras: ['earrings'], stats: [4, 2, 5], desc: 'Japans größter Idol-Star – mit Sternenmagie.' },
  faust: { name: 'Ryuken Goro', f: 0, skin: '#c08159', hair: 'spiky', hairC: '#1a1010', eye: '#3a2416', outfit: 'hakama', top: '#b0201a', bottom: '#1a1a22', shoe: '#111', acc1: '#ff9a2a', shirt: '#b0201a', extras: ['headband', 'aura'], glow: '#ff7a1a', stats: [4, 5, 3], desc: 'Gewinner von hundert Turnieren. Seine Fäuste brennen.' },
};
const CHARS = (() => {
  const list = [{ name: 'Kaito', role: 'Der Agent', f: 0, skin: '#f1c7a8', hair: 'swept', hairC: '#3a2417', eye: '#4a2c1a', outfit: 'suit', top: '#141416', bottom: '#141416', shoe: '#0a0a0a', acc1: '#0b0b0d', shirt: '#f6f6f6', extras: [], stats: [4, 4, 4], desc: 'Schwarzer Anzug, schwarze Krawatte, braune Haare. Kühler Kopf in jeder Lage. Startet mit 500 Yen extra.' }];
  const r = mulberry(4242);
  for (let i = 1; i < 50; i++) {
    const name = NAMES[i], f = FEM.has(name) ? 1 : 0;
    const [role0, outfit] = ROLES[(i * 7 + Math.floor(r() * 3)) % ROLES.length];
    const role = f ? FEM_ROLE[role0] : role0;
    let top = pick(CLOTH, r), bottom = pick(CLOTH, r), shirt = '#f2f2f2', acc1 = pick(CLOTH, r);
    if (outfit === 'ninja') { top = pick(['#1a1a22', '#24203a', '#3a1414', '#1d2a1d'], r); bottom = top; acc1 = pick(['#c62f2f', '#1f4e9c', '#e0a020'], r); }
    if (outfit === 'school') { top = f ? '#14284f' : '#15151c'; bottom = f ? '#1b2f5c' : '#15151c'; acc1 = '#c62f2f'; }
    if (outfit === 'miko') { top = '#f6f4ef'; bottom = '#c22a2a'; }
    if (outfit === 'uniform') { top = '#f1f1f1'; bottom = '#f1f1f1'; acc1 = '#d4a017'; }
    if (outfit === 'armor') { top = pick(['#6b7380', '#7a2a2a', '#2a3f6b', '#3a3a3a'], r); acc1 = '#c9a227'; }
    if (outfit === 'suit') { top = pick(['#1a1a1d', '#2b2f3a', '#f1f1f1'], r); bottom = top; acc1 = pick(['#c62f2f', '#1f4e9c', '#111'], r); }
    const extras = [];
    if (r() < .18) extras.push('glasses');
    if (r() < .22 && outfit !== 'ninja') extras.push('headband');
    if (r() < .2) extras.push('scarf');
    if (['Samurai', 'Schwertkämpfer', 'Ronin', 'Ninja', 'Drachenritter'].includes(role0) || r() < .1) extras.push('sword');
    if (outfit === 'uniform') extras.push('cap');
    const stats = [2 + Math.floor(r() * 4), 2 + Math.floor(r() * 4), 2 + Math.floor(r() * 4)];
    if (/magier/i.test(role0)) stats[2] = 5;
    if (/Ninja|Sturm/.test(role0)) stats[0] = 5;
    if (/Samurai|Straßen|Drachen/.test(role0)) stats[1] = 5;
    list.push({ name, role, f, skin: pick(SKINS, r), hair: pick(f ? HAIR_F : HAIR_M, r), hairC: pick(HAIRC, r), eye: pick(EYES, r), outfit, top, bottom, shoe: pick(['#1a1a1a', '#f2f2f2', '#5a3a22', '#c62f2f'], r), acc1, shirt, extras, stats, desc: DESCS[outfit] });
  }
  // Spezial-Skins
  list.splice(1, 0,
    { name: 'Avocado3seb', role: 'Spezial-Skin · Grüner Schatten', f: 0, skin: '#2a2a33', hair: 'buzz', hairC: '#0a0a0e', eye: '#3dff6b', glow: '#3dff6b', outfit: 'hoodie', top: '#0d0d12', bottom: '#14141c', shoe: '#0a0a0a', acc1: '#3dff6b', shirt: '#3dff6b', extras: ['hood', 'stripes', 'aura'], stats: [5, 5, 4], desc: 'Schattenwesen mit Kapuze, grün leuchtenden Augen, grünen Neonstreifen und grüner Aura.' },
    { name: 'entety_2806', role: 'Spezial-Skin · Schattenwesen', f: 0, skin: '#2a2a33', hair: 'buzz', hairC: '#0a0a0e', eye: '#4ff6ff', glow: '#4ff6ff', outfit: 'hoodie', top: '#0d0d12', bottom: '#14141c', shoe: '#0a0a0a', acc1: '#4ff6ff', shirt: '#4ff6ff', extras: ['hood', 'stripes', 'aura'], stats: [5, 4, 5], desc: 'Niemand weiß, wer unter der Kapuze steckt. Leuchtende Augen, Neonstreifen und eine dunkle Aura.' },
    { name: 'Goldschatten', role: 'Spezial-Skin · Goldener Schatten', f: 0, skin: '#2a2a33', hair: 'buzz', hairC: '#0a0a0e', eye: '#ffd23f', glow: '#ffd23f', outfit: 'hoodie', top: '#0d0d12', bottom: '#14141c', shoe: '#0a0a0a', acc1: '#ffc61a', shirt: '#ffc61a', extras: ['hood', 'stripes', 'aura'], stats: [5, 5, 5], desc: 'Der seltenste Schatten: goldene Augen, goldene Streifen und eine goldene Aura.' });
  // Neue eigene Anime-Charaktere in drei Gruppen
  list.push(
    { name: 'Kurogane', role: 'Fluch-Akademie · Fluchmagier', f: 0, skin: '#f1c7a8', hair: 'messy', hairC: '#1d1d3a', eye: '#c62f2f', outfit: 'sorcerer', top: '#151a2e', bottom: '#151a2e', shoe: '#111', acc1: '#7a3fb0', shirt: '#222', extras: ['scarf'], stats: [4, 4, 5], desc: 'Bannt Flüche mit violetter Energie. Schüler der Fluch-Akademie.' },
    { name: 'Ibara', role: 'Fluch-Akademie · Fluchmagierin', f: 1, skin: '#f7d9c2', hair: 'bob', hairC: '#8b3a2b', eye: '#2f8a4a', outfit: 'sorcerer', top: '#151a2e', bottom: '#151a2e', shoe: '#111', acc1: '#d4a017', shirt: '#222', extras: [], stats: [4, 3, 5], desc: 'Ihre Nägel und Hämmer treffen jeden Fluch.' },
    { name: 'Mayumi', role: 'Fluch-Akademie · Fluchmeisterin', f: 1, skin: '#e8b892', hair: 'ponytail', hairC: '#4a2a6a', eye: '#d39a1a', outfit: 'sorcerer', top: '#1a1a1f', bottom: '#1a1a1f', shoe: '#111', acc1: '#c62f2f', shirt: '#222', extras: ['glasses'], stats: [3, 4, 5], desc: 'Lehrerin der Akademie mit unheimlich starker Fluchkraft.' },
    { name: 'Tenzo', role: 'Fluch-Akademie · Fluchjäger', f: 0, skin: '#c08159', hair: 'buzz', hairC: '#2f8f5b', eye: '#222', outfit: 'sorcerer', top: '#151a2e', bottom: '#151a2e', shoe: '#111', acc1: '#2fa6b5', shirt: '#222', extras: ['headband'], stats: [4, 5, 3], desc: 'Jagt Flüche nur mit seinen Fäusten.' },
    { name: 'Ryuga', role: 'Piratenbande · Piratenkapitän', f: 0, skin: '#e8b892', hair: 'long', hairC: '#141011', eye: '#3a2416', outfit: 'pirate', top: '#7a1f1f', bottom: '#2a2a33', shoe: '#3a2a1a', acc1: '#e0a020', shirt: '#f2f2f2', extras: ['tricorn', 'sword'], stats: [4, 5, 3], desc: 'Kapitän der Sturmwolf-Bande. Sucht den größten Schatz Japans.' },
    { name: 'Sango', role: 'Piratenbande · Navigatorin', f: 1, skin: '#f1c7a8', hair: 'twintails', hairC: '#2fa6b5', eye: '#1f4fa0', outfit: 'pirate', top: '#1f4e9c', bottom: '#e8dcc4', shoe: '#8b5a2b', acc1: '#ff7a1a', shirt: '#f2f2f2', extras: ['bandana'], stats: [5, 3, 4], desc: 'Liest Sterne, Wind und Wellen besser als jede Karte.' },
    { name: 'Tetsuo', role: 'Piratenbande · Kanonier', f: 0, skin: '#c08159', hair: 'mohawk', hairC: '#ff8a2a', eye: '#222', outfit: 'pirate', top: '#3b3b44', bottom: '#5a3a22', shoe: '#1a1a1a', acc1: '#c62f2f', shirt: '#f2f2f2', extras: ['bandana'], stats: [3, 5, 3], desc: 'Seine Kanonen treffen jedes Ziel am Horizont.' },
    { name: 'Arashi', role: 'Piratenbande · Schwertpirat', f: 0, skin: '#f1c7a8', hair: 'buzz', hairC: '#7a1f2a', eye: '#8a2a2a', outfit: 'pirate', top: '#1d2a1d', bottom: '#1b1b1f', shoe: '#1a1a1a', acc1: '#e6e6e6', shirt: '#f2f2f2', extras: ['bandana', 'sword'], stats: [4, 5, 2], desc: 'Kämpft mit zwei Klingen und verliert nie die Richtung.' },
    { name: 'Kenzo', role: 'Spionfamilie · Meisterspion', f: 0, skin: '#f1c7a8', hair: 'swept', hairC: '#9aa3ad', eye: '#1f4fa0', outfit: 'suit', top: '#2b3448', bottom: '#2b3448', shoe: '#111', acc1: '#14284f', shirt: '#f6f6f6', extras: ['glasses'], stats: [4, 4, 4], desc: 'Hat tausend Namen und eine geheime Mission.' },
    { name: 'Shizuka', role: 'Spionfamilie · Geheimagentin', f: 1, skin: '#f7d9c2', hair: 'bun', hairC: '#1d1d3a', eye: '#8a2a2a', outfit: 'dress', top: '#3a0f1c', bottom: '#3a0f1c', shoe: '#111', acc1: '#c9a227', shirt: '#222', extras: [], stats: [5, 5, 2], desc: 'Tagsüber freundlich, nachts eine Meisterin der Klinge.' },
    { name: 'Mimi', role: 'Spionfamilie · Telepathin', f: 1, skin: '#f7d9c2', hair: 'bob', hairC: '#d9b26a', eye: '#2f8a4a', outfit: 'school', top: '#1b1b1f', bottom: '#1b1b1f', shoe: '#5a3a22', acc1: '#d4a017', shirt: '#f2f2f2', extras: [], scale: .74, stats: [3, 2, 5], desc: 'Klein, aber sie kann Gedanken lesen.' });
  for (const [id, cfg] of Object.entries(PACK_SKINS)) { const pk = PACKS.find(p => p.id === id); list.push(Object.assign({ role: 'Anime-Paket · ' + pk.title, pack: id }, cfg)); }
  let freeN = 1; // genau 10 Start-Skins sind gratis, alle anderen kosten Yen
  list.forEach((c, i) => {
    if (i === 0) c.price = 0;
    else if (c.name === 'Goldschatten') { c.price = -1; c.adminOnly = true; }
    else if (c.pack) c.price = PACKS.find(p => p.id === c.pack).price;
    else if (/^Spezial-Skin/.test(c.role)) c.price = 15000;
    else if (/·/.test(c.role)) c.price = 3000;
    else if (i % 5 === 0 && freeN < 10) { c.price = 0; freeN++; }
    else c.price = Math.round((400 + (c.stats[0] + c.stats[1] + c.stats[2]) * 140) / 50) * 50;
  });
  return list;
})();
function randomNpcCfg(r) {
  const f = r() < .5 ? 1 : 0;
  return { name: 'NPC', f, skin: pick(SKINS, r), hair: pick(f ? HAIR_F : HAIR_M, r), hairC: pick(HAIRC.slice(0, 6), r), eye: pick(EYES, r), outfit: pick(['suit', 'hoodie', 'jacket', 'coat', 'school', 'miko', 'hakama'], r), top: pick(CLOTH, r), bottom: pick(['#1b1b1f', '#2a3a5a', '#5a5a64', '#8b5a2b', '#14284f'], r), shoe: pick(['#1a1a1a', '#f2f2f2', '#5a3a22'], r), acc1: pick(CLOTH, r), shirt: '#f2f2f2', extras: r() < .2 ? ['glasses'] : [], stats: [3, 3, 3] };
}

const geoC = {};
const cachedGeo = (k, f) => geoC[k] || (geoC[k] = f());
const dsC = {};
const dsMat = c => dsC[c] || (dsC[c] = new T.MeshStandardMaterial({ color: c, side: T.DoubleSide, roughness: .8 }));
const auraC = {};
const glowAura = c => auraC[c] || (auraC[c] = new T.MeshBasicMaterial({ color: c, transparent: true, opacity: .07, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false }));
const GHOST = new T.MeshBasicMaterial({ color: 0x2a0b3d, transparent: true, opacity: .72 });
function buildHumanoid(cfg, opt = {}) {
  const ghost = !!opt.ghost;
  const mat = c => ghost ? GHOST : (c === cfg.skin ? SM(c, .6) : SM(c));
  const part = (parent, geo, c, x, y, z, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0) => {
    const m = new T.Mesh(geo, mat(c)); m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.rotation.set(rx, ry, rz); m.castShadow = !opt.noShadow; parent.add(m); return m;
  };
  const grp = (parent, x, y, z) => { const g = new T.Group(); g.position.set(x, y, z); parent.add(g); return g; };
  const f = cfg.f, sw = f ? .88 : 1, o = cfg.outfit;
  const longSleeve = o !== 'idol';
  const root = new T.Group();
  const body = grp(root, 0, .93, 0);
  const hips = grp(body, 0, 0, 0);
  const skirt = o === 'miko' || o === 'hakama' || o === 'robe' || o === 'dress' || (f && (o === 'school' || o === 'idol'));
  part(hips, GEO.sph, cfg.bottom, 0, .02, 0, .165 * sw + .02, .11, .12);
  const spine = grp(hips, 0, .06, 0);
  part(spine, capG(.15, .2), cfg.top, 0, .26, 0, 1.3 * sw, 1, .76);
  part(spine, GEO.cyl, cfg.top, 0, .06, 0, .15 * sw + .01, .14, .11);
  const neck = part(spine, GEO.cyl, cfg.skin, 0, .52, 0, .052, .12, .052);
  // Outfit-Details am Oberkörper
  if (o === 'suit') {
    part(spine, GEO.box, cfg.shirt, 0, .385, .11, .085, .17, .02, -.05);
    for (const s2 of [1, -1]) part(spine, GEO.box, cfg.shirt, .03 * s2, .47, .1, .045, .025, .03, 0, 0, -.45 * s2);
    part(spine, GEO.box, cfg.acc1, 0, .452, .124, .03, .028, .018);
    part(spine, GEO.box, cfg.acc1, 0, .37, .123, .034, .15, .008, -.05);
    part(spine, GEO.box, cfg.acc1, 0, .295, .127, .026, .026, .008, -.05, 0, Math.PI / 4);
    for (const s2 of [1, -1]) part(spine, GEO.box, cfg.top, .062 * s2, .37, .117, .032, .2, .012, -.05, 0, -.28 * s2);
    part(spine, GEO.cyl, cfg.top, 0, -.02, 0, .17 * sw + .01, .14, .125);
    part(spine, GEO.cyl, cfg.shirt, 0, .49, 0, .065, .05, .065);
  } else if (o === 'school') {
    if (f) { part(spine, GEO.box, '#f2f2f2', 0, .44, -.06, .26, .03, .16, .5); part(spine, GEO.box, cfg.acc1, 0, .4, .12, .06, .06, .02); }
    else { for (let k = 0; k < 4; k++) part(spine, GEO.sph, '#d4a017', 0, .42 - k * .09, .118, .012, .012, .012); part(spine, GEO.cyl, cfg.top, 0, .49, 0, .07, .06, .07); }
  } else if (o === 'hoodie') {
    part(spine, GEO.sph, cfg.top, 0, .47, -.09, .13, .09, .07);
    part(spine, GEO.box, '#eeeeee', .03, .42, .112, .008, .1, .008); part(spine, GEO.box, '#eeeeee', -.03, .42, .112, .008, .1, .008);
  } else if (o === 'ninja') {
    part(spine, GEO.cyl, cfg.acc1, 0, .03, 0, .17 * sw + .02, .05, .13);
  } else if (o === 'miko' || o === 'hakama' || o === 'robe') {
    part(spine, GEO.box, o === 'robe' ? cfg.acc1 : '#f6f4ef', 0, .36, .113, .05, .26, .015, -.05, 0, .5);
    part(spine, GEO.cyl, o === 'miko' ? '#c22a2a' : cfg.acc1, 0, .05, 0, .16 * sw + .02, .07, .125);
  } else if (o === 'armor') {
    part(spine, GEO.sph, cfg.acc1, 0, .3, .04, .17 * sw, .2, .1);
    for (const s of [1, -1]) part(spine, GEO.sph, cfg.acc1, .22 * sw * s, .45, 0, .1, .06, .1);
  } else if (o === 'uniform') {
    for (const s of [1, -1]) part(spine, GEO.box, cfg.acc1, .2 * sw * s, .47, 0, .09, .02, .08);
    for (let k = 0; k < 4; k++) part(spine, GEO.sph, cfg.acc1, 0, .42 - k * .09, .118, .012, .012, .012);
  } else if (o === 'coat' || o === 'jacket') {
    part(spine, GEO.box, cfg.shirt === '#f2f2f2' ? '#2b2b2b' : cfg.shirt, 0, .34, .112, .08, .24, .015, -.06);
    part(spine, GEO.cyl, cfg.top, 0, .48, 0, .085, .07, .08);
  } else if (o === 'sorcerer') {
    part(spine, GEO.cyl, cfg.top, 0, .5, 0, .085, .12, .085);
    for (let k = 0; k < 2; k++) part(spine, GEO.sph, cfg.acc1, 0, .4 - k * .12, .118, .02, .02, .012);
    part(spine, GEO.cyl, cfg.top, 0, -.02, 0, .175 * sw + .01, .16, .13);
  } else if (o === 'pirate') {
    part(spine, GEO.box, cfg.shirt, 0, .34, .112, .1, .26, .015, -.06);
    part(spine, GEO.cyl, cfg.acc1, 0, .04, 0, .17 * sw + .02, .07, .13);
    part(spine, GEO.box, cfg.acc1, .1, -.08, .1, .05, .16, .02, 0, 0, .2);
  } else if (o === 'dress') {
    part(spine, GEO.cyl, cfg.acc1, 0, .06, 0, .16 * sw + .02, .04, .125);
    part(spine, GEO.cyl, cfg.top, 0, .49, 0, .065, .07, .065);
  } else if (o === 'idol') {
    part(spine, GEO.sph, cfg.acc1, 0, .42, .11, .05, .035, .02);
  }
  if (cfg.extras.includes('stripes')) for (const s2 of [1, -1]) part(spine, GEO.box, cfg.acc1, .09 * s2, .26, .113, .014, .34, .01, -.03);
  if (cfg.extras.includes('cape')) { const cp = new T.Mesh(cachedGeo('cape', () => new T.PlaneGeometry(.46, 1.05, 1, 4).translate(0, -.5, 0)), ghost ? GHOST : dsMat(cfg.capeC || cfg.acc1)); cp.position.set(0, .46, -.13); cp.rotation.x = .12; cp.castShadow = !opt.noShadow; spine.add(cp); }
  if (cfg.extras.includes('scarf')) part(spine, GEO.cyl, cfg.acc1, 0, .49, 0, .085, .07, .085);
  if (cfg.extras.includes('sword')) { const sw2 = grp(spine, 0, .25, -.13); part(sw2, GEO.box, '#3a2a1a', 0, 0, 0, .03, .7, .03, 0, 0, .7); part(sw2, GEO.box, '#d4a017', -.17, .2, 0, .08, .02, .05, 0, 0, .7); part(sw2, GEO.box, '#222', -.24, .28, 0, .03, .18, .03, 0, 0, .7); }

  // Kopf
  const head = grp(spine, 0, .6, 0);
  part(head, GEO.sph, cfg.skin, 0, .09, 0, .118, .135, .124);
  part(head, GEO.sph, cfg.skin, 0, .03, .018, .095, .075, .095);
  for (const s of [1, -1]) {
    if (!cfg.glow) {
      part(head, GEO.sph, '#ffffff', .045 * s, .085, .103, .03, .033, .016);
      part(head, GEO.sph, cfg.eye, .045 * s, .082, .113, .019, .024, .008);
      part(head, GEO.sph, '#050505', .045 * s, .082, .118, .009, .012, .004);
      part(head, GEO.sph, '#ffffff', .05 * s, .092, .121, .005, .005, .003);
    }
    part(head, GEO.box, cfg.hairC, .047 * s, .128, .113, .046, .009, .01, 0, 0, -.12 * s);
    part(head, GEO.sph, cfg.skin, .119 * s, .08, 0, .018, .032, .024);
  }
  part(head, GEO.sph, cfg.skin, 0, .055, .122, .011, .018, .013);
  part(head, GEO.box, '#9b5555', 0, .022, .112, .032, .006, .006);
  if (ghost) { head.children.forEach(m => m.material = GHOST); }
  buildHair(head, cfg, part);
  if (o === 'ninja') { part(head, GEO.cyl, cfg.top, 0, .035, .008, .112, .075, .118); part(head, GEO.cyl, cfg.acc1, 0, .14, 0, .128, .03, .133); }
  if (cfg.extras.includes('glasses')) { for (const s of [1, -1]) part(head, GEO.box, '#111', .045 * s, .085, .126, .05, .035, .006); part(head, GEO.box, '#111', 0, .09, .127, .03, .006, .006); }
  if (cfg.extras.includes('headband')) part(head, GEO.cyl, cfg.acc1, 0, .14, 0, .128, .028, .133);
  if (cfg.extras.includes('cap')) { part(head, GEO.cyl, '#14284f', 0, .2, 0, .13, .07, .135); part(head, GEO.box, '#111', 0, .17, .12, .18, .015, .1); part(head, GEO.box, cfg.acc1, 0, .2, .13, .05, .03, .01); }
  if (cfg.extras.includes('hood')) { part(head, GEO.sph, cfg.top, 0, .1, -.015, .15, .165, .15); part(head, GEO.cyl, cfg.top, 0, .02, -.04, .13, .1, .12); }
  if (cfg.extras.includes('tricorn')) { part(head, GEO.cyl, '#1a1410', 0, .2, 0, .2, .025, .2); part(head, GEO.cone6, '#1a1410', 0, .27, 0, .13, .13, .13); part(head, GEO.box, cfg.acc1, 0, .23, .1, .12, .03, .01); }
  if (cfg.extras.includes('bandana')) { part(head, GEO.sph, cfg.acc1, 0, .14, -.005, .133, .1, .138); part(head, GEO.box, cfg.acc1, 0, .1, -.14, .04, .12, .02, .3); }
  if (cfg.extras.includes('scar')) part(head, GEO.box, '#8a3c3c', -.045, .09, .127, .008, .07, .004, 0, 0, .35);
  if (cfg.extras.includes('tattoo')) for (const s of [1, -1]) { part(head, GEO.box, cfg.tatC || '#b3201f', .068 * s, .05, .104, .006, .035, .004, 0, .5 * s, .4 * s); part(head, GEO.box, cfg.tatC || '#b3201f', .08 * s, .045, .1, .006, .03, .004, 0, .6 * s, .4 * s); }
  if (cfg.extras.includes('earrings')) for (const s of [1, -1]) part(head, GEO.sph, '#ffd23f', .124 * s, .045, .005, .012, .012, .012);
  if (cfg.extras.includes('necklace')) { part(spine, GEO.cyl, '#ffd23f', 0, .5, 0, .075, .012, .075); part(spine, GEO.sph, '#ffd23f', 0, .45, .1, .018, .022, .01); }
  if (cfg.glow) {
    const gm = ghost ? GHOST : (smCache['glow' + cfg.glow] || (smCache['glow' + cfg.glow] = new T.MeshBasicMaterial({ color: cfg.glow, toneMapped: false })));
    for (const s2 of [1, -1]) { const e = new T.Mesh(GEO.sph, gm); e.position.set(.045 * s2, .084, cfg.extras.includes('hood') ? .12 : .119); e.scale.set(.022, .016, .01); head.add(e); }
  }
  if (cfg.extras.includes('aura') && !ghost) { const au = new T.Mesh(GEO.sphL, glowAura(cfg.glow)); au.scale.set(.55, 1.05, .45); au.position.y = .1; spine.add(au); }
  if (cfg.horns) for (const s of [1, -1]) part(head, GEO.cone, '#f3e7c9', .07 * s, .25, .02, .025, .12, .025, 0, 0, -.35 * s);

  // Arme
  const arm = s => {
    const sh = grp(spine, .2 * sw * s, .42, 0);
    part(sh, GEO.sph, cfg.top, 0, 0, 0, .066, .066, .066);
    part(sh, capG(.05, .2), cfg.top, 0, -.15, 0);
    const el = grp(sh, 0, -.29, 0);
    part(el, capG(.044, .18), longSleeve ? cfg.top : cfg.skin, 0, -.12, 0);
    if (o === 'miko' || o === 'robe') part(el, GEO.cyl, cfg.top, 0, -.1, 0, .075, .2, .075);
    part(el, GEO.sph, cfg.skin, 0, -.255, .005, .043, .055, .03);
    if (cfg.extras.includes('avoshield') && s > 0) { part(el, GEO.sph, '#4f7d2b', .06, -.25, .05, .03, .2, .15); part(el, GEO.sph, '#d8e86a', .09, -.25, .05, .02, .16, .12); part(el, GEO.sph, '#6b4423', .105, -.27, .05, .02, .07, .07); }
    if (cfg.club && s < 0) part(el, GEO.cyl, '#5a3a22', 0, -.3, .25, .06, .7, .06, Math.PI / 2);
    return { sh, el };
  };
  const L = arm(1), Rr = arm(-1);
  // Beine
  const leg = s => {
    const hp = grp(hips, .092 * s, -.02, 0);
    part(hp, capG(.074, .27), cfg.bottom, 0, -.2, 0);
    const kn = grp(hp, 0, -.43, 0);
    part(kn, capG(.06, .29), cfg.bottom, 0, -.2, 0);
    const ft = grp(kn, 0, -.43, 0);
    part(ft, GEO.box, cfg.shoe, 0, -.025, .045, .1, .08, .25);
    return { hp, kn };
  };
  const LL = leg(1), RL = leg(-1);
  if (skirt) {
    const long = o !== 'school' && o !== 'idol';
    const sk = new T.Mesh(cachedGeo('sk' + sw + long, () => new T.CylinderGeometry(.17 * sw, long ? .3 : .26, long ? .8 : .32, 16, 1, true)), ghost ? GHOST : dsMat(o === 'robe' ? cfg.top : cfg.bottom));
    sk.position.y = long ? -.38 : -.12; sk.castShadow = !opt.noShadow; hips.add(sk);
  }
  if (o === 'coat' || o === 'pirate') { const ct = new T.Mesh(cachedGeo('coat' + sw, () => new T.CylinderGeometry(.18 * sw, .26, .6, 14, 1, true, Math.PI * .15, Math.PI * 1.7)), ghost ? GHOST : dsMat(cfg.top)); ct.position.y = -.25; ct.castShadow = true; hips.add(ct); }
  const sc = (cfg.scale || 1) * (f ? .95 : 1);
  root.scale.setScalar(sc);
  return { root, body, hips, spine, head, sL: L.sh, sR: Rr.sh, eL: L.el, eR: Rr.el, hL: LL.hp, hR: RL.hp, kL: LL.kn, kR: RL.kn, phase: 0, cfg, longSkirt: skirt && o !== 'school' && o !== 'idol', t: 0, scale: sc };
}
function buildHair(head, cfg, part) {
  const c = cfg.hairC, st = cfg.hair;
  const capG2 = hairCapGeo;
  const add = (...a) => part(head, ...a);
  if (st === 'bob') add(bobGeo, c, 0, .085, -.004, .132, .15, .138, -.12);
  else add(capG2, c, 0, .09, -.004, .128, .148, .136, -.32);
  if (st === 'swept') {
    add(GEO.sph, c, -.005, .2, .0, .125, .06, .128, 0, 0, .08);
    add(GEO.sph, c, .035, .19, .075, .11, .045, .06, .35, 0, -.38);
    add(GEO.sph, c, -.075, .17, .05, .06, .045, .07, .2, 0, .3);
    add(GEO.sph, c, 0, .07, -.06, .118, .1, .08);
    for (const s of [1, -1]) add(GEO.sph, c, .112 * s, .12, -.01, .028, .06, .085);
  } else if (st === 'spiky') {
    const up = new T.Vector3(0, 1, 0);
    for (let i = 0; i < 10; i++) {
      const a = i / 10 * TAU, d = new T.Vector3(Math.sin(a) * .75, .75 + (i % 2) * .2, Math.cos(a) * .75 - .25).normalize();
      const m = add(GEO.cone6, c, d.x * .12, .1 + d.y * .12, d.z * .12, .045, .16, .045);
      m.quaternion.setFromUnitVectors(up, d);
    }
    add(GEO.cone6, c, 0, .27, -.01, .05, .14, .05);
  } else if (st === 'messy') {
    for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; add(GEO.sph, c, Math.sin(a) * .08, .17 + (i % 3) * .015, Math.cos(a) * .08, .06, .045, .06); }
    add(GEO.sph, c, 0, .16, .09, .1, .04, .05, .3);
  } else if (st === 'long') {
    add(GEO.sph, c, 0, -.04, -.075, .135, .25, .07);
    add(GEO.sph, c, 0, .17, .085, .115, .045, .055, .25);
    for (const s of [1, -1]) add(GEO.sph, c, .115 * s, .02, .0, .03, .14, .06);
  } else if (st === 'ponytail') {
    add(GEO.sph, c, 0, .16, .09, .11, .04, .05, .3);
    add(GEO.sph, c, 0, .13, -.13, .035, .035, .035);
    add(capG(.04, .2), c, 0, -.02, -.16, 1, 1, 1, .25);
  } else if (st === 'twintails') {
    add(GEO.sph, c, 0, .16, .09, .11, .04, .05, .3);
    for (const s of [1, -1]) { add(GEO.sph, c, .13 * s, .15, -.04, .035, .035, .035); add(capG(.042, .26), c, .16 * s, -.02, -.05, 1, 1, 1, 0, 0, .15 * s); }
  } else if (st === 'bob') {
    add(GEO.sph, c, 0, .165, .085, .118, .05, .055, .2);
  } else if (st === 'bun') {
    add(GEO.sph, c, 0, .26, -.06, .065, .06, .065);
    add(GEO.sph, c, 0, .16, .09, .11, .04, .05, .3);
  } else if (st === 'mohawk') {
    for (let i = 0; i < 6; i++) add(GEO.box, c, 0, .23 - Math.abs(i - 2) * .01, .09 - i * .045, .03, .1, .04);
  }
}
const hairCapGeo = new T.SphereGeometry(1, 18, 12, 0, TAU, 0, Math.PI * .55);
const bobGeo = new T.SphereGeometry(1, 18, 12, 0, TAU, 0, Math.PI * .7);

const _lr = (o, ax, t, k) => { o.rotation[ax] += (t - o.rotation[ax]) * k; };
/* Kräfte-Gesten (nach Cedriks Videos): Schlüsselbilder für Arme, Rumpf und Kopf */
const GESTURES = [
  { name: 'Druckwelle', dur: .95, r: .62, keys: [
    [.18, { shR: -1.2, szR: -1.3, elR: -.6, shL: -1.0, szL: -.6, elL: -1.4, spY: .5 }],
    [.4, { shL: -1.3, szL: -.55, shR: -1.3, szR: .55, elL: -1.6, elR: -1.6, spY: -.15 }],
    [.62, { shL: -1.55, szL: .05, shR: -1.55, szR: -.05, elL: -.05, elR: -.05, spX: .16 }],
    [.78, { shL: -1.5, szL: .05, shR: -1.5, szR: -.05, elL: -.05, elR: -.05, spX: .12 }]] },
  { name: 'Himmelszeichen', dur: 1.1, r: .78, keys: [
    [.2, { shR: -2.3, szR: .55, elR: -2.2, headX: .15, shL: -.2 }],
    [.32, { shR: -2.3, szR: .55, elR: -2.2, headX: .2, shL: -.2 }],
    [.52, { shR: -3.0, szR: -.1, elR: -.05, headX: -.45, shL: -.3 }],
    [.78, { shR: -1.6, szR: 0, elR: 0, spY: -.3, shL: -.3, headX: 0 }],
    [.92, { shR: -1.6, szR: 0, elR: 0, spY: -.3 }]] },
  { name: 'Energie sammeln', dur: 1.0, r: .7, keys: [
    [.15, { shL: -.8, szL: .7, elL: -1.6, shR: -1.3, szR: -.2, elR: -1.4 }],
    [.32, { shL: -1.3, szL: .2, elL: -1.4, shR: -.8, szR: -.7, elR: -1.6 }],
    [.5, { shL: -1.0, szL: -.25, elL: -1.9, shR: -1.0, szR: .25, elR: -1.9, spX: -.08 }],
    [.7, { shL: -1.6, szL: -.12, elL: -.05, shR: -1.6, szR: .12, elR: -.05, spX: .2 }],
    [.85, { shL: -1.55, szL: -.1, elL: -.05, shR: -1.55, szR: .1, elR: -.05, spX: .15 }]] },
  { name: 'Ausbruch', dur: .9, r: .55, keys: [
    [.3, { shL: -2.75, szL: .35, elL: -.6, shR: -2.75, szR: -.35, elR: -.6, headX: -.3, spX: -.05 }],
    [.55, { shL: -1.2, szL: 1.35, elL: -.05, shR: -1.2, szR: -1.35, elR: -.05, headX: -.2, spX: -.12 }],
    [.7, { shL: -1.2, szL: 1.3, elL: -.05, shR: -1.2, szR: -1.3, elR: -.05 }]] }];
function gesturePose(g, t, pose, list = GESTURES) {
  const G0 = list[g]; if (!G0) return 0;
  const keys = [[0, {}]].concat(G0.keys, [[G0.dur, {}]]);
  let i = 0; while (i < keys.length - 2 && t > keys[i + 1][0]) i++;
  const [ta, a] = keys[i], [tb, b] = keys[i + 1], u = clamp((t - ta) / Math.max(.01, tb - ta), 0, 1), e = u * u * (3 - 2 * u);
  for (const k of ['shL', 'shR', 'szL', 'szR', 'elL', 'elR', 'spX', 'spY', 'headX', 'kx', 'kxL']) {
    if (pose[k] === undefined) continue;
    const va = a[k] !== undefined ? a[k] : pose[k], vb = b[k] !== undefined ? b[k] : pose[k];
    pose[k] = va + (vb - va) * e;
  }
  return 1;
}
/* Katana-Kombo (nach Cedriks Video): 5 Schläge hintereinander */
const KATA = [
  { name: 'Querschlag', dur: .46, hit: .22, r: 3.7, dot: .1, m: 1, tilt: .15, keys: [
    [.12, { shR: -1.4, szR: -1.25, elR: -.35, spY: .65, shL: -.5, elL: -.9, kx: 1.2 }],
    [.27, { shR: -1.45, szR: .7, elR: -.1, spY: -.75, shL: -.6, elL: -.9, kx: 1.45 }],
    [.38, { shR: -1.3, szR: .6, elR: -.2, spY: -.6, kx: 1.25 }]] },
  { name: 'Schulterhieb', dur: .52, hit: .3, r: 3.7, dot: .1, m: 1.15, tilt: .95, keys: [
    [.15, { shR: -2.8, szR: -.5, elR: -1.25, shL: -2.1, szL: .65, elL: -1.6, spY: .35, kx: -.35 }],
    [.32, { shR: -.85, szR: .55, elR: -.2, shL: -.9, szL: -.35, elL: -.5, spY: -.55, spX: .22, kx: 1.3 }],
    [.42, { shR: -.8, szR: .5, elR: -.2, shL: -.8, szL: -.3, spY: -.45, spX: .18, kx: 1.15 }]] },
  { name: 'Stich', dur: .44, hit: .25, r: 4.8, dot: .65, m: 1.25, tilt: 0, keys: [
    [.13, { shR: -.55, szR: -.25, elR: -1.85, spY: .45, shL: -.4, kx: 1.5 }],
    [.26, { shR: -1.58, szR: .05, elR: 0, spY: -.2, spX: .2, shL: .45, elL: -.3, kx: 1.5 }],
    [.36, { shR: -1.55, szR: .05, elR: 0, spY: -.15, spX: .16, shL: .4, kx: 1.5 }]] },
  { name: 'Hieb von oben', dur: .62, hit: .4, r: 4.1, dot: .3, m: 1.6, tilt: 1.57, keys: [
    [.22, { shR: -3.0, szR: -.12, elR: -.5, shL: -3.0, szL: .12, elL: -.5, spX: -.15, headX: -.2, kx: -.7 }],
    [.4, { shR: -1.15, szR: .3, elR: -.1, shL: -1.15, szL: -.3, elL: -.1, spX: .38, headX: .1, kx: 1.3 }],
    [.52, { shR: -1.1, szR: .3, elR: -.1, shL: -1.1, szL: -.3, elL: -.1, spX: .32, kx: 1.2 }]] },
  { name: 'Drehschlag', dur: .6, hit: .3, r: 4.4, all: true, m: 1.45, tilt: .1, spin: true, keys: [
    [.1, { shR: -1.5, szR: -1.3, elR: 0, shL: -.5, szL: .9, spY: .3, kx: 1.4 }],
    [.5, { shR: -1.5, szR: -1.3, elR: 0, shL: -.5, szL: .9, spY: .3, kx: 1.4 }]] }];
/* Speer-Kombo (nach Cedriks Speer-Video): Wirbel, Diagonalhieb, weiter Schwung, Stoß */
const SPEAR = [
  { name: 'Speerwirbel', dur: .6, hit: .32, r: 4.4, all: true, m: 1.15, tilt: .1, keys: [
    [.07, { shR: -1.35, szR: .25, elR: -.75, shL: -1.2, szL: -.2, elL: -1.0, spX: .05, kx: 1.4 }],
    [.5, { shR: -1.35, szR: .25, elR: -.75, shL: -1.2, szL: -.2, elL: -1.0, spX: .05, kx: 13.966 }],
    [.56, { shR: -1.0, elR: -.8, kx: 12.216 }]] },
  { name: 'Diagonalhieb', dur: .55, hit: .3, r: 5, dot: .1, m: 1.2, tilt: .95, keys: [
    [.16, { shR: -2.9, szR: -.6, elR: -1.1, shL: -2.2, szL: .6, elL: -1.5, spY: .4, kx: -.2 }],
    [.33, { shR: -.8, szR: .6, elR: -.15, shL: -.9, szL: -.4, elL: -.5, spY: -.6, spX: .22, kx: 1.4 }],
    [.44, { shR: -.8, szR: .55, elR: -.2, shL: -.8, spY: -.5, spX: .18, kx: 1.3 }]] },
  { name: 'Weiter Schwung', dur: .5, hit: .25, r: 5.4, dot: -.25, m: 1.1, tilt: .1, keys: [
    [.13, { shR: -1.45, szR: -1.3, elR: -.3, spY: .75, shL: -.6, elL: -.9, kx: 1.4 }],
    [.3, { shR: -1.45, szR: .8, elR: -.05, spY: -.85, shL: -.7, elL: -.9, kx: 1.45 }],
    [.42, { shR: -1.3, szR: .7, elR: -.15, spY: -.7, kx: 1.3 }]] },
  { name: 'Speerstoß', dur: .48, hit: .27, r: 6.8, dot: .7, m: 1.55, tilt: 0, keys: [
    [.15, { shR: -.6, szR: -.3, elR: -1.9, spY: .5, shL: -.9, elL: -1.2, kx: 1.5 }],
    [.28, { shR: -1.58, szR: .05, elR: 0, spY: -.2, spX: .28, shL: -1.3, elL: -.4, kx: 1.5 }],
    [.4, { shR: -1.55, szR: .05, elR: 0, spY: -.15, spX: .22, kx: 1.5 }]] }];
const SPEAR_THROW = { name: 'Blitz-Speerwurf', dur: .8, hit: .42, r: 0, m: 0, tilt: 0, keys: [
  [.3, { shR: -2.7, szR: -.35, elR: -1.7, shL: -1.3, szL: .3, elL: -.2, spY: .55, headX: .05, kx: 1.35 }],
  [.42, { shR: -2.7, szR: -.35, elR: -1.7, shL: -1.3, szL: .3, elL: -.2, spY: .55, kx: 1.35 }],
  [.55, { shR: -1.5, szR: .1, elR: 0, shL: -.3, spY: -.4, spX: .25, kx: 1.4 }]] };
/* Doppel-Katana: ein Schwert in jeder Hand */
const DUAL = [
  { name: 'Kreuzschnitt', dur: .48, hit: .26, r: 3.9, dot: .1, m: 1.25, tilt: .8, keys: [
    [.13, { shR: -2.3, szR: -.9, elR: -.4, shL: -2.3, szL: .9, elL: -.4, spX: -.05, kx: -.2, kxL: -.2 }],
    [.28, { shR: -1.2, szR: .85, elR: -.1, shL: -1.2, szL: -.85, elL: -.1, spX: .15, kx: 1.3, kxL: 1.3 }],
    [.4, { shR: -1.1, szR: .75, elR: -.1, shL: -1.1, szL: -.75, elL: -.1, spX: .12, kx: 1.2, kxL: 1.2 }]] },
  { name: 'Rechts-Links', dur: .46, hit: .2, hit2: .34, r: 3.8, dot: .1, m: .8, tilt: .15, keys: [
    [.1, { shR: -1.4, szR: -1.2, elR: -.3, spY: .5, shL: -.9, elL: -.9, kx: 1.3, kxL: -.35 }],
    [.22, { shR: -1.4, szR: .7, elR: -.1, spY: -.45, shL: -1.4, szL: 1.1, elL: -.3, kx: 1.4, kxL: 1.3 }],
    [.36, { shR: -1.0, szR: .5, spY: .45, shL: -1.4, szL: -.7, elL: -.1, kx: 1.2, kxL: 1.4 }]] },
  { name: 'Doppelstich', dur: .44, hit: .25, r: 4.8, dot: .6, m: 1.4, tilt: 0, keys: [
    [.12, { shR: -.5, szR: -.2, elR: -1.8, shL: -.5, szL: .2, elL: -1.8, spY: 0, kx: 1.5, kxL: 1.5 }],
    [.25, { shR: -1.55, szR: .12, elR: 0, shL: -1.55, szL: -.12, elL: 0, spX: .2, kx: 1.5, kxL: 1.5 }],
    [.36, { shR: -1.5, szR: .12, elR: 0, shL: -1.5, szL: -.12, elL: 0, spX: .16, kx: 1.5, kxL: 1.5 }]] },
  { name: 'Doppelhieb von oben', dur: .62, hit: .4, r: 4.2, dot: .3, m: 1.6, tilt: 1.57, keys: [
    [.22, { shR: -3.0, szR: -.35, elR: -.5, shL: -3.0, szL: .35, elL: -.5, spX: -.15, headX: -.2, kx: -.7, kxL: -.7 }],
    [.4, { shR: -1.15, szR: .45, elR: -.1, shL: -1.15, szL: -.45, elL: -.1, spX: .38, headX: .1, kx: 1.3, kxL: 1.3 }],
    [.52, { shR: -1.1, szR: .4, elR: -.1, shL: -1.1, szL: -.4, elL: -.1, spX: .32, kx: 1.2, kxL: 1.2 }]] },
  { name: 'Klingenwirbel', dur: .75, hit: .3, hit2: .55, r: 4.6, all: true, m: 1.1, tilt: .1, spin: 2, keys: [
    [.1, { shR: -1.5, szR: -1.4, elR: 0, shL: -1.5, szL: 1.4, elL: 0, spY: .2, kx: 1.4, kxL: 1.4 }],
    [.65, { shR: -1.5, szR: -1.4, elR: 0, shL: -1.5, szL: 1.4, elL: 0, spY: .2, kx: 1.4, kxL: 1.4 }]] }];
const DUAL_STORM = { name: 'Klingensturm', dur: 1.3, hit: .3, hit2: .65, hit3: 1.0, r: 6, all: true, m: 1.6, tilt: .1, spin: 4, keys: [
  [.12, { shR: -1.5, szR: -1.45, elR: 0, shL: -1.5, szL: 1.45, elL: 0, kx: 1.4, kxL: 1.4 }],
  [1.2, { shR: -1.5, szR: -1.45, elR: 0, shL: -1.5, szL: 1.45, elL: 0, kx: 1.4, kxL: 1.4 }]] };
const wType = id => (KAT[id] && KAT[id].type) || 'katana';
const movesFor = id => wType(id) === 'spear' ? SPEAR : wType(id) === 'dual' ? DUAL : KATA;
function animH(h, dt, st) {
  const k = 1 - Math.exp(-14 * dt);
  h.t += dt;
  const sp = st.speed || 0, moving = sp > .4 && !st.air && !st.fly && !st.swim;
  const A = clamp(.25 + sp * .055, 0, .95) * (h.longSkirt ? .55 : 1);
  if (moving) h.phase += dt * (3.2 + sp * .95);
  const p = h.phase;
  let thL = 0, thR = 0, knL = .04, knR = .04, shL = 0, shR = 0, elL = -.12, elR = -.12, szL = .07, szR = -.07, spX = 0, spY = 0, bodyY = .93, bodyX = 0, headX = 0;
  if (moving) {
    thL = -Math.sin(p) * A; thR = Math.sin(p) * A;
    knL = Math.max(0, Math.cos(p)) * A * 1.5 + .05; knR = Math.max(0, -Math.cos(p)) * A * 1.5 + .05;
    shL = Math.sin(p) * A * .85; shR = -Math.sin(p) * A * .85; elL = elR = -.2 - A * .7;
    spY = Math.sin(p) * .14 * A; spX = sp * .013; bodyY = .93 - Math.abs(Math.sin(p)) * .05 * A - (sp > 9 ? .03 : 0);
    headX = -spX * .6;
  } else if (st.swim) {
    bodyX = 1.25; bodyY = .5; shL = -1.6 + Math.sin(h.t * 5) * 1.2; shR = -1.6 - Math.sin(h.t * 5) * 1.2; thL = Math.sin(h.t * 8) * .3; thR = -thL; headX = -.9;
  } else if (st.fly) {
    const fast = sp > 4; bodyX = fast ? 1.25 : .15; shR = fast ? -2.9 : -.3; szR = fast ? -.1 : -.5; shL = fast ? .25 : -.3; szL = fast ? .15 : .5; thL = .05; thR = .2; knR = .3; headX = fast ? -1 : 0;
    bodyY = .93 + Math.sin(h.t * 2) * .03;
  } else if (st.air) {
    thL = -.7; thR = -.15; knL = 1.1; knR = .45; shL = -.4; shR = .3; szL = .55; szR = -.55; elL = elR = -.6;
  } else {
    spX = Math.sin(h.t * 1.8) * .012; szL = .08 + Math.sin(h.t * 1.8) * .02; szR = -szL;
  }
  if (st.crouch) { bodyY -= .3; bodyX += .32; thL -= 1.05; thR -= 1.05; knL += 1.55; knR += 1.55; headX -= .28; shL -= .25; shR -= .25; }
  if (st.punch > 0) {
    const pp = Math.sin(clamp(st.punch, 0, 1) * Math.PI);
    if (st.side) { shR = lerp(shR, -1.6, pp); elR = lerp(elR, -.05, pp); szR = -.15; } else { shL = lerp(shL, -1.6, pp); elL = lerp(elL, -.05, pp); szL = .15; }
    spY += (st.side ? -.45 : .45) * pp;
  }
  if (st.kata) {
    const pose = { shL, shR, szL, szR, elL, elR, spX, spY, headX, kx: -.35, kxL: -.35 }, L0 = st.kata.L || KATA;
    if (gesturePose(st.kata.mv ? 0 : st.kata.k % L0.length, st.kata.t, pose, st.kata.mv ? [st.kata.mv] : L0)) ({ shL, shR, szL, szR, elL, elR, spX, spY, headX } = pose);
    if (h.katana && h.katana.parent === h.eR) h.katana.rotation.x = pose.kx;
    if (h.katana2 && h.katana2.parent === h.eL) h.katana2.rotation.x = pose.kxL;
  } else if (st.slash > 0) {
    const u = 1 - clamp(st.slash, 0, 1), e = u < .25 ? u / .25 : 1 - (u - .25) / .75, sw = u < .25 ? 0 : (u - .25) / .75;
    const dir = st.side ? 1 : -1;
    shR = lerp(-2.7, -1.2, sw) * (u < .25 ? e : 1) + (u < .25 ? 0 : 0); elR = -.35; szR = lerp(.2, -.9, sw) * dir * (u < .25 ? e : 1);
    spY += lerp(.55, -.65, sw) * dir * (u < .25 ? e : 1 - Math.max(0, (sw - .7) / .3));
    shL = lerp(shL, -.9, .7); elL = -.9;
  } else if (st.katana) { shR = lerp(shR, -.55, .6); elR = lerp(elR, -.9, .6); if (h.katana2) { shL = lerp(shL, -.55, .6); elL = lerp(elL, -.9, .6); } }
  if (!st.kata && h.katana && h.katana.parent === h.eR) { const r0 = h.katana.rotation.x; h.katana.rotation.x = Math.atan2(Math.sin(r0), Math.cos(r0)); h.katana.rotation.x += (-.35 - h.katana.rotation.x) * k; }
  if (!st.kata && h.katana2 && h.katana2.parent === h.eL) h.katana2.rotation.x += (-.35 - h.katana2.rotation.x) * k;
  if (st.gest) {
    const pose = { shL, shR, szL, szR, elL, elR, spX, spY, headX };
    if (gesturePose(st.gest.g, st.gest.t, pose)) ({ shL, shR, szL, szR, elL, elR, spX, spY, headX } = pose);
  } else if (st.cast > 0) { const pp = Math.sin(clamp(st.cast, 0, 1) * Math.PI); shL = lerp(shL, -1.5, pp); shR = lerp(shR, -1.5, pp); elL = lerp(elL, -.1, pp); elR = lerp(elR, -.1, pp); szL = lerp(szL, -.1, pp); szR = lerp(szR, .1, pp); }
  if (st.pushup !== undefined) { const u = clamp(st.pushup, -.4, 1), ua = Math.max(0, u); bodyX = 1.45; bodyY = .2 + u * .2; shL = shR = -1.5 - (1 - ua) * .35; szL = .22; szR = -.22; elL = elR = -(1 - ua) * 1.5; thL = thR = -.05; knL = knR = .02; headX = -.75; spX = 0; spY = 0; }
  if (st.dive !== undefined) { const u = st.dive, c = u < .18 ? Math.sin(u / .18 * Math.PI) : 0; shL = shR = -2.95; szL = .12; szR = -.12; elL = elR = -.05; thL = thR = -.1 * c; knL = knR = .05 + c * .9; bodyX = Math.max(0, (u - .12) / .88) * 1.85; bodyY = .93 - c * .15; headX = -.15; spX = 0; spY = 0; }
  if (st.pick) { const pose = { thL, thR, knL, knR, shL, shR, elL, elR, szL, szR, spX, spY, bodyY, bodyX, headX }; pickPose(st.pick.k, st.pick.u, pose); ({ thL, thR, knL, knR, shL, shR, elL, elR, szL, szR, spX, spY, bodyY, bodyX, headX } = pose); }
  if (st.dead) { bodyX = -1.45; bodyY = .25; }
  _lr(h.hL, 'x', thL, k); _lr(h.hR, 'x', thR, k); _lr(h.kL, 'x', knL, k); _lr(h.kR, 'x', knR, k);
  _lr(h.sL, 'x', shL, k); _lr(h.sR, 'x', shR, k); _lr(h.sL, 'z', szL, k); _lr(h.sR, 'z', szR, k);
  _lr(h.eL, 'x', elL, k); _lr(h.eR, 'x', elR, k); _lr(h.spine, 'x', spX, k); _lr(h.spine, 'y', spY, k);
  _lr(h.body, 'x', bodyX, k * .7); _lr(h.head, 'x', headX, k);
  h.body.position.y += (bodyY - h.body.position.y) * k;
}

/* ================= Fahrzeuge ================= */
/* Realistische Autos: Karosserie aus Seitenprofil (extrudiert), Glas, drehende Räder */
const CAR_KINDS = {
  sedan: { w: 1.86, wheelZ: 1.42, r: .36, body: [[-2.3, .34], [2.25, .34], [2.33, .62], [2.22, .86], [1.15, .98], [.52, 1.46], [-.85, 1.5], [-1.65, 1.08], [-2.28, 1.0], [-2.36, .62]], glass: [[1.1, .97], [.5, 1.42], [-.82, 1.46], [-1.58, 1.06]] },
  taxi: { w: 1.82, wheelZ: 1.38, r: .35, body: [[-2.25, .34], [2.2, .34], [2.28, .62], [2.15, .88], [1.05, .98], [.48, 1.48], [-.9, 1.5], [-1.55, 1.08], [-2.22, 1.0], [-2.3, .62]], glass: [[1.0, .97], [.46, 1.44], [-.87, 1.46], [-1.5, 1.06]], sign: true },
  kei: { w: 1.6, wheelZ: 1.12, r: .3, body: [[-1.7, .3], [1.7, .3], [1.76, .66], [1.62, .98], [1.25, 1.08], [.95, 1.78], [-1.6, 1.84], [-1.76, 1.0], [-1.78, .6]], glass: [[1.2, 1.07], [.93, 1.74], [-1.52, 1.78], [-1.68, 1.12]] },
  sport: { w: 1.96, wheelZ: 1.45, r: .36, body: [[-2.2, .3], [2.25, .3], [2.4, .52], [2.2, .72], [1.3, .84], [.25, 1.2], [-.85, 1.22], [-1.95, .96], [-2.3, .86], [-2.32, .55]], glass: [[1.22, .84], [.24, 1.16], [-.82, 1.18], [-1.8, .95]] },
  super: { w: 2.05, wheelZ: 1.5, r: .37, body: [[-2.35, .28], [2.4, .28], [2.55, .45], [2.3, .62], [1.1, .78], [.1, 1.08], [-1.0, 1.1], [-2.0, .9], [-2.45, .8], [-2.45, .45]], glass: [[1.05, .78], [.1, 1.04], [-.95, 1.06], [-1.85, .88]], spoiler: true },
  maybach: { w: 1.96, wheelZ: 1.68, r: .4, body: [[-2.65, .36], [2.62, .36], [2.74, .6], [2.7, .92], [1.4, 1.0], [.78, 1.47], [-.98, 1.52], [-1.9, 1.12], [-2.62, 1.04], [-2.73, .62]], glass: [[1.34, .99], [.75, 1.43], [-.95, 1.47], [-1.82, 1.1]], lower: [[-2.65, .36], [2.62, .36], [2.74, .6], [2.72, .76], [-2.72, .76], [-2.73, .62]] },
  gt3rs: { w: 2.0, wheelZ: 1.24, r: .36, body: [[-2.22, .3], [2.2, .3], [2.3, .48], [2.2, .7], [1.2, .82], [.35, 1.2], [-.45, 1.27], [-1.45, 1.06], [-2.18, .9], [-2.3, .55]], glass: [[1.15, .83], [.33, 1.16], [-.45, 1.22], [-1.32, 1.03]] },
  suv: { w: 2.0, wheelZ: 1.55, r: .44, body: [[-2.4, .42], [2.4, .42], [2.5, .8], [2.35, 1.1], [1.4, 1.25], [.9, 1.95], [-2.2, 2.0], [-2.45, 1.5], [-2.5, .8]], glass: [[1.35, 1.25], [.88, 1.9], [-2.1, 1.94], [-2.3, 1.3]] },
  offroad: { w: 1.95, wheelZ: 1.45, r: .52, body: [[-2.1, .55], [2.2, .55], [2.3, 1.0], [2.2, 1.3], [1.0, 1.35], [.85, 2.1], [-2.0, 2.1], [-2.15, 1.4], [-2.2, 1.0]], glass: [[.98, 1.36], [.83, 2.05], [-1.9, 2.05], [-2.05, 1.4]], spare: true },
  moto: { w: .5, wheelZ: .78, r: .34, bike: true },
  rmoto: { w: .5, wheelZ: .8, r: .34, bike: true, rb: 'sport' }, rsuper: { w: .5, wheelZ: .82, r: .35, bike: true, rb: 'super' }, rcross: { w: .5, wheelZ: .8, r: .38, bike: true, rb: 'cross' },
  formel: { w: 1.9, wheelZ: 1.75, r: .36, f1: 'formel' }, proto: { w: 2.05, wheelZ: 1.6, r: .36, f1: 'proto' },
  roller: { w: .5, wheelZ: .62, r: .25, bike: true, scooter: true },
  panzer: { w: 3.4, wheelZ: 2.2, r: .5, tank: true },
  boat: { w: 2.3, wheelZ: 0, r: .3, boat: true },
  fischer: { w: 2.6, wheelZ: 0, r: .3, boat: true, len: 7 }, yacht: { w: 3.6, wheelZ: 0, r: .3, boat: true, len: 12 }, jetski: { w: 1, wheelZ: 0, r: .3, boat: true, len: 2.8 },
  wasen: { w: 2, wheelZ: 0, r: .3, boat: true, len: 8 }, yakata: { w: 3.4, wheelZ: 0, r: .3, boat: true, len: 13 }, atake: { w: 5, wheelZ: 0, r: .3, boat: true, len: 16 },
  kitsune: { w: 3.6, wheelZ: 0, r: .3, boat: true, len: 11 },
  truck: { w: 2.1, wheelZ: 1.6, r: .42, body: [[.9, .4], [2.5, .4], [2.6, .8], [2.5, 1.4], [2.3, 2.5], [.9, 2.55]], glass: [[2.42, 1.55], [2.25, 2.4], [1.2, 2.42], [1.2, 1.55]], cargo: true },
};
function extrudeProfile(pts, width, bevel) {
  const sh = new T.Shape(); pts.forEach(([x, y], i) => i ? sh.lineTo(x, y) : sh.moveTo(x, y)); sh.closePath();
  const g = new T.ExtrudeGeometry(sh, { depth: width - bevel * 2, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel * .8, bevelSegments: 3, curveSegments: 4 });
  g.translate(0, 0, -(width - bevel * 2) / 2); g.rotateY(-Math.PI / 2); g.computeVertexNormals(); return g;
}
const carParts = {};
function carParts0(kind) {
  if (carParts[kind]) return carParts[kind];
  const K2 = CAR_KINDS[kind], L = Math.max(...K2.body.map(p => p[0])), B = Math.min(...K2.body.map(p => p[0]));
  const body = extrudeProfile(K2.body, K2.w, .1);
  const gl = K2.glass.concat([[K2.glass[K2.glass.length - 1][0], K2.glass[0][1]]]);
  const glass = extrudeProfile(K2.glass, K2.w - .06, .04);
  const d = new PB(), y = .55;
  d.box('#2a2a2e', 0, y - .1, L + .02, K2.w - .1, .24, .18).box('#2a2a2e', 0, y - .1, B - .02, K2.w - .1, .24, .18);
  d.box('#1a1a1a', 0, y + .12, L + .05, .7, .16, .04);
  for (const s2 of [1, -1]) {
    d.box('#fffbe6', s2 * (K2.w / 2 - .3), y + .2, L + .02, .42, .14, .06).box('#d0201a', s2 * (K2.w / 2 - .28), y + .25, B - .03, .36, .14, .05);
    if (!K2.cargo) d.box('#222', s2 * (K2.w / 2 + .07), K2.glass[0][1] + .05, K2.glass[0][0] - .25, .12, .1, .18);
    d.box('#d9d9d9', s2 * (K2.w / 2 + .01), .9, .2, .02, .04, .14);
  }
  if (K2.sign) d.box('#f5c24c', 0, 1.62, -.3, .5, .2, .22);
  if (K2.spoiler) { d.box('#111', 0, 1.12, B + .25, K2.w - .2, .05, .35); for (const s2 of [1, -1]) d.box('#111', s2 * .6, .98, B + .3, .06, .26, .1); }
  if (K2.spare) d.cyl('#141416', 0, 1.3, B - .2, .45, .25, Math.PI / 2);
  if (kind === 'maybach') { // großer Chrom-Kühlergrill mit senkrechten Streben, Chromleisten, Kühlerfigur
    d.box('#d8dbe0', 0, .74, L + .04, .78, .42, .06); for (let i = -4; i <= 4; i++) d.box('#9aa0a8', i * .08, .74, L + .075, .025, .36, .02);
    d.box('#e8eaee', 0, .97, L + .02, .82, .04, .08).cyl('#e8eaee', 0, 1.07, L - .2, .025, .12);
    for (const s2 of [1, -1]) { d.box('#e8eaee', s2 * (K2.w / 2 + .005), 1.0, -.25, .02, .03, 3.4).box('#e8eaee', s2 * (K2.w / 2 + .005), .42, 0, .02, .04, 4.4).box('#fffbe6', s2 * (K2.w / 2 - .32), .78, L - .02, .4, .1, .1); }
  }
  if (kind === 'gt3rs') { // runde Scheinwerfer, Haubenschlitze, Seitenlufteinlässe, großer Schwanenhals-Heckflügel
    for (const s2 of [1, -1]) {
      d.cyl('#fffbe6', s2 * (K2.w / 2 - .36), .72, L - .42, .13, .1, Math.PI / 2 - .35).cyl('#222', s2 * (K2.w / 2 - .36), .7, L - .42, .15, .06, Math.PI / 2 - .35);
      d.box('#151515', s2 * (K2.w / 2 + .01), .72, -.95, .03, .22, .5).box('#151515', s2 * .35, .83, L - .75, .3, .02, .35);
      d.box('#1a1a1a', s2 * .42, 1.12, B + .3, .05, .34, .12, 0, -.25).box('#1a1a1a', s2 * .42, 1.3, B + .2, .05, .06, .3);
    }
    d.box('#1a1a1a', 0, 1.36, B + .2, K2.w - .15, .05, .48).box('#1a1a1a', 0, 1.42, B + .02, K2.w - .15, .14, .04);
    for (const s2 of [1, -1]) d.box('#1a1a1a', s2 * (K2.w / 2 - .06), 1.37, B + .2, .03, .22, .5);
    d.box('#151515', 0, .38, L + .1, K2.w - .2, .04, .25);
  }
  if (K2.cargo) d.box('#e6e6e6', 0, 1.65, -.9, K2.w + .1, 2.5, 3.6).box('#9aa3ad', 0, .5, -.9, K2.w - .2, .2, 3.6);
  const wheel = new PB().cyl('#141416', 0, 0, 0, K2.r, .26, 0, 0, Math.PI / 2).cyl('#c9ccd1', .02, 0, 0, K2.r * .58, .27, 0, 0, Math.PI / 2).cyl('#6d7076', .03, 0, 0, K2.r * .2, .28, 0, 0, Math.PI / 2);
  for (let k = 0; k < 5; k++) wheel.box('#9aa0a8', .14, 0, 0, .02, K2.r * 1.05, .06, 0, k * TAU / 5);
  return carParts[kind] = { body, glass, det: d.geo(), wheel: wheel.geo() };
}
const carMats = {};
const carMat = c => carMats[c] || (carMats[c] = new T.MeshStandardMaterial({ color: c, roughness: .22, metalness: .55 }));
const GLASS = new T.MeshStandardMaterial({ color: 0x0c1218, roughness: .12, metalness: .45, transparent: true, opacity: .9 });
const LIGHTMAT = new T.MeshStandardMaterial({ vertexColors: true, roughness: .4, metalness: .3 });
const cars = [];
// Rennwagen der Rennstrecken-Insel: Formel-Wagen und Le-Mans-Prototyp (offenes Rad), GT-Rennwagen nutzt die Supersportwagen-Karosserie
function makeF1(kind, color) {
  const g = new T.Group(); g.rotation.order = 'YXZ'; const b = new PB(), K2 = CAR_KINDS[kind], r = K2.r;
  if (K2.f1 === 'formel') {
    b.box(color, 0, .42, .2, .62, .32, 3.2).box(color, 0, .38, 2.05, .34, .2, 1.1, 0, -.06).box('#f2f2f2', 0, .3, 2.75, .2, .12, .5)
     .box(color, .58, .4, -.35, .5, .34, 1.6).box(color, -.58, .4, -.35, .5, .34, 1.6).box(color, 0, .72, -.75, .5, .42, 1.5, 0, .12)
     .box('#111', 0, .17, 2.8, 2.0, .05, .5).box(color, .95, .25, 2.8, .06, .22, .55).box(color, -.95, .25, 2.8, .06, .22, .55)
     .box('#111', 0, 1.05, -2.0, 1.5, .08, .45).box(color, 0, 1.17, -2.0, 1.55, .12, .5).box('#222', .74, .75, -2.0, .06, .7, .5).box('#222', -.74, .75, -2.0, .06, .7, .5)
     .box('#151515', 0, .58, .45, .5, .1, .8).cyl('#222', 0, .92, .5, .035, .7, 0, 0, Math.PI / 2).box('#222', 0, .82, .9, .06, .3, .06, 0, .3)
     .sph('#f2f2f2', 0, .82, .35, .2, .2, .22).box('#111', 0, .84, .5, .2, .07, .06).box('#ffd23f', 0, .92, .32, .21, .04, .2);
  } else {
    b.box(color, 0, .55, 0, 1.9, .5, 4.6).box(color, 0, .36, 2.35, 1.95, .2, .6).box('#111', 0, .9, .3, 1.0, .45, 1.6, 0, .08).box(color, 0, 1.0, -.8, 1.0, .3, 1.2)
     .box(color, 0, 1.3, -1.6, .06, .9, 1.4).box('#111', 0, 1.3, -2.25, 1.9, .08, .5).box('#222', .7, 1.0, -2.25, .06, .5, .3).box('#222', -.7, 1.0, -2.25, .06, .5, .3)
     .box('#fffbe6', .7, .55, 2.31, .35, .1, .05).box('#fffbe6', -.7, .55, 2.31, .35, .1, .05).box('#d0201a', 0, .62, -2.31, 1.6, .06, .05).box('#f2f2f2', .97, .65, 0, .02, .5, 1.1).box('#f2f2f2', -.97, .65, 0, .02, .5, 1.1);
  }
  const m = new T.Mesh(b.geo(), new T.MeshStandardMaterial({ vertexColors: true, roughness: .35, metalness: .4 })); m.castShadow = true; g.add(m);
  const wg = new PB().cyl('#141416', 0, 0, 0, r, K2.f1 === 'formel' ? .42 : .32, 0, 0, Math.PI / 2).cyl('#c9ccd1', 0, 0, 0, r * .5, (K2.f1 === 'formel' ? .42 : .32) + .01, 0, 0, Math.PI / 2).geo(), wheels = [];
  for (const z of [K2.wheelZ, -K2.wheelZ + .1]) for (const s2 of [1, -1]) { const piv = new T.Group(); piv.position.set(s2 * K2.w / 2, r, z); g.add(piv); const w = new T.Mesh(wg, VCOL); w.castShadow = true; piv.add(w); wheels.push({ piv, w, front: z > 0, s: s2 }); }
  g.userData.wheels = wheels; scene.add(g); return g;
}
function makeBike(kind, color) {
  const K2 = CAR_KINDS[kind], g = new T.Group(); g.rotation.order = 'YXZ';
  const b = new PB(), sc = !!K2.scooter, r = K2.r, z = K2.wheelZ;
  if (sc) { b.box(color, 0, r + .12, 0, .32, .12, 1.0).box(color, 0, r + .45, .5, .34, .7, .18, -.2).box(color, 0, r + .35, -.35, .36, .35, .55).box('#222', 0, r + .58, -.3, .3, .08, .5); }
  else { b.box(color, 0, r + .45, .15, .3, .24, .55, .1).box('#222', 0, r + .5, -.32, .26, .09, .55).box('#555', 0, r + .2, 0, .14, .18, .9).box(color, 0, r + .3, -.6, .2, .12, .35, -.3).cyl('#888', .14, r + .05, -.35, .05, .6, Math.PI / 2 + .1); }
  if (K2.rb === 'sport') b.box(color, 0, r + .55, .5, .36, .45, .55, .35).box('#9fd4ff', 0, r + .85, .62, .3, .16, .06, .5).box(color, 0, r + .55, -.7, .26, .2, .5, -.2).box('#f2f2f2', 0, r + .42, .5, .37, .06, .5, .35);
  if (K2.rb === 'super') b.box(color, 0, r + .5, .45, .4, .55, .8, .25).box('#222', 0, r + .9, .7, .32, .2, .08, .6).box(color, 0, r + .62, -.75, .3, .18, .6, -.15).box('#ffd23f', .21, r + .5, .4, .02, .2, .7).box('#ffd23f', -.21, r + .5, .4, .02, .2, .7).cyl('#888', -.12, r + .3, -.7, .07, .5, Math.PI / 2 + .3);
  if (K2.rb === 'cross') b.box(color, 0, r + .75, .75, .3, .05, .5, -.4).box(color, 0, r + .7, -.75, .25, .06, .7, -.25).box('#f2f2f2', 0, r + .6, .9, .26, .2, .05).box('#222', 0, r + .62, -.1, .28, .1, .7).cyl('#c9a020', 0, r + .2, .85, .03, .7, -.35);
  b.box('#333', 0, r + (sc ? .9 : .75), z - .1, .7, .04, .04).box('#666', 0, r + .45, z - .05, .05, sc ? .9 : .7, .05, -.35).box('#fffbe6', 0, r + (sc ? .78 : .62), z + .05, .14, .12, .06).box('#d0201a', 0, r + .45, -z - .05, .12, .06, .04);
  const m = new T.Mesh(b.geo(), new T.MeshStandardMaterial({ vertexColors: true, roughness: .3, metalness: .5 })); m.castShadow = true; g.add(m);
  const wg = new PB().cyl('#141416', 0, 0, 0, r, .12, 0, 0, Math.PI / 2).cyl('#c9ccd1', 0, 0, 0, r * .55, .13, 0, 0, Math.PI / 2).geo();
  const wheels = [];
  for (const zz of [z, -z]) { const piv = new T.Group(); piv.position.set(0, r, zz); g.add(piv); const w = new T.Mesh(wg, VCOL); w.castShadow = true; piv.add(w); wheels.push({ piv, w, front: zz > 0, s: 1 }); }
  g.userData.wheels = wheels; scene.add(g); return g;
}
function makeBoat(color) {
  const g = new T.Group(); g.rotation.order = 'YXZ';
  const hull = extrudeProfile([[-3, .1], [2.4, .1], [3.6, .9], [-3.1, .9]], 2.2, .12);
  const m = new T.Mesh(hull, carMat(color)); m.castShadow = true; g.add(m);
  const d = new PB(); d.box('#f2f2f2', 0, .95, -.2, 2.0, .08, 4.8).box('#0c1218', 0, 1.35, .9, 1.7, .55, .08, -.5).box('#222', 0, 1.2, -.6, .5, .5, .5).box('#333', 0, .7, -3.1, .4, .7, .3);
  g.add(new T.Mesh(d.geo(), LIGHTMAT)); g.userData.wheels = []; scene.add(g); return g;
}
// Boote & Schiffe aus dem Bootsladen (vorne = +z, Wasserlinie bei y = 0)
function makeShip(kind, color) {
  const g = new T.Group(); g.rotation.order = 'YXZ';
  const hull = (len, w, h, c, bow = .8) => { const m = new T.Mesh(extrudeProfile([[-len / 2, -.15], [len / 2 * bow, -.15], [len / 2, h], [-len / 2 - .1, h]], w, .14), new T.MeshStandardMaterial({ color: c, roughness: .55, metalness: .1 })); m.castShadow = true; g.add(m); };
  const d = new PB(), W = '#f2f2f2', WOOD = '#7a5230', DW = '#4a3020', DARK = '#0c1218', RED = '#c62f2f';
  if (kind === 'fischer') {
    hull(7, 2.6, 1.1, color); d.box(WOOD, 0, 1.12, 0, 2.3, .08, 6.2).box(W, 0, 1.75, -1.1, 1.8, 1.2, 1.8).box(DARK, 0, 1.95, -.2, 1.5, .45, .06).box('#2a6ebb', 0, 2.42, -1.1, 2, .14, 2)
      .cyl('#d8c8a0', 0, 3.1, 1.6, .06, 3.8).box('#d8c8a0', 0, 3.6, 1.2, .04, .04, 1.6).box('#556b2f', .8, 1.35, 2.2, .5, .4, .9).box('#ff7a1a', -.9, 1.3, 2.4, .35, .35, .35);
  } else if (kind === 'yacht') {
    hull(12, 3.6, 1.5, W, .75); d.box(color, 0, 1.2, 0, 3.62, .25, 10.5).box('#e8e0d0', 0, 1.55, -.5, 3.3, .1, 10.2).box(W, 0, 2.2, -1.2, 2.9, 1.2, 6).box(DARK, 0, 2.3, -1.2, 2.95, .5, 5.6)
      .box(W, 0, 3.2, -1.8, 2.3, .8, 3.6).box(DARK, 0, 3.25, -1.8, 2.35, .35, 3.2).box('#9aa3ad', 0, 4, -1.8, .1, .9, .1).box('#2fa6b5', 0, 1.65, -5, 2.2, .1, 1.4);
  } else if (kind === 'jetski') {
    hull(2.8, 1, .55, color, .7); d.box('#222', 0, .75, -.3, .45, .3, 1.1).box('#333', 0, 1, .5, .7, .08, .1).box(W, 0, .62, .9, .8, .1, .6);
  } else if (kind === 'wasen') {
    hull(8, 2, .8, WOOD, .7); d.box(DW, 0, .82, 0, 1.8, .06, 7.2).box('#c9a86a', 0, 1.6, -1.2, 1.7, .06, 2.6, 0, 0, 0).cyl(DW, .8, 1.2, -.1, .04, .8).cyl(DW, -.8, 1.2, -.1, .04, .8).cyl(DW, .8, 1.2, -2.3, .04, .8).cyl(DW, -.8, 1.2, -2.3, .04, .8)
      .add(GEO.prism, '#b89858', 0, 1.85, -1.2, 1, .5, 1.3).sph(RED, .9, 1.5, 1.2, .16, .2, .16).box(DW, -.2, 1.2, -3.8, .06, .06, 2.6, .4, -.5);
  } else if (kind === 'yakata') {
    hull(13, 3.4, 1, '#5a3a22', .8); d.box(DW, 0, 1.02, 0, 3.1, .08, 12.2).box('#f4ecd8', 0, 1.9, -.6, 3, 1.6, 9).box(RED, 0, 1.15, -.6, 3.05, .2, 9.05);
    for (let i = 0; i < 9; i++) d.box(DW, 0, 1.9, -4.6 + i, 3.04, 1.6, .06);
    d.add(GEO.prism, '#2a2a2e', 0, 3.05, -.6, 2.1, .7, 9.6).box('#2a2a2e', 0, 2.75, -.6, 3.6, .08, 9.8);
    for (let i = 0; i < 7; i++) for (const sx of [1.75, -1.75]) d.sph(i % 2 ? '#ffb030' : RED, sx, 2.45, -3.8 + i * 1.07, .17, .24, .17);
  } else if (kind === 'atake') {
    hull(16, 5, 1.6, '#3a2616', .78); d.box('#3a2616', 0, 2.6, -.5, 5, 2, 12).box('#2a1a10', 0, 3.65, -.5, 5.2, .15, 12.2);
    for (let i = 0; i < 6; i++) for (const sx of [2.52, -2.52]) d.box('#111', sx, 2.6, -4.5 + i * 1.7, .06, .35, .6);
    d.box('#f4ecd8', 0, 4.6, -1.5, 3.4, 1.8, 4).add(GEO.pyr, '#222', 0, 5.9, -1.5, 2.9, .9, 3.3).box('#f4ecd8', 0, 6.7, -1.5, 2, 1.1, 2.2).add(GEO.pyr, '#222', 0, 7.55, -1.5, 1.7, .7, 1.9).box('#d4af37', 0, 8, -1.5, .2, .3, .2);
    d.cyl(DW, 0, 7, 3.5, .1, 7).box(W, 0, 7.4, 3.55, 3.6, 3.4, .06).sph(RED, 0, 7.4, 3.6, 1, 1, .05);
    for (const sx of [2.2, -2.2]) d.cyl(DW, sx, 5, -6, .05, 3).box(sx > 0 ? RED : W, sx, 6, -5.5, .05, 1.6, .9);
  } else if (kind === 'kitsune') {
    // Eigenes Piratenschiff „Kitsune-Maru“ mit Fuchs-Galionsfigur
    hull(11, 3.6, 1.8, color, .72); d.box(WOOD, 0, 1.82, 0, 3.3, .08, 10);
    for (const sx of [1.75, -1.75]) d.box(W, sx, 2.15, 0, .1, .5, 9.6);
    d.box(WOOD, 0, 2.7, -3.6, 3.2, 1.7, 2.6).box(DARK, 0, 2.8, -2.28, 2.2, .5, .06).box(W, 0, 3.6, -3.6, 3.3, .12, 2.7)
      .cyl(DW, 0, 5.6, .6, .13, 7.5).box(W, 0, 6, .75, 4.6, 3.4, .1).box(DW, 0, 7.7, .75, 4.8, .12, .12).box(DW, 0, 4.3, .75, 4.8, .12, .12)
      .sph('#ff7a1a', 0, 6.1, .85, .85, .7, .05).add(GEO.cone, '#ff7a1a', -.55, 6.85, .85, .28, .6, .05).add(GEO.cone, '#ff7a1a', .55, 6.85, .85, .28, .6, .05).sph('#fff', 0, 5.85, .9, .45, .3, .04).sph('#111', -.28, 6.2, .91, .09, .07, .03).sph('#111', .28, 6.2, .91, .09, .07, .03)
      .sph('#ff7a1a', 0, 6.1, .65, .85, .7, .05).add(GEO.cone, '#ff7a1a', -.55, 6.85, .65, .28, .6, .05).add(GEO.cone, '#ff7a1a', .55, 6.85, .65, .28, .6, .05).sph('#fff', 0, 5.85, .6, .45, .3, .04).sph('#111', -.28, 6.2, .59, .09, .07, .03).sph('#111', .28, 6.2, .59, .09, .07, .03)
      .box('#111', 0, 9.5, .6, .05, .8, 1.2, 0)
      .sph('#ff7a1a', 0, 2.3, 5.75, .55, .5, .6).add(GEO.cone, '#ff7a1a', -.3, 2.85, 5.7, .14, .4, .14).add(GEO.cone, '#ff7a1a', .3, 2.85, 5.7, .14, .4, .14).sph('#fff', 0, 2.15, 6.2, .25, .2, .3).sph('#111', 0, 2.2, 6.45, .07).sph('#111', -.22, 2.45, 6.15, .06).sph('#111', .22, 2.45, 6.15, .06)
      .add(GEO.cone, '#ff7a1a', 0, 1.7, -5.6, .35, 1.2, .35, 2.2).sph('#fff', 0, 1.25, -6.1, .25);
  }
  const dm = d.mesh(); dm.castShadow = true; g.add(dm);
  g.userData.wheels = []; scene.add(g); return g;
}
function makeCar(kind, color) {
  if (CAR_KINDS[kind].f1) return makeF1(kind, color);
  if (CAR_KINDS[kind].bike) return makeBike(kind, color);
  if (CAR_KINDS[kind].boat) return kind === 'boat' ? makeBoat(color) : makeShip(kind, color);
  if (CAR_KINDS[kind].tank) return makeTank(color);
  const P2 = carParts0(kind), K2 = CAR_KINDS[kind], g = new T.Group(); g.rotation.order = 'YXZ';
  const b = new T.Mesh(P2.body, carMat(kind === 'taxi' ? '#121214' : color)); b.castShadow = true; g.add(b);
  const gl = new T.Mesh(P2.glass, GLASS); g.add(gl); g.userData.glass = gl;
  if (K2.lower) { if (!P2.lower) P2.lower = extrudeProfile(K2.lower, K2.w + .012, .1); const lo = new T.Mesh(P2.lower, carMat(kind === 'maybach' ? '#b9bec6' : color)); lo.castShadow = true; g.add(lo); g.userData.lower = lo; }
  g.add(new T.Mesh(P2.det, LIGHTMAT));
  const wheels = [];
  for (const s2 of [1, -1]) for (const z of [K2.wheelZ, -K2.wheelZ + (K2.cargo ? -.9 : 0)]) {
    const piv = new T.Group(); piv.position.set(s2 * (K2.w / 2 - .12), K2.r, z); g.add(piv);
    const w = new T.Mesh(P2.wheel, VCOL); w.rotation.y = s2 > 0 ? 0 : Math.PI; w.castShadow = true; piv.add(w);
    wheels.push({ piv, w, front: z > 0, s: s2 });
  }
  g.userData.wheels = wheels;
  scene.add(g); return g;
}
function spinWheels(c, speed, dt, steer = 0) {
  for (const w of c.mesh.userData.wheels) { w.w.rotation.x += speed * dt / CAR_KINDS[c.kind].r * w.s; if (w.front) w.piv.rotation.y = steer; }
}
function buildCars() {
  const colors = ['#b3201f', '#f2f2f2', '#1f4e9c', '#1b1b1f', '#e0a020', '#2f5a3a', '#9aa3ad', '#c9c9cf', '#ff7a1a', '#3a2a5a', '#f2f2f2', '#2b2f3a'];
  for (const r of roads) {
    const n = Math.max(1, Math.round(r.len / 200));
    for (let i = 0; i < n; i++) {
      const kind = pick(['sedan', 'sedan', 'kei', 'kei', 'taxi', 'sport', 'truck', 'suv', 'super']);
      const c = { kind, mesh: makeCar(kind, pick(colors)), road: r, s: rand() * r.len, dir: rand() < .5 ? 1 : -1, speed: kind === 'truck' ? 13 + rand() * 4 : 15 + rand() * 11, ai: true, pos: new T.Vector3(), yaw: 0, pitch: 0, roll: 0, type: 'car', vs: 0 };
      cars.push(c);
    }
  }
  // geparkte Autos in Städten
  for (const p of places) if (p.type === 'city') for (let i = 0; i < 6; i++) {
    for (let a = 0; a < 20; a++) {
      const ang = rand() * TAU, d = 12 + rand() * (p.size - 10), x = p.x + Math.sin(ang) * d, z = p.z + Math.cos(ang) * d;
      if (overlapsCollider(x, z, 2.6, 2.6, .5) || inReserved(x, z, 3) || onRoad(x, z)) continue;
      const kind = pick(['sedan', 'kei', 'sport', 'taxi', 'suv', 'offroad', 'super', 'moto', 'roller', 'maybach', 'gt3rs']), m = makeCar(kind, pick(colors));
      const c = { kind, mesh: m, ai: false, parked: true, pos: new T.Vector3(x, groundAt(x, z), z), yaw: rand() * TAU, pitch: 0, roll: 0, type: 'car', speed: 0 };
      m.position.copy(c.pos); m.rotation.set(0, c.yaw, 0); cars.push(c); break;
    }
  }
}
const _rp = new T.Vector3(), _rp2 = new T.Vector3();
function updateAICar(c, dt) {
  c.s += c.dir * c.speed * dt;
  if (c.s > c.road.len - 4) { c.s = c.road.len - 4; c.dir = -1; } else if (c.s < 4) { c.s = 4; c.dir = 1; }
  roadPoint(c.road, c.s, _rp); roadPoint(c.road, c.s + c.dir * 3, _rp2);
  const dx = _rp2.x - _rp.x, dz = _rp2.z - _rp.z, l = Math.hypot(dx, dz) || 1;
  const yaw = Math.atan2(dx, dz);
  c.pos.set(_rp.x + dz / l * 1.8, _rp.y, _rp.z - dx / l * 1.8); // Linksverkehr
  c.yaw = yaw; c.pitch = -Math.atan2(_rp2.y - _rp.y, 3);
  c.mesh.position.copy(c.pos); c.mesh.rotation.set(c.pitch, yaw, 0);
  const near = c.pos.distanceToSquared(P.pos) < 360000; c.mesh.visible = near;
  if (near && c.pos.distanceToSquared(P.pos) < 40000) spinWheels(c, c.speed, dt);
}

const PLANE_INFO = {
  prop: { name: 'Propellerflugzeug', max: 52, acc: 4.5, stall: 22, turn: .9, gear: 1.15, price: 1000, desc: 'Leicht zu fliegen. Gratis – steht an jedem Flughafen!', color: '#d7263d' },
  heli: { name: 'Helikopter', max: 55, heli: true, gear: 1.45, price: 2000, desc: 'Kann in der Luft stehen bleiben.', color: '#f2a516' },
  jet: { name: 'Privatjet', max: 95, acc: 7, stall: 30, turn: .75, gear: 1.3, price: 3000, desc: 'Sehr schnell über ganz Japan.', color: '#1f4e9c' },
  stunt: { name: 'Kunstflug-Doppeldecker', max: 68, acc: 7, stall: 18, turn: 1.7, gear: 1.1, price: 2500, desc: 'Super wendig für Loopings und Rollen.', color: '#e0a020' },
  airliner: { name: 'Jumbojet', max: 100, acc: 4, stall: 36, turn: .45, gear: 2.7, price: 12000, desc: 'Riesiges Passagierflugzeug mit vier Triebwerken.', color: '#1f4e9c' },
  blackbird: { name: 'Blackbird Spionagejet', max: 165, acc: 9, stall: 38, turn: .6, gear: 1.5, price: 25000, desc: 'Der schnellste Jet im Spiel! Schwarz, lang und fliegt sehr hoch. Mit der Spionagekamera (Linksklick / Schlag) fotografierst du feindliche Tempel und bekommst Yen.', color: '#16171b' },
  fighter: { name: 'Kampfjet', max: 125, acc: 11, stall: 32, turn: 1.25, gear: 1.2, price: 6000, desc: 'Extrem schnell, feuert Raketen (Linksklick / Schlag).', color: '#5c6670' },
};
// Realistischere Flugzeuge: runder Rumpf (Lathe), gepfeilte Flügel, Triebwerke, Cockpitglas, Fenster, Fahrwerk, Positionslichter
const PLANE_MATS = {};
function pmat(c, o = {}) { const k = c + JSON.stringify(o); return PLANE_MATS[k] || (PLANE_MATS[k] = new T.MeshStandardMaterial(Object.assign({ color: c, roughness: .35, metalness: .35, side: T.DoubleSide }, o))); }
function fuselageGeo(len, r, nose, tail, tailR = .12, seg = 20) {
  const z0 = -len / 2, z1 = len / 2, pts = [];
  pts.push(new T.Vector2(tailR * .4, z0));
  for (let i = 0; i <= 6; i++) { const t = i / 6; pts.push(new T.Vector2(tailR + (r - tailR) * Math.sin(t * Math.PI / 2), z0 + t * tail)); }
  for (let i = 0; i <= 8; i++) { const t = i / 8; pts.push(new T.Vector2(r * Math.cos(t * Math.PI / 2) ** .7 + .001, z1 - nose + t * nose)); }
  const g = new T.LatheGeometry(pts, seg); g.rotateX(Math.PI / 2); return g;
}
function wingGeo(span, rc, tc, sweep, th = .12) {
  // halber Flügel, Wurzel bei x = 0, Spitze bei x = span; Vorderkante zeigt nach +z
  const s = new T.Shape(); s.moveTo(0, rc / 2); s.lineTo(span, rc / 2 - sweep); s.lineTo(span, rc / 2 - sweep - tc); s.lineTo(0, -rc / 2); s.closePath();
  const g = new T.ExtrudeGeometry(s, { depth: th, bevelEnabled: true, bevelThickness: th * .4, bevelSize: th * .35, bevelSegments: 2 });
  g.translate(0, 0, -th / 2); g.rotateX(-Math.PI / 2); g.computeVertexNormals(); return g; // Form-y wird zu -z … daher Vorderkante nach -z: unten korrigiert
}
function finGeo(h, rc, tc, sweep, th = .1) {
  const s = new T.Shape(); s.moveTo(-rc / 2, 0); s.lineTo(rc / 2, 0); s.lineTo(rc / 2 - sweep + tc - tc, h); s.lineTo(rc / 2 - sweep - tc, h); s.closePath();
  const g = new T.ExtrudeGeometry(s, { depth: th, bevelEnabled: true, bevelThickness: th * .3, bevelSize: th * .3, bevelSegments: 1 });
  g.translate(0, 0, -th / 2); g.rotateY(-Math.PI / 2); g.computeVertexNormals(); return g; // Form-x wird zu +z
}
function planeMesh(kind, col) {
  const info = PLANE_INFO[kind], A = col || info.color, grp = new T.Group(); grp.rotation.order = 'YXZ';
  const WHITE = pmat('#f2f4f6'), ACC = pmat(A), DARK = pmat('#23262b', { roughness: .6 }), METAL = pmat('#b9c0c8', { metalness: .8, roughness: .25 });
  const GLASS = pmat('#16222e', { metalness: .9, roughness: .08, transparent: true, opacity: .88 }), TIRE = pmat('#151515', { roughness: .9, metalness: 0 });
  const add = (geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.scale.set(sx, sy, sz); m.castShadow = true; grp.add(m); return m; };
  const wing = (span, rc, tc, sweep, th, mat, x, y, z, dih = 0) => { for (const s of [1, -1]) { const g = wingGeo(span, rc, tc, sweep, th); g.scale(1, 1, -1); const m = add(g, mat, x * s, y, z, 0, 0, dih * s); m.scale.x = s; } };
  const fin = (h, rc, tc, sweep, th, mat, x, y, z, rz = 0) => add(finGeo(h, rc, tc, sweep, th), mat, x, y, z, 0, 0, rz);
  const wheel = (x, y, z, r = .25, w = .16) => { add(new T.CylinderGeometry(r, r, w, 14), TIRE, x, y, z, 0, 0, Math.PI / 2); add(new T.CylinderGeometry(r * .45, r * .45, w + .02, 10), METAL, x, y, z, 0, 0, Math.PI / 2); };
  const strut = (x, y0, y1, z, r = .05) => add(new T.CylinderGeometry(r, r, Math.abs(y1 - y0), 6), METAL, x, (y0 + y1) / 2, z);
  const light = (c, x, y, z) => add(new T.SphereGeometry(.09, 8, 6), new T.MeshBasicMaterial({ color: c }), x, y, z);
  const windows = (n, z0, dz, y, xr, w = .22, h = .28) => { const g = new T.BoxGeometry(.04, h, w); for (let i = 0; i < n; i++) for (const s of [1, -1]) add(g, GLASS, xr * s, y, z0 + i * dz); };
  let prop = null;
  if (kind === 'prop') {
    // Hochdecker wie eine kleine Reisemaschine
    add(fuselageGeo(7.8, .66, 1.1, 4.2, .14), WHITE, 0, 0, -.4, 0, 0, 0, 1, 1.12, 1);
    add(new T.CylinderGeometry(.6, .66, .9, 20), ACC, 0, 0, 3.05, Math.PI / 2);
    add(new T.ConeGeometry(.24, .55, 14), METAL, 0, 0, 3.75, Math.PI / 2);
    add(new T.BoxGeometry(1.36, .08, 5.6), ACC, 0, -.12, -.6);
    add(new T.SphereGeometry(.62, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), GLASS, 0, .38, 1.55, -.25, 0, 0, 1.02, .7, 1.4);
    windows(2, -.1, .9, .42, .62, .65, .36);
    wing(5.4, 1.6, 1.15, .15, .14, ACC, .2, .86, .9, .03);
    add(new T.BoxGeometry(.7, .16, 1.55), WHITE, 0, .86, .9);
    for (const s of [1, -1]) { const st = add(new T.CylinderGeometry(.04, .04, 2.4, 6), METAL, 1.25 * s, .1, .9, 0, 0, -1.08 * s); }
    fin(1.5, 1.3, .7, .8, .1, ACC, 0, .3, -4.0);
    wing(1.7, .95, .6, .25, .08, WHITE, 0, .2, -4.1);
    for (const s of [1, -1]) { strut(1.0 * s, -.35, -.85, 1.0); wheel(1.0 * s, -.9, 1.0); add(new T.SphereGeometry(.3, 12, 8), ACC, 1.0 * s, -.82, 1.0, 0, 0, 0, .55, .7, 1.2); }
    strut(0, -.4, -.8, 2.9); wheel(0, -.9, 2.9, .22, .12);
    light('#ff2a2a', -5.65, .88, .9); light('#2aff4a', 5.65, .88, .9); light('#ffffff', 0, 1.82, -4.55);
    const pg = new T.Group(); pg.add(new T.Mesh(new T.BoxGeometry(.14, 3.0, .07), DARK)); pg.children[0].rotation.y = .3; pg.position.set(0, 0, 4.05); grp.add(pg); prop = pg;
  } else if (kind === 'jet') {
    // Privatjet mit Heck-Triebwerken und T-Leitwerk
    add(fuselageGeo(13, .95, 2.6, 4.2, .25), WHITE, 0, 0, 0);
    add(new T.SphereGeometry(.92, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2.4), GLASS, 0, .15, 4.6, -.55, 0, 0, .95, .55, .9);
    add(new T.BoxGeometry(.06, .22, 9), ACC, .9, .05, -.3); add(new T.BoxGeometry(.06, .22, 9), ACC, -.9, .05, -.3);
    windows(7, -2.4, .85, .38, .9, .3, .3);
    wing(5.4, 2.6, 1.0, 1.7, .16, WHITE, .5, -.45, .2, .08);
    for (const s of [1, -1]) { fin(.8, .7, .35, .4, .06, ACC, 5.9 * s, -.0, -1.2, -.15 * s); }
    for (const s of [1, -1]) { add(new T.CylinderGeometry(.48, .42, 2.6, 16), METAL, 1.45 * s, .45, -3.5, Math.PI / 2); add(new T.CylinderGeometry(.38, .38, .05, 16), DARK, 1.45 * s, .45, -2.2, Math.PI / 2); add(new T.BoxGeometry(.7, .18, .9), WHITE, 1.0 * s, .45, -3.5); }
    fin(2.6, 2.3, 1.1, 1.6, .14, ACC, 0, .55, -5.3);
    wing(2.2, 1.1, .6, .5, .09, ACC, 0, 3.05, -6.5);
    for (const s of [1, -1]) { strut(1.5 * s, -.6, -1.05, -.2); wheel(1.5 * s, -1.05, -.2, .3, .2); }
    strut(0, -.7, -1.05, 4.4); wheel(0, -1.05, 4.4, .25, .16);
    light('#ff2a2a', -5.95, -.2, -.6); light('#2aff4a', 5.95, -.2, -.6); light('#ffffff', 0, 3.1, -7.1);
  } else if (kind === 'fighter') {
    // Kampfjet: spitze Nase, Deltaflügel, zwei schräge Seitenleitwerke, Lufteinlässe, Nachbrenner
    const GR = pmat(col || '#6b747d', { metalness: .5, roughness: .45 }), GR2 = pmat(col ? '#' + new T.Color(col).multiplyScalar(.8).getHexString() : '#58616a', { metalness: .5, roughness: .45 });
    add(fuselageGeo(12.5, .82, 4.4, 2.6, .55), GR, 0, 0, 0, 0, 0, 0, 1.15, .9, 1);
    add(new T.SphereGeometry(.55, 16, 10), GLASS, 0, .58, 2.6, 0, 0, 0, .8, .7, 2.4);
    for (const s of [1, -1]) { add(new T.BoxGeometry(.6, .8, 3.4), GR2, .95 * s, -.15, .2); add(new T.BoxGeometry(.5, .66, .08), DARK, .95 * s, -.15, 1.92); }
    wing(4.4, 5.2, 1.1, 3.6, .12, GR, .7, -.15, -.6);
    wing(1.9, 1.8, .8, 1.0, .08, GR2, .6, -.1, -5.3);
    for (const s of [1, -1]) fin(2.0, 2.2, .9, 1.4, .08, GR, .7 * s, .4, -4.3, -.35 * s);
    add(new T.CylinderGeometry(.55, .6, .9, 16), DARK, 0, 0, -6.4, Math.PI / 2);
    add(new T.CylinderGeometry(.45, .45, .05, 16), new T.MeshBasicMaterial({ color: '#ff8a2a' }), 0, 0, -6.86, Math.PI / 2);
    for (const s of [1, -1]) { add(new T.CylinderGeometry(.11, .11, 2.4, 8), WHITE, 3.0 * s, -.45, -.2, Math.PI / 2); add(new T.ConeGeometry(.11, .4, 8), pmat('#c62f2f'), 3.0 * s, -.45, 1.2, Math.PI / 2); }
    add(new T.ConeGeometry(.12, .6, 8), DARK, 0, 0, 6.5, Math.PI / 2);
    for (const s of [1, -1]) { strut(1.2 * s, -.5, -.95, -.8); wheel(1.2 * s, -.98, -.8, .24, .16); }
    strut(0, -.5, -.95, 3.6); wheel(0, -.98, 3.6, .2, .12);
    light('#ff2a2a', -5.05, -.15, -3.4); light('#2aff4a', 5.05, -.15, -3.4);
  } else if (kind === 'blackbird') {
    // Spionagejet: sehr langer schmaler Rumpf mit Kanten, Deltaflügel, zwei große Triebwerke mit Spitzkegeln, zwei schräge Leitwerke, Tandem-Cockpit
    const BK = pmat('#17181c', { metalness: .35, roughness: .55 }), BK2 = pmat('#202228', { metalness: .4, roughness: .5 });
    add(fuselageGeo(22, .9, 9, 3, .45), BK, 0, 0, 0, 0, 0, 0, 1.05, .72, 1);
    for (const s of [1, -1]) add(new T.BoxGeometry(1.2, .06, 12), BK2, .75 * s, -.12, 4.6, 0, .05 * s, 0);
    add(new T.SphereGeometry(.42, 14, 10), GLASS, 0, .5, 5.6, 0, 0, 0, .75, .6, 1.8);
    add(new T.SphereGeometry(.42, 14, 10), GLASS, 0, .5, 3.9, 0, 0, 0, .75, .6, 1.6);
    wing(5.6, 10, 1.6, 8.4, .14, BK, .8, -.12, -3.2);
    for (const s of [1, -1]) {
      add(new T.CylinderGeometry(.82, .78, 9.5, 18), BK2, 3.3 * s, -.1, -4.2, Math.PI / 2);
      add(new T.ConeGeometry(.6, 2.2, 16), METAL, 3.3 * s, -.1, 1.65, Math.PI / 2);
      add(new T.CylinderGeometry(.62, .62, .06, 16), new T.MeshBasicMaterial({ color: '#ff8a2a' }), 3.3 * s, -.1, -8.98, Math.PI / 2);
      fin(2.3, 2.6, 1.2, 1.4, .08, BK, 3.3 * s, .6, -6.6, -.28 * s);
    }
    add(new T.ConeGeometry(.1, 1.2, 8), DARK, 0, 0, 11.4, Math.PI / 2);
    for (const s of [1, -1]) { strut(3.3 * s, -.85, -1.2, -3.4); wheel(3.3 * s, -1.23, -3.4, .27, .2); }
    strut(0, -.55, -1.2, 6.5); wheel(0, -1.25, 6.5, .22, .14);
    light('#ff2a2a', -6.4, -.12, -8.2); light('#2aff4a', 6.4, -.12, -8.2);
  } else if (kind === 'airliner') {
    // Großes Passagierflugzeug: vier Triebwerke, gepfeilte Flügel, Fensterreihen, Buckel vorne
    add(fuselageGeo(28, 1.8, 4.4, 8, .35, 24), WHITE, 0, .5, 0);
    add(new T.SphereGeometry(1.3, 16, 10), WHITE, 0, 1.55, 8.2, 0, 0, 0, 1, .75, 4.2);
    add(new T.BoxGeometry(.1, .45, 20), ACC, 1.79, .15, -1.0); add(new T.BoxGeometry(.1, .45, 20), ACC, -1.79, .15, -1.0);
    add(new T.BoxGeometry(3.3, .5, 20), ACC, 0, -1.1, -1.0, 0, 0, 0, .9, 1, 1);
    windows(24, -11, .9, 1.05, 1.72, .3, .36); windows(6, 6.5, .9, 2.35, 1.08, .3, .3);
    add(new T.SphereGeometry(1.1, 16, 8, 0, Math.PI * 2, 0, Math.PI / 3), GLASS, 0, 1.25, 12.2, -1.2, 0, 0, 1, .7, .6);
    wing(14, 6.2, 1.6, 7.5, .3, WHITE, 1.2, -.55, 2.2, .09);
    for (const s of [1, -1]) { fin(1.3, 1.4, .6, .6, .08, ACC, 15.0 * s, .7, -5.2, -.25 * s); for (const k of [5.2, 9.8]) { const zz = 1.8 - k * .52; add(new T.CylinderGeometry(.82, .7, 3.6, 18), METAL, k * s, -1.25 + k * .09 * .6, zz, Math.PI / 2); add(new T.CylinderGeometry(.66, .66, .06, 16), DARK, k * s, -1.25 + k * .09 * .6, zz + 1.82, Math.PI / 2); add(new T.BoxGeometry(.25, .7, 2), WHITE, k * s, -.65 + k * .05, zz - .3); } }
    fin(6.2, 6.4, 2.6, 4.8, .3, ACC, 0, 1.6, -11.0);
    wing(6.2, 3.6, 1.4, 2.8, .2, WHITE, .5, 1.0, -12.2, .1);
    for (const s of [1, -1]) for (const z of [0, -1.4]) { strut(2.4 * s, -1.0, -2.2, z, .12); wheel(2.2 * s, -2.2, z, .5, .3); wheel(2.65 * s, -2.2, z, .5, .3); }
    strut(0, -1.1, -2.2, 10.5, .1); wheel(0, -2.25, 10.5, .45, .3);
    light('#ff2a2a', -15.3, .9, -5.4); light('#2aff4a', 15.3, .9, -5.4); light('#ffffff', 0, -.2, -14.3); light('#ff2a2a', 0, 7.8, -12.8);
  } else if (kind === 'stunt') {
    // Doppeldecker mit Sternmotor und Radverkleidungen
    add(fuselageGeo(6.2, .66, .8, 3.4, .14), ACC, 0, 0, -.3, 0, 0, 0, 1, 1.05, 1);
    add(new T.CylinderGeometry(.72, .72, .55, 20), DARK, 0, 0, 2.6, Math.PI / 2);
    add(new T.ConeGeometry(.22, .5, 14), pmat('#c62f2f'), 0, 0, 3.05, Math.PI / 2);
    for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2; add(new T.CylinderGeometry(.09, .09, .3, 6), METAL, Math.sin(a) * .58, Math.cos(a) * .58, 2.55, Math.PI / 2); }
    add(new T.SphereGeometry(.42, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), GLASS, 0, .48, .55, -.3, 0, 0, .9, .6, 1);
    wing(4.4, 1.45, 1.1, .1, .1, WHITE, .3, -.3, .9, .06);
    wing(4.7, 1.45, 1.1, .1, .1, WHITE, .3, 1.3, 1.05, .0);
    for (const s of [1, -1]) for (const x of [1.3, 3.6]) add(new T.CylinderGeometry(.04, .04, 1.65, 6), pmat('#5a3a22'), x * s, .5, .95);
    add(new T.BoxGeometry(9.2, .02, .22), pmat('#c62f2f'), 0, 1.37, .5);
    fin(1.3, 1.1, .6, .5, .08, pmat('#c62f2f'), 0, .25, -3.2);
    wing(1.5, .85, .55, .2, .07, WHITE, 0, .15, -3.3);
    for (const s of [1, -1]) { strut(.9 * s, -.4, -.85, 1.0); add(new T.SphereGeometry(.3, 12, 8), pmat('#c62f2f'), .9 * s, -.85, 1.0, 0, 0, 0, .55, .75, 1.3); wheel(.9 * s, -.88, 1.0, .25, .14); }
    wheel(0, -.45, -3.0, .1, .06);
    const pg = new T.Group(); pg.add(new T.Mesh(new T.BoxGeometry(.13, 2.4, .07), DARK)); pg.position.set(0, 0, 3.3); grp.add(pg); prop = pg;
  } else if (kind === 'heli') {
    add(new T.SphereGeometry(1.3, 20, 14), ACC, 0, 0, 0, 0, 0, 0, 1, .95, 1.55);
    add(new T.SphereGeometry(1.06, 18, 12, 0, Math.PI * 2, 0, Math.PI / 1.8), GLASS, 0, .1, .95, 1.1, 0, 0, 1, 1, 1.1);
    add(new T.CylinderGeometry(.16, .3, 5, 10), ACC, 0, .3, -3.6, Math.PI / 2 + .06);
    fin(1.5, 1.0, .5, .6, .1, ACC, 0, .4, -5.9); wing(.9, .55, .35, .1, .06, ACC, 0, .3, -5.5);
    add(new T.CylinderGeometry(.5, .5, .06, 14), DARK, .14, .9, -6.1, 0, 0, Math.PI / 2);
    add(new T.BoxGeometry(1.2, .5, 1.6), ACC, 0, 1.05, -.3);
    for (const s of [1, -1]) { add(new T.CylinderGeometry(.06, .06, 3.6, 8), METAL, .9 * s, -1.4, 0, Math.PI / 2); for (const z of [.8, -.8]) add(new T.CylinderGeometry(.04, .04, .7, 6), METAL, .82 * s, -1.08, z, 0, 0, .25 * s); }
    add(new T.CylinderGeometry(.18, .22, .5, 10), DARK, 0, 1.45, 0);
    light('#ff2a2a', -1.25, .2, 0); light('#2aff4a', 1.25, .2, 0);
    const pg = new T.Group(); pg.add(new T.Mesh(new T.BoxGeometry(11, .05, .32), DARK)); pg.add(new T.Mesh(new T.BoxGeometry(.32, .05, 11), DARK)); pg.position.set(0, 1.7, 0); grp.add(pg); prop = pg;
  }
  if (prop) grp.userData.prop = prop;
  return grp;
}
// Blackbird-Spionagekamera: fotografiert feindliche Tempel in der Nähe (einmal pro Tempel Belohnung)
function spyPhoto(v) {
  if ((v.spyCd || 0) > G.time) return; v.spyCd = G.time + 1.2;
  sfx('buy'); const fl = $('ykfade'); if (fl) { fl.style.background = '#fff'; fl.style.opacity = '.7'; setTimeout(() => { fl.style.opacity = '0'; setTimeout(() => fl.style.background = '', 600); }, 90); }
  const alt = v.pos.y - Math.max(heightAt(v.pos.x, v.pos.z), 0), R = 250 + Math.min(alt, 600);
  S.spyPics = S.spyPics || [];
  const seen = etemples.filter(t => !S.destroyed.includes(t.id) && Math.hypot(t.x - v.pos.x, t.z - v.pos.z) < R);
  const fresh = seen.filter(t => !S.spyPics.includes(t.id)), foes = enemies.filter(e => !e.dead && e.mesh && Math.hypot(e.mesh.position.x - v.pos.x, e.mesh.position.z - v.pos.z) < R).length;
  if (!seen.length) { msg('📸 Spionagefoto: hier ist kein feindlicher Tempel' + (foes ? ' – aber ' + foes + ' Gegner gesehen' : '') + '. Fliege höher, dann sieht die Kamera weiter!'); return; }
  if (!fresh.length) { msg('📸 ' + seen.map(t => t.name).join(', ') + ' hast du schon fotografiert.'); return; }
  const prize = fresh.length * 800; S.yen += prize; addXp(fresh.length * 120);
  for (const t of fresh) S.spyPics.push(t.id);
  msg('📸 Geheimes Foto von ' + fresh.map(t => t.name).join(', ') + '! +¥' + prize + ' · ' + S.spyPics.length + '/' + etemples.length + ' Feind-Tempel ausspioniert', true); save();
}
const planes = [];

/* ================= Münzen ================= */
const COINS = 500;
let coinMesh; const coins = [];
function buildCoins() {
  coinMesh = new T.InstancedMesh(new T.CylinderGeometry(.5, .5, .12, 18).rotateX(Math.PI / 2), new T.MeshStandardMaterial({ color: 0xf5c24c, metalness: .7, roughness: .3, emissive: 0x5a3a00 }), COINS);
  coinMesh.frustumCulled = false; scene.add(coinMesh);
  for (let i = 0; i < COINS; i++) coins.push({ x: 0, y: -999, z: 0, on: false, val: 10, t: 0 });
  for (let i = 0; i < 320; i++) worldCoin(coins[i]);
}
function worldCoin(c) {
  for (let a = 0; a < 40; a++) {
    let x, z;
    if (rand() < .6) { const r = pick(roads), s = rand() * r.len; roadPoint(r, s, _v); x = _v.x + (rand() - .5) * 30; z = _v.z + (rand() - .5) * 30; }
    else { const p = pick(places); x = p.x + (rand() - .5) * p.size * 1.6; z = p.z + (rand() - .5) * p.size * 1.6; }
    const h = groundAt(x, z); if (h < .5 || overlapsCollider(x, z, .5, .5, .5)) continue;
    Object.assign(c, { x, z, y: h + 1.1, on: true, val: 10, world: true }); return;
  }
}
function dropCoins(x, y, z, total) {
  const n = Math.min(8, Math.ceil(total / 10));
  for (let k = 0; k < n; k++) {
    const c = coins.find(c => !c.on && !c.world) || coins.find(c => !c.on); if (!c) return;
    const a = rand() * TAU, d = rand() * 2.5;
    Object.assign(c, { x: x + Math.sin(a) * d, z: z + Math.cos(a) * d, y: groundAt(x, z) + 1.1, on: true, val: Math.round(total / n), world: false, t: 0 });
  }
}

/* ================= Audio ================= */
let actx = null, aMaster = null;
function aOut(a) { if (!aMaster || aMaster.context !== a) { aMaster = a.createGain(); aMaster.connect(a.destination); } return aMaster; } // alle Töne laufen hierüber – so kann die Aufnahme sie mitschneiden
function audio() { if (!actx) { try { actx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { actx = null; } } if (actx && actx.state === 'suspended') actx.resume().catch(() => { }); return actx; }
function sfx(type) {
  const a = actx; if (!a || a.state !== 'running') return;
  const t = a.currentTime, g = a.createGain(); g.connect(aOut(a));
  const osc = (f, ty, dur, vol, f2) => { const o = a.createOscillator(); o.type = ty; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur); const gg = a.createGain(); gg.gain.setValueAtTime(vol, t); gg.gain.exponentialRampToValueAtTime(.0001, t + dur); o.connect(gg); gg.connect(g); o.start(t); o.stop(t + dur); };
  const noise = (dur, vol, fq = 800) => { const len = a.sampleRate * dur, bf = a.createBuffer(1, len, a.sampleRate), d = bf.getChannelData(0); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len); const s = a.createBufferSource(); s.buffer = bf; const f = a.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = fq; const gg = a.createGain(); gg.gain.value = vol; s.connect(f); f.connect(gg); gg.connect(g); s.start(t); };
  if (type === 'coin') { osc(1320, 'square', .08, .05); setTimeout(() => sfx('coin2'), 70); }
  else if (type === 'coin2') osc(1760, 'square', .12, .05);
  else if (type === 'hit') noise(.12, .3, 1500);
  else if (type === 'ding') { osc(1046, 'sine', .9, .12); setTimeout(() => osc(784, 'sine', 1.1, .1), 0); }
  else if (type === 'beep') osc(880, 'square', .06, .03);
  else if (type === 'thud') { osc(70, 'sine', .4, .3, 40); noise(.2, .15, 300); }
  else if (type === 'beat') { osc(55, 'sine', .16, .35, 40); setTimeout(() => sfx('beat2'), 180); }
  else if (type === 'beat2') osc(50, 'sine', .14, .25, 38);
  else if (type === 'door') noise(.5, .12, 500);
  else if (type === 'rumble') { noise(.3, .07, 160); osc(48, 'sine', .25, .08, 40); }
  else if (type === 'teke') { noise(.04, .22, 2600); setTimeout(() => noise(.04, .18, 2200), 90); }
  else if (type === 'popo') { osc(150, 'sine', .28, .22, 130); setTimeout(() => sfx('popo2'), 420); }
  else if (type === 'popo2') osc(146, 'sine', .3, .2, 125);
  else if (type === 'taiko') { osc(62, 'sine', .7, .45, 40); noise(.15, .2, 200); }
  else if (type === 'giggle') { for (let i = 0; i < 4; i++) setTimeout(() => sfx('gig1'), i * 120); }
  else if (type === 'gig1') osc(980, 'triangle', .09, .05, 1300);
  else if (type === 'wind') noise(2.2, .09, 350);
  else if (type === 'scare') { noise(1.2, .5, 2400); osc(220, 'sawtooth', 1.1, .25, 70); osc(233, 'sawtooth', 1.1, .2, 60); }
  else if (type === 'punch') noise(.08, .18, 600);
  else if (type === 'fire') { noise(.35, .25, 900); osc(220, 'sawtooth', .3, .05, 80); }
  else if (type === 'zap') osc(900, 'sawtooth', .25, .08, 120);
  else if (type === 'beam') { osc(140, 'sawtooth', .7, .12, 600); noise(.6, .2, 3000); }
  else if (type === 'boom') noise(.9, .6, 400);
  else if (type === 'buy') { osc(660, 'triangle', .12, .12); setTimeout(() => { const t2 = a.currentTime; const o = a.createOscillator(); o.type = 'triangle'; o.frequency.value = 990; const gg = a.createGain(); gg.gain.setValueAtTime(.12, t2); gg.gain.exponentialRampToValueAtTime(.0001, t2 + .25); o.connect(gg); gg.connect(aOut(a)); o.start(); o.stop(t2 + .25); }, 110); }
  else if (type === 'jump') osc(300, 'sine', .15, .08, 600);
  else if (type === 'heal') osc(500, 'sine', .5, .1, 1200);
  else if (type === 'hurt') osc(200, 'square', .2, .08, 90);
}
let engine = null;
function engineSound(on, speed) {
  const a = actx; if (!a || a.state !== 'running') return;
  if (on && !engine) { const o = a.createOscillator(), g = a.createGain(), f = a.createBiquadFilter(); o.type = 'sawtooth'; f.type = 'lowpass'; f.frequency.value = 400; g.gain.value = 0; o.connect(f); f.connect(g); g.connect(aOut(a)); o.start(); engine = { o, g }; }
  if (engine) { engine.o.frequency.setTargetAtTime(on ? 45 + speed * 2.2 : 40, a.currentTime, .1); engine.g.gain.setTargetAtTime(on ? .045 : 0, a.currentTime, .15); }
}

/* ================= Kräfte ================= */
const POWERS = [
  { id: 'fire', cat: 'magic', name: 'Feuerball', price: 150, mana: 12, cd: .45, color: '#ff6a1a', desc: 'Wirft eine explodierende Feuerkugel.' },
  { id: 'ice', cat: 'magic', name: 'Eislanze', price: 300, mana: 16, cd: .5, color: '#8fe3ff', desc: 'Schneller Eisspeer, verlangsamt Gegner.' },
  { id: 'heal', cat: 'magic', name: 'Heilzauber', price: 250, mana: 30, cd: 3, color: '#62f08b', desc: 'Heilt 60 Lebenspunkte.' },
  { id: 'bolt', cat: 'magic', name: 'Kettenblitz', price: 600, mana: 28, cd: 1.2, color: '#fff36b', desc: 'Ein Blitz springt auf bis zu 5 Gegner.' },
  { id: 'tele', cat: 'magic', name: 'Teleport', price: 800, mana: 22, cd: 1.2, color: '#c77dff', desc: 'Springt 35 Meter in Blickrichtung.' },
  { id: 'meteor', cat: 'magic', name: 'Meteorregen', price: 2000, mana: 70, cd: 8, color: '#ff3b1f', desc: 'Lässt Meteore auf dein Ziel regnen.' },
  { id: 'leap', cat: 'anime', name: 'Himmelssprung', price: 300, mana: 14, cd: 1.2, color: '#9be15d', desc: 'Riesiger Sprung hoch in die Luft.' },
  { id: 'dash', cat: 'anime', name: 'Sturmschritt', price: 350, mana: 25, cd: 6, color: '#ffffff', desc: '8 Sekunden lang dreifach so schnell.' },
  { id: 'ki', cat: 'anime', name: 'Ki-Welle', price: 500, mana: 30, cd: 1.4, color: '#4fc3ff', desc: 'Gewaltiger Energiestrahl aus beiden Händen.' },
  { id: 'fist', cat: 'anime', name: 'Drachenfaust', price: 700, mana: 28, cd: 2, color: '#ffb300', desc: 'Schlag mit Schockwelle rund um dich.' },
  { id: 'clone', cat: 'anime', name: 'Schattenklon', price: 1200, mana: 50, cd: 12, color: '#8a4fff', desc: 'Drei Schattenklone kämpfen 15 Sekunden für dich.' },
  { id: 'fly', cat: 'anime', name: 'Schwebeflug', price: 1500, mana: 0, cd: .4, color: '#ffd23f', desc: 'Fliege frei durch die Luft (an/aus).' },
];
POWERS.push(
  { id: 'shield', cat: 'magic', name: 'Schutzschild', price: 900, mana: 35, cd: 14, color: '#7fd3ff', desc: '8 Sekunden lang nur ein Fünftel Schaden.' },
  { id: 'regen', cat: 'magic', name: 'Lebensquelle', price: 700, mana: 30, cd: 12, color: '#9bff9b', desc: '10 Sekunden lang heilst du dich ständig.' },
  { id: 'rage', cat: 'anime', name: 'Kraftrausch', price: 1100, mana: 40, cd: 18, color: '#ff4040', desc: '10 Sekunden lang +60 % Schaden mit allem.' });
// 12 Elemente × 7 Formen = 84 weitere Kräfte
const ELEMENTS = [
  ['feuer', 'Feuer', '#ff6a1a', 'magic', 1], ['eis', 'Eis', '#9be7ff', 'magic', 1], ['blitz', 'Blitz', '#fff36b', 'magic', 1.3], ['wasser', 'Wasser', '#3da5ff', 'magic', 1],
  ['erde', 'Erd', '#b08a52', 'magic', 1.2], ['gift', 'Gift', '#8fe04a', 'magic', 1.3], ['ki', 'Ki-', '#4fc3ff', 'anime', 1.4], ['schatten', 'Schatten', '#8a4fff', 'anime', 1.6],
  ['licht', 'Licht', '#fff6c8', 'anime', 1.6], ['wind', 'Wind', '#c9fff1', 'anime', 1.2], ['drache', 'Drachen', '#ff4a2a', 'anime', 2], ['stern', 'Sternen', '#ff8cf0', 'anime', 2.2]];
const FORMS = [
  ['kugel', 'kugel', 180, 10, .5, 'Wirft eine explodierende Kugel aus ELEMENT.'],
  ['salve', 'salve', 350, 18, .9, 'Fünf Geschosse aus ELEMENT gleichzeitig.'],
  ['strahl', 'strahl', 600, 28, 1.6, 'Ein langer Strahl aus ELEMENT trifft alles in einer Linie.'],
  ['welle', 'welle', 500, 26, 2.2, 'Eine Welle aus ELEMENT rund um dich, stößt Gegner weg.'],
  ['regen', 'regen', 1400, 55, 7, 'Lässt ELEMENT auf dein Ziel herabregnen.'],
  ['kette', 'kette', 800, 26, 1.4, 'Springt von Gegner zu Gegner (bis zu 5).'],
  ['zone', 'zone', 1000, 40, 6, 'Erschafft eine Zone aus ELEMENT, die Gegner 5 Sekunden lang schädigt.']];
for (const [eid, en, col, cat, tier] of ELEMENTS) for (const [fid, fn, price, mana, cd, desc] of FORMS) {
  const id = eid + '-' + fid; if (id === 'ki-welle') continue;
  POWERS.push({ id, cat, name: en.endsWith('-') ? en + fn[0].toUpperCase() + fn.slice(1) : en + fn, price: Math.round(price * tier / 50) * 50, mana, cd, color: col, desc: desc.replace('ELEMENT', en.replace('-', '').replace(/^Erd$/, 'Erde').replace(/^Drachen$/, 'Drachenfeuer').replace(/^Sternen$/, 'Sternenlicht')), gen: { el: eid, form: fid, tier }, });
}
// Die stärkste Kraft – gibt es NUR nach dem Sieg über den Boss (nicht im Shop, nicht über Admin)
POWERS.push({ id: 'sonnenkaiser', cat: 'legend', name: 'Sonnenkaiser-Sturm', price: 60000, mana: 60, cd: 6, color: '#ffd23f', desc: 'Die stärkste Kraft im Spiel: goldener Strahl, Sonnen-Schockwelle und Meteore aus Licht – auf einmal.' });
const POW = Object.fromEntries(POWERS.map(p => [p.id, p]));
const MAXLVL = 5, SLOTS = 6;
/* ================= Katanas ================= */
const KATANAS = [
  { id: 'bokken', name: 'Holz-Bokken', price: 150, dmg: 22, blade: '#b98b52', glow: null, hilt: '#3b2716', tsuba: '#2a1c10', desc: 'Ein Übungsschwert aus Eichenholz.' },
  { id: 'stahl', name: 'Stahl-Katana', price: 600, dmg: 34, blade: '#d9dde2', glow: null, hilt: '#1b1b22', tsuba: '#6b6b70', desc: 'Klassisch geschmiedete Klinge, scharf und schnell.' },
  { id: 'feuer', name: 'Feuer-Katana', price: 1500, dmg: 42, blade: '#ff8a3a', glow: '#ff5a1a', hilt: '#5a1010', tsuba: '#c8a040', fx: 'boom', desc: 'Jeder Hieb explodiert in Flammen.' },
  { id: 'eis', name: 'Frost-Katana', price: 1500, dmg: 40, blade: '#bff1ff', glow: '#6fd8ff', hilt: '#14304a', tsuba: '#cfe8f5', fx: 'slow', desc: 'Friert Gegner ein und macht sie langsam.' },
  { id: 'blitz', name: 'Donner-Katana', price: 2200, dmg: 46, blade: '#fff7a8', glow: '#fff36b', hilt: '#2b2b40', tsuba: '#e0c040', fx: 'chain', desc: 'Blitze springen auf nahe Gegner über.' },
  { id: 'schatten', name: 'Schatten-Katana', price: 2800, dmg: 55, blade: '#3a2060', glow: '#9a5cff', hilt: '#0d0a14', tsuba: '#4a2a7a', fx: 'steal', desc: 'Stiehlt Leben bei jedem Treffer.' },
  { id: 'drache', name: 'Drachen-Katana', price: 4000, dmg: 70, blade: '#ff4a2a', glow: '#ff3010', hilt: '#3a0a06', tsuba: '#ffb020', fx: 'wave', desc: 'Schleudert eine Feuerklinge weit nach vorne.' },
  { id: 'kaiser', name: 'Kaiser-Katana', price: 6000, dmg: 85, blade: '#ffe9a0', glow: '#ffd23f', hilt: '#1a1408', tsuba: '#ffc61a', fx: 'wave', desc: 'Das goldene Schwert des Kaisers. Schneidet durch alles.' },
  { id: 'yokai', hidden: true, name: 'Yōkai-Klinge', price: 9999, dmg: 80, blade: '#d8f0ff', glow: '#b07cff', hilt: '#120a1c', tsuba: '#e8e8f0', fx: 'steal', desc: 'Belohnung für alle 9 japanischen Mythen. Geisterhaft leuchtend, stiehlt Leben bei jedem Treffer.' },
  { id: 'yari', type: 'spear', name: 'Samurai-Speer (Yari)', price: 2500, dmg: 46, blade: '#e3e8ec', glow: null, hilt: '#e0a020', tsuba: '#d8dde2', desc: 'Langer Speer mit großer Reichweite: Wirbel, Hiebe und Stoß. SPEZIAL: Blitz-Speerwurf!' },
  { id: 'donnerspeer', type: 'spear', name: 'Donner-Speer', price: 5500, dmg: 66, blade: '#fff7a8', glow: '#fff36b', hilt: '#2b2b40', tsuba: '#e0c040', fx: 'chain', desc: 'Speer voller Blitze. SPEZIAL: Blitz-Speerwurf mit Kettenblitz.' },
  { id: 'nito', type: 'dual', name: 'Doppel-Katana (Nitōryū)', price: 3500, dmg: 38, blade: '#d9dde2', glow: null, hilt: '#1b1b22', tsuba: '#6b6b70', desc: 'Zwei Katanas – eins in jeder Hand. Schnelle Doppel-Kombos. SPEZIAL: Klingensturm!' },
  { id: 'feuereis', type: 'dual', name: 'Feuer & Eis Doppelklinge', price: 7000, dmg: 58, blade: '#ff8a3a', blade2: '#bff1ff', glow: '#ff5a1a', glow2: '#6fd8ff', hilt: '#3a0a06', tsuba: '#c8a040', fx: 'boom', desc: 'Rechts Feuer, links Eis. Explodiert und friert ein. SPEZIAL: Klingensturm!' }];
const KAT = Object.fromEntries(KATANAS.map(k => [k.id, k]));
const katLvl = id => (S.lvl && S.lvl['k:' + id]) || 1;
const katUpCost = id => Math.round(KAT[id].price * .6 * katLvl(id) / 10) * 10;
const katDmg = id => KAT[id].dmg * (1 + (katLvl(id) - 1) * .3);
function buildSpear(k, sc = 1) {
  const g = new T.Group();
  const M = (c, r, m, e) => new T.MeshStandardMaterial({ color: c, roughness: r, metalness: m, emissive: e || 0x000000, emissiveIntensity: e ? 1.4 : 0 });
  const shaft = new T.Mesh(new T.CylinderGeometry(.024, .028, 2.3, 8), M(k.hilt, .6, .1)); shaft.rotation.x = Math.PI / 2; shaft.position.z = .1; g.add(shaft);
  const butt = new T.Mesh(new T.SphereGeometry(.04, 8, 6), M(k.tsuba, .3, .9)); butt.position.z = -1.06; g.add(butt);
  const ring = new T.Mesh(new T.CylinderGeometry(.04, .04, .1, 10), M(k.tsuba, .3, .9)); ring.rotation.x = Math.PI / 2; ring.position.z = 1.24; g.add(ring);
  const bm = k.glow ? M(k.blade, .25, .6, k.glow) : M(k.blade, .18, .95);
  const blade = new T.Mesh(new T.ConeGeometry(.07, .5, 4), bm); blade.rotation.x = Math.PI / 2; blade.position.z = 1.54; blade.scale.x = .35; g.add(blade);
  for (const s2 of [1, -1]) { const w = new T.Mesh(new T.BoxGeometry(.012, .2, .03), bm); w.position.set(0, s2 * .07, 1.31); w.rotation.x = s2 * .5; g.add(w); }
  if (k.glow) { const gl = new T.Mesh(new T.ConeGeometry(.12, .7, 6), new T.MeshBasicMaterial({ color: k.glow, transparent: true, opacity: .3, blending: T.AdditiveBlending, depthWrite: false })); gl.rotation.x = Math.PI / 2; gl.position.z = 1.5; g.add(gl); }
  g.traverse(o => { if (o.isMesh) o.castShadow = true; }); g.scale.setScalar(sc); return g;
}
function buildKatana(k, sc = 1) {
  if (k.type === 'spear') return buildSpear(k, sc);
  const g = new T.Group();
  const M = (c, r, m, e) => new T.MeshStandardMaterial({ color: c, roughness: r, metalness: m, emissive: e || 0x000000, emissiveIntensity: e ? 1.4 : 0 });
  const hilt = new T.Mesh(new T.CylinderGeometry(.022, .024, .26, 8), M(k.hilt, .9, 0)); hilt.rotation.x = Math.PI / 2; hilt.position.z = -.02; g.add(hilt);
  for (let i = 0; i < 6; i++) { const w = new T.Mesh(new T.TorusGeometry(.023, .004, 4, 8), M('#d8c8a0', .8, 0)); w.position.z = -.13 + i * .045; g.add(w); }
  const kashira = new T.Mesh(new T.SphereGeometry(.027, 8, 6), M(k.tsuba, .4, .8)); kashira.position.z = -.16; g.add(kashira);
  const tsuba = new T.Mesh(new T.CylinderGeometry(.06, .06, .014, 16), M(k.tsuba, .35, .85)); tsuba.rotation.x = Math.PI / 2; tsuba.position.z = .115; g.add(tsuba);
  const habaki = new T.Mesh(new T.BoxGeometry(.016, .04, .04), M('#d4af37', .3, 1)); habaki.position.z = .14; g.add(habaki);
  // gebogene Klinge aus Segmenten
  const bm = k.glow ? M(k.blade, .25, .6, k.glow) : M(k.blade, k.id === 'bokken' ? .8 : .18, k.id === 'bokken' ? 0 : .95);
  const N = 6, L = .92;
  for (let i = 0; i < N; i++) {
    const t = i / N, len = L / N, w = .036 * (1 - t * .25);
    const seg = new T.Mesh(new T.BoxGeometry(.01, w, len * 1.04), bm);
    const z = .16 + (t + .5 / N) * L; seg.position.set(0, (t + .5 / N) ** 2 * .07, z); seg.rotation.x = -(t + .5 / N) * .15; g.add(seg);
  }
  const tip = new T.Mesh(new T.ConeGeometry(.02, .07, 4), bm); tip.rotation.x = Math.PI / 2 - .17; tip.position.set(0, .075, .16 + L + .025); tip.scale.x = .3; g.add(tip);
  if (k.glow) { const gl = new T.Mesh(new T.BoxGeometry(.05, .07, L), new T.MeshBasicMaterial({ color: k.glow, transparent: true, opacity: .25, blending: T.AdditiveBlending, depthWrite: false })); gl.position.set(0, .03, .16 + L / 2); gl.rotation.x = -.07; g.add(gl); }
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  g.scale.setScalar(sc);
  return g;
}
function buildSaya(k) {
  const g = new T.Group();
  const sa = new T.Mesh(new T.CylinderGeometry(.03, .026, .96, 8), new T.MeshStandardMaterial({ color: '#111014', roughness: .35, metalness: .3 }));
  sa.rotation.x = Math.PI / 2; sa.position.z = .62; g.add(sa);
  const hilt = buildKatana(k); hilt.children.forEach((c, i) => { if (c.position.z > .15) c.visible = false; }); g.add(hilt);
  return g;
}
const lvlOf = id => (S.lvl && S.lvl[id]) || 1;
const lvlMul = id => 1 + (lvlOf(id) - 1) * .3;
const upCost = id => Math.round(POW[id].price * .6 * lvlOf(id) / 10) * 10;
const cdOf = id => POW[id].cd * (1 - (lvlOf(id) - 1) * .08);
const manaOf = id => Math.round(POW[id].mana * (1 - (lvlOf(id) - 1) * .06));

/* ================= Spielzustand ================= */
let SAVE_KEY = 'japanEmpire.save.v1';
const BASE_SAVE = 'japanEmpire.save.v1', USERS_KEY = 'japanEmpire.users';
const S = { brawl: null, arcade: {}, favs: [], packs: [], villas: [], pets: [], twSetup: {}, towers: [], yen: 300, skins: [], look: null, style: 'samurai', sxp: {}, xp: 0, vehicles: [], tune: {}, katanas: [], katana: null, powers: [], equip: [], lvl: {}, planes: [], owned: [], destroyed: [], char: 0, sel: 0, kills: 0 };
const P = { slash: 0, sheathed: true, shield: 0, regen: 0, rage: 0, pos: new T.Vector3(), vel: new T.Vector3(), face: 0, onGround: false, hp: 100, maxHp: 100, mana: 100, maxMana: 100, fly: false, dash: 0, punch: 0, side: 0, cast: 0, atkCd: 0, cds: {}, model: null, veh: null, dead: 0, swim: false, inv: 0, cfg: null };
const C = { yaw: Math.PI, pitch: .22, mode: 'tps', shake: 0, lastMouse: 0 };
const G = { clock: 9, state: 'loading', ui: null, time: 0 };
const enemies = [], projectiles = [], effects = [], clones = [];
let selChar = 0;

function loadSave() { try { const s = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null'); return s && s.v === 1 ? s : null; } catch (e) { return null; } }
function snapshot() { return { v: 1, brawl: S.brawl || null, arcade: S.arcade || {}, favs: S.favs || [], park: S.park || [], msDone: S.msDone || [], contacts: S.contacts || [], msCd: S.msCd || {}, train: S.train || {}, auras: S.auras || [], aura: S.aura || null, auraInt: S.auraInt == null ? 2 : S.auraInt, trailOff: !!S.trailOff, doener: S.doener || null, race: S.race || null, raceWins: S.raceWins || 0, msCount: S.msCount || 0, packs: S.packs || [], sights: S.sights || [], sightPics: S.sightPics || [], trip: S.trip || null, villas: S.villas || [], pets: S.pets || [], spyPics: S.spyPics || [], islChest: S.islChest || {}, islFound: S.islFound || [], yokaiPrize: !!S.yokaiPrize, yokai: S.yokai, okikuHair: S.okikuHair, twSetup: S.twSetup, towers: S.towers, skins: S.skins, look: S.look, style: S.style, sxp: S.sxp, xp: S.xp, vehicles: S.vehicles, tune: S.tune, clock: G.clock, katanas: S.katanas, katana: S.katana, yen: S.yen, powers: S.powers, equip: S.equip, lvl: S.lvl, planes: S.planes, owned: S.owned, destroyed: S.destroyed, char: S.char, sel: S.sel, kills: S.kills, pos: HT && hotel ? [hotel.out.x, hotel.out.y, hotel.out.z] : YK.kis ? [YK.kis.back.x, YK.kis.back.y, YK.kis.back.z] : [P.pos.x, P.pos.y, P.pos.z], hp: P.hp, bossWon: !!S.bossWon, hotelWon: !!S.hotelWon, found: S.found || 0, veh: vehSnap(), saved: Date.now() }; }
// Fahrzeug, in dem man sitzt, mitspeichern (damit es nach einem Update / Weiterspielen noch da ist)
function vehSnap() {
  const v = P.veh; if (!v || BM) return null;
  let col = null; try { const m0 = v.mesh.children.find(c => c.isMesh && c.material && c.material.color); if (m0) col = '#' + m0.material.color.getHexString(); } catch (e) { }
  return { type: v.type, kind: v.kind, p: [v.pos.x, v.pos.y, v.pos.z], yaw: v.yaw || 0, pitch: v.pitch || 0, speed: v.speed || 0, thr: v.throttle || 0, col, own: !!v.own };
}
function restoreVeh(d) {
  try {
    let v;
    if (d.type === 'plane' && PLANE_INFO[d.kind]) {
      const m = planeMesh(d.kind); scene.add(m);
      v = { type: 'plane', kind: d.kind, mesh: m, prop: m.userData.prop, pos: new T.Vector3(d.p[0], d.p[1], d.p[2]), yaw: d.yaw, pitch: d.pitch, roll: 0, speed: d.speed, throttle: d.thr };
      planes.push(v);
    } else if (d.type === 'car' && CAR_KINDS[d.kind]) {
      const tn = S.tune[d.kind] || {}, m = makeCar(d.kind, (d.own && tn.color) || d.col || (VEH[d.kind] && VEH[d.kind].col) || '#c62f2f'); if (d.own) applyTune(m, d.kind, tn);
      v = { kind: d.kind, mesh: m, ai: false, parked: false, own: d.own, pos: new T.Vector3(d.p[0], d.p[1], d.p[2]), yaw: d.yaw, pitch: 0, roll: 0, type: 'car', speed: d.speed };
      cars.push(v); if (d.own) myRide = v;
    } else return;
    v.mesh.position.copy(v.pos); v.mesh.rotation.set(-(v.pitch || 0), v.yaw, 0);
    P.pos.copy(v.pos); enterVehicle(v); P.board = null; P.alight = null; v.speed = d.speed;
  } catch (e) { }
}
function save() { if (G.state !== 'play') return; const d = JSON.stringify(snapshot()); try { localStorage.setItem(SAVE_KEY, d); } catch (e) { } cloudSave(d); }
/* ---------- Cloud-Spielstand (Online-Datenbank) ---------- */
let cloudT = 0;
function cloudOK() { return !!(G.user && G.user.key && /^[0-9a-f]{20,80}$/.test(G.user.key) && NET.on && /^https?:$/.test(location.protocol)); }
function cloudSave(d, force) {
  if (!cloudOK()) return; const now = Date.now(); if (!force && now - cloudT < 60000) return; cloudT = now;
  try { fetch(API + '/api/save', { method: 'POST', keepalive: true, headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name: G.user.name, key: G.user.key, data: d || JSON.stringify(snapshot()) }) }).then(r => { if (r.status === 429) setTimeout(() => cloudSave(null, true), 3500); }).catch(() => { }); } catch (e) { }
}
// holt den Spielstand aus der Cloud; ist er neuer als der auf diesem Gerät, wird er übernommen
async function cloudLoad(name, key, saveKey) {
  try {
    const ctl = new AbortController(), to = setTimeout(() => ctl.abort(), 5000);
    const r = await fetch(API + '/api/load', { method: 'POST', signal: ctl.signal, headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name, key }) }); clearTimeout(to);
    const j = await r.json(); if (!j.ok) return { ok: false, err: j.err };
    if (j.data) { let cs = null; try { cs = JSON.parse(j.data); } catch (e) { } let ls = null; try { ls = JSON.parse(localStorage.getItem(saveKey) || 'null'); } catch (e) { }
      if (cs && cs.v === 1 && (!ls || (cs.saved || j.t) > (ls.saved || 0))) { localStorage.setItem(saveKey, j.data); return { ok: true, pulled: true }; } }
    return { ok: true };
  } catch (e) { return { ok: false, err: 'offline' }; }
}
document.addEventListener('visibilitychange', () => { if (document.hidden && G.state === 'play') { try { localStorage.setItem(SAVE_KEY, JSON.stringify(snapshot())); } catch (e) { } cloudSave(null, true); } });
let hotData = null;

/* ================= Eingabe ================= */
const keys = {}, pressed = new Set();
const inp = { mx: 0, my: 0, lx: 0, ly: 0, jump: false, down: false, sprint: false, attackHeld: false };
const touchState = { jx: 0, jy: 0, jump: false, down: false, sprint: false, attack: false };
addEventListener('keydown', e => {
  if (G.state !== 'play') return;
  const k = keyMap(e.code);
  if (k === 'Escape') { if (G.ui) closeUI(); return; }
  if (G.ui) { if (k === 'KeyM' && G.ui === 'map') closeUI(); if (k === 'KeyH' && G.ui === 'help') closeUI(); if (k === 'KeyK' && G.ui === 'heroes') closeUI(); if ((k === 'KeyP' || k === 'KeyK' || k === 'KeyN') && G.ui === 'phone') closeUI(); return; }
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(k)) e.preventDefault();
  if (!e.repeat) {
    if (k === 'KeyE') pressed.add('interact'); else if (k === 'KeyF') pressed.add('vehicle'); else if (k === 'KeyV') pressed.add('view');
    else if (k === 'KeyM') pressed.add('map'); else if (k === 'KeyK') pressed.add('heroes'); else if (k === 'KeyH') pressed.add('help'); else if (k === 'KeyQ') pressed.add('power'); else if (k === 'KeyX') pressed.add('sheath'); else if (k === 'KeyG') pressed.add('special'); else if (k === 'KeyP') pressed.add('phone'); else if (k === 'KeyN') pressed.add('fleet'); else if (k === 'KeyR') toggleRec(); else if (k === 'KeyO') { if (PH.on) photoClose(); else photoOpen(); } else if (k === 'Enter' && PH.on) PH.snap = true; else if (k === 'KeyT') pressed.add('emotes'); else if (k === 'KeyL') pressed.add('flyaim');
    if (k === 'Space') pressed.add('jumpEdge');
    else if (/^Digit[1-6]$/.test(k)) selectPower(+k.slice(5) - 1);
  }
  keys[k] = true;
});
addEventListener('keyup', e => { keys[keyMap(e.code)] = false; });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
let locked = false, dragLook = false, justLocked = false;
canvas.addEventListener('mousedown', e => {
  if (G.state !== 'play' || G.ui) return;
  audio();
  if (!locked && !isTouch) { if (!PH.on) relock(); dragLook = true; }
  if (e.button === 0) { pressed.add('attack'); inp.attackHeld = true; }
  if (e.button === 2) pressed.add('power');
});
addEventListener('mouseup', e => { if (e.button === 0) inp.attackHeld = false; dragLook = false; });
canvas.addEventListener('contextmenu', e => e.preventDefault());
// Maus wieder einfangen: nach jedem geschlossenen Menü, und mit Hinweis, falls der Browser es kurz verweigert (z. B. direkt nach Esc)
function relock() {
  if (isTouch || locked || G.state !== 'play' || G.ui || PH.on) return;
  try { const r = canvas.requestPointerLock(); if (r && r.catch) r.catch(() => { }); } catch (err) { }
}
document.addEventListener('pointerlockchange', () => {
  locked = document.pointerLockElement === canvas; lockTick();
  if (!locked && G.state === 'play' && !G.ui && !isTouch && !PH.on) openUI('pause');
});
document.addEventListener('pointerlockerror', () => lockTick());
function lockTick() {
  const want = !isTouch && !locked && G.state === 'play' && !G.ui && !PH.on && !dragLook, now = performance.now();
  if (!want) lockTick.t = 0; else if (!lockTick.t) lockTick.t = now;
  $('lockhint').classList.toggle('hide', !(want && now - lockTick.t > 700));
}
$('lockhint').addEventListener('mousedown', e => { e.stopPropagation(); e.preventDefault(); audio(); relock(); });
addEventListener('mousemove', e => {
  if (G.state !== 'play' || G.ui) return;
  if (locked || dragLook) { inp.lx += e.movementX || 0; inp.ly += e.movementY || 0; C.lastMouse = G.time; }
});
addEventListener('wheel', e => { if (G.state === 'play' && !G.ui && S.equip.length) selectPower((S.sel + (e.deltaY > 0 ? 1 : -1) + S.equip.length) % S.equip.length); }, { passive: true });

// Touch
const joy = $('joy'), knob = $('knob');
let joyId = null, lookId = null, lookLast = null;
joy.addEventListener('pointerdown', e => { joyId = e.pointerId; joy.setPointerCapture(e.pointerId); moveJoy(e); audio(); });
joy.addEventListener('pointermove', e => { if (e.pointerId === joyId) moveJoy(e); });
const endJoy = e => { if (e.pointerId === joyId) { joyId = null; touchState.jx = touchState.jy = 0; knob.style.transform = ''; joy.classList.remove('on'); } };
joy.addEventListener('pointerup', endJoy); joy.addEventListener('pointercancel', endJoy);
function moveJoy(e) {
  const r = joy.getBoundingClientRect(); let dx = e.clientX - r.left - r.width / 2, dy = e.clientY - r.top - r.height / 2;
  const l = Math.hypot(dx, dy), m = r.width / 2 - 10; if (l > m) { dx *= m / l; dy *= m / l; }
  touchState.jx = dx / m; touchState.jy = -dy / m; knob.style.transform = `translate(${dx}px,${dy}px)`;
}
// Steuer-Joystick erscheint erst, wenn man links auf den Bildschirm tippt – genau dort, wo der Finger ist
canvas.addEventListener('pointerdown', e => {
  if (e.pointerType !== 'touch' || G.state !== 'play' || joyId !== null || e.clientX > innerWidth * .42) return;
  e.stopImmediatePropagation(); joyId = e.pointerId; try { canvas.setPointerCapture(e.pointerId); } catch (er) { }
  const R0 = 70, x = clamp(e.clientX, R0 + 6, innerWidth - R0 - 6), y = clamp(e.clientY, R0 + 6, innerHeight - R0 - 6);
  joy.style.left = (x - R0) + 'px'; joy.style.top = (y - R0) + 'px'; joy.style.bottom = 'auto'; joy.classList.add('on'); moveJoy(e); audio();
});
canvas.addEventListener('pointermove', e => { if (e.pointerId === joyId) moveJoy(e); });
canvas.addEventListener('pointerup', endJoy); canvas.addEventListener('pointercancel', endJoy);
canvas.addEventListener('pointerdown', e => { if (e.pointerType !== 'touch' || G.state !== 'play' || e.pointerId === joyId) return; if (lookId === null) { lookId = e.pointerId; lookLast = [e.clientX, e.clientY]; } audio(); });
canvas.addEventListener('pointermove', e => { if (e.pointerId !== lookId) return; inp.lx += (e.clientX - lookLast[0]) * 1.6; inp.ly += (e.clientY - lookLast[1]) * 1.6; lookLast = [e.clientX, e.clientY]; C.lastMouse = G.time; });
const endLook = e => { if (e.pointerId === lookId) lookId = null; };
canvas.addEventListener('pointerup', endLook); canvas.addEventListener('pointercancel', endLook);
document.querySelectorAll('#tbtns button').forEach(b => {
  const a = b.dataset.b;
  b.addEventListener('pointerdown', e => {
    e.preventDefault(); audio();
    const gasB = P.veh && P.veh.type === 'plane' && !PLANE_INFO[P.veh.kind].heli && (a === 'jump' || a === 'down');
    if (gasB) { touchState[a === 'jump' ? 'gasUp' : 'gasDn'] = true; b.style.background = 'rgba(245,194,76,.85)'; }
    else if (a === 'jump' || a === 'down') { touchState[a] = true; if (a === 'jump') pressed.add('jumpEdge'); }
    else if (a === 'sprint') { touchState.sprint = !touchState.sprint; b.style.background = touchState.sprint ? 'rgba(245,194,76,.85)' : ''; }
    else if (a === 'attack') { pressed.add('attack'); touchState.attack = true; }
    else pressed.add(a);
  });
  const up = () => { if (a === 'jump' || a === 'down') { if (touchState.gasUp || touchState.gasDn) b.style.background = ''; touchState.gasUp = touchState.gasDn = false; } if (a === 'jump' || a === 'down') touchState[a] = false; if (a === 'attack') touchState.attack = false; };
  b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up); b.addEventListener('pointerleave', up);
});

function readInput() {
  const kx = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0);
  const ky = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0);
  inp.mx = clamp(kx + touchState.jx, -1, 1); inp.my = clamp(ky + touchState.jy, -1, 1);
  inp.jump = !!keys.Space || touchState.jump; inp.down = !!(keys.KeyC || keys.ControlLeft) || touchState.down;
  inp.boost = !!(keys.ShiftLeft || keys.ShiftRight) || !!touchState.sprint; inp.gasUp = !!touchState.gasUp; inp.gasDn = !!touchState.gasDn;
  inp.sprint = !!(keys.ShiftLeft || keys.ShiftRight) || touchState.sprint || Math.hypot(touchState.jx, touchState.jy) > .95;
  if (touchState.attack) inp.attackHeld = true; else if (isTouch) inp.attackHeld = false;
}

/* ================= Spieler & Kamera ================= */
function stats() {
  const s = CHARS[S.char].stats, r = P.rage > 0 ? 1.6 : 1, sb = 1 + styleLvl(S.style) * .03;
  const tl = typeof trLvl === 'function' ? trLvl : () => 0;
  return { spd: (1 + (s[0] - 3) * .07) * (S.style === 'ninja' ? 1.22 : 1) * (P.turbo ? 2.2 : 1) * (1 + tl('lauf') * .04), str: (1 + (s[1] - 3) * .15) * r * sb * (S.style === 'kampf' ? 1.5 : 1) * (1 + tl('kraft') * .06) * (S.aura === 'dunkel' ? 1.1 : 1), mag: (1 + (s[2] - 3) * .15) * r * (S.style === 'magier' ? 1.35 * sb : 1) * (1 + tl('konz') * .04) };
}
function spawnPlayerModel() {
  if (P.model) scene.remove(P.model.root);
  P.cfg = playerCfg(); if (typeof NET !== 'undefined') NET.cfgDirty = true;
  P.model = buildHumanoid(P.cfg);
  scene.add(P.model.root);
  attachKatana();
}
let vmKatana = null;
function attachKatana() {
  const h = P.model; if (!h) return;
  if (h.katana) { h.katana.parent.remove(h.katana); h.katana = null; }
  if (vmKatana) { camera.remove(vmKatana); vmKatana = null; }
  if (!S.katana) return;
  const k = KAT[S.katana];
  if (h.katana2) { h.katana2.parent.remove(h.katana2); h.katana2 = null; }
  const ty = k.type || 'katana', k2 = k.blade2 ? Object.assign({}, k, { blade: k.blade2, glow: k.glow2 }) : k;
  if (P.sheathed) {
    // auf dem Rücken: Katana mit Griff über der rechten Schulter, Speer schräg, Doppel-Katana über Kreuz
    if (ty === 'spear') { const sp = buildSpear(k); sp.position.set(.05, .3, -.2); sp.rotation.set(-Math.PI / 2, 0, -.75, 'ZXY'); (h.spine || h.hips).add(sp); h.katana = sp; }
    else { const sy = buildSaya(k); sy.position.set(-.15, .5, -.17); sy.rotation.set(Math.PI / 2, 0, .62, 'ZXY'); (h.spine || h.hips).add(sy); h.katana = sy;
      if (ty === 'dual') { const s2 = buildSaya(k2); s2.position.set(.15, .5, -.19); s2.rotation.set(Math.PI / 2, 0, -.62, 'ZXY'); (h.spine || h.hips).add(s2); h.katana2 = s2; } }
  } else {
    const kg = buildKatana(k); kg.position.set(0, -.26, .02); kg.rotation.x = -.35; h.eR.add(kg); h.katana = kg;
    if (ty === 'dual') { const k3 = buildKatana(k2); k3.position.set(0, -.26, .02); k3.rotation.x = -.35; h.eL.add(k3); h.katana2 = k3; }
  }
  vmKatana = new T.Group(); const inner = buildKatana(k); inner.rotation.y = Math.PI; inner.position.z = .1; vmKatana.add(inner);
  vmKatana.traverse(o => { if (o.isMesh) { o.castShadow = false; o.renderOrder = 10; } });
  vmKatana.visible = false; camera.add(vmKatana);
}
function respawnPoint() {
  const own = temples.filter(t => t.kind === 'owned');
  const list = own.length ? own : temples.filter(t => t.place && t.place.name === 'Tokio');
  let best = list[0], bd = 1e18;
  for (const t of list) { const d = (t.x - P.pos.x) ** 2 + (t.z - P.pos.z) ** 2; if (d < bd) { bd = d; best = t; } }
  return best;
}
function placeAtTemple(t) {
  const x = t.x + Math.sin(t.yaw) * 24, z = t.z + Math.cos(t.yaw) * 24;
  P.pos.set(x, groundAt(x, z) + .5, z); P.vel.set(0, 0, 0); P.face = t.yaw + Math.PI; C.yaw = P.face;
}

const fwd = new T.Vector3(), right = new T.Vector3();
function camDir(out) { return out.set(Math.sin(C.yaw) * Math.cos(C.pitch), -Math.sin(C.pitch), Math.cos(C.yaw) * Math.cos(C.pitch)).normalize(); }
function aimPoint(maxD = 300) {
  const o = camera.position, d = camDir(_v3);
  for (let t = 2; t < maxD; t += 1.5) { const x = o.x + d.x * t, y = o.y + d.y * t, z = o.z + d.z * t; if (y < Math.max(groundAt(x, z), 0)) return new T.Vector3(x, Math.max(groundAt(x, z), 0), z); }
  return o.clone().addScaledVector(d, maxD);
}
function handOrigin() { return P.pos.clone().add(_v.set(Math.sin(P.face) * .6, 1.35, Math.cos(P.face) * .6)); }
function aimDirFrom(origin) { const tgt = aimPoint(250); return tgt.sub(origin).normalize(); }

function updatePlayer(dt) {
  if (BM) { bmUpdate(dt); return; }
  if (HT && hotelPlayer(dt)) return;
  if (YK.freeze) { P.vel.set(0, 0, 0); animH(P.model, dt, { speed: 0 }); P.model.root.position.copy(P.pos); return; }
  if (MS.climb) { msClimbTick(dt); return; }
  const st = stats();
  if (P.dead > 0) {
    P.dead -= dt; animH(P.model, dt, { dead: true });
    if (P.dead <= 0) { const t = respawnPoint(); placeAtTemple(t); P.hp = P.maxHp; P.mana = P.maxMana; P.model.body.rotation.x = 0; msg('Wiederbelebt bei ' + t.name); }
    return;
  }
  if (P.pick && pickUpdate(dt)) return;
  if (P.pboard && pboardUpdate(dt)) return;
  // Blickrichtung
  fwd.set(Math.sin(C.yaw), 0, Math.cos(C.yaw)); right.set(-Math.cos(C.yaw), 0, Math.sin(C.yaw));
  const dir = _v.set(0, 0, 0).addScaledVector(fwd, inp.my).addScaledVector(right, inp.mx);
  const dl = dir.length(); if (dl > 1) dir.multiplyScalar(1 / dl);
  P.dash = Math.max(0, P.dash - dt);
  { const cdn = inp.down && !P.fly && !P.swim; if (cdn && !P._cdn) { P.crouch = !P.crouch; msg(P.crouch ? '🧎 Schleichen (C / Runter = aufstehen)' : '🚶 Normal gehen'); } P._cdn = cdn; if (P.fly || P.swim || keys.ShiftLeft || keys.ShiftRight || touchState.sprint || (inp.jump && P.onGround)) P.crouch = false; }
  let speed = (inp.sprint && !P.crouch ? 11.5 : 6.2) * (P.crouch ? .45 : 1) * st.spd * (P.dash > 0 ? 3 : 1) * (P.fly ? 2.6 : 1) * (P.swim ? .55 * (1 + trLvl('schwimm') * .08) : 1);
  const tx = dir.x * speed, tz = dir.z * speed;
  const acc = P.onGround || P.fly ? 12 : 3.5;
  P.vel.x += (tx - P.vel.x) * Math.min(1, acc * dt); P.vel.z += (tz - P.vel.z) * Math.min(1, acc * dt);
  if (P.fly) {
    const vy = (inp.jump ? 1 : 0) - (inp.down ? 1 : 0);
    P.vel.y += (vy * 14 * (P.dash > 0 ? 2 : 1) - P.vel.y) * Math.min(1, 6 * dt);
  } else {
    P.vel.y -= 32 * dt;
    // Kopfsprung ins Wasser (wie im Video): am Ufer/Beckenrand springen, wenn vorne Wasser ist
    const fdx = Math.sin(P.face), fdz = Math.cos(P.face);
    if (inp.jump && P.onGround && !P.swim && !P.dive && !P.veh && groundAt(P.pos.x + fdx * 3.5, P.pos.z + fdz * 3.5) < -1.2 && groundAt(P.pos.x + fdx * 1.5, P.pos.z + fdz * 1.5) < P.pos.y + .3) {
      P.dive = { t: 0, dx: fdx, dz: fdz }; P.vel.y = 8; P.onGround = false; sfx('jump');
    } else if (inp.jump && (P.onGround || P.swim)) { P.vel.y = P.swim ? 7 : 11.5 * (1 + trLvl('sprung') * .05); if (!P.swim) trAdd('sprung', 2.5); P.onGround = false; sfx('jump'); }
  }
  if (P.dive) { P.dive.t += dt; P.vel.x = P.dive.dx * 7.5; P.vel.z = P.dive.dz * 7.5; P.face = Math.atan2(P.dive.dx, P.dive.dz); }
  const nx = P.pos.x + P.vel.x * dt, nz = P.pos.z + P.vel.z * dt;
  P.pos.x = nx; P.pos.z = nz; P.pos.y += P.vel.y * dt;
  if (boss) { const ax = P.pos.x - ARENA.x, az = P.pos.z - ARENA.z, l = Math.hypot(ax, az); if (l > ARENA.r - 1.5) { P.pos.x = ARENA.x + ax / l * (ARENA.r - 1.5); P.pos.z = ARENA.z + az / l * (ARENA.r - 1.5); } if (P.pos.y < ARENA.y - 3) { P.pos.set(ARENA.x, ARENA.y + 1, ARENA.z + 20); P.vel.set(0, 0, 0); } }
  else if (!HT && !YK.zone) { P.pos.x = clamp(P.pos.x, -HALF + 20, HALF - 20); P.pos.z = clamp(P.pos.z, -HALF + 20, HALF - 20); }
  let ground = groundAt(P.pos.x, P.pos.z);
  ground = collide(P.pos, .42, ground);
  P.swim = false;
  if (ground < -0.9 && P.pos.y < -0.9 && !P.fly) { P.swim = true; P.pos.y = -0.9; P.vel.y = Math.max(P.vel.y, 0); }
  if (P.pos.y <= ground) { if (P.vel.y < -40 && !P.fly) { /* harte Landung */ particles.emit(P.pos, 20, '#d8c9a8', { speed: 8, size: 1.2, life: .6 }); C.shake = .4; } P.pos.y = ground; if (P.vel.y < 0) P.vel.y = 0; P.onGround = true; }
  else P.onGround = P.pos.y - ground < .05;
  if (P.dive && (P.swim || (P.onGround && P.dive.t > .25) || P.dive.t > 4)) { if (P.swim) { particles.emit(_v.copy(P.pos).setY(-.8), 40, '#e8f6ff', { speed: 7, size: 1.1, life: .7 }); sfx('door'); C.shake = .15; P.vel.x *= .4; P.vel.z *= .4; } P.dive = null; }
  if (P.fly && P.onGround && !inp.jump) { /* landen */ }
  // Ausrichtung
  const hs = Math.hypot(P.vel.x, P.vel.z);
  if (C.mode === 'fps' || P.cast > 0 || P.gest || P.punch > 0 || P.slash > 0) P.face = C.yaw;
  else if (hs > .5) { const want = Math.atan2(P.vel.x, P.vel.z); let d = want - P.face; d = Math.atan2(Math.sin(d), Math.cos(d)); P.face += d * Math.min(1, 12 * dt); }
  P.model.root.position.copy(P.pos);
  const KM = P.kata && (P.kata.mv || (P.kata.L || KATA)[P.kata.k]); P.model.root.rotation.y = P.face + (KM && KM.spin ? clamp((P.kata.t - .08) / (KM.dur - .18), 0, 1) * Math.PI * 2 * (KM.spin === true ? 1 : KM.spin) : 0);
  P.punch = Math.max(0, P.punch - dt * 3.2); P.cast = Math.max(0, P.cast - dt * 2.2);
  if (P.gest) { const g0 = GESTURES[P.gest.g], t0 = P.gest.t; P.gest.t += dt;
    if (t0 < g0.r && P.gest.t >= g0.r && P.gest.col) particles.emit(handOrigin(), 40, P.gest.col, { speed: 9, size: 1.4, life: .45 });
    else if (P.gest.t < g0.r && P.gest.col && Math.random() < .6) particles.emit(handOrigin(), 2, P.gest.col, { speed: 1.5, size: .9, life: .35, spread: .4 });
    if (P.gest.t >= g0.dur) P.gest = null; }
  P.slash = Math.max(0, P.slash - dt * 2.6);
  if (P.kata) { P.kata.t += dt; const K0 = P.kata.mv || (P.kata.L || KATA)[P.kata.k]; if (P.kata.t >= K0.dur) P.kata = null; }
  P.wsCd = Math.max(0, (P.wsCd || 0) - dt);
  trTick(dt, hs);
  animH(P.model, dt, { crouch: P.crouch && !P.fly && !P.swim, speed: hs, air: !P.onGround && !P.fly && !P.swim, fly: P.fly && !P.onGround, swim: P.swim, punch: P.punch, side: P.side, cast: P.cast, gest: P.gest, kata: P.kata, slash: P.slash, katana: S.katana && !P.sheathed, dive: P.dive ? clamp(P.dive.t / .75, 0, 1) : undefined });
  if (P.dash > 0 && hs > 3) particles.emit(_v2.copy(P.pos).setY(P.pos.y + 1), 2, '#bfe6ff', { speed: .5, size: 1.4, life: .35, spread: .6 });
  if (P.fly && !P.onGround) particles.emit(_v2.copy(P.pos).setY(P.pos.y + .2), 1, '#ffd23f', { speed: 1, size: .8, life: .4, spread: .3 });
  // Mana & Regeneration
  P.mana = Math.min(P.maxMana, P.mana + dt * 7 * st.mag * (S.style === 'magier' ? 2 : 1));
  P.spCd = Math.max(0, (P.spCd || 0) - dt); P.comboT = Math.max(0, (P.comboT || 0) - dt); if (P.comboT <= 0) P.combo = 0;
  if (pressed.has('special') && !weaponSpecial(st)) doSpecial(st);
  // Ninja: Doppelsprung
  if (S.style === 'ninja' && pressed.has('jumpEdge') && !P.onGround && !P.fly && !P.dj) { P.dj = true; P.vel.y = 12; particles.emit(_v2.copy(P.pos).setY(P.pos.y + .3), 20, '#cccccc', { speed: 4, size: 1, life: .4 }); sfx('jump'); }
  if (P.onGround) P.dj = false;
  if (P.hp < P.maxHp) P.hp = Math.min(P.maxHp, P.hp + dt * 1.5);
  P.inv = Math.max(0, P.inv - dt);
  P.shield = Math.max(0, P.shield - dt); P.rage = Math.max(0, P.rage - dt);
  if (P.regen > 0) { P.regen -= dt; P.hp = Math.min(P.maxHp, P.hp + 9 * dt); if (Math.random() < .3) particles.emit(_v2.copy(P.pos).setY(P.pos.y + 1), 1, '#9bff9b', { speed: 1, up: 2, size: .8, life: .7, spread: 1 }); }
  if (P.shield > 0) particles.emit(_v2.copy(P.pos).setY(P.pos.y + 1 + (Math.random() - .5) * 2).add(_v3.set(Math.sin(G.time * 9) * 1.1, 0, Math.cos(G.time * 9) * 1.1)), 1, '#7fd3ff', { speed: .2, size: 1, life: .4 });
  if (P.rage > 0 && Math.random() < .4) particles.emit(_v2.copy(P.pos).setY(P.pos.y + .3), 1, '#ff4040', { speed: 1, up: 4, size: 1, life: .5, spread: .8 });
  P.atkCd = Math.max(0, P.atkCd - dt);
  // Angriff
  if (pressed.has('sheath')) toggleSheath();
  if (pressed.has('attack') || (inp.attackHeld && P.atkCd <= 0)) { if (S.katana && P.sheathed && !P.manualSheath) { P.sheathed = false; attachKatana(); sfx('zap'); } P.drawT = 0; if (S.katana && !P.sheathed) doSlash(st); else doPunch(st); }
  // Katana nach einer Weile ohne Kampf automatisch zurück auf den Rücken
  P.drawT = (P.drawT || 0) + dt; if (S.katana && !P.sheathed && P.drawT > 6 && !P.kata) { P.sheathed = true; attachKatana(); }
  if (pressed.has('power')) usePower();
}
function collide(pos, r, ground) {
  const l1 = nearColliders(pos.x, pos.z); if (!l1) return ground;
  for (const c of l1) {
    const dx = pos.x - c.x, dz = pos.z - c.z, ox = c.hw + r - Math.abs(dx), oz = c.hd + r - Math.abs(dz);
    if (ox > 0 && oz > 0) {
      if (c.bot !== undefined && pos.y + 1.75 < c.bot) continue;
      if (pos.y >= c.top - 1.1) { ground = Math.max(ground, c.top); continue; }
      if (ox < oz) pos.x += Math.sign(dx || 1) * ox; else pos.z += Math.sign(dz || 1) * oz;
    }
  }
  return ground;
}
function toggleSheath() {
  if (!S.katana) { msg('Kaufe ein Katana im Tempel-Shop!'); return; }
  P.sheathed = !P.sheathed; P.manualSheath = P.sheathed; P.drawT = 0; attachKatana(); sfx(P.sheathed ? 'punch' : 'zap');
  msg(P.sheathed ? 'Katana auf dem Rücken (Schlag = Fäuste)' : 'Katana gezogen');
}
function doSlash(st, forced) {
  trAdd('kraft', 1);
  if (P.atkCd > 0 && !forced) return;
  const k = KAT[S.katana], sam = S.style === 'samurai', col = k.glow || '#ffffff', L = movesFor(S.katana);
  if (!forced) { P.kataI = P.comboT > 0 && P.combo ? ((P.kataI || 0) + 1) % L.length : 0; P.combo = (P.combo || 0) + 1; P.comboT = 1.1; }
  const mv = forced || L[P.kataI], whirl = !!mv.all;
  P.kata = { k: forced ? 0 : P.kataI, t: 0, L, mv: forced || null };
  const dmg = katDmg(S.katana) * st.str * (sam ? 1.35 * (1 + styleLvl('samurai') * .03) : 1) * mv.m;
  if (whirl) { const rg = new T.Mesh(new T.RingGeometry(1.2, 3.6, 40), new T.MeshBasicMaterial({ color: col, transparent: true, opacity: .8, side: T.DoubleSide, blending: T.AdditiveBlending, depthWrite: false })); rg.rotation.x = -Math.PI / 2; rg.position.copy(P.pos).setY(P.pos.y + 1); addEffect(rg, .35, (f, t) => { rg.material.opacity = .8 * (1 - t); rg.scale.setScalar(1 + t * .6); rg.rotation.z += .4; }); }
  P.atkCd = mv.dur * (sam ? .78 : .9); P.slash = 1; P.side ^= 1; setTimeout(() => sfx('zap'), mv.hit * 600); setTimeout(() => sfx('punch'), mv.hit * 1000);
  const fw = _v2.set(Math.sin(P.face), 0, Math.cos(P.face)).clone();
  const c = P.pos.clone().setY(P.pos.y + 1.15);
  // Klingenbogen
  const arc = new T.Mesh(new T.RingGeometry(1.5, 2.9, 32, 1, -1.25, 2.5), new T.MeshBasicMaterial({ color: col, transparent: true, opacity: .8, side: T.DoubleSide, blending: T.AdditiveBlending, depthWrite: false }));
  arc.position.copy(c); arc.rotation.order = 'YXZ'; arc.rotation.set(-Math.PI / 2, 0, 0);
  const holder = new T.Group(); holder.position.copy(c); holder.rotation.order = 'YXZ'; holder.rotation.set(0, P.face, (P.side ? 1 : -1) * mv.tilt); arc.position.set(0, 0, 0); holder.add(arc);
  arc.rotation.z = Math.PI / 2; // Mitte nach vorne
  holder.visible = false; setTimeout(() => { holder.visible = !whirl; }, mv.hit * 700);
  addEffect(holder, .28 + mv.hit, (f, t) => { arc.material.opacity = .85 * (1 - t); arc.rotation.z = Math.PI / 2 + (P.side ? 1 : -1) * (t - .5) * 1.4; });
  const hitAt = () => {
    let hit = whirl ? civHitPt(_v3.copy(P.pos).setY(P.pos.y + 1), mv.r, dmg, null) : civHitPt(_v3.copy(P.pos).addScaledVector(fw, mv.r * .55).setY(P.pos.y + 1), mv.r * .6, dmg, fw);
    for (const e of enemies) if (!e.dead) {
      _v.copy(e.pos).sub(P.pos).setY(0); const d = _v.length();
      if (d < mv.r * Math.max(1, e.scale) && (whirl || d < .8 || _v.normalize().dot(fw) > mv.dot) && Math.abs(e.pos.y - P.pos.y) < 3) {
        hitEnemy(e, dmg, fw); hit = true;
        particles.emit(_v3.copy(e.pos).setY(e.pos.y + 1.1), 14, col, { speed: 7, size: 1, life: .35 });
        if (k.fx === 'slow') e.slow = 3;
        if (k.fx === 'boom') explode(e.pos.clone().setY(e.pos.y + 1), 3.5, dmg * .4, '#ff6a1a', 'p');
        if (k.fx === 'steal') P.hp = Math.min(P.maxHp, P.hp + dmg * .15);
      }
    }
    for (const t of etemples) if (t.alive && Math.hypot(t.x - P.pos.x - fw.x * 2, t.z - P.pos.z - fw.z * 2) < 10) { hitTemple(t, dmg * .6); hit = true; }
    if (k.fx === 'chain' && hit) chainLightning(c, dmg * .5, '#fff36b');
    if (k.fx === 'wave') spawnProj('orb', c.clone().addScaledVector(fw, 1.2), aimDirFrom(c), 'p', dmg * .7, { color: col, speed: 55, size: .55, boom: 3.5 });
    if (mv.tilt > 1.5) { shockwave(P.pos.clone().addScaledVector(fw, 2.2), dmg * .35, col, 6); C.shake = Math.max(C.shake, .3); }
    if (hit) { sfx('hit'); C.shake = Math.max(C.shake, whirl ? .35 : .18); hitStop(whirl || mv.tilt > 1.5 ? .1 : .05); }
  };
  for (const ht of [mv.hit, mv.hit2, mv.hit3]) if (ht != null) setTimeout(hitAt, ht * 1000);
}
// Spezialangriff der Waffe: Speer = Blitz-Speerwurf, Doppel-Katana = Klingensturm
function weaponSpecial(st) {
  const ty = wType(S.katana); if (ty === 'katana' || P.veh || P.dead > 0) return false;
  if (P.sheathed) { P.sheathed = false; P.manualSheath = false; attachKatana(); }
  P.drawT = 0;
  if ((P.wsCd || 0) > 0) { msg('Waffen-Spezial lädt … ' + Math.ceil(P.wsCd) + ' s'); return true; }
  if (P.mana < 20) { msg('Nicht genug Mana'); return true; }
  P.mana -= 20; P.face = C.yaw;
  if (ty === 'dual') { P.wsCd = 5; P.atkCd = DUAL_STORM.dur; doSlash(st, DUAL_STORM); msg('Klingensturm!'); return true; }
  P.wsCd = 5; P.atkCd = SPEAR_THROW.dur; P.kata = { k: 0, t: 0, L: SPEAR, mv: SPEAR_THROW }; msg('Blitz-Speerwurf!');
  const k = KAT[S.katana], col = k.glow || '#9be7ff', dmg = katDmg(S.katana) * st.str * 3;
  setTimeout(() => {
    if (G.state !== 'play') return;
    const h = P.model, o = P.pos.clone().setY(P.pos.y + 1.7), dir = aimDirFrom(o), sp = buildSpear(k, 1.2);
    if (h.katana) h.katana.visible = false;
    sp.position.copy(o); sp.lookAt(o.clone().add(dir)); sfx('zap');
    const done = new Set(); let boomed = false; const far = o.clone().addScaledVector(dir, 70);
    addEffect(sp, 1.5, (f, t) => {
      if (t < .5) { sp.position.lerpVectors(o, far, t / .5); sp.lookAt(far); }
      else { if (!boomed) { boomed = true; explode(sp.position.clone(), 6, dmg * .7, col, 'p'); if (k.fx === 'chain') chainLightning(sp.position.clone(), dmg * .4, '#fff36b'); }
        const hand = P.pos.clone().setY(P.pos.y + 1.4); sp.position.lerpVectors(far, hand, (t - .5) / .5); sp.lookAt(hand); sp.rotateY(Math.PI); }
      particles.emit(sp.position, 3, col, { speed: 1.5, size: 1, life: .35 });
      if (t < .5) for (const e of enemies) if (!e.dead && !done.has(e) && e.pos.distanceTo(sp.position) < 2.6 * Math.max(1, e.scale)) { done.add(e); hitEnemy(e, dmg, dir); particles.emit(_v3.copy(e.pos).setY(e.pos.y + 1), 20, col, { speed: 8, size: 1.2, life: .4 }); }
      if (t < .5) for (const et of etemples) if (et.alive && !done.has(et) && Math.hypot(et.x - sp.position.x, et.z - sp.position.z) < 9) { done.add(et); hitTemple(et, dmg); }
      if (t > .97 && P.model.katana) P.model.katana.visible = true;
    });
  }, SPEAR_THROW.hit * 1000);
  return true;
}
function doPunch(st) {
  if (P.atkCd > 0) return;
  const ma = S.style === 'kampf';
  P.combo = (P.combo || 0) + 1; P.comboT = .8; const fin = ma && P.combo % 4 === 0;
  P.atkCd = ma ? (fin ? .4 : .2) : .32; P.punch = 1; P.side ^= 1; sfx('punch'); trAdd('kraft', 1.5);
  const reach = _v2.set(Math.sin(P.face), 0, Math.cos(P.face)).clone();
  const hitPos = P.pos.clone().addScaledVector(reach, 1.3).setY(P.pos.y + 1.2);
  if (fin) { P.vel.addScaledVector(reach, 9); voiceBlip(); }
  setTimeout(() => {
    let hit = false;
    if (fin) { shockwave(hitPos.clone().setY(P.pos.y), 30 * st.str, '#ffcc33', 6); hitStop(.09); for (const e of enemies) if (!e.dead && e.pos.distanceTo(hitPos) < 3) e.vel.y = 12; }
    for (const e of enemies) if (!e.dead && e.pos.distanceTo(hitPos) < 1.6 * e.scale * (ma ? 1.3 : 1)) { hitEnemy(e, 16 * st.str * (fin ? 2 : 1), reach); hit = true; }
    if (civHitPt(_v3.copy(hitPos).setY(hitPos.y + .9), 1.4, 16 * st.str * (fin ? 2 : 1), reach)) hit = true;
    for (const t of etemples) if (t.alive && Math.hypot(t.x - hitPos.x, t.z - hitPos.z) < 9) { hitTemple(t, 8 * st.str); hit = true; }
    if (hit) { particles.emit(hitPos, ma ? 18 : 10, ma ? '#ffcc33' : '#fff2b0', { speed: 6, size: ma ? 1.1 : .8, life: .3 }); sfx('hit'); C.shake = .12; hitStop(.04); }
  }, 90);
}
function switchChar(i) {
  S.char = i; selChar = i; spawnPlayerModel();
  P.model.root.position.copy(P.pos); P.model.root.rotation.y = P.face;
  particles.emit(_v.copy(P.pos).setY(P.pos.y + 1), 70, CHARS[i].glow || '#ffd23f', { speed: 6, size: 1.4, life: .8, up: 2 });
  sfx('buy'); msg('Du spielst jetzt ' + CHARS[i].name, true); save();
}
function openHeroes() { openPhone('skins'); }
function openHeroesOld() {
  const box = $('heroitems'); box.innerHTML = $('chars').innerHTML;
  box.querySelectorAll('.ch').forEach(el => { el.classList.toggle('on', +el.dataset.i === S.char); el.onclick = () => { closeUI(); switchChar(+el.dataset.i); }; });
  openUI('heroes');
}
function selectPower(i) { if (i < S.equip.length) { S.sel = i; renderHotbar(); } }

function usePower() {
  if (HT) { msg('Deine Kräfte funktionieren in diesem Hotel nicht…'); return; }
  const id = S.equip[S.sel]; if (!id) { msg('Kaufe und rüste Kräfte im Tempel-Shop aus!'); return; }
  trAdd('konz', 4);
  const pw = POW[id], st0 = stats(), L = lvlMul(id), st = { spd: st0.spd, str: st0.str * L, mag: st0.mag * L };
  if ((P.cds[id] || 0) > 0) return;
  const mana = manaOf(id);
  if (P.mana < mana) { msg('Nicht genug Mana'); return; }
  P.mana -= mana; P.cds[id] = cdOf(id);
  const g = gestureFor(id, pw);
  if (g < 0 || P.veh) { powerEffect(id, pw, st); return; }
  P.gest = { g, t: 0, col: pw.color || '#ffffff' }; P.face = C.yaw;
  setTimeout(() => { if (P.dead > 0 || G.state !== 'play') return; powerEffect(id, pw, st); }, GESTURES[g].r * 1000);
}
// Welche Geste passt zu welcher Kraft
function gestureFor(id, pw) {
  const f = pw.gen ? pw.gen.form : id;
  if (['welle', 'fist'].includes(f)) return 0;
  if (['bolt', 'kette', 'meteor', 'regen', 'zone', 'tele', 'sonnenkaiser'].includes(f)) return 1;
  if (['fire', 'ice', 'kugel', 'strahl', 'ki'].includes(f)) return 2;
  if (['salve', 'shield', 'rage', 'heal', 'clone'].includes(f) || id === 'regen') return 3;
  return -1;
}
function powerEffect(id, pw, st) {
  const L = lvlMul(id);
  const o = handOrigin();
  if (pw.gen) { castGen(pw, o, st); return; }
  if (id === 'shield') { P.shield = 8; msg('Schutzschild aktiv!'); sfx('heal'); return; }
  if (id === 'regen') { P.regen = 10; sfx('heal'); return; }
  if (id === 'rage') { P.rage = 10; msg('Kraftrausch!'); sfx('boom'); return; }
  if (id === 'sonnenkaiser') {
    P.cast = 1; const m = st.mag; kiBeam(o, aimDirFrom(o), 320 * m, '#ffd23f'); shockwave(P.pos.clone(), 180 * m, '#ffb000', 26);
    castGen({ color: '#fff1a8', gen: { el: 'licht', form: 'regen', tier: 6 } }, o, st); C.shake = .8; sfx('boom'); return;
  }
  if (id === 'fire') { P.cast = 1; spawnProj('fire', o, aimDirFrom(o), 'p', 34 * st.mag); sfx('fire'); }
  else if (id === 'ice') { P.cast = 1; spawnProj('ice', o, aimDirFrom(o), 'p', 30 * st.mag); sfx('zap'); }
  else if (id === 'heal') { P.hp = Math.min(P.maxHp, P.hp + 60 * L); particles.emit(_v.copy(P.pos).setY(P.pos.y + 1), 60, '#62f08b', { speed: 3, up: 3, size: 1, life: 1.1, spread: 1.4 }); sfx('heal'); }
  else if (id === 'bolt') { P.cast = 1; chainLightning(o, 45 * st.mag, '#fff36b'); }
  else if (id === 'tele') {
    const d = camDir(_v2).setY(0).normalize(); const from = P.pos.clone();
    particles.emit(_v.copy(from).setY(from.y + 1), 50, '#c77dff', { speed: 5, size: 1.2, life: .6 });
    for (let s = 35; s > 0; s -= 2) { const x = P.pos.x + d.x * s, z = P.pos.z + d.z * s; if (!overlapsCollider(x, z, .5, .5, 0)) { P.pos.set(x, Math.max(groundAt(x, z), P.pos.y), z); break; } }
    particles.emit(_v.copy(P.pos).setY(P.pos.y + 1), 50, '#c77dff', { speed: 5, size: 1.2, life: .6 }); sfx('zap');
  }
  else if (id === 'meteor') {
    P.cast = 1; const tgt = aimPoint(260);
    for (let i = 0; i < 14; i++) setTimeout(() => { const p = tgt.clone().add(_v.set((rand() - .5) * 26, 0, (rand() - .5) * 26)); spawnProj('meteor', p.clone().add(_v2.set(-20, 90, -10)), p.clone().sub(_v2.set(p.x - 20, p.y + 90, p.z - 10)).normalize(), 'p', 60 * st.mag); }, i * 140);
    sfx('fire');
  }
  else if (id === 'leap') { P.vel.y = 34; P.onGround = false; particles.emit(P.pos, 30, '#9be15d', { speed: 7, size: 1.2, life: .6 }); sfx('jump'); }
  else if (id === 'dash') { P.dash = 7 + lvlOf(id); msg('Sturmschritt!'); sfx('zap'); }
  else if (id === 'ki') { P.cast = 1.0; kiBeam(o, aimDirFrom(o), 85 * st.mag, '#4fc3ff'); }
  else if (id === 'fist') { P.punch = 1; shockwave(P.pos.clone(), 60 * st.str, '#ffb300', 16); }
  else if (id === 'clone') { spawnClones(); }
  else if (id === 'fly') { P.fly = !P.fly; if (P.fly) { P.vel.y = 8; msg('Schwebeflug an – Leertaste hoch, C runter'); } else msg('Schwebeflug aus'); }
}

/* Projektile & Effekte */
const projMats = {};
const projMat = c => projMats[c] || (projMats[c] = new T.MeshBasicMaterial({ color: c }));
const glowMat = c => projMats['g' + c] || (projMats['g' + c] = new T.MeshBasicMaterial({ color: c, transparent: true, opacity: .45, blending: T.AdditiveBlending, depthWrite: false }));
const shurikenGeo = new PB().box('#9aa3ad', 0, 0, 0, .7, .05, .14).box('#9aa3ad', 0, 0, 0, .14, .05, .7).geo();
function spawnProj(kind, origin, dir, owner, dmg, opt) {
  const def = opt ? [opt.speed, opt.color, opt.size, opt.boom] : { fire: [55, '#ff6a1a', .45, 4.5], ice: [80, '#bff1ff', .3, 0], shuriken: [38, '#cccccc', .3, 0], rocket: [160, '#ffaa33', .35, 9], meteor: [95, '#ff3b1f', 1.1, 8] }[kind];
  let mesh;
  if (kind === 'shuriken') mesh = new T.Mesh(shurikenGeo, VCOL);
  else { mesh = new T.Mesh(GEO.sphL, projMat(def[1])); mesh.scale.setScalar(def[2]); const gl = new T.Mesh(GEO.sphL, glowMat(def[1])); gl.scale.setScalar(2.2); mesh.add(gl); }
  if (kind === 'ice') mesh.scale.set(.2, .2, 1.2);
  mesh.position.copy(origin); mesh.lookAt(_v.copy(origin).add(dir)); scene.add(mesh);
  projectiles.push({ kind, mesh, p: origin.clone(), v: dir.clone().multiplyScalar(def[0]), owner, dmg, color: def[1], r: def[2] + .6, boom: def[3], life: 4, life0: 4, slow: kind === 'ice' || (opt && opt.slow) });
}
function updateProjectiles(dt) {
  for (let i = projectiles.length - 1; i >= 0; i--) {
    const pr = projectiles[i]; pr.life -= dt;
    pr.p.addScaledVector(pr.v, dt); pr.mesh.position.copy(pr.p);
    if (pr.kind === 'shuriken') pr.mesh.rotation.y += dt * 25;
    else particles.emit(pr.p, pr.r > 1.3 ? 4 : 1, pr.color, { speed: 1, size: pr.r > 1.3 ? 3 : 1.1, life: .35, spread: .3 });
    let hit = pr.life <= 0 || pr.p.y < Math.max(groundAt(pr.p.x, pr.p.z), -0.5);
    if (!hit && pr.life < pr.life0 - .03 && inSolid(pr.p.x, pr.p.y, pr.p.z)) { hit = true; particles.emit(pr.p, 6, '#ffe7a0', { speed: 4, size: .5, life: .25 }); }
    if (!hit && pr.owner === 'p') {
      for (const e of enemies) if (!e.dead && _v.copy(e.pos).setY(e.pos.y + 1 * e.scale).distanceTo(pr.p) < pr.r + .5 * e.scale) { hitEnemy(e, pr.dmg, pr.v.clone().normalize()); if (pr.slow) e.slow = 3; hit = true; break; }
      if (!hit && civHitPt(pr.p, pr.r + .6, pr.dmg, null)) hit = true;
      if (!hit) for (const t of etemples) if (t.alive && Math.hypot(t.x - pr.p.x, t.z - pr.p.z) < 10 && pr.p.y < t.y + 14) { hitTemple(t, pr.dmg); hit = true; break; }
    }
    if (!hit && pr.owner === 'e' && !P.veh && _v.copy(P.pos).setY(P.pos.y + 1).distanceTo(pr.p) < pr.r + .4) { hurtPlayer(pr.dmg); hit = true; }
    if (hit) {
      if (pr.boom) explode(pr.p, pr.boom, pr.dmg * .6, pr.color, pr.owner);
      else particles.emit(pr.p, 12, pr.color, { speed: 5, size: .8, life: .4 });
      scene.remove(pr.mesh); projectiles.splice(i, 1);
    }
  }
}
function explode(p, radius, dmg, color = '#ff8a2a', owner = 'p') {
  if (owner === 'e') { particles.emit(p, 40, color, { speed: radius * 2, size: 2, life: .6 }); sfx('boom'); if (P.pos.distanceTo(p) < radius) hurtPlayer(dmg * .5); return; }
  particles.emit(p, 70, color, { speed: radius * 2.2, size: 2.4, life: .8, up: 2 });
  particles.emit(p, 40, '#5a5a5a', { speed: radius, size: 3, life: 1.3, up: 3, grav: -1 });
  sfx('boom');
  const d = camera.position.distanceTo(p); C.shake = Math.max(C.shake, clamp(1 - d / 80, 0, 1) * .6);
  for (const e of enemies) if (!e.dead) { const dd = e.pos.distanceTo(p); if (dd < radius + 1) hitEnemy(e, dmg * (1 - dd / (radius + 1) * .5), _v2.copy(e.pos).sub(p).normalize()); }
  civHitPt(p, radius + 1, dmg, null);
  for (const t of etemples) if (t.alive && Math.hypot(t.x - p.x, t.z - p.z) < radius + 9) hitTemple(t, dmg * .8);
}
function addEffect(mesh, life, upd) { scene.add(mesh); effects.push({ mesh, life, max: life, upd }); }
function updateEffects(dt) { for (let i = effects.length - 1; i >= 0; i--) { const f = effects[i]; f.life -= dt; f.upd && f.upd(f, 1 - f.life / f.max); if (f.life <= 0) { scene.remove(f.mesh); if (f.mesh.geometry) { f.mesh.geometry !== GEO.cyl && f.mesh.geometry.dispose(); } else f.mesh.traverse(o => o.geometry && o.geometry.dispose()); effects.splice(i, 1); } } }
function castGen(pw, o, st) {
  const c = pw.color, m = st.mag * pw.gen.tier, el = pw.gen.el, slow = el === 'eis' || el === 'wasser';
  P.cast = 1;
  switch (pw.gen.form) {
    case 'kugel': spawnProj('orb', o, aimDirFrom(o), 'p', 30 * m, { color: c, speed: 65, size: .45, boom: 4, slow }); sfx('fire'); break;
    case 'salve': { const d = aimDirFrom(o); for (let k = -2; k <= 2; k++) spawnProj('orb', o, d.clone().applyAxisAngle(_v2.set(0, 1, 0), k * .12), 'p', 15 * m, { color: c, speed: 70, size: .3, boom: 2, slow }); sfx('zap'); break; }
    case 'strahl': kiBeam(o, aimDirFrom(o), 65 * m, c); break;
    case 'welle': P.punch = 1; shockwave(P.pos.clone(), 50 * m, c, 15, slow); break;
    case 'regen': { const tgt = aimPoint(260); for (let i = 0; i < 12; i++) setTimeout(() => { const q = tgt.clone().add(_v.set((rand() - .5) * 24, 0, (rand() - .5) * 24)); const from = q.clone().add(_v2.set(-15, 80, -8)); spawnProj('orb', from, q.clone().sub(from).normalize(), 'p', 40 * m, { color: c, speed: 95, size: .9, boom: 6, slow }); }, i * 130); sfx('fire'); break; }
    case 'kette': chainLightning(o, 42 * m, c, slow); break;
    case 'zone': damageZone(aimPoint(120), 15 * m, c, slow); break;
  }
}
function damageZone(p, dmg, color, slow) {
  sfx('zap');
  const ring = new T.Mesh(new T.CircleGeometry(8, 40), new T.MeshBasicMaterial({ color, transparent: true, opacity: .35, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide }));
  ring.rotation.x = -Math.PI / 2; ring.position.copy(p).setY(groundAt(p.x, p.z) + .25);
  let tick = 0;
  addEffect(ring, 5, (f, t) => {
    ring.material.opacity = .35 * (1 - t * .6) * (.8 + Math.sin(G.time * 8) * .2);
    particles.emit(_v.set(p.x + (rand() - .5) * 14, ring.position.y + .3, p.z + (rand() - .5) * 14), 2, color, { speed: 1, up: 3, size: 1.2, life: .8 });
    tick -= 1 / 60; if (tick > 0) return; tick = .5;
    for (const e of enemies) if (!e.dead && Math.hypot(e.pos.x - p.x, e.pos.z - p.z) < 8) { hitEnemy(e, dmg, null); if (slow) e.slow = 2; }
    civHitPt(_v3.set(p.x, p.y + 1, p.z), 8, dmg, null);
    for (const t2 of etemples) if (t2.alive && Math.hypot(t2.x - p.x, t2.z - p.z) < 16) hitTemple(t2, dmg * .8);
  });
}
function kiBeam(o, dir, dmg, color = '#4fc3ff') {
  sfx('beam');
  const len = 90, end = o.clone().addScaledVector(dir, len);
  const g = new T.CylinderGeometry(1, 1, 1, 16, 1, true); g.rotateX(Math.PI / 2); g.translate(0, 0, .5);
  const core = new T.Mesh(g, new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false }));
  const outer = new T.Mesh(g, new T.MeshBasicMaterial({ color, transparent: true, opacity: .55, blending: T.AdditiveBlending, depthWrite: false }));
  core.add(outer); outer.scale.set(2.4, 2.4, 1);
  core.position.copy(o); core.lookAt(end); core.scale.set(.5, .5, len);
  addEffect(core, .7, (f, t) => { const s = .5 + Math.sin(t * Math.PI) * .6; core.scale.set(s, s, len); core.material.opacity = 1 - t; outer.material.opacity = .55 * (1 - t); core.position.copy(handOrigin()); });
  particles.emit(o, 40, color, { speed: 8, size: 1.5, life: .5 });
  const seg = new T.Line3(o, end), cp = new T.Vector3();
  for (const e of enemies) if (!e.dead) { seg.closestPointToPoint(_v.copy(e.pos).setY(e.pos.y + 1), true, cp); if (cp.distanceTo(_v) < 2.6 * e.scale) hitEnemy(e, dmg, dir); }
  civHitSeg(seg, 2.6, dmg, dir);
  for (const t of etemples) if (t.alive) { seg.closestPointToPoint(_v.set(t.x, t.y + 5, t.z), true, cp); if (cp.distanceTo(_v) < 10) { hitTemple(t, dmg * 1.4); particles.emit(cp, 40, color, { speed: 10, size: 2, life: .6 }); } }
  C.shake = .35;
}
function chainLightning(o, dmg, color, slow) {
  sfx('zap');
  const pts = [o.clone()], hitSet = new Set(); let cur = o.clone();
  for (let k = 0; k < 5; k++) {
    let best = null, bd = k === 0 ? 45 : 22;
    for (const e of enemies) if (!e.dead && !hitSet.has(e)) { const d = e.pos.distanceTo(cur); if (d < bd) { bd = d; best = e; } }
    if (!best) break; hitSet.add(best); cur = best.pos.clone().setY(best.pos.y + 1.1 * best.scale); pts.push(cur.clone()); hitEnemy(best, dmg, null); if (slow) best.slow = 2;
  }
  if (pts.length === 1) { const t = aimPoint(60); pts.push(t); for (const et of etemples) if (et.alive && Math.hypot(et.x - t.x, et.z - t.z) < 12) hitTemple(et, dmg * 1.3); }
  const zz = [];
  for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1]; for (let s = 0; s <= 6; s++) { const p = a.clone().lerp(b, s / 6); if (s && s < 6) p.add(_v.set(rand() - .5, rand() - .5, rand() - .5).multiplyScalar(1.6)); zz.push(p); } }
  const line = new T.Line(new T.BufferGeometry().setFromPoints(zz), new T.LineBasicMaterial({ color, transparent: true }));
  addEffect(line, .3, (f, t) => { line.material.opacity = 1 - t; });
  for (const p of pts) particles.emit(p, 14, color, { speed: 6, size: 1, life: .4 });
}
function shockwave(p, dmg, color, R, slow) {
  sfx('boom'); C.shake = .5;
  const ring = new T.Mesh(new T.RingGeometry(.8, 1.4, 48), new T.MeshBasicMaterial({ color, transparent: true, side: T.DoubleSide, blending: T.AdditiveBlending, depthWrite: false }));
  ring.rotation.x = -Math.PI / 2; ring.position.copy(p).setY(p.y + .3);
  addEffect(ring, .6, (f, t) => { const s = 1 + t * (R - 2); ring.scale.set(s, s, s); ring.material.opacity = 1 - t; });
  particles.emit(_v.copy(p).setY(p.y + .5), 60, color, { speed: 14, size: 1.6, life: .5 });
  for (const e of enemies) if (!e.dead) { const d = e.pos.distanceTo(p); if (d < R) { const kb = _v2.copy(e.pos).sub(p).setY(0).normalize(); hitEnemy(e, dmg * (1 - d / (R * 1.5)), kb); if (slow) e.slow = 2; e.vel.addScaledVector(kb, 18); e.vel.y = 9; } }
  civHitPt(_v3.copy(p).setY(p.y + 1), R, dmg, null);
  for (const t of etemples) if (t.alive && Math.hypot(t.x - p.x, t.z - p.z) < R + 4) hitTemple(t, dmg * 1.2);
}
function spawnClones() {
  for (let i = 0; i < 3; i++) {
    const h = buildHumanoid(P.cfg, { ghost: true, noShadow: true });
    const a = P.face + (i - 1) * 1.2;
    const pos = P.pos.clone().add(_v.set(Math.sin(a) * 2.5, 0, Math.cos(a) * 2.5));
    h.root.position.copy(pos); scene.add(h.root);
    particles.emit(_v.copy(pos).setY(pos.y + 1), 30, '#8a4fff', { speed: 4, size: 1.2, life: .6 });
    clones.push({ h, pos, life: 15, face: P.face, atk: 0, punch: 0, side: 0 });
  }
  sfx('zap');
}
function updateClones(dt) {
  for (let i = clones.length - 1; i >= 0; i--) {
    const c = clones[i]; c.life -= dt;
    let target = null, bd = 60;
    for (const e of enemies) if (!e.dead) { const d = e.pos.distanceTo(c.pos); if (d < bd) { bd = d; target = e; } }
    const goal = target ? target.pos : P.pos; const d = Math.hypot(goal.x - c.pos.x, goal.z - c.pos.z);
    let sp = 0;
    if (d > (target ? 1.6 : 4)) { sp = target ? 11 : Math.min(12, d * 2); c.face = Math.atan2(goal.x - c.pos.x, goal.z - c.pos.z); c.pos.x += Math.sin(c.face) * sp * dt; c.pos.z += Math.cos(c.face) * sp * dt; }
    else if (target) { c.atk -= dt; if (c.atk <= 0) { c.atk = .45; c.punch = 1; c.side ^= 1; hitEnemy(target, 14, _v.set(Math.sin(c.face), 0, Math.cos(c.face))); } }
    c.pos.y = groundAt(c.pos.x, c.pos.z);
    c.punch = Math.max(0, c.punch - dt * 3);
    c.h.root.position.copy(c.pos); c.h.root.rotation.y = c.face;
    animH(c.h, dt, { speed: sp, punch: c.punch, side: c.side });
    if (c.life <= 0) { particles.emit(_v.copy(c.pos).setY(c.pos.y + 1), 30, '#8a4fff', { speed: 4, size: 1.2, life: .6 }); scene.remove(c.h.root); clones.splice(i, 1); }
  }
}

/* ================= Gegner ================= */
const ONI = [{ name: 'Oni', skin: '#c0392b', hairC: '#1a1a1a' }, { name: 'Oni', skin: '#3b5bdb', hairC: '#eeeeee' }];
function spawnEnemy(t) {
  const ninja = rand() < .55;
  let cfg;
  if (ninja) cfg = { f: 0, skin: '#e8b892', hair: 'buzz', hairC: '#111', eye: '#8a2a2a', outfit: 'ninja', top: '#16141c', bottom: '#16141c', shoe: '#111', acc1: '#c62f2f', shirt: '#222', extras: ['sword'], scale: 1 };
  else { const o = pick(ONI); cfg = { f: 0, skin: o.skin, hair: 'messy', hairC: o.hairC, eye: '#ffd23f', outfit: 'hakama', top: o.skin, bottom: '#e0a020', shoe: '#3a2a1a', acc1: '#222', shirt: '#222', extras: [], horns: true, club: true, scale: 1.45 }; }
  const h = buildHumanoid(cfg);
  const a = t.yaw + (rand() - .5) * 1.4, x = t.x + Math.sin(a) * 20, z = t.z + Math.cos(a) * 20;
  const e = { h, ninja, pos: new T.Vector3(x, groundAt(x, z), z), vel: new T.Vector3(), face: a, hp: ninja ? 55 : 130, max: ninja ? 55 : 130, temple: t, atk: 1, throwT: 2 + rand() * 2, punch: 0, side: 0, dead: 0, slow: 0, scale: cfg.scale, wander: null, bar: makeBar(1.2, 0xff3355) };
  h.root.position.copy(e.pos); scene.add(h.root); scene.add(e.bar);
  particles.emit(_v.copy(e.pos).setY(e.pos.y + 1), 30, '#9b1fff', { speed: 4, size: 1.4, life: .7 });
  if (t.fort) { e.hp = e.max = e.max * 2; e.fortG = true; h.root.scale.multiplyScalar(1.1); }
  enemies.push(e); t.enemies.push(e);
}
function hitEnemy(e, dmg, dir) {
  if (e.dead) return;
  if (S.style === 'jaeger') dmg *= 1.45 * (1 + styleLvl('jaeger') * .03);
  e.hp -= dmg; e.hurt = .15; e.alert = true;
  if (e.police) { WT.lost = 0; if (e.hp <= 0) wantedAdd(1, 'Ein Polizist wurde besiegt.'); }
  addStyleXp(Math.min(dmg, 200) * .25); comboHit();
  if (dir) { e.vel.x += dir.x * 6; e.vel.z += dir.z * 6; }
  particles.emit(_v.copy(e.pos).setY(e.pos.y + 1.1 * e.scale), 8, '#ff3b3b', { speed: 4, size: .7, life: .35 });
  if (e.hp <= 0) {
    e.dead = 2.2; S.kills++; addXp(e.duel ? 0 : e.ninja ? 15 : 25);
    if (!e.duel) dropCoins(e.pos.x, e.pos.y, e.pos.z, e.ninja ? 30 : 55);
    e.bar.visible = false;
  }
}
function hitTemple(t, dmg) {
  if (!t.alive) return;
  if (S.style === 'jaeger') dmg *= 1.5;
  t.hp -= dmg; setBar(t.bar, Math.max(0, t.hp / t.max)); t.bar.visible = true;
  if (t.hp <= 0) destroyTemple(t, true);
}
function destroyTemple(t, reward) {
  t.alive = false; t.mesh.visible = false; t.aura.visible = false; t.orbs.visible = false; t.bar.visible = false; t.label.visible = false; t.label.userData.off = true;
  const r = ruinModel(); r.position.set(t.x, t.y, t.z); r.rotation.y = t.yaw; scene.add(r);
  for (const e of t.enemies) if (!e.dead) hitEnemy(e, 9999, null);
  if (reward) {
    for (let k = 0; k < 4; k++) setTimeout(() => explode(_v3.set(t.x + (rand() - .5) * 14, t.y + 4 + rand() * 6, t.z + (rand() - .5) * 14).clone(), 6, 0, pick(['#ff3344', '#9b1fff', '#ff8a2a'])), k * 220);
    S.yen += t.fort ? 2500 : 600; addXp(t.fort ? 600 : 200); S.destroyed.push(t.id); msg((t.fort ? 'Festungstempel ' : 'Dämonentempel ') + t.name + ' zerstört! +¥' + (t.fort ? 2500 : 600), true); medalPop(); updatePortalSlots(); save();
    if (S.destroyed.length === etemples.length) msg('Alle ' + etemples.length + ' Medaillons! Bring sie zum Portal bei Sendai – dort wartet der Boss!', true);
  }
}
function updateEnemies(dt) {
  for (const t of etemples) {
    if (!t.alive) continue;
    t.orbs.rotation.y += dt * 1.2; t.orbs.children.forEach((o, i) => { const a = o.userData.a + G.time; o.position.set(Math.sin(a) * 7, Math.sin(G.time * 2 + i) * 1.2, Math.cos(a) * 7); });
    t.aura.material.opacity = .1 + Math.sin(G.time * 2) * .03;
    t.bar.quaternion.copy(camera.quaternion);
    const d = Math.hypot(t.x - P.pos.x, t.z - P.pos.z);
    t.enemies = t.enemies.filter(e => enemies.includes(e));
    if (d < 170) { t.spawnT -= dt; if (t.spawnT <= 0 && t.enemies.filter(e => !e.dead).length < (t.fort ? 9 : 4)) { spawnEnemy(t); if (t.fort) spawnEnemy(t); t.spawnT = t.fort ? 4 : 6; } }
    else if (d > 400 && t.enemies.length) { for (const e of t.enemies) removeEnemy(e); t.enemies = []; }
  }
  for (let i = enemies.length - 1; i >= 0; i--) {
    const e = enemies[i];
    if (e.dead) { e.dead -= dt; animH(e.h, dt, { dead: true }); if (e.boss && boss && !boss.won) bossDefeated(); if (e.dead <= 0) removeEnemy(e); continue; }
    if (e.boss) bossTick(e, dt);
    const tx = e.tgt ? e.tgt : P.veh ? P.veh.pos : P.pos;
    const dx = tx.x - e.pos.x, dz = tx.z - e.pos.z, d = Math.hypot(dx, dz);
    if (e.guard) stealthSense(e, dt, dx, dz, d, tx);
    const chase = d < (S.style === 'ninja' && !e.hurt && e.hp >= e.max ? 32 : 75) && P.dead <= 0 && (!e.guard || e.alert) && !e.flee;
    e.slow = Math.max(0, e.slow - dt); e.hurt = Math.max(0, (e.hurt || 0) - dt);
    let sp = 0, want = e.face;
    const reach = e.ninja ? 1.7 : 2.6;
    if (e.flee) { want = Math.atan2(-dx, -dz); sp = d < 60 ? e.flee : 0; }
    else if (chase) {
      want = Math.atan2(dx, dz);
      if (d > reach) sp = (e.ninja ? 9 : 6.5) * (e.slow ? .4 : 1);
      if (e.duel && d > 5) { e.throwT -= dt; if (e.throwT <= 0) { e.throwT = e.duel.fire * (.7 + rand() * .6); e.punch = 1; const o = e.pos.clone().setY(e.pos.y + 1.3); spawnProj('fire', o, _v.copy(tx).setY(tx.y + 1).sub(o).normalize(), 'e', e.duel.dmg); } }
      else if ((e.police || e.gun) && d > 6 && d < 42 && (e.tgt || losClear(e.pos.x, e.pos.y + 1.5, e.pos.z, tx.x, tx.y + (P.crouch ? .7 : 1.2), tx.z))) { e.throwT -= dt; if (e.throwT <= 0) { e.throwT = 1.4 + rand() * 1.2; e.punch = 1; const o = e.pos.clone().setY(e.pos.y + 1.3); spawnProj('bullet', o, _v.copy(tx).setY(tx.y + 1).sub(o).normalize(), 'e', 6, { speed: 70, color: '#ffe27a', size: .14, boom: 0 }); } }
      else if (e.ninja && d > 10 && d < 38) { e.throwT -= dt; if (e.throwT <= 0) { e.throwT = 2.2 + rand() * 1.5; e.punch = 1; const o = e.pos.clone().setY(e.pos.y + 1.3); spawnProj('shuriken', o, _v.copy(tx).setY(tx.y + 1).sub(o).normalize(), 'e', 7); } }
      e.atk -= dt;
      if (d <= reach + .3 && e.atk <= 0) { e.atk = e.duel ? .6 : e.ninja ? .8 : 1.3; e.punch = 1; e.side ^= 1; if (e.tgt) { if (e.onTgtHit) e.onTgtHit(e.ninja ? 6 : 9); } else setTimeout(() => { if (!e.dead && e.pos.distanceTo(P.pos) < reach + 1.2) hurtPlayer(e.duel ? e.duel.dmg : (e.ninja ? 8 : 16) * (e.fortG ? 1.5 : 1)); }, 180); }
      if (e.duel && d > reach) sp = e.duel.spd * (e.slow ? .5 : 1);
      if (e.duel && e.onG && rand() < dt * .35) { e.vel.y = 11; }
    } else if (e.guard) {
      if (e.patrol) { const pt = e.patrol[e.pi || 0], wx = pt[0] - e.pos.x, wz = pt[1] - e.pos.z; if (Math.hypot(wx, wz) < 1.2) { e.pi = 1 - (e.pi || 0); e.wait = 2.5; } else if ((e.wait = Math.max(0, (e.wait || 0) - dt)) <= 0) { want = Math.atan2(wx, wz); sp = 2.1; } else want = e.face + .4 * dt; }
      else want = (e.baseFace || 0) + Math.sin(G.time * .55 + (e.seed || 0)) * .95;
    } else {
      if (!e.wander || rand() < dt * .2) { const a = rand() * TAU; e.wander = [e.temple.x + Math.sin(a) * 25, e.temple.z + Math.cos(a) * 25]; }
      const wx = e.wander[0] - e.pos.x, wz = e.wander[1] - e.pos.z; if (Math.hypot(wx, wz) > 2) { want = Math.atan2(wx, wz); sp = 2; }
    }
    let df = want - e.face; df = Math.atan2(Math.sin(df), Math.cos(df)); e.face += df * Math.min(1, 8 * dt);
    e.vel.x += (Math.sin(e.face) * sp - e.vel.x) * Math.min(1, 6 * dt); e.vel.z += (Math.cos(e.face) * sp - e.vel.z) * Math.min(1, 6 * dt);
    e.vel.y -= 30 * dt;
    e.pos.addScaledVector(e.vel, dt);
    let g = groundAt(e.pos.x, e.pos.z); g = collide(e.pos, .5 * e.scale, g);
    e.onG = false; if (e.pos.y < g) { e.pos.y = g; e.vel.y = 0; e.onG = true; }
    if (e.duel) { const ax = e.pos.x - e.temple.x, az = e.pos.z - e.temple.z, l = Math.hypot(ax, az); const lr = e.duel.r || 16; if (l > lr) { e.pos.x = e.temple.x + ax / l * lr; e.pos.z = e.temple.z + az / l * lr; } }
    if (g < -.8) { e.pos.y = Math.max(e.pos.y, -.9); }
    e.punch = Math.max(0, e.punch - dt * 2.8);
    e.h.root.position.copy(e.pos); e.h.root.rotation.y = e.face;
    e.h.root.position.x += e.hurt ? (rand() - .5) * .15 : 0;
    animH(e.h, dt, { speed: Math.hypot(e.vel.x, e.vel.z), air: e.pos.y > g + .3, punch: e.punch, side: e.side });
    e.bar.position.set(e.pos.x, e.pos.y + 2.3 * e.scale, e.pos.z); e.bar.quaternion.copy(camera.quaternion); setBar(e.bar, e.hp / e.max);
    // vom Auto erfasst
    if (P.veh && P.veh.type === 'car' && Math.abs(P.veh.speed) > 8 && e.pos.distanceTo(P.veh.pos) < 2.8) hitEnemy(e, Math.abs(P.veh.speed) * 3, _v.set(Math.sin(P.veh.yaw), .5, Math.cos(P.veh.yaw)));
  }
}
function removeEnemy(e) { scene.remove(e.h.root); scene.remove(e.bar); const i = enemies.indexOf(e); if (i >= 0) enemies.splice(i, 1); }
function hurtPlayer(d) {
  if (P.inv > 0 || P.dead > 0 || P.veh || P.god) return;
  P.hp -= d * (P.shield > 0 ? .2 : 1); P.inv = .25; sfx('hurt'); trAdd('ausdauer', d * .2);
  const fl = $('flash'); fl.style.opacity = 1; setTimeout(() => fl.style.opacity = 0, 160);
  if (P.hp <= 0 && duel) { endDuel(false, 'Duell verloren! Übe weiter und versuch es nochmal.'); return; }
  if (P.hp <= 0) { P.hp = 0; P.dead = 3; P.fly = false; const loss = Math.floor(S.yen * .1); S.yen -= loss; msg('Besiegt! Du verlierst ¥' + loss, true); }
}

/* ================= NPCs ================= */
function updateNPCs(dt) {
  for (const p of places) {
    if (p.type === 'airport') continue;
    const d = Math.hypot(p.x - P.pos.x, p.z - P.pos.z);
    if (d < 260 && !p.npcOn) {
      p.npcOn = true; const r = mulberry(strHash(p.name) + 99), n = p.type === 'city' ? 7 : 4;
      for (let i = 0; i < n; i++) {
        const h = buildHumanoid(randomNpcCfg(r)); const a = r() * TAU, dd = 8 + r() * p.size * .5;
        const pos = new T.Vector3(p.x + Math.sin(a) * dd, 0, p.z + Math.cos(a) * dd); pos.y = groundAt(pos.x, pos.z);
        h.root.position.copy(pos); scene.add(h.root);
        p.npcs.push({ h, pos, face: a, tgt: null, wait: r() * 3 });
      }
    } else if (d > 360 && p.npcOn) { p.npcOn = false; for (const n of p.npcs) scene.remove(n.h.root); p.npcs = []; }
    if (!p.npcOn || d > 200) continue;
    for (const n of p.npcs) {
      let sp = 0;
      if (n.dead) {
        n.dead -= dt; animH(n.h, dt, { dead: true });
        if (n.dead <= 0) { n.dead = 0; n.hp = 40; n.flee = 0; const a = rand() * TAU, dd = 8 + rand() * p.size * .5; n.pos.set(p.x + Math.sin(a) * dd, 0, p.z + Math.cos(a) * dd); n.pos.y = groundAt(n.pos.x, n.pos.z); scene.remove(n.h.root); n.h = buildHumanoid(randomNpcCfg(Math.random)); n.h.root.position.copy(n.pos); scene.add(n.h.root); }
        continue;
      }
      if (P.veh && P.veh.type === 'car' && Math.abs(P.veh.speed) > 7 && n.pos.distanceTo(P.veh.pos) < 2.6) civDamage(n, Math.abs(P.veh.speed) * 3, _v.set(Math.sin(P.veh.yaw), 0, Math.cos(P.veh.yaw)));
      if (n.flee > 0) {
        n.flee -= dt; sp = 5.2; const want = Math.atan2(n.pos.x - P.pos.x, n.pos.z - P.pos.z); let df = want - n.face; df = Math.atan2(Math.sin(df), Math.cos(df)); n.face += df * Math.min(1, 6 * dt);
        n.pos.x += Math.sin(n.face) * sp * dt; n.pos.z += Math.cos(n.face) * sp * dt; n.tgt = null;
      }
      else if (n.wait > 0) n.wait -= dt;
      else {
        if (!n.tgt) { const a = rand() * TAU, dd = 6 + rand() * p.size * .6; n.tgt = [p.x + Math.sin(a) * dd, p.z + Math.cos(a) * dd]; }
        const dx = n.tgt[0] - n.pos.x, dz = n.tgt[1] - n.pos.z, l = Math.hypot(dx, dz);
        if (l < 1) { n.tgt = null; n.wait = 2 + rand() * 4; }
        else { sp = 1.7; const want = Math.atan2(dx, dz); let df = want - n.face; df = Math.atan2(Math.sin(df), Math.cos(df)); n.face += df * Math.min(1, 5 * dt); n.pos.x += Math.sin(n.face) * sp * dt; n.pos.z += Math.cos(n.face) * sp * dt; }
      }
      const g = collide(n.pos, .4, groundAt(n.pos.x, n.pos.z)); n.pos.y = g;
      if (Math.hypot(n.pos.x - P.pos.x, n.pos.z - P.pos.z) < 1) { n.tgt = null; }
      n.h.root.position.copy(n.pos); n.h.root.rotation.y = n.face;
      animH(n.h, dt, { speed: sp });
    }
  }
}

/* ================= Fahrzeuge steuern ================= */
// Einsteige-Animation (nach Cedriks Video): hingehen, Tür öffnen, bücken, reinsetzen, Beine nach vorne
const isSeatCar = v => v && v.type === 'car' && CAR_KINDS[v.kind] && !CAR_KINDS[v.kind].f1 && !CAR_KINDS[v.kind].bike && !CAR_KINDS[v.kind].boat && !CAR_KINDS[v.kind].tank;
function seatWorld(v, out) {
  const K2 = CAR_KINDS[v.kind], g = K2.glass && K2.glass[1] ? K2.glass[1] : [.3, 1.3];
  const lx = -.42, ly = g[1] - .28 - 1.22, lz = g[0] - .62, c = Math.cos(v.yaw), sn = Math.sin(v.yaw);
  return out.set(v.pos.x + c * lx + sn * lz, v.pos.y + ly, v.pos.z - sn * lx + c * lz);
}
function doorWorld(v, out) { const c = Math.cos(v.yaw), sn = Math.sin(v.yaw), K2 = CAR_KINDS[v.kind], hw = (K2.w || 1.8) / 2 + .75, lz = (K2.glass && K2.glass[1] ? K2.glass[1][0] : .3) - .4; return out.set(v.pos.x - c * hw + sn * lz, v.pos.y, v.pos.z + sn * hw + c * lz); }
const BOARD = 1.3;
function carSeatPose(dt) {
  const v = P.veh; if (!isSeatCar(v)) return;
  const h = P.model, b = P.board, a = P.alight;
  let t = b ? b.t : a ? BOARD - a.t * 1.6 : BOARD;
  if (b) { b.t += dt; if (b.t >= BOARD) P.board = null; }
  if (a) { a.t += dt; if (BOARD - a.t * 1.6 <= .55) { P.alight = null; finishExit(v); return; } }
  t = clamp(t, 0, BOARD);
  const door = doorWorld(v, new T.Vector3()), seat = seatWorld(v, new T.Vector3()), faceCar = v.yaw + Math.PI / 2;
  const sm = u => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); };
  let pos, face, speed = 0;
  if (t < .42) { const from = b ? b.from : door, u = sm(t / .42); pos = from.clone().lerp(door, u); face = Math.atan2(door.x - from.x, door.z - from.z); speed = from.distanceTo(door) > .3 && u < .95 ? 3.2 : 0; pos.y = groundAt(pos.x, pos.z); }
  else if (t < .65) { pos = door.clone(); pos.y = Math.max(groundAt(pos.x, pos.z), v.pos.y); face = faceCar; }
  else { const u = sm((t - .65) / .32); pos = door.clone().lerp(seat, u); pos.y = lerp(Math.max(groundAt(door.x, door.z), v.pos.y), seat.y, u); face = faceCar + (v.yaw - faceCar) * sm((t - .75) / .3); }
  h.root.position.copy(pos); h.root.rotation.set(0, face, 0);
  animH(h, dt, { speed });
  if (t >= .42 && t < .65) { const u = Math.sin(clamp((t - .42) / .23, 0, 1) * Math.PI); h.sL.rotation.x = -1.35 * u; h.sL.rotation.z = .35 * u; h.eL.rotation.x = -.2; h.spine.rotation.y = .3 * u; }
  if (t >= .65) {
    const bend = Math.sin(clamp((t - .65) / .35, 0, 1) * Math.PI), sit = sm((t - .85) / .4);
    h.body.position.y = lerp(.93 - bend * .2, .5, sm((t - .7) / .3)); h.body.rotation.x = bend * .55 - sit * .12;
    h.hL.rotation.x = h.hR.rotation.x = lerp(-bend * .7, -1.45, sit); h.kL.rotation.x = h.kR.rotation.x = lerp(bend * 1.1, .45, sit);
    h.hL.rotation.z = .08; h.hR.rotation.z = -.08;
    h.sL.rotation.x = h.sR.rotation.x = lerp(-.3, -1.0, sit); h.eL.rotation.x = h.eR.rotation.x = lerp(-.3, -.6, sit); h.sL.rotation.z = -.12 * sit; h.sR.rotation.z = .12 * sit;
    h.head.rotation.x = 0;
  }
  if (b || a) { P.pos.copy(pos); P.face = face; }
}
function finishExit(v) {
  P.veh = null; P.model.root.visible = C.mode !== 'fps'; setFlightButtons(false);
  P.pos.copy(doorWorld(v, _v)); P.pos.y = Math.max(groundAt(P.pos.x, P.pos.z), v.pos.y); P.vel.set(0, 0, 0); P.face = v.yaw + Math.PI / 2;
  P.model.body.rotation.x = 0; P.model.body.position.y = .93; v.speed = 0; v.parked = true; engineSound(false, 0);
}
function enterVehicle(v) {
  if (isSeatCar(v) && !P.veh) { P.board = { t: 0, from: P.pos.clone() }; v.speed = 0; }
  P.veh = v; v.ai = false; P.model.root.visible = !!(CAR_KINDS[v.kind] && (CAR_KINDS[v.kind].bike || isSeatCar(v))); P.fly = false;
  if (v.type === 'car') msg(CAR_KINDS[v.kind].boat ? 'Leinen los! W/S Gas, A/D lenken' : 'W/S Gas & Bremse, A/D lenken, Shift Turbo, F aussteigen');
  else if (v.kind === 'heli') msg(isTouch ? 'Joystick: fliegen und drehen · Steigen / Sinken: hoch und runter' : 'W/S vor/zurück, A/D drehen, Leertaste steigen, C sinken', true);
  else msg(isTouch ? 'GAS + halten · ab ' + Math.round(PLANE_INFO[v.kind].stall * 3.6) + ' km/h Joystick hoch = abheben · Joystick runter = sinken, links/rechts = lenken · BOOST = extra schnell · 🔄 Salto, ↪️ Rolle · Wischen = Kamera drehen' : 'Leertaste = GAS +, C = GAS − · ab ' + Math.round(PLANE_INFO[v.kind].stall * 3.6) + ' km/h W = hoch (abheben), S = runter, A/D = lenken · Shift = BOOST · X = Salto, Q = Seitwärtssalto, V = Kamera', true);
  if (v.type === 'plane') { setFlightButtons(v); C.yaw = v.yaw; C.pitch = .04; }
}
let flyAim = false; // Flugzeuge: Kamera fest hinter dem Flugzeug, Joystick hoch/runter = steigen/sinken (wie im Video)
const BTN_DEFAULT = {};
function setFlightButtons(v) {
  document.querySelectorAll('#tbtns button').forEach(b => {
    const a = b.dataset.b; if (!(a in BTN_DEFAULT)) BTN_DEFAULT[a] = b.textContent;
    let t = BTN_DEFAULT[a];
    if (v) {
      if (a === 'jump') t = v.kind === 'heli' ? 'Steigen' : 'GAS +';
      if (a === 'down') t = v.kind === 'heli' ? 'Sinken' : 'GAS −';
      if (a === 'sprint') t = v.kind === 'heli' ? 'Rennen' : 'BOOST';
      if (a === 'attack' && v.kind === 'fighter') t = 'Raketen';
      if (a === 'attack' && v.kind === 'blackbird') t = '📸 Foto';
      if (v.type === 'plane' && v.kind !== 'heli') { if (a === 'sheath') t = '🔄 Salto'; if (a === 'power') t = '↪️ Rolle'; }
      if (a === 'vehicle') t = 'Aussteigen';
    }
    b.textContent = t;
    if (a === 'view') b.style.visibility = v && v.type === 'plane' && v.kind !== 'heli' ? 'hidden' : ''; // Platz bleibt frei, damit GAS − und GAS + nebeneinander bleiben // Kamera-Knopf beim Fliegen ausgeblendet
  });
}
function exitVehicle() {
  if (isSeatCar(P.veh) && !P.board && !P.alight && G.ui == null && Math.abs(P.veh.speed) < 25) { P.alight = { t: 0 }; P.veh.speed = 0; engineSound(false, 0); return; }
  P.board = P.alight = null;
  const v = P.veh; P.veh = null; P.model.root.visible = C.mode !== 'fps'; setFlightButtons(false);
  const side = _v.set(Math.cos(v.yaw), 0, -Math.sin(v.yaw)).multiplyScalar(v.type === 'car' ? 2.4 : 4.5);
  P.pos.copy(v.pos).add(side); P.pos.y = Math.max(P.pos.y, groundAt(P.pos.x, P.pos.z));
  P.vel.set(0, 0, 0); P.face = v.yaw;
  if (v.type === 'car') { v.speed = 0; v.parked = true; }
  else { v.throttle = 0; }
  engineSound(false, 0);
}
CAR_KINDS.rgt = Object.assign({}, CAR_KINDS.super);
const VEH = {
  panzer: { name: 'Panzer', price: 30000, max: 34, acc: 12, desc: 'Fährt überall durch und schießt mit der Kanone (Schlag-Taste). Gibt es auch gratis in der Militärbasis.', icon: '🪖', off: true },
  roller: { name: 'Roller', price: 500, max: 30, acc: 16, desc: 'Klein, wendig und günstig.', icon: '🛵' },
  moto: { name: 'Motorrad', price: 2200, max: 74, acc: 34, desc: 'Schnell und mit Schräglage in den Kurven.', icon: '🏍' },
  sport: { name: 'Sportwagen', price: 3000, max: 66, acc: 28, desc: 'Flach, schnell und laut.', icon: '🏎' },
  super: { name: 'Supersportwagen', price: 9000, max: 90, acc: 40, desc: 'Der schnellste Wagen Japans – mit Heckflügel.', icon: '🏁' },
  maybach: { name: 'Mercedes-Maybach S-Klasse', price: 45000, max: 70, acc: 26, desc: 'Lange Luxuslimousine mit Zweifarben-Lack und großem Chromgrill.', col: '#17171b', icon: '🚘' },
  gt3rs: { name: 'Porsche 911 GT3 RS', price: 28000, max: 88, acc: 44, desc: 'Rennwagen für die Straße mit riesigem Heckflügel.', col: '#9ad12a', icon: '🏎' },
  suv: { name: 'SUV', price: 2500, max: 50, acc: 22, desc: 'Groß, bequem und robust.', icon: '🚙' },
  offroad: { name: 'Geländewagen', price: 3500, max: 52, acc: 24, desc: 'Fährt auch steile Berge hoch.', icon: '🛻', off: true },
  boat: { name: 'Speedboot', price: 4000, max: 56, acc: 22, desc: 'Über das Meer und rund um die Inseln.', icon: '🚤', boat: true },
  jetski: { name: 'Jetski', price: 2500, max: 42, acc: 20, desc: 'Klein, frech und superschnell auf den Wellen.', col: '#ff7a1a', icon: '🌊', boat: true },
  fischer: { name: 'Fischerboot', price: 1500, max: 22, acc: 8, desc: 'Ein normales Boot mit Kajüte und Netzen.', col: '#1f4e9c', icon: '🎣', boat: true },
  yacht: { name: 'Luxusyacht', price: 25000, max: 34, acc: 9, desc: 'Zwei Decks, Pool und viel Platz.', col: '#1f4e9c', icon: '🛥', boat: true },
  wasen: { name: 'Wasen (japanisches Holzboot)', price: 800, max: 12, acc: 6, desc: 'Traditionelles Holzboot mit Bambusdach und Laterne.', icon: '🛶', boat: true, jp: true },
  yakata: { name: 'Yakatabune', price: 6000, max: 16, acc: 5, desc: 'Japanisches Hausboot mit roten Laternen.', icon: '🏮', boat: true, jp: true },
  atake: { name: 'Atakebune (Samurai-Kriegsschiff)', price: 40000, max: 20, acc: 5, desc: 'Schwimmende Samurai-Festung mit Burgturm.', icon: '🏯', boat: true, jp: true },
  formel: { name: 'Formel-Rennwagen', price: 0, max: 100, acc: 48, icon: '🏎', race: true }, proto: { name: 'Le-Mans-Prototyp', price: 0, max: 100, acc: 48, icon: '🏎', race: true }, rgt: { name: 'GT-Rennwagen', price: 0, max: 100, acc: 48, icon: '🏁', race: true },
  rmoto: { name: 'Sport-Rennmaschine', price: 0, max: 92, acc: 46, icon: '🏍', race: true }, rsuper: { name: 'Superbike', price: 0, max: 92, acc: 46, icon: '🏍', race: true }, rcross: { name: 'Cross-Rennmaschine', price: 0, max: 92, acc: 46, icon: '🏍', race: true },
  kitsune: { name: 'Piratenschiff „Kitsune-Maru“', price: 60000, max: 30, acc: 8, desc: 'Kleines Piratenschiff mit Fuchs-Galionsfigur und Fuchs-Segel.', col: '#e0b050', icon: '🦊', boat: true },
};
const TRAFFIC = { max: 50, acc: 22 };
function riderPose(dt) {
  const v = P.veh, K2 = CAR_KINDS[v.kind]; if (!K2 || !K2.bike) return;
  const h = P.model; h.root.visible = C.mode !== 'fps';
  h.root.rotation.set(0, v.yaw, 0); h.root.rotation.z = v.roll; h.root.position.copy(v.pos).addScaledVector(_v.set(Math.sin(v.yaw), 0, Math.cos(v.yaw)), K2.scooter ? -.25 : -.2); h.root.position.y += K2.scooter ? -.12 : -.05;
  animH(h, dt, { speed: 0 });
  h.hL.rotation.x = h.hR.rotation.x = -1.35; h.kL.rotation.x = h.kR.rotation.x = K2.scooter ? 1.3 : 1.6; h.hL.rotation.z = .12; h.hR.rotation.z = -.12;
  h.sL.rotation.x = h.sR.rotation.x = -1.15; h.eL.rotation.x = h.eR.rotation.x = -.35; h.body.rotation.x = K2.scooter ? 0 : .35;
}
function updateCar(v, dt) {
  const thr = inp.my, st = inp.mx, K2 = CAR_KINDS[v.kind], info = VEH[v.kind] || TRAFFIC, tn = ((v.own || v.tuned) && S.tune[v.kind]) || {}, eng = 1 + (tn.eng || 0) * .12;
  const vmax = info.max * eng * (inp.sprint ? 1.15 : 1) * (P.turbo ? 1.6 : 1), acc = info.acc * (1 + (tn.eng || 0) * .15);
  if (thr > 0) v.speed += thr * (v.speed < 0 ? 40 : acc) * dt;
  else if (thr < 0) v.speed += thr * (v.speed > 0 ? 40 : 14) * dt;
  else v.speed *= (1 - .7 * dt);
  if (inp.jump) v.speed *= (1 - 3 * dt);
  v.speed = clamp(v.speed, -14, vmax);
  v.yaw -= st * dt * clamp(Math.abs(v.speed) / 7, 0, 1) * (K2.bike ? 2.1 : 1.7) * Math.sign(v.speed || 1);
  const ox = v.pos.x, oz = v.pos.z;
  v.pos.x += Math.sin(v.yaw) * v.speed * dt; v.pos.z += Math.cos(v.yaw) * v.speed * dt;
  if (K2.boat) {
    if (heightAt(v.pos.x, v.pos.z) > -.5 || (K2.len && heightAt(v.pos.x + Math.sin(v.yaw) * K2.len * .45 * Math.sign(v.speed || 1), v.pos.z + Math.cos(v.yaw) * K2.len * .45 * Math.sign(v.speed || 1)) > -.5)) { v.pos.x = ox; v.pos.z = oz; if (Math.abs(v.speed) > 8) { C.shake = .25; sfx('hit'); } v.speed *= -.3; }
    v.pos.y = .05 + Math.sin(G.time * 2.2) * .08; v.pitch = lerp(v.pitch, -clamp(v.speed / 60, 0, .12) + Math.sin(G.time * 1.7) * .02, Math.min(1, 3 * dt)); v.roll = lerp(v.roll, st * clamp(v.speed / 40, 0, 1) * .18, Math.min(1, 3 * dt));
    v.mesh.position.copy(v.pos); v.mesh.rotation.set(v.pitch, v.yaw, v.roll); P.pos.copy(v.pos); engineSound(true, Math.abs(v.speed));
    if (Math.abs(v.speed) > 8) particles.emit(_v.copy(v.pos).addScaledVector(_v2.set(Math.sin(v.yaw), 0, Math.cos(v.yaw)), -3.2).setY(.3), 2, '#ffffff', { speed: 2, up: 1.5, size: 1.4, life: .6 });
    return;
  }
  const g = groundAt(v.pos.x, v.pos.z);
  if (overlapsCollider(v.pos.x, v.pos.z, K2.bike ? .5 : K2.tank ? 1.6 : 1.1, K2.bike ? .5 : K2.tank ? 1.6 : 1.1, 0, v.pos.y) || g < -.6) { v.pos.x = ox; v.pos.z = oz; if (Math.abs(v.speed) > 12) { C.shake = .3; sfx('hit'); } v.speed *= -.3; }
  const lx = Math.cos(v.yaw), lz = -Math.sin(v.yaw), fx2 = Math.sin(v.yaw), fz2 = Math.cos(v.yaw);
  const hf = groundAt(v.pos.x + fx2 * 1.8, v.pos.z + fz2 * 1.8), hb = groundAt(v.pos.x - fx2 * 1.8, v.pos.z - fz2 * 1.8);
  const hl = groundAt(v.pos.x + lx, v.pos.z + lz), hr = groundAt(v.pos.x - lx, v.pos.z - lz);
  const gy = Math.max(groundAt(v.pos.x, v.pos.z), (hf + hb) / 2);
  v.pos.y += (gy - v.pos.y) * Math.min(1, 14 * dt);
  v.pitch = lerp(v.pitch, -Math.atan2(hf - hb, 3.6), Math.min(1, 10 * dt));
  v.roll = K2.bike ? lerp(v.roll, st * clamp(Math.abs(v.speed) / 25, 0, 1) * .45, Math.min(1, 5 * dt)) : lerp(v.roll, Math.atan2(hl - hr, 2), Math.min(1, 10 * dt));
  if (!onRoad(v.pos.x, v.pos.z) && !info.off && !K2.bike && Math.abs(v.speed) > 30) v.speed *= (1 - .6 * dt);
  v.mesh.position.copy(v.pos); v.mesh.rotation.set(v.pitch, v.yaw, v.roll); v.mesh.visible = true;
  spinWheels(v, v.speed, dt, -st * .45);
  if (K2.tank) {
    const d = camDir(_v2), aimYaw = Math.atan2(d.x, d.z), tur = v.mesh.userData.turret;
    if (tur) { let dy = aimYaw - v.yaw - tur.rotation.y; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); tur.rotation.y += dy * Math.min(1, 4 * dt); }
    v.fireCd = Math.max(0, (v.fireCd || 0) - dt);
    if ((pressed.has('attack') || inp.attackHeld) && v.fireCd <= 0 && tur) {
      v.fireCd = 1.1; const ay = v.yaw + tur.rotation.y, dir = new T.Vector3(Math.sin(ay), clamp(d.y + .12, -.02, .35), Math.cos(ay)).normalize();
      const o = v.pos.clone().add(_v.set(0, 1.85, 0)).addScaledVector(dir, 5.2);
      spawnProj('rocket', o, dir, 'p', 140, { color: '#ffb347', speed: 120, size: .35, boom: 10 });
      particles.emit(o, 30, '#ffd27a', { speed: 6, size: 1.6, life: .35 }); particles.emit(o, 20, '#777', { speed: 3, size: 2.2, life: .9, up: 1 });
      sfx('boom'); C.shake = Math.max(C.shake, .35);
    }
  }
  P.pos.copy(v.pos);
  engineSound(true, Math.abs(v.speed));
  for (const c of cars) if (c !== v && c.mesh.visible && c.mesh.position.distanceTo(v.pos) < 3.6) { const push = _v.copy(v.pos).sub(c.mesh.position).setY(0).normalize(); v.pos.addScaledVector(push, .4); if (Math.abs(v.speed) > 10) { v.speed *= .5; sfx('hit'); C.shake = .3; } }
}
function updatePlane(v, dt) {
  const info = PLANE_INFO[v.kind];
  if (v.prop) v.prop.rotation[v.kind === 'heli' ? 'y' : 'z'] += dt * (8 + v.speed * .6 + (v.kind === 'heli' ? 25 : 0));
  const mdx = isTouch ? 0 : inp.lx * .0025, mdy = isTouch ? 0 : inp.ly * .0025; // Wischen dreht weder Blick noch Flugzeug
  const gr = surfaceBelow(v.pos.x, v.pos.z, v.pos.y - info.gear) + info.gear;
  if (info.heli) {
    if (flyAim) { let dy = C.yaw - v.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); v.yaw += dy * Math.min(1, 2.5 * dt); }
    else v.yaw -= (inp.mx * 1.6 * dt + mdx * 2);
    const tgt = inp.my * info.max; v.speed += (tgt - v.speed) * Math.min(1, 1.5 * dt);
    const vy = (inp.jump ? 12 : 0) - (inp.down ? 12 : 0);
    v.vy = lerp(v.vy || 0, vy, Math.min(1, 3 * dt));
    v.pos.x += Math.sin(v.yaw) * v.speed * dt; v.pos.z += Math.cos(v.yaw) * v.speed * dt; v.pos.y += v.vy * dt;
    if (v.pos.y < gr) { v.pos.y = gr; v.speed *= (1 - 2 * dt); }
    v.pitch = lerp(v.pitch, -v.speed / info.max * .3, Math.min(1, 4 * dt)); v.roll = lerp(v.roll, (flyAim ? -clamp(Math.atan2(Math.sin(C.yaw - v.yaw), Math.cos(C.yaw - v.yaw)), -1, 1) : inp.mx) * .25, Math.min(1, 4 * dt));
  } else {
    // Schub wie im echten Flugzeug: GAS+ / GAS− (W/S oder Joystick) ändern den Schub langsam, BOOST gibt kurz extra Tempo
    const gasIn = (inp.gasUp ? 1 : 0) - (inp.gasDn ? 1 : 0) + (inp.jump ? 1 : 0) - (inp.down ? 1 : 0);
    v.throttle = clamp((v.throttle || 0) + gasIn * dt * .45, 0, 1);
    v.boost = inp.boost && v.throttle > .3;
    const onG0 = v.pos.y <= gr + .05, tgtSp = v.throttle * info.max * (v.boost ? 1.6 : 1);
    const accel = info.acc * (v.boost ? 2.2 : 1) * (onG0 ? .8 : 1), drag = onG0 ? (inp.down ? info.acc * 2.5 : info.acc * (v.throttle < .1 ? 1.2 : .6)) : info.acc * .6;
    v.speed += clamp(tgtSp - v.speed, -drag * dt, accel * dt);
    if (!onG0) v.speed = Math.max(v.speed, 0) - Math.sin(v.pitch) * 9.8 * dt * .35; // steigen kostet Tempo, sinken bringt Tempo
    v.speed = Math.max(0, v.speed);
    const onG = onG0, lift = clamp((v.speed - info.stall * .7) / (info.stall * .5), 0, 1);
    if (flyAim) {
      // Blicksteuerung: das Flugzeug fliegt dorthin, wo die Kamera hinschaut
      const aim = _v3.copy(camera.position).addScaledVector(camDir(_v), 600).sub(v.pos).normalize();
      const wantYaw = Math.atan2(aim.x, aim.z), wantPitch = clamp(Math.asin(clamp(aim.y, -1, 1)) * 1.6, -1.0, 1.0);
      let dy = wantYaw - v.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
      if (onG) { v.yaw += clamp(dy, -1, 1) * info.turn * dt * clamp(v.speed / 10, 0, 1) * 1.2; v.roll = lerp(v.roll, 0, Math.min(1, 4 * dt)); }
      else { v.roll = lerp(v.roll, clamp(-dy * 2.2, -1.2, 1.2), Math.min(1, 3 * dt)); v.yaw += (clamp(dy, -1, 1) * 1.4 + (-v.roll) * .5) * info.turn * dt; }
      let wp = wantPitch; if (onG && v.speed > info.stall * 1.1 && v.throttle > .5) wp = Math.max(wp, .18); if (onG && v.speed < info.stall) wp = Math.max(0, Math.min(wp, 0));
      v.pitch += clamp(wp - v.pitch, -1, 1) * Math.min(1, 2.2 * dt) * (onG ? 1 : Math.max(.35, lift));
      if (!onG && v.speed < info.stall) v.pitch = Math.max(-1.1, v.pitch - dt * .5);
    }
    const turn = flyAim ? 0 : clamp(inp.mx + mdx * 6, -1.5, 1.5);
    if (!flyAim) v.roll = lerp(v.roll, onG ? 0 : turn * .8, Math.min(1, 3 * dt));
    if (!flyAim) v.yaw -= (onG ? turn * .9 : (v.roll * 1.1 + turn * .25)) * info.turn * dt * (onG ? clamp(v.speed / 10, 0, 1) : 1);
    let pin = flyAim ? 0 : clamp(inp.my - mdy * 6, -1, 1); // Joystick hoch = Nase hoch
    if (!flyAim) {
      if (onG && pin < 0) pin = 0;
      v.pitch = clamp(v.pitch + pin * dt * 1.1 * lift, -1.1, 1.1);
      if (!pin) v.pitch *= (1 - .3 * dt);
      if (!onG && v.speed < info.stall) v.pitch = Math.max(-1.1, v.pitch - dt * .5);
    }
    // Kunstflug: X = Salto (Looping), Q = Seitwärtssalto (Fassrolle). Nur in der Luft mit genug Höhe und Tempo
    if (!v.stunt && (pressed.has('sheath') || pressed.has('power'))) {
      const loop = pressed.has('sheath'), alt0 = v.pos.y - gr;
      if (onG || alt0 < (loop ? 30 : 12)) msg('Zu tief für einen ' + (loop ? 'Salto' : 'Seitwärtssalto') + ' – flieg höher!');
      else if (v.speed < info.stall * 1.15) msg('Zu langsam – gib mehr Gas!');
      else { v.stunt = { k: loop ? 'loop' : 'roll', t: 0, d: loop ? clamp(2.4 + info.max / 60, 2.6, 5) / (info.turn > 1.5 ? 1.25 : 1) : (info.turn > 1.5 ? 1.1 : 1.6), p0: loop ? 0 : v.pitch, r0: v.roll, yaw: v.yaw, dir: (inp.mx || 0) < -.2 ? -1 : 1 }; if (loop) v.pitch = 0; sfx('wind'); }
    }
    if (v.stunt) {
      const st = v.stunt; st.t += dt; const u = clamp(st.t / st.d, 0, 1), e = u * u * (3 - 2 * u);
      v.yaw = st.yaw; v.speed = Math.max(v.speed, info.stall * 1.25);
      if (st.k === 'loop') { v.pitch = st.p0 + TAU * e; v.roll = 0; } else { v.roll = st.r0 + st.dir * TAU * e; v.pitch = st.p0 * (1 - e * .5); }
      if (u >= 1) { v.pitch = st.p0; v.roll = 0; v.stunt = null; S.stunts = (S.stunts || 0) + 1; msg((st.k === 'loop' ? '🔄 Salto' : '↪️ Seitwärtssalto') + ' geschafft! (' + S.stunts + ' Kunststücke)'); if (S.stunts % 10 === 0) { S.yen += 200; msg('🎉 ' + S.stunts + ' Kunststücke! +¥200', true); } }
      if (Math.random() < .7) particles.emit(_v.copy(v.pos).addScaledVector(_v2.set(Math.sin(v.yaw), 0, Math.cos(v.yaw)), -5), 2, '#ffffff', { speed: .2, size: 1.6, life: 1.4 });
    }
    const fx2 = Math.sin(v.yaw) * Math.cos(v.pitch), fy = Math.sin(v.pitch), fz2 = Math.cos(v.yaw) * Math.cos(v.pitch);
    v.pos.x += fx2 * v.speed * dt; v.pos.z += fz2 * v.speed * dt; v.pos.y += fy * v.speed * dt;
    if (!onG && !v.stunt) v.pos.y -= (1 - lift) * 7 * dt;
    // Landehilfe: knapp über dem Boden wird die Nase automatisch abgefangen, so setzt man sanft auf
    const altG = v.pos.y - gr;
    if (!onG && !v.stunt && altG < 10 && v.pitch < 0) { v.pitch = lerp(v.pitch, -.04, Math.min(1, (1.6 - altG * .1) * dt)); v.roll = lerp(v.roll, 0, Math.min(1, 2 * dt)); }
    if (v.pos.y < gr) {
      const sink = (v.lastY != null ? (v.lastY - v.pos.y) / Math.max(dt, .001) : 0);
      v.pos.y = gr;
      if (v.stunt) { v.stunt = null; v.pitch = 0; v.roll = 0; }
      if (sink > 22 || (v.pitch < -.7 && v.speed > info.stall * 1.6)) { explode(v.pos.clone(), 6, 0); v.speed *= .3; msg('Bruchlandung!'); }
      else if (!v.landed && v.speed > 5) { v.landed = true; if (G.time - (v.landMsgT || -99) > 10) v.landMsgT = G.time, msg(sink > 10 ? 'Harte Landung – aber geschafft!' : 'Sanfte Landung! 👍 GAS − = bremsen'); }
      if (v.pitch < 0) v.pitch = 0; v.roll = lerp(v.roll, 0, Math.min(1, 6 * dt));
    }
    if (v.pos.y > gr + 3) v.landed = false;
    v.lastY = v.pos.y;
    if (v.kind === 'blackbird' && pressed.has('attack')) spyPhoto(v);
    if (v.kind === 'fighter' && (pressed.has('attack'))) { const d = new T.Vector3(fx2, fy, fz2); for (const s of [1, -1]) spawnProj('rocket', v.pos.clone().add(_v.set(Math.cos(v.yaw) * 2.2 * s, -.5, -Math.sin(v.yaw) * 2.2 * s)), d, 'p', 80); sfx('fire'); }
  }
  v.pos.x = clamp(v.pos.x, -HALF * 1.2, HALF * 1.2); v.pos.z = clamp(v.pos.z, -HALF * 1.2, HALF * 1.2); v.pos.y = Math.min(v.pos.y, v.kind === 'blackbird' ? 1500 : 900);
  v.mesh.position.copy(v.pos); v.mesh.rotation.set(-v.pitch, v.yaw, v.roll);
  P.pos.copy(v.pos);
  if (v.speed > 40) particles.emit(_v.copy(v.pos).addScaledVector(_v2.set(Math.sin(v.yaw), 0, Math.cos(v.yaw)), -6), 1, '#ffffff', { speed: .3, size: 1.2, life: .6 });
  engineSound(true, v.speed * .6);
}
function spawnParkedPlanes() {
  for (const ap of airports) {
    for (const [kind, dx, dz, yaw] of [['prop', -20, 20, Math.PI / 2], ['heli', 2, 26, 0]]) {
      const m = planeMesh(kind); scene.add(m);
      const pos = new T.Vector3(ap.x + dx, 0, ap.z + dz); pos.y = Math.max(heightAt(pos.x, pos.z), 0) + PLANE_INFO[kind].gear;
      const v = { type: 'plane', kind, mesh: m, prop: m.userData.prop, pos, yaw, pitch: 0, roll: 0, speed: 0, throttle: 0, free: true, home: { ap, pos: pos.clone(), yaw } };
      m.position.copy(pos); m.rotation.set(0, yaw, 0); planes.push(v);
    }
    const lab = makeLabel('✈ Gratis fliegen', 2.6, { color: '#ffe08a' }); lab.position.set(ap.x - 9, ap.y + 7, ap.z + 23); scene.add(lab);
  }
}
// Gratis-Flugzeuge kehren zurück, wenn sie weit weg verlassen wurden
function returnParkedPlanes() {
  for (const v of planes) if (v.free && v !== P.veh && v.home && v.pos.distanceTo(v.home.pos) > 30 && v.pos.distanceTo(P.pos) > 300) {
    v.pos.copy(v.home.pos); v.yaw = v.home.yaw; v.pitch = v.roll = v.speed = v.throttle = 0; v.vy = 0;
    v.mesh.position.copy(v.pos); v.mesh.rotation.set(0, v.yaw, 0);
  }
}
function spawnPlane(kind, ap) {
  const m = planeMesh(kind); scene.add(m);
  const v = { type: 'plane', kind, mesh: m, prop: m.userData.prop, pos: new T.Vector3(ap.x - 95, ap.y + PLANE_INFO[kind].gear, ap.z), yaw: Math.PI / 2, pitch: 0, roll: 0, speed: 0, throttle: 0 };
  if (kind === 'heli') { v.pos.set(ap.x - 20, ap.y + PLANE_INFO.heli.gear, ap.z + 20); }
  m.position.copy(v.pos); m.rotation.set(0, v.yaw, 0);
  planes.push(v); return v;
}

/* ================= Interaktion ================= */
let curInteract = null;
const _v4h = new T.Vector3();
function findInteract() {
  let best = null, bd = 1e9;
  const consider = (pos, r, label, act) => { const d = Math.hypot(pos.x - P.pos.x, pos.z - P.pos.z); if (d < r && d < bd) { bd = d; best = { label, act }; } };
  if (!P.veh) {
    findInteractAll(consider); hotelInteract(consider); if (HT) return best;
    toiletInteract(consider); okikuInteract(consider); islandInteract(consider); villaInteract(consider); travelInteract(consider); petInteract(consider); parkInteract(consider); missionInteract(consider); animeInteract(consider); arcadeInteract(consider); if (YK.zone) return best;
    for (const t of temples) if (t.kind === 'owned') consider(_v4h.set(t.front.x + Math.cos(t.yaw) * 7, t.front.y, t.front.z - Math.sin(t.yaw) * 7).clone(), 4, '🏠 Haus-Menü (Antrag für Custom-Haus)', () => openPhone('house'));
    for (const t of temples) consider(t.front, 9, (t.kind === 'owned' ? 'Dein Tempel – Shop öffnen' : 'Tempel-Shop öffnen'), () => openShop(t));
    for (const p of plots) if (!p.owned) consider(p, 13, 'Grundstück kaufen (¥' + p.price + ')', () => buyPlot(p));
    for (const a of airports) consider(a.front, 5, '✈ Flugzeug-Schalter (eigene Flugzeuge)', () => openAirport(a));
    for (const bh of bmHalls) consider(bh.front, 7, '🏸 Badmintonhalle betreten', () => openBadminton(bh));
    for (const hb of harbors) consider(hb.front, 7, '⚓ Bootsladen öffnen', () => openPhone('garage', 'boats'));
    if (portal && !boss) consider(portal.pos, 7, S.destroyed.length >= etemples.length ? '🌀 Medaillons einlösen – Boss-Kampf!' : `🌀 Boss-Portal (${S.destroyed.length}/${etemples.length} Medaillons)`, usePortal);
    if (!duel) for (const a of arenas) consider(a.front, 10, 'Duell starten', () => openDuel(a));
    for (const t of towersList) {
      if (!t.owned && Math.abs(P.pos.y - t.y0) < 3) consider(t.front, 6, t.name + ' kaufen (¥' + t.price.toLocaleString('de-DE') + ')', () => buyTower(t));
      if (towerAt(P.pos) === t) { const k = towerFloorOf(t, P.pos.y), lp = towerLocal(t, t.liftL[0], t.liftL[1]); if (Math.abs(P.pos.y - t.levels[k]) < 2.2) consider(lp, 3.4, 'Aufzug benutzen', () => openLift(t)); }
    }
  }
  return best;
}
/* ---------- Medaillons, Boss-Portal & Boss-Arena (hinter der Weltgrenze) ---------- */
let portal = null, boss = null;
const ARENA = { x: HALF + 1700, z: -HALF - 1700, y: 60, r: 36 };
function medalPop() {
  const d = document.createElement('div'); d.className = 'medalpop'; d.innerHTML = `<div class="medal">🏅</div><b>Medaillon erhalten!</b><span>${S.destroyed.length} / ${etemples.length}</span>`;
  document.body.appendChild(d); sfx('buy'); setTimeout(() => d.remove(), 2600);
}
function buildPortal() {
  const t = temples.find(t => t.place && t.place.name === 'Sendai' && t.kind !== 'owned') || temples[0];
  // neben dem Tempel in Sendai (rechts vom Eingang)
  let best = null;
  for (let k = 0; k < 16 && !best; k++) for (const sd of [1, -1]) {
    const a = t.yaw + sd * (Math.PI / 2 - k * .06), r = 16 + k, x = t.x + Math.sin(t.yaw) * 14 + Math.sin(a) * r, z = t.z + Math.cos(t.yaw) * 14 + Math.cos(a) * r;
    if (!onRoad(x, z) && !overlapsCollider(x, z, 4, 4, 1, heightAt(x, z)) && heightAt(x, z) > .5) { best = [x, z]; break; }
  }
  const [x, z] = best || [t.x + Math.sin(t.yaw) * 30, t.z + Math.cos(t.yaw) * 30], y = groundAt(x, z);
  const g = new T.Group(); g.position.set(x, y, z); g.rotation.y = t.yaw; scene.add(g);
  const b = new PB(); b.cyl('#6a6670', 0, .25, 0, 5.2, .5).cyl('#4a4650', 0, .55, 0, 4.4, .2);
  for (const s2 of [-1, 1]) b.box('#3a3640', s2 * 3.6, 3.6, 0, 1.2, 7.2, 1.2).box('#c62f2f', s2 * 3.6, 7.4, 0, 1.4, .5, 1.4);
  b.box('#2a2630', 0, 7.9, 0, 9.4, .7, 1.4).box('#c62f2f', 0, 7.2, 0, 8, .35, 1);
  g.add(b.mesh());
  const swirl = new T.Mesh(new T.CircleGeometry(3, 40), new T.MeshBasicMaterial({ color: 0x8a2be2, transparent: true, opacity: .75, side: T.DoubleSide, blending: T.AdditiveBlending, depthWrite: false }));
  swirl.position.set(0, 3.7, 0); g.add(swirl);
  const inner = new T.Mesh(new T.RingGeometry(1, 2.6, 40, 1, 0, 4.2), new T.MeshBasicMaterial({ color: 0xff4df0, transparent: true, opacity: .8, side: T.DoubleSide, blending: T.AdditiveBlending, depthWrite: false }));
  inner.position.set(0, 3.7, .02); g.add(inner);
  const slots = [];
  for (let i = 0; i < etemples.length; i++) { const a = i / etemples.length * TAU, sm = new T.Mesh(GEO.sphL, new T.MeshStandardMaterial({ color: '#333', metalness: .8, roughness: .3, emissive: 0x000000 })); sm.scale.setScalar(.28); sm.position.set(Math.sin(a) * 3.35, 3.7 + Math.cos(a) * 3.35, .1); g.add(sm); slots.push(sm); }
  const lab = makeLabel('🌀 Boss-Portal', 3, { color: '#e0a8ff' }); lab.position.set(x, y + 10, z); scene.add(lab);
  portal = { pos: new T.Vector3(x, y, z), g, swirl, inner, slots };
  updatePortalSlots();
}
function updatePortalSlots() {
  if (!portal) return; const n = S.destroyed.length;
  portal.slots.forEach((m, i) => { const on = i < n; m.material.color.set(on ? '#ffd23f' : '#333'); m.material.emissive.set(on ? '#7a5200' : '#000000'); });
}
function buildBossArena() {
  const b = new PB(), { r } = ARENA;
  b.cyl('#2a2228', 0, -3, 0, r + 2, 6).cyl('#4a3a40', 0, .02, 0, r, .1).cyl('#8a1a1a', 0, .06, 0, r * .55, .05).cyl('#4a3a40', 0, .08, 0, r * .5, .05).cyl('#ffb000', 0, .1, 0, 3, .05);
  for (let i = 0; i < 14; i++) { const a = i / 14 * TAU, x = Math.sin(a) * (r + .5), z = Math.cos(a) * (r + .5); b.cyl('#1a1418', x, 4, z, 1, 8).sph('#ff4020', x, 8.6, z, .8).add(GEO.cone, '#1a1418', x, -8, z, 2, 10, 2, Math.PI); }
  for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + .4; b.add(GEO.cone, '#2a2228', Math.sin(a) * (r + 30), -20, Math.cos(a) * (r + 30), 12, 40, 12, Math.PI); }
  const m = b.mesh(); m.position.set(ARENA.x, ARENA.y, ARENA.z); scene.add(m);
  const lava = new T.Mesh(new T.CircleGeometry(r + 260, 40), new T.MeshBasicMaterial({ color: 0x5a0a00 })); lava.rotation.x = -Math.PI / 2; lava.position.set(ARENA.x, ARENA.y - 40, ARENA.z); scene.add(lava);
  addCollider({ x: ARENA.x, z: ARENA.z, hw: r + 1, hd: r + 1, top: ARENA.y, bot: ARENA.y - 6 });
}
function usePortal() {
  if (S.destroyed.length < etemples.length) { msg(`Du brauchst alle ${etemples.length} Medaillons! Du hast ${S.destroyed.length}. Zerstöre die Dämonentempel (rote Punkte auf der Karte).`, true); return; }
  startBoss();
}
function startBoss() {
  boss = { back: P.pos.clone(), won: false, t: 0 };
  for (let i = enemies.length - 1; i >= 0; i--) if (!enemies[i].boss) removeEnemy(enemies[i]);
  P.pos.set(ARENA.x, ARENA.y + .5, ARENA.z + 24); P.vel.set(0, 0, 0); P.face = Math.PI; C.yaw = Math.PI; P.fly = false;
  P.hp = P.maxHp; P.mana = P.maxMana;
  const cfg = { f: 0, skin: '#2a0a3a', hair: 'messy', hairC: '#ffffff', eye: '#ff2020', outfit: 'hakama', top: '#2a0a3a', bottom: '#8a1a1a', shoe: '#111', acc1: '#ffd23f', shirt: '#111', extras: [], horns: true, club: true, scale: 3.2 };
  const h = buildHumanoid(cfg);
  const e = { h, boss: true, ninja: false, pos: new T.Vector3(ARENA.x, ARENA.y, ARENA.z - 14), vel: new T.Vector3(), face: 0, hp: 9000, max: 9000, temple: { x: ARENA.x, z: ARENA.z, enemies: [] }, atk: 1.5, throwT: 2, punch: 0, side: 0, dead: 0, slow: 0, scale: cfg.scale, wander: null, bar: makeBar(4, 0xff2050), duel: { fire: 1.6, dmg: 20, spd: 6.5, r: ARENA.r - 3 }, slamT: 6, rainT: 10 };
  h.root.position.copy(e.pos); scene.add(h.root); scene.add(e.bar); enemies.push(e); boss.e = e;
  particles.emit(_v.copy(e.pos).setY(e.pos.y + 4), 120, '#9b1fff', { speed: 8, size: 2, life: 1.2 });
  msg('👹 Der Dämonenkaiser erwacht! Besiege ihn!', true); sfx('boom'); C.shake = .6; save();
}
function bossTick(e, dt) {
  boss.t += dt;
  const rage = e.hp < e.max * .5; e.duel.fire = rage ? 1 : 1.6; e.duel.spd = rage ? 8.5 : 6.5;
  e.slamT -= dt; e.rainT -= dt;
  if (e.slamT <= 0) { // Stampfer: Schockwelle, man muss wegspringen
    e.slamT = rage ? 4.5 : 6.5; e.punch = 1; C.shake = .7;
    const p = e.pos.clone(); particles.emit(_v.copy(p).setY(p.y + .5), 80, '#ff3030', { speed: 18, size: 2, life: .6 }); sfx('boom');
    if (P.pos.distanceTo(p) < 13 && P.pos.y < ARENA.y + 1.2) hurtPlayer(rage ? 30 : 22);
  }
  if (e.rainT <= 0) { // Feuerregen auf den Spieler
    e.rainT = rage ? 7 : 11; msg('☄ Feuerregen! Lauf weg!');
    for (let i = 0; i < (rage ? 10 : 6); i++) setTimeout(() => { if (!boss || boss.won) return; const q = P.pos.clone().add(_v.set((rand() - .5) * 14, 0, (rand() - .5) * 14)); q.y = ARENA.y; particles.emit(_v2.copy(q).setY(q.y + .3), 20, '#ff6a1a', { speed: 2, size: 1.5, life: .6 }); setTimeout(() => { if (boss && !boss.won) explode(q, 5, 24, '#ff4020', 'e'); }, 700); }, i * 250);
  }
}
function bossDefeated() {
  boss.won = true; S.bossWon = true;
  for (let k = 0; k < 6; k++) setTimeout(() => explode(_v3.set(ARENA.x + (rand() - .5) * 20, ARENA.y + 3 + rand() * 8, ARENA.z + (rand() - .5) * 20).clone(), 6, 0, pick(['#ffd23f', '#ff8a2a', '#ffffff'])), k * 300);
  const had = S.powers.includes('sonnenkaiser');
  if (!had) { S.powers.push('sonnenkaiser'); const free = S.equip.findIndex(x => !x); if (free >= 0) S.equip[free] = 'sonnenkaiser'; else S.equip[S.sel] = 'sonnenkaiser'; }
  S.yen += 25000; addXp(3000); renderHotbar(); save();
  msg('👑 Du hast den Dämonenkaiser besiegt! +¥25.000', true);
  setTimeout(() => msg(had ? 'Du hast den Sonnenkaiser-Sturm schon – noch stärker durch den Sieg!' : '☀ Neue Kraft: SONNENKAISER-STURM – die stärkste Kraft im Spiel!', true), 1500);
  setTimeout(endBoss, 7000);
}
function endBoss() {
  if (!boss) return; const back = boss.back;
  if (boss.e && !boss.e.dead) removeEnemy(boss.e);
  boss = null; P.pos.copy(back); P.pos.x += 3; P.vel.set(0, 0, 0); P.pos.y = groundAt(P.pos.x, P.pos.z) + .5; msg('Zurück in Japan beim Portal.');
}
function updateBossState(dt) {
  if (portal) { portal.swirl.rotation.z += dt * 1.5; portal.inner.rotation.z -= dt * 3; const full = S.destroyed.length >= etemples.length; portal.swirl.material.opacity = full ? .85 + Math.sin(G.time * 4) * .1 : .35; }
  if (boss && P.dead > 0 && !boss.won) { const e = boss.e; boss.won = true; if (e) removeEnemy(e); const back = boss.back; boss = null; setTimeout(() => msg('Der Dämonenkaiser war zu stark. Versuch es nochmal am Portal – deine Medaillons behältst du!', true), 3200); }
}
/* ---------- Altes Hotel Kurayami: verrückter Aufzug & Etage 666 ---------- */
var HT = null, hotel = null;
const HOTEL_L = { x: HALF + 1700, z: HALF + 1700, y: 80 };          // Lobby (hinter der Weltgrenze)
const F666 = { x: HALF + 2000, z: HALF + 1700, y: 80, n: 9, cs: 6, h: 3.4 };
const hcabs = {};
let figMesh = null, hDust = null, hMaze = null;
const flash = new T.SpotLight(0xfff1d6, 0, 30, .5, .55, 1.2);
flash.position.set(.15, -.12, 0); flash.target.position.set(0, -.05, -1); camera.add(flash, flash.target);
function hRectW(cx, cz, yaw, lx, lz, hw, hd) {
  const c = Math.cos(yaw), s = Math.sin(yaw), sw = Math.abs(s) > .5;
  return { x: cx + lx * c + lz * s, z: cz - lx * s + lz * c, hw: sw ? hd : hw, hd: sw ? hw : hd };
}
function hTex(draw, w = 256, h = 256) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; return t; }
const hWallTex = hTex((x, w, h) => {
  x.fillStyle = '#6d6a4a'; x.fillRect(0, 0, w, h);
  for (let i = 0; i < w; i += 32) { x.fillStyle = '#5c5a3c'; x.fillRect(i, 0, 14, h); x.fillStyle = 'rgba(160,140,90,.35)'; for (let y = 8; y < h; y += 24) { x.beginPath(); x.arc(i + 23, y, 3, 0, TAU); x.fill(); } }
  const r = mulberry(666); for (let k = 0; k < 26; k++) { x.fillStyle = `rgba(30,25,10,${.15 + r() * .3})`; x.beginPath(); x.ellipse(r() * w, r() * h, 6 + r() * 30, 10 + r() * 50, 0, 0, TAU); x.fill(); }
  x.fillStyle = 'rgba(20,15,8,.55)'; x.fillRect(0, h - 26, w, 26);
});
const hFloorTex = hTex((x, w, h) => {
  x.fillStyle = '#4a1616'; x.fillRect(0, 0, w, h); x.strokeStyle = '#6a4a20'; x.lineWidth = 3;
  for (let i = 0; i < w; i += 64) for (let j = 0; j < h; j += 64) { x.beginPath(); x.moveTo(i + 32, j + 6); x.lineTo(i + 58, j + 32); x.lineTo(i + 32, j + 58); x.lineTo(i + 6, j + 32); x.closePath(); x.stroke(); }
  const r = mulberry(13); for (let k = 0; k < 40; k++) { x.fillStyle = `rgba(150,140,120,${.08 + r() * .15})`; x.beginPath(); x.arc(r() * w, r() * h, 4 + r() * 22, 0, TAU); x.fill(); }
});
const hWallMat = new T.MeshStandardMaterial({ map: hWallTex, vertexColors: true, roughness: .95 });
const hFloorMat = new T.MeshStandardMaterial({ map: hFloorTex, roughness: 1 });
function hDisp(cab, txt) {
  if (cab.txt === txt) return; cab.txt = txt; const x = cab.cv.getContext('2d');
  x.fillStyle = '#120404'; x.fillRect(0, 0, 160, 56); x.font = 'bold 44px monospace'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.shadowColor = '#ff2a10'; x.shadowBlur = 12; x.fillStyle = '#ff3a1a'; x.fillText(txt, 80, 30); cab.tex.needsUpdate = true;
  const d = $('hdisp'); if (d && HT && HT.cab === cab) d.textContent = txt;
}
function hCabin(name, x, y, z, yaw) {
  const g = new T.Group(); g.position.set(x, y, z); g.rotation.y = yaw; scene.add(g);
  const W = 2.6, D = 2.6, H = 3, DH = 2.45, b = new PB();
  b.box('#4a3826', 0, -.05, -D / 2, W + .4, .1, D + .2).box('#2a2018', 0, H, -D / 2, W + .4, .12, D + .2)
    .box('#6b5236', -W / 2 - .1, H / 2, -D / 2, .2, H, D + .2).box('#6b5236', W / 2 + .1, H / 2, -D / 2, .2, H, D + .2).box('#6b5236', 0, H / 2, -D - .1, W + .4, H, .2)
    .box('#b08a3a', 0, 1, -D + .05, W - .2, .06, .08).box('#b08a3a', -W / 2 + .05, 1, -D / 2, .08, .06, D - .2).box('#b08a3a', W / 2 - .05, 1, -D / 2, .08, .06, D - .2)
    .box('#8a8a8a', 0, 1.3, -D + .02, 1.2, 1.6, .03) // trüber Spiegel
    .box('#1e1e1e', W / 2 - .03, 1.35, -.55, .05, .7, .34)
    .box('#7a6040', 0, (H + DH) / 2, .02, W + .2, H - DH, .14) // Sturz über der Tür
    .box('#8a7040', -W / 2 - .3, (H + .8) / 2, .1, .4, H + .8, .3).box('#8a7040', W / 2 + .3, (H + .8) / 2, .1, .4, H + .8, .3).box('#8a7040', 0, H + .65, .1, W + 1, .3, .3);
  for (let i = 0; i < 12; i++) b.sph(i === 0 ? '#ffcc66' : '#d8c8a0', W / 2 - .07, 1.12 + (i % 6) * .1, -.45 - (i / 6 | 0) * .14, .03);
  g.add(b.mesh());
  const lamp = new T.Mesh(GEO.box, new T.MeshBasicMaterial({ color: 0xffe7b0 })); lamp.scale.set(1.1, .04, .5); lamp.position.set(0, H - .07, -D / 2); g.add(lamp);
  const dm = new T.MeshStandardMaterial({ color: '#a8a49c', metalness: .3, roughness: .45 }), dl = new T.Mesh(GEO.box, dm), dr = new T.Mesh(GEO.box, dm);
  for (const d of [dl, dr]) { d.scale.set(W / 2, DH, .07); d.position.y = DH / 2; g.add(d); }
  const cv = document.createElement('canvas'); cv.width = 160; cv.height = 56; const tex = new T.CanvasTexture(cv);
  const dm2 = new T.MeshBasicMaterial({ map: tex, toneMapped: false }), d1 = new T.Mesh(new T.PlaneGeometry(.9, .32), dm2); d1.position.set(0, H + .3, .26); g.add(d1);
  const d2 = new T.Mesh(new T.PlaneGeometry(.75, .26), dm2); d2.position.set(0, DH + .27, -.06); d2.rotation.y = Math.PI; g.add(d2);
  const cab = { name, g, dl, dr, lamp, open: 0, tgt: 0, x, y, z, yaw, cv, tex, txt: '', W };
  for (const [lx, lz, hw, hd] of [[-W / 2 - .1, -D / 2, .12, D / 2 + .1], [W / 2 + .1, -D / 2, .12, D / 2 + .1], [0, -D - .1, W / 2 + .2, .12]]) { const r = hRectW(x, z, yaw, lx, lz, hw, hd); addCollider({ ...r, top: y + 3.4, bot: y - 1 }); }
  const fl = hRectW(x, z, yaw, 0, -D / 2, W / 2 + .2, D / 2 + .1); addCollider({ ...fl, top: y, bot: y - 2 });
  cab.door = { ...hRectW(x, z, yaw, 0, 0, W / 2, .1), top: y + 3.4, bot: y - 1 }; addCollider(cab.door);
  hDisp(cab, name === 'lobby' ? 'E' : '666'); hcabs[name] = cab; return cab;
}
function hLocal(cab, p) { const dx = p.x - cab.x, dz = p.z - cab.z, c = Math.cos(cab.yaw), s = Math.sin(cab.yaw); return { x: dx * c - dz * s, z: dx * s + dz * c }; }
function hInside(cab) { const l = hLocal(cab, P.pos); return Math.abs(l.x) < 1.25 && l.z < -.2 && l.z > -2.55 && Math.abs(P.pos.y - cab.y) < 2; }
function hFront(cab, d = 1.4) { return new T.Vector3(cab.x + Math.sin(cab.yaw) * d, cab.y, cab.z + Math.cos(cab.yaw) * d); }
function hCenter(cab) { return new T.Vector3(cab.x - Math.sin(cab.yaw) * 1.3, cab.y, cab.z - Math.cos(cab.yaw) * 1.3); }
function buildHotel() {
  // ---- Außen: altes Hotel bei Hakone ----
  const pl = { x: 789, z: -1450, size: 0 }; let spot = null; // ganz im Norden von Hokkaido (über Asahikawa)
  for (let r = 0; r < 200 && !spot; r += 6) for (let k = 0; k < 28; k++) {
    const a = k / 28 * TAU + .4, x = pl.x + Math.sin(a) * r, z = pl.z + Math.cos(a) * r, h = heightAt(x, z);
    if (h < .8 || onRoad(x, z) || overlapsCollider(x, z, 15, 15, 2, h)) continue;
    let ok = true; for (const [ox, oz] of [[13, 13], [-13, 13], [13, -13], [-13, -13], [0, 16]]) if (onRoad(x + ox, z + oz) || Math.abs(heightAt(x + ox, z + oz) - h) > 3) ok = false;
    if (!ok) continue; spot = { x, z, h, yaw: 0 }; break;
  }
  if (!spot) spot = { x: pl.x + 60, z: pl.z + 60, h: heightAt(pl.x + 60, pl.z + 60), yaw: 0 };
  { const { x, z, h, yaw } = spot, b = new PB(), r = mulberry(4040);
    b.box('#4a3a30', 0, .5, 0, 25, 1.4, 15).box('#5e3b2c', 0, 9, 0, 24, 16, 14).box('#2e2a2a', 0, 17.4, 0, 25, .8, 15).add(GEO.prism, '#2b2b30', 0, 19.4, 0, 12.8, 3.4, 7.8, 0, Math.PI / 2)
      .box('#3a2a20', 0, 2.2, 7.2, 4, 4.2, .3).box('#1a1210', 0, 2.1, 7.32, 3, 3.6, .1).box('#6a5a40', 0, 4.6, 8.2, 6, .3, 2.4)
      .box('#2a2a2a', -2.6, 2.3, 8.9, .2, 4.6, .2).box('#2a2a2a', 2.6, 2.3, 8.9, .2, 4.6, .2).box('#3a3020', 0, 7, 7.15, 9, 1.6, .2);
    for (let f = 0; f < 4; f++) for (let i = 0; i < 7; i++) {
      const wx = -9 + i * 3, wy = 5.3 + f * 3.4; if (f === 0 && Math.abs(wx) < 4) continue;
      const broken = r() < .3, board = r() < .25;
      for (const sd of [1, -1]) b.box(broken ? '#0a0a0a' : '#232a30', wx, wy, sd * 7.03, 1.4, 1.9, .1);
      if (board) b.box('#6a4a2a', wx, wy, 7.1, 1.7, .25, .08, 0, 0, .3).box('#5a3a20', wx, wy - .4, 7.1, 1.7, .25, .08, 0, 0, -.25);
      b.box('#3a2a22', wx, wy - 1.05, 7.1, 1.7, .15, .25);
    }
    for (let f = 0; f < 4; f++) for (let i = 0; i < 4; i++) for (const sd of [1, -1]) b.box('#151515', sd * 12.03, 5.3 + f * 3.4, -4.5 + i * 3, .1, 1.9, 1.4);
    for (let i = 0; i < 14; i++) b.box('#2a3a1a', (r() - .5) * 24, 1 + r() * 10, 7.12, .15 + r() * .3, 1 + r() * 4, .08, 0, 0, (r() - .5) * .6); // Efeu
    const m = b.mesh(); m.position.set(x, h - .2, z); m.rotation.y = yaw; scene.add(m);
    const c = Math.cos(yaw), s = Math.sin(yaw);
    addCollider({ x, z, hw: Math.abs(12.5 * c) + Math.abs(7.5 * s), hd: Math.abs(12.5 * s) + Math.abs(7.5 * c), top: h + 17.5 });
    const fx = x + s * 9.6, fz = z + c * 9.6, lab = makeLabel('🏚 Altes Hotel Kurayami', 3, { color: '#ff9a8a' }); lab.position.set(fx, h + 11, fz); scene.add(lab);
    hotel = { front: new T.Vector3(fx, h, fz), out: new T.Vector3(x + s * 11, h, z + c * 11), yaw };
  }
  // ---- Lobby ----
  const L = HOTEL_L, b = new PB(), r = mulberry(77);
  b.box('#2a1e16', 0, 6.1, 0, 25, .2, 19);
  for (const sd of [-1, 1]) { b.box('#3a2a1e', sd * 12.1, 3, 0, .2, 6, 18.4).box('#3a2a1e', sd * 6.9, 3, -9.1, 10.4, 6, .2); }
  b.box('#3a2a1e', 0, 4.9, -9.1, 3.4, 2.4, .2).box('#3a2a1e', 0, 3, 9.1, 24.4, 6, .2);
  b.box('#5a1414', 0, .02, 0, 3, .04, 16).box('#1a0e08', 0, 1.6, 9, 3.2, 3.2, .1).box('#6a5030', 0, 3.3, 8.95, 3.6, .2, .2);
  b.box('#4a3020', -6.5, .6, -3, 5, 1.2, 1.4).box('#6a4a2a', -6.5, 1.25, -3, 5.4, .1, 1.7).box('#b08a3a', -5.2, 1.35, -3, .25, .1, .25).box('#c8a040', -5.2, 1.43, -3, .15, .08, .15);
  b.box('#2a1a10', -6.5, 2.8, -8.8, 5, 2.4, .2); for (let i = 0; i < 18; i++) b.box('#b08a3a', -8.4 + (i % 6) * .75, 2.1 + (i / 6 | 0) * .7, -8.66, .06, .2, .06); // Schlüsselbrett
  for (const [sx, sz] of [[7, 2], [7, -3.5]]) { b.box('#5a1e22', sx, .45, sz, 3, .5, 1.2).box('#4a161a', sx + .55, 1, sz, .35, .9, 1.2).box('#3a2010', sx - 1.3, .2, sz, .2, .4, 1); }
  for (const [px, pz] of [[-4, 4], [4, 4], [-4, -6], [4, -6]]) b.cyl('#6a5a48', px, 3, pz, .35, 6).cyl('#8a7458', px, .2, pz, .5, .4).cyl('#8a7458', px, 5.8, pz, .5, .4);
  for (const [px, pz] of [[-11, 7], [11, 7], [11, -7.5]]) b.cyl('#3a2a1a', px, .4, pz, .4, .8).add(GEO.cone, '#4a4a2a', px, 1.4, pz, .5, 1.6, .5);
  for (const [px, pz] of [[-11.95, -1], [-11.95, 4.5], [11.95, 5]]) b.box('#6a5020', px, 3.4, pz, .08, 1.6, 1.2).box('#2a2a30', px + Math.sign(px) * -.02, 3.4, pz, .06, 1.3, .9);
  const lm = b.mesh(); lm.position.set(L.x, L.y, L.z); scene.add(lm);
  const lf = new T.Mesh(new T.PlaneGeometry(24, 18), hFloorMat); lf.rotation.x = -Math.PI / 2; lf.position.set(L.x, L.y + .01, L.z); hFloorTex.repeat.set(4, 3); scene.add(lf);
  const ch = new T.Group(); ch.position.set(L.x, L.y + 5.2, L.z); scene.add(ch);
  const cm = new T.MeshBasicMaterial({ color: 0xffd090 }); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU, bl = new T.Mesh(GEO.sphL, cm); bl.scale.setScalar(.13); bl.position.set(Math.sin(a) * 1.1, -.3, Math.cos(a) * 1.1); ch.add(bl); }
  const ring = new T.Mesh(new T.TorusGeometry(1.1, .05, 6, 24), new T.MeshStandardMaterial({ color: '#8a7030', metalness: .8 })); ring.rotation.x = Math.PI / 2; ring.position.y = -.35; ch.add(ring);
  addCollider({ x: L.x, z: L.z, hw: 12.5, hd: 9.5, top: L.y, bot: L.y - 2 });
  for (const sd of [-1, 1]) { addCollider({ x: L.x + sd * 12.1, z: L.z, hw: .2, hd: 9.5, top: L.y + 6, bot: L.y - 1 }); addCollider({ x: L.x + sd * 6.9, z: L.z - 9.1, hw: 5.2, hd: .2, top: L.y + 6, bot: L.y - 1 }); }
  addCollider({ x: L.x, z: L.z + 9.1, hw: 12.4, hd: .2, top: L.y + 6, bot: L.y - 1 });
  addCollider({ x: L.x - 6.5, z: L.z - 3, hw: 2.7, hd: .85, top: L.y + 1.3, bot: L.y - 1 });
  hCabin('lobby', L.x, L.y, L.z - 9.1, 0);
  // ---- Etage 666: Labyrinth aus Gängen ----
  const F = F666, n = F.n, cs = F.cs, R = mulberry(6660666), vw = [], hw = [];
  for (let i = 0; i < n; i++) { vw[i] = []; hw[i] = []; for (let j = 0; j < n; j++) { vw[i][j] = true; hw[i][j] = true; } }
  const seen = new Set(['0,0']), st = [[0, 0]];
  while (st.length) {
    const [i, j] = st[st.length - 1], nb = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([a, c]) => [i + a, j + c]).filter(([a, c]) => a >= 0 && c >= 0 && a < n && c < n && !seen.has(a + ',' + c));
    if (!nb.length) { st.pop(); continue; }
    const [a, c] = nb[R() * nb.length | 0]; if (a !== i) vw[Math.min(a, i)][j] = false; else hw[i][Math.min(c, j)] = false;
    seen.add(a + ',' + c); st.push([a, c]);
  }
  for (let k = 0; k < 14; k++) { const i = R() * (n - 1) | 0, j = R() * (n - 1) | 0; if (R() < .5) vw[i][j] = false; else hw[i][j] = false; } // Schleifen
  const open = (i, j, a, c) => a < 0 || c < 0 || a >= n || c >= n ? false : a !== i ? !vw[Math.min(a, i)][j] : !hw[i][Math.min(c, j)];
  const bfs = (si, sj) => { const d = Array.from({ length: n }, () => Array(n).fill(1e9)), q = [[si, sj]]; d[si][sj] = 0; while (q.length) { const [i, j] = q.shift(); for (const [a, c] of [[i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]]) if (open(i, j, a, c) && d[a][c] > d[i][j] + 1) { d[a][c] = d[i][j] + 1; q.push([a, c]); } } return d; };
  const d0 = bfs(0, 0); let ex = null, ed = -1;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if ((i === n - 1 || j === n - 1) && d0[i][j] > ed) { ed = d0[i][j]; ex = [i, j]; }
  const ox = F.x - n * cs / 2, oz = F.z - n * cs / 2, cc = (i, j) => [ox + (i + .5) * cs, oz + (j + .5) * cs];
  const exSide = ex[1] === n - 1 ? 's' : 'e';
  const wb = new PB(), db = new PB(), H = F.h;
  const wall = (x, z, w, d) => { wb.box('#ffffff', x - F.x, H / 2, z - F.z, w, H, d); addCollider({ x, z, hw: w / 2, hd: d / 2, top: F.y + H, bot: F.y - 1 }); };
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const [x, z] = cc(i, j);
    if (i < n - 1 && vw[i][j]) wall(x + cs / 2, z, .3, cs + .3);
    if (j < n - 1 && hw[i][j]) wall(x, z + cs / 2, cs + .3, .3);
    if (j === 0 && i !== 0) wall(x, z - cs / 2, cs + .3, .3);
    if (j === 0 && i === 0) { wall(x - 2.2, z - cs / 2, 1.9, .3); wall(x + 2.2, z - cs / 2, 1.9, .3); }
    if (i === 0) wall(x - cs / 2, z, .3, cs + .3);
    const isEx = ex[0] === i && ex[1] === j;
    if (i === n - 1) { if (isEx && exSide === 'e') { wall(x + cs / 2, z - 2.2, .3, 1.9); wall(x + cs / 2, z + 2.2, .3, 1.9); } else wall(x + cs / 2, z, .3, cs + .3); }
    if (j === n - 1) { if (isEx && exSide === 's') { wall(x - 2.2, z + cs / 2, 1.9, .3); wall(x + 2.2, z + cs / 2, 1.9, .3); } else wall(x, z + cs / 2, cs + .3, .3); }
    // Zimmertüren & Deko
    if (R() < .55) { const sd = R() < .5 ? -1 : 1, alongX = R() < .5; if (alongX && ((sd < 0 && (j === 0 ? i !== 0 : hw[i][j - 1])) || (sd > 0 && (j === n - 1 || hw[i][j])))) db.box('#2a1a10', x - F.x + (R() - .5) * 2, 1.05, z - F.z + sd * (cs / 2 - .2), 1, 2.1, .08).box('#b08a3a', x - F.x + .35, 1, z - F.z + sd * (cs / 2 - .26), .08, .08, .06).box('#8a7030', x - F.x, 2.35, z - F.z + sd * (cs / 2 - .2), .4, .16, .05); }
    if (R() < .3) db.box('#3a2a1a', x - F.x + (R() - .5) * 3, .45, z - F.z + (R() - .5) * 3, .6, .9, .6, R() * 3);
    if (R() < .5) db.box('#4a4038', x - F.x + (R() - .5) * 4, .03, z - F.z + (R() - .5) * 4, .5 + R(), .05, .4 + R(), R() * 3);
    db.cyl('#3a3a3a', x - F.x, H - .05, z - F.z, .25, .08);
  }
  const wm = new T.Mesh(wb.geo(), hWallMat); wm.position.set(F.x, F.y, F.z); wm.receiveShadow = true; scene.add(wm);
  const dmm = db.mesh(); dmm.position.set(F.x, F.y, F.z); scene.add(dmm);
  const ft = hFloorTex.clone(); ft.needsUpdate = true; ft.repeat.set(9, 9);
  const ff = new T.Mesh(new T.PlaneGeometry(n * cs, n * cs), new T.MeshStandardMaterial({ map: ft, color: '#8a7a70', roughness: 1 })); ff.rotation.x = -Math.PI / 2; ff.position.set(F.x, F.y + .01, F.z); scene.add(ff);
  const ce = new T.Mesh(new T.PlaneGeometry(n * cs, n * cs), new T.MeshStandardMaterial({ color: '#3a3530', roughness: 1, side: T.DoubleSide })); ce.rotation.x = Math.PI / 2; ce.position.set(F.x, F.y + H, F.z); scene.add(ce);
  addCollider({ x: F.x, z: F.z, hw: n * cs / 2 + .5, hd: n * cs / 2 + .5, top: F.y, bot: F.y - 2 });
  const [sx, sz] = cc(0, 0); hCabin('start', sx, F.y, sz - cs / 2 - .05, 0);
  const [exx, exz] = cc(ex[0], ex[1]);
  if (exSide === 's') hCabin('exit', exx, F.y, exz + cs / 2 + .05, Math.PI); else hCabin('exit', exx + cs / 2 + .05, F.y, exz, -Math.PI / 2);
  hMaze = { n, cs, ox, oz, open, bfs, ex, cc };
  // Staub in der Luft
  const DN = 500, dp = new Float32Array(DN * 3); for (let i = 0; i < DN; i++) dp.set([F.x + (R() - .5) * n * cs, F.y + R() * H, F.z + (R() - .5) * n * cs], i * 3);
  const dg = new T.BufferGeometry(); dg.setAttribute('position', new T.BufferAttribute(dp, 3));
  hDust = new T.Points(dg, new T.PointsMaterial({ color: 0xcfc4a8, size: .04, transparent: true, opacity: .7 })); scene.add(hDust);
  // Die Gestalt
  const fb = new PB(), K = '#08080a';
  fb.box(K, 0, 1.55, 0, .42, 1.0, .22).cyl(K, 0, 2.15, 0, .07, .2).sph(K, 0, 2.38, 0, .17, .23, .18)
    .box(K, -.13, .55, 0, .13, 1.1, .13).box(K, .13, .55, 0, .13, 1.1, .13)
    .box(K, -.29, 1.2, .02, .09, 1.35, .09, 0, 0, .06).box(K, .29, 1.2, .02, .09, 1.35, .09, 0, 0, -.06)
    .box(K, -.33, .48, .04, .05, .18, .04).box(K, .33, .48, .04, .05, .18, .04);
  figMesh = new T.Group(); figMesh.add(fb.mesh(new T.MeshStandardMaterial({ color: '#0a0a0c', roughness: .9 }), false));
  const em = new T.MeshBasicMaterial({ color: 0xf2f2e8, toneMapped: false });
  for (const sd of [-1, 1]) { const e = new T.Mesh(GEO.sphL, em); e.scale.set(.03, .018, .01); e.position.set(sd * .06, 2.4, .165); figMesh.add(e); }
  figMesh.scale.setScalar(1.08); figMesh.visible = false; scene.add(figMesh);
}
function hCell(x, z) { const m = hMaze; return [clamp(Math.floor((x - m.ox) / m.cs), 0, m.n - 1), clamp(Math.floor((z - m.oz) / m.cs), 0, m.n - 1)]; }
function hLOS(a, b) { // Sicht durch das Labyrinth (Wände zwischen Zellen)
  const m = hMaze, d = Math.hypot(b.x - a.x, b.z - a.z), st = Math.max(1, Math.ceil(d / .15));
  let [pi, pj] = hCell(a.x, a.z);
  for (let k = 1; k <= st; k++) {
    const t = k / st, [i, j] = hCell(a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t);
    if (i !== pi || j !== pj) { if (i !== pi && j !== pj) { if (!(m.open(pi, pj, i, pj) && m.open(i, pj, i, j)) && !(m.open(pi, pj, pi, j) && m.open(pi, j, i, j))) return false; } else if (!m.open(pi, pj, i, j)) return false; pi = i; pj = j; }
  }
  return true;
}
function enterHotel() {
  HT = { zone: 'lobby', mode: C.mode, cab: hcabs.lobby, fig: null, beat: 0 };
  C.mode = 'fps'; P.fly = false; P.vel.set(0, 0, 0); P.pos.set(HOTEL_L.x, HOTEL_L.y, HOTEL_L.z + 7.5); C.yaw = Math.PI; C.pitch = 0;
  for (const c of Object.values(hcabs)) { c.open = c.tgt = 0; } hDisp(hcabs.lobby, 'E');
  $('hdisp').classList.remove('hide'); $('hdisp').textContent = 'E';
  msg('🏚 Altes Hotel Kurayami… Es riecht nach Staub. Hinten ist ein Fahrstuhl.', true); sfx('door');
}
function leaveHotel(dead) {
  if (!HT) return; C.mode = HT.mode; HT = null; figMesh.visible = false; flash.intensity = 0; sky.visible = true;
  $('hdisp').classList.add('hide'); $('scare').classList.add('hide');
  if (!dead) { P.pos.copy(hotel.out); P.pos.y = groundAt(P.pos.x, P.pos.z) + .3; P.vel.set(0, 0, 0); C.yaw = hotel.yaw + Math.PI; msg('Du bist wieder draußen. Puh…'); }
}
function hCall(cab) { if (cab.tgt) return; sfx('beep'); msg('🛗 Aufzug kommt…'); setTimeout(() => { if (HT && !HT.ride) { cab.tgt = 1; sfx('ding'); } }, cab.name === 'exit' ? 1200 : 700); }
function hPanel(cab) {
  if (cab.name === 'start') { sfx('beep'); msg('Die Knöpfe leuchten nicht… dieser Aufzug ist tot. Finde den anderen Aufzug!', true); return; }
  $('liftT').textContent = '🛗 Aufzug – Etage wählen';
  const fl = ['E', 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
  $('liftB').innerHTML = `<p class="pnote">${cab.name === 'exit' ? 'Bitte… irgendeine Taste. Nur weg hier!' : 'Ein altes Bedienfeld. Manche Knöpfe sind abgegriffen.'}</p><div class="lfloors hfl">${fl.map(k => `<button class="opt" data-hf="${k}">${k}</button>`).join('')}</div>`;
  $('liftB').querySelectorAll('[data-hf]').forEach(x => x.onclick = () => hChoose(cab, x.dataset.hf));
  openUI('lift');
}
function hChoose(cab, k) {
  closeUI();
  if (cab.name === 'lobby' && k === 'E') { msg('Du bist schon im Erdgeschoss.'); return; }
  sfx('beep'); cab.tgt = 0;
  HT.ride = cab.name === 'exit' ? { t: 0, dur: 6.5, from: cab, to: hcabs.lobby, fin: 'E', nt: 0 } : { t: 0, dur: 10, from: cab, to: hcabs.start, fin: '666', nt: 0, want: k };
}
const H_CRAZY = ['13', '4', '87', '-2', '301', '9', '44', '0', '512', '7', '-13', '99', '230', '1', '58', '404', '-6', '19', '777', '3', '??', '65', '-1', '118', '6', '28', '213', '−∞'];
function hotelPlayer(dt) { // true = Spieler steht still (Aufzugfahrt / erwischt)
  P.fly = false;
  if (!HT.ride && !HT.caught) return false;
  P.vel.set(0, 0, 0); animH(P.model, dt, { speed: 0 }); P.model.root.position.copy(P.pos); return true;
}
function hotelTick(dt) {
  if (!HT) return;
  if (P.dead > 0) { leaveHotel(true); return; }
  const F = F666, fy = HT.zone === '666' ? F.y : HOTEL_L.y;
  if (P.pos.y > fy + 1.75 && P.vel.y > 0) { P.pos.y = fy + 1.75; P.vel.y = 0; }
  if (P.pos.y < fy - 4) { const c = HT.zone === '666' ? hcabs.start : hcabs.lobby, p = hCenter(c); P.pos.set(p.x, c.y + .1, p.z); P.vel.set(0, 0, 0); }
  for (const c of Object.values(hcabs)) {
    c.open += (c.tgt - c.open) * Math.min(1, dt * 2.6); if (Math.abs(c.tgt - c.open) < .01) c.open = c.tgt;
    const o = c.open * c.W / 2 * .96; c.dl.position.x = -c.W / 4 - o; c.dr.position.x = c.W / 4 + o;
    c.door.top = c.open > .8 ? -1e4 : c.y + 3.4;
  }
  const R = HT.ride;
  if (R) {
    if (R.from.open > .03 && R.t === 0) { R.wait = (R.wait || 0) + dt; if (R.wait < 3) return; }
    R.t += dt; const end = R.t > R.dur - 1.8; R.nt -= dt;
    if (!end) { C.shake = Math.max(C.shake, .07 + Math.random() * .12); C.yaw += Math.sin(R.t * 6.3) * dt * .5; }
    if (end) { hDisp(R.from, Math.sin(R.t * 18) > 0 ? R.fin : ''); }
    else if (R.nt <= 0) { R.nt = .07 + Math.random() * .33; hDisp(R.from, pick(H_CRAZY)); if (Math.random() < .5) sfx('beep'); if (Math.random() < .12) { C.shake = .5; sfx('thud'); } }
    R.from.lamp.visible = end || Math.random() > .18;
    if (R.t >= R.dur) { // ankommen
      const l = hLocal(R.from, P.pos), to = R.to, c = Math.cos(to.yaw), s = Math.sin(to.yaw);
      P.pos.set(to.x + l.x * c + l.z * s, to.y + .02, to.z - l.x * s + l.z * c); C.yaw += to.yaw - R.from.yaw;
      R.from.lamp.visible = true; HT.cab = to; hDisp(to, R.fin); $('hdisp').textContent = R.fin; HT.ride = null; to.open = 0; to.tgt = 1; sfx('ding');
      if (to.name === 'start') {
        HT.zone = '666'; HT.fig = { wait: 5, on: false, pos: new T.Vector3(), path: 0, dist: null }; HT.left = false;
        msg('Etage 666… Alles ist verstaubt und dunkel. 🔦 Du hast eine Taschenlampe.', true);
        setTimeout(() => { if (HT && HT.zone === '666') msg('Finde den anderen Aufzug… und lass sie nicht aus den Augen.', true); }, 3500);
      } else {
        HT.zone = 'lobby'; HT.fig = null; figMesh.visible = false;
        const first = !S.hotelWon; S.hotelWon = true; S.yen += first ? 6666 : 666; addXp(first ? 800 : 120); save();
        msg(first ? '😮‍💨 Du bist entkommen! Zurück im Erdgeschoss. +¥6.666' : 'Wieder entkommen! +¥666', true); sfx('buy');
      }
    }
    return;
  }
  if (HT.caught) {
    HT.caught.t += dt;
    if (HT.caught.t > 2.6) { HT.caught = null; $('scare').classList.add('hide'); HT.zone = 'lobby'; HT.fig = null; figMesh.visible = false; HT.cab = hcabs.lobby; hDisp(hcabs.lobby, 'E'); $('hdisp').textContent = 'E';
      for (const c of Object.values(hcabs)) c.open = c.tgt = 0; P.pos.set(HOTEL_L.x, HOTEL_L.y, HOTEL_L.z + 6); C.yaw = Math.PI; msg('Du wachst in der Lobby auf… War das ein Traum?', true); }
    return;
  }
  if (HT.zone !== '666') return;
  const st = hcabs.start; if (!HT.left && P.pos.distanceTo(hCenter(st)) > 5) { HT.left = true; st.tgt = 0; sfx('thud'); msg('Hinter dir gehen die Türen zu…'); }
  if (hDust) { const a = hDust.geometry.attributes.position.array; for (let i = 1; i < a.length; i += 3) { a[i] -= dt * .05; if (a[i] < F.y) a[i] += F.h; } hDust.geometry.attributes.position.needsUpdate = true; }
  const f = HT.fig; if (!f) return;
  if (!f.on) {
    f.wait -= dt; if (f.wait > 0) return;
    const [pi, pj] = hCell(P.pos.x, P.pos.z), d = hMaze.bfs(pi, pj), cand = [];
    for (let i = 0; i < F.n; i++) for (let j = 0; j < F.n; j++) if (d[i][j] >= 4 && d[i][j] <= 7 && !(i === hMaze.ex[0] && j === hMaze.ex[1])) cand.push([i, j]);
    const [ci, cj] = cand.length ? pick(cand) : [F.n - 1, 0], [x, z] = hMaze.cc(ci, cj); f.pos.set(x, F.y, z); f.on = true; figMesh.visible = true; return;
  }
  // gesehen? (im Bild, nicht hinter einer Wand, nicht im Nebel)
  const ey = _v.copy(f.pos).setY(F.y + 1.6), dist = P.pos.distanceTo(f.pos);
  let seen = false;
  if (dist < scene.fog.far + 1) { const ndc = _v2.copy(ey).project(camera); if (ndc.z < 1 && Math.abs(ndc.x) < 1.02 && Math.abs(ndc.y) < 1.05 && hLOS(camera.position, f.pos)) seen = true; }
  HT.seen = seen;
  if (!seen) {
    f.path -= dt; if (f.path <= 0 || !f.dist) { f.path = .25; const [pi, pj] = hCell(P.pos.x, P.pos.z); f.dist = hMaze.bfs(pi, pj); f.pc = [pi, pj]; }
    const [ci, cj] = hCell(f.pos.x, f.pos.z); let tx = P.pos.x, tz = P.pos.z;
    if (ci !== f.pc[0] || cj !== f.pc[1]) {
      let best = null, bd = f.dist[ci][cj]; for (const [a, c] of [[ci + 1, cj], [ci - 1, cj], [ci, cj + 1], [ci, cj - 1]]) if (hMaze.open(ci, cj, a, c) && f.dist[a][c] < bd) { bd = f.dist[a][c]; best = [a, c]; }
      if (best) { const [cx, cz] = hMaze.cc(ci, cj), [nx, nz] = hMaze.cc(best[0], best[1]); const off = Math.abs(f.pos.x - cx) + Math.abs(f.pos.z - cz); if (best[0] !== ci && Math.abs(f.pos.z - cz) > .15) { tx = cx; tz = cz; } else if (best[1] !== cj && Math.abs(f.pos.x - cx) > .15) { tx = cx; tz = cz; } else { tx = nx; tz = nz; } void off; }
    }
    const dx = tx - f.pos.x, dz = tz - f.pos.z, l = Math.hypot(dx, dz) || 1, sp = 6.4 * dt;
    f.pos.x += dx / l * Math.min(sp, l); f.pos.z += dz / l * Math.min(sp, l);
    figMesh.rotation.y = Math.atan2(P.pos.x - f.pos.x, P.pos.z - f.pos.z);
    HT.beat -= dt; if (dist < 14 && HT.beat <= 0) { HT.beat = .35 + dist / 18; sfx('beat'); }
  }
  figMesh.position.copy(f.pos);
  if (dist < 1.05) { HT.caught = { t: 0 }; $('scare').classList.remove('hide'); sfx('scare'); C.shake = .8; }
}
function hotelLight() {
  if (!HT && YK.zone) { kisLight(); return; }
  if (!HT) { if (!sky.visible) sky.visible = true; flash.intensity = 0; return; }
  sky.visible = false; sun.intensity = 0; if (rainObj) rainObj.visible = false; if (snowObj) snowObj.visible = false;
  const z = HT.zone, ride = HT.ride && HT.ride.t > 0 && HT.ride.t < HT.ride.dur - 1.8;
  const col = z === '666' ? 0x030303 : 0x140d08;
  FOGC.set(col); scene.fog.color.set(col); scene.background = FOGC;
  if (z === '666') { hemi.intensity = .018; scene.fog.near = 1; scene.fog.far = 17; flash.intensity = 3.4 * (Math.random() < .015 ? .2 : 1); }
  else { hemi.intensity = ride ? (Math.random() < .2 ? .04 : .3) : .42; scene.fog.near = 6; scene.fog.far = 48; flash.intensity = ride ? 1.2 : 0; }
}
function hotelQuest() { return HT.zone === '666' ? '🔦 Etage 666 – finde den anderen Aufzug! Lass die Gestalt nicht aus den Augen.' : '🏚 Altes Hotel – Fahrstuhl hinten in der Lobby'; }
function hotelInteract(consider) {
  if (!HT) { if (hotel) consider(hotel.front, 6, '🏚 Altes Hotel betreten', enterHotel); return; }
  if (HT.ride || HT.caught) return;
  const cabs = HT.zone === 'lobby' ? [hcabs.lobby] : [hcabs.start, hcabs.exit];
  if (HT.zone === 'lobby') consider(new T.Vector3(HOTEL_L.x, HOTEL_L.y, HOTEL_L.z + 8.6), 2.6, '🚪 Hotel verlassen', () => leaveHotel(false));
  for (const c of cabs) {
    if (hInside(c)) consider(hCenter(c), 3, c.name === 'start' ? '🛗 Knöpfe drücken' : '🛗 Etage wählen', () => hPanel(c));
    else if (c.tgt === 0 && c.name !== 'start') consider(hFront(c), 2.8, '🛗 Aufzug rufen', () => hCall(c));
  }
}
/* ---------- Fundsachen: auf Tischen & am Boden, mit Aufheb-Animationen ---------- */
const FIND = {
  geld: { name: 'Geldbörse', how: 'pocket', yen: [180, 650], c: '#6a3a1a' },
  handy: { name: 'Altes Handy', how: 'pocket', yen: [250, 500], c: '#222' },
  uhr: { name: 'Goldene Uhr', how: 'pocket', yen: [900, 1600], c: '#e0b030' },
  onigiri: { name: 'Onigiri', how: 'table', hp: 45, c: '#f4f4f0' },
  trank: { name: 'Manatrank', how: 'table', mana: 1, c: '#3d7bff' },
  rolle: { name: 'Alte Schriftrolle', how: 'table', xp: 180, c: '#e8d8a8' },
  buch: { name: 'Zauberbuch', how: 'table', xp: 260, c: '#6a1a5a' },
  beutel: { name: 'Münzbeutel', how: 'floor', yen: [300, 900], c: '#8a6a30' },
  stein: { name: 'Edelstein', how: 'floor', yen: [800, 1800], c: '#36e0c0' },
  schluessel: { name: 'Alter Schlüssel', how: 'floor', xp: 120, yen: [100, 200], c: '#b08a3a' },
  muenze: { name: 'Glücksmünze', how: 'floor', yen: [400, 700], c: '#ffd23f' },
  zimmer666: { name: 'Zimmerschlüssel 666', how: 'pocket', xp: 300, yen: [666, 666], c: '#9a7030' },
  staub: { name: 'Verstaubte Münzen', how: 'floor', yen: [250, 666], c: '#a89060' },
};
const finds = [];
function findMesh(kind) {
  const b = new PB(), c = FIND[kind].c;
  if (kind === 'geld') b.box(c, 0, .03, 0, .18, .05, .12).box('#c8a050', .06, .03, .061, .03, .03, .01);
  else if (kind === 'handy') b.box(c, 0, .01, 0, .09, .015, .17).box('#3a5a8a', 0, .019, 0, .08, .004, .15);
  else if (kind === 'uhr') b.cyl(c, 0, .015, 0, .045, .03).box('#5a3a1a', 0, .006, .09, .035, .012, .12).box('#5a3a1a', 0, .006, -.09, .035, .012, .12);
  else if (kind === 'onigiri') b.add(GEO.prism || GEO.box, c, 0, .07, 0, .16, .14, .07).box('#1a2a1a', 0, .035, 0, .1, .07, .075);
  else if (kind === 'trank') b.sph(c, 0, .08, 0, .08).cyl('#c8e8ff', 0, .18, 0, .025, .07).cyl('#7a5030', 0, .225, 0, .028, .025);
  else if (kind === 'rolle') b.cyl(c, 0, .04, 0, .04, .3, 0, 0, Math.PI / 2).cyl('#8a1a1a', 0, .04, 0, .042, .04, 0, 0, Math.PI / 2);
  else if (kind === 'buch') b.box(c, 0, .03, 0, .2, .06, .26).box('#f0e8d0', .005, .03, 0, .19, .045, .245).box('#ffd23f', 0, .062, 0, .06, .004, .06);
  else if (kind === 'beutel') b.sph(c, 0, .09, 0, .1, .09, .1).cyl('#5a3a10', 0, .19, 0, .03, .05).sph('#ffd23f', .05, .2, .02, .025);
  else if (kind === 'stein') b.add(GEO.oct || GEO.sphL, c, 0, .1, 0, .07, .1, .07);
  else if (kind === 'schluessel' || kind === 'zimmer666') b.cyl(c, -.06, .01, 0, .035, .02).box(c, .04, .01, 0, .14, .015, .02).box(c, .1, .01, .02, .015, .015, .03).box(kind === 'zimmer666' ? '#5a1a1a' : c, -.13, .01, 0, .06, .01, .04);
  else if (kind === 'muenze') b.cyl(c, 0, .01, 0, .05, .02);
  else b.cyl(c, -.04, .01, .02, .04, .02).cyl(c, .05, .01, -.01, .04, .02).cyl(c, 0, .03, 0, .04, .02);
  const m = b.mesh(new T.MeshStandardMaterial({ vertexColors: true, roughness: .5, metalness: kind === 'uhr' || kind === 'muenze' ? .6 : .1 }), false);
  return m;
}
function addFind(kind, x, y, z, opt = {}) {
  const f = { kind, pos: new T.Vector3(x, y, z), mesh: findMesh(kind), on: false, t: 0, hotel: !!opt.hotel, table: !!opt.table, fixed: !!opt.fixed };
  f.mesh.position.copy(f.pos); f.mesh.rotation.y = rand() * TAU; scene.add(f.mesh);
  const glow = new T.Mesh(new T.RingGeometry(.22, .3, 24), new T.MeshBasicMaterial({ color: 0xfff0a0, transparent: true, opacity: .55, depthWrite: false, side: T.DoubleSide }));
  glow.rotation.x = -Math.PI / 2; glow.position.set(x, y + .01, z); scene.add(glow); f.glow = glow;
  findSet(f, opt.fixed || rand() < .55); finds.push(f); return f;
}
function findSet(f, on) { f.on = on; f.mesh.visible = f.glow.visible = on; if (!on) f.t = 180 + rand() * 300; }
function buildFinds() {
  const tableKinds = ['geld', 'handy', 'uhr', 'onigiri', 'trank', 'rolle', 'buch'], floorKinds = ['beutel', 'stein', 'schluessel', 'muenze'];
  const tb = new PB();
  for (const pl of places) {
    if (!pl.type || pl.size === undefined || pl.type === 'airport' || pl.type === 'military') continue;
    const n = pl.type === 'city' || pl.type === 'metro' ? 3 : 2, rr = mulberry(strHash(pl.name) + 99);
    for (let k = 0, made = 0; k < 40 && made < n; k++) {
      const a = rr() * TAU, r = pl.size * (.25 + rr() * .7), x = pl.x + Math.sin(a) * r, z = pl.z + Math.cos(a) * r, h = heightAt(x, z);
      if (h < .5 || onRoad(x, z) || overlapsCollider(x, z, 1.2, 1.2, .5, h) || Math.abs(heightAt(x + 1, z) - h) > .5) continue;
      made++;
      if (rr() < .55) { // kleiner Holztisch mit einer Sache drauf
        tb.box('#7a5030', x, h + .78, z, 1.1, .06, .7).box('#5a3a20', x - .48, h + .38, z - .28, .06, .76, .06).box('#5a3a20', x + .48, h + .38, z - .28, .06, .76, .06).box('#5a3a20', x - .48, h + .38, z + .28, .06, .76, .06).box('#5a3a20', x + .48, h + .38, z + .28, .06, .76, .06);
        addCollider({ x, z, hw: .55, hd: .35, top: h + .81 });
        addFind(tableKinds[rr() * tableKinds.length | 0], x + (rr() - .5) * .4, h + .81, z, { table: true });
      } else addFind(floorKinds[rr() * floorKinds.length | 0], x, h + .02, z);
    }
  }
  const tm = tb.mesh(); scene.add(tm);
  // im alten Hotel
  addFind('zimmer666', HOTEL_L.x - 5.6, HOTEL_L.y + 1.3, HOTEL_L.z - 3, { hotel: true, table: true, fixed: true });
  if (hMaze) { const r = mulberry(6), F = F666; for (let i = 0; i < 5; i++) { const [x, z] = hMaze.cc(1 + (r() * (F.n - 2) | 0), 1 + (r() * (F.n - 2) | 0)); addFind('staub', x + (r() - .5) * 2, F.y + .02, z + (r() - .5) * 2, { hotel: true, fixed: true }); } }
}
function updateFinds(dt) {
  for (const f of finds) {
    if (!f.on) { if (f.fixed) continue; f.t -= dt; if (f.t <= 0) findSet(f, rand() < .6); continue; }
    if (f.pos.distanceToSquared(P.pos) < 900) { f.mesh.rotation.y += dt * .8; f.glow.material.opacity = .35 + Math.sin(G.time * 3) * .2; }
  }
}
function findInteractAll(consider) {
  if (P.pick) return;
  for (const f of finds) if (f.on && Math.abs(f.pos.y - P.pos.y) < 2.2 && (!f.hotel === !HT)) consider(f.pos, 1.9, '✋ ' + FIND[f.kind].name + ' aufheben', () => startPick(f));
}
/* Posen aus den Videos: Tisch (Hand nach vorne, anschauen, festhalten), Tasche (anschauen, einstecken), Boden (hinknien, greifen, aufstehen) */
const PICK_K = {
  table: { dur: 2.3, grab: .38, keys: [[0, {}], [.3, { shR: -1.05, elR: -.25, szR: .05, bodyX: .32, spX: .12, headX: .45 }], [.42, { shR: -1.0, elR: -.3, bodyX: .3, spX: .1, headX: .45 }], [.62, { shR: -1.35, elR: -1.25, szR: .28, headX: .05 }], [.8, { shR: -1.3, elR: -1.2, szR: .3, headX: .1, spY: -.15 }], [1, { shR: -.25, elR: -.9, szR: .05 }]] },
  pocket: { dur: 2.2, grab: .36, keys: [[0, {}], [.28, { shR: -.95, elR: -.3, bodyX: .28, spX: .1, headX: .5 }], [.4, { shR: -.9, elR: -.35, bodyX: .25, headX: .5 }], [.6, { shR: -.7, elR: -1.85, szR: .35, headX: .15 }], [.78, { shR: -.6, elR: -1.8, szR: .32, headX: .2 }], [.92, { shR: .18, elR: -.3, szR: -.18, headX: .3 }], [1, {}]] },
  floor: { dur: 2.8, grab: .45, keys: [[0, {}], [.3, { bodyY: .5, thL: -1.45, knL: 1.5, thR: .05, knR: 1.55, bodyX: .45, spX: .15, shR: -.55, elR: -.1, szR: .05, headX: .55 }], [.45, { bodyY: .48, thL: -1.45, knL: 1.5, thR: .05, knR: 1.55, bodyX: .5, spX: .2, shR: -.45, elR: -.05, headX: .6 }], [.66, { bodyY: .5, thL: -1.45, knL: 1.5, thR: .05, knR: 1.55, bodyX: .15, shR: -1.0, elR: -1.5, szR: .3, headX: .1 }], [.86, { bodyY: .9, thL: -.2, knL: .25, shR: -.4, elR: -.9, headX: 0 }], [1, {}]] },
};
function pickPose(kind, u, pose) {
  const K = PICK_K[kind].keys; let i = 0; while (i < K.length - 2 && u > K[i + 1][0]) i++;
  const [u0, a] = K[i], [u1, b] = K[i + 1], t = clamp((u - u0) / (u1 - u0), 0, 1), e = t * t * (3 - 2 * t);
  for (const k in pose) { const va = k in a ? a[k] : pose[k], vb = k in b ? b[k] : pose[k]; pose[k] = va + (vb - va) * e; }
}
function startPick(f) {
  if (P.pick || P.veh) return; const how = FIND[f.kind].how;
  if (S.katana && !P.sheathed) { P.sheathed = true; attachKatana(); }
  P.pick = { f, how, t: 0, held: null };
  P.face = Math.atan2(f.pos.x - P.pos.x, f.pos.z - P.pos.z); P.vel.set(0, 0, 0);
  if (C.mode === 'fps') { P.pick.fps = true; C.mode = 'tps'; }
}
function pickUpdate(dt) {
  const pk = P.pick, K = PICK_K[pk.how]; pk.t += dt; const u = Math.min(1, pk.t / K.dur);
  P.vel.set(0, 0, 0);
  if (!pk.held && u >= K.grab) { // Gegenstand in die Hand nehmen
    findSet(pk.f, false); const m = findMesh(pk.f.kind); m.position.set(0, -.27, .05); m.rotation.set(.3, 0, 0); P.model.eR.add(m); pk.held = m; sfx('coin2');
  }
  if (pk.held && pk.how === 'pocket' && u > .9) pk.held.visible = false;
  animH(P.model, dt, { speed: 0, pick: { k: pk.how, u } });
  P.model.root.position.copy(P.pos); P.model.root.rotation.y = P.face;
  if (u >= 1) finishPick();
  return true;
}
function finishPick() {
  const pk = P.pick; P.pick = null; if (pk.held) pk.held.parent.remove(pk.held); if (pk.fps) C.mode = 'fps';
  const d = FIND[pk.f.kind]; let out = [];
  if (d.yen) { const y = Math.round(d.yen[0] + rand() * (d.yen[1] - d.yen[0])); S.yen += y; out.push('+¥' + y.toLocaleString('de-DE')); }
  if (d.hp) { P.hp = Math.min(P.maxHp, P.hp + d.hp); out.push('+' + d.hp + ' Leben'); }
  if (d.mana) { P.mana = P.maxMana; out.push('Mana voll'); }
  if (d.xp) { addXp(d.xp); out.push('+' + d.xp + ' XP'); }
  S.found = (S.found || 0) + 1; sfx('coin'); save();
  msg(`✋ ${d.name} gefunden! ${out.join(' · ')}  (Fundstücke: ${S.found})`, true);
}
/* ---------- Einsteigen in Heli/Flugzeug (hochsteigen, ducken, hinsetzen) & Kampfjet (Leiter hoch, Bein rüber, zurücklehnen) ---------- */
const PB_SEAT = { heli: [-1.25, .35, .6], prop: [-1.3, .55, .5], stunt: [-1.25, .6, -.2], jet: [-1.4, .5, 3.4], airliner: [-2.6, 1.7, 9], fighter: [-1.5, 1.0, 3.2], blackbird: [-1.5, 1.0, 5.6] };
function planeLocal(v, lx, ly, lz, out) { const c = Math.cos(v.yaw), s = Math.sin(v.yaw); return out.set(v.pos.x + c * lx + s * lz, v.pos.y + ly, v.pos.z - s * lx + c * lz); }
function boardPlane(v) {
  if (P.pboard) return;
  const onGround = v.pos.y - groundAt(v.pos.x, v.pos.z) < PLANE_INFO[v.kind].gear + .6 && Math.abs(v.speed || 0) < 2;
  if (!onGround || !PB_SEAT[v.kind]) { enterVehicle(v); return; }
  if (S.katana && !P.sheathed) { P.sheathed = true; attachKatana(); }
  const [lx, ly, lz] = PB_SEAT[v.kind], gnd = v.pos.y - PLANE_INFO[v.kind].gear;
  const door = planeLocal(v, lx - 1.1, 0, lz, new T.Vector3()); door.y = Math.max(groundAt(door.x, door.z), gnd);
  const step = planeLocal(v, lx, 0, lz, new T.Vector3()); step.y = v.pos.y + ly - (v.kind === 'fighter' || v.kind === 'blackbird' ? .1 : .55);
  const seat = planeLocal(v, lx + 1.05, ly - .45, lz, new T.Vector3());
  const jet = v.kind === 'fighter' || v.kind === 'blackbird', bz = v.kind === 'blackbird' ? 5.6 : 2.6;
  let ladder = null;
  if (jet) { // Kampfjet: Leiter an die Cockpitkante stellen, Füße auf den Sprossen
    const top = v.pos.y + .62, len = Math.hypot(.75, top - gnd), b = new PB();
    for (const sz of [-.22, .22]) b.box('#e0b020', 0, len / 2, sz, .05, len, .05);
    for (let y = .3; y < len - .1; y += .32) b.box('#e0b020', 0, y, 0, .05, .04, .44);
    b.box('#e0b020', .1, len, 0, .25, .06, .5);
    ladder = new T.Group(); const lm = b.mesh(); lm.rotation.z = -Math.atan2(.75, top - gnd); ladder.add(lm);
    planeLocal(v, -1.95, 0, bz, ladder.position); ladder.position.y = gnd; ladder.rotation.y = v.yaw; scene.add(ladder);
    planeLocal(v, -2.35, 0, bz, door); door.y = Math.max(groundAt(door.x, door.z), gnd);
    planeLocal(v, -1.55, 0, bz, step); step.y = top - .25;
    planeLocal(v, 0, .08, bz - .3, seat); seat.y = v.pos.y + .05;
  }
  const walk = Math.min(1.4, P.pos.distanceTo(door) / 3.4);
  P.pboard = { v, t: 0, from: P.pos.clone(), door, step, seat, jet, walk, climb: jet ? 2.6 : 1.6, ladder };
  P.vel.set(0, 0, 0); v.speed = 0;
  if (C.mode === 'fps') { P.pboard.fps = true; C.mode = 'tps'; }
}
function pboardUpdate(dt) {
  const b = P.pboard, h = P.model, v = b.v, sm = u => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); };
  b.t += dt; const side = v.yaw - Math.PI / 2 + Math.PI, fwdF = v.yaw; // Blick zur Maschine bzw. nach vorne
  let pos, face = Math.atan2(b.door.x - b.from.x, b.door.z - b.from.z), speed = 0;
  if (b.t < b.walk) { const u = sm(b.t / b.walk); pos = b.from.clone().lerp(b.door, u); pos.y = Math.max(groundAt(pos.x, pos.z), b.door.y); speed = u < .95 ? 3.4 : 0; animH(h, dt, { speed }); }
  else {
    const u = clamp((b.t - b.walk) / b.climb, 0, 1); face = side + Math.PI; // zum Flugzeug gedreht
    face = Math.atan2(b.step.x - b.door.x, b.step.z - b.door.z);
    animH(h, dt, { speed: 0 });
    if (!b.jet) { // Heli / Flugzeug: Bein hoch auf die Stufe, hochziehen, umdrehen, ducken, hinsetzen
      if (u < .45) {
        const a = sm(u / .45); pos = b.door.clone().lerp(b.step, a); pos.y = lerp(b.door.y, b.step.y, sm((u - .12) / .33));
        const lift = Math.sin(clamp(u / .3, 0, 1) * Math.PI * .5) * (1 - sm((u - .3) / .15));
        h.hL.rotation.x = -1.35 * lift; h.kL.rotation.x = 1.7 * lift; h.hR.rotation.x = .15 * lift;
        h.sL.rotation.x = h.sR.rotation.x = -1.3 + a * .3; h.eL.rotation.x = h.eR.rotation.x = -.5; h.body.rotation.x = .25 * (1 - a);
      } else {
        const a = sm((u - .45) / .55), duck = Math.sin(clamp((u - .45) / .4, 0, 1) * Math.PI), sit = sm((u - .7) / .3);
        pos = b.step.clone().lerp(b.seat, a); face = lerp(face, fwdF, sm((u - .45) / .3));
        h.body.rotation.x = duck * .7 - sit * .05; h.body.position.y = lerp(.93 - duck * .25, .5, sit); h.head.rotation.x = duck * .3;
        h.hL.rotation.x = h.hR.rotation.x = lerp(-duck * .6, -1.45, sit); h.kL.rotation.x = h.kR.rotation.x = lerp(duck * 1.0, 1.4, sit);
        h.sL.rotation.x = h.sR.rotation.x = lerp(-.6, -.25, sit); h.eL.rotation.x = h.eR.rotation.x = -.7;
      }
    } else { // Kampfjet: Leiter hochklettern, Bein über die Kante schwingen, ins Cockpit rutschen und zurücklehnen
      if (u < .55) {
        const a = u / .55, rung = Math.sin(a * Math.PI * 4); pos = b.door.clone().lerp(b.step, sm(a)); pos.y = lerp(b.door.y, b.step.y, a);
        h.hL.rotation.x = -.9 * Math.max(0, rung); h.kL.rotation.x = 1.4 * Math.max(0, rung); h.hR.rotation.x = -.9 * Math.max(0, -rung); h.kR.rotation.x = 1.4 * Math.max(0, -rung);
        h.sL.rotation.x = -2.3 - .4 * Math.max(0, -rung); h.sR.rotation.x = -2.3 - .4 * Math.max(0, rung); h.eL.rotation.x = h.eR.rotation.x = -.4; h.body.rotation.x = .12;
      } else if (u < .75) {
        const a = sm((u - .55) / .2); pos = b.step.clone().lerp(b.seat, a * .5); face = lerp(face, fwdF, a);
        h.hR.rotation.x = -1.4 * Math.sin(a * Math.PI) - .3 * a; h.hR.rotation.z = -.9 * Math.sin(a * Math.PI); h.kR.rotation.x = .6;
        h.sL.rotation.x = h.sR.rotation.x = -.6; h.sL.rotation.z = .5; h.sR.rotation.z = -.5; h.eL.rotation.x = h.eR.rotation.x = -.2; h.body.rotation.x = .2;
      } else {
        const a = sm((u - .75) / .25); pos = b.step.clone().lerp(b.seat, .5 + a * .5); face = fwdF;
        h.body.rotation.x = lerp(.2, -.55, a); h.body.position.y = lerp(.85, .42, a); h.head.rotation.x = lerp(0, .4, a);
        h.hL.rotation.x = h.hR.rotation.x = lerp(-.8, -1.25, a); h.kL.rotation.x = h.kR.rotation.x = lerp(.8, .35, a);
        h.sL.rotation.x = h.sR.rotation.x = lerp(-.6, -.9, a); h.eL.rotation.x = h.eR.rotation.x = lerp(-.2, -.9, a); h.sL.rotation.z = h.sR.rotation.z = 0;
      }
    }
    if (u >= 1) { if (b.ladder) scene.remove(b.ladder); P.pboard = null; h.hR.rotation.z = 0; h.body.position.y = .93; h.body.rotation.x = 0; if (b.fps) C.mode = 'fps'; P.pos.copy(v.pos); enterVehicle(v); return true; }
  }
  P.pos.copy(pos); P.face = face; P.vel.set(0, 0, 0);
  h.root.position.copy(pos); h.root.rotation.set(0, face, 0);
  return true;
}
/* ---------- Japanische Mythen: seltene Spuk-Begegnungen (Yōkai & Urban Legends) ---------- */
const YOKAI = {
  kuchisake: { name: 'Kuchisake-onna', icon: '😷', where: 'Nachts in Städten und Dörfern, auf der Straße', info: 'Eine Frau mit Mundschutz fragt dich, ob sie schön ist. Nimmt sie die Maske ab, wird es gefährlich.', tip: 'Antworte: „Du siehst ganz normal aus.“ Dann ist sie verwirrt und verschwindet.' },
  yuki: { name: 'Yuki-onna', icon: '❄️', where: 'Im Schneesturm oder nachts im kalten Norden', info: 'Die Schneefrau lockt Reisende zu sich in die Kälte.', tip: 'Geh nicht zu ihr! Dreh dich um und lauf weit weg, bevor du erfrierst.' },
  akamanto: { name: 'Aka Manto', icon: '🧻', where: 'Öffentliche Toiletten (WC), Kabine 1 oder 2', info: 'Eine Stimme aus der Kabine fragt: „Rotes oder blaues Papier?“', tip: 'Sag, dass du gar kein Papier willst.' },
  hanako: { name: 'Toire no Hanako-san', icon: '🚪', where: 'Öffentliche Toiletten (WC), Kabine 3', info: 'Klopf dreimal an die dritte Kabine und frag nach Hanako…', tip: 'Bleib höflich – aber geh lieber nicht mit ihr spielen.' },
  teketeke: { name: 'Teketeke', icon: '🦀', where: 'Nachts auf Straßen', info: 'Du hörst „teke… teke… teke…“ hinter dir. Es kriecht auf den Armen – und ist schnell.', tip: 'Renn oder fahr weg und halte 25 Sekunden durch.' },
  hachi: { name: 'Hachishakusama', icon: '👒', where: 'Tagsüber auf dem Land', info: 'Eine riesige Frau (2,40 m) mit weißem Hut. Man hört nur: „Po… po… po…“', tip: 'Lauf zu einem Tempel – dort kann sie dir nichts tun.' },
  kisaragi: { name: 'Kisaragi-Bahnhof', icon: '🚉', where: 'Nachts – plötzlich wirst du müde…', info: 'Du wachst in einem leeren Zug auf. Er hält an einem Bahnhof, den es auf keinem Fahrplan gibt. Die Gleise führen in einen dunklen Tunnel.', tip: 'Folge den Gleisen bis zum Tunnel und geh hindurch.' },
  redroom: { name: 'Der Rote Raum', icon: '🟥', where: 'Nachts – ein Fenster öffnet sich einfach so', info: 'Ein Pop-up fragt: „Magst du den roten Raum?“ Das ✕ läuft weg…', tip: 'Nicht anklicken! Einfach warten, bis es von selbst verschwindet.' },
  okiku: { name: 'Okiku-Puppe', icon: '🎎', where: 'In einem Tempel bei Sapporo (Hokkaidō)', info: 'Eine alte Puppe, deren Haare immer weiter wachsen. Manchmal ist sie nicht mehr dort, wo sie sein sollte…', tip: 'Folgt sie dir, heb sie auf und bring sie zurück in ihren Tempel.' },
};
const YK = { next: 150, cur: null, zone: null, freeze: false, carry: false, toilets: [], okiku: null, kis: null };
const ykNight = () => { const h = G.clock % 24; return h < 5 || h >= 20; };
function ykBook(id, won) { const b = S.yokai || (S.yokai = {}), e = b[id] || (b[id] = { seen: 0, won: 0 }); if (won) e.won++; else e.seen++; ykPrize(); return e; }
function ykPrize() { // alle 9 Mythen gefunden → Yōkai-Klinge
  const b = S.yokai || {}; if (S.yokaiPrize || !Object.keys(YOKAI).every(k => b[k])) return;
  S.yokaiPrize = true; if (!S.katanas.includes('yokai')) S.katanas.push('yokai'); S.yen += 6666; addXp(1500);
  const d = document.createElement('div'); d.className = 'medalpop ykprize'; d.innerHTML = `<div class="medal">🗡️</div><b>Alle 9 Mythen gefunden!</b><span>Du bekommst die <b>Yōkai-Klinge</b> + ¥6.666</span>`;
  document.body.appendChild(d); sfx('buy'); setTimeout(() => d.remove(), 4200);
  msg('🗡️ Die Yōkai-Klinge gehört dir! Ausrüsten im Tempel-Shop unter Katanas.', true); save();
}
function ykMesh(cfg, sc = 1) { const h = buildHumanoid(Object.assign({ shoe: '#111', acc1: '#222', shirt: '#eee', extras: [], eye: '#111' }, cfg), { noShadow: true }); h.root.scale.setScalar(sc); scene.add(h.root); return h; }
function ykFace(o, x, z) { return Math.atan2(x - o.x, z - o.z); }
function ykRemove() { const c = YK.cur; if (!c) return; for (const m of c.meshes || []) scene.remove(m); YK.cur = null; YK.freeze = false; $('frost').style.opacity = 0; }
function ykWin(id, text) {
  const e = ykBook(id, true), first = e.won === 1, y = first ? 1500 : 300 + Math.floor(Math.random() * 400);
  S.yen += y; addXp(first ? 400 : 120); sfx('buy'); msg('👻 ' + text + ' +¥' + y + (first ? ' (erstes Mal überlebt!)' : ''), true); save();
}
function ykScare(text, face, after) {
  const sc = $('scare'), b = sc.querySelector('b'), old = b.textContent; b.textContent = text; sc.dataset.yk = face || ''; sc.classList.remove('hide'); sfx('scare'); C.shake = .8; YK.freeze = true;
  setTimeout(() => {
    sc.classList.add('hide'); b.textContent = old; sc.dataset.yk = ''; YK.freeze = false;
    P.hp = Math.max(1, P.hp - P.maxHp * .35); msg('Puh… du bist mit dem Schrecken davongekommen. (−35 % Leben)'); if (after) after();
  }, 2600);
}
function ykAsk(title, text, opts) {
  YK.ask = [title, text, opts]; YK.freeze = true; $('liftT').textContent = title;
  $('liftB').innerHTML = `<p class="ykq">${text}</p><div class="lfloors">${opts.map((o, i) => `<button class="opt" data-yka="${i}">${o[0]}</button>`).join('')}</div>`;
  $('liftB').querySelectorAll('[data-yka]').forEach(x => x.onclick = () => { YK.ask = null; $('lift').classList.remove('ykm'); closeUI(); YK.freeze = false; opts[+x.dataset.yka][1](); });
  $('lift').classList.add('ykm'); openUI('lift');
}
function ykBlocked() { return !!(HT || boss || BM || duel || P.dead > 0 || G.state !== 'play' || P.pboard || P.pick || YK.zone); }
function ykSpot(dist, behind) { // freier Platz in Blickrichtung (oder dahinter)
  const fx = -Math.sin(C.yaw), fz = -Math.cos(C.yaw);
  for (let k = 0; k < 40; k++) {
    const d = dist * (1 - (k / 40) * .6), a = (Math.random() - .5) * (1.1 + k * .08) + (behind ? Math.PI : 0), x = P.pos.x + (fx * Math.cos(a) - fz * Math.sin(a)) * d, z = P.pos.z + (fz * Math.cos(a) + fx * Math.sin(a)) * d, h = heightAt(x, z);
    if (h > .3 && !overlapsCollider(x, z, .4, .4, 2, h)) return new T.Vector3(x, groundAt(x, z), z);
  }
  return null;
}
function ykStart(id, force) {
  if (YK.cur || (!force && ykBlocked())) return false;
  if (id === 'kisaragi') return kisEnter();
  if (id === 'redroom') return redRoom();
  if (id === 'okiku') { if (!YK.okiku) return false; return okikuFollow(); }
  if (id === 'akamanto' || id === 'hanako') { const t = YK.toilets.slice().sort((a, b) => a.front.distanceTo(P.pos) - b.front.distanceTo(P.pos))[0]; if (t && force) { P.pos.copy(t.front).add(_v.set(Math.sin(t.yaw) * 3, .3, Math.cos(t.yaw) * 3)); msg('🚻 Du stehst vor einer öffentlichen Toilette…'); } return true; }
  const behind = id === 'teketeke', pos = ykSpot(id === 'kuchisake' ? 22 : id === 'yuki' ? 30 : id === 'hachi' ? 38 : 40, behind); if (!pos) return false;
  let h, extra = [];
  if (id === 'kuchisake') {
    h = ykMesh({ f: 1, skin: '#f1dccb', hair: 'long', hairC: '#0b0b0b', outfit: 'robe', top: '#b8a688', bottom: '#a8967a' });
    const mask = new T.Mesh(new T.BoxGeometry(.17, .085, .04), new T.MeshStandardMaterial({ color: '#f4f4f0' })); mask.position.set(0, .05, .105); h.head.add(mask);
    const grin = new T.Mesh(new T.BoxGeometry(.2, .018, .03), new T.MeshBasicMaterial({ color: 0x120000 })); grin.position.set(0, .04, .108); grin.rotation.z = 0; grin.visible = false; h.head.add(grin);
    extra = { mask, grin };
    msg('😷 Eine Frau mit Mundschutz kommt langsam auf dich zu…', true);
  } else if (id === 'yuki') {
    h = ykMesh({ f: 1, skin: '#eef4fb', hair: 'long', hairC: '#0a0a12', outfit: 'robe', top: '#f4f8ff', bottom: '#e6eefa', eye: '#7ab8ff' });
    h.root.traverse(o => { if (o.material) { o.material = o.material.clone(); o.material.transparent = true; o.material.opacity = .78; o.material.emissive = new T.Color('#9fc8ff'); o.material.emissiveIntensity = .35; } });
    msg('❄️ „Komm zu mir… mir ist so kalt…“', true); sfx('wind');
  } else if (id === 'teketeke') {
    h = ykMesh({ f: 1, skin: '#d8c8bc', hair: 'long', hairC: '#0b0b0b', outfit: 'school', top: '#f2f2f2', bottom: '#2a2a3a', acc1: '#7a1a1a' });
    h.hL.visible = h.hR.visible = false;
    const blade = new PB().box('#5a4030', 0, -.3, 0, .04, .5, .04).box('#b8bcc4', .14, -.55, 0, .3, .05, .02, 0, 0, -.5).mesh(); h.eR.add(blade);
    msg('🦀 Hinter dir: „teke… teke… teke…“ – LAUF!', true);
  } else if (id === 'hachi') {
    h = ykMesh({ f: 1, skin: '#efe6de', hair: 'long', hairC: '#111', outfit: 'dress', top: '#fbfbf8', bottom: '#fbfbf8' }, 1.45);
    const hat = new PB().cyl('#fbfbf8', 0, .2, 0, .32, .02).cyl('#fbfbf8', 0, .27, 0, .15, .14).mesh(); h.head.add(hat);
    msg('👒 „Po… po… po… po…“ – Lauf zu einem Tempel!', true); sfx('popo');
  } else return false;
  h.root.position.copy(pos); h.root.rotation.y = ykFace(pos, P.pos.x, P.pos.z);
  YK.cur = { id, h, extra, t: 0, st: 'come', meshes: [h.root], snd: 0 }; ykBook(id);
  return true;
}
function ykTick(dt) {
  if (G.state !== 'play') return;
  if (YK.ask && !G.ui) ykAsk(...YK.ask);
  kisTick(dt); okikuTick(dt);
  const c = YK.cur;
  if (!c) {
    YK.next -= dt; if (YK.next > 0 || ykBlocked() || G.ui) return;
    YK.next = 140 + Math.random() * 160;
    const n = ykNight(), cand = [], foot = !P.veh, near = places.some(p => Math.hypot(p.x - P.pos.x, p.z - P.pos.z) < (p.size || 60) + 40);
    if (n && foot && near) cand.push('kuchisake');
    if (effWeather() === 'schnee' || (n && coldHere())) cand.push('yuki', 'yuki');
    if (n && onRoad(P.pos.x, P.pos.z)) cand.push('teketeke');
    if (!n && foot && !near) cand.push('hachi');
    if (n && foot) cand.push('kisaragi');
    if (n) cand.push('redroom');
    if (n && YK.okiku && YK.okiku.seen && !YK.carry) cand.push('okiku');
    if (cand.length && Math.random() < .6) ykStart(pick(cand));
    return;
  }
  if (c.dom) return;
  c.t += dt; const h = c.h, r = h.root.position, dx = P.pos.x - r.x, dz = P.pos.z - r.z, dist = Math.hypot(dx, dz);
  const walk = (sp, anim = true) => { if (dist > .1) { r.x += dx / dist * sp * dt; r.z += dz / dist * sp * dt; r.y = groundAt(r.x, r.z); } h.root.rotation.y = Math.atan2(dx, dz); if (anim) animH(h, dt, { speed: sp }); };
  if (c.id === 'kuchisake') {
    if (c.st === 'come') { walk(1.7); if (dist < 2.4) { c.st = 'talk'; animH(h, dt, { speed: 0 }); ksAsk1(c); } else if (dist > 70) { msg('Die Frau mit dem Mundschutz ist verschwunden…'); ykRemove(); } }
    else if (c.st === 'chase') { walk(9.6); c.left -= dt; if (dist < 1.3) { const cc = c; ykRemove(); ykScare('Kuchisake-onna hat dich erwischt…', 'mouth'); } else if (c.left <= 0) { ykRemove(); ykWin('kuchisake', 'Du bist Kuchisake-onna entkommen!'); } }
    else animH(h, dt, { speed: 0 });
  } else if (c.id === 'yuki') {
    walk(1.1, false); animH(h, dt, { speed: 0 }); r.y = groundAt(r.x, r.z) + .25 + Math.sin(c.t * 2) * .12;
    h.sR.rotation.x = -1.4 + Math.sin(c.t * 3) * .4; // lockt mit der Hand
    const cl = c.cold || 0, d0 = c.d0 == null ? dist : c.d0; c.d0 = dist;
    c.cold = clamp(cl + (dist < 34 ? (dist < d0 - .01 ? .22 : dist < 16 ? .12 : .05) : -.08) * dt, 0, 1);
    $('frost').style.opacity = c.cold;
    if ((c.snd -= dt) <= 0) { c.snd = 4; sfx('wind'); }
    if (c.cold >= 1) { ykRemove(); ykScare('Yuki-onna hat dich erstarren lassen…', 'ice'); }
    else if (dist > 55) { ykRemove(); ykWin('yuki', 'Du bist der Schneefrau entkommen!'); }
    else if (c.t > 70) { ykRemove(); msg('Der Schneesturm verschluckt die Schneefrau…'); }
  } else if (c.id === 'teketeke') {
    if (dist > .1) { r.x += dx / dist * 10.4 * dt; r.z += dz / dist * 10.4 * dt; r.y = groundAt(r.x, r.z); } h.root.rotation.y = Math.atan2(dx, dz);
    animH(h, dt, { speed: 0 }); h.body.position.y = .16; h.body.rotation.x = 1.1; const w = Math.sin(c.t * 16);
    h.sL.rotation.x = -1.9 + w * .8; h.sR.rotation.x = -1.9 - w * .8; h.eL.rotation.x = -.3; h.eR.rotation.x = -.3; h.head.rotation.x = -.9;
    if ((c.snd -= dt) <= 0) { c.snd = .22; sfx('teke'); }
    const left = Math.max(0, 25 - c.t); if (((c.t * 2) | 0) !== c.lt) { c.lt = (c.t * 2) | 0; }
    if (dist < 1.5) { ykRemove(); if (P.veh) P.veh.speed = 0; ykScare('Teketeke hat dich eingeholt…', 'dark'); }
    else if (left <= 0) { ykRemove(); ykWin('teketeke', 'Teketeke ist im Dunkeln verschwunden – geschafft!'); }
  } else if (c.id === 'hachi') {
    walk(dist > 30 ? 5.6 : 4.4);
    if ((c.snd -= dt) <= 0) { c.snd = 2.2; sfx('popo'); }
    const safe = temples.some(t => t.front.distanceTo(P.pos) < 24);
    if (safe) { ykRemove(); ykWin('hachi', 'Der Tempel beschützt dich. Hachishakusama geht weg…'); }
    else if (dist < 1.9) { ykRemove(); ykScare('„Po… po… po…“ – Hachishakusama hat dich gefunden…', 'tall'); }
    else if (dist > 150 || c.t > 100) { ykRemove(); msg('Das „Po… po…“ ist verstummt.'); }
  }
}
function ykQuest() {
  const c = YK.cur; if (YK.zone === 'kis') return '🚉 Kisaragi-Bahnhof – folge den Gleisen zum Tunnel!';
  if (YK.carry) return '🎎 Bring die Okiku-Puppe zurück in ihren Tempel bei Sapporo!';
  if (!c) return null;
  if (c.id === 'teketeke') return '🦀 Teketeke! Halte durch: ' + Math.ceil(Math.max(0, 25 - c.t)) + ' s';
  if (c.id === 'yuki') return '❄️ Kälte: ' + Math.round((c.cold || 0) * 100) + ' % – lauf weg von der Schneefrau!';
  if (c.id === 'hachi') return '👒 Po… po… po… – lauf zu einem Tempel!';
  if (c.id === 'kuchisake') return c.st === 'chase' ? '😷 Lauf! Noch ' + Math.ceil(Math.max(0, c.left)) + ' s' : '😷 Eine Frau mit Mundschutz…';
  if (c.id === 'okiku') return '🎎 Hinter dir sitzt eine Puppe…';
  return null;
}
function ksAsk1(c) {
  ykAsk('😷 Die Frau mit dem Mundschutz', '„Sag mal… bin ich schön?“', [
    ['Ja, du bist schön', () => { c.extra.mask.visible = false; c.extra.grin.visible = true; sfx('thud'); C.shake = .3; setTimeout(() => ksAsk2(c), 700); }],
    ['Nein', () => { ykRemove(); ykScare('„NEIN?!“ – Kuchisake-onna ist wütend…', 'mouth'); }],
    ['Du siehst… ganz normal aus', () => { ykRemove(); ykWin('kuchisake', 'Sie ist verwirrt und verschwindet einfach!'); }],
  ]);
}
function ksAsk2(c) {
  if (YK.cur !== c) return;
  ykAsk('😷 Sie nimmt die Maske ab…', '„Und… <b>JETZT</b>? Bin ich jetzt schön?“', [
    ['Ja…', () => { c.st = 'chase'; c.left = 15; msg('😷 Sie rennt auf dich zu – LAUF 15 Sekunden!', true); sfx('scare'); }],
    ['Nein!', () => { ykRemove(); ykScare('Kuchisake-onna hat dich erwischt…', 'mouth'); }],
    ['Du siehst ganz normal aus', () => { ykRemove(); ykWin('kuchisake', 'Sie ist verwirrt und verschwindet einfach!'); }],
  ]);
}
/* --- Der Rote Raum: Pop-up, dessen ✕ wegläuft --- */
function redRoom() {
  const el = $('redroom'); if (!el.classList.contains('hide')) return false;
  YK.cur = { id: 'redroom', dom: true, meshes: [] }; ykBook('redroom');
  let n = 0, t0 = performance.now(), word = 0; const box = el.querySelector('.rrwin'), txt = el.querySelector('.rrtxt'), x = el.querySelector('.rrx');
  const W = ['Magst du den …?', 'Magst du den roten …?', 'Magst du den roten Raum?'];
  txt.textContent = W[0]; box.style.left = '50%'; box.style.top = '40%'; el.classList.remove('hide'); sfx('beep');
  const iv = setInterval(() => {
    if (YK.cur && YK.cur.id === 'redroom' && performance.now() - t0 > 13000) { clearInterval(iv); el.classList.add('hide'); YK.cur = null; ykWin('redroom', 'Das Fenster ist von selbst verschwunden. Gut, dass du nichts angeklickt hast!'); }
    else if (!YK.cur || YK.cur.id !== 'redroom') clearInterval(iv);
  }, 250);
  x.onclick = e => {
    e.stopPropagation(); n++; word = Math.min(2, word + 1); txt.textContent = W[word]; sfx('beep');
    box.style.left = (20 + Math.random() * 60) + '%'; box.style.top = (20 + Math.random() * 55) + '%';
    if (n >= 3) { clearInterval(iv); el.classList.add('hide'); YK.cur = null; ykScare('Der rote Raum…', 'red'); }
  };
  return true;
}
/* --- Öffentliche Toiletten: Aka Manto (Kabine 1/2) & Hanako-san (Kabine 3) --- */
function buildToilets() {
  for (const nm of ['Tokio', 'Osaka', 'Kyoto', 'Sapporo', 'Fukuoka', 'Nagoya', 'Sendai', 'Hiroshima']) {
    const pl = placeBy[nm]; if (!pl) continue; let spot = null;
    for (let r = (pl.size || 60) * .4; r < (pl.size || 60) + 50 && !spot; r += 5) for (let k = 0; k < 24; k++) {
      const a = k / 24 * TAU + 2.1, x = pl.x + Math.sin(a) * r, z = pl.z + Math.cos(a) * r, h = heightAt(x, z);
      if (h < .6 || onRoad(x, z) || onRoad(x + 6, z) || onRoad(x - 6, z) || onRoad(x, z + 6) || onRoad(x, z - 6) || overlapsCollider(x, z, 6, 5, 2, h)) continue;
      if (Math.abs(heightAt(x + 5, z + 5) - h) > 1.5 || Math.abs(heightAt(x - 5, z - 5) - h) > 1.5) continue;
      spot = { x, z, h, yaw: Math.atan2(pl.x - x, pl.z - z) }; break;
    }
    if (!spot) continue;
    const { x, z, h, yaw } = spot, b = new PB();
    b.box('#d8d2c4', 0, 1.5, 0, 7.4, 3, 3.6).box('#5a5a62', 0, 3.1, 0, 8, .25, 4.2).box('#8a8478', 0, .05, .3, 7.8, .1, 4.4);
    for (let i = 0; i < 3; i++) b.box(i === 2 ? '#8a2020' : '#3f6f8f', (i - 1) * 2.3, 1.15, 1.81, 1.6, 2.2, .06).box('#c8c8c8', (i - 1) * 2.3 + .55, 1.15, 1.86, .08, .08, .06).box('#f4f4f0', (i - 1) * 2.3, 2.45, 1.82, .5, .3, .04);
    b.box('#2050a0', -2.9, 2.75, 1.83, .9, .35, .03).box('#c02030', 2.9, 2.75, 1.83, .9, .35, .03);
    const m = b.mesh(); m.position.set(x, h - .05, z); m.rotation.y = yaw; scene.add(m);
    const lab = makeLabel('🚻 WC', 2, { color: '#dfe8ff' }); lab.position.set(x, h + 4.2, z); scene.add(lab);
    const lamp = new T.Mesh(GEO.sphL, new T.MeshBasicMaterial({ color: 0xfff2c0 })); lamp.scale.setScalar(.14); lamp.position.set(x + Math.sin(yaw) * 2.1, h + 2.9, z + Math.cos(yaw) * 2.1); scene.add(lamp);
    const c = Math.cos(yaw), s2 = Math.sin(yaw);
    addCollider({ x, z, hw: Math.abs(3.8 * c) + Math.abs(1.9 * s2), hd: Math.abs(3.8 * s2) + Math.abs(1.9 * c), top: h + 3.2 });
    const doors = [0, 1, 2].map(i => { const lx = (i - 1) * 2.3, lz = 2.6; return new T.Vector3(x + lx * c + lz * s2, h, z - lx * s2 + lz * c); });
    YK.toilets.push({ name: 'WC ' + nm, x, z, yaw, front: doors[1], doors, knock: 0, h });
  }
}
function toiletInteract(consider) {
  for (const t of YK.toilets) {
    if (Math.abs(t.front.x - P.pos.x) > 12 || Math.abs(t.front.z - P.pos.z) > 12) continue;
    t.doors.forEach((d, i) => consider(d, 1.4, i === 2 ? `✊ An Kabine 3 klopfen (${t.knock}/3)` : `🚪 Kabine ${i + 1} benutzen`, () => i === 2 ? hanakoKnock(t) : akaManto(t, i)));
  }
}
function akaManto(t, i) {
  if (YK.cur) return; sfx('door');
  if (Math.random() > (ykNight() ? .5 : .2)) { msg(pick(['Nur eine ganz normale Toilette… 🧻', 'Alles sauber. Puh.', 'Hier ist niemand… oder?'])); return; }
  ykBook('akamanto'); sfx('thud'); C.shake = .25;
  const fig = ykMesh({ f: 0, skin: '#e8ddd4', hair: 'long', hairC: '#111', outfit: 'robe', top: '#8a0f14', bottom: '#6a0a10', extras: ['hood', 'cape'] });
  const d = t.doors[i]; fig.root.position.set(d.x - Math.sin(t.yaw) * .6, t.h, d.z - Math.cos(t.yaw) * .6); fig.root.rotation.y = t.yaw; animH(fig, .016, { speed: 0 }); fig.root.visible = false;
  YK.cur = { id: 'akamanto', dom: true, meshes: [fig.root] };
  ykAsk('🧻 Eine Stimme aus der Kabine…', '„Willst du <b style="color:#ff5a5a">rotes</b> Papier… oder <b style="color:#6aa8ff">blaues</b> Papier?“', [
    ['🟥 Rotes Papier', () => { fig.root.visible = true; setTimeout(() => { ykRemove(); ykScare('Aka Manto – der rote Umhang…', 'red'); }, 600); }],
    ['🟦 Blaues Papier', () => { fig.root.visible = true; setTimeout(() => { ykRemove(); ykScare('Aka Manto – dir wird eiskalt…', 'ice'); }, 600); }],
    ['Ich will gar kein Papier, danke!', () => { ykRemove(); ykWin('akamanto', 'Die Stimme ist verstummt. Richtige Antwort!'); }],
  ]);
}
function hanakoKnock(t) {
  if (YK.cur) return; t.knock++; sfx('thud');
  if (t.knock < 3) { msg('✊ Klopf… (' + t.knock + '/3)'); return; }
  t.knock = 0;
  ykAsk('🚪 Kabine 3', 'Du klopfst dreimal: „Hanako-san… bist du da?“', [
    ['Warten…', () => {
      if (!ykNight() && Math.random() < .5) { msg('…Keine Antwort. Vielleicht nur nachts?'); return; }
      ykBook('hanako'); sfx('giggle');
      const g = ykMesh({ f: 1, skin: '#f1d6c4', hair: 'bob', hairC: '#0b0b0b', outfit: 'school', top: '#ffffff', bottom: '#b01822', acc1: '#b01822' }, .82);
      const d = t.doors[2]; g.root.position.set(d.x - Math.sin(t.yaw) * .9, t.h, d.z - Math.cos(t.yaw) * .9); g.root.rotation.y = t.yaw; animH(g, .016, { speed: 0 });
      YK.cur = { id: 'hanako', dom: true, meshes: [g.root] };
      setTimeout(() => ykAsk('🚪 „…Ja. Ich bin hier.“', 'Die Tür geht knarrend auf. Ein Mädchen mit rotem Rock schaut dich an: „Willst du mit mir spielen?“', [
        ['Ja, klar!', () => { ykRemove(); ykScare('Hanako-san zieht dich in die Kabine…', 'dark', () => { P.pos.set(t.x + Math.sin(t.yaw) * 8, t.h + .3, t.z + Math.cos(t.yaw) * 8); }); }],
        ['Nein, danke. Tschüss, Hanako-san!', () => { ykRemove(); sfx('door'); ykWin('hanako', 'Hanako-san kichert und schließt die Tür. Auf dem Boden liegen Münzen…'); }],
      ]), 900);
    }],
    ['Lieber weggehen', () => msg('Gute Idee…')],
  ]);
}
/* --- Kisaragi-Bahnhof (hinter der Weltgrenze) --- */
const KIS = { x: HALF + 2600, z: HALF + 1700, y: 60 };
function buildKisaragi() {
  const K = KIS, b = new PB(), r = mulberry(2525);
  b.box('#5a5650', 0, -.5, 0, 46, 1, 7).box('#d8c040', 0, .01, -3.2, 46, .02, .2); // Bahnsteig
  for (let i = -2; i <= 2; i++) b.box('#3a3632', i * 9, 2, 2.6, .3, 4, .3);
  b.box('#4a4440', 0, 4.1, 1.2, 47, .2, 4.4);
  b.box('#f2f0ea', 0, 2.6, -1.2, 5.6, 1.4, .12).box('#1a1a1a', 0, 2.6, -1.25, 5.3, 1.1, .05).box('#3a3632', -2.2, 1, -1.2, .12, 2.6, .12).box('#3a3632', 2.2, 1, -1.2, .12, 2.6, .12);
  b.box('#3a3632', 15, .6, 1.5, 2.2, .1, .6).box('#3a3632', -15, .6, 1.5, 2.2, .1, .6); // Bänke
  // Gleise Richtung Tunnel (+x)
  b.box('#2a2622', -15, -1.3, -6.2, 370, .4, 5.2);
  for (const s of [-.75, .75]) b.box('#8a8a90', -15, -1, -6.2 + s, 370, .14, .1);
  for (let i = 0; i < 184; i++) b.box('#3a2a1e', -200 + i * 2, -1.08, -6.2, .3, .1, 2.4);
  b.box('#f2f0ea', -8, 2.2, -1.25, 3.4, 1.9, .1).box('#3a3632', -8, .6, -1.25, .1, 1.3, .1); // Fahrplan
  for (let i = 0; i < 6; i++) b.box(i === 3 ? '#c02020' : '#6a6a6a', -8, 2.85 - i * .26, -1.31, 2.8, .07, .02);
  // Tunnel am Ende
  b.box('#2a2a2e', 166, 3, -6.2, 4, 10, 14).box('#050505', 164, 1.8, -6.2, .2, 5.6, 5);
  for (let i = 0; i < 9; i++) { const lx = 20 + i * 16; b.cyl('#2a2a2a', lx, 1, -9.4, .07, 4); }
  const m = b.mesh(); m.position.set(K.x, K.y, K.z); scene.add(m);
  const sign = makeLabel('きさらぎ駅 · Kisaragi', 2.4, { color: '#111', bg: 'rgba(240,238,230,.95)', stroke: null }); sign.position.set(K.x, K.y + 2.7, K.z - 1.4); scene.add(sign);
  const tun = makeLabel('伊佐貫 Tunnel', 2.2, { color: '#ffd0c0', bg: 'rgba(40,10,10,.85)', stroke: null }); tun.position.set(K.x + 163.8, K.y + 6.2, K.z - 6.2); scene.add(tun);
  const lm = new T.MeshBasicMaterial({ color: 0xff5a3a }); YK.kisLamps = [];
  for (let i = 0; i < 9; i++) { const l = new T.Mesh(GEO.sphL, lm); l.scale.setScalar(.22); l.position.set(K.x + 20 + i * 16, K.y + 3.1, K.z - 9.4); scene.add(l); YK.kisLamps.push(l); }
  const exitL = new T.Mesh(new T.CircleGeometry(2, 24), new T.MeshBasicMaterial({ color: 0xfff6d8, side: T.DoubleSide })); exitL.position.set(K.x + 163.85, K.y + 1.4, K.z - 6.2); exitL.rotation.y = Math.PI / 2; scene.add(exitL);
  addCollider({ x: K.x, z: K.z, hw: 23, hd: 3.5, top: K.y, bot: K.y - 2 });
  addCollider({ x: K.x + 70, z: K.z - 6.2, hw: 95, hd: 2.6, top: K.y - 1.05, bot: K.y - 3 });
  const tt = makeLabel('Fahrplan: ——  ——  ——  ??:??  ——', 1, { color: '#222', bg: 'rgba(242,240,234,.95)', stroke: null }); tt.scale.multiplyScalar(.5); tt.position.set(K.x - 8, K.y + 3.35, K.z - 1.4); scene.add(tt);
  YK.train = buildGhostTrain();
  addCollider({ x: K.x, z: K.z + 3.7, hw: 23, hd: .2, top: K.y + 4, bot: K.y - 2 });
  addCollider({ x: K.x + 70, z: K.z - 9.1, hw: 95, hd: .2, top: K.y + 4, bot: K.y - 3 });
  addCollider({ x: K.x - 23.2, z: K.z - 2, hw: .2, hd: 7.5, top: K.y + 4, bot: K.y - 3 });
  // Der Stationsvorsteher (bewegt sich nie – dreht nur den Kopf)
  const st = ykMesh({ f: 0, skin: '#cfc4ba', hair: 'swept', hairC: '#222', outfit: 'suit', top: '#1a2030', bottom: '#1a2030', acc1: '#a02020' });
  st.root.position.set(K.x + 20, K.y, K.z + 1.5); st.root.rotation.y = -Math.PI / 2; animH(st, .016, { speed: 0 }); YK.kisMan = st;
}
// Der Geisterzug: ein alter Nahverkehrszug, innen beleuchtet
function buildGhostTrain() {
  const g = new T.Group(), b = new PB(), L = 18, Wd = 3.6, wz = Wd / 2, doorsX = [-4.5, 4.5];
  b.box('#4a4038', 0, -.05, 0, L, .1, Wd).box('#1e1c1a', 0, -.55, 0, L - 1, .9, Wd - .4).box('#8a8a8a', 0, 2.66, 0, L, .12, Wd).box('#6a6a6a', 0, 2.8, 0, L - 2, .2, Wd - 1);
  for (const sx of [-1, 1]) for (const wx of [-6.5, -5.3, 5.3, 6.5]) b.cyl('#2a2a2a', wx, -.65, sx * 1.2, .4, .2, Math.PI / 2);
  for (const ez of [-1, 1]) b.box('#d8d0b0', ez * L / 2, 1.3, 0, .1, 2.6, Wd).box('#2f5a3a', ez * (L / 2 + .02), .75, 0, .06, .3, Wd).box('#fff2b0', ez * (L / 2 + .06), .55, 1.2, .05, .25, .4).box('#fff2b0', ez * (L / 2 + .06), .55, -1.2, .05, .25, .4);
  const seg = (z, x0, x1) => { const w = x1 - x0, cx = (x0 + x1) / 2; b.box('#d8d0b0', cx, .5, z, w, 1, .08).box('#2f5a3a', cx, .85, z * 1.01, w, .22, .06).box('#d8d0b0', cx, 2.37, z, w, .48, .08); for (let x = x0; x <= x1 + .01; x += 2.2) b.box('#c8c0a0', Math.min(x, x1 - .15), 1.55, z, .3, 1.15, .08); };
  seg(-wz, -L / 2, L / 2); seg(wz, -L / 2, -5.2); seg(wz, -3.8, 3.8); seg(wz, 5.2, L / 2);
  b.box('#7a2a2a', 0, .45, -1.5, 16, .12, .55).box('#7a2a2a', 0, .8, -1.72, 16, .6, .1);
  for (const [x0, x1] of [[-8.6, -5.4], [-3.6, 3.6], [5.4, 8.6]]) b.box('#7a2a2a', (x0 + x1) / 2, .45, 1.5, x1 - x0, .12, .55).box('#7a2a2a', (x0 + x1) / 2, .8, 1.72, x1 - x0, .6, .1);
  for (let x = -7.5; x <= 7.5; x += 1.5) for (const z of [-.7, .7]) b.box('#cfcfcf', x, 2.1, z, .03, .5, .03).box('#e8e8e8', x, 1.82, z, .16, .16, .03);
  b.box('#bcbcbc', 0, 2.25, -.7, L - 1, .04, .04).box('#bcbcbc', 0, 2.25, .7, L - 1, .04, .04);
  const body = b.mesh(); g.add(body);
  const glass = new T.Mesh(new T.BoxGeometry(L - .2, 1.15, Wd - .04), new T.MeshStandardMaterial({ color: '#101820', transparent: true, opacity: .35, roughness: .05, side: T.DoubleSide, depthWrite: false })); glass.position.y = 1.55; g.add(glass);
  const lm = new T.MeshBasicMaterial({ color: 0xfff4d6, toneMapped: false }); const lamps = [];
  for (let x = -6; x <= 6; x += 4) { const l = new T.Mesh(new T.BoxGeometry(2.2, .05, .3), lm); l.position.set(x, 2.58, 0); g.add(l); lamps.push(l); }
  const light = new T.PointLight(0xfff0cc, 1.4, 16, 1.6); light.position.set(0, 2.3, 0); g.add(light);
  const dm = new T.MeshStandardMaterial({ color: '#d8d0b0', roughness: .6 }), doors = [];
  for (const dx of doorsX) for (const sd of [-1, 1]) { const d = new T.Mesh(new T.BoxGeometry(.72, 2.1, .06), dm); d.position.set(dx + sd * .35, 1.05, wz); g.add(d); const w = new T.Mesh(new T.BoxGeometry(.4, .7, .07), new T.MeshStandardMaterial({ color: '#101820' })); w.position.set(0, .35, 0); d.add(w); doors.push({ m: d, x0: dx + sd * .35, sd }); }
  g.visible = false; scene.add(g);
  return { g, doors, light, lamps, x: 0, open: 0, st: 'off', cols: [] };
}
function trainCols(on) {
  const tr = YK.train, K = KIS, cz = K.z - 6.2;
  for (const c of tr.cols) removeCollider(c); tr.cols = [];
  if (!on) return;
  const add = c => { addCollider(c); tr.cols.push(c); };
  add({ x: K.x, z: cz + .45, hw: 9, hd: 2.25, top: K.y + .05, bot: K.y - 1 }); // Boden + Brücke zum Bahnsteig
  add({ x: K.x, z: cz - 1.8, hw: 9, hd: .1, top: K.y + 2.7, bot: K.y });
  for (const ex of [-9, 9]) add({ x: K.x + ex, z: cz, hw: .1, hd: 1.8, top: K.y + 2.7, bot: K.y });
  for (const [x0, x1] of [[-9, -5.2], [-3.8, 3.8], [5.2, 9]]) add({ x: K.x + (x0 + x1) / 2, z: cz + 1.8, hw: (x1 - x0) / 2, hd: .1, top: K.y + 2.7, bot: K.y });
}
function trainPlace() { const tr = YK.train; tr.g.position.set(KIS.x + tr.x, KIS.y + .05, KIS.z - 6.2); for (const d of tr.doors) d.m.position.x = d.x0 + d.sd * tr.open * .68; }
function kisEnter() {
  if (YK.zone) return false; if (!YK.kisMan) buildKisaragi();
  if (P.veh) exitVehicle();
  YK.zone = 'kis'; YK.kis = { back: P.pos.clone(), mode: C.mode, t: 0, drum: 3 }; ykBook('kisaragi');
  const f = $('ykfade'); f.classList.add('on'); msg('😴 Du wirst plötzlich ganz müde…', true);
  setTimeout(() => {
    const tr = YK.train; tr.x = -170; tr.open = 0; tr.st = 'ride'; tr.g.visible = true; trainPlace(); trainCols(false);
    YK.kis.ride = { t: 0, snd: 0 }; YK.freeze = true; C.mode = 'fps'; C.yaw = Math.PI; C.pitch = 0; P.face = 0; P.fly = false;
    f.classList.remove('on'); $('kisdisp').classList.remove('hide'); $('kisdisp').textContent = 'Nächster Halt: ……';
    msg('🚃 Du wachst in einem leeren Zug auf. Draußen ist alles dunkel…', true);
  }, 1400);
  return true;
}
function kisLeave(won) {
  const k = YK.kis; if (!k) return; const f = $('ykfade'); f.classList.add('on');
  setTimeout(() => { YK.zone = null; YK.kis = null; YK.freeze = false; C.mode = k.mode || C.mode; $('kisdisp').classList.add('hide'); if (YK.train) { YK.train.g.visible = false; YK.train.st = 'off'; trainCols(false); } P.pos.copy(k.back); P.pos.y = groundAt(P.pos.x, P.pos.z) + .3; P.vel.set(0, 0, 0); f.classList.remove('on'); if (won) ykWin('kisaragi', 'Du bist aus dem Tunnel gekommen – zurück in Japan!'); }, 1300);
}
function kisTick(dt) {
  const k = YK.kis; if (YK.zone !== 'kis' || !k) return;
  if (P.veh) exitVehicle(); P.fly = false; k.t += dt;
  const tr = YK.train, R = k.ride;
  if (R) { // Fahrt im Geisterzug
    R.t += dt; const D = 12, e = Math.min(1, R.t / D);
    tr.x = -170 * (1 - e) * (1 - e); trainPlace();
    P.pos.set(KIS.x + tr.x + .75, KIS.y + .1, KIS.z - 6.2 - .3); P.vel.set(0, 0, 0);
    tr.light.intensity = Math.random() < .04 ? .2 : 1.4; for (const l of tr.lamps) l.visible = tr.light.intensity > .5;
    $('kisdisp').textContent = R.t < 4 ? 'Nächster Halt: ……' : R.t < 8 ? 'Nächster Halt: ??? (nicht im Fahrplan)' : 'Nächster Halt: きさらぎ · Kisaragi';
    if ((R.snd -= dt) <= 0 && e < 1) { R.snd = .35 + e * .6; sfx('rumble'); C.shake = Math.max(C.shake, .05 * (1 - e)); }
    if (e >= 1) {
      tr.open = Math.min(1, tr.open + dt * 1.2); trainPlace();
      if (!R.chime) { R.chime = true; sfx('ding'); trainCols(true); }
      if (tr.open >= 1) { k.ride = null; YK.freeze = false; tr.st = 'wait'; tr.wt = 0; $('kisdisp').textContent = 'Kisaragi · きさらぎ'; msg('🚉 „Kisaragi“… Diesen Bahnhof gibt es in keinem Fahrplan! Steig aus und folge den Gleisen zum Tunnel.', true); }
    }
    return;
  }
  if (tr && tr.st === 'wait') { // abfahren, sobald man ausgestiegen ist
    const out = P.pos.z > KIS.z - 3.9; tr.wt = out ? tr.wt + dt : 0;
    if (!out && k.t > 40 && !k.hint) { k.hint = true; msg('Der Zug fährt nicht weiter… steig aus!'); }
    if (tr.wt > 2.5) { tr.st = 'go'; tr.v = 0; sfx('door'); }
  } else if (tr && tr.st === 'go') {
    if (tr.open > 0) { tr.open = Math.max(0, tr.open - dt * 1.3); if (!tr.open) trainCols(false); }
    else { tr.v = Math.min(14, tr.v + dt * 2); tr.x += tr.v * dt; if ((tr.snd = (tr.snd || 0) - dt) <= 0) { tr.snd = .4; sfx('rumble'); } if (tr.x > 175) { tr.g.visible = false; tr.st = 'off'; $('kisdisp').classList.add('hide'); } }
    trainPlace(); tr.light.intensity = Math.random() < .05 ? .2 : 1.4;
  }
  if (P.pos.y < KIS.y - 6) { P.pos.set(KIS.x - 12, KIS.y + .1, KIS.z); P.vel.set(0, 0, 0); }
  if (P.pos.x > KIS.x + 163 && !k.out) { k.out = true; kisLeave(true); }
  if ((k.drum -= dt) <= 0) { k.drum = 5 + Math.random() * 6; sfx('taiko'); setTimeout(() => sfx('taiko'), 400); }
  const s = YK.kisMan; if (s) { const a = Math.atan2(P.pos.x - s.root.position.x, P.pos.z - s.root.position.z) - s.root.rotation.y; s.head.rotation.y = clamp(Math.atan2(Math.sin(a), Math.cos(a)), -1.4, 1.4); }
  for (const l of YK.kisLamps || []) l.visible = Math.random() > .02;
}
function kisLight() {
  sky.visible = false; sun.intensity = 0; if (rainObj) rainObj.visible = false; if (snowObj) snowObj.visible = false;
  FOGC.set(0x1a0606); scene.fog.color.set(0x1a0606); scene.background = FOGC; scene.fog.near = 4; scene.fog.far = 60; hemi.intensity = .35; flash.intensity = 0;
}
/* --- Okiku-Puppe im Tempel bei Sapporo --- */
function okikuDoll(sc = 1) {
  const d = ykMesh({ f: 1, skin: '#f6ebe2', hair: 'bob', hairC: '#080808', outfit: 'robe', top: '#b0283a', bottom: '#8a1a2a', acc1: '#e0b040' }, .34 * sc);
  const hair = new T.Mesh(new T.BoxGeometry(.26, 1, .06), new T.MeshStandardMaterial({ color: '#080808', roughness: .8 })); hair.position.set(0, -.08, -.1); d.head.add(hair); d.hair = hair;
  animH(d, .016, { speed: 0 }); return d;
}
function okikuHairLen() { const o = S.okikuHair || (S.okikuHair = { cm: 25, t: Date.now() }); const days = (Date.now() - o.t) / 864e5; return Math.min(80, o.cm + days * 2); }
function okikuSetHair(d) { const cm = okikuHairLen(), L = cm / 100 * 1.2; d.hair.scale.y = L; d.hair.position.y = .05 - L / 2; }
function buildOkiku() {
  const t = temples.filter(t => t.kind !== 'owned').sort((a, b) => Math.hypot(a.x - (placeBy.Sapporo || a).x, a.z - (placeBy.Sapporo || a).z) - Math.hypot(b.x - (placeBy.Sapporo || b).x, b.z - (placeBy.Sapporo || b).z))[0]; if (!t) return;
  let x = t.front.x, z = t.front.z;
  for (const d of [-5, 5, -7, 7, -9, 9]) { const px = t.front.x + Math.cos(t.yaw) * d, pz = t.front.z - Math.sin(t.yaw) * d; if (!overlapsCollider(px, pz, .7, .7, 1, heightAt(px, pz)) && !onRoad(px, pz)) { x = px; z = pz; break; } }
  const h = groundAt(x, z);
  const b = new PB().box('#4a2a18', 0, .5, 0, 1, 1, .8).box('#6a3a20', 0, 1.02, 0, 1.1, .06, .9).box('#3a2010', 0, 2.08, 0, 1.1, .08, .9);
  for (const [sx, sz] of [[-.52, -.42], [.52, -.42], [-.52, .42], [.52, .42]]) b.box('#3a2010', sx, 1.55, sz, .05, 1, .05);
  const m = b.mesh(); m.position.set(x, h, z); m.rotation.y = t.yaw; scene.add(m);
  const gl = new T.Mesh(new T.BoxGeometry(1, 1, .8), new T.MeshStandardMaterial({ color: '#cfe6ff', transparent: true, opacity: .18, roughness: .05 })); gl.position.set(x, h + 1.55, z); gl.rotation.y = t.yaw; scene.add(gl);
  const d = okikuDoll(); d.root.position.set(x, h + 1.06, z); d.root.rotation.y = t.yaw; okikuSetHair(d);
  const lab = makeLabel('🎎 Okiku', 1.6, { color: '#ffd8e0' }); lab.position.set(x, h + 2.7, z); scene.add(lab);
  addCollider({ x, z, hw: .6, hd: .6, top: h + 2.1 });
  YK.okiku = { t, d, home: new T.Vector3(x, h, z), seen: !!(S.yokai && S.yokai.okiku), yaw: t.yaw };
}
function okikuInteract(consider) {
  const o = YK.okiku; if (!o) return;
  if (YK.carry) { consider(o.home, 4, '🎎 Okiku zurückstellen', () => { YK.carry = false; o.d.root.visible = true; scene.remove(YK.carryDoll.root); YK.carryDoll = null; ykWin('okiku', 'Okiku sitzt wieder in ihrem Kasten. Sie wirkt… zufrieden.'); }); }
  else if (o.d.root.visible) consider(o.home, 4, '🎎 Okiku-Puppe ansehen', () => {
    const cm = Math.round(okikuHairLen()), first = !o.seen; o.seen = true; ykBook('okiku'); okikuSetHair(o.d); sfx('door');
    msg(first ? `🎎 Eine alte Puppe. Ihre Haare sind ${cm} cm lang… Man sagt, sie wachsen immer weiter.` : `🎎 Okikus Haare sind jetzt ${cm} cm lang… sind sie gewachsen?`, true); save();
  });
  const f = YK.cur && YK.cur.id === 'okiku' && YK.cur.doll; if (f) consider(f.root.position, 2.4, '🎎 Puppe aufheben', () => { YK.carry = true; YK.carryDoll = f; YK.cur.meshes = []; YK.cur = null; msg('🎎 Du hast Okiku aufgehoben. Bring sie zurück in den Tempel bei Sapporo!', true); });
}
function okikuFollow() {
  const o = YK.okiku; if (!o || YK.carry) return false; const p = ykSpot(3.5, true) || ykSpot(5, true) || ykSpot(2.5, false) || new T.Vector3(P.pos.x + Math.sin(C.yaw) * 3, groundAt(P.pos.x, P.pos.z), P.pos.z + Math.cos(C.yaw) * 3);
  const d = okikuDoll(); d.root.position.copy(p); d.root.rotation.y = ykFace(p, P.pos.x, P.pos.z); okikuSetHair(d); o.d.root.visible = false;
  YK.cur = { id: 'okiku', dom: true, doll: d, meshes: [d.root], t: 0 }; ykBook('okiku'); sfx('giggle'); msg('🎎 Hinter dir… kleine Schritte. Dreh dich um.', true); return true;
}
function okikuTick(dt) {
  const o = YK.okiku; if (!o) return;
  if (YK.carry && YK.carryDoll) { const d = YK.carryDoll.root; d.position.copy(handOrigin()).add(_v.set(0, -.55, 0)); d.rotation.y = P.face; }
  const c = YK.cur; if (c && c.id === 'okiku') { c.t += dt; c.doll.head.rotation.y = Math.atan2(P.pos.x - c.doll.root.position.x, P.pos.z - c.doll.root.position.z) - c.doll.root.rotation.y; if (c.t > 60) { ykRemove(); o.d.root.visible = true; msg('🎎 Die Puppe ist weg… zurück im Tempel?'); } }
  if (o.d.root.visible && ykNight()) { const a = Math.atan2(P.pos.x - o.home.x, P.pos.z - o.home.z) - o.yaw; o.d.head.rotation.y = clamp(Math.atan2(Math.sin(a), Math.cos(a)), -1.2, 1.2); }
}
function buildYokai() { buildToilets(); buildOkiku(); }
/* --- Handy-App: Yōkai-Buch --- */
function renderYokaiBook() {
  const b = S.yokai || {}, n = Object.keys(YOKAI).filter(k => b[k]).length;
  return phoneHead('👻 Yōkai-Buch') + `<p class="pnote">Japanische Mythen tauchen manchmal auf – meistens nachts. Gefunden: <b>${n}/${Object.keys(YOKAI).length}</b></p>` +
    `<div class="scard"><div class="t">🗡️ Belohnung: Yōkai-Klinge</div><p>${S.yokaiPrize ? '✅ Du hast sie! Geisterhaft leuchtendes Katana, stiehlt Leben. Ausrüsten im Tempel-Shop unter Katanas.' : 'Finde alle 9 Mythen und du bekommst ein geheimes Katana + ¥6.666.'}</p></div>` +
    Object.entries(YOKAI).map(([k, y]) => { const e = b[k]; return `<div class="scard"><div class="t">${e ? y.icon : '❔'} ${e ? y.name : '???'}</div><p><b>Wo:</b> ${y.where}</p>${e ? `<p>${y.info}</p><p>💡 ${y.tip}</p><p class="pnote">Begegnet: ${e.seen}× · Überlebt: ${e.won}×</p>` : '<p class="pnote">Noch nicht begegnet…</p>'}${G.user && G.user.admin ? `<button class="opt" data-ykgo="${k}">👻 Jetzt erscheinen lassen (Admin)</button>` : ''}</div>`; }).join('');
}
function wireYokaiBook(root) { root.querySelectorAll('[data-ykgo]').forEach(x => x.onclick = () => { closeUI(); if (YK.cur) ykRemove(); setTimeout(() => { if (!ykStart(x.dataset.ykgo, true)) msg('Hier geht das gerade nicht – versuch es woanders.'); }, 300); }); }

/* ---------- Kleine Inseln rund um Japan ---------- */
function iSpot(is, ang, frac) { const x = is.x + Math.sin(ang) * is.r * frac, z = is.z + Math.cos(ang) * is.r * frac; return { x, z, h: heightAt(x, z) }; }
function palm(b, x, h, z, s = 1, lean = 0) {
  const c = Math.cos(lean), sn = Math.sin(lean);
  for (let k = 0; k < 5; k++) b.cyl('#8a6a42', x + c * k * .16 * s, h + (k * 1.1 + .55) * s, z + sn * k * .16 * s, .2 * s, 1.15 * s, 0, 0, 0);
  const tx = x + c * .8 * s, ty = h + 5.7 * s, tz = z + sn * .8 * s;
  b.sph('#6a4a2a', tx, ty - .2 * s, tz, .45 * s);
  for (let a = 0; a < 7; a++) { const an = a / 7 * TAU; b.box(a % 2 ? '#3f8f3a' : '#4fa040', tx + Math.cos(an) * 1.3 * s, ty - .35 * s, tz + Math.sin(an) * 1.3 * s, 2.8 * s, .08, .7 * s, -an, 0, -.35); }
}
function chestAt(b, x, h, z, yaw) {
  b.box('#6a3a1a', x, h + .35, z, 1.4, .7, .9, yaw).box('#8a5a2a', x, h + .8, z, 1.45, .25, .95, yaw).box('#e0b030', x, h + .55, z, 1.46, .08, .1, yaw).box('#e0b030', x, h + .55, z, .2, .3, .96, yaw);
  for (let i = 0; i < 6; i++) b.cyl('#f5c24c', x + Math.cos(i) * 1.1, h + .05, z + Math.sin(i) * 1.1, .18, .06);
}
/* ---------- Palmeninsel: großer Palmenwald, Apartments und Villen zum Kaufen, Stege, Strand ---------- */
const villas = [], islPorts = [];
function buildParadise(is, b, col, R) {
  const occ = []; // belegte Flächen, damit Palmen nicht in Häusern wachsen
  const free = (x, z, r) => occ.every(o => Math.hypot(o[0] - x, o[1] - z) > o[2] + r);
  const Lw = (o, lx, lz) => [o.x + lx * Math.cos(o.yaw) + lz * Math.sin(o.yaw), o.z - lx * Math.sin(o.yaw) + lz * Math.cos(o.yaw)];
  const jetty = (o, lz0, w = 2.2) => { // Holzsteg bis ins Wasser
    let len = 0; for (let L = lz0; L < lz0 + 70; L += 2) { const [x, z] = Lw(o, 0, L); len = L - lz0; if (heightAt(x, z) < -1.2 && L - lz0 > 10) break; }
    for (let L = 0; L <= len + 8; L += 2) { const [x, z] = Lw(o, 0, lz0 + L); b.box('#a7825a', x, 1.75, z, w, .16, 2.05, o.yaw); if (L % 4 === 0) for (const sd of [-1, 1]) { const [px, pz] = Lw(o, sd * (w / 2 - .1), lz0 + L); b.cyl('#6a4c30', px, .4, pz, .13, 3.2); } }
    const [ex, ez] = Lw(o, 2.6, lz0 + len + 6); // Boot am Steg
    b.box('#f4f4f4', ex, 1.05, ez, 2, .9, 6, o.yaw).box('#1f4e9c', ex, .7, ez, 2.05, .35, 6.05, o.yaw).box('#cfe6f2', ex, 1.8, ez, 1.6, .7, 1.6, o.yaw);
    return len;
  };
  // Villen am Südstrand, jede mit Pool und eigenem Steg
  const VNAMES = ['Villa Coral', 'Villa Lagune', 'Villa Sonnenuntergang', 'Villa Perle', 'Villa Brise', 'Villa Paradies', 'Villa Azur'];
  const VPRICE = [90000, 105000, 120000, 135000, 150000, 175000, 220000];
  const WOOD = ['#a0714a', '#8a5a3a', '#c09060', '#6a4a32'];
  for (let i = 0; i < 7; i++) {
    const ang = -.95 + i * .32, base = iSpot(is, ang, .7); if (base.h < 1.6) continue;
    const o = { x: base.x, z: base.z, yaw: ang }, hb = Math.max(base.h, 2.2), big = i === 6;
    const at = (lx, lz) => Lw(o, lx, lz), put = (c, lx, y, lz, w, h, d) => { const [x, z] = at(lx, lz); b.box(c, x, y, z, w, h, d, o.yaw); };
    put('#e9e3d6', 0, hb - .3, 0, big ? 20 : 17, 1.4, 17);
    put('#f6f4ef', 0, hb + 2.1, -2, big ? 14 : 12, 3.4, 9);
    put('#8fc8e0', 0, hb + 2, 2.56, big ? 13 : 11, 2.6, .12);
    put(WOOD[i % 4], -4.2, hb + 5.3, -2.5, 4, 3, 7.4);
    put('#f6f4ef', 1.8, hb + 5.3, -2.5, 6.6, 3, 7.4);
    put('#8fc8e0', 1.8, hb + 5.2, 1.3, 6.4, 2.2, .12);
    put('#3a3a40', 0, hb + 3.95, -1.6, big ? 15 : 13, .3, 10.2); put('#3a3a40', -.6, hb + 6.95, -2.5, 11.6, .3, 8.4);
    put('#2aa8e0', -2.6, hb + .45, 5.4, 7, .12, 3.4); put('#d8d2c4', -2.6, hb + .38, 5.4, 7.8, .1, 4.2);
    for (const lx of [2.6, 4.2]) put('#f2f2f2', lx, hb + .6, 5.6, .9, .25, 2.2);
    { const [x, z] = at(4.2, 7.2); b.add(GEO.cone, '#ff6a5a', x, hb + 2.6, z, 1.6, .7, 1.6).cyl('#eeeeee', x, hb + 1.4, z, .06, 2.4); }
    for (const [lx, lz] of [[-7.5, -6], [7.6, 3], [-7.2, 6.5]]) { const [x, z] = at(lx, lz); palm(b, x, heightAt(x, z) - .1, z, 1.1 + R() * .3, R() * TAU); }
    const [cx, cz] = at(0, -2); col(cx, cz, 4.6, 4.6, hb + 7.2); occ.push([base.x, base.z, 14]);
    jetty(o, 8.6);
    const [ix, iz] = at(0, 7.4);
    villas.push({ id: 'villa' + i, kind: 'villa', name: VNAMES[i], price: VPRICE[i], rent: 120 + i * 25, pos: new T.Vector3(ix, hb, iz), lab: null, owned: false, top: hb + 9 });
  }
  // Apartmenthäuser im Norden
  const ANAMES = ['Palm Residences A', 'Palm Residences B', 'Palm Residences C'];
  for (let i = 0; i < 3; i++) {
    const ang = Math.PI - .5 + i * .5, base = iSpot(is, ang, .42); if (base.h < 1.6) continue;
    const o = { x: base.x, z: base.z, yaw: ang }, hb = Math.max(base.h, 2.4), NF = 7 + i * 2, FH = 3.2, Ht = NF * FH;
    const at = (lx, lz) => Lw(o, lx, lz), put = (c, lx, y, lz, w, h, d) => { const [x, z] = at(lx, lz); b.box(c, x, y, z, w, h, d, o.yaw); };
    put('#f7f5f0', 0, hb + Ht / 2, 0, 18, Ht, 12);
    for (let f = 0; f < NF; f++) { const y = hb + f * FH; put('#7fb8d4', 0, y + 1.7, 6.04, 16.4, 1.7, .1); if (f) { put('#ffffff', 0, y + .1, 7, 18.4, .22, 2.2); put('#a8d8ea', 0, y + .65, 8.05, 18.4, .9, .06); } for (const sd of [-1, 1]) put('#7fb8d4', sd * 9.04, y + 1.7, 0, .1, 1.6, 9); }
    put('#d9d4c8', 0, hb + Ht + .3, 0, 18.6, .6, 12.6); put('#2aa8e0', -3, hb + Ht + .7, 0, 8, .15, 6); put('#e0b030', 0, hb + 3.6, 7.6, 6, .3, 3.6);
    { const [x, z] = at(5.5, 0); palm(b, x, hb + Ht + .5, z, .7, 0); }
    const [cx, cz] = at(0, 0); col(cx, cz, 8.2, 8.2, hb + Ht + 1); occ.push([base.x, base.z, 16]);
    const [ix, iz] = at(0, 11.5);
    villas.push({ id: 'apt' + i, kind: 'apt', name: ANAMES[i], price: 50000 + i * 12000, rent: 70 + i * 20, pos: new T.Vector3(ix, hb, iz), lab: null, owned: false, top: hb + Ht + 4 });
  }
  // langer öffentlicher Steg im Osten + Insel-Flughafen (Hubschrauber-Platz) im Westen
  { const e = iSpot(is, Math.PI / 2, .78); jetty({ x: e.x, z: e.z, yaw: Math.PI / 2 }, 0, 3); occ.push([e.x, e.z, 6]); }
  const hp = iSpot(is, -Math.PI / 2, .5); b.cyl('#4a4a50', hp.x, hp.h + .1, hp.z, 9, .3).cyl('#f2f2f2', hp.x, hp.h + .27, hp.z, 6.5, .05).cyl('#4a4a50', hp.x, hp.h + .29, hp.z, 6, .05);
  b.box('#f2f2f2', hp.x - 1.6, hp.h + .31, hp.z, .7, .04, 5).box('#f2f2f2', hp.x + 1.6, hp.h + .31, hp.z, .7, .04, 5).box('#f2f2f2', hp.x, hp.h + .31, hp.z, 3.2, .04, .7);
  b.box('#f6f4ef', hp.x, hp.h + 1.5, hp.z - 12, 6, 3, 3.6).box('#1f6fd0', hp.x, hp.h + 3.2, hp.z - 12, 6.4, .4, 4).box('#8fc8e0', hp.x, hp.h + 1.6, hp.z - 10.15, 4, 1.6, .1);
  col(hp.x, hp.z - 12, 3, 1.8, hp.h + 3.3); occ.push([hp.x, hp.z, 12], [hp.x, hp.z - 12, 6]);
  islPorts.push({ is, name: 'Insel-Flughafen Palmeninsel', pos: new T.Vector3(hp.x, hp.h, hp.z - 9.3) });
  // Strand: Sonnenschirme, Liegen, Beachvolleyball
  for (let i = 0; i < 26; i++) { const a = R() * TAU, p = iSpot(is, a, .82 + R() * .06); if (p.h < 1.3 || p.h > 3 || !free(p.x, p.z, 3)) continue;
    b.cyl('#eeeeee', p.x, p.h + 1.2, p.z, .05, 2.4).add(GEO.cone, pick(['#ff5a5a', '#ffd23f', '#3d8bff', '#3dd68c', '#ff8ad8'], R), p.x, p.h + 2.5, p.z, 1.5, .6, 1.5).box('#ffffff', p.x + 1.2, p.h + .3, p.z, .8, .2, 2, a); occ.push([p.x, p.z, 3]); }
  { const v = iSpot(is, 2.2, .8); if (v.h > 1) { for (const sd of [-1, 1]) b.cyl('#dddddd', v.x + sd * 4, v.h + 1.2, v.z, .07, 2.4); b.box('#ffffff', v.x, v.h + 2.1, v.z, 8, .8, .04); occ.push([v.x, v.z, 6]); } }
  // großer Palmenwald
  let n = 0; for (let k = 0; k < 2600 && n < 330; k++) { const a = R() * TAU, f = Math.sqrt(R()) * .86, p = iSpot(is, a, f); if (p.h < 1.5 || !free(p.x, p.z, 2.2)) continue; palm(b, p.x, p.h - .15, p.z, .9 + R() * .55, R() * TAU); occ.push([p.x, p.z, f < .7 ? 2.6 : 4.5]); n++; }
  return iSpot(is, 0, 0);
}
function villaLabel(v) {
  if (v.lab) scene.remove(v.lab);
  v.lab = makeLabel(v.owned ? (v.kind === 'apt' ? 'Dein Apartment: ' : 'Deine ') + v.name : v.name + '  ¥' + v.price.toLocaleString('de-DE'), 2, v.owned ? { color: '#ffd23f', bg: 'rgba(20,14,26,.85)', stroke: null } : { color: '#fff', bg: 'rgba(31,140,120,.9)', stroke: null });
  v.lab.position.copy(v.pos).setY(v.pos.y + 4.2); scene.add(v.lab);
}
function ownVilla(v, fx) {
  v.owned = true; S.villas = S.villas || []; if (!S.villas.includes(v.id)) S.villas.push(v.id); villaLabel(v);
  if (fx) { particles.emit(v.pos.clone().setY(v.pos.y + 3), 140, '#ffd23f', { speed: 12, size: 2, life: 1.2, up: 4 }); msg('🌴 ' + v.name + ' gehört jetzt dir! Sie bringt dir Miete – und hier kannst du dich ausruhen.', true); }
}
function buyVilla(v) {
  if (v.owned) return; if (propBlock()) return; if (S.yen < v.price) { msg('Dir fehlen noch ¥' + (v.price - S.yen).toLocaleString('de-DE')); return; }
  S.yen -= v.price; sfx('buy'); ownVilla(v, true); save();
}
function villaInteract(consider) {
  for (const v of villas) {
    if (Math.abs(v.pos.x - P.pos.x) > 10 || Math.abs(v.pos.z - P.pos.z) > 10) continue;
    if (v.owned) consider(v.pos, 4, '🛋 ' + v.name + ': ausruhen', () => { P.hp = P.maxHp; P.mana = P.maxMana; sfx('heal'); msg('😌 Du ruhst dich in deiner ' + (v.kind === 'apt' ? 'Wohnung' : 'Villa') + ' aus – volle Gesundheit!'); });
    else consider(v.pos, 4, `🏝 ${v.name} kaufen: ¥${v.price.toLocaleString('de-DE')}`, () => buyVilla(v));
  }
}
/* ---------- Aufnahme: Knopf drücken = das Spiel wird gefilmt, nochmal drücken = Aufnahme beenden und speichern ---------- */
const REC = { r: null, chunks: [], t0: 0, url: null, timer: null };
function recMime() { for (const m of ['video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm']) try { if (window.MediaRecorder && MediaRecorder.isTypeSupported(m)) return m; } catch (e) { } return ''; }
function toggleRec() { if (REC.r) stopRec(); else startRec(); }
function startRec() {
  if (!window.MediaRecorder || !canvas.captureStream) { msg('Dein Browser kann leider keine Aufnahmen machen.', true); return; }
  try {
    const st = canvas.captureStream(30); audio();
    if (actx && actx.createMediaStreamDestination) { const d = actx.createMediaStreamDestination(); aOut(actx).connect(d); REC.dest = d; for (const t of d.stream.getAudioTracks()) st.addTrack(t); }
    const mime = recMime(), r = new MediaRecorder(st, mime ? { mimeType: mime, videoBitsPerSecond: 1.2e6 } : undefined);
    REC.chunks = []; REC.mime = r.mimeType || mime || 'video/webm';
    r.ondataavailable = e => { if (e.data && e.data.size) REC.chunks.push(e.data); };
    r.onstop = () => { for (const t of st.getTracks()) t.stop(); if (REC.dest) { try { aOut(actx).disconnect(REC.dest); } catch (e) { } REC.dest = null; } showRec(); };
    r.start(1000); REC.r = r; REC.t0 = Date.now();
    $('recBtn').classList.add('on'); recBtnText(); REC.timer = setInterval(() => { recBtnText(); if (Date.now() - REC.t0 > 300000) { stopRec(); msg('Aufnahme nach 5 Minuten automatisch beendet.'); } }, 500);
    sfx('ding'); msg('⏺ Aufnahme läuft! Drück den Knopf nochmal zum Beenden.');
  } catch (e) { msg('Aufnahme konnte nicht starten.', true); REC.r = null; }
}
function recBtnText() { const s = Math.floor((Date.now() - REC.t0) / 1000); $('recBtn').textContent = REC.r ? `⏹ Stopp ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` : '⏺ Aufnahme (R)'; }
function stopRec() { if (!REC.r) return; const r = REC.r; REC.r = null; REC.dur = (Date.now() - REC.t0) / 1000; clearInterval(REC.timer); $('recBtn').classList.remove('on'); recBtnText(); try { r.stop(); } catch (e) { } }
function showRec() {
  if (!REC.chunks.length) { msg('Die Aufnahme war leer.'); return; }
  const ext = /mp4/.test(REC.mime) ? 'mp4' : 'webm', blob = new Blob(REC.chunks, { type: REC.mime.split(';')[0] });
  if (REC.url) URL.revokeObjectURL(REC.url); REC.url = URL.createObjectURL(blob); REC.blob = blob;
  const d = new Date(), name = `japan-empire-${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}-${String(d.getHours()).padStart(2, '0')}${String(d.getMinutes()).padStart(2, '0')}.${ext}`;
  const file = (() => { try { return new File([blob], name, { type: blob.type }); } catch (e) { return null; } })(), canShare = !!(file && navigator.canShare && navigator.canShare({ files: [file] }));
  if (G.ui) closeUI();
  $('liftT').textContent = '🎬 Deine Aufnahme';
  $('liftB').innerHTML = `<video class="recv" src="${REC.url}" controls playsinline></video><p class="pnote">Die Aufnahme ist auf deinem Gerät. Du kannst sie auf JapanTube hochladen (max. 60 Sekunden), dann können andere Spieler sie ansehen. ${Math.round(REC.dur || 0)} s · ${(blob.size / 1048576).toFixed(1)} MB</p><div class="lfloors">${canShare ? '<button class="opt on" data-rec="share">📲 In Fotos sichern / teilen</button>' : ''}<button class="opt on" data-rec="tube">📺 Auf JapanTube hochladen</button><a class="opt" data-rec="dl" href="${REC.url}" download="${name}">💾 Herunterladen</a><button class="opt" data-rec="del">🗑 Löschen</button></div>`;
  $('liftB').querySelector('[data-rec="share"]') && ($('liftB').querySelector('[data-rec="share"]').onclick = () => navigator.share({ files: [file], title: 'Japan Empire' }).catch(() => { }));
  $('liftB').querySelector('[data-rec="tube"]').onclick = () => tubeUploadForm();
  $('liftB').querySelector('[data-rec="del"]').onclick = () => { closeUI(); URL.revokeObjectURL(REC.url); REC.url = null; REC.chunks = []; msg('🗑 Aufnahme gelöscht.'); };
  openUI('lift');
}

/* ---------- JapanTube: Videos aus dem Spiel hochladen, ansehen, Kanäle abonnieren, damit Yen verdienen ---------- */
// Sicherheit: nur Aufnahmen aus dem Spiel, nur feste Titel, keine Kommentare, Melden-Knopf, Admins können löschen.
// Geld gibt es nur für Aufrufe/Abos echter Spieler (der Server prüft das) – nie für eigene Aufrufe.
const TUBE_TITLES = ['Mein Salto mit dem Flugzeug', 'Seitwärtssalto-Show', 'Blackbird-Spionageflug', 'Inseltour', 'Die Palmeninsel', 'Meine Villa', 'Mein Turm', 'Mein Haustier', 'Bosskampf', 'Katana-Kampf', 'Duell im Tempel', 'Kräfte-Show', 'Mein neues Auto', 'Autorennen', 'Car-Tuning', 'Gruselige Mythen', 'Das alte Hotel', 'Kisaragi-Bahnhof', 'Badminton gegen Bertholt', 'Schatzsuche', 'U-Bahn-Fahrt', 'Lustiger Moment', 'Fail-Video', 'Japan von oben', 'Sonnenuntergang', 'Bootsfahrt', 'Militärbasis', 'Neo-Tokio bei Nacht', 'Mein Skin', 'Tutorial: so geht das'];
const TUBE_ICONS = ['🎬', '✈️', '🔥', '🏝', '👻', '⚔️', '🚗', '🐾', '🏠', '😂', '🌅', '🚤', '🏆', '💰', '🎮', '⭐'];
const TB = { tab: 'new', list: null, mySubs: [], admin: false, sel: null, ch: null, busy: false, err: '', me: null, viewed: new Set(), claimT: -999 };
const tapi = (op, body) => hapi(op, body, false, 'tube');
function tubeUploadForm(opt = {}) {
  const ph = opt.photo || null;
  if (!ph && !REC.blob) return;
  if (!ph && (REC.dur || 0) > 61) { msg('Das Video ist zu lang – für JapanTube höchstens 60 Sekunden. Nimm ein kürzeres auf!', true); return; }
  if (!G.user || !G.user.key) { msg('Für JapanTube brauchst du ein Konto (anmelden).', true); return; }
  if (!ph && REC.blob.size > 10.2e6) { msg('Das Video ist zu groß (max. 10 MB).', true); return; }
  let T = ph ? (ph.selfie ? 28 : 23) : 0, I = ph ? 0 : 0, txt = '';
  if (G.ui) closeUI();
  const draw = () => {
    $('liftT').textContent = ph ? '📺 Foto hochladen' : '📺 Video hochladen';
    $('liftB').innerHTML = (ph ? `<img class="recv" src="${ph.data}" alt="">` : '') + `<div class="sub2">Eigener Titel (optional)</div><input id="tutxt" class="chinp" maxlength="40" placeholder="z. B. Mein bester Salto!" value="${esc(txt)}" autocomplete="off"><p class="pnote">Keine Schimpfwörter, keine Namen von echten Orten, wo du wohnst, keine Nummern, Links oder Social-Media-Namen – sonst wird der Titel abgelehnt. Ohne eigenen Titel nehmen wir den ausgewählten:</p><div class="opts">${TUBE_TITLES.map((t, i) => `<button class="opt ${i === T ? 'on' : ''}" data-tt="${i}">${t}</button>`).join('')}</div><div class="sub2">Symbol</div><div class="opts">${TUBE_ICONS.map((c, i) => `<button class="opt ${i === I ? 'on' : ''}" data-ti="${i}">${c}</button>`).join('')}</div><div class="lfloors"><button class="opt on" data-up="1">⬆️ Jetzt hochladen</button><button class="opt" data-back="1">Abbrechen</button></div><p class="pnote" id="tupst"></p>`;
    const ti = $('liftB').querySelector('#tutxt'); ti.oninput = () => { txt = ti.value; }; ti.onkeydown = e => e.stopPropagation();
    $('liftB').querySelectorAll('[data-tt]').forEach(x => x.onclick = () => { T = +x.dataset.tt; draw(); });
    $('liftB').querySelectorAll('[data-ti]').forEach(x => x.onclick = () => { I = +x.dataset.ti; draw(); });
    $('liftB').querySelector('[data-back]').onclick = () => { closeUI(); if (!ph) showRec(); else openPhone('gallery'); };
    $('liftB').querySelector('[data-up]').onclick = async e => {
      const bt = e.currentTarget; if (bt.disabled) return; bt.disabled = true; $('tupst').textContent = 'Wird hochgeladen … bitte warten';
      let body;
      if (ph) { const big = await shrinkJpeg(ph.data, 1280, .82), th = await shrinkJpeg(ph.data, 256, .6); body = { mime: 'image/jpeg', dur: 0, thumb: th, data: (big || ph.data).split(',')[1] }; }
      else { const thumb = await tubeThumb(REC.url).catch(() => null); const data = await new Promise(res => { const fr = new FileReader(); fr.onload = () => res(String(fr.result).split(',')[1] || ''); fr.onerror = () => res(''); fr.readAsDataURL(REC.blob); }); body = { mime: REC.blob.type.split(';')[0] || 'video/webm', dur: REC.dur || 1, thumb, data }; }
      const d = await tapi('upload', Object.assign({ title: T, icon: I, text: txt.trim() || null }, body));
      if (d.ok) { closeUI(); TB.list = null; TB.sel = null; TB.tab = 'mine'; sfx('buy'); msg(ph ? '📺 Foto hochgeladen!' : '📺 Video hochgeladen!', true); openPhone('tube'); }
      else { bt.disabled = false; $('tupst').textContent = '❌ ' + (d.err || 'Hochladen hat nicht geklappt.'); }
    };
  };
  draw(); openUI('lift');
}
function tubeThumb(url) { // kleines Vorschaubild aus dem Video
  return new Promise((res, rej) => {
    const v = document.createElement('video'); v.muted = true; v.playsInline = true; v.src = url; let done = false;
    const fin = () => { if (done) return; done = true; try { const c = document.createElement('canvas'); c.width = 256; c.height = 144; c.getContext('2d').drawImage(v, 0, 0, 256, 144); res(c.toDataURL('image/jpeg', .6)); } catch (e) { rej(e); } };
    v.onloadeddata = () => { try { v.currentTime = Math.min(1, (v.duration || 2) / 2); } catch (e) { fin(); } };
    v.onseeked = fin; v.onerror = () => { done = true; rej(new Error('v')); }; setTimeout(() => { if (!done) fin(); }, 2500);
  });
}
async function tubeLoad() {
  if (TB.busy) return; TB.busy = true; TB.err = '';
  const d = await tapi('list', TB.tab === 'ch' ? { ch: TB.ch } : TB.tab === 'mine' ? { ch: G.user && G.user.name } : { feed: TB.tab });
  TB.busy = false; if (d.ok) { TB.list = d.list; TB.mySubs = d.mySubs || []; TB.admin = !!d.admin; } else { TB.list = []; TB.err = d.err || 'Keine Verbindung'; }
  if (TB.tab === 'mine') await tubeClaim();
  if (phoneApp === 'tube' && G.ui === 'phone') renderPhone();
}
async function tubeClaim() {
  if (!G.user || !G.user.key) return; TB.claimT = G.time;
  const d = await tapi('me'); if (!d.ok) return; TB.me = d;
  if (d.earn && d.earn.y > 0) { S.yen += d.earn.y; sfx('coin'); msg(`📺 JapanTube: +¥${d.earn.y} (${d.earn.views} Aufrufe, ${d.earn.subs} neue Abos von echten Spielern)`, true); save(); }
}
function tubeAgo(t) { const m = Math.max(0, Math.floor((Date.now() - t) / 60000)); return m < 60 ? 'vor ' + m + ' min' : m < 1440 ? 'vor ' + Math.floor(m / 60) + ' h' : 'vor ' + Math.floor(m / 1440) + ' Tagen'; }
function renderTube() {
  if (!G.user || !G.user.key) return phoneHead('📺 JapanTube') + '<p class="pnote">Für JapanTube brauchst du ein Konto. Melde dich im Startmenü an.</p>';
  if (TB.list === null && !TB.busy) tubeLoad();
  const tabs = [['new', '🆕 Neu'], ['top', '🔥 Beliebt'], ['subs', '⭐ Abos'], ['mine', '👤 Mein Kanal']];
  let h = phoneHead('📺 JapanTube') + `<div class="opts">${tabs.map(([k, l]) => `<button class="opt ${TB.tab === k ? 'on' : ''}" data-ttab="${k}">${l}</button>`).join('')}</div>`;
  if (TB.sel) {
    const v = TB.sel, sub = TB.mySubs.includes(v.ch);
    h += (v.photo ? `<img class="recv" id="tubei" src="${API}/api/tube/video?id=${v.id}" alt="">` : `<video class="recv" id="tubev" src="${API}/api/tube/video?id=${v.id}" controls playsinline></video>`) + `<div class="sub2">${TUBE_ICONS[v.icon] || '🎬'} ${esc(v.text || TUBE_TITLES[v.title] || 'Video')}</div><p class="pnote">Kanal <b>${esc(v.chN)}</b> · ${v.subs} Abonnenten · ${v.views} Aufrufe · ❤️ ${v.likes || 0} · ${tubeAgo(v.t)}</p><div class="opts"><button class="opt ${v.liked ? 'on' : ''}" data-tlike="1">${v.liked ? '❤️ Gefällt mir' : '🤍 Gefällt mir'}</button>` +
      (v.mine ? '<button class="opt" disabled>Dein eigenes Video</button>' : `<button class="opt ${sub ? '' : 'on'}" data-tsub="${sub ? 0 : 1}">${sub ? '✓ Abonniert – beenden' : '⭐ Abonnieren'}</button>`) +
      `<button class="opt" data-tch="1">Kanal ansehen</button>${v.mine ? '' : '<button class="opt" data-trep="1">🚩 Melden</button>'}${v.mine || TB.admin ? '<button class="opt" data-tdel="1">🗑 Löschen</button>' : ''}<button class="opt" data-tclose="1">‹ Zurück zur Liste</button></div>`;
    return h;
  }
  if (TB.tab === 'mine') { const me = TB.me; h += `<p class="pnote">Dein Kanal: <b>${esc(G.user.name)}</b>${me ? ` · ${me.subs} Abonnenten · ${me.videos} Videos` : ''}. Neues Video: ⏺ Aufnahme-Knopf drücken, filmen, nochmal drücken, dann „📺 Auf JapanTube hochladen“.<br>💰 Du verdienst ¥25 pro Aufruf und ¥150 pro Abo – aber nur von <b>echten Spielern</b>: Konto mindestens 2 Tage alt, mindestens 20 Minuten wirklich gespielt und nicht vom selben Internet wie du. Bots und eigene Aufrufe bringen nichts.</p>`; }
  if (TB.tab === 'ch') h += `<p class="pnote">Kanal <b>${esc(TB.ch || '')}</b></p>`;
  if (TB.err) h += `<p class="pnote">❌ ${esc(TB.err)}</p>`;
  if (TB.list === null || TB.busy) return h + '<p class="pnote">Lädt …</p>';
  if (!TB.list.length) return h + `<p class="pnote">${TB.tab === 'subs' ? 'Du hast noch keine Kanäle abonniert.' : TB.tab === 'mine' || TB.tab === 'ch' ? 'Hier gibt es noch keine Videos.' : 'Noch keine Videos – lade das erste hoch!'}</p>`;
  return h + TB.list.map((v, i) => `<div class="scard tvc" data-tv="${i}"><div class="tthumb" style="${v.thumb ? `background-image:url(${v.thumb})` : ''}">${v.thumb ? '' : TUBE_ICONS[v.icon] || '🎬'}<i>${v.photo ? 'Foto' : v.dur + 's'}</i></div><div><b>${v.photo ? '📷' : TUBE_ICONS[v.icon] || '🎬'} ${esc(v.text || TUBE_TITLES[v.title] || 'Video')}</b><p>${esc(v.chN)} · ${v.views} Aufrufe · ❤️ ${v.likes || 0} · ${tubeAgo(v.t)}${v.rep ? ' · 🚩' + v.rep : ''}</p></div></div>`).join('');
}
function wireTube(b) {
  b.querySelectorAll('[data-ttab]').forEach(x => x.onclick = () => { TB.tab = x.dataset.ttab; TB.sel = null; TB.list = null; renderPhone(); });
  b.querySelectorAll('[data-tv]').forEach(x => x.onclick = () => { TB.sel = TB.list[+x.dataset.tv]; renderPhone(); });
  const v = TB.sel; if (!v) return;
  const countView = () => { if (!v.mine && !TB.viewed.has(v.id)) { TB.viewed.add(v.id); tapi('view', { id: v.id }).then(d => { if (d.ok && d.views) v.views = d.views; }); } };
  const im = b.querySelector('#tubei'); if (im) im.onload = countView;
  b.querySelector('[data-tlike]').onclick = async () => { const d = await tapi('like', { id: v.id, on: !v.liked }); if (d.ok) { v.likes = d.likes; v.liked = d.liked; renderPhone(); } };
  const vid = b.querySelector('#tubev'); if (vid) vid.onplay = () => { if (!v.mine && !TB.viewed.has(v.id)) { TB.viewed.add(v.id); tapi('view', { id: v.id }).then(d => { if (d.ok && d.views) v.views = d.views; }); } };
  const q = s2 => b.querySelector(s2);
  q('[data-tclose]').onclick = () => { TB.sel = null; renderPhone(); };
  q('[data-tch]').onclick = () => { TB.tab = 'ch'; TB.ch = v.chN; TB.sel = null; TB.list = null; renderPhone(); };
  if (q('[data-tsub]')) q('[data-tsub]').onclick = async () => { const on = q('[data-tsub]').dataset.tsub === '1', d = await tapi('sub', { ch: v.ch, on }); if (d.ok) { v.subs = d.subs; TB.mySubs = TB.mySubs.filter(c => c !== v.ch).concat(d.on ? [v.ch] : []); msg(on ? '⭐ Du hast ' + v.chN + ' abonniert!' : 'Abo beendet.'); } else msg(d.err || 'Hat nicht geklappt.'); renderPhone(); };
  if (q('[data-trep]')) q('[data-trep]').onclick = async () => { if (!confirm('Dieses Video melden? Admins schauen es sich an.')) return; await tapi('report', { id: v.id }); msg('🚩 Danke! Das Video wurde gemeldet.'); };
  if (q('[data-tdel]')) q('[data-tdel]').onclick = async () => { if (!confirm('Video wirklich löschen?')) return; const d = await tapi('del', { id: v.id }); if (d.ok) { TB.sel = null; TB.list = null; msg('🗑 Video gelöscht.'); renderPhone(); } };
}

/* ---------- Kamera: Fotos und Selfies (das Handy in der Hand macht das Foto) + Galerie ---------- */
const PH = { on: false, selfie: true, ang: 0, pose: 0, yo: 0, snap: false, phone: null, stick: null };
const PH_ANG = [['🤳 Normal', -1.75, -.25, .7], ['⬆️ Von oben', -2.55, -.2, .75], ['⬇️ Von unten', -1.05, -.3, .7], ['↔️ Seitlich', -1.6, -.95, .7], ['🦯 Selfie-Stick', -2.1, -.3, 1.9]];
const PH_CAM = [[.95, .25, .12], [.85, .2, .75], [.85, .22, -.4], [.7, .8, .1], [2.1, .35, .8]]; // vorne, seitlich, hoch
const PH_POSE = ['✌️ Peace', '👋 Winken', '😎 Cool', '💪 Stark', '🙂 Normal'];
function photoOpen() {
  if (G.state !== 'play' || G.ui || P.veh || P.dead > 0 || HT) { if (P.veh) msg('Steig zuerst aus, um Fotos zu machen.'); return; }
  PH.on = true; PH.yo = 0; YK.freeze = true; if (locked) try { document.exitPointerLock(); } catch (e) { } $('photoui').classList.remove('hide'); photoUI();
}
function photoClose() { PH.on = false; setTimeout(relock, 0); YK.freeze = false; $('photoui').classList.add('hide'); if (PH.phone) { PH.phone.parent && PH.phone.parent.remove(PH.phone); } camera.fov = 70; camera.updateProjectionMatrix(); }
function photoUI() {
  const u = $('photoui');
  u.querySelector('.phmode').innerHTML = `<button class="opt ${PH.selfie ? 'on' : ''}" data-phm="1">🤳 Selfie</button><button class="opt ${PH.selfie ? '' : 'on'}" data-phm="0">📷 Normal</button>`;
  u.querySelector('.phopts').innerHTML = PH.selfie ? `<div>${PH_ANG.map((a, i) => `<button class="opt ${PH.ang === i ? 'on' : ''}" data-pha="${i}">${a[0]}</button>`).join('')}</div><div>${PH_POSE.map((a, i) => `<button class="opt ${PH.pose === i ? 'on' : ''}" data-php="${i}">${a}</button>`).join('')}</div><small>⟲ ⟳ gedrückt halten, A/D oder wischen = dich drehen</small>` : '<small>Das Foto zeigt genau, was du gerade siehst. ⟲ ⟳ oder A/D = drehen, Maus ziehen = umschauen</small>';
  u.querySelectorAll('[data-phm]').forEach(b => b.onclick = e => { e.stopPropagation(); PH.selfie = b.dataset.phm === '1'; photoUI(); });
  u.querySelectorAll('[data-pha]').forEach(b => b.onclick = e => { e.stopPropagation(); PH.ang = +b.dataset.pha; photoUI(); });
  u.querySelectorAll('[data-php]').forEach(b => b.onclick = e => { e.stopPropagation(); PH.pose = +b.dataset.php; photoUI(); });
}
function phoneMesh() { const b = new PB(); b.box('#15151a', 0, 0, 0, .075, .15, .012).box('#3a6ea5', 0, 0, .007, .065, .13, .002).cyl('#333', .022, .055, -.008, .008, .006, Math.PI / 2); return b.mesh(); }
function photoTick(dt) { // nach update(): Pose und Kamera für das Selfie
  if (!PH.on) return;
  const h = P.model;
  // Drehen: Knöpfe ⟲ ⟳ gedrückt halten, Tasten A/D bzw. ←/→, oder beim Selfie wischen
  const turn = ((keys.KeyA || keys.ArrowLeft || PH.tl) ? 1 : 0) - ((keys.KeyD || keys.ArrowRight || PH.tr) ? 1 : 0);
  if (turn) { P.face += turn * dt * 1.9; if (!PH.selfie) C.yaw += turn * dt * 1.9; }
  if (h) h.root.rotation.y = P.face;
  if (PH.selfie && h) {
    if (PH.dx) { P.face -= PH.dx * .006; PH.dx = 0; }
    const a = PH_ANG[PH.ang];
    h.root.rotation.y = P.face;
    h.sR.rotation.x = a[1]; h.sR.rotation.z = a[2] + PH.yo * .35; h.eR.rotation.x = -.05;
    const p = PH.pose; // linke Hand
    if (p === 0) { h.sL.rotation.x = -2.5; h.sL.rotation.z = .35; h.eL.rotation.x = -1.7; }
    else if (p === 1) { h.sL.rotation.x = -2.8; h.sL.rotation.z = .5 + Math.sin(G.time * 9) * .25; h.eL.rotation.x = -.4; }
    else if (p === 2) { h.sL.rotation.x = -.3; h.sL.rotation.z = .1; h.eL.rotation.x = -1.9; h.head.rotation.x = -.15; }
    else if (p === 3) { h.sL.rotation.x = -1.3; h.sL.rotation.z = 1.2; h.eL.rotation.x = -2.1; }
    else { h.sL.rotation.x = 0; h.sL.rotation.z = .07; h.eL.rotation.x = -.12; }
    if (!PH.phone) PH.phone = phoneMesh();
    if (PH.phone.parent !== h.eR) { h.eR.add(PH.phone); }
    if (!PH.stick) { const sb = new PB(); sb.cyl('#222', 0, -.55, 0, .012, 1.1); PH.stick = sb.mesh(); }
    if (PH.ang === 4) { if (PH.stick.parent !== h.eR) h.eR.add(PH.stick); } else if (PH.stick.parent) PH.stick.parent.remove(PH.stick);
    h.root.updateMatrixWorld(true);
    const head = new T.Vector3(); h.head.getWorldPosition(head); head.y += .1 * (h.scale || 1);
    const sh = new T.Vector3(); h.sR.getWorldPosition(sh); const side = sh.sub(head).setY(0).normalize();
    const cam = PH_CAM[PH.ang], yaw = P.face + PH.yo, fw = new T.Vector3(Math.sin(yaw), 0, Math.cos(yaw)), sc = h.scale || 1;
    camera.position.copy(head).addScaledVector(fw, cam[0] * sc).addScaledVector(side, cam[1] * sc).add(_v.set(0, cam[2] * sc, 0));
    PH.phone.position.set(0, -(PH.ang === 4 ? 1.1 : .42), .02); PH.phone.rotation.set(Math.PI / 2, 0, 0);
    camera.lookAt(head.x, head.y - (PH.ang === 4 ? .45 : .08) * sc, head.z);
    camera.fov = PH.ang === 4 ? 70 : 78; camera.updateProjectionMatrix();
  } else if (PH.phone && PH.phone.parent) PH.phone.parent.remove(PH.phone);
}
function photoSnapNow() { // direkt nach renderer.render aufgerufen
  PH.snap = false;
  try {
    const W = canvas.width, Hh = canvas.height, sc = Math.min(1, 1280 / Math.max(W, Hh)), c = document.createElement('canvas'); c.width = Math.round(W * sc); c.height = Math.round(Hh * sc);
    c.getContext('2d').drawImage(canvas, 0, 0, c.width, c.height);
    const data = c.toDataURL('image/jpeg', .85);
    const f = $('phflash'); f.classList.remove('go'); void f.offsetWidth; f.classList.add('go'); sfx('beep');
    const sight = nearSight(P.pos, 130);
    galAdd({ id: 'p' + Date.now().toString(36), t: Date.now(), data, selfie: PH.selfie, sight: sight ? sight.name : null }).then(() => msg('📸 Foto gespeichert! Handy → 🖼 Galerie'));
    if (sight) sightPhoto(sight);
  } catch (e) { msg('Foto hat nicht geklappt.'); }
}
// Galerie im Gerät (IndexedDB), höchstens 30 Fotos
function galDB() { return new Promise((res, rej) => { const r = indexedDB.open('japanEmpirePhotos', 1); r.onupgradeneeded = () => r.result.createObjectStore('p', { keyPath: 'id' }); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }); }
async function galAll() { try { const db = await galDB(); return await new Promise(res => { const q = db.transaction('p').objectStore('p').getAll(); q.onsuccess = () => res(q.result.sort((a, b) => b.t - a.t)); q.onerror = () => res([]); }); } catch (e) { return []; } }
async function galAdd(ph) { try { const db = await galDB(), all = await galAll(); const tx = db.transaction('p', 'readwrite'), st = tx.objectStore('p'); st.put(ph); for (const o of all.slice(29)) st.delete(o.id); await new Promise(r => { tx.oncomplete = r; tx.onerror = r; }); } catch (e) { } }
async function galDel(id) { try { const db = await galDB(), tx = db.transaction('p', 'readwrite'); tx.objectStore('p').delete(id); await new Promise(r => { tx.oncomplete = r; tx.onerror = r; }); } catch (e) { } }
const GAL = { list: null, sel: null };
function shrinkJpeg(dataUrl, max, q) { return new Promise(res => { const im = new Image(); im.onload = () => { const sc = Math.min(1, max / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.round(im.width * sc); c.height = Math.round(im.height * sc); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); res(c.toDataURL('image/jpeg', q)); }; im.onerror = () => res(null); im.src = dataUrl; }); }
function renderGallery() {
  if (GAL.list === null) { galAll().then(l => { GAL.list = l; if (phoneApp === 'gallery') renderPhone(); }); return phoneHead('🖼 Galerie') + '<p class="pnote">Lädt …</p>'; }
  if (GAL.sel) {
    const p = GAL.sel;
    return phoneHead('🖼 Foto') + `<img class="recv" src="${p.data}" alt="">${p.sight ? `<p class="pnote">📍 ${esc(p.sight)}</p>` : ''}<div class="lfloors"><button class="opt on" data-gup="1">📺 Auf JapanTube hochladen</button><button class="opt" data-gsend="1">💬 An einen Freund schicken</button><a class="opt" href="${p.data}" download="japan-empire-foto.jpg">💾 Herunterladen</a><button class="opt" data-gdel="1">🗑 Löschen</button><button class="opt" data-gback="1">‹ Zurück</button></div>`;
  }
  return phoneHead('🖼 Galerie') + `<p class="pnote">Deine Fotos aus dem Spiel (bleiben auf deinem Gerät, max. 30). Neue Fotos: Knopf „📷 Kamera“.</p>` +
    (GAL.list.length ? `<div class="galg">${GAL.list.map((p, i) => `<img src="${p.data}" data-gi="${i}" alt="">`).join('')}</div>` : '<p class="pnote">Noch keine Fotos.</p>');
}
function wireGallery(b) {
  b.querySelectorAll('[data-gi]').forEach(x => x.onclick = () => { GAL.sel = GAL.list[+x.dataset.gi]; renderPhone(); });
  const q = s2 => b.querySelector(s2); if (!GAL.sel) return;
  q('[data-gback]').onclick = () => { GAL.sel = null; renderPhone(); };
  q('[data-gdel]').onclick = async () => { if (!confirm('Foto löschen?')) return; await galDel(GAL.sel.id); GAL.sel = null; GAL.list = null; renderPhone(); };
  q('[data-gup]').onclick = () => tubeUploadForm({ photo: GAL.sel });
  q('[data-gsend]').onclick = () => { const back = CH.backTo; CH.backTo = null; CH.pickPhoto = GAL.sel; CH.conv = null; openPhone('chat'); if (back) chatOpenConv(back); else msg('Wähle einen Freund, dem du das Foto schicken willst.'); };
}

/* ---------- JapanChat: Freunden schreiben (feste Sätze + Emojis) und Spiel-Fotos schicken ---------- */
// Sicherheit: nur Freunde (beide müssen zustimmen), kein freier Text, Blockieren jederzeit.
const CHAT_PHRASES = ['Hallo! 👋', 'Wie geht\'s?', 'Mir geht\'s gut!', 'Wo bist du?', 'Ich bin in Tokio', 'Ich bin auf der Palmeninsel', 'Komm zu mir!', 'Ich komme!', 'Warte auf mich!', 'Lass uns ein Rennen fahren!', 'Lass uns zusammen fliegen!', 'Duell? ⚔️', 'Badminton? 🏸', 'Komm in mein Haus!', 'Schau dir mein Video an! 📺', 'Cooles Foto!', 'Wow! 😮', 'Haha 😂', 'GG! 🏆', 'Gut gemacht!', 'Danke! 🙏', 'Bitte!', 'Ja ✅', 'Nein ❌', 'Vielleicht 🤔', 'Hilfe! 🆘', 'Ich hab einen Mythos gesehen! 👻', 'Bis später!', 'Ich muss los 👋', 'Gute Nacht 🌙'];
const CHAT_EMO = ['😀', '😂', '😎', '🥳', '😮', '😢', '😡', '👍', '👎', '❤️', '🔥', '⭐', '🏆', '🎉', '👻', '🐱', '🐶', '🌴', '✈️', '🚗', '⚔️', '💰', '🏯', '🗻'];
const CH = { st: null, conv: null, msgs: null, busy: false, pickPhoto: null, add: '', err: '', pollT: 0, tab: 'emo' };
const capi = (op, body) => hapi(op, body, false, 'chat');
async function chatState() { const d = await capi('state'); if (d.ok) { CH.st = d; chatBadge(); } else CH.err = d.err || 'Keine Verbindung'; return d; }
function chatBadge() { const n = CH.st ? CH.st.fr.reduce((a, f) => a + (f.un || 0), 0) + CH.st.req.length : 0; const ic = document.querySelector('[data-app="chat"]'); if (ic) ic.dataset.badge = n || ''; CH.unread = n; }
async function chatOpenConv(f) { CH.conv = f; CH.msgs = null; renderPhone(); const d = await capi('conv', { who: f.n }); CH.msgs = d.ok ? d.msgs : []; f.un = 0; chatBadge(); if (phoneApp === 'chat') { renderPhone(); chatScroll(); } }
function chatScroll() { const b = document.querySelector('.chlog'); if (b) b.scrollTop = b.scrollHeight; }
function chatMsgHTML(m) {
  const mine = m.f === (G.user && G.user.name.toLowerCase());
  const body = m.k === 'p' ? esc(CHAT_PHRASES[m.v] || '…') : m.k === 'e' ? `<span class="chemo">${CHAT_EMO[m.v] || '❓'}</span>` : m.k === 'img' ? `<img src="${API}/api/chat/img?id=${m.img}" alt="Foto" loading="lazy">` : '';
  return `<div class="chm ${mine ? 'me' : ''}"><div>${body}</div><small>${new Date(m.t).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })}</small></div>`;
}
function renderChat() {
  if (!G.user || !G.user.key) return phoneHead('💬 JapanChat') + '<p class="pnote">Für JapanChat brauchst du ein Konto. Melde dich im Startmenü an.</p>';
  if (!CH.st && !CH.busy) { CH.busy = true; chatState().then(() => { CH.busy = false; if (phoneApp === 'chat') renderPhone(); }); }
  if (CH.conv) {
    const f = CH.conv;
    let h = phoneHead('💬 ' + esc(f.N)) + `<div class="chlog">${CH.msgs === null ? '<p class="pnote">Lädt …</p>' : CH.msgs.length ? CH.msgs.map(chatMsgHTML).join('') : '<p class="pnote">Noch keine Nachrichten. Sag hallo!</p>'}</div>`;
    if (CH.pickPhoto) h += `<div class="lfloors"><button class="opt on" data-csph="1">📷 Foto an ${esc(f.N)} schicken</button><button class="opt" data-cnoph="1">Abbrechen</button></div>`;
    h += `<div class="opts"><button class="opt ${CH.tab === 'emo' ? 'on' : ''}" data-ctab="emo">😀 Emojis</button><button class="opt ${CH.tab === 'txt' ? 'on' : ''}" data-ctab="txt">💬 Sätze</button><button class="opt" data-cph="1">🖼 Foto</button></div>`;
    h += CH.tab === 'emo' ? `<div class="chemos">${CHAT_EMO.map((e, i) => `<button data-ce="${i}">${e}</button>`).join('')}</div>` : `<div class="opts">${CHAT_PHRASES.map((p, i) => `<button class="opt" data-cp="${i}">${esc(p)}</button>`).join('')}</div>`;
    h += `<div class="opts"><button class="opt" data-cback="1">‹ Zurück</button><button class="opt" data-crem="1">Freund entfernen</button><button class="opt" data-cblock="1">🚫 Blockieren</button></div>`;
    return h;
  }
  let h = phoneHead('💬 JapanChat') + `<p class="pnote">Schreib deinen Freunden mit Sätzen und Emojis und schick ihnen deine Spiel-Fotos. Freund werden geht nur, wenn ihr beide zustimmt.${CH.pickPhoto ? '<br><b>📷 Wähle einen Freund für dein Foto.</b>' : ''}</p>`;
  h += `<div class="sub2">Freund hinzufügen</div><div class="opts"><input id="chadd" class="chinp" maxlength="20" placeholder="Spielername" value="${esc(CH.add)}" autocomplete="off"><button class="opt on" data-cadd="1">Anfrage senden</button></div>`;
  if (CH.err) h += `<p class="pnote">❌ ${esc(CH.err)}</p>`;
  if (!CH.st) return h + '<p class="pnote">Lädt …</p>';
  if (CH.st.req.length) h += `<div class="sub2">Freundschaftsanfragen</div>` + CH.st.req.map(r => `<div class="scard"><div class="t">👤 ${esc(r.N)}</div><div class="opts"><button class="opt on" data-cyes="${esc(r.n)}">✅ Annehmen</button><button class="opt" data-cno="${esc(r.n)}">❌ Ablehnen</button><button class="opt" data-cbl="${esc(r.n)}">🚫 Blockieren</button></div></div>`).join('');
  h += `<div class="sub2">Freunde (${CH.st.fr.length})</div>` + (CH.st.fr.length ? CH.st.fr.map((f, i) => `<div class="scard tvc" data-cf="${i}"><div class="chav">${esc(f.N[0] || '?').toUpperCase()}<i class="${f.on ? 'on' : ''}"></i></div><div><b>${esc(f.N)}</b>${f.un ? ` <span class="chun">${f.un}</span>` : ''}<p>${f.on ? '🟢 online' : 'offline'}</p></div></div>`).join('') : '<p class="pnote">Noch keine Freunde. Gib oben den Namen eines Mitspielers ein.</p>');
  if (CH.st.bl.length) h += `<div class="sub2">Blockiert</div><div class="opts">${CH.st.bl.map(n => `<button class="opt" data-cunbl="${esc(n)}">🚫 ${esc(n)} – entblocken</button>`).join('')}</div>`;
  return h;
}
function wireChat(b) {
  const q = s2 => b.querySelector(s2), act = async (op, who, extra) => { const d = await capi(op, Object.assign({ who }, extra || {})); if (!d.ok) msg(d.err || 'Hat nicht geklappt.'); await chatState(); renderPhone(); return d; };
  if (CH.conv) {
    const f = CH.conv, send = async body => { const d = await capi('send', Object.assign({ who: f.n }, body)); if (d.ok) { (CH.msgs = CH.msgs || []).push(d.m); sfx('ding'); renderPhone(); chatScroll(); } else msg(d.err || 'Senden hat nicht geklappt.'); return d; };
    b.querySelectorAll('[data-ctab]').forEach(x => x.onclick = () => { CH.tab = x.dataset.ctab; renderPhone(); chatScroll(); });
    b.querySelectorAll('[data-ce]').forEach(x => x.onclick = () => send({ k: 'e', v: +x.dataset.ce }));
    b.querySelectorAll('[data-cp]').forEach(x => x.onclick = () => send({ k: 'p', v: +x.dataset.cp }));
    q('[data-cph]').onclick = () => { GAL.sel = null; GAL.list = null; CH.pickPhoto = null; CH.backTo = f; openPhone('gallery'); msg('Tippe ein Foto an und dann „An einen Freund schicken“.'); };
    if (q('[data-csph]')) q('[data-csph]').onclick = async () => { const ph = CH.pickPhoto; CH.pickPhoto = null; const small = await shrinkJpeg(ph.data, 720, .72); if (!small) return; const d = await send({ k: 'img', img: small.split(',')[1] }); if (d.ok) msg('📷 Foto geschickt!'); };
    if (q('[data-cnoph]')) q('[data-cnoph]').onclick = () => { CH.pickPhoto = null; renderPhone(); };
    q('[data-cback]').onclick = () => { CH.conv = null; renderPhone(); };
    q('[data-crem]').onclick = () => { if (confirm(f.N + ' als Freund entfernen?')) { CH.conv = null; act('remove', f.n); } };
    q('[data-cblock]').onclick = () => { if (confirm(f.N + ' blockieren? Ihr könnt euch dann nicht mehr schreiben.')) { CH.conv = null; act('block', f.n); } };
    chatScroll(); return;
  }
  const inp2 = q('#chadd'); if (inp2) { inp2.oninput = () => { CH.add = inp2.value; }; inp2.onkeydown = e => e.stopPropagation(); }
  if (q('[data-cadd]')) q('[data-cadd]').onclick = async () => { const n = (CH.add || '').trim(); if (!n) return; const d = await capi('add', { who: n }); if (d.ok) { CH.add = ''; msg(d.friends ? '🤝 Ihr seid jetzt Freunde!' : d.already ? 'Ihr seid schon Freunde.' : '📨 Anfrage an ' + n + ' gesendet.'); } else msg(d.err || 'Hat nicht geklappt.'); await chatState(); renderPhone(); };
  b.querySelectorAll('[data-cyes]').forEach(x => x.onclick = () => act('answer', x.dataset.cyes, { yes: true }));
  b.querySelectorAll('[data-cno]').forEach(x => x.onclick = () => act('answer', x.dataset.cno, { yes: false }));
  b.querySelectorAll('[data-cbl]').forEach(x => x.onclick = () => act('block', x.dataset.cbl));
  b.querySelectorAll('[data-cunbl]').forEach(x => x.onclick = () => act('unblock', x.dataset.cunbl));
  b.querySelectorAll('[data-cf]').forEach(x => x.onclick = () => chatOpenConv(CH.st.fr[+x.dataset.cf]));
}
function chatTick() { // alle 30 s (offenes Gespräch: alle 5 s) nach neuen Nachrichten schauen
  if (!G.user || !G.user.key) return;
  const open = G.ui === 'phone' && phoneApp === 'chat' && CH.conv, every = open ? 5 : 30;
  if (G.time - CH.pollT < every) return; CH.pollT = G.time;
  if (open) { const f = CH.conv; capi('conv', { who: f.n }).then(d => { if (d.ok && CH.conv === f && (!CH.msgs || d.msgs.length !== CH.msgs.length)) { CH.msgs = d.msgs; renderPhone(); chatScroll(); } }); }
  else { const before = CH.unread || 0; chatState().then(() => { if ((CH.unread || 0) > before) { sfx('ding'); msg('💬 Neue Nachricht in JapanChat!', true); } if (G.ui === 'phone' && phoneApp === 'chat' && !CH.conv) renderPhone(); }); }
}

/* ---------- Sehenswürdigkeiten: berühmte Orte Japans zum Entdecken und Fotografieren ---------- */
const SIGHT_DEF = [
  { id: 'tokyotower', name: 'Tokyo Tower', lon: 139.745, lat: 35.66, kind: 'tower', desc: 'Der rot-weiße Fernsehturm von Tokio.' },
  { id: 'skytree', name: 'Tokyo Skytree', lon: 139.81, lat: 35.71, kind: 'skytree', desc: 'Der höchste Turm Japans.' },
  { id: 'kinkaku', name: 'Kinkaku-ji (Goldener Pavillon)', lon: 135.73, lat: 35.04, kind: 'kinkaku', desc: 'Ein Tempel ganz aus Gold an einem Teich in Kyoto.' },
  { id: 'inari', name: 'Fushimi Inari (1000 Tore)', lon: 135.79, lat: 34.97, kind: 'inari', desc: 'Ein Weg durch hunderte rote Torii.' },
  { id: 'osakajo', name: 'Burg Osaka', lon: 135.53, lat: 34.72, kind: 'castle', desc: 'Die große Burg mit grünen Dächern.' },
  { id: 'himeji', name: 'Burg Himeji (Weißer Reiher)', lon: 134.69, lat: 34.84, kind: 'himeji', desc: 'Die schönste weiße Burg Japans.' },
  { id: 'itsuku', name: 'Itsukushima-Torii', lon: 132.3, lat: 34.28, kind: 'torii', desc: 'Das große rote Tor steht im Meer.' },
  { id: 'daibutsu', name: 'Großer Buddha von Kamakura', lon: 139.54, lat: 35.32, kind: 'buddha', desc: 'Eine riesige Bronzefigur.' },
  { id: 'fuji', name: 'Gipfel des Fuji', lon: 138.73, lat: 35.36, kind: 'peak', desc: 'Der höchste Berg Japans.' },
  { id: 'clock', name: 'Uhrturm von Sapporo', lon: 141.38, lat: 43.08, kind: 'clock', desc: 'Ein altes Holzhaus mit Uhrturm.' },
];
const sights = [];
function nearSight(pos, r) { let b = null, bd = r; for (const s of sights) { const d = Math.hypot(s.x - pos.x, s.z - pos.z); if (d < bd) { bd = d; b = s; } } return b; }
function sightSpot(def) {
  const x0 = gx(def.lon), z0 = gz(def.lat);
  if (def.kind === 'peak') { let best = null; for (let r = 0; r < 30; r += 2) for (let k = 0; k < 12; k++) { const x = x0 + Math.sin(k) * r, z = z0 + Math.cos(k) * r, h = heightAt(x, z); if (!best || h > best.h) best = { x, z, h }; } return best; }
  if (def.kind === 'torii') { for (let r = 0; r < 200; r += 6) for (let k = 0; k < 24; k++) { const a = k / 24 * TAU, x = x0 + Math.sin(a) * r, z = z0 + Math.cos(a) * r, h = heightAt(x, z); if (h < -1.2 && h > -4 && heightAt(x + Math.sin(a) * 25, z + Math.cos(a) * 25) > 1) return { x, z, h: 0, face: a }; } return null; }
  const need = { tower: 9, skytree: 8, kinkaku: 20, inari: 6, castle: 18, himeji: 20, buddha: 9, clock: 7 }[def.kind] || 8;
  return freeSpot(x0, z0, 0, 260, need);
}
function buildSights() {
  const b = new PB();
  for (const def of SIGHT_DEF) {
    const sp = sightSpot(def); if (!sp) continue;
    const { x, z } = sp, h = def.kind === 'torii' ? 0 : def.kind === 'peak' ? sp.h : sp.h; let top = 12, cols = [];
    const C2 = (hw, hd, t, ox = 0, oz = 0) => cols.push({ x: x + ox, z: z + oz, hw, hd, top: t });
    if (def.kind === 'tower') { // Gitterturm rot/weiß
      for (let i = 0; i < 12; i++) { const y = h + i * 6, w = 2 + 15 * Math.pow(1 - i / 12, 1.8), c = i % 2 ? '#f2f2f2' : '#e8452c';
        for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) b.box(c, x + sx * w / 2, y + 3, z + sz * w / 2, .7, 6.2, .7);
        for (const s2 of [-1, 1]) { b.box(c, x, y + 5.8, z + s2 * w / 2, w, .45, .45); b.box(c, x + s2 * w / 2, y + 5.8, z, .45, .45, w); b.box(c, x, y + 3, z + s2 * w / 2, w * 1.12, .25, .25, 0, 0, s2 * .78); b.box(c, x + s2 * w / 2, y + 3, z, .25, .25, w * 1.12, 0, s2 * .78); } }
      b.box('#f6f2e8', x, h + 24.5, z, 12, 3, 12).box('#7fb8d4', x, h + 24.6, z, 12.2, 1.6, 12.2).box('#f6f2e8', x, h + 43, z, 6, 2.4, 6).cyl('#e8452c', x, h + 80, z, .4, 10).cyl('#f2f2f2', x, h + 88, z, .25, 8);
      top = 92; C2(9, 9, h + 30);
    } else if (def.kind === 'skytree') {
      for (let i = 0; i < 20; i++) { const y = h + i * 6, r = 7 - i * .27; b.cyl(i % 2 ? '#e8f0f6' : '#cfe0ec', x, y + 3, z, r, 6.1); }
      b.cyl('#9fc8e0', x, h + 66, z, 7.5, 5).cyl('#f2f6fa', x, h + 69, z, 7.8, .8).cyl('#9fc8e0', x, h + 92, z, 5, 3.5).cyl('#f2f6fa', x, h + 125, z, .9, 20).cyl('#e8f0f6', x, h + 140, z, .4, 10);
      top = 145; C2(7, 7, h + 120);
    } else if (def.kind === 'kinkaku') {
      b.cyl('#3a7aa8', x, h + .1, z + 6, 20, .25).cyl('#5a8a3a', x - 8, h + .25, z + 12, 3, .4);
      const G2 = '#e0b030', R2 = '#3a2a1e';
      b.box('#d8c8a0', x, h + .5, z - 4, 11, 1, 9).box(G2, x, h + 2.6, z - 4, 9, 3.2, 7).box(R2, x, h + 4.4, z - 4, 11, .5, 9).box(G2, x, h + 6.3, z - 4, 8, 3, 6).box(R2, x, h + 8, z - 4, 9.6, .5, 7.6).box(G2, x, h + 9.8, z - 4, 5.4, 2.8, 4.4);
      b.pyr(R2, x, h + 11.2, z - 4, 7, 2.4, 6).sph(G2, x, h + 14, z - 4, .5, .7, .5);
      top = 15; C2(5.5, 4.5, h + 12, 0, -4);
    } else if (def.kind === 'inari') {
      const yaw = R0(); for (let i = 0; i < 40; i++) { const ox = Math.sin(yaw) * i * 1.6, oz = Math.cos(yaw) * i * 1.6, hh = heightAt(x + ox, z + oz);
        for (const s2 of [-1, 1]) { const px = x + ox + Math.cos(yaw) * s2 * 1.4, pz = z + oz - Math.sin(yaw) * s2 * 1.4; b.cyl('#e8501c', px, hh + 1.8, pz, .17, 3.6).cyl('#1a1a1a', px, hh + .2, pz, .2, .4); }
        b.box('#1a1a1a', x + ox, hh + 3.75, z + oz, 3.8, .3, .4, yaw).box('#e8501c', x + ox, hh + 3.3, z + oz, 3.2, .22, .3, yaw); }
      top = 6;
    } else if (def.kind === 'castle' || def.kind === 'himeji') {
      const wall = def.kind === 'himeji' ? '#f4f4f0' : '#f2f0ea', roof = def.kind === 'himeji' ? '#5a6a72' : '#3a7a5a', S2 = def.kind === 'himeji' ? 1.15 : 1;
      b.box('#8a8478', x, h + 4, z, 30 * S2, 8, 30 * S2).box('#6a6458', x, h + 8.2, z, 31 * S2, .4, 31 * S2);
      let y = h + 8.4; for (let i = 0; i < 5; i++) { const w = (22 - i * 3.6) * S2, hh = 3.4; b.box(wall, x, y + hh / 2, z, w, hh, w * .82); b.pyr(roof, x, y + hh, z, w + 3, 2.2, w * .82 + 3); y += hh + 1.6; }
      b.sph('#e0b030', x - 2, y + .4, z, .4, .8, .4).sph('#e0b030', x + 2, y + .4, z, .4, .8, .4);
      top = y + 3; C2(15 * S2, 15 * S2, h + 8.4); C2(11 * S2, 9 * S2, y);
    } else if (def.kind === 'torii') {
      const a = sp.face || 0, ca = Math.cos(a), sa = Math.sin(a);
      for (const s2 of [-1, 1]) { b.cyl('#d8301c', x + ca * s2 * 6, 6, z - sa * s2 * 6, .9, 16); b.cyl('#1a1a1a', x + ca * s2 * 6, -1, z - sa * s2 * 6, 1.05, 3); for (const t2 of [-1, 1]) b.cyl('#d8301c', x + ca * s2 * 6 + sa * t2 * 2.4, 4, z - sa * s2 * 6 + ca * t2 * 2.4, .45, 10); }
      b.box('#1a1a1a', x, 14.6, z, 19, 1, 1.6, a).box('#d8301c', x, 13.6, z, 17, .9, 1.3, a).box('#d8301c', x, 11.3, z, 14.5, .8, 1, a).box('#e8d8a0', x, 12.4, z, 1.6, 1.6, .3, a);
      top = 16; C2(7, 7, 16);
    } else if (def.kind === 'buddha') {
      const BR = '#5e7a6a'; b.box('#8a8478', x, h + 1, z, 12, 2, 10).sph(BR, x, h + 4.5, z, 5, 3, 4).sph(BR, x, h + 8.5, z - .5, 3.6, 4.5, 3).sph(BR, x, h + 13.2, z, 2.2, 2.5, 2.2).sph('#4e6a5a', x, h + 14.8, z, 1.2, .9, 1.2);
      for (const s2 of [-1, 1]) b.sph(BR, x + s2 * 2, h + 13.4, z, .4, 1.1, .4); b.sph(BR, x, h + 6.8, z + 2.8, 2.6, .8, 1);
      top = 17; C2(5.5, 4.5, h + 15);
    } else if (def.kind === 'clock') {
      b.box('#f4f0e8', x, h + 3, z, 12, 6, 8).pyr('#8a2a2a', x, h + 6, z, 13, 3, 9).box('#f4f0e8', x, h + 9.5, z + 2, 3.4, 7, 3.4).box('#2a2a30', x, h + 10.5, z + 3.75, 2.2, 2.2, .1).box('#f8f8f8', x, h + 10.5, z + 3.8, 1.8, 1.8, .05).pyr('#8a2a2a', x, h + 13, z + 2, 4, 2.6, 4);
      top = 16; C2(6, 4, h + 6);
    } else if (def.kind === 'peak') { b.box('#c8a868', x, h + 1, z, 3, 2, 2).box('#d22c1c', x, h + 2.4, z, .2, 1.2, 1.6); top = 6; }
    for (const c of cols) addCollider(c);
    const s = { id: def.id, name: def.name, desc: def.desc, x, z, y: h, top };
    sights.push(s);
    const lb = makeLabel('📍 ' + def.name, 2.4, { color: '#ffe9a8', bg: 'rgba(90,40,120,.85)', stroke: null }); lb.position.set(x, Math.max(h, 0) + top + 4, z); lb.userData.far = 400; scene.add(lb);
  }
  scene.add(b.mesh());
}
function R0() { return (sights.length * 1.7) % TAU; }
let sightT = 0;
function sightTick(dt) {
  if ((sightT -= dt) > 0) return; sightT = .5;
  const s = nearSight(P.pos, 45); if (!s) return; const f = S.sights || (S.sights = []);
  if (!f.includes(s.id)) { f.push(s.id); S.yen += 300; addXp(150); sfx('buy'); msg(`📍 Sehenswürdigkeit entdeckt: ${s.name}! +¥300 · Mach ein Foto für einen Bonus (📷)`, true); save(); }
}
function sightPhoto(s) { const f = S.sightPics || (S.sightPics = []); if (f.includes(s.id)) return; f.push(s.id); S.yen += 200; addXp(100); msg(`📸 Foto von ${s.name}! +¥200 · ${f.length}/${sights.length} Sehenswürdigkeiten fotografiert`, true); save(); }
function renderSights() {
  const f = S.sights || [], p = S.sightPics || [];
  return phoneHead('📍 Sehenswürdigkeiten') + `<p class="pnote">Entdecke berühmte Orte Japans: +¥300 beim ersten Besuch und +¥200 für das erste Foto dort. ${f.length}/${sights.length} entdeckt.</p>` +
    sights.map(s => { const ok = f.includes(s.id); return `<div class="scard"><div class="t">${ok ? '📍' : '❔'} ${ok ? esc(s.name) : '???'}</div><p>${esc(s.desc)}${ok ? (p.includes(s.id) ? ' · 📸 fotografiert' : ' · noch kein Foto') : ''}</p></div>`; }).join('');
}

/* ---------- Anime-Läden: Manga-Pakete mit Skin, Auto, Flugzeug und Boot ---------- */
const packChar = id => CHARS.findIndex(c => c.pack === id);
const hasPack = id => (S.packs || []).includes(id) || isAdmin();
const animeShops = [];
function buildAnimeShops() {
  const b = new PB();
  for (const nm of ['Tokio', 'Osaka', 'Kyoto', 'Sapporo', 'Fukuoka', 'Nagoya', 'Neo-Tokio']) {
    const p = placeBy[nm]; if (!p) continue;
    const sp = freeSpot(p.x, p.z, 26, 220, 9.5); if (!sp) continue;
    const yaw = Math.atan2(p.x - sp.x, p.z - sp.z), ca = Math.cos(yaw), sa = Math.sin(yaw), fx = Math.sin(yaw), fz = Math.cos(yaw), h = sp.h;
    const L = (lx, lz) => [sp.x + ca * lx + fx * lz, sp.z - sa * lx + fz * lz];
    const at = (c, lx, y, lz, w, hh, d) => { const [x, z] = L(lx, lz); b.box(c, x, h + y, z, w, hh, d, yaw); };
    at('#f6efe2', 0, 3, 0, 12, 6, 9); at('#ff4f8b', 0, 6.4, 0, 12.6, .8, 9.6); at('#1a1a22', 0, 7.6, 4.2, 9, 1.8, .4);
    at('#7fd0ff', 0, 2.6, 4.55, 9, 3.6, .1); at('#3a2a1e', 0, 1.6, 4.62, 2, 3.2, .08);
    PACKS.forEach((pk, i) => { const lx = -5.4 + (i % 4) * 3.6, top = i < 4; if (i % 4 === 1 || i % 4 === 2) return; at(pk.c1, lx, top ? 4.4 : 1.6, 4.62, 1.5, 2.1, .06); at(pk.c2, lx, top ? 4.1 : 1.3, 4.66, 1, .6, .04); });
    const [dx, dz] = L(0, 6.2), [lbx, lbz] = L(0, 4.6);
    addCollider({ x: sp.x, z: sp.z, hw: 6.4, hd: 6.4, top: h + 6.8 });
    const lb = makeLabel('📚 Anime-Laden', 2.8, { color: '#fff', bg: 'rgba(255,79,139,.9)', stroke: null }); lb.position.set(lbx, h + 10, lbz); scene.add(lb);
    animeShops.push({ name: nm, door: new T.Vector3(dx, h, dz) });
  }
  scene.add(b.mesh());
}
function animeInteract(consider) { for (const s of animeShops) consider(s.door, 4, '📚 Anime-Laden betreten', () => openAnime()); }
// Bilder: Fahrzeuge kurz in einer Mini-Szene fotografieren
const PK_IMG = {};
let pkScene = null, pkCam = null;
function pkThumb(key, make) {
  if (PK_IMG[key]) return PK_IMG[key];
  try {
    if (!pkScene) { pkScene = new T.Scene(); pkScene.background = new T.Color('#ffffff'); pkScene.add(new T.HemisphereLight(0xffffff, 0x8899aa, 1.1)); const d = new T.DirectionalLight(0xffffff, 1.2); d.position.set(5, 8, 6); pkScene.add(d); pkCam = new T.PerspectiveCamera(32, 1.5, .1, 400); }
    const m = make(); if (m.parent) m.parent.remove(m); m.position.set(0, 0, 0); m.rotation.set(0, .7, 0); pkScene.add(m); m.updateMatrixWorld(true);
    const bx = new T.Box3().setFromObject(m), c = bx.getCenter(new T.Vector3()), sz = bx.getSize(new T.Vector3()).length();
    pkCam.position.set(c.x + sz * .62, c.y + sz * .3, c.z + sz * .62); pkCam.lookAt(c); pkCam.aspect = 1.5; pkCam.updateProjectionMatrix();
    const W = canvas.width, H = canvas.height, s = Math.min(W / 300, H / 200, 1.5);
    const vw = Math.round(300 * s), vh = Math.round(200 * s), old = new T.Vector4(); renderer.getViewport(old);
    renderer.setScissorTest(true); renderer.setScissor(0, 0, vw / renderer.getPixelRatio(), vh / renderer.getPixelRatio()); renderer.setViewport(0, 0, vw / renderer.getPixelRatio(), vh / renderer.getPixelRatio());
    renderer.render(pkScene, pkCam);
    const cv = document.createElement('canvas'); cv.width = 300; cv.height = 200; cv.getContext('2d').drawImage(canvas, 0, H - vh, vw, vh, 0, 0, 300, 200);
    renderer.setScissorTest(false); renderer.setViewport(old);
    pkScene.remove(m); return (PK_IMG[key] = cv.toDataURL('image/jpeg', .85));
  } catch (e) { return ''; }
}
const pkItemImg = (pk, what) => pkThumb(pk.id + what, () => what === 'plane' ? planeMesh(pk.plane.base, pk.plane.col) : makeCar(pk[what].base, pk[what].col));
function skinImg(i) { const im = document.querySelector(`#chars .ch[data-i="${i}"] img`); return im ? im.src : ''; }
function packCover(pk, big) {
  const ci = packChar(pk.id), own = hasPack(pk.id);
  return `<div class="manga ${big ? 'big' : ''}" style="--c1:${pk.c1};--c2:${pk.c2};--ink:${pk.ink}"><div class="mlines"></div><div class="mvol">Bd.&nbsp;1</div><div class="mtitle">${pk.title}</div><div class="msub">${esc(pk.sub)}</div>` +
    `<img class="mhero" src="${skinImg(ci)}" alt=""><div class="memo">${pk.emo}</div><div class="mgenre">${esc(pk.genre)}</div>${(S.packs || []).includes(pk.id) ? '<div class="mprice own">✅ Gekauft</div>' : `<div class="mprice">¥${pk.price.toLocaleString('de-DE')}</div>`}</div>`;
}
let animeSel = null;
function openAnime(sel = null) {
  animeSel = sel; if (G.ui && G.ui !== 'lift') closeUI();
  const pk = sel && PACKS.find(p => p.id === sel);
  $('liftT').textContent = pk ? '📚 ' + pk.title : '📚 Anime-Laden';
  if (!pk) {
    $('liftB').innerHTML = `<p class="pnote">Manga-Pakete! In jedem Heft steckt ein <b>Skin</b>, ein <b>Auto</b>, ein <b>Flugzeug</b> und ein <b>Boot</b> im Stil der Reihe. Tippe auf ein Heft. · ¥ ${S.yen.toLocaleString('de-DE')}</p><div class="mshelf">${PACKS.map(p => `<button class="mbtn" data-pk="${p.id}">${packCover(p)}</button>`).join('')}</div>`;
    $('liftB').querySelectorAll('[data-pk]').forEach(x => x.onclick = () => openAnime(x.dataset.pk));
  } else {
    const own = hasPack(pk.id), ci = packChar(pk.id);
    const it = [['🧍 Skin', CHARS[ci].name, skinImg(ci), 'skin'], ['🚗 Auto', pk.car.name, pkItemImg(pk, 'car'), 'car'], ['✈️ Flugzeug', pk.plane.name, pkItemImg(pk, 'plane'), 'plane'], ['⛵ Boot', pk.boat.name, pkItemImg(pk, 'boat'), 'boat']];
    const worth = Math.round((CHARS[ci].stats.reduce((a, b2) => a + b2, 0) * 400 + VEH[pk.car.base].price + PLANE_INFO[pk.plane.base].price + VEH[pk.boat.base].price) * 1.35 / 1000) * 1000;
    $('liftB').innerHTML = `<div class="mdetail">${packCover(pk, true)}<div><p class="pnote"><b>${esc(pk.genre)}</b> · ${esc(CHARS[ci].desc)}</p><div class="mitems">${it.map(([t, n, img]) => `<div class="mitem ${own ? 'got' : ''}"><img src="${img}" alt=""><small>${t}</small><b>${esc(n)}</b></div>`).join('')}</div>` +
      (own ? `<p class="pnote">${(S.packs || []).includes(pk.id) ? '✅ Du besitzt dieses Paket.' : `👑 Als Admin kannst du alles aus diesem Paket gratis benutzen (normale Spieler zahlen ¥${pk.price.toLocaleString('de-DE')}).`} Fahrzeuge findest du im 🚘 Fahrzeugmenü (N), den Skin unter Handy → Skins.</p><div class="lfloors"><button class="opt on" data-pskin="1">🧍 ${esc(CHARS[ci].name)} spielen</button><button class="opt" data-pfleet="1">🚘 Fahrzeugmenü</button></div>`
        : `<p class="pnote">Einzeln wären die Sachen etwa ¥${worth.toLocaleString('de-DE')} wert – im Paket nur <b>¥${pk.price.toLocaleString('de-DE')}</b>.</p><div class="lfloors"><button class="opt on" data-pbuy="1" ${S.yen < pk.price ? 'disabled' : ''}>${S.yen < pk.price ? '¥' + pk.price.toLocaleString('de-DE') + ' – zu wenig Yen' : '🛒 Kaufen für ¥' + pk.price.toLocaleString('de-DE')}</button></div>`) +
      `<div class="lfloors"><button class="opt" data-pback="1">‹ Zurück zum Regal</button></div></div></div>`;
    const q = s2 => $('liftB').querySelector(s2);
    q('[data-pback]').onclick = () => openAnime();
    if (q('[data-pbuy]')) q('[data-pbuy]').onclick = () => buyPack(pk.id);
    if (q('[data-pskin]')) q('[data-pskin]').onclick = () => { S.char = ci; S.look = null; refreshPlayer(); closeUI(); msg('🧍 Du bist jetzt ' + CHARS[ci].name + '!', true); };
    if (q('[data-pfleet]')) q('[data-pfleet]').onclick = () => { closeUI(); openPhone('fleet'); };
  }
  if (G.ui !== 'lift') openUI('lift');
}
function buyPack(id) {
  const pk = PACKS.find(p => p.id === id); if (!pk || hasPack(id) && !isAdmin() || S.yen < pk.price) return;
  if ((S.packs || []).includes(id)) return;
  S.yen -= pk.price; (S.packs || (S.packs = [])).push(id); const ci = packChar(id); if (ci >= 0 && !S.skins.includes(ci)) S.skins.push(ci);
  sfx('buy'); addXp(300); save(); openAnime(id);
  const d = $('liftB').querySelector('.manga.big'); if (d) d.classList.add('mopen');
  $('liftB').querySelectorAll('.mitem').forEach((x, i) => { x.style.animationDelay = (.5 + i * .22) + 's'; x.classList.add('pop'); });
  particles.emit(_v.set(P.pos.x, P.pos.y + 2, P.pos.z), 80, pk.c2, { speed: 8, size: 1.4, life: 1, up: 3 });
  msg(`📚 ${pk.title} geöffnet! Skin, Auto, Flugzeug und Boot gehören jetzt dir.`, true);
}
// Livery: Emblem der Reihe auf beiden Seiten
const PK_TEX = {};
function addLivery(m, pk) {
  const tex = PK_TEX[pk.id] || (PK_TEX[pk.id] = (() => { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
    g.fillStyle = pk.c2; g.beginPath(); g.arc(128, 128, 122, 0, TAU); g.fill(); g.fillStyle = pk.ink; g.beginPath(); g.arc(128, 128, 104, 0, TAU); g.fill();
    g.font = '110px serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(pk.emo, 128, 112); g.fillStyle = pk.c2; g.font = 'bold 30px sans-serif'; g.fillText(pk.title.split(' ')[0].slice(0, 10), 128, 200);
    const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; return t; })());
  m.updateMatrixWorld(true); const inv = new T.Matrix4().copy(m.matrixWorld).invert(), bx = new T.Box3().setFromObject(m).applyMatrix4(inv), c = bx.getCenter(new T.Vector3()), sz = bx.getSize(new T.Vector3());
  const s = Math.min(sz.y * .55, sz.z * .3, 2.6), mat = new T.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  for (const sd of [1, -1]) { const d = new T.Mesh(new T.PlaneGeometry(s, s), mat); d.position.set(c.x + sd * (sz.x / 2 + .03), c.y + sz.y * .05, c.z); d.rotation.y = sd * Math.PI / 2; m.add(d); }
}
function summonPack(id, what, air) {
  const pk = PACKS.find(p => p.id === id); if (!pk || !hasPack(id)) return; const it = pk[what];
  if (what === 'plane') spawnSky(it.base, air, { col: it.col, pack: pk, name: it.name });
  else summonVehicle(it.base, { col: it.col, pack: pk, name: it.name });
}

/* ---------- Arcade-Hallen: Arcade-Automaten mit eigenen Minispielen ---------- */
const ARC_GAMES = [
  { id: 'run', name: 'Ninja-Lauf', icon: '🥷', col: '#7a3fb0', desc: 'Spring über Bambus und Steine. Je weiter, desto besser!', ctl: 'Springen: Leertaste / ↑ / Tippen (2× = Doppelsprung)', pay: s => Math.floor(s / 8) },
  { id: 'sushi', name: 'Sushi-Fang', icon: '🍣', col: '#e8452c', desc: 'Fang Sushi mit dem Teller – aber keine Kugelfische!', ctl: 'Bewegen: ← → / A D / Knöpfe', pay: s => s * 3 },
  { id: 'taiko', name: 'Taiko-Trommel', icon: '🥁', col: '#d4a017', desc: 'Schlag die Trommel genau, wenn die Note im Kreis ist.', ctl: 'Rot (Don): Leertaste / F / J · Blau (Ka): D / K · Knöpfe', pay: s => Math.floor(s / 25) },
  { id: 'shuri', name: 'Shuriken-Wurf', icon: '🎯', col: '#2f8a4a', desc: 'Triff die Oni-Scheiben in 40 Sekunden. Gold zählt 3-fach!', ctl: 'Bewegen: ← →, Werfen: Leertaste / Knopf', pay: s => s * 2 },
  { id: 'snake', name: 'Drachen-Schlange', icon: '🐉', col: '#c62f2f', desc: 'Friss Dango und werde immer länger. Nicht in dich selbst beißen!', ctl: 'Lenken: Pfeiltasten / WASD / Knöpfe', pay: s => s * 8 },
  { id: 'mem', name: 'Yōkai-Memory', icon: '🃏', col: '#3a8adf', desc: 'Finde alle Paare in 60 Sekunden. Weniger Züge = mehr Punkte.', ctl: 'Karten antippen / anklicken', pay: s => Math.floor(s / 4) },
  { id: 'stack', name: 'Pagoden-Turm', icon: '🏯', col: '#e0a020', desc: 'Stapel die Stockwerke genau übereinander. Wie hoch schaffst du es?', ctl: 'Fallen lassen: Leertaste / Tippen', pay: s => s * 14 },
  { id: 'whack', name: 'Tanuki-Klopfen', icon: '🦝', col: '#8b5a2b', desc: 'Klopf die Tanuki, bevor sie verschwinden – aber nicht die Katze!', ctl: 'Antippen / anklicken oder Tasten 1–9', pay: s => s * 4 },
];
const ARC_COST = 20, ARC_MAX = 400;
const ARC_PAD = { run: '<button data-ab="act" class="big">⬆ Springen</button>', taiko: '<button data-ab="don" class="big red">🔴 Don</button><button data-ab="ka" class="big blue">🔵 Ka</button>', sushi: '<button data-ab="l">◀</button><button data-ab="r">▶</button>', shuri: '<button data-ab="l">◀</button><button data-ab="act" class="big">🎯 Werfen</button><button data-ab="r">▶</button>',
  snake: '<button data-ab="l">◀</button><button data-ab="u">▲</button><button data-ab="d">▼</button><button data-ab="r">▶</button>', stack: '<button data-ab="act" class="big">⬇ Fallen lassen</button>' };
const AR = { game: null, st: null, raf: 0, keys: {}, btn: {}, last: 0, over: false };
const arcHalls = [];
function buildArcades() {
  const b = new PB(), glow = new PB();
  for (const nm of ['Tokio', 'Osaka', 'Neo-Tokio', 'Fukuoka', 'Sapporo', 'Hiroshima']) {
    const p = placeBy[nm]; if (!p) continue;
    const sp = freeSpot(p.x, p.z, 34, 240, 10.5); if (!sp) continue;
    const yaw = Math.atan2(p.x - sp.x, p.z - sp.z), ca = Math.cos(yaw), sa = Math.sin(yaw), fx = Math.sin(yaw), fz = Math.cos(yaw), h = sp.h;
    const L = (lx, lz) => [sp.x + ca * lx + fx * lz, sp.z - sa * lx + fz * lz];
    const at = (B, c, lx, y, lz, w, hh, d) => { const [x, z] = L(lx, lz); B.box(c, x, h + y, z, w, hh, d, yaw); };
    at(b, '#1a1428', 0, 3.5, 0, 14, 7, 10); at(b, '#120e1c', 0, 7.2, 0, 14.4, .5, 10.4);
    at(glow, '#ff3df0', 0, 6.6, 5.06, 14.2, .25, .1); at(glow, '#4ff6ff', 0, .35, 5.06, 14.2, .2, .1); at(glow, '#ffd23f', -7.06, 3.5, 0, .1, 7, .2); at(glow, '#ffd23f', 7.06, 3.5, 0, .1, 7, .2);
    at(glow, '#ff3df0', 0, 8.4, 4.6, 10, 1.9, .3); at(b, '#2a2040', 0, 2.2, 5.05, 3, 4.4, .1);
    for (const [lx, c] of [[-4.8, '#4ff6ff'], [4.8, '#3dff6b']]) { at(b, '#2a2040', lx, 2.6, 5.08, 3.2, 3, .06); at(glow, c, lx, 2.6, 5.12, 2.6, 2.2, .04); }
    addCollider({ x: sp.x, z: sp.z, hw: 7.2, hd: 7.2, top: h + 9.4 });
    const [dx, dz] = L(0, 6.6), [lx2, lz2] = L(0, 5);
    const lb = makeLabel('🕹 Arcade-Halle', 3, { color: '#fff', bg: 'rgba(122,40,180,.9)', stroke: null }); lb.position.set(lx2, h + 11.2, lz2); scene.add(lb);
    arcHalls.push({ name: nm, door: new T.Vector3(dx, h, dz) });
  }
  scene.add(b.mesh());
  scene.add(glow.mesh(new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false }), false));
}
function arcadeInteract(consider) { for (const a of arcHalls) consider(a.door, 4, '🕹 Arcade-Halle betreten', () => openArcade()); }
function openArcade() { if (G.ui) closeUI(); AR.game = null; arcMenu(); openUI('arcade'); }
function arcMenu() {
  cancelAnimationFrame(AR.raf); AR.game = null;
  const hs = S.arcade || {};
  $('arcade').querySelector('.arcin').innerHTML = `<div class="arch"><b>🕹 Arcade-Halle</b><span>¥ ${S.yen.toLocaleString('de-DE')}</span><button class="opt" id="arcx">✕ Raus</button></div><button class="brbanner" id="brgo"><b>⚔️ ARENA-BRAWL</b><span>Hauptmodus · online gegen andere Spieler · 3 Modi · ${BRAWLERS.length} Brawler</span><i>🏆 ${brS().tro}</i></button><p class="pnote">Arcade-Automaten: Jedes Spiel kostet <b>¥${ARC_COST}</b>. Je besser du spielst, desto mehr Yen gewinnst du (bis ¥${ARC_MAX} pro Spiel).</p>
    <div class="arcgrid">${ARC_GAMES.map(g => `<div class="arccab" style="--c:${g.col}"><div class="arcscr">${g.icon}</div><b>${g.name}</b><p>${g.desc}</p><small>🏆 Rekord: ${hs[g.id] || 0}</small><button class="opt on" data-arc="${g.id}" ${S.yen < ARC_COST ? 'disabled' : ''}>▶ Spielen · ¥${ARC_COST}</button></div>`).join('')}</div>`;
  $('arcade').querySelectorAll('[data-arc]').forEach(x => x.onclick = () => arcStart(x.dataset.arc));
  $('arcx').onclick = () => closeUI(); $('brgo').onclick = () => brawlLobby();
}
function arcStart(id) {
  if (S.yen < ARC_COST) { msg('Zu wenig Yen!'); return; }
  S.yen -= ARC_COST; sfx('coin'); const g = ARC_GAMES.find(x => x.id === id); AR.game = g; AR.over = false; AR.keys = {}; AR.btn = {};
  const two = id === 'taiko';
  $('arcade').querySelector('.arcin').innerHTML = `<div class="arch"><b>${g.icon} ${g.name}</b><span id="arcsc">0</span><button class="opt" id="arcback">‹ Menü</button></div><canvas id="arccv" width="480" height="300"></canvas>
    <div class="arcpad">${ARC_PAD[id] || ''}</div><small class="arcctl">${g.ctl}</small>`;
  $('arcback').onclick = () => arcMenu();
  $('arcade').querySelectorAll('[data-ab]').forEach(x => {
    const k = x.dataset.ab; x.addEventListener('pointerdown', e => { e.preventDefault(); AR.btn[k] = true; arcPress(k); });
    for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) x.addEventListener(ev, () => { AR.btn[k] = false; });
  });
  const cv = $('arccv'); cv.addEventListener('pointerdown', e => { e.preventDefault(); if (AR.over) return; const X = e.offsetX * 480 / cv.clientWidth, Y = e.offsetY * 300 / cv.clientHeight;
    if (id === 'run' || id === 'shuri' || id === 'stack' || id === 'fish') arcPress('act'); else if (id === 'brick') AR.tapped = true; else if (id === 'taiko') arcPress(X < 240 ? 'don' : 'ka'); else if (id === 'mem' || id === 'whack') ARC_PRESS[id](AR.st, 'tap', X, Y); });
  cv.addEventListener('pointermove', e => { if (id === 'brick' && e.pointerType !== 'mouse' || id === 'brick' && e.buttons === 0 && e.pointerType === 'mouse') AR.mouseX = e.offsetX * 480 / cv.clientWidth; });
  AR.mouseX = null; AR.tapped = false;
  AR.st = ARC_INIT[id](); AR.last = performance.now(); cancelAnimationFrame(AR.raf); AR.raf = requestAnimationFrame(arcLoop);
}
function arcPress(k) { if (!AR.game || AR.over) return; const f = ARC_PRESS[AR.game.id]; if (f) f(AR.st, k); }
function arcLoop(now) {
  if (G.ui !== 'arcade' || !AR.game) return;
  const dt = Math.min(.05, (now - AR.last) / 1000); AR.last = now;
  const cv = $('arccv'); if (!cv) return; const g = cv.getContext('2d'), st = AR.st;
  const inL = AR.keys.ArrowLeft || AR.keys.KeyA || AR.btn.l, inR = AR.keys.ArrowRight || AR.keys.KeyD && AR.game.id !== 'taiko' || AR.btn.r;
  if (!AR.over) { ARC_TICK[AR.game.id](st, dt, inL ? -1 : inR ? 1 : 0); if (st.dead) arcOver(); }
  ARC_DRAW[AR.game.id](g, st); $('arcsc').textContent = '⭐ ' + st.score;
  if (AR.over) { g.fillStyle = 'rgba(10,6,20,.75)'; g.fillRect(0, 0, 480, 300); g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = 'bold 30px sans-serif'; g.fillText(AR.res.rec ? '🏆 NEUER REKORD!' : 'GAME OVER', 240, 110); g.font = 'bold 22px sans-serif'; g.fillText('Punkte: ' + st.score, 240, 150); g.fillStyle = '#ffd23f'; g.fillText('+¥' + AR.res.y, 240, 186); g.textAlign = 'left'; }
  AR.raf = requestAnimationFrame(arcLoop);
}
function arcOver() {
  AR.over = true; const g = AR.game, sc = AR.st.score, hs = S.arcade || (S.arcade = {}), rec = sc > (hs[g.id] || 0);
  if (rec) hs[g.id] = sc; const y = Math.max(0, Math.min(ARC_MAX, g.pay(sc))); S.yen += y; if (y) addXp(Math.min(200, y)); save(); sfx(rec ? 'buy' : y ? 'coin2' : 'hurt');
  AR.res = { y, rec };
  const pad = $('arcade').querySelector('.arcpad'); if (pad) pad.innerHTML = `<button class="big" id="arcagain" ${S.yen < ARC_COST ? 'disabled' : ''}>🔁 Nochmal · ¥${ARC_COST}</button><button id="arcmenu2">‹ Andere Spiele</button>`;
  $('arcagain').onclick = () => arcStart(g.id); $('arcmenu2').onclick = () => arcMenu();
}
addEventListener('keydown', e => {
  if (G.ui !== 'arcade' || !AR.game) return;
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
  if (e.repeat) return; AR.keys[e.code] = true;
  if (AR.over) { if (e.code === 'Space' || e.code === 'Enter') { if (S.yen >= ARC_COST) arcStart(AR.game.id); } return; }
  const id = AR.game.id;
  if (id === 'run' && (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW')) arcPress('act');
  if (id === 'shuri' && (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW')) arcPress('act');
  if (id === 'taiko') { if (['Space', 'KeyF', 'KeyJ'].includes(e.code)) arcPress('don'); if (['KeyD', 'KeyK'].includes(e.code)) arcPress('ka'); }
  if (id === 'snake') { const m = { ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd', ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r' }[e.code]; if (m) arcPress(m); }
  if (id === 'stack' && (e.code === 'Space' || e.code === 'ArrowDown')) arcPress('act');
  if (['gp', 'fish', 'brick'].includes(id) && (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW')) arcPress('act');
  if (id === 'brick' && (e.code === 'ArrowLeft' || e.code === 'ArrowRight' || e.code === 'KeyA' || e.code === 'KeyD')) AR.mouseX = null;
  if (id === 'whack' && /^(Digit|Numpad)[1-9]$/.test(e.code)) ARC_PRESS.whack(AR.st, 'key', +e.code.slice(-1) - 1);
}, true);
addEventListener('keyup', e => { AR.keys[e.code] = false; }, true);
const arcEmo = (g, t, x, y, s) => { g.font = s + 'px serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, x, y); g.textAlign = 'left'; g.textBaseline = 'alphabetic'; };
const ARC_INIT = {
  run: () => ({ score: 0, y: 0, vy: 0, jumps: 0, obs: [], t: 0, sp: 220, next: 1, d: 0, dead: false, cl: [[60, 50], [250, 80], [400, 40]] }),
  sushi: () => ({ score: 0, x: 240, items: [], t: 0, next: .6, lives: 3, dead: false, fx: [] }),
  taiko: () => { const notes = []; let t = 2; for (let i = 0; i < 48; i++) { t += [.5, .5, .25, .75, .5, 1][(i * 7 + (i >> 2)) % 6] * (i > 24 ? .8 : 1); notes.push({ t, k: (i * 5 + (i >> 1)) % 3 === 0 ? 'ka' : 'don', hit: false }); } return { score: 0, t: 0, notes, combo: 0, best: 0, judge: '', jt: 0, dead: false, end: t + 1.5 }; },
  shuri: () => ({ score: 0, x: 240, stars: [], tg: [], t: 0, left: 40, next: .3, cd: 0, dead: false, fx: [] }),
  snake: () => { const s = { score: 0, body: [[8, 7], [7, 7], [6, 7]], dir: [1, 0], nd: [1, 0], acc: 0, step: .16, dead: false, food: null }; arcFood(s); return s; },
  mem: () => { const em = ['👻', '🦊', '🐉', '👹', '🐸', '🐱', '🌸', '🏮']; const d = em.concat(em).map(e => ({ e, open: false, done: false })); for (let i = d.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [d[i], d[j]] = [d[j], d[i]]; } return { score: 0, cards: d, sel: [], wait: 0, moves: 0, t: 0, left: 60, pairs: 0, dead: false }; },
  stack: () => ({ score: 0, tower: [{ x: 140, w: 200 }], cur: { x: 0, w: 200, v: 170 }, cam: 0, dead: false, fall: [], fx: [] }),
  whack: () => ({ score: 0, holes: Array.from({ length: 9 }, () => ({ k: null, t: 0, up: 0, hit: 0 })), t: 0, left: 30, next: .5, dead: false, fx: [] }),
};
function arcFood(s) { for (let i = 0; i < 200; i++) { const f = [Math.floor(Math.random() * 24), Math.floor(Math.random() * 15)]; if (!s.body.some(b => b[0] === f[0] && b[1] === f[1])) { s.food = f; return; } } }
const ARC_PRESS = {
  run: (s) => { if (s.jumps < 2) { s.vy = s.jumps ? 470 : 560; s.jumps++; sfx('jump'); } },
  taiko: (s, k) => {
    let best = null, bd = .2; for (const n of s.notes) if (!n.hit) { const d = Math.abs(n.t - s.t); if (d < bd) { bd = d; best = n; } }
    sfx(k === 'don' ? 'taiko' : 'hit');
    if (!best) return; if (best.k !== k) { s.combo = 0; s.judge = '✖ Falsche Farbe'; s.jt = .5; best.hit = true; return; }
    best.hit = true; const p = bd < .07; s.combo++; s.best = Math.max(s.best, s.combo); s.score += (p ? 300 : 120) + s.combo * 10; s.judge = p ? '✨ PERFEKT' : '👍 GUT'; s.jt = .5;
  },
  shuri: (s) => { if (s.cd > 0) return; s.cd = .28; s.stars.push({ x: s.x, y: 255 }); sfx('beam'); },
  snake: (s, k) => { const d = { u: [0, -1], d: [0, 1], l: [-1, 0], r: [1, 0] }[k]; if (d && (d[0] !== -s.dir[0] || d[1] !== -s.dir[1])) s.nd = d; },
  mem: (s, k, X, Y) => {
    if (s.wait > 0) return; const cx = Math.floor((X - 60) / 92), cy = Math.floor((Y - 10) / 72); if (cx < 0 || cx > 3 || cy < 0 || cy > 3) return;
    const c = s.cards[cy * 4 + cx]; if (c.open || c.done) return; c.open = true; s.sel.push(c); sfx('ding');
    if (s.sel.length === 2) { s.moves++; const [a, b] = s.sel; if (a.e === b.e) { a.done = b.done = true; s.sel = []; s.pairs++; sfx('coin'); if (s.pairs === 8) { s.score = Math.max(10, Math.round(s.left * 20 + Math.max(0, 30 - s.moves) * 30)); s.dead = true; } } else s.wait = .8; }
  },
  stack: (s) => {
    const top = s.tower[s.tower.length - 1], c = s.cur, l = Math.max(c.x, top.x), r = Math.min(c.x + c.w, top.x + top.w);
    if (r - l <= 2) { s.fall.push({ x: c.x, w: c.w, y: 0, vy: 0, lvl: s.tower.length }); s.dead = true; sfx('thud'); return; }
    if (Math.abs(c.x - top.x) < 4) { c.x = top.x; s.fx.push({ t: .6, txt: '✨ PERFEKT' }); sfx('ding'); }
    else { s.fall.push({ x: c.x < top.x ? c.x : r, w: c.w - (r - l), y: 0, vy: 0, lvl: s.tower.length }); sfx('hit'); }
    const nl = Math.max(c.x, top.x), nr = Math.min(c.x + c.w, top.x + top.w); s.tower.push({ x: nl, w: nr - nl }); s.score = s.tower.length - 1;
    s.cur = { x: s.tower.length % 2 ? 0 : 480 - (nr - nl), w: nr - nl, v: (s.tower.length % 2 ? 1 : -1) * (170 + s.score * 12) };
  },
  whack: (s, k, X, Y) => {
    let i = X; if (k === 'tap') { const cx = Math.floor((X - 90) / 100), cy = Math.floor((Y - 20) / 90); if (cx < 0 || cx > 2 || cy < 0 || cy > 2) return; i = cy * 3 + cx; }
    const h = s.holes[i]; if (!h || !h.k || h.hit) return; h.hit = .35;
    if (h.k === 'cat') { s.score = Math.max(0, s.score - 3); sfx('hurt'); s.fx.push({ i, t: .6, txt: '-3 🙀' }); } else { const p = h.k === 'gold' ? 3 : 1; s.score += p; sfx(h.k === 'gold' ? 'coin2' : 'hit'); s.fx.push({ i, t: .6, txt: '+' + p }); }
  },
};
const ARC_TICK = {
  run: (s, dt) => {
    s.t += dt; s.sp = 220 + s.t * 9; s.d += s.sp * dt; s.score = Math.floor(s.d / 10);
    s.vy -= 1500 * dt; s.y = Math.max(0, s.y + s.vy * dt); if (s.y === 0) { s.vy = 0; s.jumps = 0; }
    if ((s.next -= dt) <= 0) { const k = Math.random(); s.obs.push(k < .45 ? { x: 500, w: 18, h: 40, e: '🎋' } : k < .8 ? { x: 500, w: 26, h: 24, e: '🪨' } : { x: 500, w: 22, h: 22, e: '🏮', fly: 62 }); s.next = .75 + Math.random() * .9 - Math.min(.35, s.t * .006); }
    for (const o of s.obs) o.x -= s.sp * dt; s.obs = s.obs.filter(o => o.x > -40);
    for (const c of s.cl) { c[0] -= s.sp * .15 * dt; if (c[0] < -60) c[0] = 520; }
    const px = 80, py = 240 - s.y; for (const o of s.obs) { const oy = 240 - (o.fly || 0); if (Math.abs(o.x - px) < (o.w / 2 + 12) && py > oy - o.h + 4 && py - 34 < oy) { s.dead = true; sfx('hurt'); } }
  },
  sushi: (s, dt, mv) => {
    s.t += dt; s.x = clamp(s.x + mv * 330 * dt, 30, 450);
    if ((s.next -= dt) <= 0) { const bad = Math.random() < .22 + Math.min(.15, s.t * .004); s.items.push({ x: 20 + Math.random() * 440, y: -20, v: 110 + s.t * 4 + Math.random() * 60, bad, e: bad ? '🐡' : pick(['🍣', '🍙', '🍤', '🍥', '🥟']) }); s.next = Math.max(.28, .75 - s.t * .01); }
    for (const it of s.items) { it.y += it.v * dt; if (!it.gone && it.y > 250 && it.y < 280 && Math.abs(it.x - s.x) < 42) { it.gone = true; if (it.bad) { s.lives--; sfx('hurt'); s.fx.push({ x: it.x, y: 250, t: .6, txt: '💥' }); } else { s.score++; sfx('coin'); s.fx.push({ x: it.x, y: 240, t: .5, txt: '+1' }); } } if (!it.gone && !it.bad && it.y > 310) { it.gone = true; s.lives--; sfx('thud'); s.fx.push({ x: it.x, y: 285, t: .6, txt: '❌' }); } }
    s.items = s.items.filter(i => !i.gone && i.y < 320); for (const f of s.fx) f.t -= dt; s.fx = s.fx.filter(f => f.t > 0);
    if (s.lives <= 0) s.dead = true;
  },
  taiko: (s, dt) => {
    s.t += dt; s.jt -= dt;
    for (const n of s.notes) if (!n.hit && s.t - n.t > .2) { n.hit = true; n.miss = true; s.combo = 0; s.judge = '… Verpasst'; s.jt = .4; }
    if (s.t > s.end) s.dead = true;
  },
  shuri: (s, dt, mv) => {
    s.t += dt; s.left = Math.max(0, 40 - s.t); s.cd -= dt; s.x = clamp(s.x + mv * 340 * dt, 24, 456);
    if ((s.next -= dt) <= 0) { const lane = Math.floor(Math.random() * 3), dir = Math.random() < .5 ? 1 : -1, gold = Math.random() < .18; s.tg.push({ x: dir > 0 ? -30 : 510, y: 50 + lane * 52, v: dir * (80 + Math.random() * 90 + s.t * 2), gold }); s.next = .45 + Math.random() * .5; }
    for (const t of s.tg) t.x += t.v * dt; for (const st of s.stars) st.y -= 520 * dt;
    for (const st of s.stars) for (const t of s.tg) if (!t.hit && !st.hit && Math.abs(st.x - t.x) < 24 && Math.abs(st.y - t.y) < 22) { t.hit = st.hit = true; s.score += t.gold ? 3 : 1; sfx(t.gold ? 'ding' : 'hit'); s.fx.push({ x: t.x, y: t.y, t: .5, txt: t.gold ? '+3' : '+1' }); }
    s.stars = s.stars.filter(x => !x.hit && x.y > -20); s.tg = s.tg.filter(t => !t.hit && t.x > -60 && t.x < 540); for (const f of s.fx) f.t -= dt; s.fx = s.fx.filter(f => f.t > 0);
    if (s.left <= 0) s.dead = true;
  },
  snake: (s, dt) => {
    s.acc += dt; if (s.acc < s.step) return; s.acc = 0; s.dir = s.nd;
    const h = [s.body[0][0] + s.dir[0], s.body[0][1] + s.dir[1]];
    if (h[0] < 0 || h[0] > 23 || h[1] < 0 || h[1] > 14 || s.body.some(b => b[0] === h[0] && b[1] === h[1])) { s.dead = true; sfx('hurt'); return; }
    s.body.unshift(h); if (h[0] === s.food[0] && h[1] === s.food[1]) { s.score++; sfx('coin'); s.step = Math.max(.07, s.step - .004); arcFood(s); } else s.body.pop();
  },
  mem: (s, dt) => { s.t += dt; s.left = Math.max(0, 60 - s.t); if (s.wait > 0 && (s.wait -= dt) <= 0) { for (const c of s.sel) c.open = false; s.sel = []; } if (s.left <= 0 && !s.dead) { s.score = s.pairs * 25; s.dead = true; } },
  stack: (s, dt) => {
    const c = s.cur; c.x += c.v * dt; if (c.x > 480 - c.w * .2 && c.v > 0 || c.x < -c.w * .8 && c.v < 0) c.v = -c.v;
    s.cam += (Math.max(0, s.tower.length - 6) * 26 - s.cam) * Math.min(1, dt * 4);
    for (const f of s.fall) { f.vy += 900 * dt; f.y += f.vy * dt; } s.fall = s.fall.filter(f => f.y < 400); for (const f of s.fx) f.t -= dt; s.fx = s.fx.filter(f => f.t > 0);
  },
  whack: (s, dt) => {
    s.t += dt; s.left = Math.max(0, 30 - s.t);
    if ((s.next -= dt) <= 0) { const free = s.holes.filter(h => !h.k); if (free.length) { const h = pick(free), r = Math.random(); h.k = r < .15 ? 'cat' : r < .27 ? 'gold' : 'tanuki'; h.t = Math.max(.55, 1.2 - s.t * .02); h.up = 0; h.hit = 0; } s.next = Math.max(.25, .7 - s.t * .014); }
    for (const h of s.holes) if (h.k) { h.up = Math.min(1, h.up + dt * 8); if (h.hit) { if ((h.hit -= dt) <= 0) h.k = null; } else if ((h.t -= dt) <= 0) h.k = null; }
    for (const f of s.fx) f.t -= dt; s.fx = s.fx.filter(f => f.t > 0);
    if (s.left <= 0) s.dead = true;
  },
};
const ARC_DRAW = {
  run: (g, s) => {
    const sky = g.createLinearGradient(0, 0, 0, 300); sky.addColorStop(0, '#ff9a6a'); sky.addColorStop(1, '#ffe3b0'); g.fillStyle = sky; g.fillRect(0, 0, 480, 300);
    g.fillStyle = 'rgba(255,255,255,.8)'; for (const c of s.cl) { g.beginPath(); g.ellipse(c[0], c[1], 34, 12, 0, 0, TAU); g.fill(); }
    g.fillStyle = '#7a4a8a'; g.beginPath(); g.moveTo(0, 240); for (let x = 0; x <= 480; x += 40) g.lineTo(x, 190 + Math.sin((x + s.d * .2) * .02) * 22); g.lineTo(480, 240); g.fill();
    g.fillStyle = '#3a2a1e'; g.fillRect(0, 240, 480, 60); g.fillStyle = '#5a3a22'; for (let x = -(s.d % 40); x < 480; x += 40) g.fillRect(x, 244, 20, 4);
    for (const o of s.obs) arcEmo(g, o.e, o.x, 240 - (o.fly || 0) - o.h / 2, o.h + 10);
    g.save(); g.translate(80, 240 - s.y - 18); if (s.y > 0) g.rotate(Math.min(.6, s.t * 12 % TAU)); arcEmo(g, '🥷', 0, 0, 38); g.restore();
  },
  sushi: (g, s) => {
    g.fillStyle = '#f4e6c8'; g.fillRect(0, 0, 480, 300); g.fillStyle = '#e8d4a8'; for (let x = 0; x < 480; x += 40) g.fillRect(x, 0, 2, 300);
    g.fillStyle = '#8a2a1e'; g.fillRect(0, 0, 480, 26); arcEmo(g, '🏮', 30, 13, 20); arcEmo(g, '🏮', 450, 13, 20);
    for (const it of s.items) arcEmo(g, it.e, it.x, it.y, 32);
    g.fillStyle = '#1a1a1a'; g.beginPath(); g.ellipse(s.x, 268, 44, 10, 0, 0, TAU); g.fill(); g.fillStyle = '#f2f2f2'; g.beginPath(); g.ellipse(s.x, 265, 38, 7, 0, 0, TAU); g.fill();
    for (const f of s.fx) { g.globalAlpha = Math.min(1, f.t * 2); g.fillStyle = '#c62f2f'; g.font = 'bold 20px sans-serif'; g.fillText(f.txt, f.x - 10, f.y - (.6 - f.t) * 40); g.globalAlpha = 1; }
    g.font = '20px serif'; g.fillText('❤️'.repeat(Math.max(0, s.lives)), 8, 50);
  },
  taiko: (g, s) => {
    g.fillStyle = '#2a0f0a'; g.fillRect(0, 0, 480, 300); g.fillStyle = '#4a1e12'; g.fillRect(0, 110, 480, 80);
    g.strokeStyle = '#ffd23f'; g.lineWidth = 4; g.beginPath(); g.arc(70, 150, 30, 0, TAU); g.stroke(); g.lineWidth = 2; g.beginPath(); g.arc(70, 150, 20, 0, TAU); g.stroke();
    for (const n of s.notes) { if (n.hit && !n.miss) continue; const x = 70 + (n.t - s.t) * 260; if (x < -30 || x > 520) continue; g.globalAlpha = n.miss ? .3 : 1; g.fillStyle = n.k === 'don' ? '#e8452c' : '#3a8adf'; g.beginPath(); g.arc(x, 150, 22, 0, TAU); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 3; g.stroke(); g.globalAlpha = 1; }
    arcEmo(g, '🥁', 70, 240, 54);
    if (s.jt > 0) { g.fillStyle = '#fff'; g.font = 'bold 26px sans-serif'; g.textAlign = 'center'; g.fillText(s.judge, 240, 80); g.textAlign = 'left'; }
    g.fillStyle = '#ffd23f'; g.font = 'bold 18px sans-serif'; g.fillText('Combo ' + s.combo, 360, 250); g.fillStyle = '#fff'; g.font = '14px sans-serif'; g.fillText('🔴 Don = Leertaste/F/J   🔵 Ka = D/K', 130, 285);
  },
  shuri: (g, s) => {
    g.fillStyle = '#2c4a2a'; g.fillRect(0, 0, 480, 300); g.fillStyle = '#3a5e36'; for (let i = 0; i < 3; i++) g.fillRect(0, 28 + i * 52, 480, 44);
    for (const t of s.tg) { g.fillStyle = t.gold ? '#ffd23f' : '#c8a070'; g.beginPath(); g.arc(t.x, t.y, 20, 0, TAU); g.fill(); g.strokeStyle = '#5a3a22'; g.lineWidth = 3; g.stroke(); arcEmo(g, '👹', t.x, t.y + 1, 22); }
    for (const st of s.stars) { g.save(); g.translate(st.x, st.y); g.rotate(st.y * .1); arcEmo(g, '✴️', 0, 0, 20); g.restore(); }
    for (const f of s.fx) { g.globalAlpha = Math.min(1, f.t * 2); g.fillStyle = '#fff'; g.font = 'bold 20px sans-serif'; g.fillText(f.txt, f.x - 10, f.y - (.5 - f.t) * 40); g.globalAlpha = 1; }
    arcEmo(g, '🥷', s.x, 270, 36); g.fillStyle = '#fff'; g.font = 'bold 18px sans-serif'; g.fillText('⏱ ' + Math.ceil(s.left) + ' s', 400, 290);
  },
  snake: (g, s) => {
    g.fillStyle = '#1d3a2a'; g.fillRect(0, 0, 480, 300); g.fillStyle = '#244a34'; for (let x = 0; x < 24; x++) for (let y = 0; y < 15; y++) if ((x + y) % 2) g.fillRect(x * 20, y * 20, 20, 20);
    arcEmo(g, '🍡', s.food[0] * 20 + 10, s.food[1] * 20 + 11, 18);
    s.body.forEach((b, i) => { g.fillStyle = i % 2 ? '#e0a020' : '#c62f2f'; g.beginPath(); g.arc(b[0] * 20 + 10, b[1] * 20 + 10, i ? 9 : 10, 0, TAU); g.fill(); });
    arcEmo(g, '🐲', s.body[0][0] * 20 + 10, s.body[0][1] * 20 + 10, 20);
  },
  mem: (g, s) => {
    g.fillStyle = '#14284f'; g.fillRect(0, 0, 480, 300);
    s.cards.forEach((c, i) => { const x = 60 + (i % 4) * 92, y = 10 + Math.floor(i / 4) * 72; g.fillStyle = c.done ? '#2f8a4a' : c.open ? '#f2f2f2' : '#c62f2f'; g.beginPath(); g.roundRect ? g.roundRect(x, y, 84, 64, 8) : g.rect(x, y, 84, 64); g.fill();
      if (c.open || c.done) arcEmo(g, c.e, x + 42, y + 33, 34); else { g.strokeStyle = '#ffd23f'; g.lineWidth = 2; g.strokeRect(x + 8, y + 8, 68, 48); arcEmo(g, '⛩', x + 42, y + 33, 24); } });
    g.fillStyle = '#fff'; g.font = 'bold 14px sans-serif'; g.fillText('⏱ ' + Math.ceil(s.left) + ' s', 6, 296); g.fillText('Züge: ' + s.moves, 400, 296);
  },
  stack: (g, s) => {
    const sky = g.createLinearGradient(0, 0, 0, 300); sky.addColorStop(0, '#2a3a7a'); sky.addColorStop(1, '#ff9a6a'); g.fillStyle = sky; g.fillRect(0, 0, 480, 300);
    const Y = lvl => 280 - lvl * 26 + s.cam, cols = ['#c62f2f', '#f2ead8'];
    g.fillStyle = '#3a2a1e'; g.fillRect(0, Y(0) + 26, 480, 40);
    s.tower.forEach((b, i) => { const y = Y(i); if (y > 320) return; g.fillStyle = cols[i % 2]; g.fillRect(b.x, y, b.w, 22); g.fillStyle = '#2a2a33'; g.fillRect(b.x - 6, y - 4, b.w + 12, 5); });
    for (const f of s.fall) { g.fillStyle = '#c62f2f'; g.globalAlpha = .8; g.fillRect(f.x, Y(f.lvl) + f.y, f.w, 22); g.globalAlpha = 1; }
    if (!s.dead) { const c = s.cur, y = Y(s.tower.length); g.fillStyle = cols[s.tower.length % 2]; g.fillRect(c.x, y, c.w, 22); g.fillStyle = '#2a2a33'; g.fillRect(c.x - 6, y - 4, c.w + 12, 5); }
    for (const f of s.fx) { g.fillStyle = '#ffd23f'; g.font = 'bold 22px sans-serif'; g.textAlign = 'center'; g.fillText(f.txt, 240, 60); g.textAlign = 'left'; }
  },
  whack: (g, s) => {
    g.fillStyle = '#5a8a3a'; g.fillRect(0, 0, 480, 300);
    s.holes.forEach((h, i) => { const x = 140 + (i % 3) * 100, y = 75 + Math.floor(i / 3) * 90;
      g.fillStyle = '#2a1a0e'; g.beginPath(); g.ellipse(x, y + 18, 36, 12, 0, 0, TAU); g.fill();
      if (h.k) { g.save(); g.beginPath(); g.rect(x - 40, y - 50, 80, 68); g.clip(); arcEmo(g, h.k === 'cat' ? '🐱' : '🦝', x, y + 40 - h.up * 42, 44); if (h.k === 'gold') arcEmo(g, '👑', x, y + 14 - h.up * 42, 20); if (h.hit) arcEmo(g, '💥', x, y - 6, 34); g.restore(); }
      g.fillStyle = 'rgba(255,255,255,.35)'; g.font = 'bold 11px sans-serif'; g.fillText(String(i + 1), x - 32, y + 30); });
    for (const f of s.fx) { const x = 140 + (f.i % 3) * 100, y = 75 + Math.floor(f.i / 3) * 90; g.fillStyle = '#fff'; g.font = 'bold 18px sans-serif'; g.fillText(f.txt, x - 14, y - 40 - (.6 - f.t) * 30); }
    g.fillStyle = '#fff'; g.font = 'bold 16px sans-serif'; g.fillText('⏱ ' + Math.ceil(s.left) + ' s', 8, 22);
  },
};

// ---- weitere Arcade-Spiele ----
const ARC_GAMES2 = [
  { id: 'race', name: 'Highway-Flucht', icon: '🏎', col: '#ff3df0', desc: 'Rase über den Neon-Highway, weich den Autos aus und sammle Münzen!', ctl: 'Lenken: ← → / A D / Knöpfe', pay: s => Math.floor(s / 6) },
  { id: 'gp', name: 'Neon-Grand-Prix', icon: '🏁', col: '#4ff6ff', desc: 'Kurvige Rennstrecke! Bleib auf der Straße und überhole die Gegner in 60 Sekunden.', ctl: 'Lenken: ← →, Turbo: Leertaste / Knopf', pay: s => Math.floor(s / 12) },
  { id: 'space', name: 'Yōkai-Invasion', icon: '👾', col: '#3dff6b', desc: 'Yōkai-Ufos greifen an! Schieß sie ab und weich den Feuerbällen aus.', ctl: 'Bewegen: ← →, Schießen: Leertaste halten', pay: s => Math.floor(s / 5) },
  { id: 'brick', name: 'Laternen-Brecher', icon: '🏮', col: '#ff7a1a', desc: 'Lass den Ball abprallen und zerschlage alle Laternen.', ctl: 'Bewegen: ← → / Maus / Finger', pay: s => Math.floor(s / 3) },
  { id: 'jump', name: 'Wolken-Hüpfer', icon: '☁️', col: '#9ad0ff', desc: 'Hüpf von Wolke zu Wolke immer höher in den Himmel!', ctl: 'Lenken: ← → / A D / Knöpfe', pay: s => Math.floor(s / 5) },
  { id: 'fish', name: 'Koi-Angeln', icon: '🎣', col: '#ffd23f', desc: 'Wirf den Haken im richtigen Moment und fang goldene Koi. 45 Sekunden!', ctl: 'Haken werfen: Leertaste / Tippen', pay: s => s * 3 },
];
const neon = (g, c, b = 12) => { g.shadowColor = c; g.shadowBlur = b; };
const noNeon = g => { g.shadowBlur = 0; };
function arcCar(g, x, y, c, w = 26, h = 44, flip) { neon(g, c, 14); g.fillStyle = c; g.beginPath(); g.roundRect ? g.roundRect(x - w / 2, y - h / 2, w, h, 6) : g.rect(x - w / 2, y - h / 2, w, h); g.fill(); noNeon(g); g.fillStyle = 'rgba(10,10,30,.85)'; g.fillRect(x - w / 2 + 4, y + (flip ? 4 : -h / 2 + 8), w - 8, 10); g.fillStyle = '#fff'; g.fillRect(x - w / 2 + 3, y + (flip ? h / 2 - 4 : -h / 2), 5, 3); g.fillRect(x + w / 2 - 8, y + (flip ? h / 2 - 4 : -h / 2), 5, 3); }
Object.assign(ARC_PAD, { race: '<button data-ab="l">◀</button><button data-ab="r">▶</button>', gp: '<button data-ab="l">◀</button><button data-ab="act" class="big">🔥 Turbo</button><button data-ab="r">▶</button>', space: '<button data-ab="l">◀</button><button data-ab="act" class="big">💥 Feuer</button><button data-ab="r">▶</button>', brick: '<button data-ab="l">◀</button><button data-ab="r">▶</button>', jump: '<button data-ab="l">◀</button><button data-ab="r">▶</button>', fish: '<button data-ab="act" class="big">🎣 Haken werfen</button>' });
Object.assign(ARC_INIT, {
  race: () => ({ score: 0, x: 240, d: 0, sp: 260, cars: [], coins: 0, items: [], next: .5, nextC: 1, dead: false, t: 0, fx: [] }),
  gp: () => ({ score: 0, x: 240, d: 0, sp: 0, t: 0, left: 60, rivals: [0, 1, 2, 3, 4, 5].map(i => ({ d: 220 + i * 420, off: (i % 3 - 1) * 40, sp: 230 + i * 12, passed: false })), pass: 0, dead: false, boost: 3, bt: 0, off: false }),
  space: () => ({ score: 0, x: 240, shots: [], en: [], bombs: [], cd: 0, wave: 0, lives: 3, inv: 0, dead: false, t: 0, fx: [] }),
  brick: () => { const s = { score: 0, px: 240, bx: 240, by: 240, vx: 150, vy: -220, held: true, bricks: [], lives: 3, lvl: 1, dead: false }; arcBricks(s); return s; },
  jump: () => { const pl = []; for (let i = 0; i < 9; i++) pl.push({ x: 40 + Math.random() * 400, y: 280 - i * 38, w: 64, mv: 0 }); pl[0].x = 240; return { score: 0, x: 240, y: 250, vy: -420, pl, cam: 0, max: 0, dead: false }; },
  fish: () => ({ score: 0, t: 0, left: 45, hook: { y: 40, st: 'idle', got: null }, fish: [], next: .2, dead: false, fx: [] }),
});
function arcBricks(s) { s.bricks = []; const cols = ['#ff3df0', '#ff7a1a', '#ffd23f', '#3dff6b', '#4ff6ff']; for (let r = 0; r < 5; r++) for (let c = 0; c < 8; c++) s.bricks.push({ x: 24 + c * 54, y: 30 + r * 22, c: cols[r], hp: r === 0 && s.lvl > 1 ? 2 : 1 }); s.held = true; }
Object.assign(ARC_PRESS, {
  gp: (s) => { if (s.boost > 0 && s.bt <= 0) { s.boost--; s.bt = 1.6; sfx('beam'); } },
  space: () => { },
  brick: (s) => { if (s.held) { s.held = false; s.vy = -240 - s.lvl * 20; } },
  fish: (s) => { if (s.hook.st === 'idle') { s.hook.st = 'down'; sfx('wind'); } },
});
Object.assign(ARC_TICK, {
  race: (s, dt, mv) => {
    s.t += dt; s.sp = 260 + s.t * 7; s.d += s.sp * dt; s.x = clamp(s.x + mv * 300 * dt, 100, 380); s.score = Math.floor(s.d / 10) + s.coins * 25;
    if ((s.next -= dt) <= 0) { const lane = Math.floor(Math.random() * 4); s.cars.push({ x: 129 + lane * 74, y: -50, v: 60 + Math.random() * 90, sw: Math.random() < .25 + Math.min(.2, s.t * .005) ? (lane < 2 ? 1 : -1) : 0, c: pick(['#ff3d3d', '#ffd23f', '#3dff6b', '#4ff6ff', '#b07cff']) }); s.next = Math.max(.32, .9 - s.t * .012) * (.6 + Math.random() * .7); }
    if ((s.nextC -= dt) <= 0) { s.items.push({ x: 129 + Math.floor(Math.random() * 4) * 74, y: -20 }); s.nextC = 1.2 + Math.random(); }
    for (const c of s.cars) { c.y += (s.sp - c.v) * dt; if (c.sw && c.y > 40 && c.y < 200) c.x = clamp(c.x + c.sw * 60 * dt, 129, 351); } for (const it of s.items) it.y += s.sp * dt;
    for (const c of s.cars) if (Math.abs(c.x - s.x) < 41 && Math.abs(c.y - 250) < 58) { s.dead = true; sfx('boom'); }
    for (const it of s.items) if (!it.got && Math.abs(it.x - s.x) < 30 && Math.abs(it.y - 250) < 36) { it.got = true; s.coins++; sfx('coin'); }
    s.cars = s.cars.filter(c => c.y < 360); s.items = s.items.filter(i => !i.got && i.y < 330);
  },
  gp: (s, dt, mv) => {
    s.t += dt; s.left = Math.max(0, 60 - s.t); s.bt -= dt;
    const cx = d => 240 + Math.sin(d * .0021) * 110 + Math.sin(d * .0007) * 50, road = 150;
    s.x = clamp(s.x + mv * 290 * dt, 20, 460); s.off = Math.abs(s.x - cx(s.d + 60)) > road / 2 - 10;
    const top = (s.off ? 160 : 380) * (s.bt > 0 ? 1.45 : 1); s.sp += ((top > s.sp ? 140 : -260)) * dt; s.sp = clamp(s.sp, 0, top + 1);
    s.d += s.sp * dt;
    for (const r of s.rivals) { r.d += r.sp * dt; const ry = 250 - (r.d - s.d) * .9, rx = cx(r.d + 60) + r.off; if (Math.abs(ry - 250) < 36 && Math.abs(rx - s.x) < 24) { s.sp *= .5; r.d += 30; sfx('thud'); } if (!r.passed && r.d < s.d - 40) { r.passed = true; s.pass++; sfx('ding'); } if (r.passed && r.d < s.d - 500) { r.d = s.d + 500 + Math.random() * 300; r.passed = false; r.sp = 240 + Math.random() * 90 + s.t * 2; } }
    s.score = Math.floor(s.d / 10) + s.pass * 60; if (s.left <= 0) s.dead = true;
  },
  space: (s, dt, mv) => {
    s.t += dt; s.cd -= dt; s.inv -= dt; s.x = clamp(s.x + mv * 320 * dt, 20, 460);
    if ((AR.keys.Space || AR.btn.act) && s.cd <= 0) { s.cd = .22; s.shots.push({ x: s.x, y: 255 }); sfx('zap'); }
    if (!s.en.length) { s.wave++; for (let r = 0; r < 3; r++) for (let c = 0; c < 7; c++) s.en.push({ x: 70 + c * 56, y: 30 + r * 36, e: ['👻', '👾', '👹'][r], ph: Math.random() * 6 }); }
    const spd = 30 + s.wave * 12; for (const e of s.en) { e.ph += dt; e.x += Math.sin(e.ph * 1.5) * spd * dt; e.y += (4 + s.wave * 2) * dt; if (Math.random() < dt * (.06 + s.wave * .02)) s.bombs.push({ x: e.x, y: e.y + 10 }); if (e.y > 240) s.dead = true; }
    for (const sh of s.shots) sh.y -= 460 * dt; for (const b of s.bombs) b.y += 170 * dt;
    for (const sh of s.shots) for (const e of s.en) if (!e.hit && !sh.hit && Math.abs(sh.x - e.x) < 20 && Math.abs(sh.y - e.y) < 18) { e.hit = sh.hit = true; s.score += 10 * s.wave; sfx('hit'); s.fx.push({ x: e.x, y: e.y, t: .4 }); }
    for (const b of s.bombs) if (!b.hit && s.inv <= 0 && Math.abs(b.x - s.x) < 18 && Math.abs(b.y - 262) < 16) { b.hit = true; s.lives--; s.inv = 1.2; sfx('hurt'); if (s.lives <= 0) s.dead = true; }
    s.en = s.en.filter(e => !e.hit); s.shots = s.shots.filter(x => !x.hit && x.y > -10); s.bombs = s.bombs.filter(b => !b.hit && b.y < 310); for (const f of s.fx) f.t -= dt; s.fx = s.fx.filter(f => f.t > 0);
  },
  brick: (s, dt, mv) => {
    if (AR.mouseX != null) s.px = clamp(AR.mouseX, 40, 440); s.px = clamp(s.px + mv * 380 * dt, 40, 440);
    if (s.held) { s.bx = s.px; s.by = 262; if (AR.keys.Space || AR.btn.l || AR.btn.r || AR.tapped) { s.held = false; s.vy = -240 - s.lvl * 20; s.vx = (Math.random() - .5) * 260; AR.tapped = false; } return; }
    s.bx += s.vx * dt; s.by += s.vy * dt;
    if (s.bx < 6 || s.bx > 474) { s.vx = -s.vx; s.bx = clamp(s.bx, 6, 474); } if (s.by < 6) { s.vy = Math.abs(s.vy); }
    if (s.vy > 0 && s.by > 262 && s.by < 276 && Math.abs(s.bx - s.px) < 44) { s.vy = -Math.abs(s.vy) * 1.02; s.vx = (s.bx - s.px) * 6; sfx('hit'); }
    if (s.by > 310) { s.lives--; sfx('hurt'); if (s.lives <= 0) { s.dead = true; return; } s.held = true; }
    for (const b of s.bricks) if (b.hp > 0 && s.bx > b.x - 4 && s.bx < b.x + 52 && s.by > b.y - 4 && s.by < b.y + 20) { b.hp--; s.vy = -s.vy; s.score += 10; sfx('ding'); break; }
    if (!s.bricks.some(b => b.hp > 0)) { s.lvl++; s.score += 100; sfx('buy'); arcBricks(s); }
  },
  jump: (s, dt, mv) => {
    s.x += mv * 300 * dt; if (s.x < -10) s.x = 490; if (s.x > 490) s.x = -10;
    s.vy += 900 * dt; const oy = s.y; s.y += s.vy * dt;
    if (s.vy > 0) for (const p of s.pl) if (oy <= p.y && s.y >= p.y && Math.abs(s.x - p.x) < p.w / 2 + 6) { s.vy = p.boost ? -720 : -470; s.y = p.y; sfx(p.boost ? 'beam' : 'jump'); break; }
    for (const p of s.pl) if (p.mv) { p.x += p.mv * dt; if (p.x < 40 || p.x > 440) p.mv = -p.mv; }
    const target = Math.min(s.cam, s.y - 150); s.cam = target; s.max = Math.max(s.max, -s.y + 250); s.score = Math.floor(s.max / 5);
    s.pl = s.pl.filter(p => p.y < s.cam + 320);
    let top = Math.min(...s.pl.map(p => p.y)); while (top > s.cam - 60) { top -= 34 + Math.random() * 26 + Math.min(20, s.score / 40); const hard = s.score > 120; s.pl.push({ x: 40 + Math.random() * 400, y: top, w: hard ? 50 : 64, mv: hard && Math.random() < .35 ? 70 : 0, boost: Math.random() < .07 }); }
    if (s.y > s.cam + 330) { s.dead = true; sfx('hurt'); }
  },
  fish: (s, dt) => {
    s.t += dt; s.left = Math.max(0, 45 - s.t); const h = s.hook;
    if ((s.next -= dt) <= 0) { const r = Math.random(), dir = Math.random() < .5 ? 1 : -1; s.fish.push({ x: dir > 0 ? -30 : 510, y: 110 + Math.random() * 170, v: dir * (60 + Math.random() * 90), k: r < .12 ? 'gold' : r < .24 ? 'boot' : 'koi' }); s.next = .5 + Math.random() * .6; }
    for (const f of s.fish) f.x += f.v * dt; s.fish = s.fish.filter(f => f.x > -60 && f.x < 540 && !f.caught);
    if (h.st === 'down') { h.y += 260 * dt; for (const f of s.fish) if (Math.abs(f.x - 240) < 22 && Math.abs(f.y - h.y) < 16) { h.got = f.k; f.caught = true; h.st = 'up'; sfx(f.k === 'boot' ? 'thud' : 'coin'); break; } if (h.y > 290) h.st = 'up'; }
    else if (h.st === 'up') { h.y -= 340 * dt; if (h.y <= 40) { h.y = 40; h.st = 'idle'; if (h.got) { const p = h.got === 'gold' ? 5 : h.got === 'koi' ? 1 : -2; s.score = Math.max(0, s.score + p); s.fx.push({ t: .8, txt: (p > 0 ? '+' : '') + p + (h.got === 'boot' ? ' 🥾' : ' 🐟') }); if (p > 0) sfx('ding'); } h.got = null; } }
    for (const f of s.fx) f.t -= dt; s.fx = s.fx.filter(f => f.t > 0); if (s.left <= 0) s.dead = true;
  },
});
Object.assign(ARC_DRAW, {
  race: (g, s) => {
    g.fillStyle = '#0a0618'; g.fillRect(0, 0, 480, 300); g.fillStyle = '#16102a'; g.fillRect(92, 0, 296, 300);
    neon(g, '#ff3df0'); g.fillStyle = '#ff3df0'; g.fillRect(88, 0, 4, 300); g.fillRect(388, 0, 4, 300); noNeon(g);
    g.fillStyle = 'rgba(79,246,255,.7)'; for (let l = 1; l < 4; l++) for (let y = -(s.d % 50); y < 300; y += 50) g.fillRect(92 + l * 74 - 2, y, 4, 24);
    for (const it of s.items) { neon(g, '#ffd23f'); arcEmo(g, '🪙', it.x, it.y, 22); noNeon(g); }
    for (const c of s.cars) arcCar(g, c.x, c.y, c.c, 46, 66, true);
    arcCar(g, s.x, 250, '#4ff6ff', 40, 60); g.fillStyle = '#fff'; g.font = 'bold 14px monospace'; g.fillText(Math.round(s.sp * .6) + ' km/h', 6, 20); g.fillText('🪙 ' + s.coins, 420, 20);
  },
  gp: (g, s) => {
    g.fillStyle = '#071a14'; g.fillRect(0, 0, 480, 300);
    const cx = d => 240 + Math.sin(d * .0021) * 110 + Math.sin(d * .0007) * 50;
    for (let y = 300; y >= 0; y -= 6) { const d = s.d + 60 + (250 - y) / .9, x = cx(d), str = Math.floor(d / 40) % 2; g.fillStyle = str ? '#22223a' : '#1c1c30'; g.fillRect(x - 75, y, 150, 6); g.fillStyle = str ? '#ff3d3d' : '#f2f2f2'; g.fillRect(x - 81, y, 6, 6); g.fillRect(x + 75, y, 6, 6); }
    const fd = Math.ceil((s.d + 60) / 1500) * 1500, fy = 250 - (fd - s.d - 60) * .9; if (fy > 0) { for (let i = 0; i < 10; i++) { g.fillStyle = i % 2 ? '#000' : '#fff'; g.fillRect(cx(fd) - 75 + i * 15, fy, 15, 8); } }
    for (const r of s.rivals) { const ry = 250 - (r.d - s.d) * .9; if (ry > -40 && ry < 340) arcCar(g, cx(r.d + 60) + r.off, ry, ['#ffd23f', '#3dff6b', '#b07cff', '#ff7a1a', '#ff3df0', '#ff3d3d'][s.rivals.indexOf(r)]); }
    if (s.bt > 0) { neon(g, '#ff7a1a', 20); arcEmo(g, '🔥', s.x, 280, 22); noNeon(g); }
    arcCar(g, s.x, 250, '#4ff6ff');
    g.fillStyle = '#fff'; g.font = 'bold 14px monospace'; g.fillText(Math.round(s.sp * .6) + ' km/h' + (s.off ? '  ⚠ Neben der Strecke!' : ''), 6, 20); g.fillText('⏱ ' + Math.ceil(s.left) + 's  🏎 ' + s.pass + ' überholt  🔥×' + s.boost, 6, 292);
  },
  space: (g, s) => {
    g.fillStyle = '#05030f'; g.fillRect(0, 0, 480, 300); g.fillStyle = '#fff'; for (let i = 0; i < 40; i++) { const y = (i * 53 + s.t * 30 * (1 + i % 3)) % 300; g.fillRect((i * 97) % 480, y, 2, 2); }
    for (const e of s.en) arcEmo(g, e.e, e.x, e.y, 26);
    neon(g, '#3dff6b'); g.fillStyle = '#3dff6b'; for (const sh of s.shots) g.fillRect(sh.x - 2, sh.y - 8, 4, 12); noNeon(g);
    neon(g, '#ff3d3d'); g.fillStyle = '#ff7a1a'; for (const b of s.bombs) { g.beginPath(); g.arc(b.x, b.y, 5, 0, TAU); g.fill(); } noNeon(g);
    for (const f of s.fx) arcEmo(g, '💥', f.x, f.y, 30 * (1 - f.t));
    if (s.inv <= 0 || (s.t * 10 | 0) % 2) { neon(g, '#4ff6ff', 16); arcEmo(g, '🚀', s.x, 266, 30); noNeon(g); }
    g.font = '16px serif'; g.fillText('❤️'.repeat(Math.max(0, s.lives)), 6, 22); g.fillStyle = '#fff'; g.font = 'bold 13px monospace'; g.fillText('Welle ' + s.wave, 400, 20);
  },
  brick: (g, s) => {
    g.fillStyle = '#0d0818'; g.fillRect(0, 0, 480, 300);
    for (const b of s.bricks) if (b.hp > 0) { neon(g, b.c, 10); g.fillStyle = b.c; g.fillRect(b.x, b.y, 48, 16); noNeon(g); g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(b.x + 4, b.y + 4, 40, 2); g.fillRect(b.x + 4, b.y + 10, 40, 2); if (b.hp > 1) { g.strokeStyle = '#fff'; g.strokeRect(b.x + 1, b.y + 1, 46, 14); } }
    neon(g, '#4ff6ff', 14); g.fillStyle = '#4ff6ff'; g.fillRect(s.px - 40, 268, 80, 8); g.fillStyle = '#fff'; g.beginPath(); g.arc(s.bx, s.by, 6, 0, TAU); g.fill(); noNeon(g);
    g.font = '15px serif'; g.fillText('❤️'.repeat(Math.max(0, s.lives)), 6, 296); g.fillStyle = '#fff'; g.font = 'bold 13px monospace'; g.fillText('Level ' + s.lvl, 400, 294);
    if (s.held) { g.textAlign = 'center'; g.font = 'bold 15px sans-serif'; g.fillText('Leertaste / Tippen = Ball los!', 240, 200); g.textAlign = 'left'; }
  },
  jump: (g, s) => {
    const sky = g.createLinearGradient(0, 0, 0, 300), k = clamp(s.max / 3000, 0, 1); sky.addColorStop(0, k > .5 ? '#140a3a' : '#3a7adf'); sky.addColorStop(1, k > .5 ? '#5a2a8a' : '#bfe4ff'); g.fillStyle = sky; g.fillRect(0, 0, 480, 300);
    for (const p of s.pl) { const y = p.y - s.cam; g.fillStyle = p.boost ? '#ffe14a' : p.mv ? '#d0e8ff' : '#fff'; g.beginPath(); g.ellipse(p.x, y + 4, p.w / 2, 8, 0, 0, TAU); g.fill(); g.beginPath(); g.ellipse(p.x - p.w / 5, y, p.w / 4, 7, 0, 0, TAU); g.ellipse(p.x + p.w / 6, y - 2, p.w / 4, 8, 0, 0, TAU); g.fill(); if (p.boost) arcEmo(g, '⭐', p.x, y - 12, 14); }
    arcEmo(g, s.vy < 0 ? '🐸' : '🐸', s.x, s.y - s.cam - 14, 30); g.fillStyle = '#fff'; g.font = 'bold 14px monospace'; g.fillText('Höhe ' + Math.floor(s.max / 10) + ' m', 6, 20);
  },
  fish: (g, s) => {
    g.fillStyle = '#9ad0ff'; g.fillRect(0, 0, 480, 80); g.fillStyle = '#2a6aa8'; g.fillRect(0, 80, 480, 220); g.fillStyle = 'rgba(255,255,255,.15)'; for (let i = 0; i < 12; i++) g.fillRect((i * 47 + s.t * 20) % 500 - 20, 90 + (i * 37) % 200, 30, 2);
    g.fillStyle = '#5a3a22'; g.fillRect(200, 60, 80, 20); arcEmo(g, '🧒', 240, 44, 30);
    for (const f of s.fish) { g.save(); g.translate(f.x, f.y); if (f.v < 0) g.scale(-1, 1); arcEmo(g, f.k === 'boot' ? '🥾' : '🐟', 0, 0, f.k === 'gold' ? 30 : 26); g.restore(); if (f.k === 'gold') { neon(g, '#ffd23f', 18); arcEmo(g, '✨', f.x, f.y - 14, 12); noNeon(g); } }
    g.strokeStyle = '#eee'; g.lineWidth = 1; g.beginPath(); g.moveTo(240, 50); g.lineTo(240, s.hook.y); g.stroke(); arcEmo(g, s.hook.got ? (s.hook.got === 'boot' ? '🥾' : '🐟') : '🪝', 240, s.hook.y + 6, 18);
    for (const f of s.fx) { g.fillStyle = '#fff'; g.font = 'bold 22px sans-serif'; g.fillText(f.txt, 270, 50 - (.8 - f.t) * 30); }
    g.fillStyle = '#fff'; g.font = 'bold 14px monospace'; g.fillText('⏱ ' + Math.ceil(s.left) + ' s', 6, 20);
  },
});
ARC_GAMES.push(...ARC_GAMES2);

/* ---------- Arena-Brawl: Hauptmodus der Arcade-Halle (3D-Arena, 30 Brawler, online mit anderen Spielern) ---------- */
const BRC = (f, outfit, hair, hairC, top, bottom, acc1, extras = [], o = {}) => Object.assign({ f, skin: '#f1c7a8', hair, hairC, eye: '#3a2416', outfit, top, bottom, shoe: '#1a1a1a', acc1, shirt: '#f2f2f2', extras }, o);
const RAR = { s: ['Start', '#9aa3ad', 0], r: ['Selten', '#3dff6b', 3000], u: ['Super-Selten', '#3d8bff', 6000], e: ['Episch', '#b07cff', 10000], m: ['Mythisch', '#ff3d5a', 15000], l: ['Legendär', '#ffd23f', 25000] };
// a = Angriff, s = Super. t = Typ: shot, lob, melee, wave, charge, tele, leap, zone, strike, shield, rage, vortex, heal
const BRAWLERS = [
  { n: 'Hikari', e: '⚡', role: 'Blitz-Schützin', r: 's', hp: 3600, sp: 190, rl: .8, a: { t: 'shot', n: 3, d: .07, v: 680, range: 440, dmg: 400, r: 6 }, s: { t: 'shot', n: 12, sp: .9, v: 640, range: 460, dmg: 380, r: 6 }, ad: 'Drei schnelle Blitzschüsse', sd: 'Blitzsalve: 12 Schüsse im Fächer', c: BRC(1, 'jacket', 'ponytail', '#ffd23f', '#1f2a5a', '#1a1a22', '#ffd23f', ['stripes']) },
  { n: 'Gonta', e: '🐻', role: 'Bären-Tank', r: 's', hp: 6200, sp: 172, rl: 1.1, sc: .07, a: { t: 'shot', n: 5, sp: .45, v: 560, range: 250, dmg: 360, r: 7 }, s: { t: 'charge', dist: 330, dmg: 1500, r: 46 }, ad: 'Schrotladung auf kurze Distanz', sd: 'Bären-Ansturm: rammt alle Gegner', c: BRC(0, 'armor', 'buzz', '#5a3a22', '#6a4a2a', '#3a2a1a', '#c9a227', [], { scale: 1.12, skin: '#c08159' }) },
  { n: 'Yumi', e: '🏹', role: 'Scharfschützin', r: 'r', hp: 2700, sp: 182, rl: 1.3, a: { t: 'shot', n: 1, v: 950, range: 720, dmg: 1250, r: 6 }, s: { t: 'shot', n: 1, v: 1300, range: 900, dmg: 2100, r: 16, pierce: 1 }, ad: 'Weiter, starker Pfeil', sd: 'Durchbohrender Strahl durch alle Gegner', c: BRC(1, 'hakama', 'long', '#1a1a1a', '#2f6a4a', '#1a1a22', '#e8e8e8') },
  { n: 'Bakudan', e: '💣', role: 'Bombenwerfer', r: 'r', hp: 3000, sp: 180, rl: 1.2, a: { t: 'lob', n: 1, range: 470, dmg: 1050, r: 68, T: .7 }, s: { t: 'lob', n: 1, range: 520, dmg: 2000, r: 125, T: .9 }, ad: 'Bombe fliegt über Wände', sd: 'Riesenbombe mit großer Explosion', c: BRC(0, 'hoodie', 'mohawk', '#ff7a1a', '#3a3a44', '#2a2a33', '#ff7a1a', ['glasses']) },
  { n: 'Kitsune', e: '🦊', role: 'Fuchs-Ninja', r: 'u', hp: 4200, sp: 218, rl: .7, a: { t: 'melee', range: 95, arc: 1.6, dmg: 1050 }, s: { t: 'tele', dist: 290, dmg: 1500, r: 90 }, ad: 'Schneller Klingenhieb', sd: 'Teleport-Schlag hinter den Gegner', c: BRC(1, 'ninja', 'ponytail', '#ff7a1a', '#c8581a', '#2a1a12', '#f2f2f2', ['scarf']) },
  { n: 'Yuki', e: '❄️', role: 'Eis-Magierin', r: 'u', hp: 3200, sp: 185, rl: 1.0, a: { t: 'shot', n: 1, v: 560, range: 520, dmg: 700, r: 9, slow: 1.6 }, s: { t: 'zone', range: 450, r: 140, T: 4, dps: 500, slow: 1 }, ad: 'Eiskugel verlangsamt Gegner', sd: 'Schneesturm-Feld: Schaden und langsam', c: BRC(1, 'robe', 'long', '#e8f4ff', '#bfe4ff', '#e8f4ff', '#4fc3ff', ['aura'], { glow: '#9ad0ff', eye: '#4fc3ff' }) },
  { n: 'Ryu', e: '🐉', role: 'Drachenfeuer', r: 'e', hp: 4800, sp: 180, rl: .9, sc: .05, a: { t: 'shot', n: 6, sp: .3, v: 520, range: 220, dmg: 210, r: 11, pierce: 1, fire: 1 }, s: { t: 'shot', n: 1, v: 520, range: 500, dmg: 1400, r: 16, ex: 100, exd: 1000, fire: 1 }, ad: 'Flammenwerfer, brennt durch Gegner', sd: 'Feuerball, der explodiert', c: BRC(0, 'armor', 'spiky', '#c62f2f', '#7a1f1f', '#2a1a1a', '#ffd23f', ['cape'], { glow: '#ff7a1a' }) },
  { n: 'Sakura', e: '🌸', role: 'Heilerin', r: 'u', hp: 3400, sp: 188, rl: .85, regen: 2, a: { t: 'shot', n: 2, sp: .12, v: 600, range: 480, dmg: 520, r: 7 }, s: { t: 'zone', range: 0, r: 160, T: 4, hps: 700 }, ad: 'Zwei Blütenschüsse', sd: 'Heilblüten heilen dein Team', c: BRC(1, 'miko', 'twintails', '#ff9ad0', '#f6f4ef', '#ff6aa8', '#ff9ad0', ['earrings']) },
  { n: 'Raijin', e: '🥁', role: 'Donner-Trommler', r: 'e', hp: 4400, sp: 182, rl: 1.0, a: { t: 'wave', r: 125, dmg: 800 }, s: { t: 'strike', range: 480, r: 95, dmg: 1700, stun: 1.2, T: .6 }, ad: 'Donner-Schockwelle um dich herum', sd: 'Blitzeinschlag – Gegner sind betäubt', c: BRC(0, 'hakama', 'spiky', '#f2f2f2', '#3a2a6a', '#1a1a22', '#ffd23f', ['headband'], { glow: '#ffd23f' }) },
  { n: 'Tengu', e: '🪶', role: 'Wind-Krieger', r: 'e', hp: 3800, sp: 196, rl: 1.0, a: { t: 'shot', n: 3, sp: .35, v: 600, range: 380, dmg: 450, r: 8, boom: 1 }, s: { t: 'leap', dist: 340, dmg: 1600, r: 110, T: .55 }, ad: 'Bumerang-Fächer, kommt zurück', sd: 'Sturmsprung mit Landung', c: BRC(0, 'robe', 'long', '#1a1a1a', '#c62f2f', '#1a1a22', '#1a1a1a', ['cape']) },
  { n: 'Kappa', e: '🐢', role: 'Wasser-Panzer', r: 'r', hp: 5600, sp: 175, rl: 1.0, a: { t: 'shot', n: 1, v: 520, range: 400, dmg: 1000, r: 13 }, s: { t: 'shield', T: 3.5 }, ad: 'Große Wasserkugel', sd: 'Panzer-Schild: kaum Schaden für 3,5 s', c: BRC(0, 'jacket', 'buzz', '#2f8a4a', '#2f8a4a', '#1d3a2a', '#9ad0a8', ['cap'], { skin: '#9ad0a8' }) },
  { n: 'Oni', e: '👹', role: 'Keulen-Riese', r: 'm', hp: 7000, sp: 168, rl: 1.2, a: { t: 'melee', range: 115, arc: 2.2, dmg: 1400 }, s: { t: 'rage', T: 5 }, ad: 'Riesiger Keulenschlag', sd: 'Wut: schneller und mehr Schaden', c: BRC(0, 'armor', 'mohawk', '#1a1a1a', '#7a2a2a', '#2a1a1a', '#c9a227', [], { scale: 1.2, skin: '#c64a3a' }) },
  { n: 'Momo', e: '🍑', role: 'Pfirsich-Werferin', r: 'r', hp: 3100, sp: 186, rl: 1.1, a: { t: 'lob', n: 3, range: 420, dmg: 450, r: 50, T: .65 }, s: { t: 'lob', n: 1, range: 460, dmg: 900, r: 110, T: .8, zone: { r: 110, T: 3, dps: 350, slow: 1 } }, ad: 'Drei kleine Pfirsich-Bomben', sd: 'Klebrige Saft-Pfütze', c: BRC(1, 'dress', 'bob', '#ff9a6a', '#ffb08a', '#ff7a5a', '#3dd46b') },
  { n: 'Shiro', e: '🐺', role: 'Wolfsjäger', r: 'u', hp: 3900, sp: 200, rl: .75, a: { t: 'shot', n: 2, d: .1, v: 760, range: 460, dmg: 520, r: 6 }, s: { t: 'rage', T: 4.5 }, ad: 'Doppelschuss', sd: 'Jagdfieber: superschnell', c: BRC(0, 'coat', 'swept', '#e8e8f0', '#e8e8f0', '#5a5a64', '#4fc3ff', ['scarf']) },
  { n: 'Hana', e: '🌺', role: 'Giftblume', r: 'e', hp: 3300, sp: 186, rl: 1.0, a: { t: 'shot', n: 1, v: 600, range: 500, dmg: 450, r: 8, poi: 300 }, s: { t: 'zone', range: 460, r: 150, T: 5, dps: 450 }, ad: 'Giftdorn: Schaden über Zeit', sd: 'Giftgarten-Feld', c: BRC(1, 'dress', 'long', '#7a3fb0', '#3a8a3a', '#1d3a2a', '#ff6aa8', ['necklace']) },
  { n: 'Kaze', e: '🌪', role: 'Sturm-Mönch', r: 'm', hp: 4000, sp: 192, rl: 1.0, a: { t: 'shot', n: 1, v: 650, range: 520, dmg: 700, r: 12, pierce: 1 }, s: { t: 'vortex', range: 460, r: 160, dmg: 900, pull: 1 }, ad: 'Windklinge, fliegt durch Gegner', sd: 'Wirbelsturm zieht Gegner zusammen', c: BRC(0, 'robe', 'buzz', '#2a2a2a', '#c8d8e8', '#8a9aa8', '#4ff6ff', ['aura'], { glow: '#c9fff1' }) },
  { n: 'Tetsu', e: '🛡', role: 'Samurai-Wächter', r: 'r', hp: 5200, sp: 178, rl: .95, a: { t: 'shot', n: 3, sp: .2, v: 600, range: 330, dmg: 480, r: 7 }, s: { t: 'shield', T: 4 }, ad: 'Drei Wurfklingen', sd: 'Samurai-Schild', c: BRC(0, 'armor', 'long', '#1a1a1a', '#2a3f6b', '#1a1a22', '#c9a227', ['sword']) },
  { n: 'Neko', e: '🐱', role: 'Katzen-Diebin', r: 'u', hp: 3500, sp: 225, rl: .6, a: { t: 'melee', range: 85, arc: 1.4, dmg: 800 }, s: { t: 'charge', dist: 360, dmg: 1200, r: 40 }, ad: 'Blitzschnelle Krallen', sd: 'Katzensprint durch die Gegner', c: BRC(1, 'hoodie', 'bob', '#1a1a1a', '#1a1a1a', '#2a2a33', '#ffd23f', ['hood']) },
  { n: 'Akane', e: '🔥', role: 'Feuer-Tänzerin', r: 'e', hp: 3400, sp: 192, rl: 1.0, a: { t: 'shot', n: 2, sp: .15, v: 560, range: 420, dmg: 450, r: 8, ex: 55, exd: 300, fire: 1 }, s: { t: 'wave', r: 220, dmg: 1500 }, ad: 'Explodierende Feuerfunken', sd: 'Feuerring um dich herum', c: BRC(1, 'idol', 'twintails', '#c62f2f', '#c62f2f', '#1a1a22', '#ffd23f', [], { glow: '#ff7a1a' }) },
  { n: 'Gin', e: '🔫', role: 'Revolver-Rōnin', r: 'm', hp: 3600, sp: 190, rl: 1.1, a: { t: 'shot', n: 6, d: .05, sp: .1, v: 820, range: 420, dmg: 230, r: 5 }, s: { t: 'shot', n: 1, v: 900, range: 620, dmg: 1600, r: 12, ex: 90, exd: 900 }, ad: 'Sechs schnelle Schüsse', sd: 'Explosiv-Kugel', c: BRC(0, 'coat', 'messy', '#9aa3ad', '#3a2a1a', '#1a1a1a', '#c9a227', ['scar']) },
  { n: 'Hoshi', e: '⭐', role: 'Stern-Idol', r: 'm', hp: 3300, sp: 190, rl: .9, a: { t: 'shot', n: 1, v: 600, range: 440, dmg: 650, r: 10, boom: 1 }, s: { t: 'heal', r: 260, amt: 2200 }, ad: 'Stern-Bumerang', sd: 'Sternenlied heilt das ganze Team', c: BRC(1, 'idol', 'twintails', '#ffe14a', '#ff6aa8', '#ffffff', '#ffe14a', ['earrings']) },
  { n: 'Kuro', e: '🌑', role: 'Schatten-Assassine', r: 'l', hp: 3800, sp: 214, rl: .7, a: { t: 'melee', range: 100, arc: 1.6, dmg: 1150 }, s: { t: 'leap', dist: 380, dmg: 1800, r: 100, T: .45 }, ad: 'Schattenklinge', sd: 'Schattensprung auf den Gegner', c: BRC(0, 'ninja', 'messy', '#1a1a1a', '#14141c', '#14141c', '#8a4fff', ['hood', 'aura'], { glow: '#8a4fff', eye: '#8a4fff' }) },
  { n: 'Mizu', e: '💧', role: 'Regen-Magierin', r: 'e', hp: 3200, sp: 186, rl: 1.1, a: { t: 'lob', n: 1, range: 460, dmg: 750, r: 75, T: .7, slow: 1.2 }, s: { t: 'zone', range: 470, r: 180, T: 4, dps: 300, slow: 1 }, ad: 'Wasserbombe, macht langsam', sd: 'Regenwolke über einem großen Feld', c: BRC(1, 'robe', 'long', '#3a8adf', '#1f4e9c', '#14284f', '#4fc3ff') },
  { n: 'Daichi', e: '🪨', role: 'Erd-Golem', r: 'm', hp: 6600, sp: 165, rl: 1.2, a: { t: 'wave', r: 150, dmg: 900, slow: 1 }, s: { t: 'strike', range: 420, r: 140, dmg: 1600, stun: 1.5, T: .7 }, ad: 'Erdstampfer macht langsam', sd: 'Felssturz mit Betäubung', c: BRC(0, 'armor', 'buzz', '#5a4a3a', '#6a5a4a', '#4a3a2a', '#8a7a5a', [], { scale: 1.18, skin: '#9a8a7a' }) },
  { n: 'Sora', e: '☁️', role: 'Wolken-Pilotin', r: 'u', hp: 3000, sp: 194, rl: 1.2, a: { t: 'shot', n: 1, v: 1000, range: 640, dmg: 1000, r: 7, pierce: 1 }, s: { t: 'leap', dist: 460, dmg: 1100, r: 120, T: .7 }, ad: 'Laser durch alle Gegner', sd: 'Wolkensprung weit über die Karte', c: BRC(1, 'jacket', 'bob', '#3a2416', '#3a7adf', '#1f2a36', '#f2f2f2', ['glasses']) },
  { n: 'Tama', e: '🎯', role: 'Bogen-Meisterin', r: 'e', hp: 2900, sp: 186, rl: 1.2, a: { t: 'shot', n: 3, sp: .16, v: 880, range: 620, dmg: 560, r: 6 }, s: { t: 'shot', n: 5, sp: .5, v: 1000, range: 700, dmg: 900, r: 9, pierce: 1 }, ad: 'Drei Pfeile auf einmal', sd: 'Pfeilregen durch alle Gegner', c: BRC(1, 'hakama', 'ponytail', '#8b3a2b', '#f2f2f2', '#c62f2f', '#c9a227') },
  { n: 'Raiko', e: '🌩', role: 'Blitz-Ninja', r: 'l', hp: 3600, sp: 216, rl: .8, a: { t: 'shot', n: 1, v: 1100, range: 500, dmg: 800, r: 7, pierce: 1, slow: .6 }, s: { t: 'tele', dist: 330, dmg: 1600, r: 110 }, ad: 'Blitzstrahl, schockt kurz', sd: 'Blitzteleport mit Einschlag', c: BRC(0, 'ninja', 'spiky', '#ffd23f', '#1a1a2e', '#1a1a2e', '#ffd23f', ['scarf', 'aura'], { glow: '#ffd23f' }) },
  { n: 'Fuji', e: '🗻', role: 'Berg-Mönch', r: 'u', hp: 5400, sp: 176, rl: 1.0, a: { t: 'melee', range: 105, arc: 2.0, dmg: 1100 }, s: { t: 'shield', T: 4 }, ad: 'Mönchsstab-Schlag', sd: 'Bergruhe: großer Schutz', c: BRC(0, 'robe', 'buzz', '#2a2a2a', '#e0a020', '#c88a1a', '#c62f2f', ['necklace']) },
  { n: 'Kaiju', e: '🦖', role: 'Mini-Monster', r: 'l', hp: 6000, sp: 180, rl: .9, sc: .05, a: { t: 'shot', n: 6, sp: .35, v: 500, range: 230, dmg: 230, r: 12, pierce: 1, fire: 1 }, s: { t: 'charge', dist: 380, dmg: 1800, r: 52 }, ad: 'Atom-Atem', sd: 'Monster-Ansturm', c: BRC(0, 'hoodie', 'spiky', '#2f8a4a', '#2f8a4a', '#1d3a2a', '#9ad0a8', ['hood'], { scale: 1.1, skin: '#7ac08a' }) },
  { n: 'Ume', e: '🍡', role: 'Dango-Koch', r: 'r', hp: 4000, sp: 182, rl: 1.1, a: { t: 'lob', n: 2, range: 430, dmg: 600, r: 60, T: .65 }, s: { t: 'zone', range: 0, r: 170, T: 4, hps: 650 }, ad: 'Zwei Dango-Bomben', sd: 'Picknick heilt dein Team', c: BRC(0, 'jacket', 'swept', '#3a2416', '#f2f2f2', '#2a2a33', '#ff9ad0', ['headband']) },
];
const AB_MODES = { ball: { n: 'Tor-Ball', e: '⚽', d: '3 gegen 3. Lauf über den Ball, dann schießt du ihn mit Angriff (Super = Kracher). 2 Tore gewinnen!' }, team: { n: 'Team-Duell', e: '⚔️', d: '3 gegen 3. Das Team mit zuerst 10 K.o.s gewinnt.' }, crys: { n: 'Kristall-Rausch', e: '💎', d: '3 gegen 3. Sammelt zuerst zusammen 10 Kristalle aus der Mitte!' }, ffa: { n: 'Letzter Ninja', e: '🥷', d: 'Jeder gegen jeden. Das Gift kommt näher – wer zuletzt steht, gewinnt!' } };
let AW = 1500, AH = 1000; const PR = 20, SC3 = 1 / 20;
const BR = { on: false };
const brS = () => S.brawl || (S.brawl = { own: [0, 1], sel: 0, tro: 0, wins: 0, mode: 'team' });
function brOwn(i) { return brS().own.includes(i) || isAdmin(); }
const brPrice = i => RAR[BRAWLERS[i].r][2];
/* --- Lobby --- */
function brawlLobby(note = '') {
  const B = brS(), b = BRAWLERS[B.sel], R = RAR[b.r];
  $('arcade').querySelector('.arcin').classList.add('wide');
  $('arcade').querySelector('.arcin').innerHTML = `<div class="arch"><b>⚔️ Arena-Brawl</b><span>🏆 ${B.tro} · ¥ ${S.yen.toLocaleString('de-DE')}</span><button class="opt" id="brback">‹ Arcade</button></div>${note ? `<p class="pnote">${note}</p>` : ''}
    <div class="brtop"><div class="brsel" style="--rc:${R[1]}"><img id="brbig" src="${brThumb(B.sel)}" alt=""><div><small style="color:${R[1]}">${R[0]}</small><b>${b.e} ${b.n}</b><i>${b.role}</i><p>❤️ ${b.hp} · 👟 ${b.sp}</p><p>🔫 <b>Angriff:</b> ${b.ad}</p><p>🌟 <b>Super:</b> ${b.sd}</p></div></div>
    <div class="brmodes">${Object.entries(AB_MODES).map(([k, m]) => `<button class="brmode ${B.mode === k ? 'on' : ''}" data-brm="${k}"><b>${m.e} ${m.n}</b><small>${m.d}</small></button>`).join('')}<button class="brplay" id="brplay">▶ SPIELEN</button><div class="brlobb"><button class="opt" id="brmk">👥 Lobby erstellen</button><button class="opt" id="brjn">🔑 Code eingeben</button></div><small class="pnote">Online gegen echte Spieler (wenn welche suchen) – sonst kämpfen Bots mit.</small></div></div>
    <div class="sub2">Brawler (${BRAWLERS.filter((x, i) => brOwn(i)).length}/${BRAWLERS.length})</div><div class="brgrid">${BRAWLERS.map((x, i) => { const own = brOwn(i), rr = RAR[x.r]; return `<button class="brcard ${i === B.sel ? 'on' : ''} ${own ? '' : 'lock'}" data-brc="${i}" style="--rc:${rr[1]}"><img data-brt="${i}" alt=""><b>${x.e} ${x.n}</b><small>${own ? x.role : '¥' + rr[2].toLocaleString('de-DE')}</small></button>`; }).join('')}</div>`;
  $('brback').onclick = () => { $('arcade').querySelector('.arcin').classList.remove('wide'); arcMenu(); };
  $('arcade').querySelectorAll('[data-brm]').forEach(x => x.onclick = () => { B.mode = x.dataset.brm; save(); brawlLobby(); });
  $('arcade').querySelectorAll('[data-brc]').forEach(x => x.onclick = () => brPick(+x.dataset.brc));
  $('brplay').onclick = () => brQueue();
  $('brmk').onclick = () => { if (!brOnline()) return; BR.queue = true; BR.lob = { wait: 1 }; netSend({ t: 'lobmk', mode: B.mode, hero: B.sel }); brLobView(); };
  $('brjn').onclick = () => { if (!brOnline()) return; brJoinView(); };
  const imgs = [...$('arcade').querySelectorAll('[data-brt]')]; let k = 0;
  const step = () => { if (!$('arcade').contains(imgs[0]) && imgs.length) return; for (let j = 0; j < 3 && k < imgs.length; j++, k++) imgs[k].src = brThumb(+imgs[k].dataset.brt); if (k < imgs.length) setTimeout(step, 30); };
  step();
}
let BR_GRAD = null, BR_OUT = null;
function brToon(root, outline = true) { // Comic-Look: Toon-Schattierung + dicke schwarze Umrisse + großer Kopf
  if (!BR_GRAD) { const d = new Uint8Array([70, 150, 230]); BR_GRAD = new T.DataTexture(d, 3, 1, T.RedFormat); BR_GRAD.minFilter = BR_GRAD.magFilter = T.NearestFilter; BR_GRAD.needsUpdate = true; BR_OUT = new T.MeshBasicMaterial({ color: '#141018', side: T.BackSide }); }
  const ms = []; root.traverse(o => { if (o.isMesh && !o.userData.out) ms.push(o); });
  for (const m of ms) {
    const om = m.material; if (!om || !om.color || om.transparent || om.opacity < 1 || om.blending !== T.NormalBlending) continue;
    m.material = new T.MeshToonMaterial(om.vertexColors ? { vertexColors: true, gradientMap: BR_GRAD } : { color: om.color.clone().offsetHSL(0, .12, .04), gradientMap: BR_GRAD, emissive: om.emissive ? om.emissive.clone() : undefined });
    if (outline) { const o = new T.Mesh(m.geometry, BR_OUT); o.userData.out = true; o.scale.setScalar(1.13); o.castShadow = false; m.add(o); }
  }
}
function brChibi(h) { h.head.scale.setScalar(1.75); h.head.position.y += .05; for (const a of [h.sL, h.sR]) a.scale.set(1.25, 1, 1.25); h.spine.scale.set(1.15, .95, 1.15); for (const l of [h.hL, h.hR]) l.scale.set(1.3, .85, 1.3); }
function brThumb(i) {
  if (PK_IMG['bt' + i]) return PK_IMG['bt' + i];
  if (!pkScene) pkThumb('brinit', () => new T.Group());
  const bg = pkScene.background; pkScene.background = new T.Color(['#3d8bff', '#ffb02e', '#3dd46b', '#ff5a6e', '#b07cff', '#2ec4d4'][i % 6]);
  const r = pkThumb('bt' + i, () => { const g = new T.Group(), h = buildHumanoid(BRAWLERS[i].c, { noShadow: true }); animH(h, .1, { speed: 0 }); brChibi(h); brToon(h.root); h.root.rotation.y = -.15; g.add(h.root); const bx = new T.Box3().setFromObject(h.root), c = bx.getCenter(new T.Vector3()), hh = bx.getSize(new T.Vector3()).y; const pad = new T.Mesh(new T.BoxGeometry(hh * .72, hh * .72, hh * .72)); pad.visible = false; pad.position.copy(c); g.add(pad); return g; });
  pkScene.background = bg; return r;
}
function brPick(i) {
  const b = BRAWLERS[i], B = brS();
  if (brOwn(i)) { B.sel = i; save(); brawlLobby(); return; }
  const pr = brPrice(i);
  $('arcade').querySelector('.arcin').innerHTML = `<div class="arch"><b>${b.e} ${b.n}</b><span>¥ ${S.yen.toLocaleString('de-DE')}</span><button class="opt" id="brback">‹ Zurück</button></div><div class="brsel big" style="--rc:${RAR[b.r][1]}"><img src="${brThumb(i)}" alt=""><div><small style="color:${RAR[b.r][1]}">${RAR[b.r][0]}</small><b>${b.n}</b><i>${b.role}</i><p>❤️ ${b.hp} Leben · 👟 Tempo ${b.sp}</p><p>🔫 <b>Angriff:</b> ${b.ad}</p><p>🌟 <b>Super:</b> ${b.sd}</p><button class="brplay" id="brbuy" ${S.yen < pr ? 'disabled' : ''}>${S.yen < pr ? 'Zu wenig Yen (¥' + pr.toLocaleString('de-DE') + ')' : '🛒 Kaufen für ¥' + pr.toLocaleString('de-DE')}</button><small class="pnote">Gekaufte Brawler gehören dir für immer.</small></div></div>`;
  $('brback').onclick = () => brawlLobby();
  $('brbuy').onclick = () => { if (S.yen < pr || brOwn(i)) return; S.yen -= pr; B.own.push(i); B.sel = i; sfx('buy'); addXp(200); save(); brawlLobby(`🎉 ${b.n} gehört jetzt dir – für immer!`); };
}
function brQueue() {
  const B = brS();
  if (NET.ws && NET.ws.readyState === 1 && G.user) {
    netSend({ t: 'abq', mode: B.mode, hero: B.sel }); BR.queue = true;
    $('arcade').querySelector('.arcin').innerHTML = `<div class="arch"><b>${AB_MODES[B.mode].e} ${AB_MODES[B.mode].n}</b></div><div class="brwait"><div class="brspin">⚔️</div><b>Suche Spieler …</b><p id="brqn">1 / 6</p><small>Nach ein paar Sekunden füllen Bots die freien Plätze auf.</small><button class="opt" id="brcancel">Abbrechen</button></div>`;
    $('brcancel').onclick = () => { netSend({ t: 'abx' }); BR.queue = false; brawlLobby(); };
  } else brStart(null);
}
function brOnline() { if (NET.ws && NET.ws.readyState === 1 && G.user) return true; brawlLobby('🌐 Für eigene Lobbys musst du online sein (im Startmenü mit Online-Modus anmelden).'); return false; }
function brJoinView(err = '') {
  $('arcade').querySelector('.arcin').innerHTML = `<div class="arch"><b>🔑 Lobby beitreten</b><button class="opt" id="brback">‹ Zurück</button></div><div class="brwait"><p>Gib den 5-stelligen Code von deinem Freund ein:</p><input id="brcode" maxlength="5" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="ABC23"><button class="brplay" id="brgoin">Beitreten</button>${err ? `<p class="pnote" style="color:#ff8a7a">${esc(err)}</p>` : ''}</div>`;
  const inp = $('brcode'); inp.oninput = () => { inp.value = inp.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5); }; setTimeout(() => inp.focus(), 50);
  $('brback').onclick = () => brawlLobby();
  $('brgoin').onclick = () => { if (inp.value.length !== 5) return; BR.queue = true; BR.lob = { wait: 1 }; netSend({ t: 'lobjn', code: inp.value, hero: brS().sel }); brLobView(); };
  inp.onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter') $('brgoin').click(); };
}
function brLobInfo(m) {
  if (!BR.lob) return;
  if (m.err) { BR.lob = null; BR.queue = false; brJoinView(m.err); return; }
  BR.lob = m; brLobView();
}
function brLobView() {
  const L = BR.lob; if (!L || !$('arcade') || G.ui !== 'arcade') return;
  const leave = () => { netSend({ t: 'abx' }); BR.lob = null; BR.queue = false; brawlLobby(); };
  if (L.wait) { $('arcade').querySelector('.arcin').innerHTML = `<div class="brwait"><div class="brspin">⚔️</div><b>Verbinde …</b><button class="opt" id="brlx">Abbrechen</button></div>`; $('brlx').onclick = leave; return; }
  const M = AB_MODES[L.mode], max = L.mode === 'ffa' ? 10 : 6;
  $('arcade').querySelector('.arcin').innerHTML = `<div class="arch"><b>👥 Eigene Lobby</b><button class="opt" id="brlx">Verlassen</button></div>
    <div class="brcodebox"><small>Lobby-Code – sag ihn deinen Freunden:</small><b>${esc(L.code)}</b></div>
    <div class="brmodes">${L.host ? Object.entries(AB_MODES).map(([k, x]) => `<button class="brmode ${L.mode === k ? 'on' : ''}" data-lm="${k}"><b>${x.e} ${x.n}</b><small>${x.d}</small></button>`).join('') : `<div class="brmode on"><b>${M.e} ${M.n}</b><small>${M.d}</small></div>`}</div>
    <div class="sub2">Spieler (${L.players.length}/${max}) – freie Plätze bekommen Bots</div><div class="brlobp">${L.players.map((p, i) => { const b = BRAWLERS[p.hero] || BRAWLERS[0]; return `<div><img src="${brThumb(BRAWLERS.indexOf(b))}" alt=""><b>${i === 0 ? '👑 ' : ''}${esc(p.name)}</b><small>${b.e} ${b.n}</small></div>`; }).join('')}</div>
    ${L.host ? '<button class="brplay" id="brlgo">▶ MATCH STARTEN</button>' : '<p class="pnote">Warte, bis der Ersteller (👑) das Match startet …</p>'}`;
  $('brlx').onclick = leave;
  $('arcade').querySelectorAll('[data-lm]').forEach(x => x.onclick = () => netSend({ t: 'lobset', mode: x.dataset.lm }));
  if ($('brlgo')) $('brlgo').onclick = () => netSend({ t: 'lobgo' });
}
function brQueueInfo(m) { const q = $('brqn'); if (q) q.textContent = m.n + ' / ' + m.need; }
/* --- Karte --- */
function brMap(seed) {
  const r = mulberry(seed), W = [], B = [], quad = [];
  const QW = AW / 2, QH = AH / 2, area = AW * AH / 1.5e6;
  const ok = (x, y, w, h) => x > 60 && y > 50 && x + w < QW - 50 && y + h < QH - 30 && !(x < AW * .17 && y + h > QH - 170) && Math.hypot(Math.max(x, Math.min(QW, x + w)) - QW, Math.max(y, Math.min(QH, y + h)) - QH) > 150 && !quad.some(q => x < q.x + q.w + 60 && x + w + 60 > q.x && y < q.y + q.h + 60 && y + h + 60 > q.y);
  const shapes = [[40, 170], [170, 40], [90, 90], [130, 40], [40, 130], [60, 60]];
  for (let i = 0, tries = 0; i < Math.round(7 * area) && tries < 200 * area; tries++) { const [w, h] = shapes[Math.floor(r() * shapes.length)], x = 60 + r() * (QW - 110), y = 50 + r() * (QH - 80); if (ok(x, y, w, h)) { quad.push({ x, y, w, h }); i++; } }
  for (const q of quad) for (const [mx, my] of [[0, 0], [1, 0], [0, 1], [1, 1]]) W.push({ x: mx ? AW - q.x - q.w : q.x, y: my ? AH - q.y - q.h : q.y, w: q.w, h: q.h });
  for (let i = 0, tries = 0; i < Math.round(5 * area) && tries < 200 * area; tries++) { const x = 80 + r() * (QW - 150), y = 70 + r() * (QH - 100), rr = 45 + r() * 30; if (W.some(w => x + rr > w.x && x - rr < w.x + w.w && y + rr > w.y && y - rr < w.y + w.h) || (x < AW * .16 && y > QH - 180)) continue; for (const [mx, my] of [[0, 0], [1, 0], [0, 1], [1, 1]]) B.push({ x: mx ? AW - x : x, y: my ? AH - y : y, r: rr }); i++; }
  return { W, B };
}
const brWallAt = (x, y, m = 0) => x < m || y < m || x > AW - m || y > AH - m || BR.map.W.some(w => x > w.x - m && x < w.x + w.w + m && y > w.y - m && y < w.y + w.h + m);
const brBush = (x, y) => BR.map.B.some(b => Math.hypot(x - b.x, y - b.y) < b.r);
function brLOS(x0, y0, x1, y1) { const d = Math.hypot(x1 - x0, y1 - y0), n = Math.ceil(d / 14); for (let i = 1; i < n; i++) { const u = i / n; if (brWallAt(x0 + (x1 - x0) * u, y0 + (y1 - y0) * u)) return false; } return true; }
function brSpawn(e) {
  if (BR.mode === 'ffa') { const k = BR.list.indexOf(e), a = k / BR.list.length * TAU; let x = AW / 2 + Math.cos(a) * AW * .38, y = AH / 2 + Math.sin(a) * AH * .38; for (let i = 0; i < 30 && brWallAt(x, y, PR + 4); i++) { x += (AW / 2 - x) * .06; y += (AH / 2 - y) * .06; } return [x, y]; }
  const k = BR.list.filter(x => x.team === e.team).indexOf(e), dx = BR.mode === 'ball' ? 230 : 110; return [e.team ? AW - dx : dx, AH / 2 + (k - 1) * 120];
}
/* --- Start / Ende --- */
function brStart(m) {
  BR.queue = false; BR.lob = null; try { document.activeElement && document.activeElement.blur(); } catch (e) { } const B = brS(), online = !!m;
  const mode = m ? m.mode : B.mode, nP = mode === 'ffa' ? 10 : 6; AW = mode === 'ffa' ? 3000 : 1500; AH = mode === 'ffa' ? 2000 : 1000;
  const players = m ? m.players : [{ id: 1, name: G.user ? G.user.name : 'Du', hero: B.sel, team: 0, bot: 0 }].concat(Array.from({ length: nP - 1 }, (_, j) => j + 1).map(i => ({ id: -i, name: 'Bot ' + i, hero: Math.floor(Math.random() * BRAWLERS.length), team: mode === 'ffa' ? i : i % 2, bot: 1 })));
  Object.assign(BR, { clock: 0, gAt: 0, hostId: 0, on: true, online, mid: m ? m.mid : 0, mode, myId: m ? NET.id : 1, host: m ? m.host === NET.id : true, t: mode === 'ffa' ? 180 : 150, sc: [0, 0], ring: AW * .67, ball: { x: AW / 2, y: AH / 2, vx: 0, vy: 0, hold: 0, cd: 0, kid: 0, gl: 0 }, glSeen: 0, proj: [], areas: [], zones: [], fx: [], cr: [], crN: 0, crT: 2, feed: [], over: false, sendT: 0, gT: 0, place: 0, aim: null, inp: { mx: 0, my: 0, fire: false, sup: false }, deaths: [] });
  BR.map = brMap(m ? m.seed : Math.floor(Math.random() * 1e6));
  brScene();
  BR.ents = new Map(); BR.list = [];
  for (const p of players) { const b = BRAWLERS[p.hero] || BRAWLERS[0]; const e = { id: p.id, name: String(p.name).slice(0, 20), b: BRAWLERS.indexOf(b), team: p.team, bot: !!p.bot, x: 0, y: 0, a: 0, hp: b.hp, max: b.hp, alive: true, rsp: 0, ammo: 3, rt: 0, sup: 0, slowT: 0, stunT: 0, air: 0, shieldT: 0, rageT: 0, poi: null, hitT: 9, carry: 0, kills: 0, atkT: 0, ai: { t: 0, sx: 0 } }; BR.ents.set(e.id, e); BR.list.push(e); }
  for (const e of BR.list) { [e.x, e.y] = brSpawn(e); e.tx = e.x; e.ty = e.y; e.a = e.team && BR.mode !== 'ffa' ? Math.PI : 0; brModel(e); }
  BR.me = BR.ents.get(BR.myId);
  if (G.ui) closeUI(); openUI('brawl'); document.body.classList.add('brawling'); $('brend').classList.add('hide');
  brResize(); sfx('taiko'); BR.banner = 2.2; const hp = $('brhelp'); hp.style.opacity = 1; clearTimeout(BR.helpT); BR.helpT = setTimeout(() => hp.style.opacity = 0, 6000); BR.touch = matchMedia('(pointer:coarse)').matches; if (BR.touch) brPhoneMode();
}
function brEnd(w) {
  if (BR.over) return; BR.over = true; const B = brS(), me = BR.me; let res, yen, tro;
  if (BR.mode === 'ffa') { const place = BR.place || (w === me.team ? 1 : 2); res = place === 1 ? '🏆 Platz 1 – Sieg!' : 'Platz ' + place; yen = [80, 60, 45, 35, 25, 20, 15, 10, 10, 10][place - 1] || 10; tro = [10, 8, 6, 4, 2, 0, -1, -2, -3, -4][place - 1] || -4; if (place === 1) B.wins++; }
  else if (w === -1) { res = '🤝 Unentschieden'; yen = 30; tro = 0; }
  else if (w === me.team) { res = '🏆 SIEG!'; yen = 60; tro = 8; B.wins++; } else { res = '💀 Niederlage'; yen = 15; tro = -4; }
  B.tro = Math.max(0, B.tro + tro); S.yen += yen; addXp(yen * 2); save(); sfx(tro > 0 ? 'buy' : 'thud');
  const el = $('brend'); el.classList.remove('hide');
  el.innerHTML = `<b>${res}</b><p>${AB_MODES[BR.mode].n} · ${me.kills} K.o.s</p><p class="brrew">+¥${yen} · 🏆 ${tro >= 0 ? '+' : ''}${tro}</p><div><button class="brplay" id="bragain">🔁 Nochmal</button><button class="opt" id="brlobby">Lobby</button></div>`;
  $('bragain').onclick = () => { brCleanup(); $('brawl').classList.add('hide'); G.ui = null; openUI('arcade'); brawlLobby(); brQueue(); };
  $('brlobby').onclick = () => { brCleanup(); $('brawl').classList.add('hide'); G.ui = null; openUI('arcade'); brawlLobby(); };
}
function brCleanup() {
  document.body.classList.remove('brawling'); if (!BR.on) return; BR.on = false; if (BR.online) netSend({ t: 'abx' }); BR.scene = null; BR.pm = BR.cm = BR.zm = null; BR.stL = BR.stR = null; BR.mouseDown = false;
}
function brGone(m) {
  if (!BR.on) return; const e = BR.ents.get(m.id); if (e) { e.bot = true; e.name = e.name + ' (Bot)'; }
  BR.host = m.host === NET.id;
}
/* --- 3D-Szene --- */
function brScene() {
  const sc = new T.Scene(); sc.background = new T.Color('#5fb8ee');
  sc.add(new T.HemisphereLight(0xffffff, 0x5a7a3a, .7)); const d = new T.DirectionalLight(0xfff2d8, .95); d.position.set(-20, 40, 25); sc.add(d);
  BR.shadowM = new T.MeshBasicMaterial({ color: '#000', transparent: true, opacity: .28, depthWrite: false });
  const c = document.createElement('canvas'); c.width = 600; c.height = 400; const g = c.getContext('2d');
  for (let x = 0; x < 30; x++) for (let y = 0; y < 20; y++) { g.fillStyle = (x + y) % 2 ? '#7cc94e' : '#6cb942'; g.fillRect(x * 20, y * 20, 20, 20); }
  for (let i = 0; i < 260; i++) { g.fillStyle = Math.random() < .5 ? 'rgba(255,255,255,.12)' : 'rgba(40,90,20,.14)'; g.fillRect(Math.random() * 600, Math.random() * 400, 2, 4); }
  if (BR.mode !== 'ffa') { g.fillStyle = 'rgba(61,139,255,.28)'; g.fillRect(0, 0, 60, 400); g.fillStyle = 'rgba(255,61,90,.28)'; g.fillRect(540, 0, 60, 400); g.fillStyle = 'rgba(255,255,255,.5)'; g.fillRect(299, 0, 2, 400); }
  g.fillStyle = 'rgba(222,190,120,.8)'; g.beginPath(); g.arc(300, 200, 46, 0, TAU); g.fill(); g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = 4; g.beginPath(); g.arc(300, 200, 46, 0, TAU); g.stroke();
  const tex = new T.CanvasTexture(c); tex.encoding = T.sRGBEncoding; tex.anisotropy = 4;
  const fl = new T.Mesh(new T.PlaneGeometry(AW * SC3, AH * SC3), new T.MeshStandardMaterial({ map: tex, roughness: .9 })); fl.rotation.x = -Math.PI / 2; fl.position.set(AW * SC3 / 2, 0, AH * SC3 / 2); sc.add(fl);
  const wb = new PB(), edge = new PB();
  for (const w of BR.map.W) { const x = (w.x + w.w / 2) * SC3, z = (w.y + w.h / 2) * SC3, ww = w.w * SC3, hh = w.h * SC3; const n = Math.max(1, Math.round(ww / 2)), m2 = Math.max(1, Math.round(hh / 2)), cw = ww / n, ch = hh / m2;
    for (let a = 0; a < n; a++) for (let c = 0; c < m2; c++) { const bx = x - ww / 2 + cw * (a + .5), bz = z - hh / 2 + ch * (c + .5), col = (a + c) % 2 ? '#c47a3a' : '#b86e32'; wb.box(col, bx, 1, bz, cw - .08, 2, ch - .08); wb.box('#e2a35e', bx, 2.03, bz, cw - .22, .06, ch - .22); wb.box('#8a4f22', bx, 1, bz, cw + .02, .18, ch + .02); edge.box('#3a2210', bx, 2.07, bz, cw * .7, .02, .12); }
  }
  for (const [x, z, w, h] of [[AW / 2, -10, AW + 40, 20], [AW / 2, AH + 10, AW + 40, 20], [-10, AH / 2, 20, AH], [AW + 10, AH / 2, 20, AH]]) { wb.box('#8f96a3', x * SC3, 1.4, z * SC3, w * SC3, 2.8, h * SC3); wb.box('#b8bec8', x * SC3, 2.85, z * SC3, w * SC3, .12, h * SC3); }
  if (BR.mode === 'ball') for (const gx of [0, AW]) { const x = gx * SC3, z = AH / 2 * SC3, w = GOAL_W * SC3, s2 = gx ? -1 : 1, col = gx ? '#ff5a4a' : '#3d8bff';
    for (const zz of [z - w, z + w]) wb.box('#ffffff', x + s2 * .3, 1.3, zz, .35, 2.6, .35); wb.box('#ffffff', x + s2 * .3, 2.6, z, .35, .3, w * 2 + .35); wb.box(col, x + s2 * .05, .03, z, 2.2, .04, w * 2);
    const net = new T.Mesh(new T.BoxGeometry(1.6, 2.4, w * 2), new T.MeshBasicMaterial({ color: '#ffffff', wireframe: true, transparent: true, opacity: .5 })); net.position.set(x - s2 * .5, 1.2, z); sc.add(net); }
  const wm = wb.mesh(); brToon(wm, false); sc.add(wm); const em = edge.mesh(); brToon(em, false); sc.add(em);
  BR.bushM = new T.MeshToonMaterial({ color: '#3fbf3a', transparent: true, opacity: 1 });
  for (const b of BR.map.B) for (let i = 0; i < 6; i++) { const a = i / 6 * TAU, rr = b.r * .55 * SC3, m = new T.Mesh(GEO.ico || new T.IcosahedronGeometry(1, 0), BR.bushM); m.userData.keep = true; m.position.set(b.x * SC3 + Math.cos(a) * rr, .7, b.y * SC3 + Math.sin(a) * rr); m.scale.set(b.r * .5 * SC3, 1.1, b.r * .5 * SC3); sc.add(m); }
  BR.scene = sc; BR.cam = new T.PerspectiveCamera(48, innerWidth / innerHeight, .5, 200);
  BR.pGeo = new T.SphereGeometry(.3, 10, 8); BR.pGeo.userData = {}; BR.crGeo = new T.OctahedronGeometry(.45);
  BR.matT = new T.MeshBasicMaterial({ color: '#5ad8ff', toneMapped: false }); BR.matE = new T.MeshBasicMaterial({ color: '#ff4a3a', toneMapped: false }); BR.matF = new T.MeshBasicMaterial({ color: '#ff9a2a', toneMapped: false });
  BR.matC = new T.MeshStandardMaterial({ color: '#c06aff', emissive: '#8a3aff', emissiveIntensity: .8 });
  BR.ringGeo = new T.RingGeometry(.9, 1, 40); BR.discGeo = new T.CircleGeometry(1, 36);
  BR.gas = new T.Mesh(new T.RingGeometry(1, 60, 60), new T.MeshBasicMaterial({ color: '#7a3fb0', transparent: true, opacity: .45, side: T.DoubleSide, depthWrite: false })); BR.gas.rotation.x = -Math.PI / 2; BR.gas.position.set(AW * SC3 / 2, .08, AH * SC3 / 2); BR.gas.visible = false; sc.add(BR.gas);
}
function brModel(e) {
  const b = BRAWLERS[e.b], h = buildHumanoid(b.c, { noShadow: true }); brChibi(h); brToon(h.root); h.root.scale.multiplyScalar(2.6); BR.scene.add(h.root); e.h = h;
  const sh = new T.Mesh(BR.discGeo, BR.shadowM); sh.rotation.x = -Math.PI / 2; sh.scale.setScalar(.42); h.root.add(sh); sh.position.y = .03;
  const col = e.id === BR.myId ? '#3dff6b' : BR.mode === 'ffa' ? '#ff3d5a' : e.team === (BR.ents.get(BR.myId) || e).team ? '#3d8bff' : '#ff3d5a';
  const ring = new T.Mesh(BR.ringGeo, new T.MeshBasicMaterial({ color: col, toneMapped: false, side: T.DoubleSide })); ring.rotation.x = -Math.PI / 2; ring.scale.setScalar(1.2); BR.scene.add(ring); e.ring = ring;
}
const brEnemy = (a, b) => BR.mode === 'ffa' ? a.id !== b.id : a.team !== b.team;
const brMine = e => e.id === BR.myId || (BR.host && e.bot);
/* --- Kämpfen --- */
function brTryFire(e, sup, tx, ty) {
  if (!e.alive || e.stunT > 0 || e.air > 0) return false;
  if (BR.mode === 'ball' && BR.ball.hold === e.id) {
    if (sup ? e.sup < 1 : e.atkT > 0) return false; if (sup) e.sup = 0; e.atkT = .35;
    if (BR.host) brKick(e, tx, ty, sup); else { brSend({ k: 'bk', o: e.id, tx, ty, s: sup ? 1 : 0 }); BR.ball.hold = 0; BR.ball.kid = e.id; BR.ball.cd = .5; }
    return true;
  }
  if (sup) { if (e.sup < 1) return false; e.sup = 0; } else { if (e.ammo < 1 || e.atkT > 0) return false; e.ammo--; e.atkT = .28; }
  brFire(e, sup, tx, ty); brSend({ k: 'f', o: e.id, s: sup ? 1 : 0, x: e.x, y: e.y, tx, ty }); return true;
}
function brFire(e, sup, tx, ty) {
  const B = BRAWLERS[e.b], A = sup ? B.s : B.a, a = Math.atan2(ty - e.y, tx - e.x), d0 = Math.hypot(tx - e.x, ty - e.y);
  e.a = a; e.fireT = .25; e.hitT = Math.min(e.hitT, 1.5);
  const rage = e.rageT > 0 ? 1.35 : 1, clampT = (range) => { const d = Math.min(d0, range); return [e.x + Math.cos(a) * d, e.y + Math.sin(a) * d]; };
  sfx(A.t === 'shot' ? (A.fire ? 'fire' : 'zap') : A.t === 'lob' ? 'jump' : A.t === 'melee' ? 'hit' : 'beam');
  if (A.t === 'shot') {
    for (let i = 0; i < A.n; i++) { const off = A.n > 1 && A.sp ? (i / (A.n - 1) - .5) * A.sp : 0, aa = a + off;
      BR.proj.push({ x: e.x + Math.cos(aa) * 22, y: e.y + Math.sin(aa) * 22, vx: Math.cos(aa) * A.v, vy: Math.sin(aa) * A.v, dist: 0, range: A.range, dmg: A.dmg * rage, r: A.r, o: e.id, team: e.team, A, wait: (A.d || 0) * i, hit: new Set(), sup, ox: e.x, oy: e.y }); }
  } else if (A.t === 'lob') {
    const [x1, y1] = clampT(A.range);
    for (let i = 0; i < A.n; i++) { const off = A.n > 1 ? (i - (A.n - 1) / 2) * 55 : 0, px = -Math.sin(a) * off, py = Math.cos(a) * off;
      BR.proj.push({ lob: true, sx: e.x, sy: e.y, x: e.x, y: e.y, tx: x1 + px, ty: y1 + py, u: 0, T: A.T, r: A.r, dmg: A.dmg * rage, o: e.id, team: e.team, A, sup }); }
  } else if (A.t === 'melee') brArea(e, e.x + Math.cos(a) * 10, e.y + Math.sin(a) * 10, A.range, A.dmg * rage, { arc: A.arc, a, col: '#ffffff' });
  else if (A.t === 'wave') brArea(e, e.x, e.y, A.r, A.dmg * rage, { slow: A.slow, col: '#ffd23f' });
  else if (A.t === 'charge') { e.dash = { vx: Math.cos(a) * A.dist / .35, vy: Math.sin(a) * A.dist / .35, t: .35, dmg: A.dmg * rage, r: A.r, hit: new Set() }; }
  else if (A.t === 'tele') { let [x1, y1] = clampT(A.dist); for (let k = 0; k < 20 && brWallAt(x1, y1, PR); k++) { x1 -= Math.cos(a) * 15; y1 -= Math.sin(a) * 15; } if (brMine(e)) { e.x = x1; e.y = y1; } e.tx = x1; e.ty = y1; brFx(e.x, e.y, 60, '#b07cff'); brArea(e, x1, y1, A.r, A.dmg * rage, { col: '#b07cff', delay: .05 }); }
  else if (A.t === 'leap') { const [x1, y1] = clampT(A.dist); e.leap = { sx: e.x, sy: e.y, tx: x1, ty: y1, u: 0, T: A.T }; e.air = A.T; brArea(e, x1, y1, A.r, A.dmg * rage, { col: '#9ad0ff', delay: A.T }); }
  else if (A.t === 'zone') { const [x1, y1] = A.range ? clampT(A.range) : [e.x, e.y]; BR.zones.push({ x: x1, y: y1, r: A.r, t: A.T, T: A.T, dps: A.dps || 0, hps: A.hps || 0, slow: A.slow, o: e.id, team: e.team, col: A.hps ? '#3dff6b' : A.slow ? '#9ad0ff' : '#8fe04a' }); }
  else if (A.t === 'strike') { const [x1, y1] = clampT(A.range); BR.zones.push({ x: x1, y: y1, r: A.r, t: A.T, T: A.T, warn: 1, col: '#ffd23f' }); brArea(e, x1, y1, A.r, A.dmg * rage, { stun: A.stun, col: '#ffd23f', delay: A.T }); }
  else if (A.t === 'shield') { e.shieldT = A.T; brFx(e.x, e.y, 50, '#4ff6ff'); }
  else if (A.t === 'rage') { e.rageT = A.T; brFx(e.x, e.y, 50, '#ff3d3d'); }
  else if (A.t === 'vortex') { const [x1, y1] = clampT(A.range); brArea(e, x1, y1, A.r, A.dmg * rage, { pull: 1, col: '#c9fff1', delay: .3 }); BR.zones.push({ x: x1, y: y1, r: A.r, t: .5, T: .5, warn: 1, col: '#c9fff1' }); }
  else if (A.t === 'heal') { for (const t of BR.list) if (brMine(t) && t.alive && !brEnemy(e, t) && Math.hypot(t.x - e.x, t.y - e.y) < A.r) t.hp = Math.min(t.max, t.hp + A.amt); brFx(e.x, e.y, A.r, '#3dff6b'); }
}
function brArea(o, x, y, r, dmg, opt = {}) {
  if (opt.delay) { BR.areas.push({ o: o.id, x, y, r, dmg, opt: Object.assign({}, opt, { delay: 0 }), t: opt.delay }); return; }
  brFx(x, y, r, opt.col || '#fff');
  let any = false;
  for (const t of BR.list) {
    if (!t.alive || t.air > 0 || !brEnemy(o, t)) continue; const d = Math.hypot(t.x - x, t.y - y); if (d > r + PR) continue;
    if (opt.arc) { let da = Math.atan2(t.y - y, t.x - x) - opt.a; da = Math.atan2(Math.sin(da), Math.cos(da)); if (Math.abs(da) > opt.arc / 2 && d > 30) continue; }
    any = true; if (brMine(t)) { brHurt(t, dmg, o.id, opt); if (opt.pull) { const k = Math.min(1, 90 / Math.max(d, 1)); t.x += (x - t.x) * k * .8; t.y += (y - t.y) * k * .8; } }
  }
  if (any && brMine(o)) o.sup = Math.min(1, o.sup + (BRAWLERS[o.b].sc || .25) * 1.4);
}
function brHurt(t, dmg, by, opt = {}) {
  if (!t.alive || BR.over) return; if (t.shieldT > 0) dmg *= .3;
  t.hp -= dmg; t.hitT = 0; if (opt.slow) t.slowT = Math.max(t.slowT, opt.slow); if (opt.stun) t.stunT = Math.max(t.stunT, opt.stun); if (opt.poi) t.poi = { t: 3, dps: opt.poi, by };
  if (!opt.quiet) { BR.fx.push({ txt: Math.round(dmg), x: t.x, y: t.y, t: .8, col: t.id === BR.myId ? '#ff3d5a' : '#fff' }); if (t.id === BR.myId) { C.shake = .15; sfx('hurt'); } }
  if (t.hp <= 0) brKill(t, by, true);
}
function brKill(t, by, local) {
  if (!t.alive) return; t.alive = false; t.hp = 0; t.rsp = 3; const k = BR.ents.get(by);
  if (local) brSend({ k: 'k', v: t.id, by });
  if (k && k !== t) k.kills++;
  BR.feed.unshift({ txt: `${k ? k.name : '?'} ✖ ${t.name}`, t: 4 }); BR.feed.length = Math.min(BR.feed.length, 5);
  brFx(t.x, t.y, 50, '#ff3d5a'); sfx('boom');
  if (BR.mode === 'ffa') { const alive = BR.list.filter(e => e.alive).length; if (t.id === BR.myId) BR.place = alive + 1; }
  if (BR.host) { if (BR.mode === 'team' && k && brEnemy(k, t)) BR.sc[k.team]++; if (BR.mode === 'crys' && t.carry) { for (let i = 0; i < t.carry; i++) BR.cr.push({ id: ++BR.crN, x: clamp(t.x + Math.cos(i * 2.4) * 40, 30, AW - 30), y: clamp(t.y + Math.sin(i * 2.4) * 40, 30, AH - 30) }); t.carry = 0; } }
  if (t.id === BR.myId && BR.mode === 'ffa' && !(BR.online && BR.host && BR.list.some(x => !x.bot && x !== t))) setTimeout(() => { if (BR.on && !BR.over) brEnd(-2); }, 1500);
}
function brExplode(p) { const o = BR.ents.get(p.o); if (o) brArea(o, p.x, p.y, p.A.ex, p.A.exd, { col: '#ff9a2a' }); }
function brFx(x, y, r, col) { const m = new T.Mesh(BR.ringGeo, new T.MeshBasicMaterial({ color: col, transparent: true, toneMapped: false, side: T.DoubleSide, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.set(x * SC3, .15, y * SC3); m.scale.setScalar(.2); BR.scene.add(m); BR.fx.push({ m, r: r * SC3, t: .45, T: .45 }); }
function brSend(d) { if (BR.online) netSend({ t: 'abm', d }); }
function brNet(from, d) {
  if (!BR.on || !d) return;
  if (d.k === 's' && Array.isArray(d.p)) for (const r of d.p) { const e = BR.ents.get(r[0]); if (!e || brMine(e)) continue; e.tx = r[1]; e.ty = r[2]; e.a = r[3]; e.hp = r[4]; if (r[5] && !e.alive) { e.alive = true; e.x = e.tx; e.y = e.ty; } if (!r[5]) e.alive = false; e.air = r[6] ? .1 : 0; e.shieldT = r[7] ? .2 : 0; }
  else if (d.k === 'f') { const e = BR.ents.get(d.o); if (!e || brMine(e)) return; e.x = d.x; e.y = d.y; brFire(e, !!d.s, d.tx, d.ty); }
  else if (d.k === 'k') { const t = BR.ents.get(d.v); if (t && t.alive && !brMine(t)) brKill(t, d.by, false); }
  else if (d.k === 'z') { if (d.h < BR.myId && BR.host) BR.host = false; else if (d.h > BR.myId && BR.host) brSend({ k: 'z', h: BR.myId }); BR.gAt = BR.clock; if (!BR.host && d.h !== BR.myId) BR.hostId = d.h; }
  else if (d.k === 'g' && !BR.host) { BR.gAt = BR.clock; if (d.b && d.b.length === 6) { const bl = BR.ball; bl.tx = d.b[0]; bl.ty = d.b[1]; bl.vx = d.b[2]; bl.vy = d.b[3]; bl.hold = d.b[4]; if (d.b[5] !== bl.gl) { bl.gl = d.b[5]; bl.x = bl.tx; bl.y = bl.ty; brGoalReset(); } } BR.t = d.t; BR.sc = d.sc || BR.sc; BR.ring = d.ri; BR.cr = (d.cr || []).map((c, i) => ({ id: i, x: c[0], y: c[1] })); for (const c of d.ca || []) { const e = BR.ents.get(c[0]); if (e) e.carry = c[1]; } }
  else if (d.k === 'end' && !BR.host) brEnd(d.w);
  else if (d.k === 'bk' && BR.host) { const e = BR.ents.get(d.o); if (e && BR.ball.hold === e.id) brKick(e, d.tx, d.ty, !!d.s); }
}
/* --- Bots --- */
function brBot(e, dt) {
  const ai = e.ai; ai.t -= dt; const B = BRAWLERS[e.b], A = B.a, rng = A.range || A.r || 120;
  let tg = null, td = 1e9; for (const t of BR.list) if (t.alive && brEnemy(e, t) && !(brBush(t.x, t.y) && Math.hypot(t.x - e.x, t.y - e.y) > 130)) { const d = Math.hypot(t.x - e.x, t.y - e.y); if (d < td) { td = d; tg = t; } }
  let gx = AW / 2, gy = AH / 2;
  if (BR.mode === 'ball') { const t = brBallBot(e); gx = t[0]; gy = t[1]; if (BR.ball.hold === e.id) { tg = null; } }
  if (BR.mode === 'crys' && BR.cr.length && e.carry < 4) { let bd = 1e9; for (const c of BR.cr) { const d = Math.hypot(c.x - e.x, c.y - e.y); if (d < bd) { bd = d; gx = c.x; gy = c.y; } } if (tg && td < rng * .8) { gx = tg.x; gy = tg.y; } }
  else if (BR.mode === 'crys' && e.carry >= 4) { [gx, gy] = brSpawn(e); }
  else if (tg && BR.mode !== 'ball') { gx = tg.x; gy = tg.y; }
  if (e.hp < e.max * .3 && tg && td < 300) { gx = e.x - (tg.x - e.x); gy = e.y - (tg.y - e.y); }
  let dx = gx - e.x, dy = gy - e.y; const dd = Math.hypot(dx, dy) || 1;
  if (tg && (gx === tg.x) && td < rng * .55) { dx = -dx; dy = -dy; }
  if (ai.t <= 0) { ai.t = .6 + Math.random() * .8; ai.sx = (Math.random() - .5) * 1.6; }
  let mx = dx / dd - dy / dd * ai.sx, my = dy / dd + dx / dd * ai.sx; const ml = Math.hypot(mx, my) || 1;
  if (dd < 25 && !(tg && gx === tg.x)) { mx = 0; my = 0; }
  e.mv = [mx / ml, my / ml];
  if (tg && td < rng * .95 && (A.t === 'lob' || brLOS(e.x, e.y, tg.x, tg.y)) && Math.random() < dt * 2.6) brTryFire(e, false, tg.x + (Math.random() - .5) * 30, tg.y + (Math.random() - .5) * 30);
  if (tg && e.sup >= 1 && td < Math.max(260, (B.s.range || B.s.dist || 200)) && Math.random() < dt * 2) brTryFire(e, true, tg.x, tg.y);
}
/* --- Bewegung --- */
function brMove(e, dx, dy, dt, spMul = 1) {
  if (e.stunT > 0) return; const B = BRAWLERS[e.b]; const sp = B.sp * 1.15 * (e.slowT > 0 ? .55 : 1) * (e.rageT > 0 ? 1.3 : 1) * spMul;
  const nx = e.x + dx * sp * dt, ny = e.y + dy * sp * dt;
  if (!brWallAt(nx, e.y, PR)) e.x = nx; if (!brWallAt(e.x, ny, PR)) e.y = ny;
}
/* --- Bild für Bild --- */
function brFrame(dt) {
  if (!BR.on || !BR.scene) return; BR.clock = (BR.clock || 0) + dt;
  BR.banner = Math.max(0, (BR.banner || 0) - dt);
  const me = BR.me;
  // Eingabe
  if (me.alive && !BR.over) {
    const k = BR.keys || {}, mx = (k.KeyD || k.ArrowRight ? 1 : 0) - (k.KeyA || k.ArrowLeft ? 1 : 0) + BR.inp.mx, my = (k.KeyS || k.ArrowDown ? 1 : 0) - (k.KeyW || k.ArrowUp ? 1 : 0) + BR.inp.my, l = Math.hypot(mx, my);
    if (!me.dash && !me.leap && l > .1) { brMove(me, mx / Math.max(1, l), my / Math.max(1, l), dt); if ((BR.touch || !BR.aim) && !(BR.stR && BR.stR.far)) me.a = Math.atan2(my, mx); }
    if (BR.aim && !BR.touchAim) me.a = Math.atan2(BR.aim[1] - me.y, BR.aim[0] - me.x);
    if (BR.inp.fire) { BR.inp.fire = false; const t = BR.inp.ft || (BR.touch ? null : BR.aim) || [me.x + Math.cos(me.a) * 300, me.y + Math.sin(me.a) * 300]; if (t) brTryFire(me, false, t[0], t[1]); BR.inp.ft = null; }
    if (BR.inp.sup) { BR.inp.sup = false; const t = BR.inp.st || (BR.touch ? null : BR.aim) || [me.x + Math.cos(me.a) * 200, me.y + Math.sin(me.a) * 200]; brTryFire(me, true, t[0], t[1]); BR.inp.st = null; }
    if (BR.mouseDown && BR.aim) brTryFire(me, false, BR.aim[0], BR.aim[1]);
  }
  // Entities
  for (const e of BR.list) {
    const mine = brMine(e), B = BRAWLERS[e.b];
    e.atkT -= dt; e.slowT -= dt; e.stunT -= dt; e.shieldT -= dt; e.rageT -= dt; e.hitT += dt; e.fireT = (e.fireT || 0) - dt;
    if (e.ammo < 3) { e.rt += dt; if (e.rt >= B.rl) { e.rt = 0; e.ammo++; } } else e.rt = 0;
    if (e.dash) { const D = e.dash; D.t -= dt; if (mine) { const nx = e.x + D.vx * dt, ny = e.y + D.vy * dt; if (!brWallAt(nx, ny, PR)) { e.x = nx; e.y = ny; } else D.t = 0; }
      for (const t of BR.list) if (t.alive && brEnemy(e, t) && !D.hit.has(t.id) && Math.hypot(t.x - e.x, t.y - e.y) < D.r + PR) { D.hit.add(t.id); if (brMine(t)) brHurt(t, D.dmg, e.id); if (mine) e.sup = Math.min(1, e.sup + .2); }
      if (D.t <= 0) e.dash = null; }
    if (e.leap) { const L = e.leap; L.u += dt / L.T; if (mine) { e.x = L.sx + (L.tx - L.sx) * Math.min(1, L.u); e.y = L.sy + (L.ty - L.sy) * Math.min(1, L.u); } if (L.u >= 1) { e.leap = null; e.air = 0; } else e.air = 1; }
    if (!mine) { e.x += (e.tx - e.x) * Math.min(1, dt * 12); e.y += (e.ty - e.y) * Math.min(1, dt * 12); }
    if (!e.alive) { if (mine && BR.mode !== 'ffa' && !BR.over && (e.rsp -= dt) <= 0) { e.alive = true; e.hp = e.max; e.ammo = 3; [e.x, e.y] = brSpawn(e); e.tx = e.x; e.ty = e.y; e.poi = null; } }
    else if (mine) {
      if (e.bot && !BR.over) { brBot(e, dt); if (!e.dash && !e.leap && e.mv) brMove(e, e.mv[0], e.mv[1], dt); }
      if (e.hitT > (B.regen || 3) && e.hp < e.max) e.hp = Math.min(e.max, e.hp + e.max * .13 * dt);
      if (e.poi) { const P2 = e.poi; P2.t -= dt; brHurt(e, P2.dps * dt, P2.by, { quiet: 1 }); if (P2.t <= 0) e.poi = null; }
      if (BR.mode === 'ffa' && Math.hypot(e.x - AW / 2, (e.y - AH / 2) * 1.5) > BR.ring) brHurt(e, 900 * dt, e.id, { quiet: 1 });
    }
  }
  // Geschosse
  for (const p of BR.proj) {
    if (p.lob) { p.u += dt / p.T; p.x = p.sx + (p.tx - p.sx) * Math.min(1, p.u); p.y = p.sy + (p.ty - p.sy) * Math.min(1, p.u);
      if (p.u >= 1) { p.dead = true; const o = BR.ents.get(p.o); if (o) { brArea(o, p.tx, p.ty, p.r, p.dmg, { slow: p.A.slow, col: '#ff9a2a' }); if (p.A.zone) BR.zones.push(Object.assign({ x: p.tx, y: p.ty, t: p.A.zone.T, T: p.A.zone.T, o: p.o, team: p.team, col: '#ffb08a' }, p.A.zone, { dps: p.A.zone.dps })); } } continue; }
    if (p.wait > 0) { p.wait -= dt; const o = BR.ents.get(p.o); if (o) { p.x = o.x + Math.cos(Math.atan2(p.vy, p.vx)) * 22; p.y = o.y + Math.sin(Math.atan2(p.vy, p.vx)) * 22; } continue; }
    const st = Math.hypot(p.vx, p.vy) * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.dist += st;
    if (p.A.boom && !p.back && p.dist >= p.range) { p.back = true; p.vx = -p.vx; p.vy = -p.vy; p.hit.clear(); p.dist = 0; }
    if ((p.dist >= p.range) || (!p.A.boom && brWallAt(p.x, p.y))) { p.dead = true; if (p.A.ex) brExplode(p); continue; }
    const o = BR.ents.get(p.o);
    for (const t of BR.list) {
      if (!t.alive || t.air > 0 || p.hit.has(t.id) || !o || !brEnemy(o, t)) continue;
      if (Math.hypot(t.x - p.x, t.y - p.y) < PR + p.r) {
        p.hit.add(t.id); if (brMine(t)) brHurt(t, p.dmg, p.o, { slow: p.A.slow, poi: p.A.poi }); if (brMine(o)) o.sup = Math.min(1, o.sup + (BRAWLERS[o.b].sc || .25) * (p.sup ? .2 : 1));
        if (!p.A.pierce && !p.A.boom) { p.dead = true; if (p.A.ex) brExplode(p); break; }
      }
    }
  }
  BR.proj = BR.proj.filter(p => !p.dead);
  for (const a of BR.areas) { a.t -= dt; if (a.t <= 0) { a.done = true; const o = BR.ents.get(a.o); if (o) brArea(o, a.x, a.y, a.r, a.dmg, a.opt); } } BR.areas = BR.areas.filter(a => !a.done);
  for (const z of BR.zones) { z.t -= dt; if (z.warn) continue; for (const t of BR.list) if (t.alive && brMine(t) && Math.hypot(t.x - z.x, t.y - z.y) < z.r) { const o = BR.ents.get(z.o) || t; if (z.hps && !brEnemy(o, t)) t.hp = Math.min(t.max, t.hp + z.hps * dt); if (z.dps && brEnemy(o, t)) { t.hp -= z.dps * dt * (t.shieldT > 0 ? .3 : 1); t.hitT = 0; if (z.slow) t.slowT = .3; if (t.hp <= 0) brKill(t, z.o, true); } } }
  BR.zones = BR.zones.filter(z => z.t > 0);
  // Host: Spielregeln
  if (BR.host && !BR.over) {
    BR.t -= dt;
    if (BR.mode === 'ffa') BR.ring = Math.max(200, AW * .67 - Math.max(0, 180 - BR.t - 25) * (AW * .67 - 200) / 120);
    if (BR.mode === 'crys') {
      if ((BR.crT -= dt) <= 0 && BR.cr.length < 12) { BR.crT = 5; BR.cr.push({ id: ++BR.crN, x: AW / 2 + (Math.random() - .5) * 50, y: AH / 2 + (Math.random() - .5) * 50 }); }
      for (const c of BR.cr) for (const e of BR.list) if (e.alive && !c.got && Math.hypot(e.x - c.x, e.y - c.y) < 32) { c.got = true; e.carry++; if (e.id === BR.myId) sfx('coin'); }
      BR.cr = BR.cr.filter(c => !c.got); BR.sc = [0, 1].map(tm => BR.list.filter(e => e.team === tm).reduce((s, e) => s + e.carry, 0));
    }
    let w = null;
    const GOAL = BR.mode === 'ball' ? 2 : 10; if (BR.mode !== 'ffa' && (BR.sc[0] >= GOAL || BR.sc[1] >= GOAL)) w = BR.sc[0] >= GOAL ? 0 : 1;
    if (BR.mode === 'ball') brBallHost(dt);
    if (BR.mode === 'ffa') { const al = BR.list.filter(e => e.alive); if (al.length <= 1) { w = al[0] ? al[0].team : -1; if (al[0] === me) BR.place = 1; } }
    if (BR.t <= 0 && w === null) { if (BR.mode === 'ffa') { const al = BR.list.filter(e => e.alive).sort((a, b) => b.hp - a.hp); w = al[0] ? al[0].team : -1; if (me.alive) BR.place = al.indexOf(me) + 1; } else w = BR.sc[0] === BR.sc[1] ? -1 : BR.sc[0] > BR.sc[1] ? 0 : 1; }
    if (w !== null) { brSend({ k: 'end', w }); brEnd(w); }
    if ((BR.gT -= dt) <= 0) { BR.gT = BR.mode === 'ball' ? .08 : .25; const bl = BR.ball; brSend({ k: 'g', t: BR.t, sc: BR.sc, ri: BR.ring, b: [bl.x, bl.y, bl.vx, bl.vy, bl.hold, bl.gl], cr: BR.cr.slice(0, 30).map(c => [c.x, c.y]), ca: BR.list.filter(e => e.carry).map(e => [e.id, e.carry]) }); }
  } else if (!BR.host) { BR.t -= dt; if (BR.online && !BR.over && BR.clock - (BR.gAt || 0) > 3) { BR.host = true; brSend({ k: 'z', h: BR.myId }); BR.feed.unshift({ txt: '🤖 Du steuerst jetzt die Bots', t: 3 }); } }
  if (BR.online && (BR.sendT -= dt) <= 0) { BR.sendT = 1 / 12; brSend({ k: 's', p: BR.list.filter(brMine).map(e => [e.id, e.x, e.y, e.a, Math.round(e.hp), e.alive ? 1 : 0, e.air > 0 ? 1 : 0, e.shieldT > 0 ? 1 : 0]) }); }
  brRender(dt);
}
/* --- Tor-Ball --- */
const GOAL_W = 110;
function brKick(e, tx, ty, sup) {
  const b = BR.ball, a = Math.atan2(ty - e.y, tx - e.x), v = sup ? 1350 : 900; b.hold = 0; b.kid = e.id; b.cd = .45;
  b.x = e.x + Math.cos(a) * 28; b.y = e.y + Math.sin(a) * 28; b.vx = Math.cos(a) * v; b.vy = Math.sin(a) * v; sfx(sup ? 'boom' : 'thud');
}
function brGoalReset() {
  for (const e of BR.list) if (brMine(e)) { [e.x, e.y] = brSpawn(e); e.tx = e.x; e.ty = e.y; e.dash = e.leap = null; e.air = 0; if (!e.alive) { e.alive = true; e.hp = e.max; } }
  BR.proj = []; BR.banner = 0; BR.goalT = 2;
}
function brBallHost(dt) {
  const b = BR.ball; b.cd -= dt;
  if (b.hold) { const h = BR.ents.get(b.hold); if (!h || !h.alive) { b.hold = 0; b.vx = b.vy = 0; } else { b.x = h.x + Math.cos(h.a) * 24; b.y = h.y + Math.sin(h.a) * 24; } }
  if (!b.hold) {
    const k = Math.exp(-1.5 * dt); b.vx *= k; b.vy *= k;
    const nx = b.x + b.vx * dt, ny = b.y + b.vy * dt;
    if (brWallAt(nx, b.y, 12) && !(nx < 15 || nx > AW - 15)) b.vx = -b.vx * .7; else b.x = nx;
    if (brWallAt(b.x, ny, 12)) b.vy = -b.vy * .7; else b.y = ny;
    for (const e of BR.list) if (e.alive && e.air <= 0 && Math.hypot(e.x - b.x, e.y - b.y) < PR + 14 && !(b.cd > 0 && e.id === b.kid)) { b.hold = e.id; b.vx = b.vy = 0; if (e.id === BR.myId) sfx('coin'); break; }
  }
  const inG = Math.abs(b.y - AH / 2) < GOAL_W;
  if (inG && (b.x < 22 || b.x > AW - 22)) {
    const tm = b.x < 22 ? 1 : 0; BR.sc[tm]++; b.gl++; sfx('buy');
    BR.feed.unshift({ txt: '⚽ TOR für ' + (tm === BR.me.team ? 'dein Team!' : 'die Gegner!'), t: 4 });
    b.x = AW / 2; b.y = AH / 2; b.vx = b.vy = 0; b.hold = 0; brGoalReset();
  }
  b.x = clamp(b.x, 12, AW - 12); b.y = clamp(b.y, 12, AH - 12);
}
function brBallBot(e) {
  const b = BR.ball, eg = e.team ? 0 : AW, myG = e.team ? AW : 0;
  if (b.hold === e.id) { const d = Math.abs(eg - e.x); if (d < 520 && Math.random() < .05) brTryFire(e, e.sup >= 1, eg, AH / 2 + (Math.random() - .5) * 120); return [eg, AH / 2]; }
  const h = b.hold && BR.ents.get(b.hold);
  if (h && h.team === e.team) return [eg - (e.team ? -1 : 1) * 200, AH / 2 + (BR.list.indexOf(e) % 3 - 1) * 180];
  if (h) return [h.x, h.y];
  const near = BR.list.filter(x => x.team === e.team && x.alive).sort((a, c) => Math.hypot(a.x - b.x, a.y - b.y) - Math.hypot(c.x - b.x, c.y - b.y));
  return near[0] === e || near[1] === e ? [b.x, b.y] : [(myG + b.x) / 2, (AH / 2 + b.y) / 2];
}
/* --- Ziel-Visier (wie man es aus Brawl-Spielen kennt) --- */
function brAimTarget() {
  const me = BR.me; if (!me || !me.alive || BR.over) return null;
  if (BR.stR && BR.stR.far) return { t: brStickTarget(), sup: !!BR.stR.sup };
  if (!BR.touch && BR.aim) return { t: BR.aim, sup: !!BR.keys.ShiftLeft };
  return null;
}
function brAimDraw() {
  if (!BR.aimG) { const g = new T.Group(); BR.aimM = new T.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: .32, depthWrite: false, side: T.DoubleSide, toneMapped: false }); BR.aimRect = new T.Mesh(new T.PlaneGeometry(1, 1).translate(0, .5, 0), BR.aimM); BR.aimRect.rotation.x = -Math.PI / 2; BR.aimCirc = new T.Mesh(BR.discGeo, BR.aimM); BR.aimCirc.rotation.x = -Math.PI / 2; BR.aimSec = new T.Mesh(new T.CircleGeometry(1, 30, 0, 1), BR.aimM); BR.aimSec.rotation.x = -Math.PI / 2; g.add(BR.aimRect, BR.aimCirc, BR.aimSec); BR.scene.add(g); BR.aimG = g; }
  const A0 = brAimTarget(), me = BR.me; BR.aimRect.visible = BR.aimCirc.visible = BR.aimSec.visible = false; if (!A0) return;
  const holding = BR.mode === 'ball' && BR.ball.hold === me.id, B = BRAWLERS[me.b], A = A0.sup ? B.s : B.a, [tx, ty] = A0.t;
  const a = Math.atan2(ty - me.y, tx - me.x), d0 = Math.hypot(tx - me.x, ty - me.y), y = .12, cx = me.x * SC3, cz = me.y * SC3;
  BR.aimM.color.set(A0.sup ? '#ffd23f' : '#ffffff'); BR.aimM.opacity = A0.sup ? .42 : .3;
  const rect = (len, wid) => { BR.aimRect.visible = true; BR.aimRect.position.set(cx, y, cz); BR.aimRect.scale.set(wid * SC3, len * SC3, 1); BR.aimRect.rotation.set(-Math.PI / 2, 0, -a - Math.PI / 2); };
  const sector = (r, arc) => { BR.aimSec.visible = true; BR.aimSec.position.set(cx, y, cz); BR.aimSec.scale.set(r * SC3, r * SC3, 1); BR.aimSec.geometry.dispose(); BR.aimSec.geometry = new T.CircleGeometry(1, 30, a - arc / 2, arc); BR.aimSec.rotation.set(Math.PI / 2, 0, 0); };
  const circ = (x, z, r) => { BR.aimCirc.visible = true; BR.aimCirc.position.set(x * SC3, y + .01, z * SC3); BR.aimCirc.scale.setScalar(r * SC3); };
  if (holding) { rect(A0.sup ? 700 : 480, 30); return; }
  if (A.t === 'shot') { if (A.n > 1 && A.sp > .25) sector(A.range, A.sp + .08); else rect(A.range, Math.max(26, A.r * 3)); }
  else if (A.t === 'melee') sector(A.range + PR, A.arc);
  else if (A.t === 'wave' || A.t === 'heal' || A.t === 'shield' || A.t === 'rage' || (A.t === 'zone' && !A.range)) circ(me.x, me.y, A.r || 90);
  else if (A.t === 'charge') rect(A.dist, A.r * 2);
  else { const rng = A.range || A.dist || 300, dd = Math.min(d0, rng); circ(me.x + Math.cos(a) * dd, me.y + Math.sin(a) * dd, A.r || 60); rect(dd, 8); }
}
function brAuto(me) { let b = null, bd = 1e9; for (const t of BR.list) if (t.alive && brEnemy(me, t)) { const d = Math.hypot(t.x - me.x, t.y - me.y); if (d < bd && !(brBush(t.x, t.y) && d > 130)) { bd = d; b = t; } } return b ? [b.x, b.y] : null; }
/* --- Zeichnen --- */
function brRender(dt) {
  const me = BR.me, sc = BR.scene;
  for (const e of BR.list) {
    const h = e.h, vis = e.alive && (!brBush(e.x, e.y) || !brEnemy(me, e) || Math.hypot(e.x - me.x, e.y - me.y) < 130);
    h.root.visible = e.ring.visible = vis; if (!vis) continue;
    const moved = Math.hypot(e.x - (e.px || e.x), e.y - (e.py || e.y)) / Math.max(dt, .001) / 20; e.px = e.x; e.py = e.y;
    h.root.position.set(e.x * SC3, e.air > 0 ? Math.sin(Math.min(1, e.leap ? e.leap.u : .5) * Math.PI) * 4 : 0, e.y * SC3); h.root.rotation.y = Math.PI / 2 - e.a;
    animH(h, dt, { speed: moved > .3 ? Math.min(8, moved * 1.4) : 0 });
    if (e.fireT > 0) { h.sR.rotation.x = -1.5; h.eR.rotation.x = -.1; }
    e.ring.position.set(e.x * SC3, .06, e.y * SC3);
    if (brBush(e.x, e.y)) h.root.position.y -= .3;
  }
  // Busch durchsichtig, wenn ich drin bin
  BR.bushM.opacity = brBush(me.x, me.y) ? .45 : 1;
  // Geschosse
  BR.pm = BR.pm || []; let i = 0;
  for (const p of BR.proj) { let m = BR.pm[i]; if (!m) { m = new T.Mesh(BR.pGeo, BR.matT); sc.add(m); BR.pm[i] = m; } i++; const o = BR.ents.get(p.o); m.material = p.A.fire ? BR.matF : o && !brEnemy(me, o) ? BR.matT : BR.matE; m.visible = !(p.wait > 0);
    const s = Math.max(.6, p.r / 7); m.scale.setScalar(p.lob ? 1.6 : s); m.position.set(p.x * SC3, p.lob ? 1 + Math.sin(Math.min(1, p.u) * Math.PI) * 4 : 1.2, p.y * SC3); }
  for (; i < BR.pm.length; i++) BR.pm[i].visible = false;
  // Ball
  if (BR.mode === 'ball') {
    const b = BR.ball;
    if (!BR.host) { const h = b.hold && BR.ents.get(b.hold); if (h) { b.x = h.x + Math.cos(h.a) * 24; b.y = h.y + Math.sin(h.a) * 24; } else if (b.tx != null) { b.tx += b.vx * dt; b.ty += b.vy * dt; b.x += (b.tx - b.x) * Math.min(1, dt * 10); b.y += (b.ty - b.y) * Math.min(1, dt * 10); } }
    if (!BR.ballM) { const g = new T.Group(), bm = new T.Mesh(new T.IcosahedronGeometry(.65, 1), new T.MeshToonMaterial({ color: '#ffffff', gradientMap: BR_GRAD })), sp = new T.Mesh(new T.IcosahedronGeometry(.66, 0), new T.MeshBasicMaterial({ color: '#1a1a1a', wireframe: true })); g.add(bm, sp); const sh = new T.Mesh(BR.discGeo, BR.shadowM); sh.rotation.x = -Math.PI / 2; sh.scale.setScalar(.6); sh.position.y = -.6; g.add(sh); sc.add(g); BR.ballM = g; }
    BR.ballM.position.set(b.x * SC3, b.hold ? 1 : .7, b.y * SC3); BR.ballM.rotation.x += Math.hypot(b.vx, b.vy) * dt * .05; BR.ballM.rotation.z += b.vx * dt * .02;
  }
  // Kristalle
  BR.cm = BR.cm || []; i = 0;
  for (const c of BR.cr) { let m = BR.cm[i]; if (!m) { m = new T.Mesh(BR.crGeo, BR.matC); sc.add(m); BR.cm[i] = m; } i++; m.visible = true; m.position.set(c.x * SC3, .8 + Math.sin(BR.clock * 3 + c.id) * .15, c.y * SC3); m.rotation.y = BR.clock * 2; }
  for (; i < BR.cm.length; i++) BR.cm[i].visible = false;
  // Effekte
  for (const f of BR.fx) if (f.m) { f.t -= dt; const u = 1 - f.t / f.T; f.m.scale.setScalar(.2 + f.r * u); f.m.material.opacity = Math.max(0, 1 - u); if (f.t <= 0) { sc.remove(f.m); f.m.material.dispose(); } }
  BR.fx = BR.fx.filter(f => f.m ? f.t > 0 : true);
  BR.zm = BR.zm || []; i = 0;
  for (const z of BR.zones) { let m = BR.zm[i]; if (!m) { m = new T.Mesh(BR.discGeo, new T.MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false })); m.rotation.x = -Math.PI / 2; sc.add(m); BR.zm[i] = m; } i++; m.visible = true; m.material.color.set(z.col); m.material.opacity = z.warn ? .25 + .25 * Math.sin(BR.clock * 20) : .32; m.scale.setScalar(z.r * SC3); m.position.set(z.x * SC3, .1, z.y * SC3); }
  for (; i < BR.zm.length; i++) BR.zm[i].visible = false;
  if (BR.mode === 'ffa') { BR.gas.visible = true; BR.gas.scale.set(BR.ring * SC3, BR.ring * SC3 / 1.5, 1); }
  // Kamera
  brAimDraw();
  const port = innerHeight > innerWidth, H = port ? 46 : 34, Z = port ? 4 : 5;
  const cx = me.x * SC3, cz = me.y * SC3; BR.cam.position.set(cx, H, cz + Z); BR.cam.lookAt(cx, 0, cz); if (C.shake > 0) { BR.cam.position.x += (Math.random() - .5) * C.shake; C.shake -= dt; }
  BR.cam.aspect = innerWidth / innerHeight; BR.cam.updateProjectionMatrix();
  renderer.render(sc, BR.cam);
  brHud(dt);
}
function brHud(dt) {
  const cv = $('brhud'), g = cv.getContext('2d'), W = cv.width, H = cv.height, dpr = cv.width / cv.clientWidth, me = BR.me; g.clearRect(0, 0, W, H);
  const proj = (x, y, h) => { const v = new T.Vector3(x * SC3, h, y * SC3).project(BR.cam); return [(v.x + 1) / 2 * W, (1 - v.y) / 2 * H]; };
  g.textAlign = 'center';
  for (const e of BR.list) {
    if (!e.h.root.visible) continue; const [sx, sy] = proj(e.x, e.y, 5.8 * (BRAWLERS[e.b].c.scale || 1) + e.h.root.position.y);
    const w = 64 * dpr, en = brEnemy(me, e) && e !== me, col = e === me ? '#3dff6b' : en ? '#ff3d5a' : '#3d8bff';
    g.fillStyle = 'rgba(0,0,0,.6)'; g.fillRect(sx - w / 2 - 2, sy - 2, w + 4, 9 * dpr + 4); g.fillStyle = col; g.fillRect(sx - w / 2, sy, w * Math.max(0, e.hp / e.max), 9 * dpr);
    g.font = `800 ${11 * dpr}px system-ui`; g.fillStyle = '#fff'; g.fillText(e.name + (e.carry ? ' 💎' + e.carry : ''), sx, sy - 5 * dpr);
    if (e.shieldT > 0) { g.fillText('🛡', sx + w / 2 + 10 * dpr, sy + 8 * dpr); } if (e.stunT > 0) g.fillText('💫', sx, sy - 18 * dpr); if (e.rageT > 0) g.fillText('😡', sx - w / 2 - 10 * dpr, sy + 8 * dpr);
    if (e === me) { for (let k = 0; k < 3; k++) { g.fillStyle = k < me.ammo ? '#ffd23f' : 'rgba(255,255,255,.25)'; g.fillRect(sx - w / 2 + k * (w / 3) + 1, sy + 12 * dpr, w / 3 - 2, 5 * dpr); } }
  }
  for (const f of BR.fx) if (f.txt != null) { f.t -= dt; const [sx, sy] = proj(f.x, f.y, 4.5 + (.8 - f.t) * 3); g.globalAlpha = Math.max(0, f.t / .8); g.font = `900 ${16 * dpr}px system-ui`; g.fillStyle = f.col; g.fillText(f.txt, sx, sy); g.globalAlpha = 1; }
  BR.fx = BR.fx.filter(f => f.txt == null || f.t > 0);
  // Oben: Zeit und Punkte
  const tt = Math.max(0, BR.t), ts = Math.floor(tt / 60) + ':' + String(Math.floor(tt % 60)).padStart(2, '0');
  g.font = `900 ${22 * dpr}px system-ui`; g.fillStyle = '#fff';
  if (BR.mode === 'ffa') { g.fillText(`⏱ ${ts}   🥷 ${BR.list.filter(e => e.alive).length} übrig`, W / 2, 34 * dpr); }
  else { const mt = me.team, ic = BR.mode === 'crys' ? '💎' : BR.mode === 'ball' ? '⚽' : '⚔️'; g.fillStyle = '#3d8bff'; g.fillText(`${ic} ${BR.sc[mt]}`, W / 2 - 90 * dpr, 34 * dpr); g.fillStyle = '#fff'; g.fillText(ts, W / 2, 34 * dpr); g.fillStyle = '#ff3d5a'; g.fillText(`${BR.sc[1 - mt]} ${ic}`, W / 2 + 90 * dpr, 34 * dpr); g.font = `700 ${11 * dpr}px system-ui`; g.fillStyle = '#fff'; g.fillText('Ziel: ' + (BR.mode === 'ball' ? 2 : 10), W / 2, 50 * dpr); }
  if (BR.goalT > 0) { BR.goalT -= dt; g.font = `900 ${44 * dpr}px system-ui`; g.fillStyle = '#ffd23f'; g.fillText('⚽ TOR!', W / 2, H * .35); }
  g.textAlign = 'right'; g.font = `700 ${12 * dpr}px system-ui`; BR.feed.forEach((f, k) => { f.t -= dt; g.globalAlpha = Math.min(1, f.t); g.fillStyle = '#fff'; g.fillText(f.txt, W - 12 * dpr, 70 * dpr + k * 16 * dpr); }); g.globalAlpha = 1; BR.feed = BR.feed.filter(f => f.t > 0);
  g.textAlign = 'center';
  if (!me.alive && !BR.over) { g.font = `900 ${26 * dpr}px system-ui`; g.fillStyle = '#ff3d5a'; g.fillText(BR.mode === 'ffa' ? 'K.O.!' : 'K.O.! Zurück in ' + Math.ceil(Math.max(0, me.rsp)) + ' …', W / 2, H / 2); }
  if (BR.banner > 0) { g.globalAlpha = Math.min(1, BR.banner); g.font = `900 ${34 * dpr}px system-ui`; g.fillStyle = '#ffd23f'; g.fillText(AB_MODES[BR.mode].e + ' ' + AB_MODES[BR.mode].n, W / 2, H * .3); g.font = `700 ${14 * dpr}px system-ui`; g.fillStyle = '#fff'; g.fillText(AB_MODES[BR.mode].d, W / 2, H * .3 + 26 * dpr); g.globalAlpha = 1; }
  // Super-Knopf
  const sb = $('brsup'); sb.classList.toggle('ready', me.sup >= 1); sb.style.setProperty('--p', Math.round(me.sup * 100) + '%');
  // Touch-Sticks
  if (BR.touch && me.alive && !BR.over) {
    const gs = [[!BR.stL, 120, innerHeight - 120, '🏃'], [!BR.stR, innerWidth - 150, innerHeight - 110, '🎯']];
    for (const [show, x, y, ic] of gs) if (show) { g.globalAlpha = .32; g.fillStyle = '#000'; g.beginPath(); g.arc(x * dpr, y * dpr, 56 * dpr, 0, TAU); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 3 * dpr; g.stroke(); g.globalAlpha = .8; g.font = `${26 * dpr}px system-ui`; g.fillText(ic, x * dpr, y * dpr + 9 * dpr); g.globalAlpha = 1; }
  }
  for (const s of [BR.stL, BR.stR]) if (s) { g.globalAlpha = .5; g.strokeStyle = '#fff'; g.lineWidth = 3 * dpr; g.beginPath(); g.arc(s.x0 * dpr, s.y0 * dpr, 50 * dpr, 0, TAU); g.stroke(); g.fillStyle = s === BR.stR ? '#ffd23f' : '#fff'; g.beginPath(); g.arc(s.x * dpr, s.y * dpr, 22 * dpr, 0, TAU); g.fill(); g.globalAlpha = 1; }
  if (BR.stR && BR.stR.far) { const t = brStickTarget(); const [ax, ay] = proj(me.x, me.y, .2), [bx, by] = proj(t[0], t[1], .2); g.strokeStyle = 'rgba(255,210,63,.8)'; g.lineWidth = 4 * dpr; g.setLineDash([10 * dpr, 8 * dpr]); g.beginPath(); g.moveTo(ax, ay); g.lineTo(bx, by); g.stroke(); g.setLineDash([]); }
}
function brPhoneMode() {
  const el = document.documentElement;
  try { if (!document.fullscreenElement && el.requestFullscreen) el.requestFullscreen({ navigationUI: 'hide' }).then(() => { try { screen.orientation.lock('landscape').catch(() => { }); } catch (e) { } }).catch(() => { }); } catch (e) { }
}
function brResize() { const cv = $('brhud'), d = Math.min(2, devicePixelRatio || 1); cv.width = innerWidth * d; cv.height = innerHeight * d; }
addEventListener('resize', () => { if (BR.on) brResize(); });
/* --- Steuerung --- */
function brGround(cx, cy) { const v = new T.Vector3(cx / innerWidth * 2 - 1, -(cy / innerHeight) * 2 + 1, .5).unproject(BR.cam), d = v.sub(BR.cam.position).normalize(), t = -BR.cam.position.y / d.y; return [(BR.cam.position.x + d.x * t) / SC3, (BR.cam.position.z + d.z * t) / SC3]; }
function brStickTarget() { const s = BR.stR, me = BR.me, A = BRAWLERS[me.b][s.sup ? 's' : 'a'], rng = A.range || A.dist || A.r || 300, dx = s.x - s.x0, dy = s.y - s.y0, l = Math.hypot(dx, dy) || 1, k = Math.min(1, l / 50); return [me.x + dx / l * rng * k, me.y + dy / l * rng * k]; }
function brInitInput() {
  const hud = $('brhud');
  BR.keys = {};
  hud.addEventListener('pointerdown', e => {
    if (!BR.on || BR.over) return; e.preventDefault();
    if (e.pointerType === 'mouse') { if (e.button === 2) { BR.inp.sup = true; BR.inp.st = brGround(e.clientX, e.clientY); } else { BR.mouseDown = true; BR.inp.fire = true; BR.inp.ft = brGround(e.clientX, e.clientY); } return; }
    const left = e.clientX < innerWidth / 2;
    if (left && !BR.stL) BR.stL = { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY };
    else if (!left && !BR.stR) BR.stR = { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, far: false };
    hud.setPointerCapture(e.pointerId);
  });
  hud.addEventListener('pointermove', e => {
    if (!BR.on) return;
    if (e.pointerType === 'mouse') { BR.aim = brGround(e.clientX, e.clientY); return; }
    for (const s of [BR.stL, BR.stR]) if (s && s.id === e.pointerId) { const dx = e.clientX - s.x0, dy = e.clientY - s.y0, l = Math.hypot(dx, dy), k = Math.min(1, 50 / Math.max(l, 1)); s.x = s.x0 + dx * k; s.y = s.y0 + dy * k; if (s === BR.stR) { s.far = l > 18; if (s.far) { BR.touchAim = true; BR.me.a = Math.atan2(dy, dx); } } }
    if (BR.stL && BR.stL.id === e.pointerId) { BR.inp.mx = (BR.stL.x - BR.stL.x0) / 50; BR.inp.my = (BR.stL.y - BR.stL.y0) / 50; }
  });
  const up = e => {
    if (e.pointerType === 'mouse') { BR.mouseDown = false; return; }
    if (BR.stL && BR.stL.id === e.pointerId) { BR.stL = null; BR.inp.mx = BR.inp.my = 0; }
    if (BR.stR && BR.stR.id === e.pointerId) { const s = BR.stR; if (s.sup) { BR.inp.sup = true; BR.inp.st = s.far ? brStickTarget() : null; } else { BR.inp.fire = true; BR.inp.ft = s.far ? brStickTarget() : null; } BR.stR = null; BR.touchAim = false; }
  };
  hud.addEventListener('pointerup', up); hud.addEventListener('pointercancel', up);
  hud.addEventListener('contextmenu', e => e.preventDefault());
  const sb = $('brsup');
  sb.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); if (BR.me.sup < 1) return; if (e.pointerType === 'mouse') { BR.inp.sup = true; return; } BR.stR = { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, far: false, sup: true }; sb.setPointerCapture(e.pointerId); });
  sb.addEventListener('pointermove', e => { const s = BR.stR; if (s && s.id === e.pointerId) { const dx = e.clientX - s.x0, dy = e.clientY - s.y0, l = Math.hypot(dx, dy), k = Math.min(1, 50 / Math.max(l, 1)); s.x = s.x0 + dx * k; s.y = s.y0 + dy * k; s.far = l > 18; } });
  sb.addEventListener('pointerup', up);
  $('brquit').onclick = () => { if (BR.over || confirm('Match verlassen? Du bekommst dann keine Belohnung.')) { brCleanup(); closeUI(); openArcade(); brawlLobby(); } };
  addEventListener('keydown', e => { if (!BR.on || G.ui !== 'brawl') return; if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault(); BR.keys[e.code] = true; if (e.code === 'KeyE' || e.code === 'KeyQ' || e.code === 'Space') BR.inp.sup = true; }, true);
  addEventListener('keyup', e => { if (BR.keys) BR.keys[e.code] = false; }, true);
}

brInitInput();

/* ---------- Begehbares Flughafen-Terminal: Check-in → Sicherheitskontrolle → Wartebereich → Gate → Fluggastbrücke ---------- */
const TERM = { ticket: null, roofs: [], secMsgT: 0 };
const T_X = 32, T_Z0 = 34, T_Z1 = 66, T_H = 9, SEC_Z = 50, GATE_X = 15.5, BR_Z = 19;
function departTex(name) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 256; const g = c.getContext('2d');
  g.fillStyle = '#0b1220'; g.fillRect(0, 0, 512, 256); g.fillStyle = '#ffd23f'; g.font = 'bold 30px system-ui'; g.fillText('✈ ABFLUG', 18, 40); g.fillStyle = '#9fd4ff'; g.font = '20px system-ui'; g.fillText(name.replace('Flughafen ', ''), 240, 40);
  const ds = airports.filter(a => a.name !== name).map(a => a.name.replace('Flughafen ', '')).concat(['Palmeninsel', 'Pirateninsel']);
  g.font = 'bold 22px monospace';
  ds.slice(0, 7).forEach((d, i) => { const y = 78 + i * 26, hh = 8 + i, mm = (i * 17) % 60; g.fillStyle = '#ffffff'; g.fillText(String(hh).padStart(2, '0') + ':' + String(mm).padStart(2, '0'), 18, y); g.fillText(d.slice(0, 14).padEnd(14), 110, y); g.fillStyle = '#3dff6b'; g.fillText('Gate 1', 330, y); g.fillStyle = i ? '#9aa3ad' : '#ffd23f'; g.fillText(i ? 'pünktl.' : 'Boarding', 425, y); });
  const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; return t;
}
function buildTerminal(p, y, ap) {
  const b = new PB(), r = new PB(), glass = new PB(), W = (lx, lz) => [p.x + lx, p.z + lz];
  const wall = (x0, z0, x1, z1, h = T_H, col = '#e6e9ed') => { const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, w = Math.max(.6, Math.abs(x1 - x0)), d = Math.max(.6, Math.abs(z1 - z0)); b.box(col, cx, h / 2, cz, w, h, d); const [wx, wz] = W(cx, cz); addCollider({ x: wx, z: wz, hw: w / 2, hd: d / 2, top: y + h }); };
  const solid = (col, x, yy, z, w, h, d) => { b.box(col, x, yy, z, w, h, d); const [wx, wz] = W(x, z); addCollider({ x: wx, z: wz, hw: w / 2, hd: d / 2, top: y + yy + h / 2 }); };
  // Boden
  b.box('#d9d4cb', 0, .04, (T_Z0 + T_Z1) / 2, T_X * 2, .08, T_Z1 - T_Z0);
  b.box('#c9b98f', 0, .09, 61, 20, .02, 10); // Check-in-Teppich
  b.box('#2f5f9a', 0, .09, 42, 58, .02, 14); // Warte-Bereich
  // Außenwände: landseitig mit großem Eingang
  wall(-T_X, T_Z1, -5, T_Z1); wall(5, T_Z1, T_X, T_Z1); b.box('#cfd5db', 0, 7.5, T_Z1, 10, 3, .6);
  wall(-T_X, T_Z0, -T_X, T_Z1); wall(T_X, T_Z0, T_X, T_Z1);
  // Rollfeldseite: Glasfront, Gate-Tür bei GATE_X
  for (const [x0, x1] of [[-T_X, GATE_X - 2], [GATE_X + 2, T_X]]) { const cx = (x0 + x1) / 2, w = x1 - x0; b.box('#cfd5db', cx, .6, T_Z0, w, 1.2, .6); glass.box('#9fd4ff', cx, 5, T_Z0, w, 7.6, .2); b.box('#cfd5db', cx, 8.9, T_Z0, w, .4, .6); for (let x = x0 + 4; x < x1; x += 4) b.box('#cfd5db', x, 4.6, T_Z0, .25, 8, .5); const [wx, wz] = W(cx, T_Z0); addCollider({ x: wx, z: wz, hw: w / 2, hd: .3, top: y + T_H }); }
  b.box('#cfd5db', GATE_X, 6.5, T_Z0, 4, 5, .6);
  // Dach (wird ausgeblendet, wenn man drin ist)
  r.box('#cfd5db', 0, T_H + .4, (T_Z0 + T_Z1) / 2, T_X * 2 + 1, .8, T_Z1 - T_Z0 + 1); for (let x = -24; x <= 24; x += 12) r.box('#9fd4ff', x, T_H + .85, 50, 6, .1, 22);
  r.box('#bfc6ce', 0, T_H - .05, (T_Z0 + T_Z1) / 2, T_X * 2, .1, T_Z1 - T_Z0); const lamps = new PB(); for (let x = -26; x <= 26; x += 8.6) for (let z = T_Z0 + 4; z < T_Z1 - 2; z += 7) lamps.box('#fff6dc', x, T_H - .14, z, 3.2, .08, .7);
  // Check-in-Schalter
  const desks = [];
  for (const sx of [-1, 1]) { solid('#3f4a5a', sx * 15, .6, 58, 16, 1.2, 1.4); b.box('#e6e9ed', sx * 15, 1.25, 58, 16.2, .1, 1.6); b.box('#1f4e9c', sx * 15, 4.5, 55.4, 16, 1.6, .2); for (let k = -1; k <= 1; k++) b.box('#6a7280', sx * 15 + k * 5, .25, 59.6, 1.6, .5, 1); solid('#e6e9ed', sx * 15, 2, 54.5, 16, 4, .4); desks.push(sx * 15); }
  // Sicherheitskontrolle: Wand mit 2 Spuren (x -5..-1 und 1..5)
  wall(-T_X, SEC_Z, -9, SEC_Z, T_H, '#d0d6de'); wall(9, SEC_Z, T_X, SEC_Z, T_H, '#d0d6de'); wall(-1, SEC_Z, 1, SEC_Z, 3, '#d0d6de');
  b.box('#d0d6de', 0, 6, SEC_Z, 18, 6, .6);
  for (const sx of [-1, 1]) {
    solid('#5a6270', sx * 7, .55, SEC_Z, 4, 1.1, 3.4); // Röntgen-Band
    b.box('#2a2f38', sx * 7, 1.4, SEC_Z, 2.2, 1.4, 1.8).box('#111', sx * 7, 1.12, SEC_Z + 1.9, 1.4, .04, 1.4).box('#111', sx * 7, 1.12, SEC_Z - 1.9, 1.4, .04, 1.4);
    b.box('#7a828e', sx * 7, .5, SEC_Z + 3.4, 1.2, .9, 3).box('#7a828e', sx * 7, .5, SEC_Z - 3.4, 1.2, .9, 3); // Rollbahn
    for (const ex of [sx * 5, sx * 1.15]) solid('#b8bec8', ex - sx * .1, 1.3, SEC_Z, .3, 2.6, .5); // Torrahmen
    b.box('#b8bec8', sx * 3.05, 2.7, SEC_Z, 4.1, .3, .5);
    b.box('#ffffff', sx * 3, .1, SEC_Z, 3.6, .02, 1.6);
  }
  // Wartebereich: Sitzreihen, Café, Fenster-Blick
  for (const sx of [-1, 1]) for (let row = 0; row < 3; row++) { const z = 46 - row * 3.6, x = sx * 18; solid('#2a3f6b', x, .25, z, 12, .5, 1); b.box('#2a3f6b', x, .8, z + .45 * (row % 2 ? 1 : -1), 12, 1, .15); for (let k = -5; k <= 5; k += 2) b.box('#1f2f50', x + k, .55, z, .1, .2, 1); }
  solid('#8a5a2a', -6, .6, 39, 6, 1.2, 1.6); b.box('#3a2a1a', -6, 3, 40.2, 6, 1.4, .3); b.box('#ffd23f', -6, 1.3, 39, 1.4, .1, .6);
  // Gate-Bereich und Fluggastbrücke
  b.box('#3dff6b', GATE_X, 3.4, T_Z0 + .4, 3, .8, .1);
  for (const sx of [-1, 1]) { const x = GATE_X + sx * 1.9; b.box('#aeb4bc', x, 1.6, (T_Z0 + BR_Z) / 2, .3, 3.2, T_Z0 - BR_Z); const [wx, wz] = W(x, (T_Z0 + BR_Z) / 2); addCollider({ x: wx, z: wz, hw: .2, hd: (T_Z0 - BR_Z) / 2, top: y + 3.2 }); }
  b.box('#8a9099', GATE_X, .1, (T_Z0 + BR_Z) / 2, 3.6, .2, T_Z0 - BR_Z); r.box('#aeb4bc', GATE_X, 3.35, (T_Z0 + BR_Z) / 2, 4.2, .3, T_Z0 - BR_Z);
  for (let z = BR_Z + 2; z < T_Z0; z += 3) for (const sx of [-1, 1]) b.box('#6a7280', GATE_X + sx * 2.05, 1.65, z, .2, 3.3, .3);
  for (let z = BR_Z + 1; z < T_Z0; z += 2) b.box('#fff7c0', GATE_X, .21, z, .3, .02, .8);
  solid('#aeb4bc', GATE_X, 1.6, BR_Z - .2, 3.8, 3.2, .4); b.box('#d7263d', GATE_X, 1.4, BR_Z + .05, 1.4, 2.4, .05);
  const m = b.mesh(); m.position.set(p.x, y, p.z); scene.add(m);
  const roof = r.mesh(); roof.position.set(p.x, y, p.z); const lm = lamps.mesh(new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false }), false); roof.add(lm); scene.add(roof); TERM.roofs.push(roof);
  const gm = glass.mesh(new T.MeshStandardMaterial({ color: '#9fd4ff', transparent: true, opacity: .32, roughness: .1, metalness: .3, depthWrite: false }), false); gm.position.set(p.x, y, p.z); scene.add(gm);
  // Anzeigetafel
  const board = new T.Mesh(new T.PlaneGeometry(8, 4), new T.MeshBasicMaterial({ map: departTex(p.name), toneMapped: false })); board.position.set(p.x - 18, y + 5.5, p.z + SEC_Z - .4); board.rotation.y = Math.PI; scene.add(board);
  const board2 = board.clone(); board2.position.set(p.x, y + 6, p.z + 56.2); board2.rotation.y = 0; scene.add(board2);
  // Schilder
  const L = (t, x, yy, z, col) => { const l = makeLabel(t, 1.6, { color: col }); l.position.set(p.x + x, y + yy, p.z + z); scene.add(l); };
  L('🛄 Terminal – Eingang', 0, 11.5, T_Z1 + 1, '#9fd4ff'); L('🎫 Check-in', 0, 7.5, 57, '#ffd23f'); L('🛂 Sicherheitskontrolle', 0, 4.4, SEC_Z + 1, '#ffffff'); L('Gate 1 ✈', GATE_X, 4.6, T_Z0 + 1.2, '#3dff6b'); L('☕ Café', -6, 4.6, 40, '#ffb08a');
  // Personal
  const staff = (x, z, ry, top, f) => { const c = Object.assign(randomNpcCfg(Math.random), { outfit: 'uniform', top, bottom: '#1a1f2a', f }); const h = buildHumanoid(c, { noShadow: true }); animH(h, .2, { speed: 0 }); h.root.position.set(p.x + x, y, p.z + z); h.root.rotation.y = ry; scene.add(h.root); };
  staff(-15, 56.6, 0, '#1f4e9c', 1); staff(15, 56.6, 0, '#1f4e9c', 0); staff(-9, SEC_Z + 1.5, Math.PI / 2, '#2a2f38', 0); staff(9, SEC_Z - 1.5, -Math.PI / 2, '#2a2f38', 1); staff(-6, 37.8, Math.PI, '#8a5a2a', 1); staff(GATE_X + 3, T_Z0 + 2, -Math.PI / 2, '#1f4e9c', 1);
  // Flugzeug am Gate
  const jet = planeMesh('jet'); jet.position.set(p.x + GATE_X + 1, y + 1.2, p.z + BR_Z - 5.5); jet.rotation.y = Math.PI / 2; scene.add(jet);
  Object.assign(ap, { desks: desks.map(x => new T.Vector3(p.x + x, y, p.z + 60.2)), gate: new T.Vector3(p.x + GATE_X, y, p.z + BR_Z + 1.2), arrive: new T.Vector3(p.x + GATE_X - 3, y, p.z + T_Z0 + 3), secX: [p.x - 5, p.x + 5] });
}
const inTerminal = a => P.pos.x > a.x - T_X - .5 && P.pos.x < a.x + T_X + .5 && ((P.pos.z > a.z + T_Z0 - .5 && P.pos.z < a.z + T_Z1 + .5) || (Math.abs(P.pos.x - a.x - GATE_X) < 2.4 && P.pos.z > a.z + BR_Z - 1 && P.pos.z < a.z + T_Z0)) && P.pos.y < a.y + 6;
function terminalTick(dt) {
  let inside = null; for (const a of airports) if (a.gate && Math.abs(P.pos.x - a.x) < 40 && inTerminal(a)) inside = a;
  TERM.roofs.forEach(r => r.visible = true); if (inside) TERM.roofs[airports.indexOf(inside)].visible = camera.position.y < inside.y + T_H - .4;
  TERM.secMsgT -= dt;
  if (inside) {
    const lz = P.pos.z - inside.z, lx = P.pos.x - inside.x, side = lz < SEC_Z ? 'air' : 'land';
    if (TERM.side === 'land' && side === 'air' && Math.abs(lx) < 6 && TERM.secMsgT <= 0) { TERM.secMsgT = 4; sfx('ding'); msg(TERM.ticket ? '🛂 Sicherheitskontrolle: Alles in Ordnung – gute Reise! Weiter zu Gate 1 ✈' : '🛂 Sicherheitskontrolle: Alles in Ordnung! (Ohne Ticket kannst du hier nur schauen – Check-in ist vorne.)', true); }
    TERM.side = side;
  } else TERM.side = null;
}
function openCheckin(a) {
  const list = flightDests().filter(d => d.name !== a.name && Math.hypot(d.x - a.x, d.z - a.z) > 60), here = { x: a.x, z: a.z };
  const back = S.trip && S.trip.kind === 'flight' && list.find(d => d.name === S.trip.from); if (back) { list.splice(list.indexOf(back), 1); list.unshift(back); }
  $('liftT').textContent = '🎫 Check-in – ' + a.name.replace('Flughafen ', '');
  $('liftB').innerHTML = (TERM.ticket ? `<p class="pnote">Du hast schon ein Ticket nach <b>${esc(TERM.ticket.d.name.replace('Flughafen ', '').replace('Insel-Flughafen ', ''))}</b>. Ein neues ersetzt es (das alte wird erstattet).</p>` : '') + `<p class="pnote">Wähle dein Ziel. Danach: 🛂 Sicherheitskontrolle → Wartebereich → <b>Gate 1</b> → durch die Fluggastbrücke ins Flugzeug. Du hast ¥${S.yen.toLocaleString('de-DE')}.</p><div class="opts" style="flex-direction:column">` +
    list.map((d, i) => { const pr = travelPrice('flight', here, d); return `<button class="opt ${back === d ? 'on' : ''}" data-ck="${i}" ${S.yen + (TERM.ticket ? TERM.ticket.pr : 0) < pr ? 'disabled' : ''}>${back === d ? '↩ Zurück: ' : ''}${esc(d.name.replace('Flughafen ', '✈ ').replace('Insel-Flughafen ', '🏝 '))} · ¥${pr}</button>`; }).join('') + '</div>';
  $('liftB').querySelectorAll('[data-ck]').forEach(x => x.onclick = () => {
    const d = list[+x.dataset.ck], pr = travelPrice('flight', here, d); if (TERM.ticket) S.yen += TERM.ticket.pr; if (S.yen < pr) return; S.yen -= pr; save();
    TERM.ticket = { d, pr, from: a.name, ap: a }; closeUI(); sfx('buy');
    msg(`🎫 Ticket nach ${d.name.replace('Flughafen ', '').replace('Insel-Flughafen ', '')}! Jetzt durch die Sicherheitskontrolle zu Gate 1.`, true);
  });
  openUI('lift');
}
function terminalInteract(consider) {
  for (const a of airports) {
    if (!a.gate || Math.abs(P.pos.x - a.x) > 40 || Math.abs(P.pos.z - a.z - 45) > 30) continue;
    for (const d of a.desks) consider(d, 3.2, '🎫 Check-in: Flug buchen', () => openCheckin(a));
    consider(a.gate, 2.6, TERM.ticket && TERM.ticket.ap === a ? '🛫 Einsteigen nach ' + TERM.ticket.d.name.replace('Flughafen ', '').replace('Insel-Flughafen ', '') : '🛫 Flugzeug-Tür (Ticket nötig)', () => {
      if (!TERM.ticket || TERM.ticket.ap !== a) { msg('Du brauchst zuerst ein Ticket vom 🎫 Check-in-Schalter vorne im Terminal.', true); return; }
      const t = TERM.ticket; TERM.ticket = null; sfx('door'); travelTo('flight', t.d, t.from);
    });
  }
}

/* ---------- Parkplätze am Zuhause: Fahrzeuge aus dem Fahrzeugmenü auf Platz 1–6 abstellen ---------- */
const PARK_N = 6, PK = { key: '', live: [], slots: null };
function parkInfo(k) { // Fleet-Schlüssel → {kind, col, tune, opt, name}
  if (k.includes(':')) { const [id, w] = k.split(':'), pk = PACKS.find(p => p.id === id); if (!pk || !hasPack(id) || w !== 'car') return null; return { kind: pk.car.base, col: pk.car.col, tn: {}, opt: { col: pk.car.col, pack: pk, name: pk.car.name }, name: pk.car.name }; }
  if (!VEH[k] || VEH[k].boat || !S.vehicles.includes(k)) return null; const tn = S.tune[k] || {}; return { kind: k, col: tn.color || VEH[k].col || '#c62f2f', tn, opt: null, name: VEH[k].name };
}
function parkSlots(hs) { // eine Reihe freier Plätze neben dem Zuhause suchen
  for (const r0 of [9, 14, 20, 28]) for (let d = 0; d < 8; d++) {
    const a = d / 8 * TAU, dx = Math.sin(a), dz = Math.cos(a), px = -dz, pz = dx, cx = hs.x + dx * r0, cz = hs.z + dz * r0, out = [];
    for (let i = 0; i < PARK_N; i++) { const o = (i - (PARK_N - 1) / 2) * 3.6, x = cx + px * o, z = cz + pz * o; if (heightAt(x, z) < .5 || overlapsCollider(x, z, 1.3, 2.6) || insideBuilding(_v.set(x, groundAt(x, z) + 1, z))) break; out.push({ x, z, yaw: a + Math.PI }); }
    if (out.length === PARK_N) return out;
  }
  return Array.from({ length: PARK_N }, (_, i) => ({ x: hs.x + 8 + i * 3.6, z: hs.z + 8, yaw: Math.PI }));
}
function parkClear() { for (const l of PK.live) { scene.remove(l.m); if (l.lab) scene.remove(l.lab); } PK.live.length = 0; }
function parkTick() {
  const hs = homeSpot(), park = S.park || [];
  const near = hs && Math.hypot(hs.x - P.pos.x, hs.z - P.pos.z) < 300;
  const key = near ? hs.key + '|' + park.join(',') + '|' + S.vehicles.length + '|' + (myRide && myRide.parkSlot != null ? myRide.parkSlot : '') + '|' + JSON.stringify(park.map(k => k && S.tune[k] ? S.tune[k] : 0)) : '';
  if (key === PK.key) return; PK.key = key; parkClear(); if (!near) { PK.slots = null; return; }
  if (!PK.slots || PK.slotKey !== hs.key) { PK.slots = parkSlots(hs); PK.slotKey = hs.key; }
  PK.slots.forEach((sl, i) => {
    const y = groundAt(sl.x, sl.z), lab = makeLabel(String(i + 1), 1.2, { color: '#ffd23f' }); lab.position.set(sl.x, y + 2.6, sl.z); scene.add(lab);
    const line = new PB(); line.box('#ffffff', 1.5, .02, 0, .12, .03, 5).box('#ffffff', -1.5, .02, 0, .12, .03, 5); const lm = line.mesh(undefined, false); lm.position.set(sl.x, y + .01, sl.z); lm.rotation.y = sl.yaw; scene.add(lm);
    const k = park[i], inf = k && parkInfo(k);
    PK.live.push({ m: lm, lab: null, i }); PK.live.push({ m: lab, i });
    if (!inf || (myRide && myRide.parkSlot === i)) return;
    const m = makeCar(inf.kind, inf.col); applyTune(m, inf.kind, inf.tn); if (inf.opt) addLivery(m, inf.opt.pack);
    m.position.set(sl.x, y, sl.z); m.rotation.y = sl.yaw; scene.add(m); PK.live.push({ m, i, car: true, inf, sl });
  });
}
function parkInteract(consider) {
  if (P.veh) return;
  for (const l of PK.live) if (l.car && Math.abs(l.sl.x - P.pos.x) < 6 && Math.abs(l.sl.z - P.pos.z) < 6)
    consider(l.m.position, 3.2, `🚗 Platz ${l.i + 1}: ${l.inf.name} – einsteigen`, () => parkTake(l));
}
function parkTake(l) {
  const { inf, sl, i } = l, pos = new T.Vector3(sl.x, groundAt(sl.x, sl.z), sl.z);
  if (myRide) { scene.remove(myRide.mesh); const j = cars.indexOf(myRide); if (j >= 0) cars.splice(j, 1); }
  const m = makeCar(inf.kind, inf.col); applyTune(m, inf.kind, inf.tn); if (inf.opt) addLivery(m, inf.opt.pack);
  m.position.copy(pos); m.rotation.y = sl.yaw; scene.add(m);
  myRide = { kind: inf.kind, mesh: m, ai: false, parked: true, own: !inf.opt, pk: inf.opt ? inf.opt.pack.id : null, pos, yaw: sl.yaw, pitch: 0, roll: 0, type: 'car', speed: 0, parkSlot: i };
  cars.push(myRide); PK.key = ''; parkTick(); enterVehicle(myRide); sfx('door');
}
function parkSet(k, i) {
  const park = S.park || (S.park = []); while (park.length < PARK_N) park.push(null);
  if (park[i] === k) { park[i] = null; msg('Platz ' + (i + 1) + ' ist jetzt frei.'); }
  else { for (let j = 0; j < PARK_N; j++) if (park[j] === k) park[j] = null; park[i] = k; const hs = homeSpot(); msg(hs ? `🅿️ ${parkInfo(k).name} steht jetzt auf Platz ${i + 1} bei ${hs.name}!` : `🅿️ Platz ${i + 1} gespeichert – sobald du ein Zuhause hast, steht das Auto dort.`, true); }
  if (myRide && myRide.parkSlot != null) myRide.parkSlot = null;
  sfx('ding'); save(); PK.key = ''; renderPhone();
}

/* ---------- Ego-Sicht: echtes Cockpit im Auto und im Flugzeug (Lenkrad, Tacho, Scheiben, Beifahrersitz, Instrumente) ---------- */
function cpGauge(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 4; return { c, g: c.getContext('2d'), t }; }
function cpBar(b, col, x0, y0, z0, x1, y1, z1, th) { const dy = y1 - y0, dz = z1 - z0, dx = x1 - x0, L = Math.hypot(dx, dy, dz); b.add(GEO.box, col, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, th, L, th, Math.atan2(dz, dy), 0, Math.atan2(-dx, Math.hypot(dy, dz))); }
function buildCarCockpit(v) {
  const K = CAR_KINDS[v.kind], [z0, y0] = K.glass[0], [z1, y1] = K.glass[1], [z2] = K.glass[2], [z3] = K.glass[3], w = K.w, hw = w / 2 - .07;
  const ex = -.4, ey = y1 - .2, ez = z1 - .75, IN = '#24272d', SEAT = '#3a3f4a', TRIM = (S.tune[v.kind] || {}).color || (VEH[v.kind] || {}).col || '#7a828e';
  const g = new T.Group(), b = new PB();
  // Armaturenbrett
  b.box(IN, 0, y0 - .26, z0 - .32, w - .14, .32, .58).box('#1a1c21', 0, y0 - .095, z0 - .22, w - .2, .03, .42).box(IN, 0, y0 - .5, z0 - .55, w - .2, .4, .4);
  b.box('#14161a', ex, y0 - .02, z0 - .5, .44, .16, .12); // Tacho-Haube
  b.box('#2f3238', .1, y0 - .1, z0 - .58, .3, .2, .04).box('#4ff6ff', .1, y0 - .08, z0 - .6, .22, .1, .01); // Mittelbildschirm
  for (const x of [-hw + .12, hw - .12]) b.box('#15171b', x, y0 - .05, z0 - .58, .12, .07, .03); // Lüftung
  // Mittelkonsole und Schalthebel
  b.box(IN, 0, .62, ez - .15, .28, .34, 1.1).add(GEO.cyl, '#111', 0, .86, ez + .2, .02, .22, .02).add(GEO.sph, '#1a1a1a', 0, .98, ez + .2, .05, .05, .05);
  // Türverkleidung + Fensterrahmen
  for (const sx of [-1, 1]) { b.box(IN, sx * hw, (y0 + .38) / 2, (z0 + z3) / 2, .06, y0 - .38, Math.abs(z0 - z3)).box(TRIM, sx * hw, y0 + .01, (z0 + z3) / 2, .08, .04, Math.abs(z0 - z3)).box('#30343a', sx * (hw - .05), y0 - .18, ez + .05, .05, .06, .5); }
  // A-Säulen, Dachhimmel, Rückspiegel
  for (const sx of [-1, 1]) cpBar(b, TRIM, sx * hw, y0, z0, sx * (hw - .03), y1, z1, .07);
  b.box('#c9ccd1', 0, y1 - .03, (z1 + z2) / 2, w - .12, .04, Math.abs(z1 - z2) + .05).box(TRIM, 0, y1 - .02, z1 - .02, w - .1, .06, .07);
  b.box('#111', 0, y1 - .11, z1 - .1, .26, .08, .03).box('#9fb6cc', 0, y1 - .11, z1 - .118, .23, .06, .005);
  // Sitze (Fahrer hinter dir, Beifahrer daneben)
  for (const sx of [-.4, .4]) { b.box(SEAT, sx, ey - .78, ez - .02, .5, .14, .54).box(SEAT, sx, ey - .32, ez - .36, .5, .78, .12, 0).box(SEAT, sx, ey + .12, ez - .38, .3, .2, .1); }
  // Lenksäule
  b.add(GEO.cyl, '#1a1c21', ex, ey - .58, ez + .7, .045, .45, .045, -1.0, 0, 0);
  g.add(b.mesh(undefined, false));
  // Lenkrad
  const wheel = new T.Group(), wm = new T.MeshStandardMaterial({ color: '#16171a', roughness: .6 });
  wheel.add(new T.Mesh(new T.TorusGeometry(.17, .022, 8, 26), wm));
  for (const a of [0, Math.PI * .5 + Math.PI, Math.PI]) { const sp = new T.Mesh(new T.BoxGeometry(.15, .025, .02), wm); sp.position.set(Math.cos(a) * .085, Math.sin(a) * .085, 0); sp.rotation.z = a; wheel.add(sp); }
  const hub = new T.Mesh(new T.CylinderGeometry(.045, .045, .04, 14), wm); hub.rotation.x = Math.PI / 2; wheel.add(hub);
  const holder = new T.Group(); holder.position.set(ex, ey - .5, ez + .48); holder.rotation.x = -.6; holder.add(wheel); g.add(holder);
  // Tacho (km/h) – Bild wird laufend neu gemalt
  const ga = cpGauge(256, 128), sp = new T.Mesh(new T.PlaneGeometry(.36, .18), new T.MeshBasicMaterial({ map: ga.t, toneMapped: false }));
  sp.position.set(ex, y0 - .03, z0 - .57); sp.rotation.set(-.3, Math.PI, 0); g.add(sp);
  v.mesh.add(g); g.visible = false;
  return { g, wheel, ga, kind: 'car', t: 0 };
}
function drawCarGauge(cp, v) {
  const { g, c, t } = cp.ga, kmh = Math.round(Math.abs(v.speed) * 3.6), max = Math.round(((VEH[v.kind] || {}).max || 40) * 3.6 * 1.3);
  g.fillStyle = '#07090c'; g.fillRect(0, 0, 256, 128);
  const cx = 70, cy = 72, r = 52; g.lineWidth = 6; g.strokeStyle = '#2a2f38'; g.beginPath(); g.arc(cx, cy, r, Math.PI * .75, Math.PI * 2.25); g.stroke();
  const u = Math.min(1, kmh / max); g.strokeStyle = u > .8 ? '#ff4a3a' : '#4ff6ff'; g.beginPath(); g.arc(cx, cy, r, Math.PI * .75, Math.PI * (.75 + 1.5 * u)); g.stroke();
  const a = Math.PI * (.75 + 1.5 * u); g.strokeStyle = '#ff7a1a'; g.lineWidth = 3; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(a) * (r - 8), cy + Math.sin(a) * (r - 8)); g.stroke();
  g.fillStyle = '#fff'; g.font = 'bold 34px system-ui'; g.textAlign = 'center'; g.fillText(kmh, 186, 66); g.font = '16px system-ui'; g.fillStyle = '#9fb6cc'; g.fillText('km/h', 186, 88);
  g.fillStyle = v.speed < -.5 ? '#ffd23f' : '#3dff6b'; g.font = 'bold 18px system-ui'; g.fillText(v.speed < -.5 ? 'R' : kmh < 1 ? 'N' : 'D', 186, 116);
  t.needsUpdate = true;
}
function buildPlaneCockpit(v, seat) {
  const g = new T.Group(), b = new PB(), [ex, ey, ez] = seat, IN = '#20242b', heli = v.kind === 'heli', stick = v.kind === 'fighter' || v.kind === 'blackbird' || heli;
  // Instrumententafel + Blendschutz
  b.box(IN, 0, ey - .36, ez + .78, 1.05, .42, .14).box('#15181d', 0, ey - .13, ez + .74, 1.12, .05, .3).box(IN, 0, ey - .62, ez + .6, .9, .3, .45);
  // Seitenkonsolen, Schubhebel
  for (const sx of [-1, 1]) b.box(IN, sx * .52, ey - .5, ez + .1, .22, .22, 1.0);
  b.add(GEO.cyl, '#111', -.5, ey - .3, ez + .25, .02, .2, .02, .5, 0, 0).box('#c62f2f', -.5, ey - .21, ez + .3, .06, .05, .05);
  // Sitz
  b.box('#3a3f4a', 0, ey - .72, ez - .05, .55, .14, .5).box('#3a3f4a', 0, ey - .25, ez - .38, .55, .85, .14);
  // Steuer: Knüppel oder Steuerhorn
  if (stick) b.add(GEO.cyl, '#1a1a1a', 0, ey - .55, ez + .35, .025, .36, .025, .25, 0, 0).box('#1a1a1a', 0, ey - .37, ez + .4, .06, .08, .05);
  else b.add(GEO.cyl, '#1a1a1a', 0, ey - .45, ez + .55, .03, .3, .03, -1.2, 0, 0).box('#1a1a1a', 0, ey - .4, ez + .42, .36, .04, .04).box('#1a1a1a', -.18, ey - .35, ez + .42, .04, .12, .04).box('#1a1a1a', .18, ey - .35, ez + .42, .04, .12, .04);
  // Kanzel-/Fensterrahmen
  const FR = '#2a2e35';
  for (const sx of [-1, 1]) { cpBar(b, FR, sx * .6, ey - .12, ez + .8, sx * .5, ey + .45, ez + .2, .05); b.box(FR, sx * .62, ey - .14, ez + .2, .05, .05, 1.4); }
  b.box(FR, 0, ey + .46, ez + .05, 1.0, .05, .05);
  if (!stick) cpBar(b, FR, 0, ey - .12, ez + .84, 0, ey + .45, ez + .22, .04);
  if (heli) b.box(FR, 0, ey + .5, ez - .2, 1.3, .04, .9);
  const AC = (PLANE_INFO[v.kind] || {}).color || '#c62f2f';
  if (!heli) b.box(AC, 0, ey - .78, ez + 1.7, .95, .34, 1.9).box('#2a2e35', 0, ey - .6, ez + 2.4, .3, .12, .5);
  for (const sx of [-1, 1]) b.box(AC, sx * .72, ey - .62, ez + .5, .08, .22, 1.2);
  g.add(b.mesh(undefined, false));
  const ga = cpGauge(512, 160), pn = new T.Mesh(new T.PlaneGeometry(.95, .3), new T.MeshBasicMaterial({ map: ga.t, toneMapped: false }));
  pn.position.set(0, ey - .33, ez + .705); pn.rotation.set(-.15, Math.PI, 0); g.add(pn);
  const sc = v.mesh.scale.x || 1; g.scale.setScalar(1 / sc); g.position.set(0, 0, 0);
  const eye = new T.Vector3(ex, ey, ez), hide = [], sph = new T.Sphere();
  for (const c of v.mesh.children) if (c.isMesh && c.geometry) { c.geometry.computeBoundingSphere(); sph.copy(c.geometry.boundingSphere).applyMatrix4(c.matrix); if ((sph.center.distanceTo(eye) < sph.radius + .5 && Math.abs(sph.center.x) < 1.6) || (Math.abs(sph.center.x) < 1.3 && sph.center.z > ez - 2.5 && sph.center.z < ez + 4.5 && sph.radius < 6)) hide.push(c); }
  v.mesh.add(g); g.visible = false;
  return { g, ga, kind: 'plane', t: 0, hide };
}
function drawPlaneGauge(cp, v) {
  const { g, t } = cp.ga, kmh = Math.round(Math.abs(v.speed) * 3.6), alt = Math.max(0, Math.round(v.pos.y - Math.max(0, heightAt(v.pos.x, v.pos.z))));
  g.fillStyle = '#07090c'; g.fillRect(0, 0, 512, 160);
  const dial = (x, lab, val, u, col) => { g.strokeStyle = '#2a2f38'; g.lineWidth = 6; g.beginPath(); g.arc(x, 82, 56, 0, TAU); g.stroke(); g.strokeStyle = col; g.beginPath(); g.arc(x, 82, 56, -Math.PI / 2, -Math.PI / 2 + TAU * Math.min(1, u)); g.stroke(); g.fillStyle = '#fff'; g.font = 'bold 26px system-ui'; g.textAlign = 'center'; g.fillText(val, x, 88); g.fillStyle = '#9fb6cc'; g.font = '14px system-ui'; g.fillText(lab, x, 110); };
  dial(70, 'km/h', kmh, kmh / (((PLANE_INFO[v.kind] || {}).max || 60) * 3.6), '#4ff6ff');
  // künstlicher Horizont
  g.save(); g.beginPath(); g.arc(256, 82, 58, 0, TAU); g.clip(); g.translate(256, 82); g.rotate(-(v.roll || 0)); const off = (v.pitch || 0) * 90;
  g.fillStyle = '#3a8adf'; g.fillRect(-90, -90 + off, 180, 90); g.fillStyle = '#8a5a2a'; g.fillRect(-90, off, 180, 90); g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.moveTo(-60, off); g.lineTo(60, off); g.stroke(); g.restore();
  g.strokeStyle = '#ffd23f'; g.lineWidth = 4; g.beginPath(); g.moveTo(220, 82); g.lineTo(245, 82); g.moveTo(267, 82); g.lineTo(292, 82); g.stroke(); g.strokeStyle = '#2a2f38'; g.lineWidth = 6; g.beginPath(); g.arc(256, 82, 58, 0, TAU); g.stroke();
  dial(442, 'Höhe m', alt, alt / 800, '#3dff6b');
  g.fillStyle = '#ffd23f'; g.font = 'bold 13px system-ui'; g.textAlign = 'left'; g.fillText('GAS ' + Math.round((v.throttle || 0) * 100) + '%', 8, 18);
  t.needsUpdate = true;
}
function cockpitTick(dt) {
  const v = P.veh, want = v && C.mode === 'fps' && !P.board && !P.alight ? v : null;
  if (cockpitTick.cur && cockpitTick.cur !== want) { const c = cockpitTick.cur.cockpit; if (c) { c.g.visible = false; if (c.hide) c.hide.forEach(m => m.visible = true); } cockpitTick.cur = null; }
  if (!want) return;
  let cp = want.cockpit;
  if (!cp) {
    if (want.type === 'car') { const K = CAR_KINDS[want.kind]; if (!K || !K.glass || K.bike || K.boat || K.tank) return; cp = buildCarCockpit(want); }
    else if (want.type === 'plane') { const s = want.kind === 'heli' ? [0, .5, 1.2] : want.kind === 'jet' ? [0, .7, 5.2] : want.kind === 'fighter' ? [0, 1.0, 3.2] : want.kind === 'blackbird' ? [0, .95, 5.6] : [0, .9, 1.0]; cp = buildPlaneCockpit(want, s); }
    else return;
    want.cockpit = cp;
  }
  cp.g.visible = true; cockpitTick.cur = want; if (cp.hide) cp.hide.forEach(m => m.visible = false);
  if (cp.wheel) cp.wheel.rotation.z = lerp(cp.wheel.rotation.z, (inp.mx || 0) * 1.6, Math.min(1, 10 * dt));
  if ((cp.t -= dt) <= 0) { cp.t = .1; if (cp.kind === 'car') drawCarGauge(cp, want); else drawPlaneGauge(cp, want); }
}

/* ---------- Fahndung: Sterne (0–5) + Polizei. Nur Passanten und Polizisten zählen – Dämonen-Tempel, Gegner und Duelle nicht ---------- */
const WT = { lvl: 0, lost: 0, seen: false, cars: [], cops: [], heli: null, spawnT: 0, el: null, key: '' };
function civList() { const l = []; for (const p of places) if (p.npcOn) for (const n of p.npcs) if (!n.dead) l.push(n); return l; }
function wantedAdd(n, why) {
  if (duel || BR.on || P.dead > 0) return;
  const old = WT.lvl; WT.lvl = Math.min(5, Math.max(WT.lvl, 1) + (old ? n : Math.max(0, n - 1))); WT.lost = 0;
  if (WT.lvl > old) { msg('🚨 ' + '★'.repeat(WT.lvl) + ' Fahndung! ' + why, true); sfx('hurt'); }
}
function civDamage(n, dmg, dir) {
  if (n.dead) return;
  n.hp = (n.hp == null ? 40 : n.hp) - dmg; n.flee = 6; n.hurtT = .2;
  if (dir) { n.pos.x += dir.x * .6; n.pos.z += dir.z * .6; }
  particles.emit(_v3.copy(n.pos).setY(n.pos.y + 1.1), 8, '#ff3b3b', { speed: 4, size: .7, life: .35 });
  for (const o of civList()) if (o !== n && o.pos.distanceTo(n.pos) < 25) o.flee = 7;
  if (n.hp <= 0) { n.dead = 9; S.kills++; wantedAdd(1, 'Ein Passant wurde besiegt.'); }
  else wantedAdd(0, 'Du hast einen Passanten angegriffen.');
}
function civHitPt(p, r, dmg, dir) {
  let hit = false;
  for (const n of civList()) { const dx = n.pos.x - p.x, dz = n.pos.z - p.z; if (dx * dx + dz * dz < r * r && Math.abs(n.pos.y + 1 - p.y) < 2.6 + r * .3) { civDamage(n, dmg, dir || _v2.set(dx, 0, dz).normalize()); hit = true; } }
  return hit;
}
function civHitSeg(seg, r, dmg, dir) { const cp = new T.Vector3(); for (const n of civList()) { seg.closestPointToPoint(_v.copy(n.pos).setY(n.pos.y + 1), true, cp); if (cp.distanceTo(_v) < r) civDamage(n, dmg, dir); } }
function copCfg() { return { f: rand() < .3 ? 1 : 0, skin: pick(['#f1c9a5', '#e8b892', '#c99572']), hair: 'buzz', hairC: '#1a1a1a', eye: '#3a2a1a', outfit: 'uniform', top: '#1d2f6b', bottom: '#16213f', shoe: '#111', acc1: '#ffd23f', shirt: '#dfe6f2', extras: [], scale: 1 }; }
function spawnCop(x, z) {
  const h = buildHumanoid(copCfg()), base = { x, z, enemies: [] };
  const e = { h, ninja: false, police: true, pos: new T.Vector3(x, groundAt(x, z), z), vel: new T.Vector3(), face: 0, hp: 70, max: 70, temple: base, atk: 1, throwT: 1 + rand() * 2, punch: 0, side: 0, dead: 0, slow: 0, scale: 1, wander: null, bar: makeBar(1.2, 0x3b7bff) };
  h.root.position.copy(e.pos); scene.add(h.root); scene.add(e.bar); enemies.push(e); WT.cops.push(e);
}
function copCarMesh() {
  const m = makeCar('sedan', '#f4f6f8'), K = CAR_KINDS.sedan, b = new PB(), top = K.glass[1][1], zc = (K.glass[1][0] + K.glass[2][0]) / 2;
  for (const sx of [-1, 1]) b.box('#111418', sx * (K.w / 2 + .01), .75, 0, .04, .42, 2.6);
  b.box('#22262c', 0, top + .05, zc, 1.1, .08, .3);
  m.add(b.mesh());
  const red = new T.Mesh(GEO.box, new T.MeshBasicMaterial({ color: '#ff2030' })), blue = new T.Mesh(GEO.box, new T.MeshBasicMaterial({ color: '#2060ff' }));
  red.scale.set(.48, .14, .24); blue.scale.copy(red.scale); red.position.set(-.27, top + .15, zc); blue.position.set(.27, top + .15, zc); m.add(red, blue);
  const lab = makeLabel('POLIZEI', .4); lab.position.set(0, top + .9, zc); m.add(lab);
  m.userData.lights = [red, blue]; return m;
}
function spawnCopCar() {
  let x = 0, z = 0, ok = false;
  for (let k = 0; k < 10 && !ok; k++) { const a = rand() * TAU; x = P.pos.x + Math.sin(a) * (k < 5 ? 85 : 45); z = P.pos.z + Math.cos(a) * (k < 5 ? 85 : 45); ok = heightAt(x, z) > .2 && !overlapsCollider(x, z, 2, 2, 0); }
  if (!ok) return;
  const m = copCarMesh(); scene.add(m);
  WT.cars.push({ mesh: m, pos: new T.Vector3(x, groundAt(x, z), z), yaw: Math.atan2(P.pos.x - x, P.pos.z - z), speed: 0, dropped: false, t: 0 });
}
function copHeli() {
  const m = planeMesh('heli', '#1d2f6b'); scene.add(m);
  const cone = new T.Mesh(new T.ConeGeometry(7, 30, 20, 1, true), new T.MeshBasicMaterial({ color: '#fff7c8', transparent: true, opacity: .13, depthWrite: false, side: T.DoubleSide }));
  scene.add(cone);
  WT.heli = { mesh: m, cone, a: rand() * TAU, pos: new T.Vector3(P.pos.x, P.pos.y + 60, P.pos.z) };
}
function wantedClear(text) {
  for (const e of WT.cops) removeEnemy(e);
  for (const c of WT.cars) scene.remove(c.mesh);
  if (WT.heli) { scene.remove(WT.heli.mesh); scene.remove(WT.heli.cone); }
  WT.cops = []; WT.cars = []; WT.heli = null; WT.lvl = 0; WT.lost = 0;
  if (text) msg(text, true);
}
function wantedHud() {
  if (!WT.el) { WT.el = document.createElement('div'); WT.el.id = 'wanted'; document.body.appendChild(WT.el); }
  const k = WT.lvl + (WT.lvl && !WT.seen ? 'b' : '');
  if (k === WT.key) return; WT.key = k;
  WT.el.innerHTML = WT.lvl ? Array.from({ length: 5 }, (_, i) => '<i class="' + (i < WT.lvl ? 'on' : '') + '">★</i>').join('') : '';
  WT.el.className = WT.lvl && !WT.seen ? 'blink' : '';
}
function wantedTick(dt) {
  wantedHud();
  if (!WT.lvl) return;
  if (P.dead > 0 || duel || BR.on) { wantedClear(P.dead > 0 ? '🚔 Die Polizei hat dich erwischt – Fahndung beendet.' : ''); return; }
  WT.cops = WT.cops.filter(e => enemies.includes(e));
  const me = P.veh ? P.veh.pos : P.pos, fast = P.veh && Math.abs(P.veh.speed) > 9;
  // Polizeiautos
  WT.spawnT -= dt;
  const wantCars = [0, 1, 2, 2, 3, 4][WT.lvl], wantCops = [0, 2, 4, 6, 8, 10][WT.lvl];
  if (WT.spawnT <= 0 && WT.cars.length < wantCars) { WT.spawnT = 7; spawnCopCar(); }
  if (WT.lvl >= 4 && !WT.heli) copHeli();
  const blink = Math.sin(G.time * 14) > 0;
  for (const c of WT.cars) {
    const dx = me.x - c.pos.x, dz = me.z - c.pos.z, d = Math.hypot(dx, dz);
    // festgefahren? -> ausweichen, notfalls näher neu einsetzen
    c.t += dt; if (c.t > 1.5) { if (c.lastD != null && c.lastD - d < 3 && d > 14 && !c.dropped) { c.stuck = (c.stuck || 0) + 1; c.detour = 1.4; c.side = rand() < .5 ? -1 : 1; } else c.stuck = 0; c.lastD = d; c.t = 0; }
    if (c.stuck >= 4) { c.stuck = 0; for (let k = 0; k < 12; k++) { const a = rand() * TAU, nx = me.x + Math.sin(a) * 35, nz = me.z + Math.cos(a) * 35; if (heightAt(nx, nz) > .2 && !overlapsCollider(nx, nz, 2, 2, 0)) { c.pos.set(nx, groundAt(nx, nz), nz); c.yaw = Math.atan2(me.x - nx, me.z - nz); break; } } }
    if (c.detour > 0) c.detour -= dt;
    const want = Math.atan2(dx, dz) + (c.detour > 0 ? c.side * 1.3 : 0);
    let df = want - c.yaw; df = Math.atan2(Math.sin(df), Math.cos(df)); c.yaw += clamp(df, -2.2 * dt, 2.2 * dt);
    const top = 24 + WT.lvl * 4 + (fast ? Math.abs(P.veh.speed) * .25 : 0), stopAt = fast ? 0 : 14;
    c.speed = lerp(c.speed, d > stopAt ? Math.min(top, (d - stopAt) * 1.6 + 3) * Math.max(.3, Math.cos(df)) : 0, Math.min(1, 2.5 * dt));
    c.pos.x += Math.sin(c.yaw) * c.speed * dt; c.pos.z += Math.cos(c.yaw) * c.speed * dt;
    c.pos.y = collide(c.pos, 1.4, groundAt(c.pos.x, c.pos.z));
    c.mesh.position.copy(c.pos); c.mesh.rotation.y = c.yaw;
    const L = c.mesh.userData.lights; L[0].visible = blink; L[1].visible = !blink;
    if (fast && d < 4 && P.veh) P.veh.speed *= Math.pow(.4, dt);
    if (!c.dropped && d < 19 && !fast && WT.cops.length < wantCops) { c.dropped = true; for (const s of [-1, 1]) spawnCop(c.pos.x + Math.cos(c.yaw) * 2.2 * s, c.pos.z - Math.sin(c.yaw) * 2.2 * s); }
    if (c.dropped && d > 45) c.dropped = false;
  }
  // Hubschrauber mit Suchscheinwerfer
  if (WT.heli) {
    const h = WT.heli; h.a += dt * .35;
    const tx = me.x + Math.sin(h.a) * 22, tz = me.z + Math.cos(h.a) * 22, ty = Math.max(groundAt(me.x, me.z), heightAt(tx, tz)) + 32;
    { const mx = tx - h.pos.x, mz = tz - h.pos.z, ml = Math.hypot(mx, mz), st = Math.min(ml, 24 * dt); if (ml > .01) { h.pos.x += mx / ml * st; h.pos.z += mz / ml * st; } } h.pos.y = lerp(h.pos.y, ty, Math.min(1, dt));
    h.mesh.position.copy(h.pos); h.mesh.rotation.set(.12, Math.atan2(me.x - h.pos.x, me.z - h.pos.z), 0);
    if (h.mesh.userData.prop) h.mesh.userData.prop.rotation.y += dt * 30;
    const dx = me.x - h.pos.x, dy = me.y - h.pos.y, dz = me.z - h.pos.z, L = Math.hypot(dx, dy, dz);
    h.cone.position.set(h.pos.x + dx / 2, h.pos.y + dy / 2, h.pos.z + dz / 2); h.cone.scale.set(1, L / 30, 1);
    h.cone.quaternion.setFromUnitVectors(_v.set(0, 1, 0), _v2.set(-dx / L, -dy / L, -dz / L));
  }
  // Wirst du gesehen?
  const inside = !P.veh && insideBuilding(P.pos);
  let seen = false;
  if (!inside) {
    const my = me.y + (P.crouch ? .7 : 1.3);
    for (const e of WT.cops) if (!e.dead && e.pos.distanceTo(me) < 48 && losClear(e.pos.x, e.pos.y + 1.6, e.pos.z, me.x, my, me.z)) { seen = true; break; }
    if (!seen) for (const c of WT.cars) if (c.pos.distanceTo(me) < 55 && losClear(c.pos.x, c.pos.y + 1.3, c.pos.z, me.x, my, me.z)) { seen = true; break; }
    if (!seen && WT.heli && Math.hypot(WT.heli.pos.x - me.x, WT.heli.pos.z - me.z) < 70 && rand() < .985) seen = true;
  }
  WT.seen = seen;
  if (seen) WT.lost = Math.max(0, WT.lost - dt * 2); else WT.lost += dt;
  if (WT.lost > 8 + WT.lvl * 3) wantedClear('😎 Du bist entkommen – die Sterne sind weg!');
}

/* ---------- Nebenmissionen + Kontakte (Detektiv, Regierungs-Agentur JSA, Gangster, kleine Gangster, Mechaniker, Fluchthelferin, Kurierin, Opa) + Zufallsbegegnungen ---------- */
const MS = { init: false, cur: null, cs: {}, sites: {}, ents: [], objs: [], builds: [], acts: [], climb: null, beacon: null, goal: null, hint: null, strT: 120, str: null, el: null, fade: null, hudK: '' };
const skinP = () => pick(['#f1c9a5', '#e8b892', '#c99572', '#a87850']);
const hum = (o) => Object.assign({ f: 0, skin: skinP(), hair: pick(['buzz', 'messy', 'swept', 'spiky']), hairC: '#141414', eye: '#2a1a10', outfit: 'suit', top: '#222', bottom: '#1a1a1a', shoe: '#111', acc1: '#c62f2f', shirt: '#2a2a2a', extras: [], scale: 1 }, o);
const GANGS = {
  wache: () => hum({ top: '#2a2a2e', bottom: '#2a2a2e', shirt: '#444' }),
  agent: () => hum({ top: '#111', bottom: '#111', shirt: '#f2f2f2', acc1: '#111', hair: 'swept' }),
  drache: () => hum({ outfit: 'uniform', top: '#9a1414', bottom: '#1a1a1a', acc1: '#ffd23f', shirt: '#1a1a1a' }),
  blau: () => hum({ outfit: 'school', top: '#1f3fa0', bottom: '#20232a', acc1: '#6fb4ff', shirt: '#dfe6f2', hair: pick(['spiky', 'messy']) }),
  dieb: () => hum({ outfit: 'school', top: '#3a3a3a', bottom: '#222', acc1: '#111', shirt: '#555', hair: 'messy' })
};
const CONTACTS = {
  sato: { name: 'Detektiv Sato', ic: '🕵️', at: ['Tokio', .9, 55], cfg: () => hum({ outfit: 'suit', top: '#6b5a3a', bottom: '#4a3f2a', shirt: '#e8e2d0', hair: 'swept', hairC: '#555' }), hi: 'Ich ermittle gegen die Bande, die Leute in eine alte Fabrik verschleppt. Ich brauche Hilfe!', perk: 'Alle Missionen bringen dir 25 % mehr Yen.' },
  mori: { name: 'Agentin Mori (JSA)', ic: '🕶️', at: ['Tokio', 2.0, 85], cfg: () => hum({ f: 1, top: '#111', bottom: '#111', shirt: '#f2f2f2', acc1: '#111', hair: 'bob', hairC: '#0e0e0e' }), hi: 'JSA – Japanische Sicherheits-Agentur. Wir arbeiten für die Regierung. Offiziell gibt es mich nicht.', perk: 'Agentur-Heli: fliegt dich sofort zu jedem Kontakt (Kontakte-App).' },
  ryo: { name: 'Ryo vom Drachen-Clan', ic: '🐉', at: ['Tokio', 3.1, 130], cfg: () => hum({ outfit: 'uniform', top: '#9a1414', bottom: '#111', acc1: '#ffd23f', shirt: '#111', hair: 'spiky', scale: 1.08 }), hi: 'Der Drachen-Clan regiert diese Straßen. Die Blaue Bande will uns das Revier wegnehmen.', perk: 'Störsender: Fahndung −2 Sterne für ¥500 (alle 4 Min).' },
  taku: { name: 'Kleiner Taku', ic: '🧢', at: ['Tokio', 4.0, 70], cfg: () => hum({ outfit: 'school', top: '#e0a020', bottom: '#2a2a40', acc1: '#111', shirt: '#fff', hair: 'messy', scale: .9 }), hi: 'Ey! Ich bin Taku. Noch klein, aber bald bin ich ein großer Gangster!', perk: 'Taschengeld: alle 5 Min ¥250 bei Taku abholen.' },
  kenji: { name: 'Mechaniker Kenji', ic: '🔧', at: ['Tokio', 5.0, 150], garage: true, cfg: () => hum({ outfit: 'uniform', top: '#2f5d8a', bottom: '#2f5d8a', acc1: '#e0a020', shirt: '#2f5d8a', hair: 'buzz' }), hi: 'Willkommen in meiner Werkstatt! Mir fehlen Ersatzteile …', perk: 'Ruf an: er bringt dir ein Auto und repariert es (alle 60 s).' },
  yumi: { name: 'Yumi, die Fluchthelferin', ic: '🦊', at: ['Tokio', 5.9, 100], cfg: () => hum({ f: 1, outfit: 'ninja', top: '#2a2a33', bottom: '#2a2a33', acc1: '#ff7a1a', shirt: '#2a2a33', hair: 'ponytail', hairC: '#c2541a' }), hi: 'Die Polizei hinter dir her? Ich zeig dir, wie man sie abschüttelt.', perk: 'Ruf an: Fahndung komplett löschen für ¥800 (alle 3 Min) + Flucht-Tipps.' },
  hana: { name: 'Kurierin Hana', ic: '📦', at: ['Tokio', 1.5, 160], cfg: () => hum({ f: 1, outfit: 'uniform', top: '#25a85a', bottom: '#20232a', acc1: '#ffd23f', shirt: '#fff', hair: 'twintails', hairC: '#3a2a1a' }), hi: 'Schnelle Lieferungen quer durch Japan – bist du schnell genug?', perk: 'Kurier-Jobs kannst du immer wieder machen (¥600).' },
  opa: { name: 'Opa Takeshi', ic: '👴', at: ['*dorf', .5, 18], cfg: () => hum({ outfit: 'hakama', top: '#6b6b6b', bottom: '#3a3a3a', acc1: '#8a6a3a', shirt: '#ddd', hair: 'buzz', hairC: '#e8e8e8', scale: .95 }), hi: 'Ach, schön dass jemand vorbeikommt. Kannst du einem alten Mann helfen?', perk: 'Opas Suppe: heilt dich komplett (alle 2 Min).' }
};
const SITES = { fabrik: ['Tokio', 3.6, 430, 34], hochhaus: ['Tokio', .3, 300, 14], schrott: ['Tokio', 2.4, 400, 30], lager: ['Tokio', 5.3, 470, 26], revier: ['Tokio', 2.9, 220, 10], tnot: ['Tokio', 4.6, 260, 10], koffer: ['Tokio', 1.2, 380, 10], safe: ['Tokio', 2.2, 120, 6] };
const msMe = () => P.veh ? P.veh.pos : P.pos;
const d2 = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const msAlive = l => l.filter(e => !e.dead && enemies.includes(e)).length;
function msSpotAt(spec, need) {
  let p = placeBy[spec[0]];
  if (spec[0] === '*dorf') { const t = placeBy.Tokio; p = places.filter(q => q.type === 'village').sort((a, b) => d2(a, t) - d2(b, t))[0] || t; }
  const x = p.x + Math.sin(spec[1]) * spec[2], z = p.z + Math.cos(spec[1]) * spec[2];
  const s = freeSpot(x, z, 0, 160, need) || { x, z, h: groundAt(x, z) };
  return new T.Vector3(s.x, groundAt(s.x, s.z), s.z);
}
function msInit() {
  MS.init = true;
  for (const k in SITES) MS.sites[k] = msSpotAt(SITES[k], SITES[k][3]);
  for (const id in CONTACTS) {
    const c = CONTACTS[id], pos = (c.pos && c.pos()) || msSpotAt(c.at, c.garage || c.shop ? 8 : 3), h = buildHumanoid(c.cfg());
    h.root.position.copy(pos); scene.add(h.root);
    const lab = makeLabel(c.ic + ' ' + c.name, .55, { color: '#fff', bg: 'rgba(20,16,28,.85)', stroke: null }); lab.position.set(pos.x, pos.y + 2.7, pos.z); scene.add(lab);
    const bang = makeLabel('❗', .9, { color: '#ffd23f' }); bang.position.set(pos.x, pos.y + 3.9, pos.z); scene.add(bang);
    const ring = new T.Mesh(new T.RingGeometry(1.1, 1.4, 28), new T.MeshBasicMaterial({ color: '#ffd23f', transparent: true, opacity: .7, side: T.DoubleSide, depthWrite: false })); ring.rotation.x = -Math.PI / 2; ring.position.set(pos.x, pos.y + .06, pos.z); scene.add(ring);
    if (c.garage) { const b = new PB(), gx = pos.x - 7, gz = pos.z; b.box('#c9c2b4', gx, pos.y + 2.5, gz - 4, 9, 5, .4).box('#c9c2b4', gx, pos.y + 2.5, gz + 4, 9, 5, .4).box('#c9c2b4', gx - 4.5, pos.y + 2.5, gz, .4, 5, 8.4).box('#3a3f48', gx, pos.y + 5.1, gz, 9.6, .3, 9).box('#e0a020', gx + 4.4, pos.y + 5.8, gz, .3, 1, 6).box('#555', gx - 2, pos.y + .8, gz - 2.5, 1.5, 1.6, 1).cyl('#1a1a1a', gx - 2, pos.y + .4, gz + 2, .4, .4);
      scene.add(b.mesh()); for (const [x, z, hw, hd] of [[gx, gz - 4, 4.5, .3], [gx, gz + 4, 4.5, .3], [gx - 4.5, gz, .3, 4.2]]) addCollider({ x, z, hw, hd, top: pos.y + 5 });
      const gl = makeLabel('🔧 Kenjis Werkstatt', 1.6, { color: '#fff', bg: 'rgba(224,160,32,.9)', stroke: null }); gl.position.set(gx + 4.6, pos.y + 7, gz); scene.add(gl); }
    MS.cs[id] = { id, pos, h, lab, bang, ring, face: 0 };
    if (c.build) c.build(pos);
  }
}
const metC = id => (S.contacts || []).includes(id);
const msDoneC = id => (S.msDone || []).includes(id);
function msAvail(m) { return (!m.req || msDoneC(m.req)) && (!msDoneC(m.id) || m.rep && m.rep()); }
/* ----- Bau-Helfer für Missions-Gebäude ----- */
function msG() { const g = { b: new PB(), cols: [], meshes: [] }; MS.builds.push(g); return g; }
function msWall(g, x, z, w, d, y0, h, col) { g.b.box(col, x, y0 + h / 2, z, w, h, d); const c = { x, z, hw: w / 2, hd: d / 2, top: y0 + h, bot: y0 - .3 }; addCollider(c); g.cols.push(c); return c; }
function msSlab(g, x, z, w, d, y0, col) { g.b.box(col, x, y0 - 3, z, w, 6, d); const c = { x, z, hw: w / 2, hd: d / 2, top: y0, bot: y0 - 8 }; addCollider(c); g.cols.push(c); }
function msBox(g, col, x, y, z, w, h, d, solid) { g.b.box(col, x, y + h / 2, z, w, h, d); if (solid) { const c = { x, z, hw: w / 2, hd: d / 2, top: y + h, bot: y - .3 }; addCollider(c); g.cols.push(c); } }
function msDoor(g, x, z, w, d, y0, h, col, glass) {
  const m = new T.Mesh(GEO.box, new T.MeshStandardMaterial({ color: col, roughness: glass ? .1 : .6, metalness: glass ? .3 : .4, transparent: !!glass, opacity: glass ? .45 : 1 }));
  m.scale.set(w, h, d); m.position.set(x, y0 + h / 2, z); scene.add(m); g.meshes.push(m);
  const c = { x, z, hw: w / 2, hd: d / 2, top: y0 + h, bot: y0 - .3 }; addCollider(c); g.cols.push(c);
  return { m, c, open() { if (this.done) return; this.done = true; scene.remove(m); removeCollider(c); g.cols.splice(g.cols.indexOf(c), 1); } };
}
function msFinish(g) { const m = g.b.mesh(); scene.add(m); g.meshes.push(m); }
function msRemove(g) { for (const m of g.meshes) scene.remove(m); for (const c of g.cols) removeCollider(c); g.meshes = []; g.cols = []; }
const msFloorY = (x, z, hw, hd) => Math.max(heightAt(x, z), heightAt(x - hw, z - hd), heightAt(x + hw, z - hd), heightAt(x - hw, z + hd), heightAt(x + hw, z + hd), 0) + .15;
function msObj(o) { scene.add(o); MS.objs.push(o); return o; }
function msThug(kind, x, y, z, opt = {}) {
  const h = buildHumanoid(GANGS[kind]()); if (opt.boss) h.root.scale.multiplyScalar(1.2);
  const hp = opt.hp || (opt.boss ? 260 : 60);
  const e = { h, ninja: false, guard: !opt.hunt, alert: !!opt.hunt, patrol: opt.patrol || null, baseFace: opt.face || 0, seed: rand() * 9, gun: !!opt.gun, flee: opt.flee || 0, mission: true, pos: new T.Vector3(x, y, z), vel: new T.Vector3(), face: opt.face || 0, hp, max: hp, temple: { x, z, enemies: [] }, atk: 1, throwT: 1 + rand() * 2, punch: 0, side: 0, dead: 0, slow: 0, scale: opt.boss ? 1.2 : 1, wander: null, bar: makeBar(opt.boss ? 1.8 : 1.2, opt.boss ? 0xffaa22 : 0xff3355) };
  h.root.position.copy(e.pos); scene.add(h.root); scene.add(e.bar); enemies.push(e); MS.ents.push(e); return e;
}
function msPerson(cfg, pos) { const h = buildHumanoid(cfg); h.root.position.copy(pos); msObj(h.root); return h; }
function msCar(kind, col) { const m = makeCar(kind, col); msObj(m); return m; }
function msFadeTo(text, fn) {
  if (!MS.fade) { MS.fade = document.createElement('div'); MS.fade.id = 'msfade'; document.body.appendChild(MS.fade); }
  const f = MS.fade; f.textContent = text; f.className = 'on';
  setTimeout(() => { try { fn(); } catch (e) { console.error(e); } }, 900); setTimeout(() => f.className = '', 3000);
}
/* ----- Straßen-Fahrer (folgt den echten Straßen) ----- */
function rdNear(p) { let best = null, bd = 1e9; for (const r of roads) for (let s = 0; s < r.len; s += 12) { roadPoint(r, s, _v); const d = (p.x - _v.x) ** 2 + (p.z - _v.z) ** 2; if (d < bd) { bd = d; best = { r, s, dir: rand() < .5 ? 1 : -1 }; } } return best; }
function rdStep(d, dist, away) {
  d.s += d.dir * dist;
  if (d.s < 0 || d.s > d.r.len) {
    const end = d.s < 0 ? d.r.a : d.r.b, next = roads.filter(r => r !== d.r && (r.a === end || r.b === end));
    let n = next.length ? pick(next) : d.r;
    if (away && next.length > 1) { let bs = -1e9; for (const r of next) { const e = r.a === end ? r.P[r.P.length - 1] : r.P[0], sc = (e.x - away.x) ** 2 + (e.z - away.z) ** 2; if (sc > bs) { bs = sc; n = r; } } }
    if (d.plan) { if (d.pi < d.plan.length) n = d.plan[d.pi]; else d.plan.push(n); d.pi++; }
    if (n === d.r) { d.dir *= -1; d.s = clamp(d.s, 0, d.r.len); }
    else { d.r = n; if (n.a === end) { d.dir = 1; d.s = 0; } else { d.dir = -1; d.s = n.len; } }
  }
}
function rdPose(d, out, lane = 1.8) { roadPoint(d.r, d.s, out); roadPoint(d.r, clamp(d.s + d.dir * 2, 0, d.r.len), _v2); const tx = _v2.x - out.x, tz = _v2.z - out.z, l = Math.hypot(tx, tz) || 1; out.x += tz / l * lane; out.z -= tx / l * lane; out.y = groundAt(out.x, out.z); return Math.atan2(tx, tz); }
/* ----- Gebäude für einzelne Missionen ----- */
function buildFactory(c) {
  const g = msG(), y0 = msFloorY(c.x, c.z, 31, 21), H = 8, W = '#8a8478', x = c.x, z = c.z;
  msSlab(g, x, z, 62, 42, y0, '#5c5a56');
  msWall(g, x, z - 20.5, 62, 1, y0, H, W); msWall(g, x, z + 20.5, 62, 1, y0, H, W); msWall(g, x - 30.5, z, 1, 42, y0, H, W);
  msWall(g, x + 30.5, z - 12.25, 1, 16.5, y0, H, W); msWall(g, x + 30.5, z + 12.25, 1, 16.5, y0, H, W);
  // Zelle
  msWall(g, x - 18, z - 17.9, .8, 4.2, y0, H, '#6e6a62'); msWall(g, x - 18, z - 10.1, .8, 4.2, y0, H, '#6e6a62'); msWall(g, x - 24, z - 8, 12, .8, y0, H, '#6e6a62');
  // Trennwand Lager | Produktion
  msWall(g, x + 5, z - 11.25, 1, 18.5, y0, H, '#6e6a62'); msWall(g, x + 5, z + 11.25, 1, 18.5, y0, H, '#6e6a62');
  // Büro des Vorarbeiters
  msWall(g, x - 5.5, z + 10, 5, .6, y0, 3.2, '#b9b1a0'); msWall(g, x + 2, z + 10, 4, .6, y0, 3.2, '#b9b1a0'); msWall(g, x - 8, z + 15, .6, 10, y0, 3.2, '#b9b1a0');
  msBox(g, '#6b4a2a', x - 2, y0, z + 16, 3, .9, 1.4, true); msBox(g, '#222', x - 2, y0, z + 17.6, .8, 1.2, .8, false);
  // Lager: Kisten, Regale
  for (const [a, b] of [[-14, 2], [-12, 6], [-9, -4], [-4, -12], [-1, 3], [-15, 14], [-11, 16]]) msBox(g, '#8a6a3a', x + a, y0, z + b, 1.8, 1.8, 1.8, true);
  for (const b of [-16, -2]) msBox(g, '#4a5560', x - 6, y0, z + b, 8, 3.2, 1.2, true);
  // Produktion: Fließbänder, Maschinen
  for (const b of [-10, 8]) { msBox(g, '#2a2d33', x + 18, y0, z + b, 18, 1, 2, true); for (let i = 0; i < 9; i++) msBox(g, '#d6a23a', x + 10 + i * 2, y0 + 1, z + b, .9, .5, .9, false); }
  for (const [a, b] of [[12, -16], [24, -16], [12, 15], [24, 15]]) { msBox(g, '#6a7480', x + a, y0, z + b, 3.4, 3.6, 3, true); msBox(g, '#ff3b1f', x + a, y0 + 3.6, z + b, .5, .4, .5, false); }
  msBox(g, '#c62f2f', x + 27, y0, z + 4.6, .5, 1.4, .3, true);
  for (let i = -3; i <= 3; i++) msBox(g, '#3a3a3a', x + i * 9, y0 + H - .3, z, .5, .5, 42, false);
  for (let i = -2; i <= 2; i++) msBox(g, '#fff6c8', x + i * 12, y0 + H - .9, z, 1.4, .2, 1.4, false);
  msFinish(g);
  const lab = makeLabel('🏭 Alte Fabrik', 3, { color: '#fff', bg: 'rgba(80,70,60,.9)', stroke: null }); lab.position.set(x, y0 + H + 3, z); msObj(lab);
  return { g, y0, door1: msDoor(g, x - 18, z - 14, .5, 3.4, y0, H - .2, '#4a3a2a'), door2: msDoor(g, x + 5, z, .6, 4, y0, H - .2, '#6a6f78'), gate: msDoor(g, x + 30.5, z, .8, 8, y0, H - .2, '#7a6a3a') };
}
function buildTowerM(c) {
  const g = msG(), x = c.x, z = c.z, y = msFloorY(x, z, 10, 10), y1 = y + 44;
  g.b.box('#9aa8b8', x, y + 22, z, 20, 44, 20);
  for (let i = 0; i < 11; i++) g.b.box('#3c6e9a', x, y + 2.4 + i * 4, z, 20.2, 1.7, 20.2);
  g.b.box('#2a2d33', x, y + 1.6, z + 10.05, 4, 3.2, .1);
  const col = { x, z, hw: 10, hd: 10, top: y1, bot: y - 1 }; addCollider(col); g.cols.push(col);
  const C = '#e8e4dc'; msWall(g, x, z - 9.8, 20, .4, y1, 4.6, C); msWall(g, x - 9.8, z, .4, 20, y1, 4.6, C); msWall(g, x + 9.8, z, .4, 20, y1, 4.6, C);
  msWall(g, x - 6.5, z + 9.8, 7, .4, y1, 4.6, C); msWall(g, x + 6.5, z + 9.8, 7, .4, y1, 4.6, C);
  g.b.box('#cfcac0', x, y1 + 4.8, z, 20.4, .4, 20.4); const rc = { x, z, hw: 10, hd: 10, top: y1 + 5.2, bot: y1 + 4.6 }; addCollider(rc); g.cols.push(rc);
  msBox(g, '#3a3a40', x - 7, y1, z - 7, 3, 4.4, .3, false);
  msBox(g, '#6b4a2a', x + 3, y1, z - 3, 4, .9, 2, true); msBox(g, '#2a2a5a', x - 4, y1, z + 4, 3.5, .8, 1.4, true); msBox(g, '#d6c08a', x + 5, y1, z + 5, 1.4, 1.2, 1.4, false);
  for (let i = -1; i <= 1; i++) msBox(g, '#fff6c8', x + i * 6, y1 + 4.3, z, 1.2, .15, 1.2, false);
  msFinish(g);
  const lab = makeLabel('🏢 Kuro-Tower', 3.2, { color: '#fff', bg: 'rgba(40,60,90,.9)', stroke: null }); lab.position.set(x, y1 + 8, z); msObj(lab);
  return { g, y, y1, glass: msDoor(g, x, z + 9.8, 6, .25, y1, 4.6, '#9fd6ff', true) };
}
function buildScrap(c) {
  const g = msG(), x = c.x, z = c.z, y = heightAt(x, z), parts = [];
  const fence = (fx, fz, w, d) => msWall(g, fx, fz, w, d, heightAt(fx, fz) - .5, 3.5, '#7a7f86');
  fence(x, z - 25, 50, .3); fence(x - 25, z, .3, 50); fence(x + 25, z, .3, 50); fence(x - 15, z + 25, 20, .3); fence(x + 15, z + 25, 20, .3);
  msFinish(g);
  const rr = mulberry(77);
  for (let i = 0; i < 12; i++) { const wx = x - 20 + rr() * 40, wz = z - 20 + rr() * 36, m = msCar(pick(['kei', 'suv', 'sport', 'maybach']), pick(['#6b4a2a', '#5a5248', '#7a3a2a', '#4a4a4a'])); m.position.set(wx, heightAt(wx, wz), wz); m.rotation.set(0, rr() * TAU, rr() < .3 ? .4 : 0); m.scale.y = .75; const cc = { x: wx, z: wz, hw: 1.8, hd: 1.8, top: heightAt(wx, wz) + 1.4 }; addCollider(cc); g.cols.push(cc); }
  const lab = makeLabel('♻ Schrottplatz', 3, { color: '#fff', bg: 'rgba(90,82,72,.9)', stroke: null }); lab.position.set(x, y + 9, z + 25); msObj(lab);
  const PT = [['⚙ Getriebe', '#c0c8d0'], ['🔋 Batterie', '#3dff6b'], ['🛞 Reifen', '#222'], ['🔩 Zündkerzen', '#ffd23f']];
  PT.forEach(([n, colr], i) => { const a = i / 4 * TAU + .4, px = x + Math.sin(a) * 15, pz = z + Math.cos(a) * 15, py = heightAt(px, pz);
    const o = new T.Group(); const core = new T.Mesh(i === 2 ? new T.TorusGeometry(.45, .2, 8, 16) : GEO.box, new T.MeshStandardMaterial({ color: colr, emissive: colr, emissiveIntensity: .35 })); if (i !== 2) core.scale.set(.7, .5, .5); o.add(core);
    const l = makeLabel(n, .5, { color: '#fff' }); l.position.y = 1.1; o.add(l); o.position.set(px, py + .7, pz); msObj(o); parts.push({ o, got: false, name: n }); });
  return { g, parts };
}
function buildWarehouse(c, opt = {}) {
  const g = msG(), x = c.x, z = c.z, y0 = msFloorY(x, z, 22, 15), H = 9, W = '#5f6b74', crates = [];
  msSlab(g, x, z, 44, 30, y0, '#4a4d52');
  msWall(g, x, z - 15, 44, .8, y0, H, W); msWall(g, x - 22, z, .8, 30, y0, H, W); msWall(g, x + 22, z, .8, 30, y0, H, W); msWall(g, x - 13.5, z + 15, 17, .8, y0, H, W); msWall(g, x + 13.5, z + 15, 17, .8, y0, H, W);
  const fy = heightAt(x, z + 17); if (y0 - fy > .8) { msSlab(g, x, z + 17, 10, 3, (y0 + fy) / 2 + .2, '#666'); }
  for (const b of [-9, 0]) for (const a of [-14, -4, 6, 16]) msBox(g, '#3a4a5a', x + a, y0, z + b, 7, 4, 1.4, true);
  for (let i = -4; i <= 4; i++) msBox(g, '#2a2a2a', x + i * 5, y0 + H - .3, z, .4, .4, 30, false);
  msFinish(g);
  if (!opt.noCrates) [[-16, 8], [-8, -12], [3, 6], [12, -12], [17, 8]].forEach(([a, b]) => { const o = new T.Group(); const m = new T.Mesh(GEO.box, new T.MeshStandardMaterial({ color: '#7a5a2a' })); m.scale.set(1.8, 1.6, 1.8); o.add(m); const s = new T.Mesh(GEO.box, new T.MeshBasicMaterial({ color: '#ff3b1f' })); s.scale.set(1.82, .3, 1.82); s.position.y = .2; o.add(s); o.position.set(x + a, y0 + .8, z + b); msObj(o); crates.push({ o, set: false }); });
  const lab = makeLabel(opt.label || '📦 Lagerhaus der Blauen Bande', 2.6, { color: '#fff', bg: 'rgba(31,63,160,.9)', stroke: null }); lab.position.set(x, y0 + H + 3, z); msObj(lab);
  return { g, y0, crates };
}
/* ----- Klettern an der Hausfassade ----- */
function msClimbTick(dt) {
  const c = MS.climb; P.vel.set(0, 0, 0);
  const dn = inp.my < -.2 || inp.down, up = inp.my > .2;
  c.y += (up ? 1.6 : 0) * dt - (dn ? 6 : 0) * dt; c.y = Math.min(c.y, c.top);
  P.pos.set(c.x, c.y, c.z); P.model.root.position.copy(P.pos); P.model.root.rotation.y = c.face;
  animH(P.model, dt, { speed: dn || up ? 3 : 0 });
  if (c.y <= c.g + .05) { P.pos.y = c.g; MS.climb = null; msg('Unten angekommen!'); }
  return true;
}
/* ----- Missionen ----- */
const msTip = ['Tipp: Lauf in ein Gebäude oder einen Tunnel – drinnen sieht dich keiner.', 'Tipp: Polizisten sehen dich nur bis ca. 50 m – fahr schnell weg!', 'Tipp: Ab 4 Sternen kommt ein Hubschrauber – versteck dich unter Dächern.', 'Tipp: Wenn die Sterne blinken, sucht dich die Polizei – bleib versteckt!'];
function msRoute(n, step) { const st = rdNear(msMe()); st.plan = []; st.pi = 0; const pts = []; for (let i = 0; i < n; i++) { for (let k = 0; k < step / 6; k++) rdStep(st, 6); rdPose(st, _v3, 0); pts.push(_v3.clone()); } return { pts, plan: st.plan, start: st }; }
function msCheckpoint(st, pts, i) { if (!st.cp) { st.cp = msObj(new T.Mesh(new T.TorusGeometry(5, .35, 8, 32), new T.MeshBasicMaterial({ color: '#ffd23f' }))); } st.cp.position.copy(pts[i]).setY(pts[i].y + 3.5); st.cp.rotation.y = G.time; }
const MISSIONS = [
  { id: 'fabrik', giver: 'sato', name: 'Flucht aus der Fabrik', reward: 1800, desc: 'Sato will die Entführer-Bande stoppen – aber die Bande schnappt dich zuerst! Kämpf dich aus der alten Fabrik raus.',
    start(st) { msFadeTo('😵 Du wurdest entführt und in eine alte Fabrik verschleppt …', () => { const F = st.F = buildFactory(MS.sites.fabrik), x = MS.sites.fabrik.x, z = MS.sites.fabrik.z; if (P.veh) exitVehicle(); P.pos.set(x - 25, F.y0 + .1, z - 15); P.vel.set(0, 0, 0); st.x = x; st.z = z;
      st.h1 = [msThug('wache', x - 10, F.y0, z - 2), msThug('wache', x - 2, F.y0, z - 8, { gun: true }), msThug('wache', x - 13, F.y0, z + 9)];
      st.boss = msThug('wache', x - 3, F.y0, z + 14, { boss: true, face: Math.PI });
      st.h2 = [msThug('wache', x + 14, F.y0, z - 3, { gun: true }), msThug('wache', x + 22, F.y0, z + 3), msThug('wache', x + 19, F.y0, z - 14, { gun: true })]; st.s = 0; }); },
    tick(st) { if (!st.F) return; const F = st.F, x = st.x, z = st.z;
      if (st.s === 0) { msGoal('🚪 Brich die Zellentür auf (E)', new T.Vector3(x - 18, F.y0, z - 14)); MS.acts = [{ pos: new T.Vector3(x - 18.6, F.y0, z - 14), r: 2.6, label: '🚪 Tür aufbrechen', act: () => { F.door1.open(); sfx('boom'); C.shake = .3; st.h1.forEach(e => e.alert = true); st.s = 1; MS.acts = []; } }]; }
      else if (st.s === 1) { msGoal('👊 Kämpf dich durch das Lager (' + msAlive(st.h1) + ' Wachen)', null); if (!msAlive(st.h1)) st.s = 2; }
      else if (st.s === 2) { msGoal('🗝 Der Vorarbeiter im Büro hat die Schlüsselkarte!', st.boss.pos); st.boss.alert = st.boss.alert || d2(P.pos, st.boss.pos) < 12; if (!msAlive([st.boss])) { msg('🗝 Schlüsselkarte gefunden!', true); st.s = 3; } }
      else if (st.s === 3) { msGoal('🚪 Öffne die Tür zur Produktionshalle (E)', new T.Vector3(x + 5, F.y0, z)); MS.acts = [{ pos: new T.Vector3(x + 4.2, F.y0, z), r: 2.8, label: '🗝 Schlüsselkarte benutzen', act: () => { F.door2.open(); st.h2.forEach(e => e.alert = true); st.s = 4; MS.acts = []; } }]; }
      else if (st.s === 4) { msGoal('🔴 Zieh den Hebel für das Tor (E)', new T.Vector3(x + 27, F.y0, z + 4.6)); MS.acts = [{ pos: new T.Vector3(x + 27, F.y0, z + 3.6), r: 2.4, label: '🔴 Hebel ziehen', act: () => { F.gate.open(); sfx('boom'); st.s = 5; MS.acts = []; for (const s of [-1, 1]) msThug('wache', x + 42, heightAt(x + 42, z + s * 6), z + s * 6, { gun: true, hunt: true }); } }]; }
      else if (st.s === 5) { msGoal('🏃 Entkomme! Lauf weit weg von der Fabrik (' + Math.max(0, Math.round(90 - d2(msMe(), st))) + ' m)', null); if (d2(msMe(), st) > 90) return 'done'; } } },
  { id: 'hochhaus', giver: 'mori', name: 'Datendieb im Kuro-Tower', reward: 2200, desc: 'JSA-Auftrag: Herr Kuro hat geheime Regierungsdaten gestohlen. Hol sie dir aus seinem Penthouse – und dann nichts wie raus!',
    start(st) { st.T = buildTowerM(MS.sites.hochhaus); st.s = 0; st.c = MS.sites.hochhaus; },
    tick(st) { const T2 = st.T, c = st.c;
      if (st.s === 0) { const door = new T.Vector3(c.x, T2.y, c.z + 12); msGoal('🏢 Geh zum Kuro-Tower', door); MS.acts = [{ pos: door, r: 4, label: '🛗 Aufzug ins Penthouse', act: () => { MS.acts = []; msFadeTo('🛗 Ding! 44. Stock – Penthouse', () => { if (P.veh) exitVehicle(); P.pos.set(c.x - 7, T2.y1 + .1, c.z - 5.5); P.vel.set(0, 0, 0);
        st.g = [msThug('agent', c.x + 2, T2.y1, c.z + 1, { gun: true }), msThug('wache', c.x - 3, T2.y1, c.z + 6), msThug('wache', c.x + 6, T2.y1, c.z - 6), msThug('agent', c.x + 6, T2.y1, c.z + 6, { gun: true })]; st.boss = msThug('wache', c.x + 3, T2.y1, c.z - 5, { boss: true }); st.s = 1; }); } }]; }
      else if (st.s === 1) { const n = msAlive(st.g.concat([st.boss])); msGoal('👊 Besiege Kuros Leute und Herrn Kuro (' + n + ')', null); if (!n) { msg('💾 Geheime Daten gesichert! Alarm – die Polizei stürmt das Haus!', true); WT.lvl = Math.max(WT.lvl, 3); WT.lost = 0; st.s = 2; } }
      else if (st.s === 2) { const w = new T.Vector3(c.x, T2.y1, c.z + 9.8); msGoal('🪟 Schlag das Fenster ein (E)', w); MS.acts = [{ pos: new T.Vector3(c.x, T2.y1, c.z + 8.8), r: 2.6, label: '🪟 Fenster einschlagen', act: () => { T2.glass.open(); particles.emit(w.clone().setY(T2.y1 + 2), 50, '#cfeeff', { speed: 6, size: .6, life: 1 }); sfx('boom'); st.s = 3; MS.acts = []; } }]; }
      else if (st.s === 3) { msGoal('🧗 Klettere am Fenster raus (E) – dann S halten', new T.Vector3(c.x, T2.y1, c.z + 9.8)); MS.acts = [{ pos: new T.Vector3(c.x, T2.y1, c.z + 9.6), r: 2.2, label: '🧗 Runterklettern', act: () => { MS.acts = []; MS.climb = { x: c.x, z: c.z + 10.55, y: T2.y1, top: T2.y1, g: heightAt(c.x, c.z + 10.55), face: Math.PI }; st.s = 4; } }]; }
      else if (st.s === 4) { msGoal('🧗 Halte S (oder Stick runter), um runterzuklettern · ' + Math.max(0, Math.round(P.pos.y - heightAt(c.x, c.z + 10.6))) + ' m', null); if (!MS.climb) { WT.lvl = Math.max(WT.lvl, 3); st.s = 5; } }
      else if (st.s === 5) { msGoal('🚨 Entkomme der Polizei! (Sterne loswerden)', null); if (!WT.lvl) return 'done'; } } },
  { id: 'beschatten', giver: 'mori', req: 'hochhaus', name: 'Der Maulwurf', reward: 1600, desc: 'Ein Verräter in der Regierung trifft sich heimlich mit einer Gang. Folge seinem Auto – nicht zu nah, nicht zu weit!',
    start(st) { const r = rdNear(msMe()); st.d = r; for (let k = 0; k < 8; k++) rdStep(r, 6); st.m = msCar('maybach', '#111'); st.left = 100; st.close = 0; st.far = 0; },
    tick(st, dt) { const p = _v.set(0, 0, 0); for (let k = 0; k < 2; k++) rdStep(st.d, 16 * dt / 2, null); const yaw = rdPose(st.d, p); st.m.position.copy(p); st.m.rotation.y = yaw; const dd = d2(msMe(), p);
      st.left -= dt; if (dd < 14) st.close += dt; else st.close = Math.max(0, st.close - dt * .5); if (dd > 80) st.far += dt; else st.far = 0;
      msGoal('🕶 Folge dem schwarzen Auto (' + Math.round(dd) + ' m · ' + (dd < 14 ? '⚠ zu nah!' : dd > 80 ? '⚠ zu weit!' : '✔ gut') + ') · noch ' + Math.ceil(st.left) + ' s', p);
      if (st.close > 4) return 'fail:Er hat dich bemerkt – zu nah dran!'; if (st.far > 8) return 'fail:Du hast ihn verloren.'; if (st.left <= 0) { msg('📸 Treffen fotografiert! Der Maulwurf ist enttarnt.', true); return 'done'; } } },
  { id: 'koffer', giver: 'mori', req: 'beschatten', name: 'Der Geheimkoffer', reward: 2000, desc: 'Ein Agenten-Auto ist verunglückt. Hol den Geheimkoffer, bevor die feindlichen Agenten ihn kriegen, und bring ihn ins JSA-Versteck.',
    start(st) { const c = MS.sites.koffer; st.c = c; const m = msCar('suv', '#222'); m.position.set(c.x, heightAt(c.x, c.z), c.z); m.rotation.set(0, 1, 1.4); particles.emit(c.clone().setY(c.y + 2), 30, '#555', { speed: 2, size: 3, life: 2, up: 2 });
      st.k = msObj(new T.Mesh(GEO.box, new T.MeshStandardMaterial({ color: '#c0c0c0', metalness: .8, roughness: .3, emissive: '#333' }))); st.k.scale.set(.8, .55, .25); st.k.position.set(c.x + 3, c.y + .3, c.z + 2); st.s = 0; },
    tick(st, dt) { const c = st.c;
      if (st.s === 0) { msGoal('💼 Hol den Geheimkoffer an der Unfallstelle', st.k.position); if (d2(msMe(), st.k.position) < 3) { st.s = 1; msg('💼 Koffer geschnappt! Feindliche Agenten!', true); for (let i = 0; i < 4; i++) { const a = i * 1.6; msThug('agent', c.x + Math.sin(a) * 30, heightAt(c.x + Math.sin(a) * 30, c.z + Math.cos(a) * 30), c.z + Math.cos(a) * 30, { gun: i % 2 === 0, hunt: true }); } } }
      else { st.k.position.copy(P.pos).setY(P.pos.y + 1); msGoal('🏠 Bring den Koffer ins JSA-Versteck', MS.sites.safe); if (d2(msMe(), MS.sites.safe) < 6) return 'done'; } } },
  { id: 'lager', giver: 'ryo', name: 'Feuer im Lagerhaus', reward: 1700, desc: 'Die Blaue Bande versteckt ihre Schmuggelware in einem Lagerhaus. Ryo will, dass du sie hochjagst.',
    start(st) { st.c = MS.sites.lager; st.s = 0; },
    tick(st, dt) { const c = st.c;
      if (st.s === 0) { msGoal('📦 Fahr zum Lagerhaus der Blauen Bande', c); if (d2(msMe(), c) < 90) { const W2 = st.W = buildWarehouse(c); st.g = [[-12, 2], [0, -6], [10, 2], [-2, 10], [16, -4], [-18, -6]].map(([a, b], i) => msThug('blau', c.x + a, W2.y0, c.z + b, { gun: i % 2 === 0 })); st.s = 1; } }
      else if (st.s === 1) { const n = st.W.crates.filter(k => k.set).length; msGoal('💣 Bring Sprengladungen an den 5 Kisten an (E) · ' + n + '/5', (st.W.crates.find(k => !k.set) || {}).o?.position);
        MS.acts = st.W.crates.filter(k => !k.set).map(k => ({ pos: k.o.position, r: 2.8, label: '💣 Sprengladung anbringen', act: () => { k.set = true; const b = new T.Mesh(GEO.box, new T.MeshBasicMaterial({ color: '#ff2020' })); b.scale.set(.4, .3, .4); b.position.y = 1; k.o.add(b); k.blink = b; sfx('ding'); } }));
        if (n === 5) { MS.acts = []; st.s = 2; st.t = 20; msg('⏱ Raus hier! 20 Sekunden bis zur Explosion!', true); } }
      else if (st.s === 2) { st.t -= dt; st.W.crates.forEach(k => k.blink.visible = Math.sin(G.time * 12) > 0); msGoal('🏃 Raus aus dem Lagerhaus! 💥 in ' + Math.ceil(st.t) + ' s', null);
        if (st.t <= 0) { for (const k of st.W.crates) explode(k.o.position.clone(), 10, 60, '#ff8a2a', 'e'); for (const e of MS.ents) if (!e.dead && d2(e.pos, c) < 30) hitEnemy(e, 999, null); msRemove(st.W.g); st.W.crates.forEach(k => scene.remove(k.o)); C.shake = .8; return d2(msMe(), c) > 26 ? 'done' : 'fail:Du warst noch im Lagerhaus!'; } } } },
  { id: 'revier', giver: 'ryo', req: 'lager', name: 'Revierkampf', reward: 1900, desc: 'Die Blaue Bande greift das Revier des Drachen-Clans an. Halte die Straßenecke gegen 3 Angriffswellen!',
    start(st) { st.c = MS.sites.revier; st.s = 0; st.wave = 0; st.pause = 0; st.list = []; },
    tick(st, dt) { const c = st.c;
      if (st.s === 0) { msGoal('🐉 Geh zum Revier des Drachen-Clans', c); if (d2(msMe(), c) < 12) { st.s = 1; st.pause = 2; } }
      else { const n = msAlive(st.list); msGoal('🐉 Halte das Revier! Welle ' + Math.max(1, st.wave) + '/3 · ' + n + ' Gegner', c);
        if (d2(msMe(), c) > 70) return 'fail:Du hast das Revier verlassen.';
        if (!n) { if (st.wave >= 3) return 'done'; st.pause -= dt; if (st.pause <= 0) { st.wave++; st.pause = 4; msg('⚠ Welle ' + st.wave + ' kommt!', true); for (let i = 0; i < 2 + st.wave; i++) { const a = rand() * TAU, x = c.x + Math.sin(a) * 34, z = c.z + Math.cos(a) * 34; st.list.push(msThug('blau', x, heightAt(x, z), z, { gun: i < st.wave - 1, hunt: true, hp: 50 + st.wave * 10 })); } } } } } },
  { id: 'dieb', giver: 'taku', name: 'Takus Roller', reward: 900, desc: 'Jemand hat Takus Roller geklaut! Jag den Dieb und bleib nah an ihm dran, bis er aufgibt.',
    start(st) { const r = rdNear(msMe()); for (let k = 0; k < 6; k++) rdStep(r, 6); st.d = r; st.m = msCar('roller', '#e0a020'); const h = buildHumanoid(GANGS.dieb()); h.root.position.set(0, .2, -.2); st.m.add(h.root); st.catch = 0; st.left = 150; },
    tick(st, dt) { const p = _v.set(0, 0, 0), me = msMe(); const dd0 = d2(me, st.m.position); for (let k = 0; k < 2; k++) rdStep(st.d, (dd0 < 30 ? 19 : 12) * dt / 2, me); const yaw = rdPose(st.d, p); st.m.position.copy(p); st.m.rotation.y = yaw; const dd = d2(me, p);
      st.left -= dt; if (dd < 7) st.catch += dt; msGoal('🛵 Fang den Dieb! Bleib dicht dran: ' + Math.min(100, Math.round(st.catch / 4 * 100)) + ' % · ' + Math.round(dd) + ' m', p);
      if (st.catch >= 4) { msg('🛵 „Okay, okay! Hier ist der Roller!“', true); return 'done'; } if (dd > 300) return 'fail:Der Dieb ist entkommen.'; if (st.left <= 0) return 'fail:Zu langsam!'; } },
  { id: 'tnot', giver: 'taku', req: 'dieb', name: 'Taku in Not', reward: 1200, desc: 'Taku hat sich mit der Blauen Bande angelegt und ist umzingelt. Hau ihn raus!',
    start(st) { const c = st.c = MS.sites.tnot; st.t = msPerson(CONTACTS.taku.cfg(), c); st.g = [0, 1, 2, 3, 4].map(i => { const a = i / 5 * TAU; return msThug('blau', c.x + Math.sin(a) * 5, heightAt(c.x + Math.sin(a) * 5, c.z + Math.cos(a) * 5), c.z + Math.cos(a) * 5, { face: a + Math.PI, gun: i === 2 }); }); },
    tick(st, dt) { const n = msAlive(st.g); animH(st.t, dt, { speed: 0 }); msGoal(n ? '🧢 Rette Taku vor der Blauen Bande (' + n + ')' : '🧢 Sprich mit Taku', st.c); if (d2(P.pos, st.c) < 20) st.g.forEach(e => e.alert = true); if (!n && d2(msMe(), st.c) < 4) { msg('🧢 Taku: „Danke, Mann! Du bist echt der Beste!“', true); return 'done'; } } },
  { id: 'schrott', giver: 'kenji', name: 'Ersatzteile vom Schrottplatz', reward: 1100, desc: 'Kenji braucht 4 Ersatzteile vom Schrottplatz. Aber die Wächter dort sind nicht freundlich …',
    start(st) { st.c = MS.sites.schrott; st.s = 0; },
    tick(st, dt) { const c = st.c;
      if (st.s === 0) { msGoal('♻ Fahr zum Schrottplatz', c); if (d2(msMe(), c) < 80) { st.Y = buildScrap(c); st.g = [[-8, -8], [10, 4], [-4, 12]].map(([a, b], i) => msThug('wache', c.x + a, heightAt(c.x + a, c.z + b), c.z + b, { gun: i === 1 })); st.s = 1; st.t = 150; } }
      else if (st.s === 1) { st.t -= dt; const left = st.Y.parts.filter(q => !q.got); left.forEach(q => { q.o.rotation.y += dt * 2; if (d2(P.pos, q.o.position) < 2.6 && !P.veh) { q.got = true; scene.remove(q.o); msg('Gefunden: ' + q.name); sfx('ding'); } });
        msGoal('🔧 Sammle die Ersatzteile ' + (4 - left.length) + '/4 · ' + Math.ceil(st.t) + ' s', left[0] && left.sort((a, b) => d2(P.pos, a.o.position) - d2(P.pos, b.o.position))[0].o.position);
        if (!left.length) st.s = 2; if (st.t <= 0) return 'fail:Die Zeit ist um!'; }
      else { msGoal('🔧 Bring die Teile zu Kenji', MS.cs.kenji.pos); if (d2(msMe(), MS.cs.kenji.pos) < 7) return 'done'; } } },
  { id: 'rennen', giver: 'kenji', req: 'schrott', name: 'Straßenrennen', reward: 1500, desc: 'Kenji hat dein Auto getunt – jetzt zeig es den Straßenrennern! Fahr durch alle Checkpoints vor den 2 Gegnern.',
    start(st) { if (!P.veh || P.veh.type !== 'car') { msg('Für das Rennen brauchst du ein Auto! Ruf eins mit N.', true); return 'abort'; } const R = msRoute(6, 180); st.R = R; st.i = 0; st.riv = [0, 1].map(k => { const d = Object.assign({}, R.start, { plan: R.plan.slice(), pi: 0 }); d.s += d.dir * (k ? -8 : 8); return { d, m: msCar('sport', k ? '#2060ff' : '#20c040'), done: 0, sp: 26 + k * 3 }; }); st.cd = 3; },
    tick(st, dt) { const R = st.R; if (st.cd > 0) { st.cd -= dt; msGoal('🏁 Start in ' + Math.ceil(st.cd) + ' …', R.pts[0]); if (P.veh) P.veh.speed = 0; }
      for (const r of st.riv) { if (st.cd <= 0) for (let k = 0; k < 3; k++) rdStep(r.d, r.sp * dt / 3); const yaw = rdPose(r.d, _v, r === st.riv[0] ? -1.6 : 1.6); r.m.position.copy(_v); r.m.rotation.y = yaw; if (r.done < R.pts.length && d2(_v, R.pts[r.done]) < 16) r.done++; }
      if (st.cd > 0) return; msCheckpoint(st, R.pts, st.i); const pos = 1 + st.riv.filter(r => r.done > st.i).length;
      msGoal('🏁 Checkpoint ' + (st.i + 1) + '/' + R.pts.length + ' · Platz ' + pos, R.pts[st.i]);
      if (d2(msMe(), R.pts[st.i]) < 12) { st.i++; sfx('ding'); if (st.i >= R.pts.length) return pos === 1 ? 'done' : 'fail:Nur Platz ' + pos + ' – die anderen waren schneller!'; }
      if (st.riv.some(r => r.done >= R.pts.length)) return 'fail:Ein Gegner war zuerst im Ziel!'; } },
  { id: 'flucht', giver: 'yumi', name: 'Flucht-Training', reward: 1000, desc: 'Yumi ruft die Polizei auf dich – zeig, dass du ihr entkommen kannst!',
    start(st) { WT.lvl = 3; WT.lost = 0; st.t = 200; st.tip = 0; msg('🦊 Yumi: „Ich hab die Polizei gerufen. Lauf!“', true); },
    tick(st, dt) { st.t -= dt; st.tip += dt; msGoal('🚨 Schüttle die Polizei ab! (' + Math.ceil(st.t) + ' s) · ' + msTip[Math.floor(st.tip / 6) % msTip.length], null); if (!WT.lvl) return 'done'; if (st.t <= 0) return 'fail:Die Polizei war schneller.'; } },
  { id: 'kurier', giver: 'hana', name: 'Eil-Lieferung', reward: 1000, rep: () => metC('hana'), desc: 'Hana hat ein dringendes Paket. Fahr es durch alle Checkpoints, bevor die Zeit abläuft!',
    start(st) { const R = msRoute(5, 220); st.pts = R.pts; st.i = 0; st.t = 35; },
    tick(st, dt) { st.t -= dt; msCheckpoint(st, st.pts, st.i); msGoal('📦 Lieferung: Checkpoint ' + (st.i + 1) + '/' + st.pts.length + ' · ' + Math.ceil(st.t) + ' s', st.pts[st.i]); if (d2(msMe(), st.pts[st.i]) < 12) { st.i++; st.t += 22; sfx('ding'); if (st.i >= st.pts.length) return 'done'; } if (st.t <= 0) return 'fail:Zu spät – das Paket ist nicht angekommen.'; } },
  { id: 'katze', giver: 'opa', name: 'Opas Katze Mikan', reward: 700, desc: 'Opas Katze Mikan ist weggelaufen. Such sie im markierten Gebiet und bring sie zurück.',
    start(st) { const o = MS.cs.opa.pos, a = rand() * TAU, cx = o.x + Math.sin(a) * 110, cz = o.z + Math.cos(a) * 110; st.zone = new T.Vector3(cx, groundAt(cx, cz), cz); const b = rand() * TAU, kx = cx + Math.sin(b) * 18, kz = cz + Math.cos(b) * 18;
      const cat = new PB(); cat.box('#f08a2a', 0, .35, 0, .35, .3, .7).box('#f08a2a', 0, .55, .38, .3, .28, .28).pyr('#f08a2a', -.09, .74, .4, .1, .14, .08).pyr('#f08a2a', .09, .74, .4, .1, .14, .08).box('#f08a2a', 0, .5, -.42, .07, .07, .4); st.cat = msObj(cat.mesh()); st.cat.position.set(kx, groundAt(kx, kz), kz); st.s = 0; },
    tick(st, dt) { if (st.s === 0) { msGoal('🐱 Suche Mikan im markierten Gebiet (' + Math.round(d2(msMe(), st.zone)) + ' m)', st.zone); if (d2(P.pos, st.cat.position) < 5) { st.s = 1; msg('🐱 Miau! Mikan gefunden!', true); } }
      else { const t = _v.copy(P.pos).addScaledVector(_v2.set(Math.sin(P.face || 0), 0, Math.cos(P.face || 0)), -1.4); st.cat.position.lerp(t, Math.min(1, 3 * dt)); st.cat.position.y = groundAt(st.cat.position.x, st.cat.position.z); st.cat.lookAt(P.pos.x, st.cat.position.y, P.pos.z);
        msGoal('🐱 Bring Mikan zu Opa', MS.cs.opa.pos); if (d2(P.pos, MS.cs.opa.pos) < 5) return 'done'; } } },
  { id: 'taxi', giver: 'opa', req: 'katze', name: 'Opas Arzttermin', reward: 900, desc: 'Opa muss zum Arzt in die Stadt. Fahr ihn hin – aber vorsichtig! Über 110 km/h wird Opa nervös.',
    start(st) { if (!P.veh || P.veh.type !== 'car') { msg('Hol erst ein Auto (N) – Opa läuft nicht so weit!', true); return 'abort'; } const o = MS.cs.opa.pos; st.to = places.filter(p => p.type === 'city' && d2(p, o) > 250).sort((a, b) => d2(a, o) - d2(b, o))[0]; st.dst = new T.Vector3(st.to.x, groundAt(st.to.x, st.to.z), st.to.z); st.t = d2(o, st.dst) / 14 + 40; st.nerv = 0; MS.cs.opa.h.root.visible = false; },
    tick(st, dt) { st.t -= dt; const v = P.veh, kmh = v ? Math.abs(v.speed) * 3.6 : 0; if (kmh > 110) st.nerv += dt; else st.nerv = Math.max(0, st.nerv - dt * .3);
      msGoal('👴 Fahr Opa zum Arzt in ' + st.to.name + ' · ' + Math.ceil(st.t) + ' s · Nervosität ' + Math.min(100, Math.round(st.nerv / 6 * 100)) + ' %' + (kmh > 110 ? ' – „Langsamer!!“' : ''), st.dst);
      if (!v) return 'fail:Du hast Opa allein im Auto gelassen!'; if (st.nerv > 6) return 'fail:Opa: „Halt an! Ich laufe lieber!“'; if (st.t <= 0) return 'fail:Opa hat seinen Termin verpasst.'; if (d2(msMe(), st.dst) < 30) { msg('👴 „Danke, junger Freund. Pünktlich wie die Bahn!“', true); return 'done'; } },
    end() { MS.cs.opa.h.root.visible = true; } }
];
const MBY = Object.fromEntries(MISSIONS.map(m => [m.id, m]));
/* ----- Schleichen: Sichtlinie, Verdacht (❓) und Alarm (❗), lautlos ausschalten ----- */
function inSolid(x, y, z) { const l = nearColliders(x, z); if (!l) return false; for (const c of l) if (Math.abs(x - c.x) < c.hw && Math.abs(z - c.z) < c.hd && y < c.top && (c.bot === undefined || y > c.bot)) return true; return false; }
function losClear(ax, ay, az, bx, by, bz) {
  const dx = bx - ax, dy = by - ay, dz = bz - az, n = Math.ceil(Math.hypot(dx, dz) / .6);
  for (let i = 1; i < n; i++) { const t = i / n; if (inSolid(ax + dx * t, ay + dy * t, az + dz * t)) return false; }
  return true;
}
function stealthSense(e, dt, dx, dz, d, tx) {
  if (P.dead > 0) return;
  const crouch = P.crouch && !P.veh, eyeY = e.pos.y + 1.6 * e.scale, tgtY = tx.y + (crouch ? .7 : 1.3);
  if (!e.alert) {
    const look = Math.atan2(dx, dz), da = Math.abs(Math.atan2(Math.sin(look - e.face), Math.cos(look - e.face))), dy = Math.abs(tx.y - e.pos.y);
    const rng = (crouch ? 11 : 22) * (P.veh ? 1.6 : 1), near = d < (crouch ? .9 : Math.hypot(P.vel.x, P.vel.z) > 9 ? 7 : 3.4);
    const see = dy < 5 && (near || (d < rng && da < 1.0 && losClear(e.pos.x, eyeY, e.pos.z, tx.x, tgtY, tx.z)));
    e.sus = clamp((e.sus || 0) + (see ? dt * (crouch ? 1.05 : 2.3) * (d < 7 ? 2.2 : 1) : -dt * .3), 0, 1);
    if (see && e.sus > .35) { e.baseFace = look; }
    if (e.sus >= 1) { e.alert = true; e.lostT = 0; sfx('beep'); msg('❗ Entdeckt!'); for (const o of enemies) if (o.guard && !o.alert && !o.dead && o.pos.distanceTo(e.pos) < 18) { o.alert = true; o.sus = 1; } }
  } else if (!e.tgt && !e.noLose) {
    const vis = d < 6 || losClear(e.pos.x, eyeY, e.pos.z, tx.x, tgtY, tx.z);
    e.lostT = vis ? 0 : (e.lostT || 0) + dt;
    if (e.lostT > 9) { e.alert = false; e.sus = .55; e.baseFace = e.face; }
  }
  if (!e.icQ) { e.icQ = makeLabel('❓', .55, { color: '#ffd23f' }); e.icA = makeLabel('❗', .6, { color: '#ff3b3b' }); for (const s of [e.icQ, e.icA]) { s.position.y = 2.55; e.h.root.add(s); } }
  e.icQ.visible = !e.alert && (e.sus || 0) > .04; e.icA.visible = !!e.alert && !e.dead;
  if (e.icQ.visible) e.icQ.material.opacity = .35 + e.sus * .65;
}
function stealthInteract(consider) {
  if (!P.crouch || P.veh) return;
  for (const e of enemies) if (e.guard && !e.alert && !e.dead && d2(e.pos, P.pos) < 2.3) { const bx = P.pos.x - e.pos.x, bz = P.pos.z - e.pos.z; if (Math.sin(e.face) * bx + Math.cos(e.face) * bz < .2) consider(e.pos, 2.3, e.scare ? '👻 BUH! Erschrecken' : '🤫 Lautlos ausschalten', e.scare ? () => { e.scare = false; e.scared = true; e.guard = false; e.alert = true; e.flee = 7.5; e.sus = 0; sfx('beep'); msg(pick(['😱 „AAAAAH!“', '😱 „HILFEEE!“', '😱 „Mama!!“'])); particles.emit(_v.copy(e.pos).setY(e.pos.y + 2), 10, '#ffd23f', { speed: 3, size: .6, life: .5 }); } : () => { e.silent = true; hitEnemy(e, 9999, null); P.punch = 1; sfx('punch'); }); }
}
let sneakEl = null, sneakK = '';
function sneakHud() {
  if (!sneakEl) { sneakEl = document.createElement('div'); sneakEl.id = 'sneak'; document.body.appendChild(sneakEl); }
  let sus = 0, al = false; for (const e of enemies) if (e.guard && !e.dead && d2(e.pos, P.pos) < 60) { if (e.alert) al = true; sus = Math.max(sus, e.sus || 0); }
  const k = !P.crouch && !al && sus < .05 ? '' : al ? '❗ Entdeckt – such Deckung!' : sus > .05 ? '👁 Jemand schöpft Verdacht … ' + Math.round(sus * 100) + ' %' : '🧎 Schleichen · 🤫 Unentdeckt';
  if (k !== sneakK) { sneakK = k; sneakEl.textContent = k; sneakEl.className = k ? (al ? 'on al' : sus > .05 ? 'on sus' : 'on') : ''; }
}
const msReset = () => MS.ents.forEach(e => { if (e.guard) { e.alert = false; e.sus = 0; } });
const msSpotted = () => MS.ents.some(e => e.guard && e.alert && !e.dead && !e.silent);
function msGiveCar(kind, col, pos, yaw) {
  if (P.veh) exitVehicle();
  if (myRide) { scene.remove(myRide.mesh); const i = cars.indexOf(myRide); if (i >= 0) cars.splice(i, 1); }
  const m = makeCar(kind, col); m.position.copy(pos); m.rotation.y = yaw;
  myRide = { kind, mesh: m, ai: false, parked: true, own: false, pk: null, pos: pos.clone(), yaw, pitch: 0, roll: 0, type: 'car', speed: 0 };
  cars.push(myRide); enterVehicle(myRide); return myRide;
}
/* ----- weitere Missions-Gebäude ----- */
function buildLab(c, office) {
  const g = msG(), x = c.x, z = c.z, y0 = msFloorY(x, z, 20, 14), H = 5, W = office ? '#d8d2c4' : '#e6ecef', IN = office ? '#b8ae9a' : '#c8d2d8';
  msSlab(g, x, z, 40, 28, y0, office ? '#7a6a5a' : '#9aa4aa');
  msWall(g, x, z - 14, 40, .6, y0, H, W); msWall(g, x - 20, z, .6, 28, y0, H, W); msWall(g, x + 20, z, .6, 28, y0, H, W); msWall(g, x - 11.5, z + 14, 17, .6, y0, H, W); msWall(g, x + 11.5, z + 14, 17, .6, y0, H, W);
  const fy = heightAt(x, z + 16); if (y0 - fy > .8) msSlab(g, x, z + 16, 6, 3, (y0 + fy) / 2 + .2, '#888');
  if (!office) {
    msWall(g, x - 8, z - 5, 20, .5, y0, H, IN); msWall(g, x + 15, z - 5, 10, .5, y0, H, IN); // Durchgang bei x+5..+10
    for (const [a, b, w, d] of [[-14, 8, 3, 1.2], [-6, 10, 3, 1.2], [4, 9, 1.2, 3], [12, 8, 3, 1.2], [-12, 1, 1.2, 3], [-2, 2, 3, 1.2], [8, 1, 3, 1.2], [16, 2, 1.2, 3], [-15, -10, 3, 1.2], [-6, -11, 3, 1.2], [12, -10, 3, 1.2]]) msBox(g, '#e8eef2', x + a, y0, z + b, w, 1.15, d, true);
    for (const [a, b] of [[-17, 10], [17, -2], [-17, -11]]) msBox(g, '#8fd0ff', x + a, y0, z + b, 1.2, 2.2, 1.2, true);
    msBox(g, '#2a3a4a', x, y0, z - 11, 3, 1, 1.6, true);
  } else {
    for (const a of [-7, 7]) { msWall(g, x + a, z - 10.5, .5, 7, y0, H, IN); msWall(g, x + a, z + .5, .5, 3, y0, H, IN); }
    msWall(g, x - 13.5, z - 1, 13, .5, y0, H, IN); msWall(g, x + 13.5, z - 1, 13, .5, y0, H, IN); msWall(g, x, z - 1, 5, .5, y0, H, IN);
    for (const [a, b, w, d] of [[-15, 6, 3, 1.4], [-9, 9, 1.4, 3], [-1, 7, 3, 1.4], [6, 10, 1.4, 3], [14, 6, 3, 1.4], [-14, -9, 3, 1.2], [0, -8, 3, 1.2], [14, -9, 3, 1.2], [-3, 2, 1.2, 1.2], [10, 2, 1.2, 1.2]]) msBox(g, '#6b4a2a', x + a, y0, z + b, w, 1.15, d, true);
    for (const [a, b] of [[-18, 12], [18, 12], [-18, -12], [18, -12]]) msBox(g, '#3a7a3a', x + a, y0, z + b, .9, 1.8, .9, true);
  }
  for (let i = -1; i <= 1; i++) msBox(g, '#fff6c8', x + i * 12, y0 + H - .2, z, 1.6, .15, 1.6, false);
  g.b.box(office ? '#a8402a' : '#c0c8d0', x, y0 + H + .15, z, 40.4, .3, 28.4);
  msFinish(g);
  const lab = makeLabel(office ? '🏛 Botschaft von Ostravia' : '🧪 Geheimlabor KAGE-7', 2.6, { color: '#fff', bg: office ? 'rgba(120,40,30,.9)' : 'rgba(40,70,100,.9)', stroke: null }); lab.position.set(x, y0 + H + 3, z + 14); msObj(lab);
  return { g, y0 };
}
function buildCamp(c, sperre) {
  const g = msG(), x = c.x, z = c.z, yb = heightAt(x, z);
  const fence = (fx, fz, w, d) => msWall(g, fx, fz, w, d, heightAt(fx, fz) - .5, 3.2, sperre ? '#c8c8c8' : '#6a6f60');
  fence(x - 15.5, z - 20, 25, .3); fence(x + 15.5, z - 20, 25, .3); fence(x - 15.5, z + 20, 25, .3); fence(x + 15.5, z + 20, 25, .3); fence(x - 28, z, .3, 40); fence(x + 28, z, .3, 40);
  const CONT = [['#c62f2f', -18, -10, 0], ['#1f6ad0', -6, -12, 1], ['#e0a020', 8, -8, 0], ['#2fa64a', 18, -13, 1], ['#7a3fb0', -17, 7, 1], ['#c2410c', -4, 5, 0], ['#1f4e9c', 11, 9, 0], ['#6a6a6a', 20, 4, 1], ['#a83a3a', 3, -2, 1]];
  for (const [col, a, b, r] of CONT) { const w = r ? 2.6 : 6, d = r ? 6 : 2.6; msBox(g, col, x + a, heightAt(x + a, z + b) - .2, z + b, w, 2.8, d, true); }
  for (const [a, b] of [[-11, -2], [14, -3], [-22, -4], [22, -6], [-9, 14], [6, 14]]) msBox(g, '#8a6a3a', x + a, heightAt(x + a, z + b), z + b, 1.5, 1.4, 1.5, true);
  if (!sperre) for (const [a, b] of [[-14, -16], [14, 15], [-22, 14]]) { g.b.pyr('#5a6a3a', x + a, heightAt(x + a, z + b), z + b, 4, 2.6, 4); }
  else { for (const b of [-20, 20]) { msBox(g, '#ff3b1f', x - 3.4, heightAt(x, z + b), z + b, .4, 1.2, .4, false); msBox(g, '#ff3b1f', x + 3.4, heightAt(x, z + b), z + b, .4, 1.2, .4, false); } }
  msFinish(g);
  const lab = makeLabel(sperre ? '🚧 Polizei-Sperrzone' : '⛺ Versteck der Entführer', 2.6, { color: '#fff', bg: sperre ? 'rgba(29,47,107,.9)' : 'rgba(70,60,40,.9)', stroke: null }); lab.position.set(x, yb + 8, z + 20); msObj(lab);
  return { g };
}
const glowItem = (label, col, pos) => { const o = new T.Group(); const m = new T.Mesh(GEO.box, new T.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: .5 })); m.scale.set(.5, .5, .5); o.add(m); const l = makeLabel(label, .45, { color: '#fff' }); l.position.y = .9; o.add(l); o.position.copy(pos).setY(pos.y + .6); return msObj(o); };
Object.assign(SITES, { labor: ['Tokio', 4.3, 540, 24], funk: ['Tokio', 1.0, 620, 24], versteck: ['Tokio', .6, 560, 30], zeuge: ['Tokio', 5.7, 330, 8], parkplatz: ['Tokio', 1.8, 300, 16], bandehq: ['Tokio', 3.9, 600, 26], graffiti: ['Tokio', 3.3, 330, 18], ken: ['Tokio', 5.2, 280, 6], sperre: ['Tokio', 2.7, 650, 30] });
GANGS.polizei = () => copCfg();
GANGS.zivil = () => randomNpcCfg(Math.random);
MISSIONS.push(
  { id: 'labor', giver: 'mori', req: 'koffer', name: 'Lautlos ins Geheimlabor', reward: 2400, stealth: true, desc: 'Im Labor KAGE-7 wird ein gefährlicher Prototyp gebaut. Hol ihn – aber niemand darf dich sehen! Duck dich mit C und schleich hinter Tischen und Schränken vorbei.',
    start(st) { st.c = MS.sites.labor; st.s = 0; },
    tick(st) { const c = st.c;
      if (st.s === 0) { msGoal('🧪 Geh zum Geheimlabor (dort mit C ducken!)', new T.Vector3(c.x, c.y, c.z + 15)); if (d2(msMe(), c) < 95 && !st.L) { st.L = buildLab(c, false); const y = st.L.y0;
          st.g = [msThug('agent', c.x - 10, y, c.z + 5, { face: Math.PI / 2, gun: true }), msThug('agent', c.x + 14, y, c.z + 5, { face: -Math.PI / 2, gun: true }), msThug('agent', c.x - 4, y, c.z - 1, { patrol: [[c.x - 16, c.z - 2], [c.x + 3, c.z - 2]], gun: true }), msThug('agent', c.x + 8, y, c.z - 9, { face: Math.PI, gun: true }), msThug('agent', c.x - 12, y, c.z - 8, { patrol: [[c.x - 17, c.z - 8], [c.x - 3, c.z - 8]] }), msThug('agent', c.x + 17, y, c.z + 11, { face: Math.PI })];
          st.item = glowItem('⚗ Prototyp', '#4ff6ff', new T.Vector3(c.x, y + 1, c.z - 11)); }
        if (st.L && d2(P.pos, c) < 21 && P.pos.y > st.L.y0 - .5) { st.s = 1; msReset(); } }
      else if (st.s === 1) { st.item.rotation.y += .03; msGoal('🤫 Schleich zum Prototyp (C = ducken, hinter Tischen verstecken)', st.item.position); MS.acts = [{ pos: st.item.position, r: 2.4, label: '⚗ Prototyp einstecken', act: () => { scene.remove(st.item); st.s = 2; MS.acts = []; msg('⚗ Prototyp gesichert – jetzt unbemerkt raus!', true); } }]; }
      else { msGoal('🤫 Schleich unbemerkt raus (' + Math.max(0, Math.round(45 - d2(P.pos, c))) + ' m)', new T.Vector3(c.x, c.y, c.z + 16)); if (d2(msMe(), c) > 45) return 'done'; }
      if (st.s >= 1 && msSpotted()) return 'fail:Alarm! Du wurdest entdeckt.'; } },
  { id: 'funk', giver: 'mori', req: 'labor', name: 'Wanzen in der Botschaft', reward: 2600, stealth: true, desc: 'Die fremde Botschaft von Ostravia plant etwas. Versteck 3 Abhör-Wanzen in den Büros – unbemerkt!',
    start(st) { st.c = MS.sites.funk; st.s = 0; st.n = 0; },
    tick(st) { const c = st.c;
      if (st.s === 0) { msGoal('🏛 Geh zur Botschaft (ducken mit C!)', new T.Vector3(c.x, c.y, c.z + 15)); if (d2(msMe(), c) < 95 && !st.L) { st.L = buildLab(c, true); const y = st.L.y0;
          st.g = [msThug('agent', c.x, y, c.z + 4, { patrol: [[c.x - 15, c.z + 4], [c.x + 15, c.z + 4]] }), msThug('agent', c.x - 14, y, c.z - 6, { face: Math.PI / 2, gun: true }), msThug('agent', c.x + 1, y, c.z - 12, { face: 0, gun: true }), msThug('agent', c.x + 14, y, c.z - 5, { patrol: [[c.x + 10, c.z - 12], [c.x + 17, c.z - 3]] }), msThug('agent', c.x - 17, y, c.z + 11, { face: Math.PI / 2 })];
          st.spots = [[-14, -11], [-2, -12.5], [15, -11]].map(([a, b]) => ({ pos: new T.Vector3(c.x + a, y + .9, c.z + b), done: false })); st.marks = st.spots.map(s2 => glowItem('📡 Versteck', '#ffd23f', s2.pos)); }
        if (st.L && d2(P.pos, c) < 21) { st.s = 1; msReset(); } }
      else if (st.s === 1) { const left = st.spots.filter(q => !q.done); msGoal('📡 Versteck die Wanzen (E) · ' + (3 - left.length) + '/3', left[0] && left[0].pos);
        MS.acts = left.map(q => ({ pos: q.pos, r: 2.2, label: '📡 Wanze verstecken', act: () => { q.done = true; scene.remove(st.marks[st.spots.indexOf(q)]); sfx('ding'); } }));
        if (!left.length) { st.s = 2; MS.acts = []; msg('📡 Alle Wanzen versteckt – raus hier!', true); } }
      else { msGoal('🤫 Raus aus der Botschaft (' + Math.max(0, Math.round(45 - d2(P.pos, c))) + ' m)', new T.Vector3(c.x, c.y, c.z + 16)); if (d2(msMe(), c) > 45) return 'done'; }
      if (st.s >= 1 && msSpotted()) return 'fail:Die Wachen haben dich entdeckt!'; } },
  { id: 'versteck', giver: 'sato', req: 'fabrik', name: 'Das Versteck der Entführer', reward: 2000, desc: 'Sato hat das Lager der Entführer gefunden. Schleich dich rein und fotografiere 3 Beweise. Wenn sie dich sehen, musst du kämpfen!',
    start(st) { st.c = MS.sites.versteck; st.s = 0; },
    tick(st) { const c = st.c;
      if (st.s === 0) { msGoal('⛺ Finde das Versteck der Entführer', c); if (d2(msMe(), c) < 95 && !st.K) { st.K = buildCamp(c, false); const H = (a, b) => heightAt(c.x + a, c.z + b);
          st.g = [msThug('wache', c.x - 12, H(-12, -6), c.z - 6, { face: 0, gun: true }), msThug('wache', c.x + 4, H(4, 10), c.z + 10, { patrol: [[c.x - 10, c.z + 11], [c.x + 20, c.z + 11]] }), msThug('wache', c.x + 14, H(14, -6), c.z - 6, { face: Math.PI }), msThug('wache', c.x - 2, H(-2, -16), c.z - 16, { patrol: [[c.x - 20, c.z - 16], [c.x + 22, c.z - 16]], gun: true }), msThug('wache', c.x + 22, H(22, 12), c.z + 12, { face: -Math.PI / 2 })];
          st.ev = [[-22, -15], [16, -17], [-14, 16]].map(([a, b]) => ({ pos: new T.Vector3(c.x + a, H(a, b), c.z + b), done: false })); st.marks = st.ev.map(q => glowItem('📄 Beweis', '#ff9a3a', q.pos)); }
        if (st.K && d2(P.pos, c) < 32) st.s = 1; }
      else if (st.s === 1) { const left = st.ev.filter(q => !q.done); msGoal('📸 Fotografiere die Beweise (E) · ' + (3 - left.length) + '/3' + (msSpotted() ? ' · ❗ Sie haben dich gesehen!' : ''), left[0] && left.sort((a, b) => d2(P.pos, a.pos) - d2(P.pos, b.pos))[0].pos);
        MS.acts = left.map(q => ({ pos: q.pos, r: 2.4, label: '📸 Beweis fotografieren', act: () => { q.done = true; scene.remove(st.marks[st.ev.indexOf(q)]); sfx('ding'); flashShot(); } }));
        if (!left.length) { st.s = 2; MS.acts = []; } }
      else { msGoal('🕵️ Bring die Fotos zu Detektiv Sato', MS.cs.sato.pos); if (d2(msMe(), MS.cs.sato.pos) < 6) return 'done'; } } },
  { id: 'zeuge', giver: 'sato', req: 'versteck', name: 'Der Kronzeuge', reward: 2300, desc: 'Ein Zeuge will gegen die Bande aussagen. Die Bande schickt Leute, um ihn aufzuhalten. Beschütze ihn, bis Satos Polizeiwagen kommt!',
    start(st) { st.c = MS.sites.zeuge; st.s = 0; st.hp = 100; st.wave = 0; st.list = []; st.t = 0; },
    tick(st, dt) { const c = st.c;
      if (st.s === 0) { msGoal('🧍 Geh zum Zeugen', c); if (d2(msMe(), c) < 40 && !st.w) { st.w = msPerson(hum({ outfit: 'suit', top: '#d8d2c4', bottom: '#5a5048', shirt: '#fff', hair: 'swept', hairC: '#777' }), c); }
        if (d2(msMe(), c) < 10) { st.s = 1; st.t = 2; msg('🧍 Zeuge: „Da kommen sie! Bitte hilf mir!“', true); } }
      else { animH(st.w, dt, { speed: 0 }); const n = msAlive(st.list);
        msGoal('🛡 Beschütze den Zeugen! Welle ' + Math.max(1, st.wave) + '/3 · ❤ ' + Math.max(0, Math.round(st.hp)) + ' %', c);
        if (st.hp <= 0) return 'fail:Der Zeuge wurde verletzt.'; if (d2(P.pos, c) > 80) return 'fail:Du hast den Zeugen allein gelassen.';
        if (!n) { if (st.wave >= 3) { msg('🚓 Satos Polizeiwagen ist da – der Zeuge ist in Sicherheit!', true); return 'done'; } st.t -= dt; if (st.t <= 0) { st.wave++; st.t = 4; msg('⚠ Welle ' + st.wave + '!', true); for (let i = 0; i < 2 + st.wave; i++) { const a = rand() * TAU, x = c.x + Math.sin(a) * 32, z = c.z + Math.cos(a) * 32, e = msThug('wache', x, heightAt(x, z), z, { hunt: true, gun: i === 0 && st.wave > 1 }); if (i % 2 === 0) { e.tgt = c; e.onTgtHit = dmg => { st.hp -= dmg; }; } st.list.push(e); } } } } } },
  { id: 'lieferwagen', giver: 'ryo', req: 'revier', name: 'Die geklaute Lieferung', reward: 1900, desc: 'Die Blaue Bande hat einen Lieferwagen des Drachen-Clans geklaut. Hol ihn vom Parkplatz zurück – am besten, bevor sie dich sehen.',
    start(st) { st.c = MS.sites.parkplatz; st.s = 0; },
    tick(st) { const c = st.c;
      if (st.s === 0) { msGoal('🅿 Geh zum Parkplatz der Blauen Bande', c); if (d2(msMe(), c) < 90 && !st.v) { const H = (a, b) => heightAt(c.x + a, c.z + b);
          for (const [k, col, a, b, r] of [['kei', '#888', -9, -4, .1], ['sport', '#1f3fa0', -4, 6, 1.6], ['suv', '#333', 8, -6, 3.1], ['maybach', '#1a1a2a', 11, 6, 1.5]]) { const m = msCar(k, col); m.position.set(c.x + a, H(a, b), c.z + b); m.rotation.y = r; }
          st.v = msCar('suv', '#9a1414'); st.v.position.set(c.x, H(0, 0), c.z); st.v.rotation.y = .5;
          st.g = [msThug('blau', c.x - 6, H(-6, 2), c.z + 2, { face: 0 }), msThug('blau', c.x + 4, H(4, -10), c.z - 10, { patrol: [[c.x - 12, c.z - 10], [c.x + 12, c.z - 10]], gun: true }), msThug('blau', c.x + 9, H(9, 1), c.z + 1, { face: -1.6 }), msThug('blau', c.x - 2, H(-2, 12), c.z + 12, { patrol: [[c.x - 14, c.z + 12], [c.x + 14, c.z + 12]] })]; }
        if (st.v) MS.acts = [{ pos: st.v.position, r: 3.4, label: '🚚 Lieferwagen klauen', act: () => { const p = st.v.position.clone(), y = st.v.rotation.y; scene.remove(st.v); st.van = msGiveCar('suv', '#9a1414', p, y); st.g.forEach(e => e.alert = true); WT.lvl = Math.max(WT.lvl, 1); st.s = 1; MS.acts = []; msg('🚚 Du hast den Wagen! Bring ihn zu Ryo.', true); } }]; }
      else { msGoal('🐉 Bring den Lieferwagen zu Ryo', MS.cs.ryo.pos); if (P.veh && P.veh === st.van && d2(msMe(), MS.cs.ryo.pos) < 12) return 'done'; } } },
  { id: 'boss', giver: 'ryo', req: 'lieferwagen', name: 'Der Boss der Blauen Bande', reward: 3000, desc: 'Schluss mit der Blauen Bande! Stürm ihr Hauptquartier und besiege ihren Boss „Blauer Hai“.',
    start(st) { st.c = MS.sites.bandehq; st.s = 0; },
    tick(st) { const c = st.c;
      if (st.s === 0) { msGoal('🏚 Fahr zum Hauptquartier der Blauen Bande', c); if (d2(msMe(), c) < 90 && !st.W) { const W2 = st.W = buildWarehouse(c, { noCrates: true, label: '🦈 Hauptquartier der Blauen Bande' });
          st.g = [[-12, 4], [0, 8], [12, 4], [-16, -8], [16, -8], [-6, -2], [6, -2]].map(([a, b], i) => msThug('blau', c.x + a, W2.y0, c.z + b, { gun: i % 2 === 1, face: Math.PI }));
          st.boss = msThug('blau', c.x, W2.y0, c.z - 10, { boss: true, hp: 420, gun: true }); st.s = 1; } }
      else { const n = msAlive(st.g); msGoal(msAlive([st.boss]) ? '🦈 Besiege den „Blauen Hai“' + (n ? ' (' + n + ' Leibwächter)' : '') : '✅ Erledigt!', st.boss.pos); if (!msAlive([st.boss])) { msg('🦈 Der Blaue Hai ist besiegt – das Revier gehört dem Drachen-Clan!', true); return 'done'; } } } },
  { id: 'graffiti', giver: 'taku', req: 'tnot', name: 'Graffiti-Nacht', reward: 1300, desc: 'Taku will, dass jeder weiß: Das hier ist unser Viertel! Sprüh 3 Drachen-Tags auf Wände im Gebiet der Blauen Bande. Halte 2 Sekunden still zum Sprühen – und lass dich nicht erwischen.',
    start(st) { st.c = MS.sites.graffiti; st.s = 0; st.tag = null; },
    tick(st, dt) { const c = st.c;
      if (st.s === 0) { msGoal('🎨 Geh ins Gebiet der Blauen Bande', c); if (d2(msMe(), c) < 80 && !st.walls) { const g = msG(); st.walls = [[-14, -6, 0], [12, -12, 1.57], [4, 14, 0]].map(([a, b, r]) => { const x = c.x + a, z = c.z + b, y = heightAt(x, z); if (r) msWall(g, x, z, .5, 5, y - .3, 3.2, '#9a9a92'); else msWall(g, x, z, 5, .5, y - .3, 3.2, '#9a9a92'); return { x, z, y, r, done: false }; });
          for (const [a, b] of [[-4, -2], [6, 4], [-8, 8], [14, 2]]) msBox(g, '#3a3a3a', c.x + a, heightAt(c.x + a, c.z + b), c.z + b, 1.4, 1.2, 1.4, true); msFinish(g);
          st.g = [msThug('blau', c.x, heightAt(c.x, c.z), c.z, { patrol: [[c.x - 14, c.z], [c.x + 14, c.z]] }), msThug('blau', c.x - 6, heightAt(c.x - 6, c.z + 6), c.z + 6, { patrol: [[c.x - 6, c.z - 10], [c.x - 6, c.z + 12]] }), msThug('blau', c.x + 10, heightAt(c.x + 10, c.z - 4), c.z - 4, { face: Math.PI }), msThug('blau', c.x + 2, heightAt(c.x + 2, c.z + 9), c.z + 9, { face: 0 })]; st.s = 1; } }
      else { const left = st.walls.filter(w => !w.done); const sp = w => new T.Vector3(w.x + (w.r ? -.9 : 0), w.y, w.z + (w.r ? 0 : .9));
        if (st.tag) { st.tag.t += dt; if (d2(P.pos, sp(st.tag.w)) > 2.6 || Math.hypot(P.vel.x, P.vel.z) > 1.5) { st.tag = null; msg('Abgebrochen – zum Sprühen still stehen!'); } else if (Math.random() < .5) particles.emit(_v.set(st.tag.w.x, st.tag.w.y + 1.6, st.tag.w.z), 2, pick(['#ff2a2a', '#ffd23f']), { speed: 1, size: .6, life: .4 });
          if (st.tag && st.tag.t >= 2) { const w = st.tag.w; w.done = true; st.tag = null; const m = makeLabel('🐉 DRACHE', .9, { color: '#ff2a2a', bg: 'rgba(255,210,63,.85)', stroke: null }); m.position.set(w.x + (w.r ? -.3 : 0), w.y + 1.7, w.z + (w.r ? 0 : .3)); msObj(m); sfx('ding'); } }
        msGoal(st.tag ? '🎨 Sprühen … ' + Math.round(st.tag.t / 2 * 100) + ' %' : '🎨 Sprüh die Tags (E, still stehen) · ' + (3 - left.length) + '/3', left[0] && sp(left.sort((a, b) => d2(P.pos, a) - d2(P.pos, b))[0]));
        MS.acts = st.tag ? [] : left.map(w => ({ pos: sp(w), r: 2.4, label: '🎨 Drachen-Tag sprühen', act: () => { st.tag = { w, t: 0 }; } }));
        if (!left.length && !st.tag) return 'done'; } } },
  { id: 'parkour', giver: 'taku', req: 'graffiti', name: 'Takus Wette', reward: 1100, desc: 'Taku wettet, dass du die Strecke nicht zu Fuß schaffst. 7 Checkpoints, 80 Sekunden – ohne Fahrzeug!',
    start(st) { if (P.veh) { msg('Steig aus – die Wette gilt nur zu Fuß!', true); return 'abort'; } const R = msRoute(7, 60); st.pts = R.pts; st.i = 0; st.t = 80; },
    tick(st, dt) { st.t -= dt; msCheckpoint(st, st.pts, st.i); msGoal('🏃 Zu Fuß! Checkpoint ' + (st.i + 1) + '/7 · ' + Math.ceil(st.t) + ' s (Shift = rennen)', st.pts[st.i]);
      if (P.veh) return 'fail:Zu Fuß, hat Taku gesagt!'; if (d2(P.pos, st.pts[st.i]) < 7) { st.i++; sfx('ding'); if (st.i >= st.pts.length) { msg('🧢 Taku: „Wow … okay, du hast gewonnen!“', true); return 'done'; } } if (st.t <= 0) return 'fail:Zu langsam – Taku lacht dich aus.'; } },
  { id: 'fluchtfahrer', giver: 'yumi', req: 'flucht', name: 'Der Fluchtwagen', reward: 1800, desc: 'Yumis Freund Ken wird von der Polizei gejagt. Hol ihn mit dem Auto ab, häng die Polizei ab und bring ihn zu Yumi.',
    start(st) { st.c = MS.sites.ken; st.s = 0; st.k = msPerson(hum({ outfit: 'school', top: '#2a2a33', bottom: '#222', acc1: '#ff7a1a', hair: 'spiky', hairC: '#c2541a' }), st.c); },
    tick(st, dt) { const c = st.c;
      if (st.s === 0) { animH(st.k, dt, { speed: 0 }); msGoal('🚗 Hol Ken mit einem Auto ab' + (P.veh ? '' : ' (N = Fahrzeug rufen)'), c); if (P.veh && P.veh.type === 'car' && d2(P.veh.pos, c) < 8) { st.k.root.visible = false; WT.lvl = Math.max(WT.lvl, 3); WT.lost = 0; st.s = 1; msg('🦊 Ken: „Gib Gas!“', true); } }
      else if (st.s === 1) { msGoal('🚨 Häng die Polizei ab!', null); if (!WT.lvl) st.s = 2; }
      else { msGoal('🦊 Bring Ken zu Yumi', MS.cs.yumi.pos); if (d2(msMe(), MS.cs.yumi.pos) < 10) return 'done'; } } },
  { id: 'sperre', giver: 'yumi', req: 'fluchtfahrer', name: 'Durch die Polizeisperre', reward: 2100, stealth: true, desc: 'Yumis Versteck liegt hinter einer Polizei-Sperrzone. Schleich durch – ohne dass ein Polizist dich bemerkt! Container geben dir Deckung.',
    start(st) { st.c = MS.sites.sperre; st.s = 0; },
    tick(st) { const c = st.c, gate = new T.Vector3(c.x, heightAt(c.x, c.z + 24), c.z + 24), out = new T.Vector3(c.x, heightAt(c.x, c.z - 27), c.z - 27);
      if (st.s === 0) { msGoal('🚧 Geh zum Südtor der Sperrzone', gate); if (d2(msMe(), c) < 95 && !st.K) { st.K = buildCamp(c, true); const H = (a, b) => heightAt(c.x + a, c.z + b);
          st.g = [msThug('polizei', c.x, H(0, 16), c.z + 16, { patrol: [[c.x - 20, c.z + 16], [c.x + 20, c.z + 16]] }), msThug('polizei', c.x - 12, H(-12, 0), c.z, { face: 1.6 }), msThug('polizei', c.x + 14, H(14, -2), c.z - 2, { face: -1.6, gun: true }), msThug('polizei', c.x, H(0, -8), c.z - 8, { patrol: [[c.x - 22, c.z - 6], [c.x + 22, c.z - 6]] }), msThug('polizei', c.x - 3, H(-3, -16), c.z - 16, { face: Math.PI, gun: true }), msThug('polizei', c.x + 20, H(20, 12), c.z + 12, { face: Math.PI })]; }
        if (st.K && d2(P.pos, gate) < 6) { st.s = 1; msReset(); msg('🧎 Duck dich mit C und schleich von Container zu Container!', true); } }
      else { msGoal('🤫 Schleich bis zum Nordausgang (' + Math.round(d2(P.pos, out)) + ' m)', out); if (d2(P.pos, out) < 5) return 'done'; if (P.veh) return 'fail:Mit dem Auto fällst du auf!'; }
      if (st.s >= 1 && msSpotted()) { WT.lvl = Math.max(WT.lvl, 2); return 'fail:Ein Polizist hat dich entdeckt!'; } } },
  { id: 'probefahrt', giver: 'kenji', req: 'rennen', name: 'Die Probefahrt', reward: 1700, desc: 'Ein reicher Kunde wartet auf seinen frisch reparierten Supersportwagen. Bring ihn hin – ohne Kratzer! Mehr als 3 Unfälle und der Kunde zahlt nicht.',
    start(st) { const k = MS.cs.kenji.pos; st.to = places.filter(p => (p.type === 'city' || p.type === 'village') && d2(p, k) > 450 && d2(p, k) < 1300).sort((a, b) => d2(a, k) - d2(b, k))[0] || placeBy.Osaka; st.dst = new T.Vector3(st.to.x, groundAt(st.to.x, st.to.z), st.to.z);
      const pos = P.pos.clone().add(_v.set(Math.cos(C.yaw) * 4, 0, -Math.sin(C.yaw) * 4)); pos.y = groundAt(pos.x, pos.z); st.car = msGiveCar('super', '#ffd23f', pos, C.yaw); st.dmg = 0; st.last = 0; st.t = d2(pos, st.dst) / 18 + 50; st.cool = 0; },
    tick(st, dt) { st.t -= dt; st.cool -= dt; const v = P.veh; if (!v || v !== st.car) return 'fail:Du hast den Wagen stehen lassen!';
      const sp = Math.abs(v.speed); if (st.last - sp > 9 && st.cool <= 0) { st.dmg++; st.cool = 1; C.shake = .4; sfx('thud'); msg('💥 Unfall! (' + st.dmg + '/3)', true); } st.last = sp;
      msGoal('🏎 Bring den Wagen nach ' + st.to.name + ' · ' + Math.ceil(st.t) + ' s · Unfälle ' + st.dmg + '/3', st.dst);
      if (st.dmg > 3) return 'fail:Zu viele Kratzer – der Kunde ist sauer!'; if (st.t <= 0) return 'fail:Zu spät!'; if (d2(msMe(), st.dst) < 30 && sp < 6) { msg('🏎 Kunde: „Perfekt! Wie neu!“', true); return 'done'; } if (d2(msMe(), st.dst) < 30) msGoal('🏎 Halte beim Kunden an (bremsen)', st.dst); } },
  { id: 'medizin', giver: 'hana', req: 'kurier', name: 'Medizin per Hubschrauber', reward: 2000, desc: 'Notfall! Ein Krankenhaus braucht dringend Medizin. Flieg mit dem Hubschrauber durch die 4 Ringe und lande sicher am Ziel.',
    start(st) { if (P.veh) exitVehicle(); spawnSky('heli', true); const h = MS.cs.hana.pos; let cur = h; st.pts = []; const used = new Set();
      for (let i = 0; i < 4; i++) { const nx = places.filter(p => !used.has(p) && p.type !== 'airport' && d2(p, cur) > 180 && d2(p, h) < 1600).sort((a, b) => d2(a, cur) - d2(b, cur))[0]; if (!nx) break; used.add(nx); st.pts.push(new T.Vector3(nx.x, Math.max(0, heightAt(nx.x, nx.z)) + 45, nx.z)); cur = nx; }
      st.i = 0; st.t = 0; for (let i = 0; i < st.pts.length; i++) st.t += d2(i ? st.pts[i - 1] : h, st.pts[i]) / 22; st.t += 60; st.ring = msObj(new T.Mesh(new T.TorusGeometry(9, .5, 8, 40), new T.MeshBasicMaterial({ color: '#3dff6b' }))); st.off = 0; },
    tick(st, dt) { st.t -= dt; const v = P.veh; if (!v || v.type !== 'plane') { st.off += dt; if (st.off > 6) return 'fail:Ohne Hubschrauber geht es nicht.'; } else st.off = 0;
      const last = st.i >= st.pts.length - 1, tp = st.pts[st.i]; st.ring.visible = !last; st.ring.position.copy(tp); st.ring.rotation.y = G.time * .5;
      if (!last) { msGoal('🚁 Flieg durch den Ring ' + (st.i + 1) + '/' + (st.pts.length - 1) + ' · ' + Math.ceil(st.t) + ' s', tp); if (v && v.pos.distanceTo(tp) < 12) { st.i++; sfx('ding'); } }
      else { const gy = Math.max(0, heightAt(tp.x, tp.z)); msGoal('🏥 Lande beim Krankenhaus · ' + Math.ceil(st.t) + ' s', new T.Vector3(tp.x, gy, tp.z)); if (v && d2(v.pos, tp) < 30 && v.pos.y - Math.max(0, heightAt(v.pos.x, v.pos.z)) < 3.5 && Math.abs(v.speed) < 6) { msg('🏥 Medizin geliefert – du hast Leben gerettet!', true); return 'done'; } }
      if (st.t <= 0) return 'fail:Zu spät – die Medizin kam nicht rechtzeitig.'; } },
  { id: 'album', giver: 'opa', req: 'taxi', name: 'Opas Fotoalbum', reward: 1200, desc: 'Der Wind hat Opas alte Fotos in der ganzen Gegend verteilt. Sammle alle 5 wieder ein – es sind seine liebsten Erinnerungen.',
    start(st) { const o = MS.cs.opa.pos; st.ph = []; for (let i = 0; i < 5; i++) { const a = i / 5 * TAU + rand() * .6, r = 120 + rand() * 220, sp = freeSpot(o.x + Math.sin(a) * r, o.z + Math.cos(a) * r, 0, 60, 1.5); if (!sp) continue; const p = new T.Vector3(sp.x, sp.h, sp.z); st.ph.push({ p, m: glowItem('📷 Foto', '#fff2c8', p), got: false }); } },
    tick(st, dt) { const left = st.ph.filter(q => !q.got); left.forEach(q => { q.m.rotation.y += dt * 2; if (d2(msMe(), q.p) < 4) { q.got = true; scene.remove(q.m); sfx('ding'); msg('📷 Foto gefunden! (' + (st.ph.length - left.length + 1) + '/' + st.ph.length + ')'); } });
      if (left.length) msGoal('📷 Sammle Opas Fotos · ' + (st.ph.length - left.length) + '/' + st.ph.length, left.sort((a, b) => d2(msMe(), a.p) - d2(msMe(), b.p))[0].p);
      else { msGoal('👴 Bring Opa das Fotoalbum', MS.cs.opa.pos); if (d2(msMe(), MS.cs.opa.pos) < 7) { msg('👴 „Das bin ich mit deiner Großmutter … danke dir!“', true); return 'done'; } } } }
);
MISSIONS.forEach(m => { MBY[m.id] = m; });
/* ================= Ali (Dönerladen), Mika (Pakete), Luke (Horror-YouTuber) ================= */
GANGS.hafen = () => hum({ outfit: 'uniform', top: '#2f4a3a', bottom: '#1a1a1a', acc1: '#d0d0d0', shirt: '#222', hair: 'buzz' });
GANGS.burger = () => hum({ outfit: 'school', top: '#ffd23f', bottom: '#c62f2f', acc1: '#c62f2f', shirt: '#fff', hair: pick(['spiky', 'messy']) });
GANGS.monster = () => hum({ outfit: 'armor', top: '#3a7a2a', bottom: '#2a4a1a', acc1: '#9aff6a', shirt: '#3a7a2a', skin: '#6aa84f', hair: 'spiky', hairC: '#1a3a10', scale: 1.15 });
Object.assign(CONTACTS, {
  ali: { name: 'Ali', ic: '🥙', at: ['Kagoshima', 1.2, 60], shop: true, build: buildDoener, cfg: () => hum({ top: '#f2f2f2', bottom: '#2a2a33', shirt: '#f2f2f2', acc1: '#c62f2f', hair: 'buzz', hairC: '#1a1208' }), hi: 'Ey yo, was geht, Bruder? Ich bin Ali, Digga! Mein Döner ist safe der beste in ganz Japan, wallah. Aber mir geht das Fleisch aus – voll lost!', perk: 'Gratis-Döner: heilt dich komplett (alle 2 Min). Schaffst du „Der Döner-Coup“ und „Ein Tag im Dönerladen“, gehört dir sein Laden – und der verdient Geld, auch offline!' },
  mika: { name: 'Paketbotin Mika', ic: '📮', at: ['Osaka', 2.0, 90], pos: mikaPos, build: buildMikaVan, cfg: () => hum({ f: 1, outfit: 'uniform', top: '#f2c230', bottom: '#5a3a1a', acc1: '#c62f2f', shirt: '#f2c230', hair: 'ponytail', hairC: '#2a1a10' }), hi: 'Oh nein, mein Reifen ist geplatzt! Und ich hab noch 4 Pakete … Kannst du mir helfen, sie auszuliefern?', perk: 'Überraschungspaket: Mika schenkt dir alle 5 Min ein Paket mit ¥150–600.' },
  luke: { name: 'YouTuber Luke', ic: '📹', at: ['Kyoto', 2.2, 70], cfg: () => hum({ outfit: 'school', top: '#1a1a1a', bottom: '#3a3a5a', acc1: '#d42424', shirt: '#d42424', hair: 'messy', hairC: '#6a4a2a' }), hi: 'Yo, Luke hier! Ich drehe Horrorfilme für meinen Kanal – „Lukes Gruselkammer“. Hilfst du mir beim nächsten Video?', perk: 'Lukes Kanal: alle 5 Min ¥300 Werbe-Anteil abholen.' }
});
/* ----- Alis Dönerladen ----- */
const DN = { spit: null, sign: null, counter: null, pos: null, told: false };
const DONER_RATE = [0, 20, 45, 80], DONER_UP = [0, 0, 12000, 35000];
function doenerCash() { const d = S.doener; if (!d || !d.own) return 0; return Math.floor(Math.min(720, Math.max(0, Date.now() - d.t) / 60000) * DONER_RATE[d.lvl || 1]); }
function doenerCollect() { const c = doenerCash(); if (!c) { msg('Die Kasse ist gerade leer.'); return 0; } S.yen += c; S.doener.t = Date.now(); sfx('coin'); msg('💴 Kasse geleert: +¥' + c, true); save(); return c; }
function doenerSign() {
  if (!DN.pos) return; if (DN.sign) scene.remove(DN.sign); const own = S.doener && S.doener.own;
  DN.sign = makeLabel(own ? '🥙 Dein Dönerladen' : '🥙 Alis Döner', 1.3, { color: '#fff', bg: own ? 'rgba(47,143,91,.92)' : 'rgba(198,47,47,.92)', stroke: null }); DN.sign.position.set(DN.pos.x + 3, DN.pos.y + 4.9, DN.pos.z); scene.add(DN.sign);
}
function buildDoener(pos) {
  const b = new PB(), sx = pos.x + 6.5, sz = pos.z, y = pos.y, W = '#f4e6c8';
  b.box(W, sx + 3.5, y + 1.8, sz, .3, 3.6, 7).box(W, sx, y + 1.8, sz - 3.5, 7, 3.6, .3).box(W, sx, y + 1.8, sz + 3.5, 7, 3.6, .3)
    .box(W, sx - 3.5, y + 3.1, sz, .3, 1, 7).box('#c62f2f', sx - 3.3, y + .55, sz, .8, 1.1, 6.4).box('#dcdcdc', sx - 3.3, y + 1.15, sz, 1, .1, 6.6).box('#c62f2f', sx, y + 3.75, sz, 7.6, .3, 7.6)
    .box('#555', sx + 2.4, y + 1.7, sz, .25, 2, 1.4).box('#ff7a1a', sx + 2.25, y + 1.7, sz, .05, 1.6, 1.1).box('#8a6a45', sx + 1, y + .5, sz - 2.4, 2, 1, 1.2).box('#bfe6ff', sx + 2.8, y + 1, sz + 2.4, .9, 2, 1.2)
    .box('#7a5a3a', pos.x - 1.5, y + .75, sz + 4, 1.4, .1, 1.4).cyl('#555', pos.x - 1.5, y + .37, sz + 4, .08, .75).cyl('#c62f2f', pos.x - 2.6, y + .3, sz + 4, .3, .6).cyl('#c62f2f', pos.x - .4, y + .3, sz + 4, .3, .6);
  for (let i = 0; i < 6; i++) b.box(i % 2 ? '#fff' : '#c62f2f', sx - 4.3, y + 3.2, sz - 3 + i * 1.2, 1.6, .12, 1.2, 0, 0, -.35);
  scene.add(b.mesh());
  const sp = new T.Mesh(new T.CylinderGeometry(.28, .42, 1.3, 10), new T.MeshStandardMaterial({ color: '#9a5a28', roughness: .8 })); sp.position.set(sx + 1.7, y + 1.8, sz); scene.add(sp); DN.spit = sp;
  for (const c of [{ x: sx + 3.5, z: sz, hw: .25, hd: 3.7 }, { x: sx, z: sz - 3.5, hw: 3.7, hd: .25 }, { x: sx, z: sz + 3.5, hw: 3.7, hd: .25 }, { x: sx - 3.3, z: sz, hw: .45, hd: 3.5 }]) addCollider(Object.assign(c, { top: y + 3.9 }));
  DN.pos = pos; DN.counter = new T.Vector3(pos.x + 2.2, y, pos.z + 1.6); doenerSign();
}
function doenerTick(dt) {
  if (DN.spit && d2(P.pos, DN.pos) < 90) DN.spit.rotation.y += dt * 1.5;
  if (!DN.told && S.doener && S.doener.own && G.state === 'play') { DN.told = true; const c = doenerCash(); if (c > 50) setTimeout(() => msg('🥙 Dein Dönerladen hat ¥' + c + ' in der Kasse! Abholen im Laden oder im Handy bei Ali.', true), 5000); }
  if (MS.ghosts) for (const g of MS.ghosts) { g.position.y = g.userData.y + Math.sin(G.time * 2 + g.userData.s) * .25; g.rotation.y += dt * .6; if (g.userData.up) { g.userData.y += dt * 4; g.children.forEach(m => { if (m.material) m.material.opacity = Math.max(0, m.material.opacity - dt * .5); }); } }
}
function doenerInteract(consider) { if (DN.counter && S.doener && S.doener.own && !MS.cur) consider(DN.counter, 3, '🥙 Dein Dönerladen · Kasse ¥' + doenerCash(), () => openKebab({ mode: 'manage' })); }
/* ----- Döner-Minispiel ----- */
const KB_ING = { brot: [['fladen', '🫓 Fladenbrot'], ['duerum', '🌯 Dürüm']], fleisch: [['kalb', '🥩 Kalb'], ['huhn', '🍗 Hähnchen']], gemuese: [['salat', '🥬 Salat'], ['tomate', '🍅 Tomate'], ['zwiebel', '🧅 Zwiebeln'], ['kohl', '🟣 Rotkohl']], sosse: [['knobi', '⚪ Knoblauch'], ['scharf', '🌶 Scharf'], ['kraeuter', '🌿 Kräuter']], extra: [['ayran', '🥛 Ayran'], ['pommes', '🍟 Pommes']] };
const KB_NAME = {}, KB_GROUP = {}; for (const g in KB_ING) for (const [k, n] of KB_ING[g]) { KB_NAME[k] = n; KB_GROUP[k] = g; }
const KB_FACES = ['🧑', '👩', '👨‍🦳', '👧', '🧔', '👵', '🧑‍🎓', '👮', '👷', '🧑‍🍳', '👨‍💼', '👱‍♀️'];
let KB = null;
function kbOrder() {
  const o = new Set(), br = pick(KB_ING.brot), fl = pick(KB_ING.fleisch); o.add(br[0]); o.add(fl[0]);
  const veg = KB_ING.gemuese.filter(() => rand() < .7); veg.forEach(v => o.add(v[0]));
  const so = KB_ING.sosse.filter(() => rand() < .4); if (!so.length) so.push(pick(KB_ING.sosse)); so.forEach(s => o.add(s[0]));
  const ex = KB_ING.extra.filter(() => rand() < .25); ex.forEach(e => o.add(e[0]));
  const nm = k => KB_NAME[k].split(' ').slice(1).join(' '), miss = KB_ING.gemuese.map(v => v[0]).filter(k => !o.has(k));
  const vt = !veg.length ? 'ohne Gemüse' : !miss.length ? 'mit allem' : miss.length === 1 ? 'mit allem außer ' + nm(miss[0]) : 'nur mit ' + veg.map(v => nm(v[0])).join(' und ');
  return { set: o, text: (br[0] === 'duerum' ? 'Einen Dürüm' : 'Einen Döner im Fladenbrot') + ' mit ' + nm(fl[0]) + ', ' + vt + ', Soße: ' + so.map(s => nm(s[0])).join(' und ') + (ex.length ? ' – und ' + ex.map(e => e[0] === 'ayran' ? 'ein Ayran' : 'Pommes').join(' und ') : '') + ', bitte!' };
}
function kbStart(opt) { Object.assign(KB, { opt, run: true, n: 0, ok: 0, bad: 0, money: 0, msg: '', endMsg: '', N: 10 }); kbNext(); clearInterval(KB.iv); KB.iv = setInterval(kbTick, 100); KB.last = performance.now(); }
function openKebab(opt) { KB = { opt, run: false }; if (opt.mode === 'shift') kbStart(opt); kbRender(); openUI('kebab'); if (!KB.iv) { KB.iv = setInterval(kbTick, 100); KB.last = performance.now(); } }
function kbNext() { const pat = Math.max(17, 32 - KB.n * 1.3); KB.cust = { face: pick(KB_FACES), o: kbOrder(), pat, left: pat }; KB.build = new Set(); }
function kbTick() {
  if (!KB) return; const now = performance.now(), dt = Math.min(.3, (now - KB.last) / 1000); KB.last = now;
  if (G.ui !== 'kebab') { clearInterval(KB.iv); KB.iv = 0; if (KB.run) kbFinish(true); return; }
  if (!KB.run) return;
  KB.cust.left -= dt; const bar = $('kbPat'); if (bar) { const f = Math.max(0, KB.cust.left / KB.cust.pat); bar.style.width = f * 100 + '%'; bar.style.background = f > .5 ? '#3dbb5a' : f > .25 ? '#e0a020' : '#d43a2a'; }
  if (KB.cust.left <= 0) kbResult(false, '😤 „Zu langsam! Ich geh woanders hin!“');
}
function kbResult(good, text) {
  KB.n++;
  if (good) { const p = Math.round((90 + KB.cust.left / KB.cust.pat * 60) * (KB.opt.mission ? 1 : 1.5)); KB.ok++; KB.money += p; KB.msg = text + ' +¥' + p; sfx('coin'); }
  else { KB.bad++; KB.msg = text; sfx('hurt'); }
  if ((KB.opt.mission && KB.bad > 3) || KB.n >= KB.N) { kbFinish(false); return; }
  kbNext(); kbRender();
}
function kbFinish(quit) {
  const win = !quit && (!KB.opt.mission || KB.bad <= 3); KB.run = false;
  S.yen += KB.money; save();
  KB.endMsg = quit ? 'Schicht abgebrochen.' : (win ? '🎉 Feierabend! ' : '😓 Zu viele Fehler … ') + KB.ok + ' von ' + KB.n + ' Kunden zufrieden · verdient: ¥' + KB.money;
  if (!quit) kbRender();
  const done = KB.opt.done; KB.opt.done = null; if (done) done(quit ? 'quit' : win ? 'win' : 'lose');
}
function kbRender() {
  const B = $('kbB'); if (!B || !KB) return; $('kbT').textContent = S.doener && S.doener.own ? '🥙 Dein Dönerladen' : '🥙 Alis Döner';
  if (KB.opt.mode === 'manage' && !KB.run && !KB.endMsg) {
    const lv = S.doener.lvl || 1;
    B.innerHTML = `<div class="pbig">💴 Kasse: ¥${doenerCash()}</div><p class="pnote">Dein Laden verdient ¥${DONER_RATE[lv]} pro Minute – auch wenn du offline bist (bis zu 12 Stunden, dann ist die Kasse voll).</p>
      <div class="lfloors"><button class="opt buy" data-kb="collect">💴 Kasse leeren</button><button class="opt" data-kb="work">👨‍🍳 Selbst eine Schicht arbeiten (×1,5 Trinkgeld)</button>
      ${lv < 3 ? `<button class="opt" data-kb="up">⬆ ${lv === 1 ? 'Zweiter Drehspieß' : 'Lieferroller'} · ¥${DONER_UP[lv + 1]} → ¥${DONER_RATE[lv + 1]} pro Minute</button>` : '<p class="pnote">⭐ Voll ausgebaut!</p>'}</div>`; return;
  }
  if (!KB.run) { B.innerHTML = `<div class="pbig">${esc(KB.endMsg || '')}</div><div class="lfloors"><button class="opt" data-kbclose="1">Schließen</button></div>`; return; }
  const c = KB.cust, h = 10 + KB.n * 1.2, clock = String(Math.floor(h)).padStart(2, '0') + ':' + String(Math.round(h % 1 * 60) % 60).padStart(2, '0');
  B.innerHTML = `<div class="kbtop"><span>🕙 ${clock}</span><span>Kunde ${KB.n + 1}/${KB.N}</span><span>✅ ${KB.ok} · ❌ ${KB.bad}${KB.opt.mission ? '/3' : ''}</span><span>¥${KB.money}</span></div>
    <div class="kbcust"><div class="kbface">${c.face}</div><div class="kbsay">${esc(c.o.text)}</div></div><div class="kbpat"><i id="kbPat"></i></div>
    ${KB.msg ? `<p class="kbmsg">${esc(KB.msg)}</p>` : ''}<div class="kbbuild">${[...KB.build].map(k => '<span>' + KB_NAME[k] + '</span>').join('') || '<i>Teller ist leer – tipp die Zutaten an</i>'}</div>
    ${Object.keys(KB_ING).map(g => `<div class="kbrow">${KB_ING[g].map(([k, n]) => `<button class="opt${KB.build.has(k) ? ' on' : ''}" data-kb="i:${k}">${n}</button>`).join('')}</div>`).join('')}
    <div class="kbrow"><button class="opt" data-kb="clear">🗑 Neu anfangen</button><button class="opt buy" data-kb="serve">✅ Servieren</button></div>`;
}
if ($('kbB')) $('kbB').addEventListener('click', e => {
  const b = e.target.closest('[data-kb],[data-kbclose]'); if (!b || !KB) return; if (b.dataset.kbclose) { closeUI(); return; }
  const a = b.dataset.kb;
  if (a.startsWith('i:')) { const k = a.slice(2), g = KB_GROUP[k]; if (KB.build.has(k)) KB.build.delete(k); else { if (g === 'brot' || g === 'fleisch') for (const [o] of KB_ING[g]) KB.build.delete(o); KB.build.add(k); } }
  else if (a === 'clear') KB.build.clear();
  else if (a === 'serve') { const o = KB.cust.o.set, ok = o.size === KB.build.size && [...o].every(k => KB.build.has(k)); kbResult(ok, ok ? pick(['😋 „Lecker, danke!“', '😍 „Bester Döner der Stadt!“', '👍 „Perfekt, genau so!“']) : '😠 „Das hab ich nicht bestellt!“'); return; }
  else if (a === 'collect') doenerCollect();
  else if (a === 'up') { const lv = S.doener.lvl || 1, p = DONER_UP[lv + 1]; if (S.yen < p) msg('Zu wenig Yen.'); else { if (doenerCash()) doenerCollect(); S.yen -= p; S.doener.lvl = lv + 1; sfx('buy'); msg('⬆ Ausgebaut! Jetzt ¥' + DONER_RATE[lv + 1] + ' pro Minute.', true); save(); } }
  else if (a === 'work') kbStart({ mode: 'shift' });
  kbRender();
});
/* ----- Verfolger-Autos (Gangster) ----- */
function gangChase(st, dt, max, label) {
  const me = msMe(), v = P.veh, vs = v ? Math.abs(v.speed) : 0;
  st.spT -= dt;
  if (st.spT <= 0 && st.gc.length < max) { st.spT = 8; const back = (v ? v.yaw : P.face) + Math.PI;
    for (let k = 0; k < 30; k++) { const a = k < 12 ? back + (rand() - .5) * 1.8 : rand() * TAU, r = (k < 20 ? 70 : 45) + rand() * 25, x = me.x + Math.sin(a) * r, z = me.z + Math.cos(a) * r;
      if (heightAt(x, z) > .2 && !overlapsCollider(x, z, 2, 2, 0)) { const m = msCar('sedan', pick(['#151515', '#3a0f0f', '#1f2a1f'])), lab = makeLabel(label, .5, { color: '#fff', bg: 'rgba(120,20,20,.85)', stroke: null }); lab.position.y = 2.8; m.add(lab);
        st.gc.push({ mesh: m, pos: new T.Vector3(x, groundAt(x, z), z), yaw: Math.atan2(me.x - x, me.z - z), speed: 0, hp: 2, shotT: 2, ramT: 0, t: 0 }); break; } } }
  for (const c of st.gc.slice()) {
    const dx = me.x - c.pos.x, dz = me.z - c.pos.z, d = Math.hypot(dx, dz);
    if (d > 240) { scene.remove(c.mesh); st.gc.splice(st.gc.indexOf(c), 1); msg('😎 Einen Verfolger abgehängt!'); continue; }
    c.t += dt; if (c.t > 1.5) { if (c.lastD != null && c.lastD - d < 3 && d > 14) { c.stuck = (c.stuck || 0) + 1; c.detour = 1.4; c.side = rand() < .5 ? -1 : 1; } else c.stuck = 0; c.lastD = d; c.t = 0; }
    if (c.stuck >= 4) { c.stuck = 0; for (let k = 0; k < 12; k++) { const a = rand() * TAU, nx = me.x + Math.sin(a) * 45, nz = me.z + Math.cos(a) * 45; if (heightAt(nx, nz) > .2 && !overlapsCollider(nx, nz, 2, 2, 0)) { c.pos.set(nx, groundAt(nx, nz), nz); c.yaw = Math.atan2(me.x - nx, me.z - nz); break; } } }
    if (c.detour > 0) c.detour -= dt;
    const want = Math.atan2(dx, dz) + (c.detour > 0 ? c.side * 1.3 : 0); let df = want - c.yaw; df = Math.atan2(Math.sin(df), Math.cos(df)); c.yaw += clamp(df, -2.3 * dt, 2.3 * dt);
    const top = 27 + Math.min(12, vs * .25);
    c.speed = lerp(c.speed, d > 6 ? Math.min(top, (d - 5) * 1.5 + 4) * Math.max(.3, Math.cos(df)) : vs * .8, Math.min(1, 2.5 * dt));
    c.pos.x += Math.sin(c.yaw) * c.speed * dt; c.pos.z += Math.cos(c.yaw) * c.speed * dt; c.pos.y = collide(c.pos, 1.4, groundAt(c.pos.x, c.pos.z));
    c.mesh.position.copy(c.pos); c.mesh.rotation.y = c.yaw;
    c.shotT -= dt; c.ramT -= dt;
    if (c.shotT <= 0 && d < 32) { c.shotT = 1.1 + rand() * .9; particles.emit(_v.copy(c.pos).setY(c.pos.y + 1.4), 4, '#ffd23f', { speed: 3, size: .5, life: .15 });
      if (rand() < .6) { if (v) st.cargo -= 3; else hurtPlayer(5); particles.emit(_v.copy(me).setY(me.y + 1), 5, '#ffb347', { speed: 4, size: .4, life: .25 }); } }
    if (d < 4.2 && c.ramT <= 0) { c.ramT = 1.2; C.shake = .5; sfx('thud');
      if (vs > 17) { c.hp--; st.cargo -= 2; } else st.cargo -= 7;
      c.pos.x -= dx / (d || 1) * 3; c.pos.z -= dz / (d || 1) * 3; c.speed = -5;
      if (c.hp <= 0) { particles.emit(_v.copy(c.pos).setY(c.pos.y + 1), 30, '#ff7a1a', { speed: 7, size: 1.4, life: .7 }); sfx('boom'); scene.remove(c.mesh); st.gc.splice(st.gc.indexOf(c), 1); msg('💥 Verfolger ausgeschaltet!'); } }
  }
}
/* ----- Mika: Lieferwagen mit Platten auf der Straße ----- */
function mikaPos() {
  const r = roads.find(r => r.a === 'Osaka' || r.b === 'Osaka'); if (!r) return null;
  const s = r.a === 'Osaka' ? Math.min(90, r.len * .3) : Math.max(r.len - 90, r.len * .7), p = roadPoint(r, s, new T.Vector3()), q = roadPoint(r, s + 4, new T.Vector3());
  const dx = q.x - p.x, dz = q.z - p.z, L = Math.hypot(dx, dz) || 1, ax = dx / L, az = dz / L, nx = az, nz = -ax;
  MS.mika = { yaw: Math.atan2(ax, az), van: { x: p.x + nx * 3.6 + ax * 3, z: p.z + nz * 3.6 + az * 3 }, ax, az, nx, nz };
  const x = p.x + nx * 3.8 - ax * .6, z = p.z + nz * 3.8 - az * .6; return new T.Vector3(x, groundAt(x, z), z);
}
function buildMikaVan(pos) {
  const M = MS.mika; if (!M) return;
  const m = makeCar('suv', '#f2c230'); m.position.set(M.van.x, groundAt(M.van.x, M.van.z) - .08, M.van.z); m.rotation.set(0, M.yaw, .07); scene.add(m);
  const lab = makeLabel('📮 Paketdienst · 💨 Reifen geplatzt', .55, { color: '#fff', bg: 'rgba(160,110,10,.9)', stroke: null }); lab.position.set(M.van.x, pos.y + 3.2, M.van.z); scene.add(lab);
  const b = new PB(); for (const [a, n, s] of [[-1, 1.2, .7], [.2, 1.6, .5], [-.4, 1.9, .6], [.8, 1.1, .45]]) b.box('#b08850', pos.x + M.ax * a + M.nx * n, pos.y + s / 2, pos.z + M.az * a + M.nz * n, s, s, s, M.yaw);
  scene.add(b.mesh());
}
/* ----- Lukes Spukhaus ----- */
function buildSpook(c) {
  const g = msG(), x = c.x, z = c.z, y0 = msFloorY(x, z, 11, 8), H = 4.2, W = '#3d3438', IN = '#2e282b';
  msSlab(g, x, z, 22, 16, y0, '#4a3a2a');
  msWall(g, x, z - 8, 22, .5, y0, H, W); msWall(g, x - 11, z, .5, 16, y0, H, W); msWall(g, x + 11, z, .5, 16, y0, H, W); msWall(g, x - 6.5, z + 8, 9, .5, y0, H, W); msWall(g, x + 6.5, z + 8, 9, .5, y0, H, W);
  msWall(g, x - 3, z - 4.5, .4, 7, y0, H, IN); msWall(g, x + 7, z + 1, 8, .4, y0, H, IN);
  for (const [a, b, w, d, h, col] of [[-9.5, -1, 1.2, 2.6, 2.2, '#4a3020'], [1, -6.8, 3, 1, 1, '#2a1a12'], [9.5, -2.5, 1, 2, 1.8, '#3a2a20'], [-1, 5.5, 2.4, 1.2, .8, '#5a2a3a'], [4, -2, 1.2, 1.2, .6, '#4a3a2a']]) msBox(g, col, x + a, y0, z + b, w, h, d, true);
  for (const [a, b] of [[-10.6, -7.6], [10.6, -7.6], [-10.6, 7.6], [10.6, 7.6], [-2.8, -7.6]]) g.b.box('#d8d8e0', x + a, y0 + H - .3, z + b, .9, .05, .9, .7);
  g.b.box('#221c1f', x - 5.5, y0 + H + .15, z, 11.4, .3, 16.4).box('#221c1f', x + 7, y0 + H + .15, z - 3, 8.4, .3, 10.4);
  const fy = heightAt(x, z + 10); if (y0 - fy > .8) msSlab(g, x, z + 10, 5, 3, (y0 + fy) / 2 + .2, '#555');
  msFinish(g);
  const lab = makeLabel('🏚 Verlassenes Haus', 2.2, { color: '#e8e0ff', bg: 'rgba(40,20,50,.9)', stroke: null }); lab.position.set(x, y0 + H + 2.6, z + 8); msObj(lab);
  return { y0 };
}
function makeGhost(pos) {
  const o = new T.Group(), m = () => new T.MeshStandardMaterial({ color: '#f4f4ff', emissive: '#8890b0', emissiveIntensity: .5, transparent: true, opacity: .85 });
  const head = new T.Mesh(new T.SphereGeometry(.45, 14, 10), m()); head.position.y = 1.75; o.add(head);
  const body = new T.Mesh(new T.ConeGeometry(.65, 1.6, 14, 1, true), m()); body.position.y = .95; o.add(body);
  for (const s of [-1, 1]) { const e = new T.Mesh(new T.SphereGeometry(.08, 8, 6), new T.MeshBasicMaterial({ color: '#111', transparent: true })); e.position.set(s * .16, 1.8, .4); o.add(e); }
  o.position.copy(pos); o.userData = { y: pos.y, s: rand() * 6 }; (MS.ghosts = MS.ghosts || []).push(o); return msObj(o);
}
function lukeSite() { if (!MS.lukeSite) { const L = MS.cs.luke.pos, sp = freeSpot(L.x + Math.sin(2.4) * 230, L.z + Math.cos(2.4) * 230, 0, 180, 12); if (sp) MS.lukeSite = new T.Vector3(sp.x, sp.h, sp.z); } return MS.lukeSite; }
function smallCam(pos) { const o = new T.Group(), b = new PB(); b.box('#222', 0, 1.25, 0, .5, .35, .7).cyl('#111', 0, 1.25, .45, .14, .3).cyl('#444', 0, .6, 0, .05, 1.2); const m = b.mesh(); m.children.forEach(c => c.rotation && 0); o.add(m); o.position.copy(pos); return msObj(o); }
const mPick = (o, a, r, need) => { const sp = freeSpot(o.x + Math.sin(a) * r, o.z + Math.cos(a) * r, 0, 120, need); return sp ? new T.Vector3(sp.x, sp.h, sp.z) : null; };
MISSIONS.push(
  { id: 'doener', giver: 'ali', name: 'Der Döner-Coup', reward: 2500, desc: 'Ey Digga, die Hafen-Bande hat mir 10 Kilo Dönerfleisch geklaut, voll cringe! Das liegt am Hafen ganz oben im Norden. Hol’s dir, spring in den Kühlwagen und bring’s runter zu mir in den Süden. Aber safe verfolgen die dich die ganze Zeit – also gib Gas, Bruder!',
    start(st) { st.h = harbors.slice().sort((a, b) => a.z - b.z)[0]; if (!st.h) { msg('Kein Hafen gefunden.'); return 'abort'; } st.s = 0; st.cargo = 100; st.gc = []; st.spT = 4; st.off = 0;
      const f = st.h.front, L = Math.hypot(st.h.x - f.x, st.h.z - f.z) || 1; st.in = { x: -(st.h.x - f.x) / L, z: -(st.h.z - f.z) / L }; },
    tick(st, dt) { const h = st.h, f = h.front;
      if (st.s === 0) { msGoal('⚓ Fahr zum ' + h.name + ' ganz im Norden', f);
        if (d2(msMe(), f) < 110 && !st.item) {
          const cp = freeSpot(f.x + st.in.x * 8, f.z + st.in.z * 8, 0, 40, 1.5) || { x: f.x + st.in.x * 8, z: f.z + st.in.z * 8 }, cy = groundAt(cp.x, cp.z), g = msG();
          for (const [a, b] of [[1.6, 0], [-1.6, .4], [0, 1.7], [.2, -1.6]]) msBox(g, '#e8e8e8', cp.x + a, cy, cp.z + b, 1.3, 1.1, 1.3, true); msFinish(g);
          st.item = glowItem('🥙 10 kg Döner', '#ffb347', new T.Vector3(cp.x, cy + .2, cp.z));
          const vp = freeSpot(f.x + st.in.x * 18, f.z + st.in.z * 18, 0, 60, 3) || { x: cp.x + 8, z: cp.z }; st.vp = new T.Vector3(vp.x, groundAt(vp.x, vp.z), vp.z); st.vyaw = Math.atan2(st.in.x, st.in.z);
          st.van = msCar('suv', '#f2f2f2'); st.van.position.copy(st.vp); st.van.rotation.y = st.vyaw; const vl = makeLabel('❄ Kühlwagen', .6, { color: '#fff', bg: 'rgba(40,90,140,.9)', stroke: null }); vl.position.y = 3; st.van.add(vl);
          st.g = [[5, 3, 0], [-5, 2, 1], [3, -5, 1], [-4, -5, 0]].map(([a, b, gun], i) => { const x = cp.x + a, z = cp.z + b; return msThug('hafen', x, groundAt(x, z), z, { gun: !!gun, face: rand() * TAU, patrol: i === 3 ? [[x - 6, z], [x + 6, z]] : null }); });
          st.s = 1; } }
      else if (st.s === 1) { st.item.rotation.y += dt * 2;
        if (!st.got) { msGoal('🥙 Klau die 10 kg Döner (E) – schleichen hilft!', st.item.position); MS.acts = [{ pos: st.item.position, r: 2.6, label: '🥙 10 kg Döner klauen', act: () => { st.got = true; scene.remove(st.item); st.g.forEach(e => { e.alert = true; e.sus = 1; }); msg('🥙 Geschnappt! Schnell in den Kühlwagen!', true); sfx('ding'); } }]; }
        else { msGoal('❄ Spring in den Kühlwagen!', st.vp); MS.acts = [{ pos: st.vp, r: 3.6, label: '❄ In den Kühlwagen springen', act: () => { scene.remove(st.van); st.myVan = msGiveCar('suv', '#f2f2f2', st.vp.clone(), st.vyaw); MS.acts = []; st.s = 2; st.spT = 5; msg('🚨 Die Hafen-Bande verfolgt dich! Bring den Döner zu Ali – ganz im Süden!', true); } }]; } }
      else { const ali = MS.cs.ali.pos, inVan = P.veh && P.veh === st.myVan;
        if (!inVan) { st.off += dt; if (st.off > 30) return 'fail:Du hast den Döner im Kühlwagen zurückgelassen.'; } else st.off = 0;
        gangChase(st, dt, 3, '😠 Hafen-Bande');
        if (st.cargo <= 0) return 'fail:Der Döner ist hinüber – zu viele Treffer!';
        msGoal(inVan ? '🥙 Bring den Döner zu Ali · Ladung ' + Math.max(0, Math.round(st.cargo)) + ' % · ' + (d2(msMe(), ali) / 1000).toFixed(1) + ' km' : '❄ Zurück in den Kühlwagen! (' + Math.ceil(30 - st.off) + ' s)', inVan ? ali : st.myVan.pos);
        if (inVan && d2(msMe(), ali) < 16) { msg('🥙 Ali: „Sheesh, Digga! Du hast das Fleisch echt gebracht? Ehre! Weißt du was – morgen darfst du meinen Laden schmeißen, no cap!“', true); return 'done'; } } },
    end(st) { if (st.gc) for (const c of st.gc) scene.remove(c.mesh); } },
  { id: 'laden', giver: 'ali', req: 'doener', name: 'Ein Tag im Dönerladen', reward: 1500, desc: 'Bruder, ich vertrau dir meinen Laden einen Tag an, wallah! Mach 10 Kunden genau den Döner, den sie wollen – max. 3 Fehler. Wenn du das rockst, gehört der Laden dir und macht Kohle, sogar wenn du offline bist!',
    start(st) { st.s = 0; },
    tick(st) {
      if (st.s === 0) { msGoal('🥙 Geh hinter die Theke von Alis Laden', DN.counter); MS.acts = [{ pos: DN.counter, r: 3, label: '🥙 Schicht beginnen', act: () => { MS.acts = []; st.s = 1; openKebab({ mode: 'shift', mission: true, done: r => { st.res = r; } }); } }]; }
      else { msGoal('👨‍🍳 Deine Schicht im Dönerladen läuft', DN.counter);
        if (st.res === 'win') return 'done'; if (st.res === 'lose') return 'fail:Zu viele Fehler – Ali übernimmt wieder.'; if (st.res === 'quit') return 'fail:Du hast den Laden mitten in der Schicht verlassen.'; } },
    onDone() { S.doener = { own: true, t: Date.now(), lvl: 1 }; doenerSign(); setTimeout(() => msg('🥙 Ali: „Digga, du bist ja krass! Läuft bei dir! Ab heute gehört der Laden DIR, wallah. Ich chill jetzt in Rente.“ – Dein Laden verdient jetzt Geld, auch offline.', true), 2500); } },
  { id: 'lieferdienst', giver: 'ali', req: 'laden', name: 'Döner-Lieferdienst', reward: 1600, desc: '5 Leute haben Kohldampf, Digga! Liefer jeden Döner, bevor er kalt wird – kalter Döner ist voll lost. Mit Fahrzeug (N) geht’s schneller.',
    start(st) { const o = DN.pos; st.pts = []; for (let i = 0; i < 5; i++) { const p = mPick(o, i * 1.25 + rand() * .5, 130 + rand() * 230, 1.5); if (p) st.pts.push(p); } if (!st.pts.length) return 'abort';
      st.i = 0; st.t = d2(o, st.pts[0]) / 11 + 25; st.who = msPerson(randomNpcCfg(Math.random), st.pts[0]); },
    tick(st, dt) { st.t -= dt; const p = st.pts[st.i]; animH(st.who, dt, { speed: 0 });
      msGoal('🛵 Döner ' + (st.i + 1) + '/' + st.pts.length + ' ausliefern · 🔥 noch ' + Math.ceil(st.t) + ' s warm', p);
      if (st.t <= 0) return 'fail:Der Döner ist kalt geworden!';
      if (d2(msMe(), p) < 7) { const tip = 40 + Math.round(st.t * 3); S.yen += tip; sfx('coin'); msg('😋 „Danke! Noch warm!“ · Trinkgeld ¥' + tip); scene.remove(st.who.root); st.i++;
        if (st.i >= st.pts.length) return 'done'; st.t = d2(p, st.pts[st.i]) / 11 + 22; st.who = msPerson(randomNpcCfg(Math.random), st.pts[st.i]); } } },
  { id: 'konkurrenz', giver: 'ali', req: 'lieferdienst', name: 'Die Burger-Bande', reward: 2200, desc: 'Ey, die Burger-Bande von gegenüber ist voll neidisch, weil unser Laden besser läuft. Jetzt wollen die alles kaputt machen – nicht mit uns, Bruder! Halt 3 Wellen auf!',
    start(st) { st.hp = 100; st.wave = 0; st.list = []; st.t = 3; st.go = false; },
    tick(st, dt) { const c = DN.counter, n = msAlive(st.list);
      if (!st.go) { msGoal('🥙 Geh zum Dönerladen – die Burger-Bande ist im Anmarsch!', c); if (d2(msMe(), c) < 35) { st.go = true; msg('🥙 Ali: „Achtung, Bruder, da kommen die Burger-Typen! Zeig’s denen!“', true); } return; }
      msGoal('🛡 Verteidige den Dönerladen! Welle ' + Math.max(1, st.wave) + '/3 · 🏪 ' + Math.max(0, Math.round(st.hp)) + ' %', c);
      if (st.hp <= 0) return 'fail:Die Burger-Bande hat den Laden verwüstet.'; if (d2(P.pos, c) > 90) return 'fail:Du hast den Laden allein gelassen.';
      if (!n) { if (st.wave >= 3) { msg('🥙 Ali: „Sheesh! Die Burger-Bande ist abgehauen – du bist so ein Ehrenmensch, Digga!“', true); return 'done'; } st.t -= dt;
        if (st.t <= 0) { st.wave++; st.t = 4; msg('⚠ Welle ' + st.wave + '!', true); for (let i = 0; i < 2 + st.wave; i++) { const a = rand() * TAU, x = c.x + Math.sin(a) * 30, z = c.z + Math.cos(a) * 30, e = msThug('burger', x, heightAt(x, z), z, { hunt: true, gun: i === 0 && st.wave === 3 }); if (i % 2 === 0) { e.tgt = c; e.onTgtHit = d => { st.hp -= d * .7; }; } st.list.push(e); } } } } },
  { id: 'pakete', giver: 'mika', name: 'Pakete für Mika', reward: 2000, desc: 'Mikas Lieferwagen hat einen Platten. Liefere ihre 4 Pakete aus – aber die Kunden sind … speziell.',
    start(st) { const o = MS.cs.mika.pos; st.stops = [['reich', .8, 240, 4], ['zen', 2.4, 260, 3], ['zock', 4.0, 220, 6], ['gang', 5.4, 300, 4]].map(([k, a, r, n]) => { const p = mPick(o, a, r, n); return p && { k, pos: p }; });
      if (st.stops.some(s => !s)) { msg('Hier ist gerade kein Platz für alle Kunden.'); return 'abort'; } st.i = 0; st.ph = 0; st.back = false; },
    tick(st, dt) {
      if (st.back) { msGoal('📮 Zurück zu Mika', MS.cs.mika.pos); if (d2(msMe(), MS.cs.mika.pos) < 6) { msg('📮 Mika: „Alle vier?! Du bist ein Engel! Hier, dein Lohn.“', true); return 'done'; } return; }
      const s = st.stops[st.i], p = s.pos, NM = { reich: '💎 Herr Kanemoto (Villa)', zen: '🧘 Meister Daichi (Garten)', zock: '🎮 Kenta (Haus)', gang: '🔵 Treffpunkt der Blauen Bande' }, next = () => { st.i++; st.ph = 0; MS.acts = []; if (st.i >= 4) st.back = true; };
      if (!s.built && d2(msMe(), p) < 90) { s.built = true; const g = msG(), y = p.y;
        if (s.k === 'reich') { for (const [a, b, w, d] of [[0, -6, 12, .3], [-6, 0, .3, 12], [6, 0, .3, 12], [-4, 6, 4, .3], [4, 6, 4, .3]]) msWall(g, p.x + a, p.z + b, w, d, heightAt(p.x + a, p.z + b) - .2, 1.6, '#d4af37'); g.b.cyl('#cfd8e0', p.x, y + .4, p.z - 2, 1.4, .8).cyl('#6fb4ff', p.x, y + .85, p.z - 2, 1.2, .1);
          s.who = msPerson(hum({ outfit: 'suit', top: '#d4af37', bottom: '#111', shirt: '#fff', acc1: '#111', hair: 'swept', hairC: '#777' }), new T.Vector3(p.x, y, p.z + 2)); }
        if (s.k === 'zen') { for (const [a, b] of [[-3, -2], [3, -2], [-3, 3], [3, 3]]) { g.b.box('#9a9a92', p.x + a, y + .6, p.z + b, .6, 1.2, .6).box('#b0b0a8', p.x + a, y + 1.3, p.z + b, .9, .25, .9); } g.b.box('#c8b070', p.x, y + .03, p.z, 2, .06, 2);
          s.who = msPerson(hum({ outfit: 'hakama', top: '#e08a1a', bottom: '#e08a1a', shirt: '#e08a1a', hair: 'buzz', hairC: '#222' }), new T.Vector3(p.x, y - .2, p.z)); }
        if (s.k === 'zock') { const y0 = msFloorY(p.x, p.z, 4, 4); s.y0 = y0; msSlab(g, p.x, p.z, 8, 8, y0, '#8a7a6a'); msWall(g, p.x, p.z - 4, 8, .4, y0, 3.2, '#c8bca8'); msWall(g, p.x - 4, p.z, .4, 8, y0, 3.2, '#c8bca8'); msWall(g, p.x + 4, p.z, .4, 8, y0, 3.2, '#c8bca8'); msWall(g, p.x - 2.6, p.z + 4, 2.8, .4, y0, 3.2, '#c8bca8'); msWall(g, p.x + 2.6, p.z + 4, 2.8, .4, y0, 3.2, '#c8bca8');
          g.b.box('#6a3a2a', p.x, y0 + 3.35, p.z, 8.6, .3, 8.6).box('#3a2a20', p.x, y0 + .4, p.z - 3.1, 2.6, .8, 1).box('#222', p.x, y0 + 1.25, p.z - 3.4, 1.6, .9, .1).box('#c62f2f', p.x, y0 + .5, p.z - 1.9, .7, 1, .7).box('#2a2a6a', p.x - 3, y0 + .3, p.z + 1, 1.4, .6, 2.6);
          s.scr = new T.Mesh(GEO.box, new T.MeshBasicMaterial({ color: '#7a3aff' })); s.scr.scale.set(1.45, .78, .05); s.scr.position.set(p.x, y0 + 1.25, p.z - 3.33); msObj(s.scr);
          const sl = makeLabel('STURMZONE ROYALE', .25, { color: '#fff' }); sl.position.set(p.x, y0 + 1.9, p.z - 3.3); msObj(sl);
          s.who = msPerson(hum({ outfit: 'school', top: '#6a2ac8', bottom: '#222', acc1: '#3dff6b', shirt: '#6a2ac8', hair: 'messy' }), new T.Vector3(p.x, y0, p.z - 1.9)); s.who.root.rotation.y = Math.PI;
          const dl = makeLabel('🚪 Tür steht offen', .6, { color: '#fff' }); dl.position.set(p.x, y0 + 3.8, p.z + 4.2); msObj(dl); }
        if (s.k === 'gang') { for (const [a, b] of [[-3, -2], [3, 1], [0, 4]]) msBox(g, '#3a5a8a', p.x + a, heightAt(p.x + a, p.z + b), p.z + b, .9, 1.2, .9, true);
          s.g = [[-5, 2], [5, -2], [-2, -5], [3, 5], [0, 0]].map(([a, b], i) => msThug('blau', p.x + a, heightAt(p.x + a, p.z + b), p.z + b, { face: Math.atan2(-a, -b) + Math.PI, gun: i % 2 === 1, boss: i === 4, hp: i === 4 ? 160 : 60 })); }
        msFinish(g); const nl = makeLabel(NM[s.k], .7, { color: '#fff', bg: 'rgba(20,16,28,.85)', stroke: null }); nl.position.set(p.x, (s.y0 || p.y) + 4.5, p.z); msObj(nl); }
      if (s.who && !(s.k === 'reich' && st.ph)) animH(s.who, dt, { speed: 0, crouch: s.k === 'zen' || s.k === 'zock' });
      if (s.scr && rand() < .1) s.scr.material.color.set(pick(['#7a3aff', '#3dff6b', '#ff3b8a', '#3ab0ff', '#ffd23f']));
      const head = '📦 Paket ' + (st.i + 1) + '/4 · ';
      if (s.k === 'reich') {
        if (st.ph === 0) { msGoal(head + 'Bring es zu ' + NM.reich, p); if (s.who) MS.acts = [{ pos: s.who.root.position, r: 3, label: '📦 Paket übergeben', act: () => { MS.acts = []; st.ph = 1; msg('💎 Kanemoto: „Moment mal … du schleichst um meine Villa?! Du willst mich beklauen! SICHERHEIT!!“', true);
          s.sec = [0, 1, 2, 3].map(i => { const a = i * 1.6 + 1, x = p.x + Math.sin(a) * 12, z = p.z + Math.cos(a) * 12; return msThug('agent', x, heightAt(x, z), z, { hunt: true, gun: i % 2 === 1, hp: 70 }); }); } }]; }
        else { const n = msAlive(s.sec); msGoal(head + '🛡 Die Sicherheitsleute greifen an! Besiege sie (' + n + ') oder hau ab (' + Math.max(0, Math.round(80 - d2(P.pos, p))) + ' m)', p); if (!n || d2(msMe(), p) > 80) { msg('📦 Das Paket hat er trotzdem behalten … weiter zum nächsten!', true); next(); } } }
      else if (s.k === 'zen') { msGoal(head + 'Bring es zu ' + NM.zen, p); if (s.who) MS.acts = [{ pos: p, r: 3, label: '📦 Paket abgeben (er meditiert …)', act: () => { msg('🧘 Daichi: „Ommmm … Hm? WAS?! … Ach Mann, diese Jugend von heute! Stell es einfach da hin.“', true); sfx('ding'); next(); } }]; }
      else if (s.k === 'zock') { const inside = Math.abs(P.pos.x - p.x) < 3.7 && Math.abs(P.pos.z - p.z) < 3.7, desk = new T.Vector3(p.x, s.y0 || p.y, p.z - .9);
        msGoal(head + (inside ? 'Gib Kenta das Paket' : '🚪 Geh in Kentas Haus – die Tür steht offen'), inside ? desk : new T.Vector3(p.x, s.y0 || p.y, p.z + 4.5));
        MS.acts = inside ? [{ pos: desk, r: 2.2, label: '📦 Paket abgeben', act: () => { msg('🎮 Kenta (ohne vom Bildschirm wegzuschauen): „Psst! Ich bin grad in den Top 3! … Ja ja, stell’s einfach hier hin.“', true); sfx('ding'); next(); } }] : []; }
      else { const n = msAlive(s.g || []);
        if (st.ph === 0) { msGoal(head + 'Bring es zum ' + NM.gang, p); if (s.g && d2(P.pos, p) < 16) { st.ph = 1; s.g.forEach(e => { e.alert = true; e.sus = 1; }); msg('🔵 Blaue Bande: „Hey! Dich kennen wir doch! Mit dir haben wir noch eine Rechnung offen!“', true); } }
        else if (n) { MS.acts = []; msGoal(head + '👊 Die Blaue Bande greift an! (' + n + ' übrig)', p); }
        else { msGoal(head + '📦 Stell das Paket ab', p); MS.acts = [{ pos: p, r: 3, label: '📦 Paket abstellen', act: () => { msg('📦 Paket abgestellt. „Lieferung für die Blaue Bande“ – sie sollten wohl netter zu Paketboten sein.', true); next(); } }]; } } } },
  { id: 'spukhaus', giver: 'luke', name: 'Dreh im Spukhaus', reward: 1600, desc: 'Luke dreht ein Gruselvideo in einem verlassenen Haus. Stell 3 Kameras auf und filme dann die Spukszenen!',
    start(st) { st.c = lukeSite(); if (!st.c) return 'abort'; st.s = 0; st.cams = 0; st.gi = 0; },
    tick(st, dt) { const c = st.c;
      if (st.s === 0) { msGoal('🏚 Geh zum verlassenen Haus', c); if (d2(msMe(), c) < 90) { const H = buildSpook(c); st.y0 = H.y0; st.spots = [[-7, -5], [6, -5], [-7, 4.5]].map(([a, b]) => new T.Vector3(c.x + a, H.y0, c.z + b)); st.mk = st.spots.map(q => glowItem('🎥 Kamera-Platz', '#ff4fd8', q)); st.s = 1; } }
      else if (st.s === 1) { const left = st.spots.filter((q, i) => st.mk[i]); msGoal('🎥 Stell die Kameras auf (E) · ' + st.cams + '/3', left[0]);
        MS.acts = st.spots.map((q, i) => st.mk[i] && { pos: q, r: 2.4, label: '🎥 Kamera aufstellen', act: () => { scene.remove(st.mk[i]); st.mk[i] = null; smallCam(q); st.cams++; sfx('ding'); } }).filter(Boolean);
        if (st.cams >= 3) { st.s = 2; MS.acts = []; msg('📹 Luke (übers Handy): „Kameras laufen … und ACTION! Film die Spukszenen!“', true); st.gh = makeGhost(st.spots[0].clone().setY(st.y0 + .3)); } }
      else if (st.s === 2) { if (st.fly) { st.fly -= dt; if (st.fly <= 0) { scene.remove(st.gh); st.fly = 0; st.gi++; if (st.gi >= 3) { st.s = 3; return; } st.gh = makeGhost(st.spots[st.gi].clone().setY(st.y0 + .3)); } return; }
        msGoal('👻 Da spukt es! Film die Szene (E) · ' + st.gi + '/3', st.gh.position);
        MS.acts = [{ pos: st.gh.position, r: 5, label: '🎬 Spukszene filmen', act: () => { MS.acts = []; flashShot(); sfx('beep'); st.gh.userData.up = true; st.fly = 1.6; msg(pick(['👻 „Huuuuuh …“', '👻 Die Tür knarrt …', '👻 Ein Schatten huscht vorbei!'])); } }]; }
      else { msGoal('📹 Bring die Aufnahmen zu Luke', MS.cs.luke.pos); if (d2(msMe(), MS.cs.luke.pos) < 6) { msg('📹 Luke: „Krass, das wird mein bestes Video! Psst … die Geister waren übrigens meine Kumpels unter Bettlaken.“', true); return 'done'; } } },
    end() { MS.ghosts = []; } },
  { id: 'monster', giver: 'luke', req: 'spukhaus', name: 'Das entlaufene Monster', reward: 1800, desc: 'Lukes Kumpel steckt im Monster-Kostüm – und ist mit der teuren Kamera weggerannt, weil er denkt, das gehört noch zum Film! Schnapp ihn dir und hol die Kamera zurück.',
    start(st) { const L = MS.cs.luke.pos, a = rand() * TAU, x = L.x + Math.sin(a) * 22, z = L.z + Math.cos(a) * 22; st.m = msThug('monster', x, heightAt(x, z), z, { hunt: true, flee: 7, hp: 35 }); const l = makeLabel('🧟 Hat die Kamera!', .5, { color: '#9aff6a' }); l.position.y = 3; st.m.h.root.add(l); msg('🧟 „GRRRAAH! … ähm, ich meine: Fang mich doch!“', true); },
    tick(st, dt) {
      if (!st.cam) { msGoal('🧟 Schnapp dir das Monster – es hat die Kamera!', st.m.pos); if (d2(P.pos, st.m.pos) > 180) return 'fail:Das Monster ist mit der Kamera entkommen!';
        if (!msAlive([st.m])) { st.cam = glowItem('🎥 Kamera', '#ff4fd8', st.m.pos.clone()); msg('🧟 „Aua! Das war doch die Szene, oder?! … Okay okay, hier ist die Kamera.“', true); } }
      else if (!st.got) { st.cam.rotation.y += dt * 2; msGoal('🎥 Heb die Kamera auf', st.cam.position); MS.acts = [{ pos: st.cam.position, r: 2.5, label: '🎥 Kamera aufheben', act: () => { scene.remove(st.cam); st.got = true; MS.acts = []; sfx('ding'); } }]; }
      else { msGoal('📹 Bring die Kamera zu Luke', MS.cs.luke.pos); if (d2(msMe(), MS.cs.luke.pos) < 6) { msg('📹 Luke: „Meine Kamera! Und ich hab alles gefilmt – die Verfolgungsjagd kommt ins Video!“', true); return 'done'; } } } },
  { id: 'erschrecken', giver: 'luke', req: 'monster', name: 'Das Prank-Video', reward: 2000, stealth: true, desc: 'Für Lukes Prank-Video kommen 3 Besucher ins Spukhaus. Versteck dich, schleich dich geduckt (C) von hinten an und erschrecke sie mit E – aber sie dürfen dich vorher nicht sehen!',
    start(st) { st.c = lukeSite(); if (!st.c) return 'abort'; st.s = 0; },
    tick(st) { const c = st.c;
      if (st.s === 0) { msGoal('🏚 Geh zum Spukhaus und versteck dich', c);
        if (d2(msMe(), c) < 90) { const H = buildSpook(c), y = H.y0; st.v = [[[c.x - 9, c.z - 6], [c.x - 5, c.z - 6]], [[c.x + 4, c.z - 6], [c.x + 9, c.z - 4]], [[c.x - 8, c.z + 4], [c.x + 2, c.z + 4]]].map(pt => { const e = msThug('zivil', pt[0][0], y, pt[0][1], { patrol: pt, hp: 500 }); e.scare = true; return e; }); st.s = 1; msReset(); msg('🧎 Duck dich (C), schleich dich von hinten an – und dann E: BUH!', true); } }
      else { const n = st.v.filter(e => e.scared).length; msGoal('👻 Erschrecke die Besucher von hinten (E) · ' + n + '/3', (st.v.find(e => !e.scared) || {}).pos);
        if (msSpotted()) return 'fail:Sie haben dich gesehen – das Prank-Video ist ruiniert!';
        if (n >= 3) { msg('📹 Luke: „HAHAHA! Die Reaktionen sind Gold wert! Das Video geht viral!“', true); return 'done'; } } } }
);
MISSIONS.forEach(m => { MBY[m.id] = m; });
/* ================= Training (Fähigkeiten verbessern), Auras & Lauf-Auras ================= */
const TRAIN = {
  lauf: ['🏃', 'Laufen', 'Schneller laufen und rennen (+4 % Tempo pro Stufe). Ab Stufe 2 bist du so schnell, dass deine Aura einen Streifen hinter dir herzieht!', 'Lauf viel – Rennen (Shift) zählt mehr.'],
  kraft: ['👊', 'Kraft', 'Härtere Schläge (+6 % Stärke pro Stufe).', 'Schlag zu – mit den Fäusten oder dem Katana.'],
  sprung: ['🦘', 'Sprungkraft', 'Höher springen (+5 % pro Stufe).', 'Spring viel.'],
  ausdauer: ['❤', 'Ausdauer', 'Mehr Leben (+10 pro Stufe).', 'Lange rennen und Treffer einstecken.'],
  schwimm: ['🏊', 'Schwimmen', 'Schneller schwimmen (+8 % pro Stufe).', 'Schwimm im Meer oder in Seen.'],
  konz: ['🧘', 'Konzentration', 'Mehr Mana und stärkere Kräfte (+10 Mana, +4 % Magie pro Stufe).', 'Benutze deine Kräfte (Q).']
};
const TR_MAX = 10, trNeed = l => 60 * l * (l + 1);
function trLvl(k) { const x = (S.train && S.train[k]) || 0; let l = 0; while (l < TR_MAX && x >= trNeed(l + 1)) l++; return l; }
function trApply() { P.maxHp = 100 + (charLevel() - 1) * 6 + trLvl('ausdauer') * 10; P.maxMana = 100 + trLvl('konz') * 10; }
function trAdd(k, n) {
  if (!n || !TRAIN[k]) return; S.train = S.train || {}; const b = trLvl(k); if (b >= TR_MAX) return;
  S.train[k] = (S.train[k] || 0) + n; const a = trLvl(k);
  if (a > b) { const T0 = TRAIN[k]; trApply(); msg('⬆ ' + T0[0] + ' ' + T0[1] + ' – Stufe ' + a + '! ' + T0[2].split('(')[0].trim(), true); sfx('buy'); particles.emit(_v.copy(P.pos).setY(P.pos.y + 1), 40, '#ffd23f', { speed: 5, size: 1, life: .7 });
    if (k === 'lauf' && a === TRAIL_LV) setTimeout(() => msg(S.aura ? '✨ Du bist jetzt richtig schnell! Beim Rennen (Shift) ziehst du einen Streifen in der Farbe deiner Aura hinter dir her.' : '✨ Du bist jetzt richtig schnell! Kauf dir eine Aura (Handy → Auras), dann ziehst du beim Rennen einen leuchtenden Streifen hinter dir her.', true), 2200);
    save(); }
}
function trTick(dt, hs) {
  if (P.veh || P.fly || P.dead > 0) return;
  if (P.swim) trAdd('schwimm', hs * dt * .09);
  else if (P.onGround && hs > 2) { trAdd('lauf', hs * dt * (hs > 9 ? .09 : .045)); if (hs > 9) trAdd('ausdauer', dt * .35); }
}
/* ----- Trainings-Dojo (schneller trainieren) ----- */
const GYM = { built: false, st: [], cur: null };
function gymBuild() {
  GYM.built = true; const c = msSpotAt(['Tokio', 3.5, 120], 12), y = c.y, b = new PB(), x = c.x, z = c.z;
  b.box('#c8b28a', x, y + .08, z, 22, .16, 16).box('#8a2a2a', x, y + 4.3, z - 8, 22, .3, .4);
  for (const [a, d] of [[-11, -8], [11, -8], [-11, 8], [11, 8]]) b.cyl('#8a2a2a', x + a, y + 2.2, z + d, .25, 4.4);
  b.box('#6a1a1a', x, y + 4.6, z, 23, .4, 17);
  const ST = [['lauf', -7, -4, 'Laufband'], ['kraft', 0, -4, 'Boxsack'], ['sprung', 7, -4, 'Trampolin'], ['ausdauer', -7, 4, 'Hantelbank'], ['schwimm', 0, 4, 'Wasserbecken'], ['konz', 7, 4, 'Meditationsmatte']];
  for (const [k, a, d, n] of ST) { const px = x + a, pz = z + d;
    if (k === 'lauf') b.box('#333', px, y + .3, pz, 1.4, .25, 3).box('#555', px, y + 1.1, pz - 1.4, 1.2, .9, .2);
    if (k === 'kraft') b.cyl('#c62f2f', px, y + 1.6, pz, .45, 1.6).cyl('#555', px, y + 3.4, pz, .04, 2);
    if (k === 'sprung') b.cyl('#1f4e9c', px, y + .45, pz, 1.4, .12).cyl('#333', px, y + .2, pz, 1.5, .4);
    if (k === 'ausdauer') b.box('#333', px, y + .5, pz, 1.8, .2, .6).cyl('#888', px, y + 1.1, pz, .05, 2.2, 0, 0, 1.57).cyl('#222', px - 1, y + 1.1, pz, .35, .2, 0, 0, 1.57).cyl('#222', px + 1, y + 1.1, pz, .35, .2, 0, 0, 1.57);
    if (k === 'schwimm') b.box('#bfe6ff', px, y + .35, pz, 3, .5, 2).box('#3ab0ff', px, y + .62, pz, 2.6, .06, 1.6);
    if (k === 'konz') b.box('#3a7a3a', px, y + .2, pz, 1.6, .06, 1.6).cyl('#e0a020', px + .9, y + .5, pz - .7, .1, .8);
    const l = makeLabel(TRAIN[k][0] + ' ' + n, .5, { color: '#fff', bg: 'rgba(20,16,28,.8)', stroke: null }); l.position.set(px, y + 2.9, pz + (d < 0 ? 1.6 : -1.6)); scene.add(l);
    GYM.st.push({ k, n, pos: new T.Vector3(px, y, pz + (d < 0 ? 1.8 : -1.8)) }); }
  scene.add(b.mesh());
  const lab = makeLabel('💪 Trainings-Dojo', 2.4, { color: '#fff', bg: 'rgba(138,42,42,.92)', stroke: null }); lab.position.set(x, y + 6.4, z); scene.add(lab);
  GYM.pos = c;
}
function gymTick(dt) {
  if (!GYM.built) { if (MS.init) gymBuild(); return; }
  const g = GYM.cur; if (!g) return;
  if (P.veh || d2(P.pos, g.s.pos) > 2.6) { GYM.cur = null; msg('Training abgebrochen.'); return; }
  g.t += dt; const k = g.s.k;
  if (k === 'kraft' && g.t % .45 < dt) { P.punch = 1; P.side ^= 1; sfx('punch'); }
  if (k === 'sprung' && P.onGround) { P.vel.y = 9; P.onGround = false; }
  if (k === 'lauf') P.model.root.rotation.y = P.face;
  if (rand() < .2) particles.emit(_v.copy(P.pos).setY(P.pos.y + 1.6), 1, k === 'konz' ? '#9be7ff' : '#cfefff', { speed: 1, size: .5, life: .5, up: 1 });
  if ((g.t | 0) !== g.last) { g.last = g.t | 0; msg('🏋 ' + TRAIN[k][0] + ' ' + g.s.n + ' … ' + Math.min(100, Math.round(g.t / 6 * 100)) + ' %'); }
  if (g.t >= 6) { GYM.cur = null; trAdd(k, 40); msg('💪 Gut trainiert! +40 ' + TRAIN[k][1] + '-Punkte', true); save(); }
}
function gymInteract(consider) { if (!GYM.built || GYM.cur) return; for (const s of GYM.st) consider(s.pos, 2.2, '🏋 ' + TRAIN[s.k][0] + ' ' + s.n + ' – ' + TRAIN[s.k][1] + ' trainieren', () => { P.vel.set(0, 0, 0); GYM.cur = { s, t: 0, last: -1 }; }); }
/* ----- Auras ----- */
const AURAS = [
  { id: 'blau', n: 'Blaue Energie', p: 3000, c: '#3ab0ff', glow: 1, fx: 'spark', d: 'Du leuchtest blau, kleine Funken steigen auf.' },
  { id: 'sakura', n: 'Kirschblüten', p: 4000, c: '#ffb7d5', fx: 'petal', d: 'Rosa Blütenblätter schweben um dich herum.' },
  { id: 'feuer', n: 'Flammen-Aura', p: 6000, c: '#ff5a1a', c2: '#ffd23f', glow: 1, fx: 'flame', d: 'Flammen lodern an dir hoch.' },
  { id: 'frost', n: 'Frost-Aura', p: 6000, c: '#bfefff', ring: 1, fx: 'snow', d: 'Eiskristalle rieseln, unter dir ein Frostkreis.' },
  { id: 'schatten', n: 'Schatten-Aura', p: 7000, c: '#7a3ac8', c2: '#3a0a6a', glow: 1, fx: 'smoke', d: 'Dunkler Nebel steigt von dir auf.' },
  { id: 'gold', n: 'Goldener Krieger', p: 8000, c: '#ffd23f', glow: 1, ring: 1, fx: 'spark', d: 'Goldenes Leuchten mit pulsierendem Ring.' },
  { id: 'blitz', n: 'Gewitter-Aura', p: 9000, c: '#b88aff', c2: '#ffffff', glow: 1, fx: 'bolt', d: 'Knisternde Blitze zucken um dich.' },
  { id: 'geist', n: 'Geisterflammen', p: 10000, c: '#6affd8', fx: 'orbit', orbs: 3, d: 'Drei Geisterlichter kreisen um dich.' },
  { id: 'galaxie', n: 'Galaxie', p: 15000, c: '#6a5aff', c2: '#ffffff', glow: 1, fx: 'stars', orbs: 5, d: 'Sterne und Planeten umkreisen dich.' },
  { id: 'regenbogen', n: 'Regenbogen', p: 20000, c: 'rainbow', glow: 1, ring: 1, fx: 'spark', d: 'Alle Farben, die ganze Zeit.' },
  { id: 'dunkel', n: '⭐ Dunkle Aura – die stärkste', p: 50000, c: '#14001f', c2: '#ff1a3a', glow: 1, ring: 1, fx: 'dark', orbs: 4, dark: 1, d: 'Die stärkste Aura: Finsternis umhüllt dich, rote Blitze zucken und schwarze Kugeln kreisen um dich. Bonus: +10 % Stärke!' }
];
const TRAIL_LV = 2; // ab dieser Laufen-Stufe ist man schnell genug für den Aura-Streifen
const AU = { root: null, id: null, g: null, glow: null, ring: null, orbs: [] }, _ac = new T.Color();
const auraCol = (c, k = 0) => c === 'rainbow' ? '#' + _ac.setHSL((G.time * .25 + k) % 1, 1, .6).getHexString() : c;
function auraBuild() {
  if (AU.g && AU.root) AU.root.remove(AU.g); AU.g = null; AU.glow = AU.ring = null; AU.orbs = []; AU.root = P.model && P.model.root; AU.id = S.aura || null;
  const a = AURAS.find(x => x.id === S.aura); if (!a || !AU.root) return;
  const g = new T.Group(), M = o => new T.MeshBasicMaterial(Object.assign({ color: a.c === 'rainbow' ? '#ff4040' : a.c, transparent: true, depthWrite: false, blending: a.dark ? T.NormalBlending : T.AdditiveBlending }, o));
  if (a.glow) { AU.glow = new T.Mesh(new T.SphereGeometry(1, 20, 14), M({ opacity: .14 })); AU.glow.scale.set(.72, 1.15, .72); AU.glow.position.y = 1.05; g.add(AU.glow); }
  if (a.ring) { AU.ring = new T.Mesh(new T.RingGeometry(.75, 1.05, 36), M({ opacity: .6, side: T.DoubleSide })); AU.ring.rotation.x = -Math.PI / 2; AU.ring.position.y = .06; g.add(AU.ring); }
  for (let i = 0; i < (a.orbs || 0); i++) { const o = new T.Mesh(new T.SphereGeometry(i && a.fx === 'stars' ? .07 : .14, 10, 8), M({ opacity: .9, color: a.fx === 'stars' && i ? '#ffffff' : a.c })); g.add(o); AU.orbs.push(o); }
  AU.root.add(g); AU.g = g;
}
const AURA_INT = [['Blass', .35], ['Mittel', .65], ['Hell', 1], ['Richtig doll', 1.6]], auraI = () => AURA_INT[S.auraInt == null ? 2 : S.auraInt][1];
function auraTick(dt) {
  const I = auraI(), em = (q, n, c, o) => { const k = n * I, m = Math.floor(k) + (rand() < k % 1 ? 1 : 0); if (m) particles.emit(q, m, c, Object.assign({}, o, { size: (o.size || 1) * (.75 + I * .25) })); };
  if (!P.model) return;
  if (AU.root !== P.model.root || AU.id !== (S.aura || null)) auraBuild();
  const a = AURAS.find(x => x.id === S.aura), show = !!a && !P.veh && P.dead <= 0 && P.model.root.visible && !BR.on;
  if (AU.g) AU.g.visible = show; if (!show) return;
  const t = G.time, col = auraCol(a.c), p = P.pos;
  if (AU.glow) { AU.glow.visible = C.mode !== 'fps'; AU.glow.material.opacity = Math.min(.85, (a.dark ? .42 : .24) * (1 + Math.sin(t * 3) * .3) * I); if (a.c === 'rainbow') AU.glow.material.color.set(col); }
  if (AU.ring) { const s = 1 + Math.sin(t * 4) * .12; AU.ring.scale.set(s, s, s); AU.ring.material.opacity = Math.min(1, (.45 + Math.sin(t * 4) * .2) * I); if (a.c === 'rainbow') AU.ring.material.color.set(auraCol(a.c, .5)); }
  AU.orbs.forEach((o, i) => { const n = AU.orbs.length, an = t * (a.fx === 'stars' ? 1.2 : 2.2) + i / n * TAU, r = a.fx === 'stars' ? .7 + i * .12 : .95; o.position.set(Math.sin(an) * r, 1.1 + Math.sin(t * 2 + i) * .35, Math.cos(an) * r); if (rand() < .3) em(_v.copy(o.position).applyMatrix4(P.model.root.matrixWorld), 1, a.c, { speed: .3, size: .5, life: .4 }); });
  const at = (h, s) => _v.set(p.x + (rand() - .5) * s, p.y + h, p.z + (rand() - .5) * s);
  if (a.fx === 'spark') em(at(.3 + rand() * 1.6, 1.1), 2, col, { speed: .9, size: .9, life: .7, up: 1.8 });
  if (a.fx === 'flame') for (let i = 0; i < 5; i++) em(at(.1 + rand() * 1.5, 1), 1, rand() < .5 ? a.c : a.c2, { speed: .6, size: 1.5, life: .5, up: 3.4 });
  if (a.fx === 'bolt') { if (rand() < .6) em(at(rand() * 2, 1.2), 4, rand() < .5 ? a.c : a.c2, { speed: 4, size: .6, life: .14 }); if (rand() < .025) { em(at(1, 2), 18, '#ffffff', { speed: 7, size: .6, life: .15 }); sfx('zap'); } }
  if (a.fx === 'petal' && rand() < .7) em(at(2.4, 2), 1, rand() < .7 ? a.c : '#ffffff', { speed: .3, size: 1, life: 1.6, grav: 1.2 });
  if (a.fx === 'snow' && rand() < .7) em(at(2.3, 1.8), 1, '#ffffff', { speed: .2, size: .7, life: 1.4, grav: 1 });
  if (a.fx === 'smoke') em(at(.2 + rand() * 1.2, 1.1), 2, rand() < .5 ? a.c : a.c2, { speed: .3, size: 1.7, life: .9, up: 1.2 });
  if (a.fx === 'dark') { em(at(.1 + rand() * 1.8, 1.2), 3, rand() < .6 ? '#6a1aa8' : '#ff1a3a', { speed: .5, size: 1.4, life: .8, up: 2.2 });
    if (rand() < .05) { em(at(rand() * 2.2, 1.6), 14, '#ff1a3a', { speed: 6, size: .7, life: .18 }); if (rand() < .3) sfx('zap'); }
    if (rand() < .3) em(_v.set(p.x + (rand() - .5) * 2.4, p.y + .1, p.z + (rand() - .5) * 2.4), 1, '#8a0a2a', { speed: .3, size: 1.2, life: .6, up: .6 }); }
  if (a.fx === 'stars' && rand() < .8) em(at(rand() * 2.2, 1.6), 1, rand() < .7 ? '#ffffff' : a.c, { speed: .2, size: .55, life: .6 });
}
/* ----- Lauf-Aura: leuchtender Streifen beim schnellen Rennen ----- */
const TR = { pts: [], mesh: null, N: 48 };
function trailInit() {
  const N = TR.N, g = new T.BufferGeometry(), pos = new Float32Array(N * 4 * 3), col = new Float32Array(N * 4 * 3), idx = [];
  for (let i = 0; i < N - 1; i++) { const a = i * 4, b = a + 4; idx.push(a, a + 1, b, a + 1, b + 1, b, a + 2, a + 3, b + 2, a + 3, b + 3, b + 2); }
  g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('color', new T.BufferAttribute(col, 3)); g.setIndex(idx);
  TR.mesh = new T.Mesh(g, new T.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide }));
  TR.mesh.frustumCulled = false; scene.add(TR.mesh);
}
function trailTick(dt, hs) {
  const au = AURAS.find(x => x.id === S.aura), t = au && !S.trailOff && trLvl('lauf') >= TRAIL_LV ? { c: au.c, fx: au.fx === 'flame' || au.fx === 'bolt' ? au.fx : null } : null;
  if (!TR.mesh) trailInit();
  const on = t && !P.veh && !P.fly && !P.swim && hs > 11 && P.dead <= 0;
  if (on) { TR.pts.push({ x: P.pos.x, y: P.pos.y + .95, z: P.pos.z, t: G.time }); if (TR.pts.length > TR.N) TR.pts.shift();
    if (t.fx === 'flame' && rand() < .7) particles.emit(_v.set(P.pos.x, P.pos.y + .5, P.pos.z), 1, rand() < .5 ? '#ff5a1a' : '#ffd23f', { speed: .6, size: .9, life: .4, up: 2 });
    if (t.fx === 'bolt' && rand() < .4) particles.emit(_v.set(P.pos.x, P.pos.y + 1, P.pos.z), 3, '#ffffff', { speed: 5, size: .4, life: .12 }); }
  const life = .5; while (TR.pts.length && G.time - TR.pts[0].t > life) TR.pts.shift();
  const n = TR.pts.length, g = TR.mesh.geometry; TR.mesh.visible = n > 1 && !!t; if (!TR.mesh.visible) return;
  const pos = g.attributes.position.array, col = g.attributes.color.array, c = new T.Color();
  for (let i = 0; i < n; i++) {
    const q = TR.pts[i], nx = TR.pts[Math.min(n - 1, i + 1)], pv = TR.pts[Math.max(0, i - 1)], dx = nx.x - pv.x, dz = nx.z - pv.z, L = Math.hypot(dx, dz) || 1, sx = -dz / L, sz = dx / L;
    const f = Math.max(0, 1 - (G.time - q.t) / life) * (i / n), w = .5 * (.3 + f), hgt = .6 * (.3 + f);
    const V = [[q.x + sx * w, q.y, q.z + sz * w], [q.x - sx * w, q.y, q.z - sz * w], [q.x, q.y - hgt, q.z], [q.x, q.y + hgt, q.z]];
    c.set(auraCol(t.c, i / n * .6)); c.multiplyScalar(Math.min(1.6, f * 1.4 * auraI()));
    for (let k = 0; k < 4; k++) { pos.set(V[k], (i * 4 + k) * 3); col[(i * 4 + k) * 3] = c.r; col[(i * 4 + k) * 3 + 1] = c.g; col[(i * 4 + k) * 3 + 2] = c.b; }
  }
  g.setDrawRange(0, (n - 1) * 12); g.attributes.position.needsUpdate = true; g.attributes.color.needsUpdate = true;
}
/* ----- Handy-Apps: Training + Auras ----- */
function renderTrain() {
  return phoneHead('💪 Training') + `<p class="pnote">Deine Fähigkeiten werden besser, wenn du sie benutzt. Im 💪 Trainings-Dojo bei Tokio geht es schneller. Faustschläge: Katana mit X wegstecken, dann zuschlagen.</p>` +
    Object.keys(TRAIN).map(k => { const T0 = TRAIN[k], l = trLvl(k), x = (S.train && S.train[k]) || 0, lo = trNeed(l), hi = trNeed(l + 1), f = l >= TR_MAX ? 1 : (x - lo) / (hi - lo);
      return `<div class="scard"><div class="t">${T0[0]} ${T0[1]} <small>Stufe ${l}/${TR_MAX}</small></div><div class="kbpat"><i style="width:${Math.round(f * 100)}%;background:#ffd23f"></i></div><p>${esc(T0[2])}</p><p class="pnote">So trainierst du: ${esc(T0[3])}${l < TR_MAX ? ' · noch ' + Math.ceil(hi - x) + ' Punkte' : ' · ⭐ Maximal!'}</p></div>`; }).join('') +
    (GYM.pos ? '<div class="opts"><button class="opt" data-gym="1">📍 Zum Trainings-Dojo</button></div>' : '');
}
function renderAuras() {
  const own = S.auras || [], lv = trLvl('lauf');
  return phoneHead('✨ Auras') + `<p class="pnote">Eine Aura ist deine Erscheinung – du leuchtest und funkelst. (Online sehen andere Spieler sie noch nicht.) Mit jeder Aura bekommst du auch ihren Lauf-Streifen – der erscheint, sobald du richtig schnell rennen kannst.</p><h4>Wie stark leuchtet die Aura?</h4><div class="opts">${AURA_INT.map((q, i) => `<button class="opt ${(S.auraInt == null ? 2 : S.auraInt) === i ? 'on' : ''}" data-auraint="${i}">${q[0]}</button>`).join('')}</div><h4>Aura</h4>` +
    `<div class="scard"><div class="t">🚫 Keine Aura</div><button class="opt ${!S.aura ? 'on' : ''}" data-aura="">${!S.aura ? '✓ Ausgerüstet' : 'Ausrüsten'}</button></div>` +
    AURAS.map(a => { const has = own.includes(a.id), on = S.aura === a.id; return `<div class="scard"><div class="t"><span style="color:${a.c === 'rainbow' ? '#ff7ad9' : a.c}">●</span> ${esc(a.n)} <small>${has ? '' : '¥' + a.p.toLocaleString('de-DE')}</small></div><p>${esc(a.d)}</p><button class="opt ${on ? 'on' : ''}" data-aura="${a.id}">${on ? '✓ Ausgerüstet' : has ? 'Ausrüsten' : 'Kaufen'}</button></div>`; }).join('') +
    `<h4>Lauf-Streifen</h4><div class="scard"><p>${lv >= TRAIL_LV ? (S.aura ? '✅ Wenn du richtig schnell rennst (Shift), ziehst du einen Streifen in der Farbe deiner Aura hinter dir her.' : 'Du bist schnell genug – rüste eine Aura aus, dann bekommst du beim Rennen ihren Streifen.') : '🔒 Deine Aura bekommt einen Streifen beim Rennen, sobald du schnell genug bist: trainiere Laufen bis Stufe ' + TRAIL_LV + ' (jetzt: ' + lv + ').'}</p><button class="opt ${S.trailOff ? '' : 'on'}" data-trailtog="1">${S.trailOff ? 'Streifen aus' : 'Streifen an'}</button></div>`;
}
function wireTrain(b) {
  b.querySelectorAll('[data-aura]').forEach(x => x.onclick = () => { const id = x.dataset.aura, a = AURAS.find(q => q.id === id); S.auras = S.auras || [];
    if (a && !S.auras.includes(id)) { if (S.yen < a.p) { msg('Zu wenig Yen.'); return; } S.yen -= a.p; S.auras.push(id); sfx('buy'); msg('✨ Aura gekauft: ' + a.n, true); }
    S.aura = id || null; save(); renderPhone(); });
  b.querySelectorAll('[data-auraint]').forEach(x => x.onclick = () => { S.auraInt = +x.dataset.auraint; save(); renderPhone(); });
  b.querySelectorAll('[data-trailtog]').forEach(x => x.onclick = () => { S.trailOff = !S.trailOff; save(); renderPhone(); });
  b.querySelectorAll('[data-gym]').forEach(x => x.onclick = () => { if (P.veh) exitVehicle(); P.pos.set(GYM.pos.x, GYM.pos.y + .5, GYM.pos.z + 10); P.vel.set(0, 0, 0); closeUI(); msg('💪 Willkommen im Trainings-Dojo!'); });
}
/* ================= Flugzeug-, Boot- und Insel-Missionen ================= */
GANGS.pirat = () => hum({ outfit: 'uniform', top: '#3a2a1a', bottom: '#1a1a2a', acc1: '#c62f2f', shirt: '#f2f2f2', hair: pick(['long', 'messy']), hairC: '#1a1208' });
const ISL = id => ISLANDS.find(i => i.id === id);
function islandSpot(id, a, f, need = 1.5) { const i = ISL(id); if (!i) return null; for (let k = 0; k < 12; k++) { const aa = a + k * .55, r = i.r * f * (1 - k * .05), sp = freeSpot(i.x + Math.sin(aa) * r, i.z + Math.cos(aa) * r, 0, i.r * .4, need); if (sp && islandAt(sp.x, sp.z)) return new T.Vector3(sp.x, groundAt(sp.x, sp.z), sp.z); } return null; }
function islandHigh(id) { const i = ISL(id); let best = null; for (let k = 0; k < 60; k++) { const a = rand() * TAU, r = rand() * i.r * .7, x = i.x + Math.sin(a) * r, z = i.z + Math.cos(a) * r, h = heightAt(x, z); if (h > 2 && !overlapsCollider(x, z, 3, 3, 1) && (!best || h > best.y)) best = new T.Vector3(x, h, z); } return best; }
const waterOk = (x, z) => heightAt(x, z) < -2.5;
function msWaterRoute(sx, sz, n, step) {
  const pts = []; let x = sx, z = sz, dir = rand() * TAU;
  for (let i = 0; i < n; i++) { let ok = null;
    for (let k = 0; k < 40 && !ok; k++) { const a = dir + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * .25, nx = x + Math.sin(a) * step, nz = z + Math.cos(a) * step; let good = waterOk(nx, nz); for (let t = .1; good && t < 1; t += .1) good = waterOk(x + (nx - x) * t, z + (nz - z) * t); if (good) { ok = [nx, nz]; dir = a; } }
    if (!ok) break; x = ok[0]; z = ok[1]; pts.push(new T.Vector3(x, 0, z)); }
  return pts;
}
function msBuoy(p, col) { const b = new PB(); b.cyl(col, 0, .6, 0, .9, 1.6).cyl('#fff', 0, 1.6, 0, .6, .5).cyl('#333', 0, 3, 0, .08, 2.4).sph('#fff6a0', 0, 4.3, 0, .35); const m = b.mesh(); m.position.set(p.x, -.2, p.z); return msObj(m); }
function msSkyRing(col) { const r = new T.Mesh(new T.TorusGeometry(10, .55, 8, 40), new T.MeshBasicMaterial({ color: col })); return msObj(r); }
function msNeedSky(st, dt) { const v = P.veh; if (!v || v.type !== 'plane') { st.off = (st.off || 0) + dt; return st.off > 8 ? 'fail:Ohne Flugzeug geht diese Mission nicht.' : null; } st.off = 0; return null; }
function msNeedBoat(st, dt) { const v = P.veh; if (!v || !(CAR_KINDS[v.kind] && CAR_KINDS[v.kind].boat)) { st.off = (st.off || 0) + dt; msGoal('🚤 Zurück ins Boot! (' + Math.ceil(12 - st.off) + ' s)', v ? null : myRide && myRide.pos); return st.off > 12 ? 'fail:Ohne Boot geht diese Mission nicht.' : 'wait'; } st.off = 0; return null; }
function msGiveBoat() { if (P.veh && CAR_KINDS[P.veh.kind] && CAR_KINDS[P.veh.kind].boat) return true; if (P.veh) exitVehicle(); summonVehicle('boat'); if (!myRide || !CAR_KINDS[myRide.kind].boat) return false; enterVehicle(myRide); return true; }
const landed = (v, maxSp = 7) => v && v.pos.y - Math.max(0, heightAt(v.pos.x, v.pos.z)) < 3.5 && Math.abs(v.speed) < maxSp;
function harborPos(nm) { const h = harbors.find(q => q.name === 'Hafen ' + nm) || harbors[0]; if (!h) return null; const dx = h.x - h.front.x, dz = h.z - h.front.z, L = Math.hypot(dx, dz) || 1, x = h.front.x - dx / L * 3 + dz / L * 4, z = h.front.z - dz / L * 3 - dx / L * 4; return new T.Vector3(x, groundAt(x, z), z); }
Object.assign(CONTACTS, {
  aiko: { name: 'Pilotin Aiko', ic: '✈️', at: ['Tokio', 2.6, 210], cfg: () => hum({ f: 1, outfit: 'uniform', top: '#1f3a6a', bottom: '#1f3a6a', acc1: '#ffd23f', shirt: '#fff', hair: 'bob', hairC: '#3a2a1a' }), hi: 'Hi! Ich bin Aiko, Kunstfliegerin und Rettungspilotin. Am liebsten bin ich in der Luft!', perk: 'Flug-Taxi: Aiko gibt dir alle 3 Min einen Helikopter – direkt in der Luft.' },
  haru: { name: 'Kapitän Haru', ic: '⚓', at: ['Tokio', 4.2, 300], pos: () => harborPos('Tokio'), cfg: () => hum({ outfit: 'uniform', top: '#f2f2f2', bottom: '#1f2a4a', acc1: '#1f2a4a', shirt: '#f2f2f2', hair: 'buzz', hairC: '#d8d8d8', scale: 1.05 }), hi: 'Ahoi! Kapitän Haru hier. Das Meer ist voller Abenteuer – und voller Piraten!', perk: 'Kapitäns-Boot: Haru gibt dir alle 2 Min ein Speedboot am nächsten Wasser.' },
  rin: { name: 'Forscherin Rin', ic: '🔬', at: ['Tokio', 0, 0], pos: () => islandSpot('wueste', 1, .2, 3), cfg: () => hum({ f: 1, outfit: 'school', top: '#c8a86a', bottom: '#6a5a3a', acc1: '#3a7a3a', shirt: '#f2e6c8', hair: 'ponytail', hairC: '#c2541a' }), hi: 'Oh, Besuch auf meiner Insel! Ich erforsche die Inseln rund um Japan – hilfst du mir?', perk: 'Forscher-Bonus: alle 5 Min ¥400 für deine Entdeckungen.' }
});
MISSIONS.push(
  { id: 'kunstflug', giver: 'aiko', name: 'Die Kunstflug-Show', reward: 1900, desc: 'Aiko braucht eine zweite Pilotin oder einen zweiten Piloten für ihre Flugshow über Tokio! Flieg mit dem Kunstflugzeug durch alle 8 Ringe – Loopings erlaubt (X).',
    start(st) { if (P.veh) exitVehicle(); spawnSky('stunt', true); const c = placeBy.Tokio; st.pts = []; for (let i = 0; i < 8; i++) { const a = i / 8 * TAU, r = 260 + (i % 2) * 90; st.pts.push(new T.Vector3(c.x + Math.sin(a) * r, Math.max(0, heightAt(c.x + Math.sin(a) * r, c.z + Math.cos(a) * r)) + 55 + (i % 3) * 25, c.z + Math.cos(a) * r)); }
      st.i = 0; st.t = 150; st.ring = msSkyRing('#ff4fd8'); },
    tick(st, dt) { const f = msNeedSky(st, dt); if (f) return f; st.t -= dt; const tp = st.pts[st.i], nx = st.pts[(st.i + 1) % 8];
      st.ring.position.copy(tp); st.ring.rotation.y = Math.atan2(nx.x - tp.x, nx.z - tp.z); msGoal('🎪 Flieg durch Ring ' + (st.i + 1) + '/8 · ' + Math.ceil(st.t) + ' s', tp);
      if (P.veh && P.veh.pos.distanceTo(tp) < 12) { st.i++; sfx('ding'); particles.emit(tp, 40, '#ff4fd8', { speed: 8, size: 1.5, life: .6 }); if (st.i >= 8) { msg('✈️ Aiko: „Wahnsinn! Das Publikum tobt!“', true); return 'done'; } }
      if (st.t <= 0) return 'fail:Die Zeit ist um – die Show ist vorbei.'; } },
  { id: 'luftfracht', giver: 'aiko', req: 'kunstflug', name: 'Luftfracht zur Schneeinsel', reward: 2300, desc: 'Auf der ❄️ Schneeinsel ganz im Nordosten warten Forscher auf Vorräte. Flieg mit dem Propellerflugzeug hin und lande sicher auf der Insel.',
    start(st) { if (P.veh) exitVehicle(); spawnSky('prop', true); st.isl = ISL('schnee'); if (!st.isl) return 'abort'; st.dst = new T.Vector3(st.isl.x, Math.max(0, heightAt(st.isl.x, st.isl.z)), st.isl.z); },
    tick(st, dt) { const f = msNeedSky(st, dt); if (f) return f; const v = P.veh, d = d2(v.pos, st.dst);
      msGoal(d > st.isl.r * 1.2 ? '📦 Flieg zur ❄️ Schneeinsel · ' + (d / 1000).toFixed(1) + ' km' : '🛬 Lande auf der Schneeinsel (langsam werden, runtergehen)', st.dst);
      if (d < st.isl.r && landed(v, 12)) { msg('❄️ Die Forscher jubeln: „Endlich heiße Schokolade!“', true); return 'done'; } } },
  { id: 'bergrettung', giver: 'aiko', req: 'luftfracht', name: 'Rettung am Vulkan', reward: 2800, desc: 'Ein Wanderer sitzt auf der 🌋 Vulkaninsel fest – der Vulkan grummelt schon! Flieg mit dem Helikopter hin, lande bei ihm und bring ihn zum nächsten Flughafen.',
    start(st) { if (P.veh) exitVehicle(); spawnSky('heli', true); st.p = islandHigh('vulkan'); if (!st.p) return 'abort'; st.h = msPerson(randomNpcCfg(Math.random), st.p); const l = makeLabel('🆘', 1, { color: '#ff3b3b' }); l.position.y = 3.2; st.h.root.add(l); st.s = 0; st.w = 0; },
    tick(st, dt) { const f = msNeedSky(st, dt); if (f) return f; const v = P.veh;
      if (st.s === 0) { animH(st.h, dt, { speed: 0 }); if (rand() < .3) particles.emit(_v.set(st.p.x + (rand() - .5) * 30, st.p.y + 2, st.p.z + (rand() - .5) * 30), 2, '#ff5a1a', { speed: 2, size: 1.4, life: .8, up: 4 });
        const d = d2(v.pos, st.p); msGoal(d > 40 ? '🚁 Flieg zur 🌋 Vulkaninsel · ' + (d / 1000).toFixed(1) + ' km' : '🛬 Lande neben dem Wanderer' + (st.w > 0 ? ' … ' + Math.ceil(3 - st.w) + ' s' : ''), st.p);
        if (d < 25 && landed(v)) { st.w += dt; if (st.w >= 3) { st.h.root.visible = false; st.s = 1; msg('🧗 Wanderer: „Danke! Schnell weg hier!“', true); st.ap = airports.slice().sort((a, b) => d2(a, v.pos) - d2(b, v.pos))[0]; } } else st.w = 0; }
      else { const ap = st.ap, dst = new T.Vector3(ap.x, groundAt(ap.x, ap.z), ap.z), d = d2(v.pos, dst); msGoal('🏥 Bring ihn zum ' + (ap.name || 'Flughafen') + ' · ' + (d / 1000).toFixed(1) + ' km', dst); if (d < 120 && landed(v)) { msg('🚑 Der Wanderer ist in Sicherheit – du bist ein Held!', true); return 'done'; } } } },
  { id: 'bootrennen', giver: 'haru', name: 'Bootsrennen im Hafen', reward: 1800, desc: 'Haru veranstaltet ein Bootsrennen! Fahr mit dem Speedboot an allen 7 Bojen vorbei, bevor die Zeit abläuft.',
    start(st) { if (!msGiveBoat()) { msg('Geh an die Küste – hier ist kein Wasser für ein Boot.'); return 'abort'; } st.pts = msWaterRoute(P.veh.pos.x, P.veh.pos.z, 7, 110); if (st.pts.length < 4) { msg('Hier ist zu wenig Wasser für ein Rennen.'); return 'abort'; }
      st.b = st.pts.map((q, i) => msBuoy(q, i % 2 ? '#ff7a1a' : '#ffd23f')); st.i = 0; st.t = st.pts.length * 13 + 15; },
    tick(st, dt) { const f = msNeedBoat(st, dt); if (f) return f === 'wait' ? undefined : f; st.t -= dt; const tp = st.pts[st.i];
      msGoal('🚤 Boje ' + (st.i + 1) + '/' + st.pts.length + ' · ' + Math.ceil(st.t) + ' s', tp); st.b[st.i].rotation.y += dt * 3;
      if (d2(P.veh.pos, tp) < 13) { scene.remove(st.b[st.i]); st.i++; sfx('ding'); if (st.i >= st.pts.length) { msg('⚓ Haru: „Erster Platz! Du bist ein echter Seebär!“', true); return 'done'; } }
      if (st.t <= 0) return 'fail:Zu langsam – die anderen Boote waren schneller.'; } },
  { id: 'schatz', giver: 'haru', req: 'bootrennen', name: 'Der Schatz der Pirateninsel', reward: 3000, desc: 'Auf der 🏴‍☠️ Pirateninsel ist ein Schatz vergraben – aber die Piraten bewachen ihn! Fahr hin, grab an 3 Stellen und bring den Schatz zu Haru.',
    start(st) { st.isl = ISL('pirat'); if (!st.isl) return 'abort'; st.s = 0; st.spots = [0, 2.1, 4.2].map(a => islandSpot('pirat', a + rand(), .45)).filter(Boolean); if (st.spots.length < 3) return 'abort'; st.real = (rand() * 3) | 0; msGiveBoat(); },
    tick(st, dt) { const i = st.isl, ctr = new T.Vector3(i.x, 0, i.z);
      if (st.s === 0) { const d = d2(msMe(), ctr); msGoal('🏴‍☠️ Fahr zur Pirateninsel · ' + (d / 1000).toFixed(1) + ' km', ctr);
        if (d < i.r + 60) { st.mk = st.spots.map(q => glowItem('✖ Hier graben', '#ffd23f', q)); st.g = st.spots.map((q, k) => msThug('pirat', q.x + 5, groundAt(q.x + 5, q.z + 3), q.z + 3, { gun: k === 1, face: rand() * TAU, patrol: [[q.x - 6, q.z + 3], [q.x + 6, q.z + 3]] })); st.s = 1; msg('🏴‍☠️ Piraten bewachen die Insel – schleich dich ran oder kämpf!', true); } }
      else if (st.s === 1) { if (st.dig) { st.dig.t += dt; if (d2(P.pos, st.dig.q) > 2.5) { st.dig = null; msg('Graben abgebrochen.'); } else { if (rand() < .4) particles.emit(_v.copy(st.dig.q).setY(st.dig.q.y + .3), 2, '#c8a86a', { speed: 2, size: .7, life: .4, up: 2 });
            if (st.dig.t >= 2.5) { const k = st.spots.indexOf(st.dig.q); scene.remove(st.mk[k]); st.mk[k] = null; st.dig = null; if (k === st.real) { st.s = 2; sfx('coin'); msg('💰 SCHATZ GEFUNDEN! Jetzt schnell zurück zu Haru!', true); st.g.forEach(e => { e.alert = true; e.sus = 1; }); } else { sfx('hurt'); msg(pick(['🥾 Nur ein alter Stiefel …', '🦀 Nur eine Krabbe!'])); } } } }
        const left = st.spots.filter((q, k) => st.mk[k]); msGoal(st.dig ? '⛏ Graben … ' + Math.round(st.dig.t / 2.5 * 100) + ' %' : '⛏ Grab nach dem Schatz (E) · noch ' + left.length + ' Stellen', left[0]);
        MS.acts = st.dig || P.veh ? [] : st.spots.map((q, k) => st.mk[k] && { pos: q, r: 2.4, label: '⛏ Hier graben', act: () => { st.dig = { q, t: 0 }; } }).filter(Boolean); }
      else { MS.acts = []; const h = MS.cs.haru.pos, d = d2(msMe(), h); msGoal('💰 Bring den Schatz zu Kapitän Haru · ' + (d / 1000).toFixed(1) + ' km', h); if (d < 8) { msg('⚓ Haru: „Bei meinem Bart – echtes Piratengold!“', true); return 'done'; } } } },
  { id: 'schiffbruch', giver: 'haru', req: 'schatz', name: 'Schiffbruch bei der Palmeninsel', reward: 2600, desc: 'Ein Ausflugsboot ist bei der 🌴 Palmeninsel gesunken! 4 Leute treiben im Wasser. Fisch sie mit dem Boot auf und bring sie an den Strand der Insel.',
    start(st) { st.isl = ISL('palmen'); if (!st.isl) return 'abort'; const i = st.isl; st.ppl = [];
      for (let k = 0; k < 40 && st.ppl.length < 4; k++) { const a = rand() * TAU, r = i.r + 30 + rand() * 90, x = i.x + Math.sin(a) * r, z = i.z + Math.cos(a) * r; if (waterOk(x, z)) { const h = msPerson(randomNpcCfg(Math.random), new T.Vector3(x, -1.2, z)); const l = makeLabel('🆘', .9, { color: '#ff3b3b' }); l.position.y = 2.8; h.root.add(l); st.ppl.push({ h, p: new T.Vector3(x, 0, z), got: false }); } }
      if (st.ppl.length < 2) return 'abort'; st.beach = islandSpot('palmen', 0, .75) || new T.Vector3(i.x, 0, i.z); msGiveBoat(); },
    tick(st, dt) { const i = st.isl, left = st.ppl.filter(q => !q.got), n = st.ppl.length - left.length;
      st.ppl.forEach(q => { if (!q.got) { q.h.root.position.y = -1.2 + Math.sin(G.time * 2 + q.p.x) * .15; animH(q.h, dt, { swim: true, speed: 1 }); } });
      if (left.length) { const f = d2(msMe(), i) > i.r + 200 ? null : msNeedBoat(st, dt); if (f && f !== 'wait') return f; if (f === 'wait') return;
        const nr = left.sort((a, b) => d2(msMe(), a.p) - d2(msMe(), b.p))[0]; msGoal('🛟 Fisch die Schiffbrüchigen auf · ' + n + '/' + st.ppl.length + (d2(msMe(), i) > i.r + 200 ? ' · ' + (d2(msMe(), i) / 1000).toFixed(1) + ' km' : ''), nr.p);
        if (P.veh && d2(P.veh.pos, nr.p) < 7) { nr.got = true; nr.h.root.visible = false; sfx('ding'); msg('🛟 „Danke, danke!“ (' + (n + 1) + '/' + st.ppl.length + ')'); } }
      else { msGoal('🏖 Bring alle an den Strand der Palmeninsel', st.beach); if (d2(msMe(), st.beach) < 30) { msg('🌴 Alle sind gerettet und liegen in der Sonne!', true); return 'done'; } } } },
  { id: 'fossil', giver: 'rin', name: 'Fossilien in der Wüste', reward: 2200, desc: 'Auf der 🏜️ Wüsteninsel liegen Dinosaurier-Fossilien im Sand! Sammle alle 5 – aber Grabräuber wollen sie auch haben.',
    start(st) { st.f = [0, 1.3, 2.6, 3.9, 5.2].map(a => islandSpot('wueste', a, .55)).filter(Boolean).map(p => ({ p, m: null, got: false })); if (st.f.length < 3) return 'abort'; st.s = 0; st.isl = ISL('wueste'); },
    tick(st, dt) { const i = st.isl, ctr = new T.Vector3(i.x, 0, i.z);
      if (st.s === 0) { const d = d2(msMe(), ctr); msGoal('🏜️ Reise zur Wüsteninsel (Boot oder Flugzeug) · ' + (d / 1000).toFixed(1) + ' km', ctr); if (d < i.r + 80) { st.f.forEach(q => q.m = glowItem('🦴 Fossil', '#f2e6c8', q.p)); st.g = [0, 1, 2].map(k => { const q = st.f[k + 1].p; return msThug('pirat', q.x + 8, groundAt(q.x + 8, q.z), q.z, { hunt: k === 0, gun: k === 2 }); }); st.s = 1; msg('🔬 Rin: „Pass auf, die Grabräuber sind schon da!“', true); } return; }
      const left = st.f.filter(q => !q.got); left.forEach(q => { q.m.rotation.y += dt * 2; if (d2(msMe(), q.p) < 3.5) { q.got = true; scene.remove(q.m); sfx('ding'); msg('🦴 Fossil gefunden! (' + (st.f.length - left.length + 1) + '/' + st.f.length + ')'); } });
      if (left.length) msGoal('🦴 Sammle die Fossilien · ' + (st.f.length - left.length) + '/' + st.f.length, left.sort((a, b) => d2(msMe(), a.p) - d2(msMe(), b.p))[0].p);
      else { msGoal('🔬 Bring die Fossilien zu Forscherin Rin', MS.cs.rin.pos); if (d2(msMe(), MS.cs.rin.pos) < 6) { msg('🔬 Rin: „Ein echter Flugsaurier! Das kommt ins Museum!“', true); return 'done'; } } } },
  { id: 'lavaprobe', giver: 'rin', req: 'fossil', name: 'Lavaproben vom Vulkan', reward: 2700, desc: 'Rin braucht Lavagestein vom 🌋 Vulkan. Hol 3 Proben – aber in der Nähe der Lava wird es heiß! Du hast 90 Sekunden, sobald du auf der Insel bist.',
    start(st) { st.isl = ISL('vulkan'); if (!st.isl) return 'abort'; st.s = 0; st.l = [0, 2.1, 4.2].map(a => islandSpot('vulkan', a + rand(), .4)).filter(Boolean).map(p => ({ p, got: false })); if (st.l.length < 3) return 'abort'; },
    tick(st, dt) { const i = st.isl, ctr = new T.Vector3(i.x, 0, i.z);
      if (st.s === 0) { const d = d2(msMe(), ctr); msGoal('🌋 Reise zur Vulkaninsel · ' + (d / 1000).toFixed(1) + ' km', ctr); if (d < i.r + 20) { st.s = 1; st.t = 90; st.l.forEach(q => q.m = glowItem('🔥 Lavaprobe', '#ff5a1a', q.p)); msg('🌋 Es wird heiß – beeil dich!', true); } return; }
      if (st.s === 1) { st.t -= dt; if (rand() < .5) particles.emit(_v.set(i.x + (rand() - .5) * i.r, Math.max(0, heightAt(i.x, i.z)) + 3, i.z + (rand() - .5) * i.r), 2, '#ff5a1a', { speed: 2, size: 1.6, life: .8, up: 5 });
        const left = st.l.filter(q => !q.got); left.forEach(q => { q.m.rotation.y += dt * 2; if (d2(msMe(), q.p) < 3.5) { q.got = true; scene.remove(q.m); sfx('ding'); } });
        if (!left.length) { st.s = 2; msg('🔥 Alle Proben! Raus aus der Hitze!', true); return; }
        msGoal('🔥 Sammle Lavaproben · ' + (3 - left.length) + '/3 · 🌡 ' + Math.ceil(st.t) + ' s', left.sort((a, b) => d2(msMe(), a.p) - d2(msMe(), b.p))[0].p); if (st.t <= 0) return 'fail:Zu heiß – du musstest von der Insel fliehen.'; return; }
      msGoal('🔬 Bring die Proben zu Forscherin Rin', MS.cs.rin.pos); if (d2(msMe(), MS.cs.rin.pos) < 6) { msg('🔬 Rin: „Perfekt! Jetzt kann ich den nächsten Ausbruch vorhersagen.“', true); return 'done'; } } }
);
MISSIONS.forEach(m => { MBY[m.id] = m; });
/* ================= Rennstrecken-Insel „Kaiser-Ring“: Auto- und Motorradrennen gegen Bots und Mitspieler ================= */
function raceRibbon(R, o0, o1, y, colFn, filt) {
  const pos = [], cols = [], c = new T.Color();
  for (let i = 0; i < R.N; i++) { if (filt && !filt(i)) continue; const j = (i + 1) % R.N, P0 = R.pts[i], P1 = R.pts[j];
    const q = (p, ii, o) => [p.x + R.tz[ii] * o, Math.max(heightAt(p.x + R.tz[ii] * o, p.z - R.tx[ii] * o), 1.2) + y, p.z - R.tx[ii] * o];
    const a = q(P0, i, o0), b2 = q(P0, i, o1), cc = q(P1, j, o0), dd = q(P1, j, o1); pos.push(...a, ...cc, ...b2, ...b2, ...cc, ...dd);
    c.set(colFn(i)); for (let k = 0; k < 6; k++) cols.push(c.r, c.g, c.b); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new T.Float32BufferAttribute(cols, 3)); g.computeVertexNormals();
  const m = new T.Mesh(g, new T.MeshStandardMaterial({ vertexColors: true, roughness: .92, side: T.DoubleSide })); m.receiveShadow = true; scene.add(m); return m;
}
function buildRace(is, b, col) {
  const R = raceTrack(), W2 = R.W, corner = i => Math.abs(R.k[i]) > .012;
  raceRibbon(R, -W2, W2, .06, i => (i & 1) ? '#34343a' : '#37373d');
  raceRibbon(R, W2 - .45, W2 - .15, .075, () => '#f2f2f2'); raceRibbon(R, -W2 + .15, -W2 + .45, .075, () => '#f2f2f2');
  raceRibbon(R, W2, W2 + 1.5, .07, i => ((i >> 1) & 1) ? '#e02020' : '#f4f4f4', corner); raceRibbon(R, -W2 - 1.5, -W2, .07, i => ((i >> 1) & 1) ? '#e02020' : '#f4f4f4', corner);
  const P0 = R.pts[0], y0 = Math.max(heightAt(P0.x, P0.z), 1.2), ry0 = Math.atan2(R.tx[0], R.tz[0]), nx = R.tz[0], nz = -R.tx[0];
  for (let r = 0; r < 2; r++) for (let c = 0; c < 14; c++) { const o = -6.5 + c, f = r - .5; b.box((r + c) & 1 ? '#111' : '#f4f4f4', P0.x + nx * o + R.tx[0] * f, y0 + .085, P0.z + nz * o + R.tz[0] * f, 1, .02, 1, ry0); }
  // Startaufstellung (5 Plätze)
  RT.grid = [];
  for (let k = 0; k < 5; k++) { const back = 10 + k * 9, i = (R.N - Math.round(back / R.ds)) % R.N, o = k % 2 ? -3.2 : 3.2, p = R.pts[i], x = p.x + R.tz[i] * o, z = p.z - R.tx[i] * o, ry = Math.atan2(R.tx[i], R.tz[i]);
    RT.grid.push({ x, z, yaw: ry, s: -back }); b.box('#f4f4f4', x + R.tx[i] * 2.6, Math.max(heightAt(x, z), 1.2) + .085, z + R.tz[i] * 2.6, 3, .02, .3, ry); b.box('#f4f4f4', x + R.tx[i] * 1.5 + R.tz[i] * 1.4, Math.max(heightAt(x, z), 1.2) + .085, z + R.tx[i] * -1.4 + R.tz[i] * 1.5, .25, .02, 2.2, ry); }
  // Start-Ampel über der Ziellinie
  const gi = Math.round(3 / R.ds), gp = R.pts[gi], gy = Math.max(heightAt(gp.x, gp.z), 1.2);
  for (const s2 of [1, -1]) { b.box('#3a3a40', gp.x + nx * 9.8 * s2, gy + 3.8, gp.z + nz * 9.8 * s2, .5, 7.6, .5); col(gp.x + nx * 9.8 * s2, gp.z + nz * 9.8 * s2, .4, .4, gy + 7.6); }
  b.box('#26262c', gp.x, gy + 7.4, gp.z, 20.2, 1.1, .7, ry0).box('#ffd23f', gp.x, gy + 8.1, gp.z, 20.2, .25, .72, ry0);
  RT.lights = [];
  for (let i = 0; i < 5; i++) { const o = (i - 2) * 1.5, m = new T.Mesh(new T.SphereGeometry(.38, 12, 8), new T.MeshBasicMaterial({ color: '#2a0606' })); m.position.set(gp.x + nx * o - R.tx[0] * .4, gy + 7.4, gp.z + nz * o - R.tz[0] * .4); scene.add(m); RT.lights.push(m); }
  { const lb = makeLabel('🏁 KAISER-RING', 1.6, { color: '#fff', bg: 'rgba(198,47,47,.92)', stroke: null }); lb.position.set(gp.x, gy + 9.4, gp.z); scene.add(lb); }
  // Boxengebäude (innen an der Start-Ziel-Geraden) – die Gerade liegt fast parallel zur x-Achse
  const zs = P0.z, inner = Math.sign(is.z - zs) || -1, bx = P0.x + 22, bz = zs + inner * 27, h0 = Math.max(heightAt(bx, bz), 1.2);
  b.box('#f2f2f2', bx, h0 + 3.5, bz, 64, 7, 11).box('#1a2a3a', bx, h0 + 5.3, bz - inner * 5.55, 63, 1.6, .1).box('#c62f2f', bx, h0 + 7.2, bz, 64.4, .5, 11.4).box('#2a2a30', bx, h0 + .03, zs + inner * 15.5, 70, .06, 6);
  for (let i = 0; i < 8; i++) b.box('#2a2a30', bx - 28 + i * 8, h0 + 1.8, bz - inner * 5.55, 6.2, 3.4, .12).box('#ffd23f', bx - 28 + i * 8, h0 + 3.75, bz - inner * 5.57, 1.4, .4, .05);
  col(bx, bz, 32, 5.5, h0 + 7.4);
  { const lb = makeLabel('🔧 BOXENGASSE', 1.1, { color: '#fff', bg: 'rgba(31,31,40,.9)', stroke: null }); lb.position.set(bx, h0 + 8.6, bz - inner * 5.6); scene.add(lb); }
  RT.desk = new T.Vector3(bx - 36, h0, zs + inner * 17); b.box('#c62f2f', RT.desk.x, h0 + .6, RT.desk.z + inner * 1.6, 3, 1.2, 1).box('#f2f2f2', RT.desk.x, h0 + 1.25, RT.desk.z + inner * 1.6, 3.2, .1, 1.2).box('#3a3a40', RT.desk.x, h0 + 2.5, RT.desk.z + inner * 2.1, .2, 2.4, .2);
  col(RT.desk.x, RT.desk.z + inner * 1.6, 1.5, .5, h0 + 1.3);
  { const lb = makeLabel('🏁 Rennleitung', 1, { color: '#fff', bg: 'rgba(198,47,47,.92)', stroke: null }); lb.position.set(RT.desk.x, h0 + 4, RT.desk.z + inner * 2); scene.add(lb); }
  // Ausstellungsfahrzeuge vor den Boxen
  RT.show = []; ['formel', 'proto', 'rgt', 'rmoto', 'rsuper', 'rcross'].forEach((k, i) => { const m = makeCar(k, RACE_COL[i]); m.position.set(bx - 22 + i * 8.4, h0, bz - inner * 8.2); m.rotation.y = Math.PI / 2 * (inner > 0 ? -1 : 1) + Math.PI; RT.show.push(m); });
  // Tribünen außen an der Geraden
  const R2 = mulberry(777), outer = -inner, crowd = ['#c62f2f', '#3d8bff', '#ffd23f', '#f2f2f2', '#2fbf6b', '#ff7a1a', '#a24bff', '#111'];
  for (const cx of [P0.x - 45, P0.x + 2, P0.x + 49]) {
    const z0 = zs + outer * 14, hh = Math.max(heightAt(cx, z0), 1.2);
    for (let j = 0; j < 6; j++) { const z = z0 + outer * (j * 1.8 + .9); b.box(j & 1 ? '#8a8e96' : '#9aa0a8', cx, hh + j * .8 + .4, z, 40, .8 + j * 1.6, 1.8);
      for (let q = 0; q < 20; q++) if (R2() < .8) b.box(crowd[(R2() * crowd.length) | 0], cx - 19 + q * 2 + R2() * .6, hh + j * .8 + 1.15, z, .5, .7, .4); }
    b.box('#c62f2f', cx, hh + 9, z0 + outer * 5.5, 41, .3, 12).box('#3a3a40', cx - 19.5, hh + 4.5, z0 + outer * 11, .3, 9, .3).box('#3a3a40', cx + 19.5, hh + 4.5, z0 + outer * 11, .3, 9, .3);
    col(cx, z0 + outer * 5.5, 20, 5.6, hh + 9);
  }
  // Werbetafeln und Reifenstapel außen an den schärfsten Kurven
  const keep = [{ x: bx, z: bz, r: 38 }, { x: RT.desk.x, z: RT.desk.z, r: 8 }, { x: bx + 5, z: bz + inner * 22, r: 14 }, ...[P0.x - 45, P0.x + 2, P0.x + 49].map(cx => ({ x: cx, z: zs + outer * 20, r: 24 }))];
  const ads = ['RAMEN TURBO', 'NEO-TOKIO ENERGY', 'SAMURAI-ÖL', 'JAPAN EMPIRE', 'KITSUNE REIFEN', 'SAKURA COLA'], used = [];
  for (let n = 0; n < 6; n++) { let best = -1, bk = 0; for (let i = 0; i < R.N; i++) if (Math.abs(R.k[i]) > bk && used.every(u => Math.min(Math.abs(u - i), R.N - Math.abs(u - i)) > 60)) { bk = Math.abs(R.k[i]); best = i; } if (best < 0) break; used.push(best);
    const sg = -Math.sign(R.k[best]) || 1, p = R.pts[best], o = 17 * sg, x = p.x + R.tz[best] * o, z = p.z - R.tx[best] * o;
    if (R.pts.some(q => Math.hypot(q.x - x, q.z - z) < 13)) continue; const hh = Math.max(heightAt(x, z), 1.2), ry = Math.atan2(R.tx[best], R.tz[best]);
    b.box('#f2f2f2', x, hh + 2.2, z, 10, 2.6, .3, ry).box('#3a3a40', x, hh + .45, z, 10.2, .9, .4, ry);
    const lb = makeLabel(ads[n], .9, { color: '#111', bg: 'rgba(255,255,255,.0)', stroke: null }); lb.position.set(x, hh + 2.3, z); scene.add(lb);
    for (let t = -2; t <= 2; t++) { const tx2 = x - R.tz[best] * sg * 5.5 + R.tx[best] * t * 2.4, tz2 = z + R.tx[best] * sg * 5.5 + R.tz[best] * t * 2.4; if (R.pts.some(q => Math.hypot(q.x - tx2, q.z - tz2) < 11)) continue; for (let l = 0; l < 3; l++) b.cyl(l & 1 ? '#f2f2f2' : '#151517', tx2, hh + .22 + l * .44, tz2, .55, .42); col(tx2, tz2, .6, .6, hh + 1.3); }
    col(x, z, 2.2, 2.2, hh + 3.5); keep.push({ x, z, r: 9 });
  }
  // Gestaltung: Kirschblütenbäume, kleine japanische Häuser, Steinlaternen und ein Torii
  const free = (x, z, r) => Math.hypot(x - is.x, z - is.z) < is.r * .88 && R.pts.every(q => Math.hypot(q.x - x, q.z - z) > R.W + 4 + r) && keep.every(k => Math.hypot(k.x - x, k.z - z) > k.r + r);
  const RD = mulberry(4242), roofs = ['#b02a20', '#2a2a34', '#3a4a6a', '#6a2a1a'];
  for (let n = 0, tries = 0; n < 7 && tries < 400; tries++) { const a = RD() * TAU, rr = is.r * (.2 + RD() * .65), x = is.x + Math.sin(a) * rr, z = is.z + Math.cos(a) * rr; if (!free(x, z, 7)) continue;
    const hh = Math.max(heightAt(x, z), 1.2), w = 6 + RD() * 2, d = 5 + RD() * 1.5, rf = roofs[n % 4];
    b.box('#f2eee6', x, hh + 1.5, z, w, 3, d).box('#5a3d33', x, hh + .15, z, w + .4, .3, d + .4).box('#3a2a1a', x, hh + 1.1, z + d / 2 + .02, 1.2, 2.2, .06).box('#9fd4ff', x - w / 3, hh + 1.8, z + d / 2 + .02, 1, .8, .06).box('#9fd4ff', x + w / 3, hh + 1.8, z + d / 2 + .02, 1, .8, .06)
     .pyr(rf, x, hh + 3, z, w + 1.6, 2.4, d + 1.6).box(rf, x, hh + 5.3, z, w * .6, .2, .3);
    col(x, z, w / 2 + .1, d / 2 + .1, hh + 3.2); keep.push({ x, z, r: 8 }); n++;
    for (const s2 of [-1, 1]) { const lx = x + s2 * (w / 2 + 1.6), lz = z + d / 2 + 1.5; b.box('#9a9690', lx, hh + .5, lz, .5, 1, .5).box('#ffe9a8', lx, hh + 1.15, lz, .7, .4, .7).pyr('#8a8680', lx, hh + 1.5, lz, 1, .5, 1); } }
  for (let n = 0, tries = 0; n < 60 && tries < 900; tries++) { const a = RD() * TAU, rr = is.r * (.1 + RD() * .78), x = is.x + Math.sin(a) * rr, z = is.z + Math.cos(a) * rr; if (!free(x, z, 2.5)) continue;
    const hh = Math.max(heightAt(x, z), 1.2), sc = .9 + RD() * .5; b.cyl('#5a3d33', x, hh + 1.3 * sc, z, .22 * sc, 2.6 * sc).sph(RD() < .5 ? '#f4b6cc' : '#f9cddb', x, hh + 3.8 * sc, z, 2 * sc, 1.6 * sc, 2 * sc, GEO.ico).sph('#fde3ec', x + .8 * sc, hh + 4.4 * sc, z - .4 * sc, 1.3 * sc, 1.1 * sc, 1.3 * sc, GEO.ico);
    col(x, z, .3, .3, hh + 2.6 * sc); keep.push({ x, z, r: 3 }); n++; }
  for (let tries = 0; tries < 200; tries++) { const a = RD() * TAU, rr = is.r * (.3 + RD() * .4), x = is.x + Math.sin(a) * rr, z = is.z + Math.cos(a) * rr; if (!free(x, z, 5)) continue; const hh = Math.max(heightAt(x, z), 1.2);
    for (const s2 of [-1, 1]) b.cyl('#d22c1c', x + s2 * 2.6, hh + 3, z, .32, 6); b.box('#1a1a1a', x, hh + 6.2, z, 7.8, .5, .7).box('#d22c1c', x, hh + 5.2, z, 6.6, .35, .5); col(x - 2.6, z, .35, .35, hh + 6); col(x + 2.6, z, .35, .35, hh + 6); break; }
  // Insel-Flughafen hinter den Boxen
  const hx = bx, hz = bz + inner * 22, hy = Math.max(heightAt(hx, hz), 1.2);
  b.cyl('#4a4a50', hx, hy + .1, hz, 6, .3).cyl('#f2f2f2', hx, hy + .27, hz, 4.5, .05).cyl('#4a4a50', hx, hy + .29, hz, 4.1, .05).box('#f2f2f2', hx, hy + .31, hz, 2.2, .04, .5).box('#f2f2f2', hx - 1.1, hy + .31, hz, .5, .04, 3).box('#f2f2f2', hx + 1.1, hy + .31, hz, .5, .04, 3);
  b.box('#f6f4ef', hx + 10, hy + 1.2, hz, 3.4, 2.4, 2).box('#1f6fd0', hx + 10, hy + 2.55, hz, 3.8, .3, 2.4); col(hx + 10, hz, 1.7, 1, hy + 2.6);
  islPorts.push({ is, name: 'Insel-Flughafen Rennstrecken-Insel', pos: new T.Vector3(hx + 7.5, hy, hz) });
  return { lab: { x: is.x, z: is.z, h: Math.max(heightAt(is.x, is.z), 1.2) }, ch: { x: bx - 40, z: bz + inner * 6, h: Math.max(heightAt(bx - 40, bz + inner * 6), 1.2) } };
}
const RACE_COL = ['#c62f2f', '#1f4e9c', '#2fbf6b', '#ff7a1a', '#ffd23f', '#a24bff'];
const RACE_KINDS = { car: ['formel', 'proto', 'rgt'], bike: ['rmoto', 'rsuper', 'rcross'] };
const RACE_LVL = [{ n: '🟢 Anfänger', f: .8, pay: 1200 }, { n: '🟠 Profi', f: .9, pay: 2500 }, { n: '🔴 Weltmeister', f: 1, pay: 4500 }];
const RACE_PLACE = [1, .55, .35, .2, .1];
const RC = { on: false, lob: new Map(), guest: null };
function raceCfg() { return S.race || (S.race = { cls: 'car', veh: 0, lvl: 0, laps: 3, bots: 4, best: {} }); }
const fmtT = t => t == null || !isFinite(t) ? '–' : Math.floor(t / 60) + ':' + (t % 60).toFixed(1).padStart(4, '0');
// Bots: vorausberechnete Fahrt (gleich auf allen Geräten bei gleichem Startwert)
function botPlan(seed, slot, lvl, laps, cls) {
  const R = RT, rr = mulberry(seed * 7 + slot * 131), f = RACE_LVL[lvl].f * (.97 + rr() * .05), vmax = (cls === 'bike' ? 92 : 100) * f, grip = f * (cls === 'bike' ? 1.12 : 1), acc = 40 * f;
  const out = [], dt = .05, end = laps * R.L + 25; let s = RT.grid[slot].s, v = 0, t = 0, fin = null;
  while (t < 900) { const i = ((Math.floor(((s % R.L) + R.L) % R.L / R.ds)) % R.N + R.N) % R.N, tgt = Math.min(vmax, R.vlim[i] * grip);
    v = v < tgt ? Math.min(tgt, v + acc * dt) : Math.max(tgt, v - 30 * dt); s += v * dt; t += dt; out.push(s);
    if (fin == null && s >= laps * R.L) fin = t; if (s > end) break; }
  return { s: out, fin, s0: RT.grid[slot].s, lane: (rr() - .5) * 4 };
}
function botAt(b, t) { if (t <= 0) return b.s0; const k = t / .05, i = Math.floor(k); if (i >= b.s.length - 1) return b.s[b.s.length - 1]; return b.s[i] + (b.s[i + 1] - b.s[i]) * (k - i); }
function trackPose(s, lane) { const R = RT, u = ((s % R.L) + R.L) % R.L, f = u / R.ds, i = Math.floor(f) % R.N, j = (i + 1) % R.N, w = f - Math.floor(f), p = R.pts[i], q = R.pts[j];
  const tx = R.tx[i] + (R.tx[j] - R.tx[i]) * w, tz = R.tz[i] + (R.tz[j] - R.tz[i]) * w, x = p.x + (q.x - p.x) * w + tz * lane, z = p.z + (q.z - p.z) * w - tx * lane; return { x, z, y: Math.max(heightAt(x, z), 1.2), yaw: Math.atan2(tx, tz) }; }
function nearestIdx(x, z, hint) {
  const R = RT; let best = hint, bd = 1e18;
  const scan = (a, b2) => { for (let k = a; k <= b2; k++) { const i = ((k % R.N) + R.N) % R.N, dx = R.pts[i].x - x, dz = R.pts[i].z - z, dd = dx * dx + dz * dz; if (dd < bd) { bd = dd; best = i; } } };
  if (hint != null) scan(hint - 30, hint + 30); if (hint == null || bd > 30 * 30) scan(0, R.N - 1);
  return { i: best, dist: Math.sqrt(bd) };
}
function botRider(mesh, seed) { const h = buildHumanoid(randomNpcCfg(mulberry(seed))); h.root.position.set(0, .35, -.15); h.hL.rotation.x = h.hR.rotation.x = -1.35; h.kL.rotation.x = h.kR.rotation.x = 1.6; h.sL.rotation.x = h.sR.rotation.x = -1.3; h.body.rotation.x = .6;
  const hel = new T.Mesh(new T.SphereGeometry(.2, 10, 8), new T.MeshStandardMaterial({ color: '#f2f2f2', roughness: .3 })); hel.position.set(0, 1.55, .25); h.root.add(hel); mesh.add(h.root); }
/* ----- Menü an der Rennleitung ----- */
function raceInteract(consider) {
  if (!RT.desk) return;
  if (RC.on) return;
  if (Math.abs(RT.desk.x - P.pos.x) < 9 && Math.abs(RT.desk.z - P.pos.z) < 9) consider(RT.desk, 4, RC.guest ? '⏳ Warte auf den Start …' : '🏁 Rennen fahren', () => RC.guest ? msg('⏳ ' + RC.guest.name + ' startet gleich das Rennen …') : openRaceMenu());
}
function raceHumans() { return [...RC.lob.values()].filter(m => m.st === 'acc'); }
function openRaceMenu() {
  const c = raceCfg(), hum2 = raceHumans(), maxBots = 4 - hum2.length; c.bots = Math.min(c.bots, maxBots); const kinds = RACE_KINDS[c.cls];
  const net = NET.ws && NET.ws.readyState === 1, list = net ? [...others.values()] : [];
  const btn = (attr, v, cur, txt) => `<button class="opt ${String(v) === String(cur) ? 'on' : ''}" ${attr}="${v}">${txt}</button>`;
  $('liftT').textContent = '🏁 Kaiser-Ring – Rennleitung';
  $('liftB').innerHTML = `<p class="pnote">Fahr ${c.laps} Runden gegen Bots oder Freunde – bis zu 5 Fahrer. Platz 1 bekommt das meiste Geld!</p>
   <div class="sub2">Rennart</div><div class="opts">${btn('data-rcls', 'car', c.cls, '🏎 Autorennen')}${btn('data-rcls', 'bike', c.cls, '🏍 Motorradrennen')}</div>
   <div class="sub2">Fahrzeug <small>(alle sind gleich schnell)</small></div><div class="opts">${kinds.map((k, i) => btn('data-rveh', i, c.veh, VEH[k].icon + ' ' + VEH[k].name)).join('')}</div>
   <div class="sub2">Schwierigkeit</div><div class="opts">${RACE_LVL.map((l, i) => btn('data-rlvl', i, c.lvl, l.n + ' · 1. Platz ¥' + l.pay.toLocaleString('de-DE'))).join('')}</div>
   <div class="sub2">Runden</div><div class="opts">${[1, 2, 3, 5].map(n => btn('data-rlaps', n, c.laps, n + ' Runde' + (n > 1 ? 'n' : ''))).join('')}</div>
   <div class="sub2">Bots</div><div class="opts">${[0, 1, 2, 3, 4].filter(n => n <= maxBots).map(n => btn('data-rbots', n, c.bots, n ? n + ' 🤖' : 'Keine')).join('')}</div>
   <div class="sub2">Freunde einladen (online) · ${hum2.length}/4 dabei</div>
   ${!net ? '<p class="pnote">Geh online (Hauptmenü → Online spielen), um andere Spieler einzuladen.</p>' : !list.length ? '<p class="pnote">Gerade ist niemand anderes online.</p>' :
     `<div class="opts">${list.map(o => { const m = RC.lob.get(o.id), st = m ? m.st : ''; return `<button class="opt ${st === 'acc' ? 'on' : ''}" data-rinv="${o.id}" ${st === 'acc' || st === 'wait' || (hum2.length >= 4 && st !== 'acc') ? 'disabled' : ''}>${esc(o.name)} ${st === 'acc' ? '✅ dabei' : st === 'wait' ? '⏳ eingeladen' : st === 'no' ? '❌ (nochmal?)' : '✉️ Einladen'}</button>`; }).join('')}</div>`}
   <p class="pnote">Bestzeit ${c.cls === 'car' ? 'Auto' : 'Motorrad'}: <b>${fmtT((c.best || {})[c.cls])}</b> pro Runde</p>
   <button class="buy" id="rcGo">🏁 Rennen starten · ${1 + hum2.length + c.bots} Fahrer</button>`;
  const B = $('liftB'), re = () => { save(); openRaceMenu(); };
  B.querySelectorAll('[data-rcls]').forEach(x => x.onclick = () => { if (c.cls !== x.dataset.rcls && hum2.length) { msg('Die Rennart ändert sich auch für deine eingeladenen Freunde.'); } c.cls = x.dataset.rcls; c.veh = 0; re(); });
  B.querySelectorAll('[data-rveh]').forEach(x => x.onclick = () => { c.veh = +x.dataset.rveh; re(); });
  B.querySelectorAll('[data-rlvl]').forEach(x => x.onclick = () => { c.lvl = +x.dataset.rlvl; re(); });
  B.querySelectorAll('[data-rlaps]').forEach(x => x.onclick = () => { c.laps = +x.dataset.rlaps; re(); });
  B.querySelectorAll('[data-rbots]').forEach(x => x.onclick = () => { c.bots = +x.dataset.rbots; re(); });
  B.querySelectorAll('[data-rinv]').forEach(x => x.onclick = () => { const id = +x.dataset.rinv, o = others.get(id); if (!o) return; RC.lob.set(id, { id, name: o.name, st: 'wait', veh: 0 }); netSend({ t: 'rc', to: id, d: { k: 'inv', cls: c.cls === 'bike' ? 1 : 0, lvl: c.lvl, laps: c.laps } }); msg('✉️ Einladung an ' + o.name + ' gesendet'); openRaceMenu(); });
  $('rcGo').onclick = () => { closeUI(); raceHostStart(); };
  if (G.ui !== 'lift') openUI('lift');
}
function raceHostStart() {
  const c = raceCfg(), hum2 = raceHumans().filter(m => others.has(m.id)).slice(0, 4), ids = [NET.id || 0, ...hum2.map(m => m.id)], seed = (Math.random() * 1e6) | 0, n = Math.min(c.bots, 5 - ids.length);
  for (const m of RC.lob.values()) if (m.st === 'wait') netSend({ t: 'rc', to: m.id, d: { k: 'x' } });
  hum2.forEach((m, i) => { const d = { k: 'go', slot: i + 1, n, seed, laps: c.laps, lvl: c.lvl, cls: c.cls === 'bike' ? 1 : 0 }; ids.forEach((id, j) => d['m' + j] = id); netSend({ t: 'rc', to: m.id, d }); });
  RC.lob.clear(); raceStart({ slot: 0, ids, n, seed, laps: c.laps, lvl: c.lvl, cls: c.cls, veh: c.veh });
}
function raceStart(o) {
  const R = raceTrack(); if (!R || !RT.grid) return;
  if (MS.cur) msEnd('Du fährst jetzt ein Rennen.');
  if (P.veh) exitVehicle(); P.board = P.alight = null;
  const kinds = RACE_KINDS[o.cls], g = RT.grid[o.slot], kind = kinds[o.veh % 3], m = makeCar(kind, RACE_COL[o.slot]);
  const v = { kind, mesh: m, ai: false, parked: true, own: false, pos: new T.Vector3(g.x, Math.max(heightAt(g.x, g.z), 1.2), g.z), yaw: g.yaw, pitch: 0, roll: 0, type: 'car', speed: 0, race: true };
  m.position.copy(v.pos); m.rotation.y = g.yaw; cars.push(v); P.pos.copy(v.pos); enterVehicle(v); P.board = P.alight = null; C.yaw = g.yaw;
  const bots = [];
  for (let k = 0; k < o.n; k++) { const slot = o.ids.length + k, bk = kinds[(o.seed + k) % 3], bm = makeCar(bk, RACE_COL[slot % 6]); if (o.cls === 'bike') botRider(bm, o.seed + k); const pl = botPlan(o.seed, slot, o.lvl, o.laps, o.cls); bots.push(Object.assign(pl, { mesh: bm, name: '🤖 ' + pick(['Kaito', 'Ren', 'Sora', 'Mei', 'Haruto', 'Yuki', 'Riku', 'Aoi']) + ' ' + (k + 1), lane0: slot % 2 ? -3.2 : 3.2, ph: k * 1.7 })); }
  const peers = new Map(); o.ids.forEach((id, j) => { if (j !== o.slot && id) { const ot = others.get(id); peers.set(id, { name: ot ? ot.name : RC.guest && RC.guest.host === id ? RC.guest.name : 'Spieler', p: RT.grid[j].s, fin: null, left: false }); } });
  Object.assign(RC, { on: true, guest: null, o, veh: v, bots, peers, t: -6, lap: -1, idx: R.N - 5, cp: false, back: false, lapT0: 0, laps: [], fin: null, off: 0, sendT: 0, done: false, prog: g.s });
  $('raceHud').classList.remove('hide'); msg('🏁 Gleich geht’s los! Warte auf die Ampel …', true);
}
function raceProg() { return RC.lap < 0 ? RT.d[RC.idx] - (RC.idx > RT.N / 2 ? RT.L : 0) : RC.lap * RT.L + RT.d[RC.idx]; }
function raceTick(dt) {
  if (!RC.on) { if (RC.guest && RT.is && d2(P.pos, RT.is) > RT.is.r + 200) { netSend({ t: 'rc', to: RC.guest.host, d: { k: 'no' } }); RC.guest = null; msg('Du hast die Rennstrecken-Insel verlassen – Einladung abgesagt.'); } if (RC.guest) $('raceHud').classList.remove('hide'), $('raceHud').innerHTML = '⏳ Warte auf den Start von <b>' + esc(RC.guest.name) + '</b> …'; else if (!$('raceHud').classList.contains('hide') && !RC.on) $('raceHud').classList.add('hide'); return; }
  const R = RT, v = RC.veh; RC.t += dt; const t = RC.t;
  // Ampel
  RT.lights.forEach((l, i) => l.material.color.set(t < 0 && t >= -5 + i ? '#ff1a1a' : t >= 0 && t < 1.2 ? '#22ff55' : '#2a0606'));
  if (t < 0) { const g = RT.grid[RC.o.slot]; if (P.veh === v) { v.pos.set(g.x, Math.max(heightAt(g.x, g.z), 1.2), g.z); v.yaw = g.yaw; v.speed = 0; v.mesh.position.copy(v.pos); v.mesh.rotation.set(0, g.yaw, 0); P.pos.copy(v.pos); }
    const sec = Math.floor(t); if (sec !== RC.lastSec) { RC.lastSec = sec; if (sec >= -5 && sec < 0) sfx('beep'); } }
  else if (!RC.goSaid) { RC.goSaid = true; sfx('ding'); msg('🟢 LOS!!!', true); RC.lapT0 = 0; }
  // Bots bewegen
  for (const b of RC.bots) { const s = botAt(b, t), lane = (t > 3 ? b.lane0 * Math.max(0, 1 - (t - 3) / 6) : b.lane0) + Math.sin(t * .4 + b.ph) * 1.6, p = trackPose(s, lane), p2 = trackPose(s + 2, lane);
    b.mesh.position.set(p.x, p.y, p.z); b.mesh.rotation.set(0, Math.atan2(p2.x - p.x, p2.z - p.z), 0); b.cur = s; const sp = (botAt(b, t + .05) - s) / .05; for (const w of b.mesh.userData.wheels || []) w.w.rotation.x += sp * dt / .36 * w.s;
    if (P.veh === v && Math.hypot(p.x - v.pos.x, p.z - v.pos.z) < 3) { const a = Math.atan2(v.pos.x - p.x, v.pos.z - p.z); v.pos.x += Math.sin(a) * .5; v.pos.z += Math.cos(a) * .5; if (Math.abs(v.speed) > 15) { v.speed *= .8; C.shake = .2; sfx('thud'); } } }
  if (RC.done) { raceHud(); return; }
  // Fortschritt des Spielers
  if (P.veh !== v) { RC.off += dt; if (RC.off > 6) { raceEnd(true, 'Du bist ausgestiegen.'); return; } } else RC.off = 0;
  const ni = nearestIdx(v.pos.x, v.pos.z, RC.idx), oi = RC.idx; RC.idx = ni.i;
  if (ni.dist > R.W + 2 && Math.abs(v.speed) > 22) v.speed *= (1 - 1.4 * dt);
  if (ni.dist > 60) { RC.off2 = (RC.off2 || 0) + dt; if (RC.off2 > 8) { raceEnd(true, 'Du bist zu weit von der Strecke weg.'); return; } } else RC.off2 = 0;
  if (Math.abs(RC.idx - R.N / 2) < 50) RC.cp = true;
  if (oi > R.N * .8 && RC.idx < R.N * .2) { // Ziellinie vorwärts überquert
    if (RC.back) RC.back = false; else if (RC.lap < 0) { RC.lap = 0; RC.cp = false; } else if (RC.cp && t > 0) { const lt = t - RC.lapT0; RC.laps.push(lt); RC.lapT0 = t; RC.lap++; RC.cp = false; sfx('ding');
      const c = raceCfg(); c.best = c.best || {}; if (!c.best[RC.o.cls] || lt < c.best[RC.o.cls]) { c.best[RC.o.cls] = lt; msg('⏱ Neue Bestzeit: ' + fmtT(lt) + '!', true); }
      if (RC.lap >= RC.o.laps) { raceEnd(false); return; } msg('🏁 Runde ' + (RC.lap + 1) + '/' + RC.o.laps + (RC.lap + 1 === RC.o.laps ? ' – LETZTE RUNDE!' : '') + ' · ' + fmtT(lt), true); } }
  else if (oi < R.N * .2 && RC.idx > R.N * .8) RC.back = true;
  RC.prog = raceProg();
  if ((RC.sendT -= dt) <= 0) { RC.sendT = .4; for (const id of RC.peers.keys()) netSend({ t: 'rc', to: id, d: { k: 'pr', p: Math.round(RC.prog) } }); }
  raceHud();
}
function raceOrder() {
  const L = RT.L * RC.o.laps, me = { name: '⭐ Du', p: RC.fin != null ? L + 1e5 - RC.fin : RC.prog, me: true, fin: RC.fin };
  const list = [me].concat(RC.bots.map(b => ({ name: b.name, p: b.fin != null && RC.t >= b.fin ? L + 1e5 - b.fin : b.cur || b.s0, fin: b.fin != null && RC.t >= b.fin ? b.fin : null })),
    [...RC.peers.values()].map(q => ({ name: '🌐 ' + q.name, p: q.left ? -1e9 : q.fin != null ? L + 1e5 - q.fin : q.p, fin: q.fin, left: q.left })));
  return list.sort((a, b) => b.p - a.p);
}
function raceHud() {
  const ord = raceOrder(), me = ord.findIndex(q => q.me) + 1, t = RC.t, el = $('raceHud');
  el.innerHTML = t < 0 ? `<div class="rhbig">${t < -5 ? '🏁 Bereit machen …' : '🔴'.repeat(Math.min(5, Math.floor(t + 6)))}</div>` :
    `<div class="rhtop"><b>Runde ${Math.max(1, Math.min(RC.o.laps, RC.lap + 1))}/${RC.o.laps}</b> · <b>Platz ${me}/${ord.length}</b> · ⏱ ${fmtT(t)}</div><div class="rhlist">${ord.map((q, i) => `<div class="${q.me ? 'me' : ''}">${i + 1}. ${esc(q.name)}${q.fin != null ? ' 🏁' : q.left ? ' (weg)' : ''}</div>`).join('')}</div>`;
}
function raceEnd(dnf, why) {
  if (!RC.on || RC.done) return; RC.done = true; RC.fin = dnf ? null : RC.t;
  for (const id of RC.peers.keys()) netSend({ t: 'rc', to: id, d: dnf ? { k: 'x' } : { k: 'fin', t: Math.round(RC.t * 100) / 100 } });
  const ord = raceOrder(), place = dnf ? 0 : ord.filter(q => !q.me && q.fin != null && q.fin < RC.fin).length + 1, n = ord.length, lv = RACE_LVL[RC.o.lvl];
  let prize = 0; if (!dnf) prize = n > 1 ? Math.round(lv.pay * RACE_PLACE[place - 1] * (.6 + .4 * RC.o.laps / 3) / 10) * 10 : 300 * RC.o.laps;
  S.yen += prize; if (prize) { sfx('coin'); addXp(place === 1 ? 300 : 120); } S.raceWins = (S.raceWins || 0) + (place === 1 && n > 1 ? 1 : 0); save();
  setTimeout(() => {
    $('liftT').textContent = dnf ? '🏳 Rennen abgebrochen' : place === 1 && n > 1 ? '🏆 SIEG!' : '🏁 Im Ziel!';
    $('liftB').innerHTML = `<p class="pnote">${dnf ? esc(why || '') : (n > 1 ? `Du bist <b>${place}.</b> von ${n} geworden!` : 'Zeitfahren beendet!') + ` Zeit: <b>${fmtT(RC.fin)}</b>`}</p>
      ${RC.laps.length ? `<p class="pnote">Runden: ${RC.laps.map(fmtT).join(' · ')}</p>` : ''}${prize ? `<p class="pnote">💰 Preisgeld: <b>¥${prize.toLocaleString('de-DE')}</b></p>` : ''}
      <div class="rhlist">${raceOrder().map((q, i) => `<div class="${q.me ? 'me' : ''}">${i + 1}. ${esc(q.name)} ${q.fin != null ? fmtT(q.fin) : q.left ? '(aufgegeben)' : '(fährt noch)'}</div>`).join('')}</div>
      <button class="buy" id="rcAgain">🔁 Nochmal fahren</button>`;
    $('rcAgain').onclick = () => { closeUI(); openRaceMenu(); };
    openUI('lift'); raceClean();
  }, dnf ? 50 : 1600);
  if (!dnf) msg(place === 1 && n > 1 ? '🏆 Du hast gewonnen! +¥' + prize : '🏁 Ziel! Platz ' + place + ' · +¥' + prize, true);
}
function raceClean() {
  const v = RC.veh; if (P.veh === v) { exitVehicle(); P.board = P.alight = null; }
  if (P.veh === v) { P.veh = null; P.model.root.visible = true; }
  if (v) { scene.remove(v.mesh); const i = cars.indexOf(v); if (i >= 0) cars.splice(i, 1); }
  for (const b of RC.bots) scene.remove(b.mesh); RC.bots = []; RC.on = false; RC.veh = null; RC.goSaid = false; RC.lastSec = null;
  RT.lights.forEach(l => l.material.color.set('#2a0606')); $('raceHud').classList.add('hide');
  if (RT.desk) { P.pos.set(RT.desk.x + 2, RT.desk.y + .3, RT.desk.z); P.vel.set(0, 0, 0); }
}
/* ----- Online: Einladungen, Start, Fortschritt ----- */
function rcNet(m) {
  const d = m.d || {}, from = m.from, name = m.name || 'Spieler';
  if (d.k === 'inv') {
    if (RC.on || RC.guest || G.ui === 'brawl' || BR.on) { netSend({ t: 'rc', to: from, d: { k: 'no' } }); return; }
    const cls = d.cls ? 'bike' : 'car', kinds = RACE_KINDS[cls]; let veh = 0;
    const show = () => { $('liftT').textContent = '🏁 Renn-Einladung'; $('liftB').innerHTML = `<p class="pnote"><b>${esc(name)}</b> lädt dich zu einem <b>${cls === 'car' ? 'Autorennen 🏎' : 'Motorradrennen 🏍'}</b> auf der Rennstrecken-Insel ein! (${d.laps | 0} Runden · ${RACE_LVL[d.lvl | 0] ? RACE_LVL[d.lvl | 0].n : ''})</p>
      <div class="sub2">Dein Fahrzeug (alle gleich schnell)</div><div class="opts">${kinds.map((k, i) => `<button class="opt ${i === veh ? 'on' : ''}" data-rgv="${i}">${VEH[k].icon} ${VEH[k].name}</button>`).join('')}</div>
      <div class="opts"><button class="buy" id="rcYes">✅ Mitfahren</button><button class="opt" id="rcNo">❌ Nein danke</button></div>`;
      $('liftB').querySelectorAll('[data-rgv]').forEach(x => x.onclick = () => { veh = +x.dataset.rgv; show(); });
      $('rcYes').onclick = () => { closeUI(); RC.guest = { host: from, name, veh, cls }; netSend({ t: 'rc', to: from, d: { k: 'acc', veh } }); if (P.veh) exitVehicle();
        if (RT.desk && d2(P.pos, RT.desk) > 60) travelTo('flight', { name: 'Kaiser-Ring', x: RT.desk.x + 3, z: RT.desk.z, y: RT.desk.y + .1 }, null); msg('🏁 Du bist dabei! Warte an der Rennleitung auf den Start.', true); };
      $('rcNo').onclick = () => { closeUI(); netSend({ t: 'rc', to: from, d: { k: 'no' } }); };
      if (G.ui !== 'lift') openUI('lift'); };
    if (G.ui && G.ui !== 'lift') { msg('🏁 ' + name + ' lädt dich zu einem Rennen ein – schließ das Menü, um zu antworten.', true); const iv = setInterval(() => { if (!G.ui) { clearInterval(iv); show(); } }, 500); setTimeout(() => clearInterval(iv), 30000); }
    else show(); return;
  }
  if (d.k === 'acc' || d.k === 'no') { const l = RC.lob.get(from); if (l) { l.st = d.k; l.veh = d.veh | 0; msg(d.k === 'acc' ? '✅ ' + name + ' fährt mit!' : '❌ ' + name + ' kann gerade nicht.'); if (G.ui === 'lift' && $('rcGo')) openRaceMenu(); } return; }
  if (d.k === 'go') { if (!RC.guest || RC.guest.host !== from || RC.on) return; const ids = []; for (let j = 0; j < 5; j++) if (Number.isInteger(d['m' + j])) ids.push(d['m' + j]);
    if (G.ui) closeUI(); raceStart({ slot: d.slot | 0, ids, n: d.n | 0, seed: d.seed | 0, laps: d.laps | 0 || 3, lvl: d.lvl | 0, cls: d.cls ? 'bike' : 'car', veh: RC.guest.veh }); return; }
  if (d.k === 'x') { if (RC.guest && RC.guest.host === from && !RC.on) { RC.guest = null; msg('Das Rennen wurde abgesagt.'); } const p = RC.on && RC.peers.get(from); if (p) p.left = true; const l = RC.lob.get(from); if (l) l.st = 'no'; return; }
  const p = RC.on && RC.peers.get(from); if (!p) return;
  if (d.k === 'pr' && typeof d.p === 'number') p.p = d.p;
  if (d.k === 'fin' && typeof d.t === 'number') p.fin = d.t;
}
/* ================= Einstellungen (Handy-App ⚙️) – gelten für dieses Gerät ================= */
const KEY_ACTS = [['interact', '🤝 Benutzen / Reden', 'KeyE'], ['vehicle', '🚗 Ein-/Aussteigen', 'KeyF'], ['jump', '⬆️ Springen', 'Space'], ['sprint', '🏃 Rennen / Boost', 'ShiftLeft'], ['crouch', '🧎 Ducken', 'KeyC'],
  ['power', '✨ Kraft', 'KeyQ'], ['sheath', '⚔️ Waffe weg', 'KeyX'], ['view', '🎥 Kamera wechseln', 'KeyV'], ['map', '🗺 Karte', 'KeyM'], ['phone', '📱 Handy', 'KeyP'], ['fleet', '🚘 Fahrzeuge', 'KeyN'], ['emotes', '😀 Emotes', 'KeyT']];
const SET_DEF = { ctl: 'auto', sens: 1, inv: false, fov: 70, cam: 1, shadows: true, far: 1, res: 1, touchOp: 1, keys: {}, view: 'tps' };
let SET = Object.assign({}, SET_DEF); try { Object.assign(SET, JSON.parse(localStorage.getItem('je.settings') || '{}')); } catch (e) { }
const SETU = { wait: null, keyMap: {}, block: new Set() };
function setSave() { try { localStorage.setItem('je.settings', JSON.stringify(SET)); } catch (e) { } }
function keyName(c) { return !c ? '–' : c === 'Space' ? 'Leertaste' : c === 'ShiftLeft' ? 'Shift links' : c === 'ShiftRight' ? 'Shift rechts' : c === 'ControlLeft' ? 'Strg' : c === 'Tab' ? 'Tab' : c.startsWith('Key') ? c.slice(3) : c.startsWith('Digit') ? c.slice(5) : c.replace('Arrow', 'Pfeil ').replace('Numpad', 'Num '); }
function keyBuild() { SETU.keyMap = {}; SETU.block = new Set(); for (const [a, , def] of KEY_ACTS) { const c = SET.keys[a]; if (c && c !== def) { SETU.keyMap[c] = def; SETU.block.add(def); } } for (const c in SETU.keyMap) SETU.block.delete(c); }
function keyMap(c) { return SETU.keyMap[c] || (SETU.block.has(c) ? 'Blocked_' + c : c); }
function setApply() {
  isTouch = SET.ctl === 'touch' ? true : SET.ctl === 'keys' ? false : TOUCH_DEV;
  if (G.state === 'play') $('touch').classList.toggle('hide', !isTouch);
  $('touch').style.opacity = SET.touchOp;
  sun.castShadow = !!SET.shadows;
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, TOUCH_DEV ? 1.5 : 1.75) * SET.res); renderer.setSize(innerWidth, innerHeight);
  keyBuild();
}
addEventListener('keydown', e => { // Taste neu belegen
  if (!SETU.wait) return; e.preventDefault(); e.stopImmediatePropagation();
  if (e.code !== 'Escape') { const cur = a => SET.keys[a] || KEY_ACTS.find(q => q[0] === a)[2], old = cur(SETU.wait); for (const [a] of KEY_ACTS) if (a !== SETU.wait && cur(a) === e.code) SET.keys[a] = old;
    SET.keys[SETU.wait] = e.code; setSave(); setApply(); sfx('ding'); }
  SETU.wait = null; renderPhone();
}, true);
function renderSettings() {
  const ch = (attr, list, cur) => `<div class="opts">${list.map(([v, l]) => `<button class="opt ${String(v) === String(cur) ? 'on' : ''}" ${attr}="${v}">${l}</button>`).join('')}</div>`;
  return phoneHead('⚙️ Einstellungen') + `<div class="pbody">
  <div class="sub2">🎮 Steuerung</div>${ch('data-sctl', [['auto', '🤖 Automatisch'], ['keys', '⌨️ Tastatur & Maus'], ['touch', '👆 Touch']], SET.ctl)}
  <p class="pnote">Gerade aktiv: <b>${isTouch ? '👆 Touch-Knöpfe' : '⌨️ Tastatur & Maus'}</b></p>
  ${isTouch ? `<div class="sub2">👆 Touch-Knöpfe sichtbar</div>${ch('data-stop', [[.45, 'Durchsichtig'], [.75, 'Halb'], [1, 'Voll']], SET.touchOp)}` : ''}
  <div class="sub2">🖱 Umschau-Empfindlichkeit · ${Math.round(SET.sens * 100)} %</div>${ch('data-ssens', [[.4, 'Sehr langsam'], [.7, 'Langsam'], [1, 'Normal'], [1.4, 'Schnell'], [2, 'Sehr schnell']], SET.sens)}
  <div class="sub2">↕️ Hoch/Runter umdrehen</div>${ch('data-sinv', [[0, 'Normal'], [1, 'Umgedreht']], SET.inv ? 1 : 0)}
  <div class="sub2">👀 Sicht</div>${ch('data-sview', [['tps', '🧍 Von hinten'], ['fps', '👁 Ego-Sicht']], C.mode)}
  <div class="sub2">📐 Sichtfeld (Blickwinkel) · ${SET.fov}°</div>${ch('data-sfov', [[60, 'Eng'], [70, 'Normal'], [80, 'Weit'], [90, 'Sehr weit']], SET.fov)}
  <div class="sub2">🎥 Kamera-Abstand</div>${ch('data-scam', [[.75, 'Nah'], [1, 'Normal'], [1.35, 'Weit']], SET.cam)}
  <div class="sub2">🌄 Sichtweite</div>${ch('data-sfar', [[.65, 'Kurz (schneller)'], [1, 'Normal'], [1.5, 'Weit']], SET.far)}
  <div class="sub2">✨ Grafik</div>${ch('data-sres', [[.7, 'Sparsam (schneller)'], [1, 'Normal'], [1.3, 'Scharf']], SET.res)}${ch('data-ssha', [[1, '🌗 Schatten an'], [0, 'Schatten aus']], SET.shadows ? 1 : 0)}
  <div class="sub2">⌨️ Tastenbelegung</div><p class="pnote">Laufen: W A S D oder Pfeiltasten · Angreifen: Maus links · Kraft auch: Maus rechts. Tippe auf eine Aktion und drück dann die neue Taste (Esc = abbrechen).</p>
  <div class="setkeys">${KEY_ACTS.map(([a, n, def]) => `<button class="opt ${SETU.wait === a ? 'on' : ''}" data-skey="${a}">${n}: <b>${SETU.wait === a ? '… Taste drücken' : keyName(SET.keys[a] || def)}</b></button>`).join('')}</div>
  <div class="opts"><button class="opt" id="sKeyReset">↩️ Tasten zurücksetzen</button><button class="opt" id="sAllReset">↩️ Alles auf Standard</button></div></div>`;
}
function wireSettings(b) {
  const on = (attr, fn) => b.querySelectorAll('[' + attr + ']').forEach(x => x.onclick = () => { fn(x.getAttribute(attr)); setSave(); setApply(); renderPhone(); });
  on('data-sctl', v => { SET.ctl = v; msg(v === 'touch' ? '👆 Touch-Steuerung an' : v === 'keys' ? '⌨️ Tastatur & Maus' : '🤖 Steuerung automatisch'); });
  on('data-stop', v => SET.touchOp = +v); on('data-ssens', v => SET.sens = +v); on('data-sinv', v => SET.inv = v === '1');
  on('data-sview', v => { SET.view = v; if (C.mode !== v && !(P.veh && P.veh.type === 'plane')) { C.mode = v; P.model.root.visible = C.mode !== 'fps' && !P.veh; } });
  on('data-sfov', v => SET.fov = +v); on('data-scam', v => SET.cam = +v); on('data-sfar', v => SET.far = +v); on('data-sres', v => SET.res = +v); on('data-ssha', v => SET.shadows = v === '1');
  b.querySelectorAll('[data-skey]').forEach(x => x.onclick = () => { SETU.wait = x.dataset.skey; renderPhone(); });
  const kr = b.querySelector('#sKeyReset'); if (kr) kr.onclick = () => { SET.keys = {}; setSave(); setApply(); renderPhone(); msg('Tasten zurückgesetzt'); };
  const ar = b.querySelector('#sAllReset'); if (ar) ar.onclick = () => { if (!confirm('Alle Einstellungen auf Standard zurücksetzen?')) return; SET = Object.assign({}, SET_DEF, { keys: {} }); setSave(); setApply(); renderPhone(); };
}
function flashShot() { const f = $('flash'); if (!f) return; f.style.background = '#fff'; f.style.opacity = .8; setTimeout(() => { f.style.opacity = 0; f.style.background = ''; }, 120); }
function msGoal(text, pos) { MS.goal = { text, pos: pos ? pos.clone ? pos.clone() : new T.Vector3(pos.x, pos.y || 0, pos.z) : null }; }
function msStart(id) {
  if (MS.cur) { msg('Du machst schon eine Mission: ' + MS.cur.m.name); return; }
  if (P.dead > 0 || BR.on || duel) return;
  const m = MBY[id]; if (!m) return; MS.hint = null;
  MS.cur = { m, st: {} }; MS.goal = null; MS.acts = [];
  if (m.start(MS.cur.st) === 'abort') { MS.cur = null; return; }
  msg('🎯 Mission: ' + m.name, true); sfx('ding');
}
function msClean(delay = 0) {
  const ents = MS.ents, objs = MS.objs, builds = MS.builds;
  MS.ents = []; MS.objs = []; MS.builds = []; MS.acts = []; MS.climb = null; MS.goal = null;
  const go = () => { for (const e of ents) if (enemies.includes(e)) removeEnemy(e); for (const o of objs) { if (o.parent) o.parent.remove(o); } for (const g of builds) msRemove(g); };
  if (delay) setTimeout(go, delay); else go();
}
function msEnd(res) {
  const c = MS.cur; if (!c) return; MS.cur = null; if (c.m.end) c.m.end(c.st);
  if (res === 'done') {
    const rep = msDoneC(c.m.id), base = rep ? Math.round(c.m.reward * .55) : c.m.reward, yen = Math.round(base * (metC('sato') ? 1.25 : 1));
    S.yen += yen; addXp(rep ? 80 : 250); S.msDone = S.msDone || []; if (!rep) S.msDone.push(c.m.id); S.msCount = (S.msCount || 0) + 1; if (c.m.onDone && !rep) c.m.onDone();
    msg('✅ Mission geschafft: ' + c.m.name + ' · +¥' + yen, true); sfx('coin');
    if (!metC(c.m.giver)) { (S.contacts = S.contacts || []).push(c.m.giver); const k = CONTACTS[c.m.giver]; setTimeout(() => msg('📇 Neuer Kontakt: ' + k.ic + ' ' + k.name + ' – ' + k.perk, true), 2200); }
    save();
  } else if (res) msg('❌ Mission gescheitert: ' + res, true);
  msClean(res === 'done' ? 1500 : 0);
}
/* ----- Zufallsbegegnungen: Leute, die etwas von dir wollen ----- */
const STRANGERS = [
  { id: 'tasche', ic: '👜', who: 'Frau Ito', ask: 'Hilfe! Der Typ hat meine Handtasche geklaut!', start(s) { const a = rand() * TAU; s.th = msThug('dieb', s.pos.x + Math.sin(a) * 6, s.pos.y, s.pos.z + Math.cos(a) * 6, { flee: 6.8, hunt: true, hp: 25 }); s.th.bar.visible = true; },
    tick(s) { if (!msAlive([s.th]) && !s.got) { s.got = true; msg('👜 Handtasche zurückgeholt! Bring sie zu Frau Ito.'); } msGoal(s.got ? '👜 Bring die Tasche zu Frau Ito' : '👜 Schnapp den Taschendieb!', s.got ? s.pos : s.th.pos); if (s.got && d2(msMe(), s.pos) < 4) return 'done'; if (!s.got && d2(P.pos, s.th.pos) > 160) return 'fail:Der Dieb ist weg.'; }, reward: 350 },
  { id: 'fahrt', ic: '🙋', who: 'Herr Nakamura', ask: 'Mein Auto ist kaputt – kannst du mich fahren? Ich zahle gut!', start(s) { const o = s.pos; s.to = places.filter(p => (p.type === 'village' || p.type === 'city') && d2(p, o) > 180 && d2(p, o) < 900).sort(() => rand() - .5)[0] || placeBy.Tokio; s.dst = new T.Vector3(s.to.x, groundAt(s.to.x, s.to.z), s.to.z); s.t = d2(o, s.dst) / 12 + 45; },
    tick(s, dt) { if (!s.in) { msGoal('🙋 Hol Herrn Nakamura mit einem Auto ab', s.pos); if (P.veh && P.veh.type === 'car' && d2(P.veh.pos, s.pos) < 7) { s.in = true; s.h.root.visible = false; msg('🙋 „Nach ' + s.to.name + ', bitte!“'); } return; }
      s.t -= dt; msGoal('🙋 Fahr Herrn Nakamura nach ' + s.to.name + ' · ' + Math.ceil(s.t) + ' s', s.dst); if (d2(msMe(), s.dst) < 30) return 'done'; if (s.t <= 0) return 'fail:Zu spät – Herr Nakamura ist ausgestiegen.'; }, reward: 450 },
  { id: 'gang', ic: '😠', who: 'Ladenbesitzer Kato', ask: 'Kleine Gangster bedrohen meinen Laden! Kannst du sie verjagen?', start(s) { s.g = [0, 1, 2].map(i => { const a = i * 2.1; return msThug('blau', s.pos.x + Math.sin(a) * 9, heightAt(s.pos.x + Math.sin(a) * 9, s.pos.z + Math.cos(a) * 9), s.pos.z + Math.cos(a) * 9, { hp: 40 }); }); },
    tick(s) { const n = msAlive(s.g); if (d2(P.pos, s.pos) < 18) s.g.forEach(e => e.alert = true); msGoal('😠 Verjag die kleinen Gangster (' + n + ')', s.pos); if (!n) return 'done'; }, reward: 400 }
];
function strTick(dt) {
  if (MS.cur || BR.on || duel || WT.lvl) return;
  if (MS.str) { const s = MS.str; s.h && animH(s.h, dt, { speed: 0 });
    if (s.on) { const r = s.def.tick(s, dt); if (r) { if (r === 'done') { S.yen += s.def.reward; addXp(60); msg('✅ ' + s.def.who + ': „Danke!“ · +¥' + s.def.reward, true); sfx('coin'); save(); } else msg('❌ ' + r.slice(5), true); strClear(); } }
    else if (d2(P.pos, s.pos) > 260) strClear();
    return; }
  if ((MS.strT -= dt) > 0) return; MS.strT = 150 + rand() * 120;
  const near = places.find(p => (p.type === 'city' || p.type === 'village') && d2(p, P.pos) < p.size * .9 + 40); if (!near || P.veh && P.veh.type === 'plane') return;
  const a = rand() * TAU, sp = freeSpot(P.pos.x + Math.sin(a) * 30, P.pos.z + Math.cos(a) * 30, 0, 30, 1.5); if (!sp) return;
  const def = pick(STRANGERS), pos = new T.Vector3(sp.x, sp.h, sp.z), h = buildHumanoid(randomNpcCfg(Math.random)); h.root.position.copy(pos); scene.add(h.root);
  const q = makeLabel('❓', .9, { color: '#7fd0ff' }); q.position.set(pos.x, pos.y + 3, pos.z); scene.add(q);
  MS.str = { def, pos, h, q, on: false }; msg(def.ic + ' Jemand in der Nähe braucht Hilfe! (❓)');
}
function strClear() { const s = MS.str; if (!s) return; scene.remove(s.h.root); scene.remove(s.q); MS.str = null; MS.goal = null; msClean(); }
/* ----- Ticken, Interaktion, Anzeige ----- */
function missionTick(dt) {
  sneakHud(); doenerTick(dt); gymTick(dt); raceTick(dt); { const hs = P.veh ? 0 : Math.hypot(P.vel.x, P.vel.z); trailTick(dt, hs); auraTick(dt); }
  if (!MS.init) { if (G.state !== 'play') return; msInit(); }
  for (const id in MS.cs) { const c = MS.cs[id], dd = d2(P.pos, c.pos); if (dd > 150) continue; if (dd < 10) { const w = Math.atan2(P.pos.x - c.pos.x, P.pos.z - c.pos.z); c.face += Math.atan2(Math.sin(w - c.face), Math.cos(w - c.face)) * Math.min(1, 4 * dt); } c.h.root.rotation.y = c.face; animH(c.h, dt, { speed: 0 });
    const has = MISSIONS.some(m => m.giver === id && msAvail(m)); c.bang.visible = has && !MS.cur; c.ring.visible = c.bang.visible; c.bang.position.y = c.pos.y + 3.9 + Math.sin(G.time * 3) * .15; }
  if (MS.cur) { if (P.dead > 0) msEnd('Du wurdest besiegt.'); else { const r = MS.cur.m.tick(MS.cur.st, dt); if (r) msEnd(r === 'done' ? 'done' : r.slice(5)); } }
  else strTick(dt);
  msHud(dt);
}
function missionInteract(consider) {
  stealthInteract(consider);
  if (!MS.init) return;
  doenerInteract(consider); gymInteract(consider); raceInteract(consider);
  for (const a of MS.acts) consider(a.pos, a.r, a.label, a.act);
  if (MS.cur) return;
  for (const id in MS.cs) { const c = MS.cs[id]; consider(c.pos, 3, '💬 ' + CONTACTS[id].name + ' ansprechen', () => openPhone('contact', id)); }
  if (MS.str && !MS.str.on) consider(MS.str.pos, 3.2, '❓ ' + MS.str.def.who + ' zuhören', () => { const s = MS.str; msg(s.def.ic + ' ' + s.def.who + ': „' + s.def.ask + '“', true); s.on = true; s.q.visible = false; s.def.start(s); });
}
function msHud(dt) {
  if (!MS.el) { MS.el = document.createElement('div'); MS.el.id = 'msbox'; document.body.appendChild(MS.el); }
  const g = MS.goal, k = g ? g.text : ''; if (k !== MS.hudK) { MS.hudK = k; MS.el.innerHTML = g ? '<b>' + esc(MS.cur ? MS.cur.m.name : MS.str ? MS.str.def.who : 'Ziel') + '</b><span>' + esc(g.text) + '</span>' : ''; MS.el.className = g ? 'on' : ''; }
  const tp = g && g.pos ? g.pos : MS.hint;
  if (!MS.beacon) { MS.beacon = new T.Mesh(new T.CylinderGeometry(1.2, 1.2, 60, 16, 1, true), new T.MeshBasicMaterial({ color: '#ffd23f', transparent: true, opacity: .28, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending })); scene.add(MS.beacon); }
  MS.beacon.visible = !!tp && !MS.climb; if (tp) { MS.beacon.position.set(tp.x, (tp.y || groundAt(tp.x, tp.z)) + 30, tp.z); MS.beacon.material.opacity = .2 + Math.sin(G.time * 4) * .08; }
  if (MS.hint && d2(P.pos, MS.hint) < 6) MS.hint = null;
}
function msMarkers(dot, big) {
  if (!MS.init) return;
  for (const id in MS.cs) { const c = MS.cs[id], has = MISSIONS.some(m => m.giver === id && msAvail(m)); if (has || big) dot(c.pos.x, c.pos.z, has ? '#ffd23f' : '#c8a86a', big ? 6 : 4); }
  if (MS.str && !MS.str.on) dot(MS.str.pos.x, MS.str.pos.z, '#7fd0ff', big ? 6 : 4);
  const tp = MS.goal && MS.goal.pos ? MS.goal.pos : MS.hint; if (tp) dot(tp.x, tp.z, '#3dff6b', big ? 8 : 5.5);
}
/* ----- Handy: Kontakte + Missionen ----- */
function renderContact(id) {
  const c = CONTACTS[id]; if (!c) return phoneHead('Kontakt');
  const ms = MISSIONS.filter(m => m.giver === id);
  return phoneHead(c.ic + ' ' + esc(c.name)) + `<p class="pnote">„${esc(c.hi)}“</p>` + (metC(id) ? `<div class="scard"><div class="t">⭐ Vorteil</div><p>${esc(c.perk)}</p>${perkBtn(id)}</div>` : `<p class="pnote">Schaff eine Mission für ${esc(c.name)}, dann wird ${c.ic} dein Kontakt mit Vorteil: <i>${esc(c.perk)}</i></p>`) +
    ms.map(m => { const done = msDoneC(m.id), lock = m.req && !msDoneC(m.req), av = msAvail(m); return `<div class="scard"><div class="t">${done ? '✅' : lock ? '🔒' : '🎯'} ${esc(m.name)} <small>¥${m.reward}</small></div><p>${esc(m.desc)}</p>${lock ? `<p class="pnote">Erst „${esc(MBY[m.req].name)}“ schaffen.</p>` : av ? `<button class="opt" data-msgo="${m.id}">${done ? '🔁 Nochmal (¥' + Math.round(m.reward * .55) + ')' : '▶ Mission starten'}</button>` : '<p class="pnote">Geschafft!</p>'}</div>`; }).join('') + (id === 'yumi' && metC('yumi') ? `<div class="scard"><div class="t">🦊 Flucht-Tipps</div><p>${msTip.map(esc).join('<br>')}</p></div>` : '');
}
function perkBtn(id) {
  const cd = (S.msCd || {})[id] || 0, left = Math.max(0, Math.ceil((cd - Date.now()) / 1000)), L = { mori: '', ryo: '📡 Störsender (¥500)', taku: '💴 Taschengeld abholen', ali: '🥙 Gratis-Döner essen', aiko: '🚁 Flug-Taxi rufen', haru: '🚤 Kapitäns-Boot rufen', rin: '🔬 Forscher-Bonus abholen', mika: '📦 Überraschungspaket öffnen', luke: '📹 Werbe-Anteil abholen', kenji: '🔧 Auto bringen lassen', yumi: '📞 Fahndung löschen (¥800)', opa: '🍲 Opas Suppe', sato: '', hana: '' }[id];
  if (!L) return id === 'mori' ? '<p class="pnote">Unten bei „Kontakte“ kannst du zu jedem Kontakt fliegen.</p>' : '';
  return `<button class="opt" data-perk="${id}"${left ? ' disabled' : ''}>${L}${left ? ' · ' + left + ' s' : ''}</button>` + (id === 'ali' && S.doener && S.doener.own ? `<button class="opt" data-perk="alikasse">💴 Laden-Kasse leeren (¥${doenerCash()})</button>` : '');
}
function usePerk(id) {
  S.msCd = S.msCd || {}; if ((S.msCd[id] || 0) > Date.now()) return;
  const cd = s => { S.msCd[id] = Date.now() + s * 1000; save(); };
  if (id === 'ryo') { if (!WT.lvl) { msg('Du wirst gerade nicht gesucht.'); return; } if (S.yen < 500) { msg('Zu wenig Yen.'); return; } S.yen -= 500; WT.lvl = Math.max(0, WT.lvl - 2); if (!WT.lvl) wantedClear(''); msg('📡 Störsender aktiv – Fahndung gesenkt!', true); cd(240); }
  if (id === 'yumi') { if (!WT.lvl) { msg('Du wirst gerade nicht gesucht.'); return; } if (S.yen < 800) { msg('Zu wenig Yen.'); return; } S.yen -= 800; wantedClear('🦊 Yumi hat deine Spuren verwischt – keine Fahndung mehr!'); cd(180); }
  if (id === 'aiko') { if (P.veh) exitVehicle(); closeUI(); spawnSky('heli', true); msg('🚁 Aiko: „Hier, dein Heli – viel Spaß!“', true); cd(180); return; }
  if (id === 'haru') { if (P.veh) exitVehicle(); closeUI(); summonVehicle('boat'); if (myRide && CAR_KINDS[myRide.kind].boat) { enterVehicle(myRide); msg('🚤 Haru: „Leinen los!“', true); cd(120); } return; }
  if (id === 'rin') { S.yen += 400; sfx('coin'); msg('🔬 Rin: „Für deine Entdeckungen: ¥400!“', true); cd(300); }
  if (id === 'alikasse') { doenerCollect(); renderPhone(); return; }
  if (id === 'ali') { P.hp = P.maxHp; msg('🥙 Ali: „Hier, Döner aufs Haus, Digga – Ehre!“ · Du bist wieder topfit!', true); cd(120); }
  if (id === 'mika') { const y = 150 + Math.round(rand() * 450); S.yen += y; msg('📦 Überraschung! Im Paket waren ¥' + y, true); sfx('coin'); cd(300); }
  if (id === 'luke') { S.yen += 300; msg('📹 Luke: „Dein Anteil an den Werbe-Einnahmen: ¥300!“', true); sfx('coin'); cd(300); }
  if (id === 'taku') { S.yen += 250; msg('🧢 Taku: „Hier, ¥250. Sag’s keinem!“', true); cd(300); }
  if (id === 'opa') { P.hp = P.maxHp; P.mana = P.maxMana; msg('🍲 Opas Suppe – du bist wieder topfit!', true); cd(120); }
  if (id === 'kenji') { if (P.veh) { msg('Steig zuerst aus.'); return; } const k = (S.vehicles || []).find(v => VEH[v] && !CAR_KINDS[v]?.boat) || 'sport'; closeUI(); summonVehicle(VEH[k] ? k : 'sport'); msg('🔧 Kenji hat dir dein Auto gebracht – frisch repariert!', true); cd(60); return; }
  renderPhone();
}
function renderMissions() {
  const cur = MS.cur ? `<div class="scard"><div class="t">▶ Läuft: ${esc(MS.cur.m.name)}</div><p>${esc(MS.goal ? MS.goal.text : '')}</p><button class="opt" data-msabort="1">✖ Mission abbrechen</button></div>` : '';
  return phoneHead('🎯 Nebenmissionen') + `<p class="pnote">${(S.msDone || []).length}/${MISSIONS.length} geschafft. Gelbe ❗ auf der Karte = Auftraggeber. Blaue ❓ = Leute, die spontan Hilfe brauchen.</p>` + cur +
    Object.keys(CONTACTS).map(id => { const c = CONTACTS[id], ms = MISSIONS.filter(m => m.giver === id); return `<div class="scard"><div class="t">${c.ic} ${esc(c.name)} ${metC(id) ? '📇' : ''}</div><p>${ms.map(m => (msDoneC(m.id) ? '✅ ' : m.req && !msDoneC(m.req) ? '🔒 ' : '🎯 ') + esc(m.name)).join('<br>')}</p><button class="opt" data-mshint="${id}">📍 Auf Karte zeigen</button></div>`; }).join('');
}
function renderContacts() {
  const l = S.contacts || [];
  return phoneHead('📇 Kontakte') + (l.length ? '' : '<p class="pnote">Noch keine Kontakte. Mach Nebenmissionen (❗ auf der Karte), um Leute kennenzulernen!</p>') +
    l.map(id => { const c = CONTACTS[id]; return `<div class="scard"><div class="t">${c.ic} ${esc(c.name)}</div><p>${esc(c.perk)}</p>${perkBtn(id)}<button class="opt" data-app2="${id}">💬 Öffnen</button>${metC('mori') ? `<button class="opt" data-heli="${id}">🚁 JSA-Heli: hinfliegen</button>` : ''}</div>`; }).join('');
}
function wireMissions(b) {
  b.querySelectorAll('[data-msgo]').forEach(x => x.onclick = () => { closeUI(); msStart(x.dataset.msgo); });
  b.querySelectorAll('[data-perk]').forEach(x => x.onclick = () => usePerk(x.dataset.perk));
  b.querySelectorAll('[data-msabort]').forEach(x => x.onclick = () => { msEnd('Abgebrochen.'); renderPhone(); });
  b.querySelectorAll('[data-mshint]').forEach(x => x.onclick = () => { MS.hint = MS.cs[x.dataset.mshint].pos.clone(); closeUI(); msg('📍 Ziel auf der Karte markiert (grüner Punkt + Lichtsäule)'); });
  b.querySelectorAll('[data-app2]').forEach(x => x.onclick = () => openPhone('contact', x.dataset.app2));
  b.querySelectorAll('[data-heli]').forEach(x => x.onclick = () => { if (P.veh) { msg('Steig zuerst aus.'); return; } if (MS.cur) { msg('Nicht während einer Mission.'); return; } const c = MS.cs[x.dataset.heli]; closeUI(); msFadeTo('🚁 Der JSA-Heli bringt dich hin …', () => { P.pos.set(c.pos.x + 2.5, c.pos.y + .5, c.pos.z + 2.5); P.vel.set(0, 0, 0); }); });
}

/* ---------- Reisen: U-Bahn (Ziel wählen, man fährt nicht selbst) und Linienflüge, auch zu den Inseln – mit Rückreise ---------- */
const metroSt = [];
function freeSpot(x0, z0, r0, r1, need = 3) {
  // Platz muss frei sein: keine Straße unter dem ganzen Grundriss, kein anderes Gebäude, kein reservierter Ort, kein Wasser
  const ok = (x, z, strict) => {
    if (heightAt(x, z) <= 1.4) return false;
    const st = Math.max(2, need / 2);
    for (let i = -need - 2; i <= need + 2.01; i += st) for (let k = -need - 2; k <= need + 2.01; k += st) { if (onRoad(x + i, z + k)) return false; if (strict && heightAt(x + i, z + k) <= .6) return false; }
    if (overlapsCollider(x, z, need, need, 2)) return false;
    if (strict && inReserved(x, z, need)) return false;
    return !insideBuilding(_v.set(x, heightAt(x, z) + 1, z));
  };
  for (const strict of [true, false]) for (let r = r0; r <= r1 * (strict ? 1 : 1.6); r += 3) for (let k = 0; k < 24; k++) { const a = k / 24 * TAU + r * .1, x = x0 + Math.sin(a) * r, z = z0 + Math.cos(a) * r;
    if (ok(x, z, strict)) { reserved.push({ x, z, r: need + 2 }); return { x, z, h: groundAt(x, z) }; } }
  return null;
}
function buildSubway() {
  const b = new PB();
  for (const p of places) {
    if (p.type !== 'city' && p.type !== 'metro') continue; if (metroSt.some(m => m.name === p.name)) continue;
    const sp = freeSpot(p.x, p.z, 14, 90, 4); if (!sp) continue;
    const { x, z, h } = sp, yaw = Math.atan2(p.x - x, p.z - z);
    const L = (lx, lz) => [x + lx * Math.cos(yaw) + lz * Math.sin(yaw), z - lx * Math.sin(yaw) + lz * Math.cos(yaw)];
    const put = (c, lx, y, lz, w, hh, d) => { const [wx, wz] = L(lx, lz); b.box(c, wx, y, wz, w, hh, d, yaw); };
    put('#2f7a43', -2.1, h + 1.2, 0, .25, 2.4, 5); put('#2f7a43', 2.1, h + 1.2, 0, .25, 2.4, 5); put('#2f7a43', 0, h + 2.5, -.4, 4.6, .3, 5.6);
    put('#1a1a1e', 0, h + .05, 0, 3.8, .12, 4.6); for (let i = 0; i < 5; i++) put('#8a8a90', 0, h + .14 - i * .02, -1.8 + i * .9, 3.6, .06, .5);
    put('#ffffff', 0, h + 3.1, 2.4, 2.4, .9, .12); put('#1f4e9c', 0, h + 3.1, 2.46, 2, .6, .02);
    const [cx, cz] = L(0, -.4); addCollider({ x: cx, z: cz, hw: 1.2, hd: 1.2, top: h + 2.7 });
    const [fx, fz] = L(0, 3.6); const st = { name: p.name, place: p, pos: new T.Vector3(fx, h, fz) }; metroSt.push(st);
    const lb = makeLabel('🚇 U-Bahn ' + p.name, 1.8, { color: '#fff', bg: 'rgba(31,78,156,.9)', stroke: null }); lb.position.set(fx, h + 4.6, fz); scene.add(lb);
  }
  scene.add(b.mesh());
}
function travelPrice(kind, a, b) { const d = Math.hypot(a.x - b.x, a.z - b.z); return kind === 'metro' ? Math.round((40 + d * .06) / 10) * 10 : Math.round((150 + d * .12) / 10) * 10; }
function flightDests() { return airports.map(a => ({ name: a.name, x: a.arrive ? a.arrive.x : a.front.x, z: a.arrive ? a.arrive.z : a.front.z + 4, y: a.arrive ? a.y + .1 : null, isl: false })).concat(islPorts.map(q => ({ name: q.name, x: q.pos.x, z: q.pos.z, y: q.pos.y, isl: true }))); }
function openTravel(kind, from) {
  const here = { x: from.x != null ? from.x : from.pos.x, z: from.z != null ? from.z : from.pos.z };
  const list = kind === 'metro' ? metroSt.filter(s => s !== from).map(s => ({ name: s.name, x: s.pos.x, z: s.pos.z, y: s.pos.y })) : flightDests().filter(d => Math.hypot(d.x - here.x, d.z - here.z) > 30);
  const back = S.trip && S.trip.kind === kind && list.find(d => d.name === S.trip.from);
  if (back) { list.splice(list.indexOf(back), 1); list.unshift(back); }
  $('liftT').textContent = kind === 'metro' ? '🚇 U-Bahn – wohin?' : '✈ Flug buchen – wohin?';
  $('liftB').innerHTML = `<p class="pnote">${kind === 'metro' ? 'Wähle eine Station. Die U-Bahn fährt dich hin – du musst nicht selbst fahren.' : 'Wähle ein Ziel. Du fliegst als Passagier mit – auch zu den Inseln! Von dort kannst du wieder zurückfliegen.'} · Du hast ¥${S.yen.toLocaleString('de-DE')}</p><div class="lfloors">` +
    list.map((d, i) => { const pr = travelPrice(kind, here, d); return `<button class="opt ${back === d ? 'on' : ''}" data-trv="${i}" ${S.yen < pr ? 'disabled' : ''}>${back === d ? '↩ Zurück: ' : ''}${esc(d.name.replace('Flughafen ', '✈ ').replace('Insel-Flughafen ', '🏝 '))} · ¥${pr}</button>`; }).join('') + '</div>';
  $('liftB').querySelectorAll('[data-trv]').forEach(x => x.onclick = () => { const d = list[+x.dataset.trv], pr = travelPrice(kind, here, d); if (S.yen < pr) return; S.yen -= pr; closeUI(); travelTo(kind, d, from.name || from.place && from.place.name); });
  openUI('lift');
}
function travelTo(kind, d, fromName) {
  if (P.veh) exitVehicle();
  const ov = $('travel'); ov.className = 'travel ' + kind; ov.querySelector('.tvtxt').textContent = (kind === 'metro' ? '🚇 Nächster Halt: ' : '✈ Flug nach ') + d.name.replace('Insel-Flughafen ', '').replace('Flughafen ', '');
  openUI('travel'); sfx(kind === 'metro' ? 'rumble' : 'wind');
  setTimeout(() => {
    const y = d.y != null ? d.y : groundAt(d.x, d.z); P.pos.set(d.x, y + .1, d.z); P.vel.set(0, 0, 0);
    S.trip = { kind, from: fromName, to: d.name }; save();
  }, 1400);
  setTimeout(() => { if (G.ui === 'travel') closeUI(); sfx('ding'); msg((kind === 'metro' ? '🚇 Angekommen: ' : '🛬 Gelandet: ') + d.name + (fromName ? ' · Rückreise am ' + (kind === 'metro' ? 'U-Bahn-Eingang' : 'Schalter') + ' möglich' : ''), true); }, 3000);
}
function travelInteract(consider) {
  for (const st of metroSt) if (Math.abs(st.pos.x - P.pos.x) < 8 && Math.abs(st.pos.z - P.pos.z) < 8) consider(st.pos, 3.5, '🚇 U-Bahn fahren', () => openTravel('metro', st));
  terminalInteract(consider);
  for (const q of islPorts) if (Math.abs(q.pos.x - P.pos.x) < 10 && Math.abs(q.pos.z - P.pos.z) < 10) consider(q.pos, 4, '🛫 Flug buchen (Insel-Flughafen)', () => openTravel('flight', { name: q.name, pos: q.pos }));
}

/* ---------- Haustiere: wohnen bei dir zu Hause (Grundstück, Turm, Apartment oder Villa) ---------- */
const PETS = {
  shiba: { name: 'Shiba Inu', icon: '🐕', price: 2500, c: '#d8893a', c2: '#fff4e6', kind: 'dog' },
  golden: { name: 'Golden Retriever', icon: '🦮', price: 3000, c: '#e0b060', c2: '#f2d29a', kind: 'dog', big: 1.25 },
  husky: { name: 'Husky', icon: '🐺', price: 3500, c: '#7a808a', c2: '#f4f4f4', kind: 'dog', big: 1.2 },
  cat: { name: 'Katze', icon: '🐈', price: 2000, c: '#e8a060', c2: '#ffffff', kind: 'cat' },
  blackcat: { name: 'Schwarze Katze', icon: '🐈‍⬛', price: 2200, c: '#1b1b20', c2: '#2a2a30', kind: 'cat', eye: '#ffd23f' },
  bunny: { name: 'Hase', icon: '🐇', price: 1500, c: '#f2efe8', c2: '#f7c6d0', kind: 'bunny' },
  fox: { name: 'Fuchs', icon: '🦊', price: 4000, c: '#e0662a', c2: '#ffffff', kind: 'fox' },
  penguin: { name: 'Pinguin', icon: '🐧', price: 6000, c: '#1a1d24', c2: '#ffffff', kind: 'penguin' },
  panda: { name: 'Panda', icon: '🐼', price: 9000, c: '#f6f6f2', c2: '#151518', kind: 'panda' },
  parrot: { name: 'Papagei', icon: '🦜', price: 2800, c: '#2fbf4a', c2: '#e83a2a', kind: 'bird' },
};
const PET_MAX = 6;
function petMesh(id) {
  const d = PETS[id], b = new PB(), c = d.c, c2 = d.c2, E = d.eye || '#111', k = d.kind;
  if (k === 'dog' || k === 'fox' || k === 'cat') {
    const cat = k === 'cat';
    b.sph(c, 0, .42, 0, .26, .24, .46).sph(c2, 0, .36, .12, .2, .17, .28);
    for (const [x, z] of [[-.14, .26], [.14, .26], [-.14, -.26], [.14, -.26]]) b.cyl(c, x, .17, z, .065, .34);
    b.sph(c, 0, .66, .44, .2, .19, .2).sph(c2, 0, .6, .6, .1, .08, .12).sph('#111', 0, .62, .7, .035, .03, .03);
    for (const s of [-1, 1]) { b.pyr(c, s * .1, .79, .42, .09, cat ? .14 : (k === 'fox' ? .2 : .13), .05); b.sph(E, s * .08, .7, .6, .03, .035, .02); }
    if (k === 'fox') b.sph(c, 0, .5, -.6, .14, .14, .3).sph(c2, 0, .52, -.86, .08, .08, .1);
    else if (cat) b.cyl(c, 0, .7, -.48, .03, .55, .5);
    else b.sph(c, 0, .62, -.48, .06, .06, .18);
  } else if (k === 'bunny') {
    b.sph(c, 0, .26, 0, .2, .2, .26).sph(c, 0, .46, .2, .15, .15, .15).sph('#ffffff', 0, .28, -.27, .08);
    for (const s of [-1, 1]) { b.sph(c, s * .06, .72, .18, .04, .16, .03).sph(c2, s * .06, .72, .2, .025, .12, .01); b.sph('#111', s * .07, .5, .33, .025); }
  } else if (k === 'penguin') {
    b.sph(c, 0, .45, 0, .24, .38, .22).sph(c2, 0, .42, .1, .18, .3, .14).sph(c, 0, .9, .02, .16, .15, .16).add(GEO.cone, '#f5a020', 0, .88, .2, .05, .12, .05, Math.PI / 2);
    for (const s of [-1, 1]) { b.sph('#111', s * .06, .94, .14, .025); b.box(c, s * .25, .48, 0, .05, .34, .12, 0, 0, s * .2); b.box('#f5a020', s * .08, .04, .06, .1, .04, .16); }
  } else if (k === 'panda') {
    b.sph(c, 0, .5, 0, .38, .34, .5).sph(c2, 0, .5, .05, .4, .2, .3);
    for (const [x, z] of [[-.22, .3], [.22, .3], [-.22, -.3], [.22, -.3]]) b.cyl(c2, x, .2, z, .11, .4);
    b.sph(c, 0, .82, .48, .28, .25, .25).sph(c2, -.18, 1.04, .46, .09).sph(c2, .18, 1.04, .46, .09);
    for (const s of [-1, 1]) { b.sph(c2, s * .1, .85, .69, .07, .08, .04); b.sph('#fff', s * .1, .86, .72, .025); } b.sph('#111', 0, .76, .73, .05, .035, .03);
  } else if (k === 'bird') {
    b.sph(c, 0, .5, 0, .14, .2, .14).sph(c, 0, .78, .04, .12).add(GEO.cone, '#f2d040', 0, .76, .17, .04, .1, .04, Math.PI / 2 + .4).sph(c2, 0, .78, .02, .1, .04, .1);
    for (const s of [-1, 1]) { b.sph('#2f6fd0', s * .14, .5, -.02, .04, .16, .1); b.sph('#111', s * .07, .8, .1, .02); b.cyl('#555', s * .05, .2, 0, .015, .3); } b.box('#2f6fd0', 0, .36, -.2, .08, .3, .04, 0, -.5);
  }
  const m = b.mesh(); m.scale.setScalar(d.big || 1); return m;
}
const petsLive = []; let petHomeKey = '';
function homeSpot() {
  const pr = myProps()[0]; if (!pr) return null;
  if (pr.kind === 'plot') { const t = temples.find(q => q.plotId === pr.ref.id); return t ? { key: 'p' + pr.ref.id, x: t.front.x, z: t.front.z + 3, name: 'deinem Tempel' } : null; }
  if (pr.kind === 'tower') { const t = pr.ref; return { key: 't' + t.id, x: t.front.x, z: t.front.z, name: t.name }; }
  return { key: 'v' + pr.ref.id, x: pr.ref.pos.x, z: pr.ref.pos.z, name: pr.ref.name };
}
function petsTick(dt) {
  const hs = homeSpot(), key = hs ? hs.key + '|' + (S.pets || []).map(p => p.id).join() : '';
  const near = hs && Math.hypot(hs.x - P.pos.x, hs.z - P.pos.z) < 260;
  if (key !== petHomeKey || !near) { if (petsLive.length) { for (const p of petsLive) scene.remove(p.m); petsLive.length = 0; } if (!near) { petHomeKey = ''; return; } petHomeKey = key; }
  if (!petsLive.length) (S.pets || []).forEach((pp, i) => { const m = petMesh(pp.id), a = i / Math.max(1, S.pets.length) * TAU; const x = hs.x + Math.sin(a) * 3, z = hs.z + Math.cos(a) * 3; m.position.set(x, groundAt(x, z), z); scene.add(m); petsLive.push({ pp, m, tx: x, tz: z, wait: Math.random() * 2, ph: Math.random() * 9, hs }); });
  const pl = Math.hypot(hs.x - P.pos.x, hs.z - P.pos.z) < 18 && !P.veh;
  for (const p of petsLive) {
    const m = p.m; p.ph += dt;
    let tx = p.tx, tz = p.tz;
    if (pl && Math.hypot(P.pos.x - m.position.x, P.pos.z - m.position.z) < 9) { tx = P.pos.x + Math.sin(p.ph * .3) * 1.6; tz = P.pos.z + Math.cos(p.ph * .3) * 1.6; } // kommt zu dir
    else if ((p.wait -= dt) < 0 && Math.hypot(tx - m.position.x, tz - m.position.z) < .4) { const a = Math.random() * TAU, r = 1 + Math.random() * 6; p.tx = hs.x + Math.sin(a) * r; p.tz = hs.z + Math.cos(a) * r; if (overlapsCollider(p.tx, p.tz, .3, .3)) { p.tx = hs.x; p.tz = hs.z; } p.wait = 1 + Math.random() * 4; tx = p.tx; tz = p.tz; }
    const dx = tx - m.position.x, dz = tz - m.position.z, d = Math.hypot(dx, dz), sp = PETS[p.pp.id].kind === 'penguin' ? 1.2 : 2.4;
    const walking = d > .35;
    if (walking) { const st = Math.min(d, sp * dt); m.position.x += dx / d * st; m.position.z += dz / d * st; m.rotation.y = lerpAng(m.rotation.y, Math.atan2(dx, dz), Math.min(1, 6 * dt)); }
    const g = groundAt(m.position.x, m.position.z), k = PETS[p.pp.id].kind;
    m.position.y = g + (walking ? Math.abs(Math.sin(p.ph * (k === 'bunny' ? 7 : 12))) * (k === 'bunny' ? .25 : .05) : 0) + (k === 'bird' && walking ? .6 + Math.sin(p.ph * 3) * .2 : 0);
    m.rotation.z = k === 'penguin' && walking ? Math.sin(p.ph * 9) * .15 : 0;
    if (p.love > 0) { p.love -= dt; if (Math.random() < .3) particles.emit(_v.copy(m.position).setY(m.position.y + 1), 1, '#ff5a8a', { speed: .5, up: 1.5, size: 1, life: .8 }); }
  }
}
function lerpAng(a, b, t) { let d = b - a; d = Math.atan2(Math.sin(d), Math.cos(d)); return a + d * t; }
function petInteract(consider) {
  for (const p of petsLive) if (Math.abs(p.m.position.x - P.pos.x) < 4 && Math.abs(p.m.position.z - P.pos.z) < 4)
    consider(p.m.position, 2, `${PETS[p.pp.id].icon} ${p.pp.name} streicheln`, () => { p.love = 2.5; sfx('giggle'); msg('❤️ ' + p.pp.name + ' freut sich!'); });
}
function buyPet(id) {
  const d = PETS[id]; S.pets = S.pets || [];
  if (!myProps().length) { msg('Kauf dir zuerst ein Zuhause (Grundstück, Turm, Apartment oder Villa) – dort wohnt dein Haustier.', true); return; }
  if (S.pets.length >= PET_MAX) { msg('Du hast schon ' + PET_MAX + ' Haustiere – mehr passen nicht in dein Zuhause.'); return; }
  if (S.yen < d.price) { msg('Dir fehlen noch ¥' + (d.price - S.yen).toLocaleString('de-DE')); return; }
  S.yen -= d.price; const same = S.pets.filter(p => p.id === id).length;
  S.pets.push({ id, name: d.name + (same ? ' ' + (same + 1) : '') }); sfx('buy'); save();
  const hs = homeSpot(); msg(d.icon + ' ' + d.name + ' gekauft! Es wohnt jetzt bei ' + (hs ? hs.name : 'dir') + '.', true);
}
function petsHTML() {
  const hs = homeSpot(), mine = S.pets || [];
  return `<div class="sub2">🐾 Haustiere (${mine.length}/${PET_MAX})</div><p class="pnote">${hs ? 'Deine Haustiere wohnen bei ' + esc(hs.name) + ' und laufen dort herum. Geh hin und streichle sie (E)!' : 'Haustiere wohnen bei dir zu Hause. Kauf dir zuerst ein Grundstück, einen Turm, ein Apartment oder eine Villa.'}</p>` +
    (mine.length ? `<div class="opts">${mine.map((p, i) => `<button class="opt" data-petfree="${i}">${PETS[p.id].icon} ${esc(p.name)} ✕</button>`).join('')}</div>` : '') +
    Object.entries(PETS).map(([id, d]) => `<div class="scard"><div class="t"><b style="background:${d.c}">${d.icon}</b>${d.name}</div><div class="opts"><button class="opt on" data-petbuy="${id}" ${!hs || S.yen < d.price || mine.length >= PET_MAX ? 'disabled' : ''}>Kaufen ¥${d.price.toLocaleString('de-DE')}</button></div></div>`).join('');
}
function wirePets(b) {
  b.querySelectorAll('[data-petbuy]').forEach(x => x.onclick = () => { buyPet(x.dataset.petbuy); renderPhone(); });
  b.querySelectorAll('[data-petfree]').forEach(x => x.onclick = () => { const p = S.pets[+x.dataset.petfree]; if (!p || !confirm(p.name + ' an ein liebes Tierheim abgeben?')) return; S.pets.splice(+x.dataset.petfree, 1); save(); msg('👋 ' + p.name + ' lebt jetzt in einem schönen Tierheim.'); renderPhone(); });
}
const islChests = [];
function buildIslands() {
  for (const is of ISLANDS) {
    const b = new PB(), R = mulberry(strHash(is.id)), cols = [];
    const col = (x, z, hw, hd, top) => cols.push({ x, z, hw, hd, top });
    const ring = (n, f0, f1, fn) => { for (let i = 0; i < n; i++) { const p = iSpot(is, R() * TAU, f0 + R() * (f1 - f0)); if (p.h > 1.6) fn(p, i); } };
    let ch = iSpot(is, 1.1, .25), lab = iSpot(is, 0, 0);
    if (is.type === 'pirate') {
      ring(16, .25, .8, p => palm(b, p.x, p.h - .2, p.z, .9 + R() * .4, R() * TAU));
      const w = iSpot(is, 2.3, .78), wy = 2.3 + .5; // Schiffswrack am Strand
      b.box('#4a2e18', w.x, w.h + .6, w.z, 12, 2.4, 3.6, wy, 0, .22).box('#5a3a20', w.x, w.h + 1.9, w.z, 11, .2, 3.2, wy, 0, .22).cyl('#4a2e18', w.x + 1, w.h + 3.6, w.z, .22, 4.5, .3, 0, .4);
      b.box('#d8ccb0', w.x + 1.6, w.h + 4.4, w.z + .3, .1, 2.2, 2.6, wy, .2, .3); col(w.x, w.z, 5, 5, w.h + 2.4);
      const k = iSpot(is, 4.1, .42); // Totenkopf-Felsen
      b.sph('#8a8680', k.x, k.h + 3.4, k.z, 4.6, 4.2, 4.2).sph('#151515', k.x + 1.6, k.h + 4.2, k.z + 3.6, 1.1, 1.2, .8).sph('#151515', k.x - 1.6, k.h + 4.2, k.z + 3.6, 1.1, 1.2, .8).sph('#151515', k.x, k.h + 2.8, k.z + 4, .5, .7, .5);
      for (let i = -2; i <= 2; i++) b.box('#d8d4cc', k.x + i * .75, k.h + 1.5, k.z + 3.9, .55, .8, .4);
      col(k.x, k.z, 4.2, 4.2, k.h + 7);
      const hu = iSpot(is, 5.4, .3); // Hütte + Flagge
      b.box('#7a5a32', hu.x, hu.h + 1.4, hu.z, 5, 2.8, 4).pyr('#c8a860', hu.x, hu.h + 2.8, hu.z, 6.2, 2, 5.2).box('#2a1a0e', hu.x, hu.h + 1, hu.z + 2.02, 1.2, 2, .08);
      b.cyl('#5a4028', hu.x + 4, hu.h + 4, hu.z, .12, 8).box('#111111', hu.x + 5.3, hu.h + 7.2, hu.z, 2.6, 1.6, .05).sph('#f0f0f0', hu.x + 5.3, hu.h + 7.35, hu.z + .04, .42, .38, .05);
      for (const s of [-1, 1]) b.box('#f0f0f0', hu.x + 5.3, hu.h + 6.75, hu.z + .04, 1.2, .1, .05, 0, 0, s * .6);
      col(hu.x, hu.z, 2.6, 2.1, hu.h + 2.9);
      for (let i = 0; i < 3; i++) { const c = iSpot(is, 5.9 + i * .25, .6); b.cyl('#1a1a1a', c.x, c.h + .7, c.z, .28, 2.2, Math.PI / 2, 5.9 + i * .25).cyl('#5a3a20', c.x + .5, c.h + .35, c.z, .38, .15, 0, 0, Math.PI / 2).cyl('#5a3a20', c.x - .5, c.h + .35, c.z, .38, .15, 0, 0, Math.PI / 2); }
      const pr = iSpot(is, .6, .8); for (let i = 0; i < 9; i++) { const px = pr.x + Math.sin(.6) * i * 2, pz = pr.z + Math.cos(.6) * i * 2; b.box('#8a6a42', px, 1.6, pz, 2.6, .18, 1.9, .6).cyl('#5a4028', px + 1, .2, pz, .15, 3.2); }
      ch = iSpot(is, 3.2, .2);
    } else if (is.type === 'snow') {
      ring(22, .2, .82, p => { const s = .8 + R() * .5; b.cyl('#4a3626', p.x, p.h + 1, p.z, .2 * s, 2 * s).add(GEO.cone, '#2c4a32', p.x, p.h + 3.6 * s, p.z, 1.8 * s, 3.4 * s, 1.8 * s).add(GEO.cone, '#f4f8fc', p.x, p.h + 4.4 * s, p.z, 1.4 * s, 2.2 * s, 1.4 * s).add(GEO.cone, '#f4f8fc', p.x, p.h + 5.7 * s, p.z, .8 * s, 1.5 * s, .8 * s); });
      const ig = iSpot(is, 2, .3); b.sph('#eef4fa', ig.x, ig.h, ig.z, 3.2, 2.6, 3.2).cyl('#e4eef8', ig.x, ig.h + .8, ig.z + 3, 1, 1.6, Math.PI / 2).sph('#1a2430', ig.x, ig.h + .7, ig.z + 3.85, .7, .8, .2); col(ig.x, ig.z, 2.8, 2.8, ig.h + 2.4);
      const sm = iSpot(is, 3.6, .35); b.sph('#f8fbff', sm.x, sm.h + .8, sm.z, 1.1).sph('#f8fbff', sm.x, sm.h + 2.2, sm.z, .8).sph('#f8fbff', sm.x, sm.h + 3.25, sm.z, .55).add(GEO.cone, '#ff7a1a', sm.x, sm.h + 3.25, sm.z + .7, .1, .5, .1, Math.PI / 2).sph('#111', sm.x + .18, sm.h + 3.4, sm.z + .48, .07).sph('#111', sm.x - .18, sm.h + 3.4, sm.z + .48, .07).box('#c62f2f', sm.x, sm.h + 2.85, sm.z, 1.2, .18, 1.2);
      const po = iSpot(is, 5, .35); b.cyl('#a8d8f0', po.x, po.h + .05, po.z, 7, .1).cyl('#1a3a5a', po.x + 2, po.h + .07, po.z - 1, .6, .1);
      ring(10, .2, .7, p => b.add(GEO.cone, '#9fe0ff', p.x, p.h + .9, p.z, .35, 1.8, .35, R() * .5 - .25, R() * 3, R() * .5 - .25));
      ch = iSpot(is, 1.2, .18);
    } else if (is.type === 'desert') {
      ring(18, .2, .85, p => { const s = .8 + R() * .6; b.cyl('#3f7f3a', p.x, p.h + 1.6 * s, p.z, .32 * s, 3.2 * s).sph('#3f7f3a', p.x, p.h + 3.2 * s, p.z, .32 * s); for (const sd of [-1, 1]) if (R() < .7) b.cyl('#3f7f3a', p.x + sd * .6 * s, p.h + 1.6 * s, p.z, .16 * s, .9 * s, 0, 0, Math.PI / 2).cyl('#3f7f3a', p.x + sd * .95 * s, p.h + 2.2 * s, p.z, .2 * s, 1.2 * s); });
      const py = iSpot(is, 3.8, .35); b.pyr('#d8b870', py.x, py.h - .5, py.z, 26, 17, 26).box('#2a1a0e', py.x, py.h + 1.1, py.z + 12.6, 2, 2.4, .5); col(py.x, py.z, 10, 10, py.h + 10);
      const oa = iSpot(is, .9, .35); b.cyl('#2a8ab8', oa.x, oa.h + .06, oa.z, 6, .12); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; palm(b, oa.x + Math.sin(a) * 7.5, oa.h - .2, oa.z + Math.cos(a) * 7.5, 1, a + Math.PI); }
      const ru = iSpot(is, 5.6, .5); for (let i = 0; i < 6; i++) { const hh = 2 + R() * 4; b.cyl('#c8a868', ru.x + (i % 3) * 3, ru.h + hh / 2, ru.z + (i / 3 | 0) * 4, .5, hh); } b.box('#c8a868', ru.x + 3, ru.h + 6.2, ru.z, 7.6, .7, 1.2);
      const cm = iSpot(is, 2.4, .55); // Kamel
      b.box('#c89860', cm.x, cm.h + 1.9, cm.z, .9, .9, 2.4).sph('#c89860', cm.x, cm.h + 2.6, cm.z, .6, .6, .7).box('#c89860', cm.x, cm.h + 2.6, cm.z + 1.35, .35, 1.4, .35, 0, -.4).box('#c89860', cm.x, cm.h + 3.25, cm.z + 1.75, .4, .4, .7);
      for (const [lx, lz] of [[-.3, -.9], [.3, -.9], [-.3, .9], [.3, .9]]) b.box('#b08850', cm.x + lx, cm.h + .75, cm.z + lz, .2, 1.5, .2);
      ch = iSpot(is, 1.0, .12);
    } else if (is.type === 'volcano') {
      ring(30, .3, .8, p => b.sph(R() < .5 ? '#2a2624' : '#3a3430', p.x, p.h + .3, p.z, .8 + R() * 1.6, .6 + R(), .8 + R() * 1.6, GEO.ico));
      const top = iSpot(is, 0, 0);
      const lava = new T.Mesh(new T.CircleGeometry(is.r * .24, 28), new T.MeshBasicMaterial({ color: 0xff5a10, toneMapped: false })); lava.rotation.x = -Math.PI / 2; lava.position.set(top.x, top.h + 1.2, top.z); scene.add(lava);
      const gl = new T.PointLight(0xff6a20, 2.4, 60, 1.5); gl.position.set(top.x, top.h + 6, top.z); scene.add(gl); is.lava = lava; is.top = new T.Vector3(top.x, top.h + .8, top.z);
      lab = iSpot(is, 2.6, .78); ch = iSpot(is, 2.6, .72);
    } else if (is.type === 'sakura') {
      ring(16, .15, .8, p => { const s = .9 + R() * .4; b.cyl('#5a3d33', p.x, p.h + 1.3 * s, p.z, .22 * s, 2.6 * s).sph('#f4b6cc', p.x, p.h + 3.8 * s, p.z, 2 * s, 1.6 * s, 2 * s, GEO.ico).sph('#f9cddb', p.x + .8 * s, p.h + 4.4 * s, p.z - .4 * s, 1.3 * s, 1.1 * s, 1.3 * s, GEO.ico); });
      const sh = iSpot(is, 0, .05); b.box('#f2eee6', sh.x, sh.h + 1.5, sh.z, 5, 3, 4).pyr('#b02a20', sh.x, sh.h + 3, sh.z, 7, 2.4, 6).box('#c8a050', sh.x, sh.h + .25, sh.z + 3, 4, .5, 2); col(sh.x, sh.z, 2.6, 2.1, sh.h + 3);
      const to = iSpot(is, 0, 1.12); for (const s of [-1, 1]) b.cyl('#d22c1c', to.x + s * 2.6, 3, to.z, .32, 8); b.box('#1a1a1a', to.x, 7.2, to.z, 7.8, .5, .7).box('#d22c1c', to.x, 6.2, to.z, 6.6, .35, .5);
      for (let i = 0; i < 6; i++) { const p = iSpot(is, i * 1.05, .5); b.box('#9a9690', p.x, p.h + .5, p.z, .5, 1, .5).box('#b8b4ac', p.x, p.h + 1.15, p.z, .8, .35, .8).pyr('#8a8680', p.x, p.h + 1.35, p.z, 1, .5, 1); }
      ch = iSpot(is, 3.1, .2);
    } else if (is.type === 'paradise') {
      lab = buildParadise(is, b, col, R); ch = iSpot(is, 4.6, .2);
    } else if (is.type === 'race') { const q = buildRace(is, b, col); lab = q.lab; ch = q.ch; }
    if (is.type !== 'paradise' && is.type !== 'race') { // kleiner Insel-Flughafen (Hubschrauberplatz + Schalter) für Linienflüge
      let hp = null; for (let k = 0; k < 24 && !hp; k++) { const q = iSpot(is, k * .7 + .3, (is.type === 'volcano' ? .76 : .45) + (k % 3) * .08); if (q.h > 1.6 && q.h < 14 && cols.every(c => Math.abs(c.x - q.x) > c.hw + 8 || Math.abs(c.z - q.z) > c.hd + 8) && Math.hypot(q.x - ch.x, q.z - ch.z) > 12) hp = q; }
      if (hp) { b.cyl('#4a4a50', hp.x, hp.h + .1, hp.z, 6, .3).cyl('#f2f2f2', hp.x, hp.h + .27, hp.z, 4.5, .05).cyl('#4a4a50', hp.x, hp.h + .29, hp.z, 4.1, .05).box('#f2f2f2', hp.x, hp.h + .31, hp.z, 2.2, .04, .5).box('#f2f2f2', hp.x - 1.1, hp.h + .31, hp.z, .5, .04, 3).box('#f2f2f2', hp.x + 1.1, hp.h + .31, hp.z, .5, .04, 3);
        b.box('#f6f4ef', hp.x, hp.h + 1.2, hp.z - 8, 3.4, 2.4, 2).box('#1f6fd0', hp.x, hp.h + 2.55, hp.z - 8, 3.8, .3, 2.4); col(hp.x, hp.z - 8, 1.7, 1, hp.h + 2.6);
        islPorts.push({ is, name: 'Insel-Flughafen ' + is.name.replace(/^\S+\s/, ''), pos: new T.Vector3(hp.x, hp.h, hp.z - 6) }); }
    }
    chestAt(b, ch.x, ch.h, ch.z, 0); col(ch.x, ch.z, .75, .5, ch.h + 1);
    islChests.push({ is, pos: new T.Vector3(ch.x, ch.h, ch.z) });
    const m = b.mesh(); scene.add(m);
    for (const c of cols) addCollider(c);
    if (is.type === 'paradise') for (const v of villas) villaLabel(v);
    const lb = makeLabel(is.name, 3.4, { color: '#fff3c0' }); lb.position.set(lab.x, lab.h + (is.type === 'volcano' ? 8 : 14), lab.z); scene.add(lb);
  }
}
const ISL_PRIZE = { paradise: 2500, pirate: 3000, snow: 1800, desert: 1800, volcano: 2200, sakura: 1500 };
function islandInteract(consider) {
  for (const c of islChests) {
    if (Math.abs(c.pos.x - P.pos.x) > 8 || Math.abs(c.pos.z - P.pos.z) > 8) continue;
    const last = (S.islChest || {})[c.is.id] || 0, wait = Math.ceil((last + 600000 - Date.now()) / 60000);
    if (wait > 0) consider(c.pos, 3, `💰 Truhe ist leer – wieder voll in ${wait} min`, () => msg('Die Truhe ist noch leer. Komm später wieder!'));
    else consider(c.pos, 3, '💰 Schatztruhe öffnen', () => {
      (S.islChest || (S.islChest = {}))[c.is.id] = Date.now(); const y = ISL_PRIZE[c.is.type] || 1500;
      S.yen += y; addXp(200); sfx('buy'); particles.emit(c.pos.clone().setY(c.pos.y + 1.2), 90, '#ffd23f', { speed: 8, size: 1.6, life: 1, up: 6 }); msg('💰 Schatz gefunden auf der ' + c.is.name.replace(/^\S+\s/, '') + ': +¥' + y.toLocaleString('de-DE'), true); save();
    });
  }
}
let islT = 0;
function islandTick(dt) {
  if ((islT -= dt) > 0) return; islT = .3;
  const is = islandAt(P.pos.x, P.pos.z, 5);
  if (is) { const f = S.islFound || (S.islFound = []); if (!f.includes(is.id)) { f.push(is.id); S.yen += 500; addXp(150); sfx('buy'); msg('🏝 Neue Insel entdeckt: ' + is.name + '! +¥500 – such die Schatztruhe!', true); save(); } }
  for (const v of ISLANDS) if (v.top && Math.abs(v.x - P.pos.x) < 300 && Math.abs(v.z - P.pos.z) < 300) {
    if (Math.random() < .6) particles.emit(_v.copy(v.top).setY(v.top.y + 3), 3, Math.random() < .5 ? '#555' : '#888', { speed: 2, size: 4, life: 3, up: 9 });
    v.lava.material.color.setHSL(.04 + Math.random() * .02, 1, .5 + Math.random() * .08);
    if (!P.veh && Math.hypot(P.pos.x - v.top.x, P.pos.z - v.top.z) < v.r * .22 && P.pos.y < v.top.y + 2) hurtPlayer(12);
  }
}

/* ---------- Badminton-Hallen: gegen Bertholt (Bot) oder andere Spieler ---------- */
const bmHalls = [];
let BM = null;
const BM_LEN = 6.7, BM_NET = 1.55, BM_G = 7.5, BM_WIN = 7;
const BERTHOLT_CFG = { f: 0, skin: '#f3d2b8', hair: 'messy', hairC: '#c9a25a', eye: '#3a6ea5', outfit: 'school', top: '#ffffff', bottom: '#2f4f8f', shoe: '#f2f2f2', acc1: '#e0a020', shirt: '#ffffff', extras: ['glasses', 'headband'], scale: 1 };
function bmCourtPos(slot) { return { x: -HALF - 1700, y: 40, z: HALF + 1700 + slot * 45 }; }
function buildBadmintonHalls() {
  for (const nm of ['Tokio', 'Osaka', 'Sapporo', 'Fukuoka', 'Sendai', 'Nagoya']) {
    const pl = placeBy[nm]; if (!pl) continue; let spot = null;
    for (let r = pl.size * .55; r < pl.size + 60 && !spot; r += 6) for (let k = 0; k < 24; k++) {
      const a = k / 24 * TAU + 1.3, x = pl.x + Math.sin(a) * r, z = pl.z + Math.cos(a) * r, h = heightAt(x, z);
      if (h < .6 || onRoad(x, z) || onRoad(x + 9, z) || onRoad(x - 9, z) || onRoad(x, z + 9) || onRoad(x, z - 9) || overlapsCollider(x, z, 9, 9, 2, h)) continue;
      if (Math.abs(heightAt(x + 8, z + 8) - h) > 2.5 || Math.abs(heightAt(x - 8, z - 8) - h) > 2.5) continue;
      spot = { x, z, h, yaw: Math.atan2(pl.x - x, pl.z - z) }; break;
    }
    if (!spot) continue;
    const { x, z, h, yaw } = spot, b = new PB();
    b.box('#e8eef4', 0, 3.5, 0, 16, 7, 12).box('#2a6ebb', 0, 7.3, 0, 16.6, .6, 12.6).add(GEO.prism, '#3a7fd0', 0, 8.4, 0, 8.6, 1.6, 6.6, 0, Math.PI / 2)
      .box('#9ad0ff', -5, 4.5, 6.02, 3, 1.6, .05).box('#9ad0ff', 5, 4.5, 6.02, 3, 1.6, .05).box('#3a2a1a', 0, 1.5, 6.02, 2.4, 3, .08)
      .box('#ffffff', 0, 6.2, 6.1, 9, 1.4, .1).box('#2fb35a', 0, 6.2, 6.16, 8.6, 1.05, .05);
    const m = b.mesh(); m.position.set(x, h - .1, z); m.rotation.y = yaw; scene.add(m);
    const fx = x + Math.sin(yaw) * 7.6, fz = z + Math.cos(yaw) * 7.6;
    const lab = makeLabel('🏸 Badmintonhalle', 3, { color: '#b6ffcb' }); lab.position.set(fx, h + 9.6, fz); scene.add(lab);
    const c = Math.cos(yaw), s2 = Math.sin(yaw);
    addCollider({ x, z, hw: Math.abs(8 * c) + Math.abs(6 * s2), hd: Math.abs(8 * s2) + Math.abs(6 * c), top: h + 7.5 });
    bmHalls.push({ name: 'Badmintonhalle ' + nm, front: new T.Vector3(fx, h, fz), x, z, yaw });
  }
  for (let slot = 0; slot < 4; slot++) buildCourt(slot);
}
function buildCourt(slot) {
  const C0 = bmCourtPos(slot), b = new PB();
  b.box('#c98d4e', 0, -.25, 0, 30, .5, 20).box('#2e8b57', 0, .01, 0, BM_LEN * 2, .02, 6.1);
  for (const lx of [-BM_LEN, -1.98, 1.98, BM_LEN]) b.box('#ffffff', lx, .03, 0, .06, .02, 6.1);
  for (const lz of [-3.05, 3.05, 0]) b.box('#ffffff', 0, .03, lz, BM_LEN * 2, .02, .06);
  // Netz
  for (const nz of [-3.2, 3.2]) b.cyl('#d0d0d0', 0, BM_NET / 2, nz, .05, BM_NET);
  b.box('#ffffff', 0, BM_NET - .03, 0, .04, .06, 6.4);
  // Wände, Fenster, Lampen, Bank
  b.box('#e8eef4', 0, 5, -10, 30, 10, .4).box('#e8eef4', -15, 5, 0, .4, 10, 20).box('#e8eef4', 15, 5, 0, .4, 10, 20)
    .box('#9ad0ff', -8, 6.5, -9.75, 6, 2.5, .05).box('#9ad0ff', 8, 6.5, -9.75, 6, 2.5, .05).box('#2fb35a', 0, 8.6, -9.75, 10, 1.2, .05)
    .box('#7a5230', -10, .45, -7.5, 5, .12, 1).box('#555', -12, .22, -7.5, .1, .44, .8).box('#555', -8, .22, -7.5, .1, .44, .8)
    .box('#3a6ea5', 9, .02, -6.5, 4, .03, 2.2);
  for (const lx of [-8, 0, 8]) b.box('#ffffee', lx, 9.6, 0, 3, .15, .6);
  const m = b.mesh(); m.position.set(C0.x, C0.y, C0.z); scene.add(m);
  const net = new T.Mesh(new T.PlaneGeometry(6.4, .75), new T.MeshBasicMaterial({ color: 0x222222, transparent: true, opacity: .45, side: T.DoubleSide }));
  net.rotation.y = Math.PI / 2; net.position.set(C0.x, C0.y + BM_NET - .4, C0.z); scene.add(net);
  addCollider({ x: C0.x, z: C0.z, hw: 15, hd: 10, top: C0.y, bot: C0.y - 3 });
}
function buildRacket() {
  const g = new T.Group(), M = c => new T.MeshStandardMaterial({ color: c, roughness: .5, metalness: .3 });
  const h = new T.Mesh(new T.CylinderGeometry(.018, .018, .62, 6), M('#222')); h.rotation.x = Math.PI / 2; h.position.z = .2; g.add(h);
  const grip = new T.Mesh(new T.CylinderGeometry(.026, .026, .2, 6), M('#2fb35a')); grip.rotation.x = Math.PI / 2; grip.position.z = -.05; g.add(grip);
  const fr = new T.Mesh(new T.TorusGeometry(.13, .012, 5, 20), M('#e63b2e')); fr.position.z = .62; fr.scale.set(1, .8, 1.25); fr.rotation.y = Math.PI / 2; g.add(fr);
  const st = new T.Mesh(new T.CircleGeometry(.125, 16), new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .35, side: T.DoubleSide })); st.position.z = .62; st.scale.set(1, .8, 1.25); st.rotation.y = Math.PI / 2; g.add(st);
  return g;
}
function bmGiveRacket(h) { const r = buildRacket(); r.position.set(0, -.26, .02); r.rotation.x = -.35; h.eR.add(r); h.racket = r; if (h.katana) h.katana.visible = false; if (h.katana2) h.katana2.visible = false; }
function bmTakeRacket(h) { if (h && h.racket) { h.racket.parent.remove(h.racket); h.racket = null; } if (h && h.katana) h.katana.visible = true; if (h && h.katana2) h.katana2.visible = true; }
function openBadminton(hall) {
  const list = [...others.values()].filter(o => !o.bm);
  $('bmT').textContent = '🏸 ' + (hall ? hall.name : 'Badminton');
  $('bmB').innerHTML = `<p class="pnote">Spiel bis ${BM_WIN} Punkte. Bewegen: Joystick/A-D · Schlagen: Schlag/Klick · Springen + Schlag = Schmetterball · Runter + Schlag = Stoppball</p>
    <button class="bmbig" id="bmBot">🤓 Gegen Bertholt spielen <small>Sieg: +¥400</small></button>
    <div class="sub2">Andere Spieler herausfordern</div>
    ${NET.ws && list.length ? list.map(o => `<button class="opt" data-bminv="${o.id}">🏸 ${esc(o.name)}</button>`).join('') : '<p class="pnote">Gerade ist niemand online (Online-Modus muss an sein).</p>'}`;
  openUI('bmm');
  $('bmBot').onclick = () => { closeUI(); startBM('bot', null, true, Math.floor(rand() * 4)); };
  $('bmB').querySelectorAll('[data-bminv]').forEach(b => b.onclick = () => {
    const id = +b.dataset.bminv, slot = Math.floor(rand() * 4); BM_PENDING = { id, slot, hall: P.pos.clone() };
    netSend({ t: 'bm', to: id, d: { k: 'inv', slot } }); closeUI(); msg('Herausforderung gesendet …');
  });
}
let BM_PENDING = null;
function bmNet(m) {
  const d = m.d || {}, from = m.from;
  if (d.k === 'inv') {
    if (BM || P.veh || P.dead > 0) { netSend({ t: 'bm', to: from, d: { k: 'no' } }); return; }
    $('bmT').textContent = '🏸 Herausforderung!';
    $('bmB').innerHTML = `<p style="font-size:17px"><b>${esc(m.name || 'Jemand')}</b> fordert dich zu Badminton heraus!</p><div class="opts"><button class="opt on" id="bmYes">Annehmen</button><button class="opt" id="bmNo">Ablehnen</button></div>`;
    openUI('bmm');
    $('bmYes').onclick = () => { closeUI(); netSend({ t: 'bm', to: from, d: { k: 'acc', slot: d.slot } }); startBM('pvp', from, false, d.slot | 0); };
    $('bmNo').onclick = () => { closeUI(); netSend({ t: 'bm', to: from, d: { k: 'no' } }); };
    return;
  }
  if (d.k === 'acc' && BM_PENDING && BM_PENDING.id === from && !BM) { const pd = BM_PENDING; BM_PENDING = null; startBM('pvp', from, true, pd.slot); return; }
  if (d.k === 'no' && BM_PENDING && BM_PENDING.id === from) { BM_PENDING = null; msg((m.name || 'Der Spieler') + ' hat abgelehnt.'); return; }
  if (!BM || BM.opp !== from) return;
  const sh = BM.sh;
  if (d.k === 'hit' || (d.k === 'st' && !BM.host && G.time - BM.myHitT > .35)) { Object.assign(sh, { x: +d.x || 0, y: +d.y || 0, vx: +d.vx || 0, vy: +d.vy || 0, hold: d.hold === undefined ? -1 : d.hold | 0 }); if (d.k === 'hit') { sh.last = d.side | 0; sh.netDone = false; sfx('punch'); } }
  if (d.k === 'pt' && !BM.host) { BM.score = [d.a | 0, d.b | 0]; sh.hold = d.srv | 0; BM.srv = d.srv | 0; if (d.win === 0 || d.win === 1) bmFinish(d.win); }
  if (d.k === 'end') { msg('Dein Gegner hat das Spiel verlassen.'); endBM(); }
}
function startBM(mode, opp, host, slot) {
  if (P.veh) exitVehicle();
  const C0 = bmCourtPos(slot);
  BM = { mode, opp, host, slot, C0, side: host ? 0 : 1, score: [0, 0], srv: 0, sh: { x: 0, y: 1, vx: 0, vy: 0, hold: 0, last: 0, netDone: false }, back: P.pos.clone(), swingT: 0, vy: 0, py: 0, myHitT: -9, sendT: 0, over: null, bot: null, msgT: 0 };
  P.pos.set(C0.x + (BM.side ? 4 : -4), C0.y, C0.z); P.vel.set(0, 0, 0); P.fly = false;
  bmGiveRacket(P.model);
  if (mode === 'bot') {
    const h = buildHumanoid(BERTHOLT_CFG); scene.add(h.root); bmGiveRacket(h);
    const lab = makeLabel('Bertholt', .5, { color: '#b6ffcb', bg: 'rgba(20,14,26,.7)' }); scene.add(lab);
    BM.bot = { h, x: 4, y: 0, vy: 0, swingT: 0, reactT: 0, lab, wantX: 4 };
  }
  $('bmhud').classList.remove('hide'); bmHud();
  msg(mode === 'bot' ? '🏸 Bertholt: „Ich bin der beste Badmintonspieler der Welt!“' : '🏸 Badminton-Duell startet!', true);
}
function endBM() {
  if (!BM) return; const b = BM;
  if (b.mode === 'pvp' && !b.over) netSend({ t: 'bm', to: b.opp, d: { k: 'end' } });
  if (b.bot) { scene.remove(b.bot.h.root); scene.remove(b.bot.lab); if (b.bot.say) scene.remove(b.bot.say); }
  if (b.shMesh) scene.remove(b.shMesh);
  bmTakeRacket(P.model); BM = null; $('bmhud').classList.add('hide');
  P.pos.copy(b.back); P.pos.y = groundAt(P.pos.x, P.pos.z) + .5; P.vel.set(0, 0, 0); P.model.root.rotation.set(0, P.face, 0);
}
function bmHud() {
  if (!BM) return; const me = BM.side, opn = BM.mode === 'bot' ? 'Bertholt' : ((others.get(BM.opp) || {}).name || 'Gegner');
  $('bmhud').innerHTML = `<b>Du ${BM.score[me]}</b> : <b>${BM.score[1 - me]} ${esc(opn)}</b><small>${BM.over ? '' : BM.sh.hold === me ? 'Dein Aufschlag – drück Schlag!' : 'Bis ' + BM_WIN + ' Punkte'}</small><button id="bmQuit">Verlassen</button>`;
  $('bmQuit').onclick = endBM;
}
// Flugbahn berechnen, die über das Netz geht und bei tx landet
function bmShot(x0, y0, tx, vy0) {
  for (let vy = vy0; vy < 16; vy += .5) {
    const t = (vy + Math.sqrt(vy * vy + 2 * BM_G * Math.max(.1, y0))) / BM_G, vx = (tx - x0) / t;
    const tn = -x0 / vx; if (tn <= 0 || tn > t) return { vx, vy };
    const yn = y0 + vy * tn - .5 * BM_G * tn * tn; if (yn > BM_NET + .25) return { vx, vy };
  }
  return { vx: (tx - x0) / 1.6, vy: 12 };
}
function bmHitFrom(side, px, py, kind) {
  const sh = BM.sh, dir = side ? -1 : 1;
  let tx, vy0;
  if (kind === 'smash') { tx = dir * (3 + rand() * 3); vy0 = -3; }
  else if (kind === 'drop') { tx = dir * (.8 + rand() * 1.2); vy0 = 3; }
  else if (kind === 'serve') { tx = dir * (4.5 + rand() * 1.8); vy0 = 8; }
  else { tx = dir * (3.8 + rand() * 2.6); vy0 = 7; }
  if (kind === 'miss') { tx = dir * (BM_LEN + 1 + rand() * 2); vy0 = 8; }
  if (kind === 'net') { const t = .55; sh.x = px + dir * .5; sh.y = py; sh.vx = (-sh.x) / t; sh.vy = .5; }
  else { const s = bmShot(px + dir * .5, py, tx, vy0); sh.x = px + dir * .5; sh.y = py; sh.vx = s.vx; sh.vy = s.vy; }
  sh.hold = -1; sh.last = side; sh.netDone = false; sfx(kind === 'smash' ? 'boom' : 'punch');
  if (kind === 'smash') { C.shake = .2; particles.emit(_v.set(BM.C0.x + sh.x, BM.C0.y + sh.y, BM.C0.z), 14, '#ffffff', { speed: 5, size: .6, life: .3 }); }
}
function bmPoint(winSide) {
  if (BM.over) return; BM.score[winSide]++; BM.sh.hold = winSide; BM.srv = winSide; BM.sh.vx = BM.sh.vy = 0;
  const [a, b] = BM.score, done = (a >= BM_WIN || b >= BM_WIN) && Math.abs(a - b) >= 2 ? (a > b ? 0 : 1) : (a >= BM_WIN + 3 || b >= BM_WIN + 3 ? (a > b ? 0 : 1) : -1);
  sfx(winSide === BM.side ? 'coin' : 'hit');
  if (BM.mode === 'pvp') netSend({ t: 'bm', to: BM.opp, d: { k: 'pt', a, b, srv: winSide, win: done } });
  if (BM.mode === 'bot' && done < 0 && rand() < .5) bmSay(winSide === 1 ? pick(['Haha! Zu langsam!', 'Bertholt ist unschlagbar!', 'Das war Technik!']) : pick(['Das zählt nicht!', 'Mein Schläger ist kaputt!', 'Glück gehabt…']));
  if (done >= 0) bmFinish(done);
  bmHud();
}
function bmSay(t) { if (!BM || !BM.bot) return; if (BM.bot.say) scene.remove(BM.bot.say); BM.bot.say = makeLabel('💬 ' + t, .45, { bg: 'rgba(255,255,255,.92)', color: '#17121c', stroke: null }); BM.bot.sayT = 2.6; scene.add(BM.bot.say); }
function bmFinish(win) {
  BM.over = { win, t: 0 }; const iWon = win === BM.side;
  if (iWon) { const pr = BM.mode === 'bot' ? 400 : 600; S.yen += pr; addXp(150); save(); msg('🏆 Gewonnen! +¥' + pr + (BM.mode === 'bot' ? ' – Bertholt muss jetzt Liegestütze machen!' : ''), true); if (BM.bot) bmSay('Waaas?! Okay… Liegestütze…'); }
  else { msg(BM.mode === 'bot' ? '😤 Bertholt hat gewonnen! Du musst Liegestütze machen!' : 'Verloren! Ab zu den Liegestützen!', true); if (BM.bot) bmSay('BERTHOLT GEWINNT! Und jetzt: Liegestütze, du!'); }
  bmHud();
  setTimeout(() => { if (!BM || !BM.over) return; $('bmT').textContent = iWon ? '🏆 Gewonnen!' : '😤 Verloren'; $('bmB').innerHTML = `<p style="font-size:18px">${BM.score[BM.side]} : ${BM.score[1 - BM.side]}</p><div class="opts">${BM.mode === 'bot' ? '<button class="opt on" id="bmAgain">Nochmal gegen Bertholt</button>' : ''}<button class="opt" id="bmLeave">Halle verlassen</button></div>`; openUI('bmm');
    const ag = $('bmAgain'); if (ag) ag.onclick = () => { closeUI(); const sl = BM.slot; endBM(); startBM('bot', null, true, sl); };
    $('bmLeave').onclick = () => { closeUI(); endBM(); }; }, 7000);
}
// Pose für Liegestütze (fail = Bertholt schafft es nicht hoch)
function pushupPose(t, fail) {
  let up;
  if (!fail) up = (Math.cos(t * 4.2) + 1) / 2;
  else { const c = t % 3.2; up = c < .6 ? 1 - c / .6 : c < 2.2 ? .25 + Math.sin(c * 40) * .04 : c < 2.5 ? 0 : (c - 2.5) / .7; if (c > 2.2 && c < 2.5) up = -.3; }
  return up;
}
function bmPlace(h, x, y, z, face) { h.root.position.set(x, y, z); h.root.rotation.y = face; }
function bmUpdate(dt) {
  const b = BM, C0 = b.C0, sh = b.sh, me = b.side, dir = me ? -1 : 1;
  b.sendT -= dt;
  // --- eigener Spieler
  if (!b.over) {
    let px = P.pos.x - C0.x; px += inp.mx * 6.2 * dt; px = me ? clamp(px, .45, BM_LEN) : clamp(px, -BM_LEN, -.45);
    if (inp.jump && b.py <= 0) b.vy = 6.5; b.vy -= 22 * dt; b.py = Math.max(0, b.py + b.vy * dt); if (b.py <= 0) b.vy = 0;
    P.pos.set(C0.x + px, C0.y + b.py, C0.z); P.vel.set(inp.mx * 6.2, 0, 0); P.face = me ? -Math.PI / 2 : Math.PI / 2; P.onGround = b.py <= 0;
    b.swingT = Math.max(0, b.swingT - dt);
    if (pressed.has('attack') && b.swingT <= 0) {
      b.swingT = .32; P.punch = 1; P.side = 1;
      const rx = px + dir * .35, ry = b.py + 1.95;
      if (sh.hold === me) { bmHitFrom(me, px, b.py + 1.5, 'serve'); b.myHitT = G.time; if (b.mode === 'pvp') netSend({ t: 'bm', to: b.opp, d: { k: 'hit', x: sh.x, y: sh.y, vx: sh.vx, vy: sh.vy, side: me } }); }
      else if (sh.hold < 0 && Math.hypot(sh.x - rx, (sh.y - ry) * .8) < 1.7 && Math.sign(sh.x || dir) !== dir) {
        const kind = b.py > .35 && sh.y > 2.2 ? 'smash' : inp.down ? 'drop' : 'clear';
        bmHitFrom(me, px, Math.max(sh.y, .5), kind); b.myHitT = G.time;
        if (b.mode === 'pvp') netSend({ t: 'bm', to: b.opp, d: { k: 'hit', x: sh.x, y: sh.y, vx: sh.vx, vy: sh.vy, side: me } });
        if (kind === 'smash') msg('💥 Schmetterball!');
      }
    }
  }
  P.punch = Math.max(0, P.punch - dt * 3.2);
  // --- Bertholt (Bot)
  const bt = b.bot;
  if (bt && !b.over) {
    if (sh.hold < 0 && sh.vx > 0) { // vorhersagen, wo der Ball landet
      let x = sh.x, y = sh.y, vx = sh.vx, vy = sh.vy; for (let i = 0; i < 200 && y > 1.6; i++) { vy -= BM_G * .02; x += vx * .02; y += vy * .02; } bt.wantX = clamp(x - .3, .6, BM_LEN);
    } else bt.wantX = sh.hold === 1 ? 4 : 3.6;
    bt.x += clamp(bt.wantX - bt.x, -5.2 * dt, 5.2 * dt);
    bt.swingT = Math.max(0, bt.swingT - dt); bt.reactT -= dt;
    if (sh.hold === 1) { if (bt.reactT < -1.3) { bt.swingT = .32; bt.h.punch = 1; bmHitFrom(1, bt.x, 1.5, 'serve'); bt.reactT = 0; } }
    else if (sh.hold < 0 && sh.x > 0 && sh.vx > 0 && bt.swingT <= 0 && Math.hypot(sh.x - (bt.x - .35), sh.y - 1.95) < 1.5) {
      bt.swingT = .32; bt.h.punch = 1; const r = rand();
      const kind = r < .12 ? (rand() < .5 ? 'miss' : 'net') : sh.y > 2.3 && bt.x < 3 && rand() < .5 ? 'smash' : rand() < .25 ? 'drop' : 'clear';
      bmHitFrom(1, bt.x, Math.max(sh.y, .5), kind);
    }
  }
  // --- Federball fliegt
  const authority = b.mode === 'bot' || b.host;
  if (sh.hold >= 0) {
    const hx = sh.hold === me ? P.pos.x - C0.x : bt ? bt.x : (others.get(b.opp) ? others.get(b.opp).pos.x - C0.x : (me ? -4 : 4));
    sh.x = hx + (sh.hold ? -.4 : .4); sh.y = 1.3; sh.vx = sh.vy = 0;
  } else if (!b.over) {
    const ox = sh.x;
    sh.vy -= BM_G * dt; sh.x += sh.vx * dt; sh.y += sh.vy * dt;
    if (!sh.netDone && Math.sign(ox) !== Math.sign(sh.x) && sh.y < BM_NET) { sh.netDone = true; sh.x = ox; sh.vx = 0; sh.vy = Math.min(sh.vy, 0); sfx('hit'); }
    if (sh.y <= 0) {
      sh.y = 0; sh.vx = sh.vy = 0;
      if (authority) {
        const out = Math.abs(sh.x) > BM_LEN + .05, landSide = sh.x < 0 ? 0 : 1;
        bmPoint(out ? 1 - sh.last : 1 - landSide);
      } else sh.hold = -2; // wartet auf den Punkt vom Gastgeber
    }
  }
  if (b.mode === 'pvp' && b.host && b.sendT <= 0) { b.sendT = .2; netSend({ t: 'bm', to: b.opp, d: { k: 'st', x: sh.x, y: sh.y, vx: sh.vx, vy: sh.vy, hold: sh.hold } }); }
  // --- Federball zeichnen
  if (!b.shMesh) { const g = new T.Group(); const cork = new T.Mesh(GEO.sphL, new T.MeshStandardMaterial({ color: '#ffffff' })); cork.scale.setScalar(.06); g.add(cork); const sk = new T.Mesh(new T.ConeGeometry(.08, .14, 10, 1, true), new T.MeshStandardMaterial({ color: '#f4f4f4', side: T.DoubleSide })); sk.rotation.z = Math.PI / 2; sk.position.x = -.09; g.add(sk); g.scale.setScalar(1.6); scene.add(g); b.shMesh = g; }
  b.shMesh.position.set(C0.x + sh.x, C0.y + sh.y, C0.z); b.shMesh.rotation.z = Math.atan2(sh.vy, sh.vx || .001) + (sh.vx < 0 ? 0 : 0); if (Math.abs(sh.vx) > .1) b.shMesh.rotation.y = sh.vx > 0 ? 0 : Math.PI;
  b.shMesh.visible = !b.over;
  // --- Siegesanimation: Gewinner jubelt, Verlierer macht im Hintergrund Liegestütze
  const ov = b.over;
  if (ov) {
    ov.t += dt; const iWon = ov.win === me, cheer = { speed: 0, gest: { g: 3, t: .55 + Math.sin(ov.t * 6) * .15 } };
    const bgZ = C0.z - 3.2, fail = !!bt && iWon;
    if (iWon) { bmPlace(P.model, P.pos.x, C0.y + Math.abs(Math.sin(ov.t * 5)) * .4, C0.z + 1.5, 0); animH(P.model, dt, cheer); }
    else { const up = pushupPose(ov.t, false); bmPlace(P.model, C0.x - 2, C0.y, bgZ, Math.PI / 2); animH(P.model, dt, { pushup: up }); }
    if (bt) {
      if (!iWon) { bmPlace(bt.h, C0.x + 1, C0.y + Math.abs(Math.sin(ov.t * 5)) * .4, C0.z + 1.5, 0); animH(bt.h, dt, cheer); }
      else { bmPlace(bt.h, C0.x + 2, C0.y, bgZ, -Math.PI / 2); animH(bt.h, dt, { pushup: pushupPose(ov.t, true) }); }
    }
  } else {
    bmPlace(P.model, P.pos.x, P.pos.y, P.pos.z, P.face);
    animH(P.model, dt, { speed: Math.abs(inp.mx) * 6, air: b.py > .05, punch: P.punch, side: 1 });
    if (bt) { bt.h.punch = Math.max(0, (bt.h.punch || 0) - dt * 3.2); bmPlace(bt.h, C0.x + bt.x, C0.y, C0.z, -Math.PI / 2); animH(bt.h, dt, { speed: Math.abs(bt.wantX - bt.x) > .1 ? 5 : 0, punch: bt.h.punch, side: 1 }); }
  }
  if (P.model.racket) P.model.racket.rotation.x = P.punch > 0 ? -.35 + Math.sin(P.punch * Math.PI) * 1.6 : -.35;
  if (bt) { if (bt.h.racket) bt.h.racket.rotation.x = bt.h.punch > 0 ? -.35 + Math.sin(bt.h.punch * Math.PI) * 1.6 : -.35; bt.lab.position.set(bt.h.root.position.x, bt.h.root.position.y + 2.3, bt.h.root.position.z);
    if (bt.say) { bt.sayT -= dt; bt.say.position.set(bt.h.root.position.x, bt.h.root.position.y + 2.9, bt.h.root.position.z); if (bt.sayT <= 0) { scene.remove(bt.say); bt.say = null; } } }
  b.msgT -= dt; if (b.msgT <= 0) { b.msgT = .25; bmHud(); }
}
function bmCamera() {
  const C0 = BM.C0, ov = BM.over;
  camera.position.set(C0.x + (ov ? .5 : 0), C0.y + (ov ? 2.4 : 4.2), C0.z + (ov ? 6.5 : 12.5)); camera.lookAt(C0.x + (ov ? .5 : 0), C0.y + (ov ? .8 : 1.8), C0.z - (ov ? 2 : 0));
}
/* ---------- Häfen mit Bootsladen ---------- */
const harbors = [];
function buildHarbors() {
  for (const nm of ['Tokio', 'Osaka', 'Fukuoka', 'Hakodate', 'Kagoshima', 'Hiroshima', 'Niigata', 'Sendai', 'Kochi', 'Kushiro']) {
    const pl = placeBy[nm]; if (!pl) continue; let found = null;
    outer: for (let r = (pl.size || 40) + 10; r < 340; r += 9) for (let k = 0; k < 40; k++) {
      const a = k / 40 * TAU + r * .01, dx = Math.sin(a), dz = Math.cos(a), x = pl.x + dx * r, z = pl.z + dz * r, h = heightAt(x, z);
      if (h < .4 || h > 4) continue;
      if (heightAt(x + dx * 14, z + dz * 14) > -1.5 || heightAt(x + dx * 26, z + dz * 26) > -2 || heightAt(x + dx * 7, z + dz * 7) > 2) continue;
      if (heightAt(x - dx * 10, z - dz * 10) < .2 || onRoad(x, z) || overlapsCollider(x, z, 6, 6, 1, h)) continue;
      found = { x, z, h, dx, dz, yaw: Math.atan2(dx, dz) }; break outer;
    }
    if (!found) continue;
    const { x, z, h, dx, dz, yaw } = found, g = new T.Group(); g.position.set(x, h, z); g.rotation.y = yaw; scene.add(g);
    const b = new PB();
    // Laden (Rückseite zur Stadt, Tür zum Wasser)
    b.box('#e9e1cf', 0, 2, -6, 8, 4, 6).box('#1f4e9c', 0, 4.25, -6, 8.8, .5, 6.8).box('#3a2a1a', 0, 1.3, -2.95, 1.6, 2.6, .1).box('#9ad0ff', -2.6, 2.2, -2.95, 1.8, 1.2, .1).box('#9ad0ff', 2.6, 2.2, -2.95, 1.8, 1.2, .1)
      .box('#f2f2f2', 0, 5.2, -3.3, 6, 1.3, .2).box('#c62f2f', 0, 5.2, -3.18, 5.6, 1, .05);
    // Steg ins Wasser
    const L = 26; b.box('#8a6a45', 0, .1, L / 2 - 1, 3.2, .3, L + 2);
    for (let i = 0; i < 7; i++) for (const sx of [-1.5, 1.5]) b.cyl('#5a4030', sx, -2.5, i * 4, .18, 5.5);
    b.box('#d0c090', 4.5, .1, 10, 6, .3, 2.2).box('#d0c090', -4.5, .1, 16, 6, .3, 2.2);
    const m = b.mesh(); g.add(m);
    const lab = makeLabel('⚓ Bootsladen', 3, { color: '#9ad0ff' }); lab.position.set(x - dx * 3.3, h + 7.4, z - dz * 3.3); scene.add(lab);
    // Ausstellungs-Boote am Steg (nur Deko)
    for (const [kind, lx, lz, col] of [['wasen', 6, 18, null], ['fischer', -6, 9, '#1f4e9c'], ['kitsune', 9, 30, '#e0b050']]) {
      const sm = makeShip(kind, col || '#c62f2f'); scene.remove(sm); sm.position.set(lx, -h + .05, lz); sm.rotation.y = 0; g.add(sm); sm.userData.bob = Math.random() * 6;
    }
    addCollider({ x: x - dx * 6, z: z - dz * 6, hw: 4.6, hd: 4.6, top: h + 4.5 });
    const front = new T.Vector3(x - dx * 2.2, h, z - dz * 2.2);
    harbors.push({ name: 'Hafen ' + nm, front, g, x, z });
  }
}
function findVehicle() {
  let best = null, bd = 1e9;
  for (const c of cars) { const d = c.mesh.position.distanceTo(P.pos); if (d < 4.5 && d < bd) { bd = d; best = c; } }
  for (const p of planes) { const d = p.pos.distanceTo(P.pos); if (d < 8 && d < bd) { bd = d; best = p; } }
  return best;
}
function propCount() { return S.owned.length + S.towers.length + (S.villas || []).length; }
function propMax() { return isAdmin() ? 2 : 1; } // Admins dürfen 2 Zuhause haben
function propBlock() { const pr = myProps(), mx = propMax(); if (pr.length < mx) return false; msg(mx > 1 ? 'Als Admin kannst du 2 Zuhause haben – du hast schon: ' + pr.map(p => p.name).join(' und ') + '. Verkaufe zuerst eins (Handy → 🏠 Mein Haus).' : 'Du kannst nur ein Zuhause haben (Grundstück, Turm, Apartment oder Villa) – du hast schon: ' + pr[0].name + '. Verkaufe es zuerst (Handy → 🏠 Mein Haus).', true); return true; }
function removeCollider(c) {
  const i = colliders.indexOf(c); if (i >= 0) colliders.splice(i, 1);
  for (let x = Math.floor((c.x - c.hw) / CG); x <= Math.floor((c.x + c.hw) / CG); x++) for (let z = Math.floor((c.z - c.hd) / CG); z <= Math.floor((c.z + c.hd) / CG); z++) { const l = colGrid.get(x * 100000 + z); if (l) { const j = l.indexOf(c); if (j >= 0) l.splice(j, 1); } }
}
function sellProp(pr) {
  const back = Math.round(pr.price * .75 / 10) * 10;
  if (pr.kind === 'plot') {
    const p = pr.ref, t = temples.find(q => q.plotId === p.id);
    if (t) { scene.remove(t.mesh); if (t.lab) scene.remove(t.lab); for (const c of t.cols || []) removeCollider(c); temples.splice(temples.indexOf(t), 1); }
    p.owned = false; S.owned = S.owned.filter(id => id !== p.id); scene.add(p.mesh); p.label.visible = true; p.label.userData.off = false;
  } else if (pr.kind === 'villa' || pr.kind === 'apt') {
    const v = pr.ref; v.owned = false; S.villas = (S.villas || []).filter(id => id !== v.id); villaLabel(v);
  } else {
    const t = pr.ref; t.owned = false; S.towers = S.towers.filter(id => id !== t.id);
    scene.remove(t.label); t.label = makeLabel(t.name + '  ¥' + t.price.toLocaleString('de-DE'), 2.2, { color: '#fff', bg: 'rgba(31,111,208,.9)', stroke: null }); t.label.position.copy(t.front).setY(t.y0 + 7.4); scene.add(t.label);
  }
  S.yen += back; sfx('coin'); save(); msg('🏷 ' + pr.name + ' verkauft! +¥' + back.toLocaleString('de-DE') + ' – jetzt kannst du etwas Neues kaufen.', true);
}
function buyPlot(p) {
  if (propBlock()) return;
  if (S.yen < p.price) { msg('Dir fehlen noch ¥' + (p.price - S.yen)); return; }
  S.yen -= p.price; sfx('buy'); ownPlot(p, true); save();
}
function ownPlot(p, fx) {
  p.owned = true; if (!S.owned.includes(p.id)) S.owned.push(p.id);
  scene.remove(p.mesh); p.label.visible = false; p.label.userData.off = true;
  const c0 = colliders.length, t = placeTempleAt(p.x, p.z, p.yaw, 'owned', { name: 'Dein Tempel in ' + p.place.name, place: p.place, kind: 'owned', plotId: p.id });
  t.cols = colliders.slice(c0); temples.push(t);
  const lab = makeLabel('Dein Tempel', 3.4, { color: '#ffd23f' }); lab.position.set(t.front.x, t.y + 14, t.front.z); scene.add(lab); t.lab = lab;
  if (fx) { particles.emit(_v.set(p.x, p.y + 6, p.z), 120, '#ffd23f', { speed: 12, size: 2, life: 1.2, up: 4 }); msg('Du besitzt jetzt einen eigenen Tempel in ' + p.place.name + '! Er bringt dir Yen.', true); }
}

/* ================= UI ================= */
function msg(t, big) { const d = document.createElement('div'); d.className = 'panel'; d.textContent = t; if (big) d.style.color = '#ffd23f'; $('msgs').appendChild(d); setTimeout(() => d.remove(), 3300); while ($('msgs').children.length > 4) $('msgs').firstChild.remove(); }
function openUI(name) {
  G.ui = name; $(name === 'map' ? 'mapm' : name).classList.remove('hide');
  if (locked && name !== 'pause') { try { document.exitPointerLock(); } catch (e) { } }
  if (name === 'map') { mapOpenReset(); drawBigMap(); MZ.iv = MZ.iv || setInterval(() => { if (G.ui === 'map') drawBigMap(); }, 120); }
  if (name === 'map') $('mapm').onclick = e => { if (e.target.id === 'mapm' || e.target.closest('[data-close]')) closeUI(); };
}
function closeUI() {
  if (!G.ui) return; if (G.ui === 'brawl') brCleanup(); $(G.ui === 'map' ? 'mapm' : G.ui).classList.add('hide'); G.ui = null;
  for (const k in keys) keys[k] = false;
  setTimeout(relock, 0);
}
document.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', e => { e.stopPropagation(); closeUI(); }));
$('pause').addEventListener('click', e => { if (e.target.id === 'tomenu') return; closeUI(); relock(); });
$('tomenu').addEventListener('click', e => { e.stopPropagation(); save(); closeUI(); toMenu(); if (NET.ws) { NET.on = false; NET.ws.close(); } });
let shopTab = 'mine', shopTemple = null;
function openShop(t) { shopTemple = t; $('shopt').textContent = t.name; renderShop(); openUI('shop'); }
function renderShop() {
  $('shopy').textContent = '¥ ' + S.yen;
  const tabs = [['mine', 'Meine Kräfte (' + S.powers.length + ')'], ['magic', 'Zauberkräfte'], ['anime', 'Anime-Kräfte'], ['katana', 'Katanas'], ['plane', 'Flugzeuge']];
  $('tabs').innerHTML = tabs.map(([id, n]) => `<button data-t="${id}" class="${id === shopTab ? 'on' : ''}">${n}</button>`).join('');
  $('tabs').querySelectorAll('button').forEach(b => b.onclick = () => { shopTab = b.dataset.t; renderShop(); });
  let items;
  if (shopTab === 'katana') {
    $('items').innerHTML = `<p style="grid-column:1/-1;margin:0;opacity:.85">Mit einem Katana schlägst du mit Klick / Angriff statt mit der Faust zu. <b>X</b> steckt es weg oder zieht es. Jedes Katana kann bis Stufe ${MAXLVL} verbessert werden.</p>` + KATANAS.filter(k => !k.hidden || S.katanas.includes(k.id)).map(k => {
      const own = S.katanas.includes(k.id), lv = katLvl(k.id), eq = S.katana === k.id, cost = katUpCost(k.id);
      const info = own ? `<div class="p">Stufe ${lv}/${MAXLVL} · Schaden ${Math.round(katDmg(k.id))}</div>` : `<div class="p">¥ ${k.price} · Schaden ${k.dmg}</div>`;
      const btns = own ? `<div style="display:flex;gap:6px"><button data-keq="${k.id}" style="flex:1;font-size:13px;padding:8px 4px;background:${eq ? '#2f6d3a' : '#33293b'}">${eq ? '✓ In der Hand' : 'Ausrüsten'}</button>${lv < MAXLVL ? `<button data-kup="${k.id}" style="flex:1;font-size:13px;padding:8px 4px" ${S.yen < cost ? 'disabled' : ''}>Stufe ${lv + 1}: ¥${cost}</button>` : '<button disabled style="flex:1">Max</button>'}</div>`
        : `<button data-kid="${k.id}" ${S.yen < k.price ? 'disabled' : ''}>${S.yen < k.price ? 'Zu teuer' : 'Kaufen'}</button>`;
      return `<div class="item"><div class="t"><i style="background:${k.glow || k.blade}"></i>${k.name}</div><p>${k.desc}</p>${info}${btns}</div>`;
    }).join('');
    $('items').querySelectorAll('button[data-kid]').forEach(b => b.onclick = () => buyKatana(b.dataset.kid));
    $('items').querySelectorAll('button[data-kup]').forEach(b => b.onclick = () => { const id = b.dataset.kup, c = katUpCost(id); if (S.yen < c || katLvl(id) >= MAXLVL) return; S.yen -= c; S.lvl['k:' + id] = katLvl(id) + 1; sfx('buy'); msg(KAT[id].name + ' ist jetzt Stufe ' + S.lvl['k:' + id] + '!', true); renderShop(); save(); });
    $('items').querySelectorAll('button[data-keq]').forEach(b => b.onclick = () => { const id = b.dataset.keq; S.katana = S.katana === id ? null : id; P.sheathed = false; attachKatana(); renderShop(); save(); });
    return;
  }
  if (shopTab !== 'plane') {
    const list = shopTab === 'mine' ? S.powers.map(id => POW[id]) : POWERS.filter(p => p.cat === shopTab);
    const head = shopTab === 'mine' ? `<p style="grid-column:1/-1;margin:0;opacity:.85">Ausgerüstet: ${S.equip.length}/${SLOTS} Plätze (Tasten 1–${SLOTS}). Jede Kraft kann bis Stufe ${MAXLVL} verbessert werden.</p>` + (S.powers.length ? '' : '<p style="grid-column:1/-1">Du hast noch keine Kräfte. Kaufe welche unter Zauberkräfte oder Anime-Kräfte.</p>') : `<p style="grid-column:1/-1;margin:0;opacity:.85">${list.length} Kräfte. Gekaufte Kräfte kannst du verbessern und ausrüsten.</p>`;
    $('items').innerHTML = head + list.map(pw => {
      const own = S.powers.includes(pw.id), lv = lvlOf(pw.id), eq = S.equip.includes(pw.id), cost = upCost(pw.id);
      const stars = own ? `<div class="p">Stufe ${lv}/${MAXLVL} · Mana ${manaOf(pw.id)} · ${cdOf(pw.id).toFixed(1)} s</div>` : `<div class="p">¥ ${pw.price}</div>`;
      const btns = own ? `<div style="display:flex;gap:6px"><button data-eq="${pw.id}" style="flex:1;font-size:13px;padding:8px 4px;background:${eq ? '#2f6d3a' : '#33293b'}">${eq ? '✓ Aktiv' : 'Ausrüsten'}</button>${lv < MAXLVL ? `<button data-up="${pw.id}" style="flex:1;font-size:13px;padding:8px 4px" ${S.yen < cost ? 'disabled' : ''}>Stufe ${lv + 1}: ¥${cost}</button>` : '<button disabled style="flex:1">Max</button>'}</div>`
        : `<button data-id="${pw.id}" ${S.yen < pw.price ? 'disabled' : ''}>${S.yen < pw.price ? 'Zu teuer' : 'Kaufen'}</button>`;
      return `<div class="item"><div class="t"><i style="background:${pw.color}"></i>${pw.name}</div><p>${pw.desc}</p>${stars}${btns}</div>`;
    }).join('');
    $('items').querySelectorAll('button[data-id]').forEach(b => b.onclick = () => buy(b.dataset.id));
    $('items').querySelectorAll('button[data-up]').forEach(b => b.onclick = () => upgrade(b.dataset.up));
    $('items').querySelectorAll('button[data-eq]').forEach(b => b.onclick = () => toggleEquip(b.dataset.eq));
    return;
  }
  if (shopTab === 'plane') items = Object.entries(PLANE_INFO).map(([id, p]) => ({ id, name: p.name, price: p.price, desc: p.desc, color: p.color, own: S.planes.includes(id) || id === 'prop' }));
  else items = POWERS.filter(p => p.cat === shopTab).map(p => ({ id: p.id, name: p.name, price: p.price, desc: p.desc + (p.mana ? ` Mana: ${p.mana}.` : ''), color: p.color, own: S.powers.includes(p.id) }));
  $('items').innerHTML = items.map(it => `<div class="item"><div class="t"><i style="background:${it.color}"></i>${it.name}</div><p>${it.desc}</p><div class="p">¥ ${it.price}</div><button data-id="${it.id}" class="${it.own ? 'own' : ''}" ${it.own || S.yen < it.price ? 'disabled' : ''}>${it.own ? 'Gekauft' : S.yen < it.price ? 'Zu teuer' : 'Kaufen'}</button></div>`).join('');
  $('items').querySelectorAll('button[data-id]').forEach(b => b.onclick = () => buy(b.dataset.id));
}
function buy(id) {
  if (shopTab === 'plane') {
    const p = PLANE_INFO[id]; if (S.yen < p.price || S.planes.includes(id)) return;
    S.yen -= p.price; S.planes.push(id); msg(p.name + ' gekauft! Hole es an einem Flughafen ab.', true);
  } else {
    const p = POW[id]; if (S.yen < p.price || S.powers.includes(id)) return;
    S.yen -= p.price; S.powers.push(id);
    if (S.equip.length < SLOTS) { S.equip.push(id); S.sel = S.equip.length - 1; msg(p.name + ' gelernt und ausgerüstet! Taste ' + S.equip.length, true); }
    else msg(p.name + ' gelernt! Unter „Meine Kräfte“ ausrüsten.', true);
    renderHotbar();
  }
  sfx('buy'); renderShop(); save();
}
function buyKatana(id) {
  const k = KAT[id]; if (S.yen < k.price || S.katanas.includes(id)) return;
  S.yen -= k.price; S.katanas.push(id); S.katana = id; P.sheathed = false; attachKatana();
  sfx('buy'); msg(k.name + ' gekauft! Klicke zum Zuschlagen, X zum Wegstecken.', true);
  particles.emit(_v.copy(P.pos).setY(P.pos.y + 1.2), 40, k.glow || '#ffffff', { speed: 5, size: 1.2, life: .6, up: 2 });
  renderShop(); save();
}
function upgrade(id) {
  const c = upCost(id); if (S.yen < c || lvlOf(id) >= MAXLVL) return;
  S.yen -= c; S.lvl[id] = lvlOf(id) + 1; sfx('buy'); msg(POW[id].name + ' ist jetzt Stufe ' + S.lvl[id] + '!', true);
  renderShop(); renderHotbar(); save();
}
function toggleEquip(id) {
  const i = S.equip.indexOf(id);
  if (i >= 0) { S.equip.splice(i, 1); if (S.sel >= S.equip.length) S.sel = Math.max(0, S.equip.length - 1); }
  else if (S.equip.length >= SLOTS) { msg('Alle ' + SLOTS + ' Plätze belegt. Lege zuerst eine Kraft ab.'); return; }
  else S.equip.push(id);
  renderShop(); renderHotbar(); save();
}
function openAirport(a) {
  $('airt').textContent = a.name; $('airy').textContent = '¥ ' + S.yen;
  const own = S.planes.map(k => `<div class="item"><div class="t"><i style="background:${PLANE_INFO[k].color}"></i>${PLANE_INFO[k].name}</div><p>Dein Flugzeug wartet auf der Startbahn.</p><button data-fly="${k}">Einsteigen und starten</button></div>`).join('');
  const travel = airports.filter(b => b !== a).map(b => `<div class="item"><div class="t"><i style="background:#3d8bff"></i>${b.name.replace('Flughafen ', '')}</div><p>Linienflug in Sekunden.</p><div class="p">¥ 150</div><button data-go="${b.name}" ${S.yen < 150 ? 'disabled' : ''}>Flug buchen</button></div>`).join('');
  const book = `<div class="item"><div class="t"><i style="background:#3d8bff"></i>✈ Linienflüge</div><p>Linienflüge buchst du drinnen im <b>Terminal</b> (Eingang auf der Rückseite): 🎫 Check-in → 🛂 Sicherheitskontrolle → Wartebereich → Gate 1 → Flugzeug.</p></div>`;
  $('airitems').innerHTML = book + (own || '<div class="item"><div class="t">Kein eigenes Flugzeug</div><p>Flugzeuge kaufst du in jedem Tempel-Shop. Danach kannst du hier starten.</p></div>');
  $('airitems').querySelectorAll('[data-fly]').forEach(b => b.onclick = () => { closeUI(); const v = spawnPlane(b.dataset.fly, a); enterVehicle(v); });
  $('airitems').querySelectorAll('[data-go]').forEach(b => b.onclick = () => {
    const to = airports.find(x => x.name === b.dataset.go); S.yen -= 150; closeUI();
    P.pos.set(to.front.x, groundAt(to.front.x, to.front.z + 4), to.front.z + 4); P.vel.set(0, 0, 0); C.yaw = Math.PI; msg('Willkommen in ' + to.name.replace('Flughafen ', '') + '!'); save();
  });
  openUI('airport');
}
function renderHotbar() {
  const hb = $('hotbar');
  if (!S.equip.length) { hb.innerHTML = '<div class="slot" style="width:auto;padding:0 12px;font-size:12px">Kräfte gibt es im Tempel-Shop</div>'; return; }
  hb.innerHTML = S.equip.map((id, i) => `<div class="slot ${i === S.sel ? 'on' : ''}" data-i="${i}"><b>${i + 1}</b><div><div class="dot" style="background:${POW[id].color}"></div>${POW[id].name}<br><small style="color:#f5c24c">Stufe ${lvlOf(id)}</small></div><u></u></div>`).join('');
  hb.querySelectorAll('.slot').forEach(s => s.addEventListener('pointerdown', e => { e.stopPropagation(); selectPower(+s.dataset.i); if (isTouch) pressed.add('power'); }));
}
let lastHud = '';
function updateHUD() {
  const key = [S.yen, Math.round(P.hp), Math.round(P.mana)].join();
  if (key !== lastHud) {
    lastHud = key; $('yen').textContent = '¥ ' + S.yen.toLocaleString('de-DE');
    $('hpb').firstElementChild.style.width = (P.hp / P.maxHp * 100) + '%'; $('mpb').firstElementChild.style.width = (P.mana / P.maxMana * 100) + '%';
  }
  // Cooldowns
  const slots = $('hotbar').querySelectorAll('.slot u');
  S.equip.forEach((id, i) => { if (slots[i]) slots[i].style.height = clamp((P.cds[id] || 0) / cdOf(id), 0, 1) * 100 + '%'; });
  let near = null, nd = 1e9; for (const p of places) { const d = Math.hypot(p.x - P.pos.x, p.z - P.pos.z) - p.size; if (d < nd) { nd = d; near = p; } }
  $('loc').textContent = duel ? `Duell: ${duel.e.duelName} ${Math.max(0, Math.ceil(duel.e.hp))}/${duel.e.max} LP` : nd < 40 ? near.name : 'bei ' + near.name;
  $('clock').textContent = `${clockText()} · ${weatherName()} · Lv ${charLevel()} · ${STYLES[S.style].icon} ${STYLES[S.style].name}${P.spCd > 0 ? ' (' + Math.ceil(P.spCd) + ')' : ' ✓'}`;
  $('quest').textContent = HT ? hotelQuest() : ykQuest() ? ykQuest() : boss ? `⚔ BOSS-KAMPF: ${boss.e ? Math.max(0, Math.ceil(boss.e.hp / boss.e.max * 100)) : 0}%` : `🏅 Medaillons: ${S.destroyed.length}/${etemples.length} · Eigene Tempel: ${S.owned.length}${S.bossWon ? ' · 👑 Boss besiegt' : ''}`;
  const pr = $('prompt');
  const veh = !P.veh && findVehicle();
  let txt = '';
  if (P.veh) txt = 'F – Aussteigen';
  else if (curInteract) txt = `<kbd>${isTouch ? 'Aktion' : 'E'}</kbd>${curInteract.label}`;
  else if (veh) txt = `<kbd>${isTouch ? 'Einsteigen' : 'F'}</kbd>${veh.type === 'car' ? 'Auto übernehmen' : 'Ins Flugzeug steigen'}`;
  if (duel) txt = 'Besiege deinen Gegner im Ring!';
  if (P.veh) txt = isTouch ? '' : '<kbd>F</kbd>Aussteigen';
  $('hotbar').style.display = P.veh ? 'none' : '';
  if (pr.dataset.t !== txt) { pr.dataset.t = txt; pr.innerHTML = txt; pr.classList.toggle('hide', !txt); }
  const vh = $('veh');
  if (P.veh) { vh.classList.remove('hide'); const kmh = Math.round(Math.abs(P.veh.speed) * 3.6); const pv = P.veh, info = PLANE_INFO[pv.kind];
    if (pv.type === 'plane') {
      const alt = Math.round(pv.pos.y - surfaceBelow(pv.pos.x, pv.pos.z, pv.pos.y - info.gear) - info.gear), th = Math.round((pv.throttle || 0) * 100);
      const state = info.heli ? (alt < 1 ? 'Am Boden – steigen zum Abheben' : 'In der Luft') : alt < 1 ? (pv.speed < info.stall ? `GAS + halten · ab ${Math.round(info.stall * 3.6)} km/h Joystick hoch = abheben` : 'Jetzt Joystick hoch!') : pv.speed < info.stall ? '⚠ Zu langsam!' : 'Im Flug';
      vh.innerHTML = `${kmh} km/h<small>${info.name} · Höhe ${Math.max(0, alt)} m${info.heli ? '' : ` · Schub ${th}%${pv.boost ? ' · 🔥 BOOST' : ''}`}</small>${info.heli ? '' : `<div style="height:6px;width:160px;background:#0006;border-radius:3px;margin-top:4px"><div style="height:100%;width:${th}%;background:#f5c24c;border-radius:3px"></div></div>`}<small style="color:#ffe08a">${state}</small>`;
    } else vh.innerHTML = `${kmh} km/h<small>${VEH[pv.kind] ? VEH[pv.kind].name + (pv.own && S.tune[pv.kind] && S.tune[pv.kind].eng ? ' · Tuning ' + S.tune[pv.kind].eng : '') : 'Auto'}</small>`; }
  else vh.classList.add('hide');
  const af = P.veh && P.veh.type === 'plane' && flyAim && !PLANE_INFO[P.veh.kind].heli;
  $('cross').style.display = P.veh && !af ? 'none' : '';
  const nm = $('noseMark');
  if (af) { const v = P.veh, f = _v.set(Math.sin(v.yaw) * Math.cos(v.pitch), Math.sin(v.pitch), Math.cos(v.yaw) * Math.cos(v.pitch)).multiplyScalar(600).add(v.pos).project(camera);
    if (f.z < 1) { nm.style.display = ''; nm.style.left = ((f.x + 1) / 2 * innerWidth) + 'px'; nm.style.top = ((1 - f.y) / 2 * innerHeight) + 'px'; } else nm.style.display = 'none'; }
  else nm.style.display = 'none';
}

/* Karte */
function buildMapCanvas() {
  mapCanvas = document.createElement('canvas'); mapCanvas.width = mapCanvas.height = NV;
  const x = mapCanvas.getContext('2d'), img = x.createImageData(NV, NV);
  for (let i = 0; i < NV * NV; i++) {
    const h = H[i]; let r, g, b;
    if (h < 0) { const t = clamp(-h / 20, 0, 1); r = 60 - t * 30; g = 140 - t * 50; b = 200 - t * 40; }
    else if (h < 2.2) { r = 216; g = 200; b = 150; }
    else if (h > 80) { r = g = b = 240; }
    else { const t = clamp(h / 70, 0, 1); r = 110 + t * 40; g = 160 - t * 40; b = 80 - t * 10; }
    img.data[i * 4] = r; img.data[i * 4 + 1] = g; img.data[i * 4 + 2] = b; img.data[i * 4 + 3] = 255;
  }
  x.putImageData(img, 0, 0);
  x.strokeStyle = 'rgba(60,60,60,.8)'; x.lineWidth = 1;
  for (const r of roads) { x.beginPath(); r.P.forEach((p, i) => { const mx = (p.x + HALF) / CELL, mz = (p.z + HALF) / CELL; i ? x.lineTo(mx, mz) : x.moveTo(mx, mz); }); x.stroke(); }
  { const R = raceTrack(); if (R) { x.strokeStyle = '#2a2a30'; x.lineWidth = 2.2; x.beginPath(); R.pts.forEach((p, i) => { const mx = (p.x + HALF) / CELL, mz = (p.z + HALF) / CELL; i ? x.lineTo(mx, mz) : x.moveTo(mx, mz); }); x.closePath(); x.stroke(); } }
}
const toMap = (v, s) => (v + HALF) / W * s;
function drawMarkers(x, s, ox, oz, scale, big) {
  const pt = (wx, wz) => [toMap(wx, s) * scale - ox, toMap(wz, s) * scale - oz];
  const dot = (wx, wz, c, r) => { const [a, b] = pt(wx, wz); x.fillStyle = c; x.beginPath(); x.arc(a, b, r, 0, TAU); x.fill(); x.strokeStyle = '#000'; x.lineWidth = 1; x.stroke(); };
  for (const t of etemples) if (t.alive) dot(t.x, t.z, '#ff2a3a', big ? 6 : 4);
  for (const t of temples) dot(t.x, t.z, t.kind === 'owned' ? '#3d8bff' : '#ffd23f', big ? 5 : 3.5);
  for (const p of plots) if (!p.owned) dot(p.x, p.z, '#ffffff', big ? 4 : 3);
  for (const a of arenas) dot(a.x, a.z, '#ff8b5a', big ? 6 : 4);
  msMarkers(dot, big);
  if (typeof GYM !== 'undefined' && GYM.pos) { dot(GYM.pos.x, GYM.pos.z, '#ff7a1a', big ? 7 : 4.5); if (big) { const [a, b] = pt(GYM.pos.x, GYM.pos.z); x.font = '800 14px "M PLUS Rounded 1c", sans-serif'; x.textAlign = 'center'; x.lineWidth = 3; x.strokeStyle = 'rgba(0,0,0,.8)'; x.strokeText('💪 Trainings-Dojo', a, b + 22); x.fillStyle = '#ffb066'; x.fillText('💪 Trainings-Dojo', a, b + 22); } }
  if (typeof DN !== 'undefined' && DN.pos && big) dot(DN.pos.x + 6, DN.pos.z, '#2fbf6b', 5);
  for (const a of airports) { const [u, v] = pt(a.x, a.z); x.fillStyle = '#9fd4ff'; x.fillRect(u - (big ? 7 : 5), v - 2, big ? 14 : 10, 4); }
  if (big) {
    x.font = '800 13px "M PLUS Rounded 1c", sans-serif'; x.textAlign = 'center';
    for (const p of places) { if (p.type === 'airport') continue; const [u, v] = pt(p.x, p.z); x.lineWidth = 3; x.strokeStyle = 'rgba(0,0,0,.7)'; x.strokeText(p.name, u, v - 8); x.fillStyle = p.type === 'city' ? '#fff' : '#ffe9b0'; x.fillText(p.name, u, v - 8); }
  }
  const [u, v] = pt(P.pos.x, P.pos.z), k = big ? 1.8 : 1;
  if (big) { const r = 16 + Math.sin(performance.now() / 180) * 4; x.strokeStyle = 'rgba(230,59,46,.9)'; x.lineWidth = 3; x.beginPath(); x.arc(u, v, r, 0, TAU); x.stroke(); }
  x.save(); x.translate(u, v); x.rotate(-(P.veh ? P.veh.yaw : C.yaw) + Math.PI); x.scale(k, k);
  x.fillStyle = '#fff'; x.strokeStyle = '#e63b2e'; x.lineWidth = 2; x.beginPath(); x.moveTo(0, -9); x.lineTo(6, 7); x.lineTo(0, 3); x.lineTo(-6, 7); x.closePath(); x.fill(); x.stroke(); x.restore();
  if (big) { x.font = '900 15px "M PLUS Rounded 1c", sans-serif'; x.textAlign = 'center'; x.lineWidth = 4; x.strokeStyle = '#e63b2e'; x.strokeText('📍 Du bist hier', u, v - 26); x.fillStyle = '#fff'; x.fillText('📍 Du bist hier', u, v - 26); }
}
function drawMini() {
  const c = $('mini'), x = c.getContext('2d'), s = c.width;
  const zoom = P.veh && P.veh.type === 'plane' ? 3 : 7;
  const full = s * zoom;
  const ox = toMap(P.pos.x, full) - s / 2, oz = toMap(P.pos.z, full) - s / 2;
  x.fillStyle = '#1b4f7a'; x.fillRect(0, 0, s, s);
  x.imageSmoothingEnabled = true; x.drawImage(mapCanvas, -ox, -oz, full, full);
  drawMarkers(x, full, ox, oz, 1, false);
}
const MZ = { z: 1, cx: 0, cz: 0, drag: null, pins: new Map() };
function mapOpenReset() { MZ.z = 1; MZ.cx = 0; MZ.cz = 0; }
function mapZoom(f, px, py) {
  const c = $('bigmapc'), s = c.width, old = MZ.z; MZ.z = clamp(MZ.z * f, 1, 12); if (MZ.z === old) return;
  if (px != null) { const wx = MZ.cx + (px / s - .5) * W / old, wz = MZ.cz + (py / s - .5) * W / old; MZ.cx = wx - (px / s - .5) * W / MZ.z; MZ.cz = wz - (py / s - .5) * W / MZ.z; }
  drawBigMap();
}
function drawBigMap() {
  const c = $('bigmapc'), x = c.getContext('2d'), s = c.width, full = s * MZ.z, lim = W / 2 - W / MZ.z / 2;
  MZ.cx = clamp(MZ.cx, -lim, lim); MZ.cz = clamp(MZ.cz, -lim, lim);
  const ox = toMap(MZ.cx, full) - s / 2, oz = toMap(MZ.cz, full) - s / 2;
  x.fillStyle = '#1b4f7a'; x.fillRect(0, 0, s, s); x.imageSmoothingEnabled = true; x.drawImage(mapCanvas, -ox, -oz, full, full);
  drawMarkers(x, full, ox, oz, 1, true);
  x.font = '800 15px "M PLUS Rounded 1c", sans-serif'; x.textAlign = 'left';
  const leg = [['#e63b2e', 'Du'], ['#ffd23f', 'Tempel-Shop'], ['#3d8bff', 'Dein Tempel'], ['#ffffff', 'Grundstück'], ['#ff2a3a', 'Dämonentempel'], ['#ff8b5a', 'Duell-Tempel'], ['#9fd4ff', 'Flughafen'], ['#ff7a1a', 'Trainings-Dojo'], ['#3dff6b', 'Missionsziel']];
  leg.forEach(([col, t], i) => { x.fillStyle = 'rgba(23,18,28,.8)'; x.fillRect(14, 14 + i * 26, 170, 24); x.fillStyle = col; x.beginPath(); x.arc(28, 26 + i * 26, 6, 0, TAU); x.fill(); x.fillStyle = '#fff'; x.fillText(t, 42, 31 + i * 26); });
  x.textAlign = 'right'; x.fillStyle = 'rgba(23,18,28,.8)'; x.fillRect(s - 120, 14, 106, 24); x.fillStyle = '#fff'; x.fillText('🔍 ' + (Math.round(MZ.z * 10) / 10) + '×', s - 22, 31);
}
(() => {
  const c = $('bigmapc'); if (!c) return;
  const loc = e => { const r = c.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * c.width, (e.clientY - r.top) / r.height * c.height]; };
  c.addEventListener('wheel', e => { e.preventDefault(); const [px, py] = loc(e); mapZoom(e.deltaY < 0 ? 1.25 : 1 / 1.25, px, py); }, { passive: false });
  c.addEventListener('pointerdown', e => { c.setPointerCapture(e.pointerId); MZ.pins.set(e.pointerId, loc(e)); MZ.moved = 0; if (MZ.pins.size === 2) { const [a, b] = [...MZ.pins.values()]; MZ.pd = Math.hypot(a[0] - b[0], a[1] - b[1]); } });
  c.addEventListener('pointermove', e => { if (!MZ.pins.has(e.pointerId)) return; const pr = MZ.pins.get(e.pointerId), nw = loc(e); MZ.pins.set(e.pointerId, nw);
    if (MZ.pins.size === 2) { const [a, b] = [...MZ.pins.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (MZ.pd) mapZoom(d / MZ.pd, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); MZ.pd = d; MZ.moved = 99; return; }
    const dx = nw[0] - pr[0], dy = nw[1] - pr[1]; MZ.moved += Math.abs(dx) + Math.abs(dy); MZ.cx -= dx / c.width * W / MZ.z; MZ.cz -= dy / c.height * W / MZ.z; drawBigMap(); });
  const up = e => { MZ.pins.delete(e.pointerId); MZ.pd = 0; }; c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up);
  c.addEventListener('click', e => e.stopPropagation());
  c.style.touchAction = 'none'; c.style.cursor = 'grab';
  const bt = (id, fn) => { const b = $(id); if (b) b.addEventListener('click', e => { e.stopPropagation(); fn(); }); };
  bt('mapIn', () => mapZoom(1.5, c.width / 2, c.height / 2)); bt('mapOut', () => mapZoom(1 / 1.5, c.width / 2, c.height / 2));
  bt('mapMe', () => { if (MZ.z < 3) MZ.z = 4; MZ.cx = P.pos.x; MZ.cz = P.pos.z; drawBigMap(); });
  bt('mapAll', () => { mapOpenReset(); drawBigMap(); });
})();

/* ================= Kamera ================= */
const camPos = new T.Vector3(), camLook = new T.Vector3();
function updateCamera(dt) {
  cockpitTick(dt);
  const sens = .0024 * SET.sens; if (PH.on) { PH.dx = inp.lx; if (PH.selfie) { inp.lx = inp.ly = 0; } }
  const aimFly = P.veh && P.veh.type === 'plane' && flyAim;
  if (!P.veh || P.veh.type === 'car' || C.mode === 'fps' || aimFly) { C.yaw -= inp.lx * sens; C.pitch = clamp(C.pitch + inp.ly * sens * (SET.inv ? -1 : 1), -1.3, 1.35); }
  if (aimFly) { C.yaw -= inp.mx * 1.3 * dt; if (!PLANE_INFO[P.veh.kind].heli) C.pitch = clamp(C.pitch + ((inp.down ? 1 : 0) - (inp.jump ? 1 : 0)) * 1.1 * dt, -1.2, 1.2); }
  const v = P.veh;
  const fovT = SET.fov + (P.dash > 0 ? 12 : 0) + (v ? clamp(Math.abs(v.speed) / 8, 0, 14) : 0);
  camera.fov += (fovT - camera.fov) * Math.min(1, 4 * dt); camera.updateProjectionMatrix();
  if (C.mode === 'fps') {
    if (v) {
      const seat = v.type === 'car' ? (CAR_KINDS[v.kind].glass ? _v.set(-.4, CAR_KINDS[v.kind].glass[1][1] - .2, CAR_KINDS[v.kind].glass[1][0] - .75) : CAR_KINDS[v.kind].f1 ? _v.set(0, CAR_KINDS[v.kind].f1 === 'formel' ? 1.05 : 1.2, .25) : CAR_KINDS[v.kind].tank ? _v.set(0, 3.2, -.6) : _v.set(0, 1.5, 0)) : v.kind === 'heli' ? _v.set(0, .5, 1.2) : v.kind === 'jet' ? _v.set(0, .7, 5.2) : _v.set(0, .9, 1.0);
      if (v.kind === 'fighter') seat.set(0, 1.0, 3.2);
      if (v.kind === 'blackbird') seat.set(0, .95, 5.6);
      seat.applyEuler(v.mesh.rotation).add(v.pos);
      camera.position.copy(seat);
      if (v.type === 'car') { C.yaw = lerp(C.yaw, v.yaw, G.time - C.lastMouse > 1 ? Math.min(1, 3 * dt) : 0); const d = camDir(_v2); camera.lookAt(_v3.copy(camera.position).add(d)); }
      else if (aimFly) { camera.lookAt(_v3.copy(camera.position).add(camDir(_v2))); }
      else { camera.quaternion.setFromEuler(_e.set(v.pitch, v.yaw + Math.PI, -v.roll, 'YXZ')); }
    } else {
      const head = P.pos.clone().setY(P.pos.y + (P.swim ? .9 : 1.62) * P.model.scale);
      camera.position.copy(head).addScaledVector(_v.set(Math.sin(C.yaw), 0, Math.cos(C.yaw)), .12);
      camera.lookAt(_v2.copy(camera.position).add(camDir(_v3)));
    }
  } else {
    let dist = 4.6 * SET.cam, target = P.pos.clone().setY(P.pos.y + 1.55), sh = .65;
    if (v && (P.board || P.alight)) { dist = 6.5; sh = .2; target = P.pos.clone().setY(P.pos.y + 1.2); }
    else if (v) {
      dist = v.type === 'car' ? (CAR_KINDS[v.kind] && CAR_KINDS[v.kind].len ? 6 + CAR_KINDS[v.kind].len * .9 : 9) : v.kind === 'heli' ? 16 : v.kind === 'jet' ? 24 : 18; dist *= SET.cam; sh = 0;
      target = v.pos.clone().setY(v.pos.y + (v.type === 'car' ? 1.8 : 3));
      if (v.type !== 'car' && aimFly) { /* Kamera folgt dem Blick, das Flugzeug folgt der Kamera */ }
      else if (v.type !== 'car') {
        // Kamerawinkel beim Fliegen: V / 🎥 wechselt Hinten → Weit → Seite → Vorne → Oben → Cockpit; Wischen dreht die Kamera frei
        const fc = P.flyCam || 0, CAMS = [[0, .18, 1], [0, .32, 2.1], [Math.PI / 2, .12, 1.15], [Math.PI, .14, 1.05], [0, 1.25, 1.6]], cm = CAMS[fc] || CAMS[0];
        if (isTouch && (inp.lx || inp.ly)) { C.fo = (C.fo || 0) - inp.lx * .004; C.fp = clamp((C.fp || 0) + inp.ly * .003, -.5, 1); C.foT = G.time; }
        if (G.time - (C.foT || -9) > 2.5) { C.fo = lerp(C.fo || 0, 0, Math.min(1, 1.5 * dt)); C.fp = lerp(C.fp || 0, 0, Math.min(1, 1.5 * dt)); }
        dist *= cm[2];
        const want = v.yaw + Math.PI + cm[0] + (C.fo || 0); let d = want - C.yaw - Math.PI; C.yaw += Math.atan2(Math.sin(d), Math.cos(d)) * Math.min(1, (v.kind === 'heli' ? 3 : 8) * dt);
        C.pitch = lerp(C.pitch, clamp(cm[1] + (C.fp || 0) + (fc === 0 && !v.stunt ? -v.pitch * .5 : 0), -.4, 1.35), Math.min(1, 4 * dt)); }
      else if (G.time - C.lastMouse > 1.2) { let d = v.yaw - C.yaw; C.yaw += Math.atan2(Math.sin(d), Math.cos(d)) * Math.min(1, 2.5 * dt); C.pitch = lerp(C.pitch, .18, Math.min(1, 2 * dt)); }
    }
    const back = _v.set(-Math.sin(C.yaw) * Math.cos(C.pitch), Math.sin(C.pitch), -Math.cos(C.yaw) * Math.cos(C.pitch));
    const rt = _v2.set(-Math.cos(C.yaw), 0, Math.sin(C.yaw));
    camPos.copy(target).addScaledVector(rt, sh).addScaledVector(back, dist);
    // Kollision mit Gelände & Gebäuden (einfach)
    for (let s = 1; s >= .2; s -= .1) { const p = _v3.copy(target).addScaledVector(rt, sh).addScaledVector(back, dist * s); if (p.y > groundAt(p.x, p.z) + .4 && !insideBuilding(p) && clearSight(target, p)) { camPos.copy(p); break; } if (s <= .21) camPos.copy(p); }
    camPos.y = Math.max(camPos.y, groundAt(camPos.x, camPos.z) + .4, -0.3);
    if (!v) { const tw = towerAt(P.pos); if (tw) { const k = towerFloorOf(tw, P.pos.y); if (k < tw.NF) camPos.y = Math.min(camPos.y, tw.levels[k] + tw.FH - .9); } }
    camera.position.copy(camPos);
    camLook.copy(target).addScaledVector(rt, sh).addScaledVector(back, -10);
    camera.lookAt(camLook);
  }
  if (BM) bmCamera();
  if (C.shake > 0) { C.shake = Math.max(0, C.shake - dt * 1.8); camera.position.add(_v.set(rand() - .5, rand() - .5, rand() - .5).multiplyScalar(C.shake * .5)); }
  inp.lx = inp.ly = 0;
  P.model.root.visible = (!P.veh || (P.veh.type === 'car' && (CAR_KINDS[P.veh.kind].bike || isSeatCar(P.veh)))) && (C.mode !== 'fps' || !!P.board || !!P.alight);
  if (vmKatana) {
    vmKatana.visible = !P.veh && C.mode === 'fps' && !P.sheathed;
    const u = 1 - P.slash, d = P.side ? 1 : -1, bob = Math.sin(G.time * 9) * Math.min(1, Math.hypot(P.vel.x, P.vel.z) / 6) * .02;
    if (P.slash > 0) { const sw = u < .25 ? 0 : (u - .25) / .75, up = u < .25 ? u / .25 : 1;
      vmKatana.position.set(.3 - d * .55 * sw + d * .1 * up * (1 - sw), -.32 + .22 * up * (1 - sw) - .12 * sw, -.5);
      vmKatana.rotation.set(lerp(.6 + .7 * up, -.5, sw), d * lerp(-.3, .9, sw), d * lerp(-.2 - .9 * up, -1.3, sw), 'YXZ');
    } else { vmKatana.position.set(.3, -.34 + bob, -.48); vmKatana.rotation.set(.55, .12, -.3); }
  }
  sky.position.copy(camera.position);
  sun.position.copy(P.pos).addScaledVector(SUN_DIR, 200); sun.target.position.copy(P.pos);
  const high = Math.max(0, camera.position.y - 60);
  scene.fog.far = (1500 + high * 4) * SET.far; scene.fog.near = (220 + high * 2) * SET.far;
}
// Sichtlinie von der Spielfigur zur Kamera: keine Wand dazwischen
const _sl = new T.Vector3();
function clearSight(a, b) { const n = Math.min(12, Math.ceil(a.distanceTo(b) / 1.5)); for (let i = 1; i < n; i++) { _sl.copy(a).lerp(b, i / n); if (insideBuilding(_sl)) return false; } return true; }
function insideBuilding(p) { const l = nearColliders(p.x, p.z); if (!l) return false; for (const c of l) if (Math.abs(p.x - c.x) < c.hw + .3 && Math.abs(p.z - c.z) < c.hd + .3 && p.y < c.top + .3 && (c.bot === undefined || p.y > c.bot - .3)) return true; return false; }


/* Kein Zoomen durch Doppeltippen oder Zwei-Finger-Geste (iPad/iPhone) */
let lastTouchEnd = 0;
document.addEventListener('touchend', e => { const n = Date.now(); if (n - lastTouchEnd < 320 && !(e.target.closest && e.target.closest('input'))) e.preventDefault(); lastTouchEnd = n; }, { passive: false });
for (const ev of ['gesturestart', 'gesturechange', 'dblclick']) document.addEventListener(ev, e => e.preventDefault(), { passive: false });
/* ================= Konten (nur auf diesem Gerät) ================= */
const esc = t => String(t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ADMINS = ['crim'];
function getUsers() { try { return JSON.parse(localStorage.getItem(USERS_KEY)) || {}; } catch (e) { return {}; } }
async function pwHash(name, pw) {
  const txt = 'je|' + name.toLowerCase() + '|' + pw;
  try { const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(txt)); return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join(''); }
  catch (e) { let h = ''; let k = txt; for (let i = 0; i < 8; i++) { k = strHash(k + i).toString(16); h += k; } return 'f' + h; }
}
function setUser(u) {
  G.user = { name: u.name, admin: ADMINS.includes(u.name.toLowerCase()), key: u.hash || '' };
  SAVE_KEY = BASE_SAVE + '.' + u.name.toLowerCase();
  try { sessionStorage.setItem('je.user', u.name.toLowerCase()); } catch (e) { }
}
function showLogin() {
  G.state = 'login'; $('menu').classList.add('hide'); $('login').classList.remove('hide'); $('lerr').textContent = '';
  setTimeout(() => $('lname').focus(), 50);
}
async function doLogin(create) {
  const name = $('lname').value.trim(), pw = $('lpass').value, key = name.toLowerCase(), us = getUsers(), err = t => { $('lerr').textContent = t; };
  if (!/^[A-Za-z0-9_äöüÄÖÜß.-]{3,20}$/.test(name)) return err('Name: 3–20 Zeichen (Buchstaben, Zahlen, _ . -)');
  if (pw.length < 4) return err('Passwort: mindestens 4 Zeichen');
  const h = await pwHash(name, pw);
  if (create) {
    if (us[key]) return err('Diesen Namen gibt es schon. Melde dich an.');
    us[key] = { name, hash: h, created: Date.now() };
    try { localStorage.setItem(USERS_KEY, JSON.stringify(us)); } catch (e) { return err('Speichern nicht möglich'); }
    // alten Spielstand übernehmen (erstes Konto)
    try { const old = localStorage.getItem(BASE_SAVE); if (old && Object.keys(us).length === 1) { localStorage.setItem(BASE_SAVE + '.' + key, old); localStorage.removeItem(BASE_SAVE); } } catch (e) { }
  } else {
    if (!us[key] || us[key].hash !== h) {
      // Konto nicht auf diesem Gerät? Dann in der Online-Datenbank nachsehen (anderes Gerät)
      err('Suche dein Konto online…');
      const r = await cloudLoad(name, h, BASE_SAVE + '.' + key);
      if (!r.ok) return err(r.err === 'passwort' || (us[key] && r.err !== 'zu oft') ? 'Falsches Passwort.' : r.err === 'offline' ? (us[key] ? 'Falsches Passwort.' : 'Kein Konto mit diesem Namen (oder kein Internet). Erstelle ein neues Konto.') : r.err === 'zu oft' ? 'Zu viele Versuche – warte eine Minute.' : 'Kein Konto mit diesem Namen. Erstelle ein neues Konto.');
      us[key] = { name, hash: h, created: Date.now() }; try { localStorage.setItem(USERS_KEY, JSON.stringify(us)); } catch (e) { }
      msg(r.pulled ? '☁ Spielstand aus der Cloud geladen!' : '☁ Konto online gefunden', true); err('');
    } else if (NET.on) { const r = await cloudLoad(name, h, BASE_SAVE + '.' + key); if (r.pulled) msg('☁ Neuerer Spielstand aus der Cloud geladen', true); }
  }
  setUser(us[key]); $('lpass').value = ''; $('login').classList.add('hide');
  sfx('buy'); toMenu();
}
$('lin').addEventListener('click', () => doLogin(false));
$('lnew').addEventListener('click', () => doLogin(true));
$('lpass').addEventListener('keydown', e => { if (e.key === 'Enter') doLogin(false); });

/* ================= Skins & eigener Look ================= */
const isAdmin = () => !!(G.user && G.user.admin);
const ownsChar = i => isAdmin() || (!CHARS[i].adminOnly && (CHARS[i].price === 0 || S.skins.includes(i)));
function playerCfg() {
  const base = CHARS[S.char];
  if (!S.look) return base;
  const c = Object.assign({}, base, S.look); c.extras = (S.look.extras || []).slice();
  if (c.extras.includes('aura') && !c.glow) c.glow = c.acc1;
  return c;
}
const OUTFIT_NAMES = { suit: 'Anzug', hoodie: 'Hoodie', ninja: 'Ninja-Anzug', robe: 'Robe', school: 'Schuluniform', coat: 'Mantel', jacket: 'Jacke', miko: 'Miko-Gewand', uniform: 'Uniform', armor: 'Rüstung', hakama: 'Hakama', idol: 'Idol-Outfit', sorcerer: 'Akademie-Uniform', pirate: 'Piratenkleidung', dress: 'Kleid' };
const ACC_NAMES = { glasses: 'Brille', headband: 'Stirnband', scarf: 'Schal', sword: 'Schwert am Rücken', cap: 'Mütze', hood: 'Kapuze', stripes: 'Neonstreifen', aura: 'Aura', tricorn: 'Piratenhut', bandana: 'Bandana', cape: 'Umhang' };
const FREE_ACC = { necklace: 'Goldkette', earrings: 'Ohrringe', scar: 'Narbe', tattoo: 'Gesichts-Tattoo' };
const VOICES = ['Hoch', 'Normal', 'Tief'], PERSONAS = ['Cool', 'Fröhlich', 'Ernst', 'Wild', 'Schüchtern'];
function ensureLook() {
  if (!S.look) { const b = CHARS[S.char]; S.look = { f: b.f, scale: b.scale || 1, skin: b.skin, eye: b.eye, glow: b.glow || null, hair: b.hair, hairC: b.hairC, outfit: b.outfit, top: b.top, bottom: b.bottom, shirt: b.shirt, acc1: b.acc1, shoe: b.shoe, extras: b.extras.slice(), voice: 1, persona: 0, tatC: '#b3201f' }; }
  return S.look;
}
function refreshPlayer() { const pos = P.pos.clone(), face = P.face; spawnPlayerModel(); P.model.root.position.copy(pos); P.model.root.rotation.y = face; save(); }
function buySkin(i) {
  const c = CHARS[i]; if (c.adminOnly || c.pack || ownsChar(i) || S.yen < c.price) return;
  S.yen -= c.price; S.skins.push(i); sfx('buy'); msg(c.name + ' freigeschaltet! Seine Kleidung ist jetzt auch im Kleiderschrank.', true); save();
}

/* ================= Handy ================= */
let phoneApp = 'home', phoneArg = null;
function openPhone(app = 'home', arg = null) { if (app === 'gallery' && phoneApp !== 'gallery') GAL.list = null; phoneApp = app; phoneArg = arg; if (app === 'map') { closeUI(); openUI('map'); return; } renderPhone(); if (G.ui !== 'phone') openUI('phone'); }
const APPS = [
  ['map', '🗺', 'Karte', '#2f7a43'], ['style', '⚔', 'Kampfstil', '#c62f2f'], ['wardrobe', '👕', 'Kleider-schrank', '#7a3fb0'], ['skins', '🦸', 'Skins', '#e0a020'],
  ['tube', '📺', 'Japan-Tube', '#d42424'], ['chat', '💬', 'Japan-Chat', '#25a85a'], ['gallery', '🖼', 'Galerie', '#7a5ac8'], ['sights', '📍', 'Sehens-würdig.', '#8a3aa8'], ['train', '💪', 'Training', '#c0392b'], ['settings', '⚙️', 'Einstel-lungen', '#5a6070'], ['aura', '✨', 'Auras', '#8a3ac8'], ['missions', '🎯', 'Neben-missionen', '#b8860b'], ['contacts', '📇', 'Kontakte', '#3a6ea5'], ['fleet', '🚘', 'Meine Fahr-zeuge', '#c2410c'], ['pets', '🐾', 'Haus-tiere', '#b8743a'], ['garage', '🚗', 'Garage', '#1f4e9c'], ['weather', '⛅', 'Wetter', '#2fa6b5'], ['profile', '📊', 'Profil', '#5a5a64'], ['online', '🌐', 'Online', '#2f8f5b'], ['rank', '🏆', 'Rangliste', '#d4a017'], ['house', '🏠', 'Mein Haus', '#8a5a2a'], ['yokai', '👻', 'Yōkai-Buch', '#4a1a5a'], ['ptime', '⏱', 'Spiel-zeit', '#3a6ad4'], ['admin', '🛡', 'Admin', '#111'], ['hreq', '📨', 'Haus-Anträge', '#3a2a5a']];
function phoneHead(title) { return `<div class="phd"><button class="pback" data-app="home">‹</button><h3>${title}</h3></div>`; }
function chips(list, cur, attr) { return `<div class="opts">${list.map(([v, l]) => `<button class="opt ${String(v) === String(cur) ? 'on' : ''}" ${attr}="${esc(v)}">${l}</button>`).join('')}</div>`; }
function swatches(list, cur, attr) { return `<div class="opts">${list.map(c => `<button class="sw ${c === cur ? 'on' : ''}" ${attr}="${c}" style="background:${c}" aria-label="${c}"></button>`).join('')}</div>`; }
/* ---------- Mein Haus: Anträge für ein Custom-Haus (Bild + Text) → Admin-Menü ---------- */
let hForm = { prop: null, img: null, text: '', busy: false, mine: null, err: '' }, hAdm = { list: null, imgs: {}, busy: false, err: '' };
function myProps() {
  const l = [];
  for (const id of S.owned) { const p = plots.find(q => q.id === id); if (p) l.push({ kind: 'plot', ref: p, name: 'Grundstück in ' + p.place.name, price: p.price }); }
  for (const t of towersList) if (t.owned) l.push({ kind: 'tower', ref: t, name: t.name, price: t.price });
  for (const v of villas) if (v.owned) l.push({ kind: v.kind, ref: v, name: v.name, price: v.price });
  return l;
}
async function hapi(op, body, retry, base = 'house') {
  if (!G.user || !G.user.key || !/^[0-9a-f]{20,80}$/.test(G.user.key)) return { ok: false, err: 'Melde dich mit einem Konto an.' };
  try {
    const r = await fetch(API + '/api/' + base + '/' + op, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(Object.assign({ name: G.user.name, key: G.user.key }, body || {})) });
    const d = await r.json().catch(() => ({ ok: false }));
    if (!d.ok && d.err === 'kein Konto' && !retry) { // Konto zuerst in der Cloud anlegen (Spielstand speichern), dann nochmal
      await fetch(API + '/api/save', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name: G.user.name, key: G.user.key, data: JSON.stringify(snapshot()) }) }).catch(() => { });
      return hapi(op, body, true, base);
    }
    return d;
  } catch (e) { return { ok: false, err: 'Keine Verbindung zum Server.' }; }
}
function shrinkImage(file) {
  return new Promise((res, rej) => {
    const fr = new FileReader(); fr.onerror = rej;
    fr.onload = () => { const im = new Image(); im.onerror = rej; im.onload = () => {
      let s = 720, q = .72, out = '';
      for (let k = 0; k < 8; k++) { const sc = Math.min(1, s / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.round(im.width * sc); c.height = Math.round(im.height * sc); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); out = c.toDataURL('image/jpeg', q); if (out.length < 100000) break; s *= .8; q = Math.max(.45, q - .07); }
      res(out);
    }; im.src = fr.result; };
    fr.readAsDataURL(file);
  });
}
const HST = { neu: ['📨 Neu', '#3d8bff'], arbeit: ['🔨 In Arbeit', '#e0a020'], ok: ['✅ Angenommen', '#2f8f5b'], nein: ['❌ Abgelehnt', '#c62f2f'] };
function renderHouse() {
  const props = myProps().map(p => p.name); if (!hForm.prop || !props.includes(hForm.prop)) hForm.prop = props[0] || null;
  if (hForm.mine === null) { hForm.mine = []; hapi('mine').then(d => { if (d.ok) { hForm.mine = d.list; if (phoneApp === 'house') renderPhone(); } }); }
  let h = phoneHead('🏠 Mein Haus');
  const own = myProps();
  if (own.length) h += `<div class="sub2">Dein Besitz</div>` + own.map((p, i) => `<div class="scard"><div class="t">${p.kind === 'tower' ? '🏙' : p.kind === 'villa' ? '🏝' : p.kind === 'apt' ? '🏢' : '⛩'} ${esc(p.name)}</div><p>Gekauft für ¥${p.price.toLocaleString('de-DE')}. ${isAdmin() ? 'Als Admin kannst du 2 Zuhause gleichzeitig haben.' : 'Du kannst nur ein Zuhause gleichzeitig haben (Grundstück, Turm, Apartment oder Villa).'}</p><button class="opt" data-hsell="${i}">🏷 Verkaufen für ¥${(Math.round(p.price * .75 / 10) * 10).toLocaleString('de-DE')}</button></div>`).join('');
  const ot = own.find(p => p.kind === 'tower'); if (ot) h += `<div class="sub2">Turm einrichten</div>` + towerSetupHTML(ot.ref);
  if (!props.length) return h + `<p class="pnote">Du hast noch kein Haus. Kaufe ein Grundstück (weiße Punkte auf der Karte) oder einen Wolkenkratzer in Neo-Tokio – dann kannst du hier einen Antrag für ein Custom-Haus stellen.</p>`;
  h += `<p class="pnote">Wünsch dir ein eigenes Haus! Beschreibe es einfach mit Text – und wenn du willst, lade noch ein Bild dazu hoch (z. B. ein gemaltes Haus, ein Lego-Haus oder ein Haus aus dem Internet). Der Antrag geht direkt an die Admins.</p>` +
    `<p class="pnote hwarn">⚠ Bitte <b>keine Fotos von dir oder anderen Personen</b> und keine Adresse, Telefonnummer oder Namen von echten Orten, wo du wohnst.</p>` +
    `<div class="sub2">Für welches Haus?</div>${chips(props.map(p => [p, p]), hForm.prop, 'data-hprop')}` +
    `<div class="sub2">Bild (freiwillig)</div><label class="hpick">📷 ${hForm.img ? 'Anderes Bild wählen' : 'Bild aus Fotos wählen'}<input type="file" accept="image/*" id="hfile" hidden></label>` +
    (hForm.img ? `<img class="hprev" alt="Vorschau" src="${hForm.img}"><button class="opt" id="hdel">🗑 Foto wieder entfernen</button>` : '') +
    `<div class="sub2">Beschreibung</div><textarea id="htext" maxlength="300" rows="4" placeholder="Wie soll dein Haus aussehen? (max. 300 Zeichen)">${esc(hForm.text)}</textarea>` +
    (hForm.err ? `<p class="pnote" style="color:#ff8a7a">${esc(hForm.err)}</p>` : '') +
    `<button class="opt on" id="hsend" ${hForm.busy ? 'disabled' : ''}>${hForm.busy ? 'Wird gesendet…' : '📨 Antrag an die Admins schicken'}</button>`;
  if (hForm.mine.length) h += `<div class="sub2">Meine Anträge</div>` + hForm.mine.slice().reverse().map(r => `<div class="scard"><div class="t">${esc(r.place)}</div><p>${esc(r.text) || '–'}</p><p style="color:${HST[r.st][1]}">${HST[r.st][0]} · ${new Date(r.t).toLocaleDateString('de-DE')}</p></div>`).join('');
  return h;
}
function wireHouse(b) {
  if (phoneApp !== 'house') return;
  const ot = myProps().find(p => p.kind === 'tower'); if (ot) wireTowerSetup(ot.ref, b, renderPhone);
  b.querySelectorAll('[data-hsell]').forEach(x => x.onclick = () => { const pr = myProps()[+x.dataset.hsell]; if (!pr) return; if (!confirm(pr.name + ' wirklich verkaufen? Du bekommst ¥' + (Math.round(pr.price * .75 / 10) * 10).toLocaleString('de-DE') + ' zurück.')) return; sellProp(pr); renderPhone(); });
  b.querySelectorAll('[data-hprop]').forEach(x => x.onclick = () => { hForm.prop = x.dataset.hprop; renderPhone(); });
  const ta = $('htext'); if (ta) ta.oninput = () => { hForm.text = ta.value; };
  const f = $('hfile'); if (f) f.onchange = async () => { const file = f.files && f.files[0]; if (!file) return; hForm.err = ''; try { hForm.img = await shrinkImage(file); } catch (e) { hForm.err = 'Das Bild konnte nicht geladen werden.'; } renderPhone(); };
  const dl = $('hdel'); if (dl) dl.onclick = () => { hForm.img = null; const ff = $('hfile'); if (ff) ff.value = ''; renderPhone(); };
  const s = $('hsend'); if (s) s.onclick = async () => {
    if (hForm.busy) return; if (!hForm.img && hForm.text.trim().length < 3) { hForm.err = 'Schreib etwas oder wähle ein Bild.'; renderPhone(); return; } hForm.busy = true; hForm.err = ''; renderPhone();
    const d = await hapi('send', { place: hForm.prop, text: hForm.text, img: hForm.img || '' }); hForm.busy = false;
    if (d.ok) { hForm.img = null; hForm.text = ''; hForm.mine = null; msg('📨 Dein Antrag wurde an die Admins geschickt!', true); sfx('buy'); }
    else hForm.err = d.err || 'Senden hat nicht geklappt.';
    if (phoneApp === 'house') renderPhone();
  };
}
const PT = { list: null, busy: false, err: '', q: '' };
const fmtMin = m => m >= 60 ? Math.floor(m / 60) + ' Std ' + (m % 60) + ' Min' : m + ' Min';
function renderPlaytime() {
  let h = phoneHead('⏱ Spielzeit aller Spieler');
  if (PT.list && Date.now() - (PT.at || 0) > 30000 && !PT.busy) PT.list = null;
  if (PT.list === null && !PT.busy) { PT.at = Date.now(); PT.busy = true; hapi('players').then(d => { PT.busy = false; PT.list = d.ok ? d.list : []; PT.err = d.ok ? '' : (d.err || 'Keine Verbindung zum Server'); if (phoneApp === 'ptime') renderPhone(); }); }
  if (!PT.list) return h + '<p class="pnote">Lade Spielzeiten…</p>';
  if (PT.err) h += `<p class="pnote" style="color:#ff8a7a">${esc(PT.err)}</p>`;
  const tot = PT.list.reduce((a, r) => a + r.min, 0), on = PT.list.filter(r => r.on).length;
  h += `<p class="pnote">Gezählt wird nur Online-Spielzeit, in der man sich wirklich bewegt (aktive Minuten). ${PT.list.length} Spieler · ${on} gerade online · zusammen ${fmtMin(tot)}.</p><button class="opt" id="ptre">🔄 Neu laden</button>`;
  return h + `<div class="ptlist">` + PT.list.map((r, i) => `<div class="ptrow"><span>${i + 1}.</span><b>${r.on ? '🟢 ' : ''}${esc(r.n)}</b><i>${fmtMin(r.min)}</i><small>${r.t ? 'seit ' + new Date(r.t).toLocaleDateString('de-DE') : ''}</small></div>`).join('') + '</div>';
}
function renderHouseAdmin() {
  let h = phoneHead('📨 Haus-Anträge');
  if (hAdm.list === null && !hAdm.busy) { hAdm.busy = true; hapi('list').then(d => { hAdm.busy = false; hAdm.list = d.ok ? d.list : []; hAdm.err = d.ok ? '' : (d.err || 'Fehler'); if (phoneApp === 'hreq') renderPhone(); }); }
  if (!hAdm.list) return h + `<p class="pnote">Lade Anträge…</p>`;
  if (hAdm.err) h += `<p class="pnote" style="color:#ff8a7a">${esc(hAdm.err)}</p>`;
  h += `<p class="pnote">Alle Anträge für Custom-Häuser. Unpassende Bilder bitte sofort löschen. ${hAdm.list.filter(r => r.st === 'neu').length} neu.</p><button class="opt" data-hreload>🔄 Neu laden</button>`;
  if (!hAdm.list.length) h += `<p class="pnote">Noch keine Anträge.</p>`;
  return h + hAdm.list.map(r => `<div class="scard"><div class="t">🏠 ${esc(r.place)}</div><p><b>${esc(r.fromN)}</b> · ${new Date(r.t).toLocaleString('de-DE')}</p>` +
    (r.img === false ? '<p class="pnote">📝 Nur Text, kein Bild</p>' : hAdm.imgs[r.id] ? `<img class="hprev" alt="Bild vom Antrag" src="${hAdm.imgs[r.id]}">` : `<button class="opt" data-himg="${r.id}">🖼 Bild anzeigen</button>`) +
    `<p>${esc(r.text) || '–'}</p><p style="color:${HST[r.st][1]}">${HST[r.st][0]}</p><div class="opts">` +
    [['arbeit', '🔨 In Arbeit'], ['ok', '✅ Annehmen'], ['nein', '❌ Ablehnen'], ['del', '🗑 Löschen']].map(([st, l]) => `<button class="opt ${r.st === st ? 'on' : ''}" data-hset="${r.id}|${st}">${l}</button>`).join('') + '</div></div>').join('');
}
function wireHouseAdmin(b) {
  if (phoneApp !== 'hreq') return;
  b.querySelectorAll('[data-hreload]').forEach(x => x.onclick = () => { hAdm.list = null; renderPhone(); });
  b.querySelectorAll('[data-himg]').forEach(x => x.onclick = async () => { x.disabled = true; x.textContent = 'Lädt…'; const d = await hapi('img', { id: x.dataset.himg }); if (d.ok) hAdm.imgs[x.dataset.himg] = d.img; renderPhone(); });
  b.querySelectorAll('[data-hset]').forEach(x => x.onclick = async () => {
    const [id, st] = x.dataset.hset.split('|'); if (st === 'del' && !confirm('Antrag wirklich löschen?')) return;
    const d = await hapi('set', { id, st }); if (d.ok) { if (st === 'del') { hAdm.list = hAdm.list.filter(r => r.id !== id); delete hAdm.imgs[id]; } else { const r = hAdm.list.find(q => q.id === id); if (r) r.st = st; } } else msg(d.err || 'Fehler');
    renderPhone();
  });
}
function renderPhone() {
  const b = $('pbody'); let h = '';
  $('pclock').textContent = clockText();
  if (phoneApp === 'home') {
    h = `<div class="pwall"><div class="pbig">${clockText()}</div><div>${weatherName()} · Level ${charLevel()}</div></div><div class="apps">` +
      APPS.filter(a => (a[0] !== 'admin' && a[0] !== 'hreq' && a[0] !== 'ptime') || isAdmin()).map(([id, ic, n, c]) => `<button class="app" data-app="${id}"${id === 'chat' && CH.unread ? ` data-badge="${CH.unread}"` : ''}><b style="background:${c}">${ic}</b>${n}</button>`).join('') + '</div>';
  } else if (phoneApp === 'skins') {
    h = phoneHead('Skins') + `<p class="pnote">Gekaufte Skins kannst du spielen <b>und</b> ihre Kleidung im Kleiderschrank anziehen. ¥ ${S.yen.toLocaleString('de-DE')}</p><div class="pgrid">` +
      CHARS.map((c, i) => { const own = ownsChar(i), img = document.querySelector(`#chars .ch[data-i="${i}"] img`);
        return `<div class="pcard ${i === S.char && !S.look ? 'on' : ''}"><img alt="" src="${img ? img.src : ''}"><b>${esc(c.name)}</b>` +
          (own ? `<button data-play="${i}">${i === S.char && !S.look ? 'Aktiv' : 'Spielen'}</button>` : c.adminOnly ? '<button disabled>Nur Admins</button>' : c.pack ? '<button disabled>📚 Anime-Laden</button>' : `<button data-buy="${i}" ${S.yen < c.price ? 'disabled' : ''}>¥ ${c.price.toLocaleString('de-DE')}</button>`) + '</div>'; }).join('') + '</div>';
  } else if (phoneApp === 'wardrobe') h = renderWardrobe();
  else if (phoneApp === 'style') h = renderStyles();
  else if (phoneApp === 'garage') h = renderGarage();
  else if (phoneApp === 'fleet') h = renderFleet();
  else if (phoneApp === 'tube') h = renderTube();
  else if (phoneApp === 'chat') h = renderChat();
  else if (phoneApp === 'gallery') h = renderGallery();
  else if (phoneApp === 'sights') h = renderSights();
  else if (phoneApp === 'pets') h = phoneHead('🐾 Haustiere') + petsHTML();
  else if (phoneApp === 'weather') h = phoneHead('Wetter & Zeit') + `<div class="pwall"><div class="pbig">${clockText()}</div><div>${weatherName()}</div></div><p class="pnote">Ein Tag dauert 16 Minuten. Das Wetter wechselt von selbst: Sonne, Regen, Gewitter, Nebel und im Norden und auf hohen Bergen Schneestürme.</p>`;
  else if (phoneApp === 'profile') h = renderProfile();
  else if (phoneApp === 'online') h = renderOnline();
  else if (phoneApp === 'rank') h = renderRanking();
  else if (phoneApp === 'admin' && isAdmin()) h = renderAdmin();
  else if (phoneApp === 'house') h = renderHouse();
  else if (phoneApp === 'yokai') h = renderYokaiBook();
  else if (phoneApp === 'hreq' && isAdmin()) h = renderHouseAdmin();
  else if (phoneApp === 'ptime' && isAdmin()) h = renderPlaytime();
  else if (phoneApp === 'missions') h = renderMissions();
  else if (phoneApp === 'train') h = renderTrain();
  else if (phoneApp === 'settings') h = renderSettings();
  else if (phoneApp === 'aura') h = renderAuras();
  else if (phoneApp === 'contacts') h = renderContacts();
  else if (phoneApp === 'contact') h = renderContact(phoneArg);
  else if (phoneApp === 'map') { closeUI(); openUI('map'); return; }
  b.innerHTML = h;
  b.querySelectorAll('[data-app]').forEach(x => x.onclick = () => openPhone(x.dataset.app));
  b.querySelectorAll('[data-buy]').forEach(x => x.onclick = () => { buySkin(+x.dataset.buy); renderPhone(); });
  b.querySelectorAll('[data-play]').forEach(x => x.onclick = () => { S.look = null; closeUI(); switchChar(+x.dataset.play); });
  wireMissions(b); wireTrain(b); if (phoneApp === 'settings') wireSettings(b); wireWardrobe(b); wireStyles(b); wireGarage(b); if (phoneApp === 'fleet') wireFleet(b); if (phoneApp === 'tube') wireTube(b); if (phoneApp === 'chat') wireChat(b); if (phoneApp === 'gallery') wireGallery(b); if (phoneApp === 'pets') wirePets(b); wireAdmin(b); wireOnline(b); wireHouse(b); wireHouseAdmin(b); if (phoneApp === 'ptime' && $('ptre')) $('ptre').onclick = () => { PT.list = null; renderPhone(); }; if (phoneApp === 'yokai') wireYokaiBook(b);
}
function renderWardrobe() {
  const L = ensureLook(), owned = CHARS.map((c, i) => i).filter(ownsChar);
  const outfits = [], seen = new Set();
  for (const i of owned) { const c = CHARS[i], k = c.outfit + c.top + c.bottom + c.acc1; if (seen.has(k)) continue; seen.add(k); outfits.push(i); }
  const shoes = [...new Set(owned.map(i => CHARS[i].shoe))];
  const accs = [...new Set(owned.flatMap(i => CHARS[i].extras))].filter(a => ACC_NAMES[a]);
  const glows = [...new Set(owned.map(i => CHARS[i].glow).filter(Boolean))];
  const hairs = [...new Set(HAIR_M.concat(HAIR_F))], HN = { swept: 'Seitenscheitel', spiky: 'Stachelig', buzz: 'Kurz', mohawk: 'Irokese', ponytail: 'Zopf', long: 'Lang', messy: 'Wuschelig', twintails: 'Zwei Zöpfe', bob: 'Bob', bun: 'Dutt' };
  const tog = (id, name) => `<button class="opt ${L.extras.includes(id) ? 'on' : ''}" data-acc="${id}">${name}</button>`;
  return phoneHead('Kleiderschrank') + `<p class="pnote">Kleidung bekommst du, wenn du den Skin kaufst, der sie trägt (${owned.length} Skins).</p>` +
    `<h4>Geschlecht</h4>${chips([[0, 'Mann'], [1, 'Frau']], L.f, 'data-f')}` +
    `<h4>Körperbau</h4>${chips([[.86, 'Klein'], [.95, 'Schlank'], [1, 'Normal'], [1.08, 'Groß'], [1.14, 'Riesig']], L.scale || 1, 'data-scale')}` +
    `<h4>Hautfarbe</h4>${swatches(SKINS.concat(glows.length ? ['#2a2a33'] : []), L.skin, 'data-skin')}` +
    `<h4>Augen</h4>${swatches(EYES, L.glow ? '' : L.eye, 'data-eye')}${glows.length ? `<div class="sub2">Leuchtaugen</div>${swatches(glows, L.glow, 'data-glow')}` : ''}` +
    `<h4>Frisur</h4>${chips(hairs.map(x => [x, HN[x] || x]), L.hair, 'data-hair')}` +
    `<h4>Haarfarbe</h4>${swatches(HAIRC, L.hairC, 'data-hairc')}` +
    `<h4>Kleidung</h4><div class="opts">${outfits.map(i => `<button class="opt ${CHARS[i].outfit === L.outfit && CHARS[i].top === L.top && CHARS[i].acc1 === L.acc1 ? 'on' : ''}" data-outfit="${i}"><i class="dot" style="background:${CHARS[i].top}"></i>${OUTFIT_NAMES[CHARS[i].outfit] || CHARS[i].outfit} (${esc(CHARS[i].name)})</button>`).join('')}</div>` +
    `<h4>Schuhe</h4>${swatches(shoes, L.shoe, 'data-shoe')}` +
    `<h4>Accessoires</h4><div class="opts">${accs.map(a => tog(a, ACC_NAMES[a])).join('') || '<span class="pnote">Kaufe Skins mit Brille, Schal, Kapuze … um sie zu bekommen.</span>'}</div>` +
    `<h4>Schmuck, Tattoos & Narben</h4><div class="opts">${Object.entries(FREE_ACC).map(([a, n]) => tog(a, n)).join('')}</div>${L.extras.includes('tattoo') ? swatches(['#b3201f', '#1f4e9c', '#111111', '#7a3fb0', '#e0a020'], L.tatC, 'data-tat') : ''}` +
    `<h4>Stimme</h4>${chips(VOICES.map((v, i) => [i, v]), L.voice, 'data-voice')}` +
    `<h4>Persönlichkeit</h4>${chips(PERSONAS.map((v, i) => [i, v]), L.persona, 'data-persona')}` +
    `<div style="margin-top:14px"><button class="opt" data-reset="1">Zurück zum Skin-Look</button></div>`;
}
function wireWardrobe(b) {
  const L = () => ensureLook(), upd = () => { refreshPlayer(); renderPhone(); };
  const on = (attr, f) => b.querySelectorAll(`[${attr}]`).forEach(x => x.onclick = () => { f(x.getAttribute(attr)); upd(); });
  on('data-f', v => L().f = +v); on('data-scale', v => L().scale = +v); on('data-skin', v => L().skin = v);
  on('data-eye', v => { L().eye = v; L().glow = null; }); on('data-glow', v => L().glow = v);
  on('data-hair', v => L().hair = v); on('data-hairc', v => L().hairC = v); on('data-shoe', v => L().shoe = v); on('data-tat', v => L().tatC = v);
  on('data-voice', v => { L().voice = +v; voiceBlip(); }); on('data-persona', v => L().persona = +v);
  on('data-outfit', v => { const c = CHARS[+v], l = L(); Object.assign(l, { outfit: c.outfit, top: c.top, bottom: c.bottom, shirt: c.shirt, acc1: c.acc1 }); });
  on('data-acc', v => { const e = L().extras, k = e.indexOf(v); if (k >= 0) e.splice(k, 1); else e.push(v); });
  on('data-reset', () => { S.look = null; });
}
function voiceBlip() {
  const a = actx; if (!a || a.state !== 'running') return;
  const v = S.look ? S.look.voice : 1, f = [520, 330, 190][v], t = a.currentTime, o = a.createOscillator(), g = a.createGain();
  o.type = 'triangle'; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * 1.4, t + .12); o.frequency.exponentialRampToValueAtTime(f * .9, t + .25);
  g.gain.setValueAtTime(.08, t); g.gain.exponentialRampToValueAtTime(.0001, t + .3); o.connect(g); g.connect(aOut(a)); o.start(t); o.stop(t + .3);
}
const GREET = [['Hm. Nicht schlecht.', 'Zu einfach.', 'Weiter geht\'s.'], ['Juhu, geschafft!', 'Das macht Spaß!', 'Super!'], ['Pflicht erfüllt.', 'Konzentration.', 'Gut.'], ['JAAA! Mehr!', 'Kommt doch alle!', 'Haha!'], ['Oh… hat geklappt.', 'Äh… danke.', 'Uff.']];
function personaLine() { const p = S.look ? S.look.persona : 0; return pick(GREET[p] || GREET[0], Math.random); }
function renderProfile() {
  const lv = charLevel(), nx = levelXp(lv + 1), cur = levelXp(lv);
  return phoneHead('Profil') + `<div class="pwall"><div class="pbig">${esc(G.user ? G.user.name : 'Gast')}</div><div>${isAdmin() ? '🛡 Admin · ' : ''}Charakterlevel ${lv}</div></div>` +
    `<div class="lvl"><span>Erfahrung</span><i><s style="width:${clamp((S.xp - cur) / (nx - cur), 0, 1) * 100}%"></s></i><small>${S.xp} / ${nx} XP</small></div>` +
    Object.entries(STYLES).map(([id, st]) => `<div class="lvl"><span>${st.icon} ${st.name}</span><i><s style="width:${clamp(((S.sxp[id] || 0) - styleXpFor(styleLvl(id))) / (styleXpFor(styleLvl(id) + 1) - styleXpFor(styleLvl(id))), 0, 1) * 100}%;background:${st.color}"></s></i><small>Stufe ${styleLvl(id)}</small></div>`).join('') +
    `<p class="pnote">Besiegte Gegner: ${S.kills} · Kräfte: ${S.powers.length} · Katanas: ${S.katanas.length} · Skins: ${CHARS.filter((c, i) => ownsChar(i)).length} · Fahrzeuge: ${S.vehicles.length}</p>`;
}
let admTo = 'me';
const admName = () => admTo === 'me' ? 'dich' : admTo === 'all' ? 'alle Spieler' : (others.get(admTo) || { name: '?' }).name;
// Admin-Befehl ausführen (bei sich selbst) oder vom Admin empfangen (bei anderen)
function admApply(a, arg, from) {
  const by = from ? '🛡 Admin ' + from + ': ' : '';
  if (a === 'yen') { const n = arg === 'big' ? 100000 : 10000; S.yen += n; if (from) msg(by + 'du bekommst ¥' + n.toLocaleString('de-DE') + '!', true); }
  else if (a === 'heal') { P.hp = P.maxHp; P.mana = P.maxMana; if (from) msg(by + 'Leben & Mana voll!', true); }
  else if (a === 'god') { P.god = !P.god; if (from) msg(by + (P.god ? 'du bist unverwundbar!' : 'Unverwundbar ist aus'), true); }
  else if (a === 'turbo') { P.turbo = !P.turbo; if (from) msg(by + (P.turbo ? 'Superschnell an!' : 'Superschnell aus'), true); }
  else if (a === 'all') { for (const pw of POWERS) if (pw.cat !== 'legend' && !S.powers.includes(pw.id)) S.powers.push(pw.id); for (const k of KATANAS) if (!S.katanas.includes(k.id)) S.katanas.push(k.id); renderHotbar(); if (from) msg(by + 'du hast alle Kräfte & Katanas!', true); }
  else if (a === 'bring' && Array.isArray(arg)) { if (P.veh) exitVehicle(); const x = arg[0] + 3, z = arg[2] + 3; P.pos.set(x, groundAt(x, z) + .5, z); P.vel.set(0, 0, 0); if (from) msg(by + 'du wurdest geholt!', true); }
  else if (a === 'place' && typeof arg === 'string') { const pl = places.find(p => p.name === arg); if (pl) { if (P.veh) exitVehicle(); P.pos.set(pl.x + 6, groundAt(pl.x + 6, pl.z + 6) + 1, pl.z + 6); P.vel.set(0, 0, 0); msg((by || '') + 'Teleport nach ' + pl.name, !!from); } }
  else if (a === 'kick') { msg(by + 'du wurdest für 10 Minuten aus dem Online-Modus entfernt.', true); }
  if (from) { sfx('buy'); save(); if (G.ui === 'phone') renderPhone(); }
}
function admDo(a, arg) {
  if (!isAdmin()) return;
  if (admTo === 'me') { admApply(a, arg); return; }
  if (!NET.admin || NET.status !== 'online') { msg('Für andere Spieler musst du online sein (Online-App).'); return; }
  if (a === 'bring') arg = [P.pos.x, P.pos.y, P.pos.z];
  netSend({ t: 'adm', a, arg, to: admTo });
  msg('🛡 ' + ({ yen: 'Geld geschickt an ', heal: 'Geheilt: ', god: 'Unverwundbar umgeschaltet für ', turbo: 'Superschnell umgeschaltet für ', all: 'Alle Kräfte für ', bring: 'Hergeholt: ', place: 'Teleportiert: ', kick: 'Entfernt: ' }[a] || '') + admName());
  if (a === 'kick' && admTo !== 'all') admTo = 'me';
}
function renderAdmin() {
  if (admTo !== 'me' && admTo !== 'all' && !others.has(admTo)) admTo = 'me';
  const pl = [...others.values()], other = admTo !== 'me';
  return phoneHead('🛡 Admin') + `<p class="pnote">Nur Admins sehen diese Seite.</p>` +
    `<h4>Für wen?</h4><div class="opts"><button class="opt ${admTo === 'me' ? 'on' : ''}" data-to="me">🙂 Mich (${esc(G.user.name)})</button>` +
    (pl.length ? `<button class="opt ${admTo === 'all' ? 'on' : ''}" data-to="all">👥 Alle Spieler</button>` + pl.map(o => `<button class="opt ${admTo === o.id ? 'on' : ''}" data-to="${o.id}">${esc(o.name)}</button>`).join('') : '') + `</div>` +
    (pl.length ? '' : `<p class="pnote">${NET.status === 'online' ? 'Gerade ist niemand sonst online.' : 'Schalte in der Online-App den Online-Modus an, um andere Spieler zu wählen.'}</p>`) +
    (NET.status === 'online' && !NET.admin && pl.length ? '<p class="pnote" style="color:#ff8a8a">Der Server erkennt dich nicht als Admin.</p>' : '') +
    `<p class="pnote">Gewählt: <b>${esc(admName())}</b></p>` +
    `<h4>Geld</h4><div class="opts"><button class="opt" data-adm="y10">+ ¥10.000</button><button class="opt" data-adm="y100">+ ¥100.000</button></div>` +
    (other ? `<h4>Spieler</h4><div class="opts"><button class="opt" data-adm="bring">📍 Zu mir holen</button>${admTo !== 'all' ? '<button class="opt" data-adm="goto">✈ Hinreisen</button>' : ''}<button class="opt" data-adm="kick" style="background:#7a2020">🚫 Rauswerfen (10 Min.)</button></div>` : '') +
    (other ? '<p class="pnote">Uhrzeit und Wetter gelten nur für dich.</p>' : '') +
    `<h4>Uhrzeit</h4><div class="opts"><button class="opt" data-adm="t7">Morgen</button><button class="opt" data-adm="t12">Mittag</button><button class="opt" data-adm="t18.5">Abend</button><button class="opt" data-adm="t23">Nacht</button></div>` +
    `<h4>Wetter</h4>${chips(Object.entries(WEATHER).map(([k, w]) => ['w' + k, w.name]), 'w' + weather.cur, 'data-adm')}` +
    `<h4>Cheats</h4><div class="opts"><button class="opt ${!other && P.god ? 'on' : ''}" data-adm="god">Unverwundbar</button><button class="opt ${!other && P.turbo ? 'on' : ''}" data-adm="turbo">Superschnell</button><button class="opt" data-adm="mana">Volles Mana & Leben</button><button class="opt" data-adm="all">Alle Kräfte & Katanas</button></div>` +
    `<h4>Teleport</h4><div class="opts">${places.filter(p => p.size > 30).slice(0, 24).map(p => `<button class="opt" data-adm="tp:${esc(p.name)}">${esc(p.name)}</button>`).join('')}</div>`;
}
function wireAdmin(b) {
  b.querySelectorAll('[data-to]').forEach(x => x.onclick = () => { const v = x.dataset.to; admTo = v === 'me' || v === 'all' ? v : +v; renderPhone(); });
  b.querySelectorAll('[data-adm]').forEach(x => x.onclick = () => {
    if (!isAdmin()) return; const a = x.dataset.adm;
    if (a === 'kick' && !confirm(admName() + ' für 10 Minuten aus dem Online-Modus entfernen?')) return;
    if (admTo !== 'me' && !(a[0] === 't' && a[1] !== 'p' && a !== 'turbo') && a[0] !== 'w') {
      if (a === 'goto') { const o = others.get(admTo); if (o) { if (P.veh) exitVehicle(); P.pos.set(o.pos.x + 3, groundAt(o.pos.x + 3, o.pos.z + 3) + .5, o.pos.z + 3); P.vel.set(0, 0, 0); closeUI(); msg('Du bist bei ' + o.name); } return; }
      if (a === 'y10' || a === 'y100') admDo('yen', a === 'y100' ? 'big' : 'small');
      else if (a === 'mana') admDo('heal'); else if (a.startsWith('tp:')) admDo('place', a.slice(3));
      else admDo(a);
      renderPhone(); return;
    }
    if (a === 'y10') S.yen += 10000; else if (a === 'y100') S.yen += 100000;
    else if (a[0] === 't' && a[1] !== 'p' && a !== 'turbo') G.clock = +a.slice(1);
    else if (a[0] === 'w') setWeather(a.slice(1));
    else if (a === 'god') P.god = !P.god; else if (a === 'turbo') P.turbo = !P.turbo;
    else if (a === 'mana') { P.mana = P.maxMana; P.hp = P.maxHp; }
    else if (a === 'all') { for (const pw of POWERS) if (pw.cat !== 'legend' && !S.powers.includes(pw.id)) S.powers.push(pw.id); for (const k of KATANAS) if (!S.katanas.includes(k.id)) S.katanas.push(k.id); renderHotbar(); }
    else if (a.startsWith('tp:')) { const pl = places.find(p => p.name === a.slice(3)); if (pl) { if (P.veh) exitVehicle(); P.pos.set(pl.x + 6, groundAt(pl.x + 6, pl.z + 6) + 1, pl.z + 6); P.vel.set(0, 0, 0); closeUI(); msg('Teleport nach ' + pl.name); return; } }
    sfx('buy'); save(); renderPhone();
  });
}


/* ================= Kampfstile, Level, Spezialangriffe ================= */
const STYLES = {
  samurai: { name: 'Samurai', icon: '⚔', color: '#c62f2f', desc: 'Katana +35 % Schaden und schnellere 5er-Kombo: Querschlag, Schulterhieb, Stich, Hieb von oben, Drehschlag.', sp: 'Iaido-Blitzschnitt: rast nach vorne und schneidet alles durch.' },
  ninja: { name: 'Ninja', icon: '🥷', color: '#5a5a64', desc: '+22 % Tempo, Doppelsprung, Gegner bemerken dich erst spät (Tarnung).', sp: 'Kunai-Fächer: wirft 7 Kunai und verschwindet im Rauch.' },
  magier: { name: 'Magier', icon: '🔮', color: '#7a3fb0', desc: 'Kräfte +35 % Schaden, doppelt so schnell Mana.', sp: 'Arkane Nova: riesige Explosion aus deinem Element.' },
  kampf: { name: 'Kampfkünstler', icon: '👊', color: '#e0a020', desc: 'Fäuste +50 % Schaden, schnellere Schläge, jeder 4. Schlag ist ein Finisher.', sp: 'Hundert Fäuste: ein Hagel aus Schlägen.' },
  jaeger: { name: 'Dämonenjäger', icon: '👹', color: '#2fa6b5', desc: '+45 % Schaden gegen Oni, +50 % gegen Dämonentempel.', sp: 'Geisterketten: zieht alle Dämonen heran und bannt sie.' }};
const levelXp = l => 50 * (l - 1) * (l - 1);
const charLevel = () => Math.floor(Math.sqrt((S.xp || 0) / 50)) + 1;
const styleXpFor = l => 120 * (l - 1) * (l - 1);
const styleLvl = id => Math.min(20, Math.floor(Math.sqrt(((S.sxp && S.sxp[id]) || 0) / 120)) + 1);
function addXp(n) {
  const before = charLevel(); S.xp = (S.xp || 0) + n; const now = charLevel();
  P.maxHp = 100 + (now - 1) * 6 + trLvl('ausdauer') * 10;
  if (now > before) { NET.scoreT = Math.min(NET.scoreT, 2); P.hp = P.maxHp; msg(`⭐ Level ${now}! Mehr Leben. ${personaLine()}`, true); sfx('buy'); particles.emit(_v.copy(P.pos).setY(P.pos.y + 1), 60, '#ffd23f', { speed: 6, up: 4, size: 1.4, life: .9 }); }
}
function addStyleXp(n) {
  const id = S.style, b = styleLvl(id); S.sxp[id] = (S.sxp[id] || 0) + n;
  if (styleLvl(id) > b) msg(`${STYLES[id].icon} ${STYLES[id].name} Stufe ${styleLvl(id)}!`, true);
}
let comboN = 0, comboTimer = 0;
function comboHit() {
  comboN++; comboTimer = 2.2;
  const el = $('combo'); if (comboN >= 3) { el.textContent = comboN + ' HITS'; el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); el.style.opacity = 1; }
}
function hitStop(t) { G.hitstop = Math.max(G.hitstop || 0, t); }
function slowMo(t) { G.slowmo = Math.max(G.slowmo || 0, t); }
function renderStyles() {
  return phoneHead('Kampfstil') + `<p class="pnote">Wechsel jederzeit. Jeder Stil steigt beim Kämpfen im Level. Spezialangriff: <b>G</b> oder Taste „Spezial“.</p>` +
    Object.entries(STYLES).map(([id, st]) => `<div class="scard ${S.style === id ? 'on' : ''}" style="border-color:${S.style === id ? st.color : 'transparent'}"><div class="t"><b style="background:${st.color}">${st.icon}</b>${st.name} <small>Stufe ${styleLvl(id)}</small></div><p>${st.desc}</p><p><i>Spezial: ${st.sp}</i></p><button data-style="${id}" ${S.style === id ? 'disabled' : ''}>${S.style === id ? 'Aktiv' : 'Wählen'}</button></div>`).join('');
}
function wireStyles(b) { b.querySelectorAll('[data-style]').forEach(x => x.onclick = () => { S.style = x.dataset.style; msg('Kampfstil: ' + STYLES[S.style].name, true); sfx('buy'); save(); renderPhone(); }); }
function doSpecial(st) {
  if (P.veh || P.dead > 0) return;
  if (P.spCd > 0) { msg('Spezialangriff lädt …'); return; }
  if (P.mana < 25) { msg('Nicht genug Mana'); return; }
  P.mana -= 25; P.spCd = 6; const id = S.style, lv = 1 + styleLvl(id) * .05;
  const fw = new T.Vector3(Math.sin(C.yaw), 0, Math.cos(C.yaw)); P.face = C.yaw;
  addStyleXp(10); voiceBlip();
  if (id === 'magier') P.gest = { g: 3, t: .3, col: '#b98cff' }; else if (id === 'jaeger') P.gest = { g: 1, t: .45, col: '#7fe0ff' };
  if (id === 'samurai') {
    const start = P.pos.clone(), end = start.clone().addScaledVector(fw, 16); P.slash = 1; P.inv = .6;
    const steps = 8; for (let k = 1; k <= steps; k++) setTimeout(() => { const q = start.clone().lerp(end, k / steps); q.y = groundAt(q.x, q.z); if (!overlapsCollider(q.x, q.z, .4, .4, 0)) P.pos.copy(q); particles.emit(_v.copy(P.pos).setY(P.pos.y + 1), 6, '#ffffff', { speed: 1, size: 1.4, life: .4 }); }, k * 18);
    const line = new T.Mesh(new T.BoxGeometry(.18, .06, 16), new T.MeshBasicMaterial({ color: (S.katana && KAT[S.katana].glow) || '#ffffff', transparent: true, blending: T.AdditiveBlending, depthWrite: false }));
    line.position.copy(start).addScaledVector(fw, 8).setY(start.y + 1.1); line.rotation.y = C.yaw; addEffect(line, .5, (f, t) => { line.material.opacity = 1 - t; line.scale.x = 1 + t * 8; });
    setTimeout(() => { let n = 0; for (const e of enemies) if (!e.dead) { _v.copy(e.pos).sub(start).setY(0); const along = _v.dot(fw), side = Math.abs(_v.x * fw.z - _v.z * fw.x); if (along > -1 && along < 17 && side < 3) { hitEnemy(e, 110 * st.str * lv, fw); n++; } }
      for (const t of etemples) if (t.alive && Math.hypot(t.x - end.x, t.z - end.z) < 12) hitTemple(t, 150 * lv);
      sfx('boom'); C.shake = .5; hitStop(.12); if (n) slowMo(.5); }, 170);
  } else if (id === 'ninja') {
    const o = handOrigin(), d = aimDirFrom(o);
    for (let k = -3; k <= 3; k++) spawnProj('shuriken', o, d.clone().applyAxisAngle(_v2.set(0, 1, 0), k * .1), 'p', 34 * st.str * lv);
    particles.emit(_v.copy(P.pos).setY(P.pos.y + 1), 70, '#bbbbbb', { speed: 5, size: 2.2, life: .9, up: 1 });
    P.inv = 1.2; P.dash = .35; P.model.root.visible = false; setTimeout(() => { if (!P.veh) P.model.root.visible = C.mode !== 'fps'; }, 700); sfx('zap');
  } else if (id === 'magier') {
    const pw = POW[S.equip[S.sel]], col = (pw && pw.color) || '#b98cff';
    explode(P.pos.clone().setY(P.pos.y + 1), 14, 0, col); shockwave(P.pos.clone(), 120 * st.mag * lv, col, 18);
    for (let k = 0; k < 3; k++) setTimeout(() => particles.emit(_v.copy(P.pos).setY(P.pos.y + 2), 80, col, { speed: 16, size: 2, life: .7 }), k * 120);
    hitStop(.1); slowMo(.4);
  } else if (id === 'kampf') {
    let n = 0; const iv = setInterval(() => {
      P.punch = 1; P.side ^= 1; sfx('punch'); const hp = P.pos.clone().addScaledVector(fw, 1.6).setY(P.pos.y + 1.2);
      particles.emit(hp.clone().add(_v.set((Math.random() - .5), (Math.random() - .5), (Math.random() - .5))), 6, '#ffcc33', { speed: 5, size: .9, life: .25 });
      for (const e of enemies) if (!e.dead && e.pos.distanceTo(hp) < 2.6) { hitEnemy(e, 14 * st.str * lv, fw); C.shake = .1; }
      for (const t of etemples) if (t.alive && Math.hypot(t.x - hp.x, t.z - hp.z) < 9) hitTemple(t, 12);
      if (++n >= 14) { clearInterval(iv); shockwave(hp.setY(P.pos.y), 60 * st.str * lv, '#ffcc33', 7); hitStop(.12); }
    }, 70);
  } else if (id === 'jaeger') {
    const near = enemies.filter(e => !e.dead && e.pos.distanceTo(P.pos) < 28);
    for (const e of near) {
      const g = new T.BufferGeometry().setFromPoints([P.pos.clone().setY(P.pos.y + 1.2), e.pos.clone().setY(e.pos.y + 1)]);
      const ln = new T.Line(g, new T.LineBasicMaterial({ color: '#7ff6ff', transparent: true })); addEffect(ln, .6, (f, t) => { ln.material.opacity = 1 - t; });
      const pull = _v.copy(P.pos).sub(e.pos).setY(0); const dd = pull.length(); pull.normalize(); e.vel.addScaledVector(pull, Math.min(30, dd * 1.4)); e.slow = 2.5;
      setTimeout(() => { if (!e.dead) hitEnemy(e, 70 * lv * st.str, null); }, 350);
    }
    particles.emit(_v.copy(P.pos).setY(P.pos.y + 1), 50, '#7ff6ff', { speed: 8, size: 1.3, life: .6 }); sfx('zap'); if (near.length) slowMo(.35);
    if (!near.length) msg('Keine Dämonen in der Nähe');
  }
}


/* ================= Tag, Nacht & Wetter ================= */
const WEATHER = { klar: { name: '☀ Sonnig', dark: 1, fog: 1 }, wolken: { name: '⛅ Bewölkt', dark: .8, fog: .8 }, regen: { name: '🌧 Regen', dark: .6, fog: .45, rain: 1 }, gewitter: { name: '⛈ Gewitter', dark: .42, fog: .35, rain: 1.4, storm: true }, nebel: { name: '🌫 Nebel', dark: .75, fog: .12 }, schnee: { name: '❄ Schneesturm', dark: .7, fog: .2, snow: 1 } };
const weather = { cur: 'klar', t: 200, mix: 1, flash: 0 };
function setWeather(k) { weather.cur = k; weather.t = 180 + Math.random() * 200; msg('Wetter: ' + WEATHER[k].name); }
const clockText = () => { const h = Math.floor(G.clock) % 24, m = Math.floor((G.clock % 1) * 60); return `${h < 6 || h >= 20 ? '🌙' : '☀'} ${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`; };
function coldHere() { return P.pos.z < -820 || P.pos.y > 105; }
function effWeather() { const w = weather.cur, isl = islandAt(P.pos.x, P.pos.z, 60); if (isl && isl.type === 'snow') return 'schnee'; if (isl && isl.type === 'desert') return 'klar'; if ((w === 'regen' || w === 'gewitter') && coldHere()) return 'schnee'; if (w === 'schnee' && !coldHere()) return 'regen'; return w; }
const weatherName = () => WEATHER[effWeather()].name;
const _cDay = new T.Color(0xcfe4f5), _cSet = new T.Color(0xf2a26e), _cNight = new T.Color(0x0a1224), _cGrey = new T.Color(0x8a939e), _cSnow = new T.Color(0xdfe6ee);
const _zDay = new T.Color(.04, .19, .62), _zNight = new T.Color(.003, .006, .02), _zSet = new T.Color(.18, .16, .42), _tmpC = new T.Color();
let rainObj = null, snowObj = null; const RN = isTouch ? 900 : 1800;
function makePrecip() {
  const pos = new Float32Array(RN * 6); for (let i = 0; i < RN; i++) { const x = (Math.random() - .5) * 80, y = Math.random() * 40, z = (Math.random() - .5) * 80; pos.set([x, y, z, x, y - .9, z], i * 6); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3));
  rainObj = new T.LineSegments(g, new T.LineBasicMaterial({ color: 0xaac4dd, transparent: true, opacity: .55, fog: false })); rainObj.frustumCulled = false; rainObj.visible = false; scene.add(rainObj);
  const sp = new Float32Array(RN * 3); for (let i = 0; i < RN; i++) sp.set([(Math.random() - .5) * 80, Math.random() * 40, (Math.random() - .5) * 80], i * 3);
  const sg = new T.BufferGeometry(); sg.setAttribute('position', new T.BufferAttribute(sp, 3));
  snowObj = new T.Points(sg, new T.PointsMaterial({ color: 0xffffff, size: .35, transparent: true, opacity: .9, fog: false })); snowObj.frustumCulled = false; snowObj.visible = false; scene.add(snowObj);
}
function updateWorldTime(dt) {
  G.clock = (G.clock + dt * 24 / 960) % 24;
  weather.t -= dt;
  if (weather.t <= 0) { const r = Math.random(); setWeather(r < .4 ? 'klar' : r < .55 ? 'wolken' : r < .72 ? 'regen' : r < .82 ? 'gewitter' : r < .92 ? 'nebel' : 'schnee'); }
  const w = WEATHER[effWeather()];
  // Sonne
  const a = (G.clock - 6) / 12 * Math.PI, el = Math.sin(a);
  SUN_DIR.set(-Math.cos(a) * .8, Math.max(-.6, el), .35).normalize();
  const day = smooth(-.12, .25, el), sunset = smooth(.35, .05, Math.abs(el)) * smooth(-.15, .05, el);
  const fogC = _tmpC.copy(_cNight).lerp(_cDay, day).lerp(_cSet, sunset * .6);
  if (w.snow) fogC.lerp(_cSnow, .6 * (.4 + day * .6)); else if (w.dark < .9) fogC.lerp(_cGrey, (1 - w.dark) * day);
  FOGC.copy(fogC); scene.fog.color.copy(fogC); scene.background = FOGC;
  sky.material.uniforms.zen.value.copy(_zNight).lerp(_zDay, day).lerp(_zSet, sunset * .5).lerp(_cGrey, (1 - w.dark) * .7 * day);
  sky.material.uniforms.night.value = (1 - day) * (w.dark > .9 ? 1 : .2);
  weather.flash = Math.max(0, weather.flash - dt * 3);
  if (w.storm && Math.random() < dt * .12) { weather.flash = 1; setTimeout(() => sfx('boom'), 300 + Math.random() * 1200); }
  const moon = (1 - day) * .35;
  sun.intensity = (2.1 * day + moon) * (w.dark < .7 ? w.dark * .6 : w.dark) + weather.flash * 2;
  sun.color.setRGB(1, .94 - sunset * .25, .85 - sunset * .4).lerp(_tmpC.setRGB(.6, .7, 1), 1 - day);
  if (day < .02) SUN_DIR.multiplyScalar(-1).setY(Math.abs(SUN_DIR.y) + .3).normalize();
  if (cloudMat) cloudMat.emissive.setRGB(.6, .65, .7).multiplyScalar(day * w.dark + .03);
  hemi.intensity = (.25 + .7 * day) * (.55 + w.dark * .45) + weather.flash * 1.5;
  scene.fog.near *= w.fog; scene.fog.far = Math.max(140, scene.fog.far * w.fog * (.55 + .45 * day));
  // Niederschlag
  if (!rainObj) makePrecip();
  const cp = camera.position;
  rainObj.visible = !!w.rain; snowObj.visible = !!w.snow;
  if (w.rain) { rainObj.position.set(cp.x, cp.y - 15, cp.z); const ar = rainObj.geometry.attributes.position, A = ar.array, sp = 38 * dt;
    for (let i = 0; i < RN; i++) { const k = i * 6; A[k + 1] -= sp; A[k + 4] -= sp; if (A[k + 1] < 0) { const x = (Math.random() - .5) * 80, z = (Math.random() - .5) * 80; A[k] = A[k + 3] = x; A[k + 2] = A[k + 5] = z; A[k + 1] = 40; A[k + 4] = 39.1; } } ar.needsUpdate = true; }
  if (w.snow) { snowObj.position.set(cp.x, cp.y - 15, cp.z); const ar = snowObj.geometry.attributes.position, A = ar.array, t = G.time;
    for (let i = 0; i < RN; i++) { const k = i * 3; A[k + 1] -= (3 + (i % 5)) * dt; A[k] += Math.sin(t + i) * dt * 2 + dt * 6; if (A[k + 1] < 0) { A[k] = (Math.random() - .5) * 80; A[k + 2] = (Math.random() - .5) * 80; A[k + 1] = 40; } if (A[k] > 40) A[k] -= 80; } ar.needsUpdate = true; }
}


/* ================= Garage & Tuning ================= */
const rimMats = {}, TINT = new T.MeshStandardMaterial({ color: 0x020304, roughness: .08, metalness: .6 });
const carWingGeo = {};
function applyTune(m, kind, tn) {
  const K2 = CAR_KINDS[kind]; if (!K2 || K2.boat || K2.tank || K2.f1) return;
  if (tn.neon) { const n = new T.Mesh(new T.PlaneGeometry(K2.bike ? .9 : 2.6, K2.bike ? 2 : 5), new T.MeshBasicMaterial({ color: tn.neon, transparent: true, opacity: .55, blending: T.AdditiveBlending, depthWrite: false })); n.rotation.x = -Math.PI / 2; n.position.y = .08; m.add(n); }
  if (tn.rim) { const mt = rimMats[tn.rim] || (rimMats[tn.rim] = new T.MeshStandardMaterial({ vertexColors: true, color: tn.rim, roughness: .3, metalness: .6 })); for (const w of m.userData.wheels || []) w.w.material = mt; }
  if (K2.bike) return;
  if (tn.color2 && m.userData.lower) m.userData.lower.material = carMat(tn.color2);
  if (tn.tint && m.userData.glass) m.userData.glass.material = TINT;
  if (tn.wing && !K2.spoiler && kind !== 'gt3rs' && !K2.cargo) {
    const B = Math.min(...K2.body.map(p => p[0])), top = K2.body.reduce((a, p) => p[0] < B + .5 ? Math.max(a, p[1]) : a, 0);
    const g = carWingGeo[kind] || (carWingGeo[kind] = new PB().box('#111', 0, top + .28, B + .25, K2.w - .15, .05, .4).box('#111', .5, top + .12, B + .3, .05, .26, .1).box('#111', -.5, top + .12, B + .3, .05, .26, .1).box('#111', K2.w / 2 - .1, top + .28, B + .25, .03, .16, .42).box('#111', -K2.w / 2 + .1, top + .28, B + .25, .03, .16, .42).geo());
    const w = new T.Mesh(g, LIGHTMAT); w.castShadow = true; m.add(w);
  }
  if (tn.low) { const piv = new Set((m.userData.wheels || []).map(w => w.piv)); for (const c of m.children) if (!piv.has(c)) c.position.y -= .08; }
}
function refreshRide(kind) { // Änderungen sofort am herbeigerufenen Auto zeigen
  const v = myRide; if (!v || v.kind !== kind) return;
  const old = v.mesh, m = makeCar(kind, (S.tune[kind] || {}).color || VEH[kind].col || '#c62f2f'); applyTune(m, kind, S.tune[kind] || {});
  m.position.copy(old.position); m.rotation.copy(old.rotation); m.visible = old.visible; scene.remove(old); v.mesh = m;
}
let myRide = null;
function summonVehicle(kind, opt = null) {
  if (P.veh) { msg('Steig zuerst aus.'); return; }
  const tn = opt ? {} : S.tune[kind] || {}, col = opt ? opt.col : tn.color || VEH[kind].col || '#c62f2f';
  let pos = null, yaw = C.yaw;
  if (CAR_KINDS[kind].boat) {
    outer: for (let r = 8; r < 260; r += 8) for (let k = 0; k < 24; k++) { const a = k / 24 * TAU, x = P.pos.x + Math.sin(a) * r, z = P.pos.z + Math.cos(a) * r; if (heightAt(x, z) < -1.5 && heightAt(x + 4, z) < -1 && heightAt(x - 4, z) < -1) { pos = new T.Vector3(x, .05, z); yaw = a; break outer; } }
    if (!pos) { msg('Kein Wasser in der Nähe – geh an die Küste!'); return; }
  } else {
    const rx = -Math.cos(C.yaw) * 4, rz = Math.sin(C.yaw) * 4; pos = new T.Vector3(P.pos.x + rx, 0, P.pos.z + rz); pos.y = groundAt(pos.x, pos.z);
  }
  if (myRide) { scene.remove(myRide.mesh); const i = cars.indexOf(myRide); if (i >= 0) cars.splice(i, 1); }
  const m = makeCar(kind, col); applyTune(m, kind, tn); if (opt) addLivery(m, opt.pack);
  m.position.copy(pos); m.rotation.y = yaw;
  myRide = { kind, mesh: m, ai: false, parked: true, own: !opt, pk: opt ? opt.pack.id : null, pos, yaw, pitch: 0, roll: 0, type: 'car', speed: 0 };
  cars.push(myRide); particles.emit(_v.copy(pos).setY(pos.y + 1), 30, '#ffffff', { speed: 4, size: 1.2, life: .5 }); sfx('buy');
  msg((opt ? opt.name : VEH[kind].name) + ' ist da! Drück F zum Einsteigen.'); closeUI();
}
// Fahrzeugmenü: alle eigenen Fahrzeuge (Autos, Boote, Flugzeuge) an einem Ort – mit einem Tipp herbeirufen
let mySky = null;
function fleetList() {
  const cars = S.vehicles.filter(k => VEH[k]).map(k => ({ k, t: VEH[k].boat ? 'boat' : 'car', name: VEH[k].name, icon: VEH[k].icon, col: (S.tune[k] || {}).color || VEH[k].col || '#33293b', max: VEH[k].max }));
  const pl = ['prop', 'heli', ...S.planes.filter(k => k !== 'prop' && k !== 'heli')].filter(k => PLANE_INFO[k]).map(k => ({ k, t: PLANE_INFO[k].heli ? 'heli' : 'plane', name: PLANE_INFO[k].name + (k === 'prop' || (k === 'heli' && !S.planes.includes('heli')) ? ' (gratis)' : ''), icon: PLANE_INFO[k].heli ? '🚁' : k === 'blackbird' ? '🕶️' : k === 'fighter' ? '🛩️' : '✈️', col: PLANE_INFO[k].color, max: PLANE_INFO[k].max }));
  const pk = []; for (const p of PACKS) if (hasPack(p.id)) { for (const w of ['car', 'boat', 'plane']) { const it = p[w], info = w === 'plane' ? PLANE_INFO[it.base] : VEH[it.base]; pk.push({ k: p.id + ':' + w, t: w, name: it.name + ' 📚', icon: w === 'plane' ? '✈️' : w === 'boat' ? '⛵' : '🚗', col: it.col, max: info.max }); } }
  return cars.concat(pk, pl);
}
const fleetSellPrice = f => { if (f.k.includes(':')) return 0; if (f.t === 'car' || f.t === 'boat') return S.vehicles.includes(f.k) ? Math.round(VEH[f.k].price * .5 / 50) * 50 : 0; return f.k !== 'prop' && f.k !== 'heli' && S.planes.includes(f.k) ? Math.round(PLANE_INFO[f.k].price * .5 / 50) * 50 : 0; };
function fleetCard(f) {
  const t = f.t, fav = (S.favs || []).includes(f.k), sp = fleetSellPrice(f);
  return `<div class="scard"><div class="t"><b style="background:${f.col}">${f.icon}</b>${esc(f.name)}<button class="favb ${fav ? 'on' : ''}" data-fav="${f.k}" title="Favorit">${fav ? '⭐' : '☆'}</button></div><p>max. ${Math.round(f.max * 3.6)} km/h</p><div class="opts"><button class="opt on" data-spawn="${t === 'car' || t === 'boat' ? 'v' : 'p'}|${f.k}">Spawnen</button>${t === 'plane' || t === 'heli' ? `<button class="opt" data-spawn="a|${f.k}">☁️ In der Luft spawnen</button>` : ''}${sp ? `<button class="opt" data-vsell="${f.t}|${f.k}">💰 Verkaufen ¥${sp.toLocaleString('de-DE')}</button>` : ''}</div>${t === 'car' && parkInfo(f.k) ? `<div class="parkrow"><span>🅿️ Zuhause parken:</span>${Array.from({ length: PARK_N }, (_, i) => `<button class="pslot ${(S.park || [])[i] === f.k ? 'on' : ''}" data-park="${i}|${f.k}">${i + 1}</button>`).join('')}</div>` : ''}</div>`;
}
function renderFleet() {
  const L = fleetList(), grp = [['car', '🚗 Autos'], ['boat', '⛵ Boote'], ['plane', '✈️ Flugzeuge'], ['heli', '🚁 Hubschrauber']];
  const favs = (S.favs || []).map(k => L.find(f => f.k === k)).filter(Boolean);
  return phoneHead('🚘 Meine Fahrzeuge') + `<p class="pnote">Tippe auf <b>Spawnen</b> und das Fahrzeug erscheint neben dir. Mit ☆ machst du ein Fahrzeug zum <b>Favoriten</b> – Favoriten stehen immer ganz oben. Gekaufte Fahrzeuge kannst du für die Hälfte des Preises verkaufen. Mit <b>🅿️ 1–6</b> stellst du ein Auto auf einen Parkplatz neben deinem Zuhause. Taste: <b>N</b></p>` +
    (favs.length ? `<div class="sub2">⭐ Favoriten (${favs.length})</div>` + favs.map(fleetCard).join('') : '') +
    grp.map(([t, title]) => { const l = L.filter(f => f.t === t && !(S.favs || []).includes(f.k)); if (!l.length) return ''; return `<div class="sub2">${title} (${l.length})</div>` + l.map(fleetCard).join(''); }).join('') +
    (S.vehicles.length ? '' : '<p class="pnote">Du hast noch kein Auto – kauf eins in der 🚗 Garage!</p>');
}
function sellVehicle(t, k) {
  const f = fleetList().find(x => x.k === k && x.t === t); if (!f) return; const sp = fleetSellPrice(f); if (!sp) return;
  if (!confirm(`${f.name} für ¥${sp.toLocaleString('de-DE')} verkaufen?`)) return;
  if (t === 'car' || t === 'boat') {
    S.vehicles = S.vehicles.filter(x => x !== k); delete S.tune[k];
    if (myRide && myRide.kind === k && !myRide.pk) { if (P.veh === myRide) exitVehicle(); scene.remove(myRide.mesh); const i = cars.indexOf(myRide); if (i >= 0) cars.splice(i, 1); myRide = null; }
  } else {
    S.planes = S.planes.filter(x => x !== k);
    if (mySky && mySky.kind === k && !mySky.pk) { if (P.veh === mySky) { msg('Lande zuerst und steig aus.'); S.planes.push(k); return; } scene.remove(mySky.mesh); const i = planes.indexOf(mySky); if (i >= 0) planes.splice(i, 1); mySky = null; }
  }
  S.favs = (S.favs || []).filter(x => x !== k); S.yen += sp; sfx('coin'); msg(`💰 ${f.name} verkauft: +¥${sp.toLocaleString('de-DE')}`, true); save(); renderPhone();
}
function spawnSky(kind, air, opt = null) {
  if (P.veh) { msg('Steig zuerst aus.'); return; }
  if (HT || YK.zone) { msg('Hier kannst du kein Flugzeug rufen.'); return; }
  const heli = PLANE_INFO[kind].heli, fx = -Math.sin(C.yaw), fz = -Math.cos(C.yaw);
  let pos = null; const need = heli ? 6 : 12;
  if (air) { // in der Luft: über dir, du sitzt sofort am Steuer und fliegst los
    pos = new T.Vector3(P.pos.x, 0, P.pos.z); let top = 0;
    for (let r = 0; r <= 120; r += 30) top = Math.max(top, heightAt(P.pos.x + fx * r, P.pos.z + fz * r), surfaceBelow(P.pos.x + fx * r, P.pos.z + fz * r, 2000) || 0);
    pos.y = Math.max(top, 0) + (heli ? 45 : 140);
  } else
  outer: for (let r = heli ? 10 : 18; r < 200; r += 6) for (let k = 0; k < 16; k++) {
    const a = Math.atan2(fx, fz) + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * TAU / 16, x = P.pos.x + Math.sin(a) * r, z = P.pos.z + Math.cos(a) * r;
    if (heightAt(x, z) < .3 || onRoad(x, z) && !heli) continue;
    if (overlapsCollider(x, z, need, need)) continue; pos = new T.Vector3(x, Math.max(groundAt(x, z), 0), z); break outer;
  }
  if (!pos) { msg('Hier ist kein Platz – geh auf eine freie Fläche!'); return; }
  if (mySky) { scene.remove(mySky.mesh); const i = planes.indexOf(mySky); if (i >= 0) planes.splice(i, 1); }
  const m = planeMesh(kind, opt && opt.col); if (opt) addLivery(m, opt.pack); scene.add(m);
  const yaw = Math.atan2(fx, fz) + (air ? 0 : Math.PI);
  if (!air) pos.y += PLANE_INFO[kind].gear;
  const v = { type: 'plane', kind, mesh: m, prop: m.userData.prop, pos, yaw, pitch: 0, roll: 0, speed: 0, throttle: 0, mine: true };
  m.position.copy(pos); m.rotation.set(0, yaw, 0); planes.push(v); mySky = v;
  particles.emit(_v.copy(pos).setY(pos.y + 1), 40, '#ffffff', { speed: 5, size: 1.4, life: .6 }); sfx('buy');
  closeUI();
  if (air) {
    if (S.katana && !P.sheathed) { P.sheathed = true; attachKatana(); }
    enterVehicle(v); v.throttle = heli ? 0 : .8; v.speed = heli ? 0 : PLANE_INFO[kind].stall * 1.6; v.landed = false;
    msg('☁️ ' + (opt ? opt.name : PLANE_INFO[kind].name) + ' in der Luft – du fliegst schon!', true); return;
  }
  msg((opt ? opt.name : PLANE_INFO[kind].name) + ' ist da! Geh hin und drück F.');
}
function wireFleet(b) {
  b.querySelectorAll('[data-fav]').forEach(x => x.onclick = () => { const k = x.dataset.fav, F = S.favs || (S.favs = []), i = F.indexOf(k); if (i >= 0) F.splice(i, 1); else F.push(k); sfx('ding'); save(); renderPhone(); });
  b.querySelectorAll('[data-park]').forEach(x => x.onclick = () => { const [i, k] = x.dataset.park.split('|'); parkSet(k, +i); });
  b.querySelectorAll('[data-vsell]').forEach(x => x.onclick = () => { const [t, k] = x.dataset.vsell.split('|'); sellVehicle(t, k); });
  b.querySelectorAll('[data-spawn]').forEach(x => x.onclick = () => { const [t, k] = x.dataset.spawn.split('|'); if (k.includes(':')) { const [id, w] = k.split(':'); summonPack(id, w, t === 'a'); } else if (t === 'v') summonVehicle(k); else spawnSky(k, t === 'a'); });
}
function renderGarage() {
  const shop = phoneArg === 'boats', list = Object.entries(VEH).filter(([k, v]) => !v.race).filter(([k, v]) => shop ? v.boat : (!v.boat || S.vehicles.includes(k)));
  if (shop) list.sort((a2, b2) => (b2[1].jp ? 1 : 0) - (a2[1].jp ? 1 : 0) || a2[1].price - b2[1].price);
  return phoneHead(shop ? '⚓ Bootsladen' : 'Garage') + `<p class="pnote">${shop ? 'Japanische und normale Boote. Gekaufte Boote rufst du an jeder Küste herbei (auch in der Garage).' : 'Kaufe Fahrzeuge, rufe sie zu dir und tune sie. Boote gibt es im ⚓ Bootsladen am Hafen.'} ¥ ${S.yen.toLocaleString('de-DE')}</p>` + list.map(([k, v]) => {
    const own = S.vehicles.includes(k), tn = S.tune[k] || {}, eng = tn.eng || 0, ec = Math.round(v.price * .35 * (eng + 1) / 10) * 10;
    return `<div class="scard"><div class="t"><b style="background:${tn.color || '#33293b'}">${v.icon}</b>${v.name}${v.jp ? ' 🇯🇵' : ''}</div><p>${v.desc} · max. ${Math.round(v.max * (1 + eng * .12) * 3.6)} km/h</p>` +
      (own ? `<div class="opts"><button class="opt on" data-call="${k}">Herbeirufen</button>${eng < 3 ? `<button class="opt" data-eng="${k}" ${S.yen < ec ? 'disabled' : ''}>Motor Stufe ${eng + 1}: ¥${ec}</button>` : '<button class="opt" disabled>Motor max.</button>'}</div>` +
        `<div class="sub2">Lackierung</div>${swatches(['#c62f2f', '#f2f2f2', '#111111', '#1f4e9c', '#e0a020', '#2f7a43', '#7a3fb0', '#e86aa0', '#ff7a1a', '#9aa3ad'], tn.color, 'data-col-' + k)}` +
        `<div class="sub2">Neon-Unterbodenlicht ${tn.neon ? '' : '(¥800)'}</div>${swatches(['#4ff6ff', '#3dff6b', '#ff3df0', '#ffd23f'], tn.neon, 'data-neon-' + k)}` +
        (CAR_KINDS[k] && !CAR_KINDS[k].boat && !CAR_KINDS[k].tank ? `<div class="sub2">Felgen ${tn.rimB ? '' : '(¥600)'}</div>${swatches(['#c9ccd1', '#2a2a2e', '#ffd23f', '#c62f2f', '#3d8bff', '#3dff6b', '#e86aa0'], tn.rim, 'data-rim-' + k)}` : '') +
        (CAR_KINDS[k] && CAR_KINDS[k].lower ? `<div class="sub2">Zweifarben-Lack unten</div>${swatches(['#b9bec6', '#17171b', '#f2f2f2', '#6a1a2a', '#1f2f4e', '#c8a060'], tn.color2 || '#b9bec6', 'data-col2-' + k)}` : '') +
        (CAR_KINDS[k] && !CAR_KINDS[k].boat && !CAR_KINDS[k].tank && !CAR_KINDS[k].bike ? `<div class="opts">${[['low', 'Tieferlegen', 1000], ['tint', 'Scheiben tönen', 400]].concat(CAR_KINDS[k].spoiler || k === 'gt3rs' || CAR_KINDS[k].cargo ? [] : [['wing', 'Heckflügel', 1500]]).map(([o, t, pr]) => `<button class="opt ${tn[o] ? 'on' : ''}" data-tog="${k}|${o}|${pr}">${t}${tn[o + 'B'] ? (tn[o] ? ' ✓' : '') : ' ¥' + pr}</button>`).join('')}</div>` : '')
        : `<button data-vbuy="${k}" ${S.yen < v.price ? 'disabled' : ''}>Kaufen ¥ ${v.price.toLocaleString('de-DE')}</button>`) + '</div>';
  }).join('');
}
function wireGarage(b) {
  b.querySelectorAll('[data-vbuy]').forEach(x => x.onclick = () => { const k = x.dataset.vbuy; if (S.yen < VEH[k].price) return; S.yen -= VEH[k].price; S.vehicles.push(k); sfx('buy'); msg(VEH[k].name + ' gekauft!', true); save(); renderPhone(); });
  b.querySelectorAll('[data-call]').forEach(x => x.onclick = () => summonVehicle(x.dataset.call));
  b.querySelectorAll('[data-tog]').forEach(x => x.onclick = () => { const [k, o, pr] = x.dataset.tog.split('|'), tn = S.tune[k] = S.tune[k] || {};
    if (!tn[o + 'B']) { if (S.yen < +pr) { msg('Nicht genug Yen!'); return; } S.yen -= +pr; tn[o + 'B'] = true; tn[o] = true; sfx('buy'); } else tn[o] = !tn[o];
    save(); refreshRide(k); renderPhone(); });
  b.querySelectorAll('[data-eng]').forEach(x => x.onclick = () => { const k = x.dataset.eng, tn = S.tune[k] = S.tune[k] || {}, eng = tn.eng || 0, c = Math.round(VEH[k].price * .35 * (eng + 1) / 10) * 10; if (S.yen < c) return; S.yen -= c; tn.eng = eng + 1; sfx('buy'); msg('Motor getunt: Stufe ' + tn.eng); save(); renderPhone(); });
  for (const k of Object.keys(VEH)) {
    b.querySelectorAll(`[data-col-${k}]`).forEach(x => x.onclick = () => { (S.tune[k] = S.tune[k] || {}).color = x.getAttribute('data-col-' + k); save(); refreshRide(k); renderPhone(); });
    b.querySelectorAll(`[data-neon-${k}]`).forEach(x => x.onclick = () => { const tn = S.tune[k] = S.tune[k] || {}; if (!tn.neon) { if (S.yen < 800) return; S.yen -= 800; } tn.neon = x.getAttribute('data-neon-' + k); sfx('buy'); save(); refreshRide(k); renderPhone(); });
    b.querySelectorAll(`[data-rim-${k}]`).forEach(x => x.onclick = () => { const tn = S.tune[k] = S.tune[k] || {}; if (!tn.rimB) { if (S.yen < 600) { msg('Nicht genug Yen!'); return; } S.yen -= 600; tn.rimB = true; } tn.rim = x.getAttribute('data-rim-' + k); sfx('buy'); save(); refreshRide(k); renderPhone(); });
    b.querySelectorAll(`[data-col2-${k}]`).forEach(x => x.onclick = () => { (S.tune[k] = S.tune[k] || {}).color2 = x.getAttribute('data-col2-' + k); save(); refreshRide(k); renderPhone(); });
  }
}


/* ================= Online-Modus, Rangliste & automatische Updates ================= */
const ONLINE_HOST = 'japan-empire.pages.dev';
const onSite = location.hostname === ONLINE_HOST || location.hostname === 'localhost';
const API = location.hostname === ONLINE_HOST ? '' : 'https://' + ONLINE_HOST;
const EMOTES = ['👋 Hallo!', '😂 Haha', '👍 GG', '🔥 Krass!', '🏁 Rennen?', '⚔ Duell?', '🤝 Freunde?', '🚗 Komm mit!', '🎉 Party!', '😎 Cool', '🙏 Danke', '👀 Hier!'];
const NET = { on: false, ws: null, id: 0, status: 'aus', sendT: 0, cfgDirty: true, retry: 0, scoreT: 30, top: null };
const others = new Map();
try { NET.on = localStorage.getItem('je.online') !== '0'; } catch (e) { NET.on = true; }
const HAIR_OK = new Set(HAIR_M.concat(HAIR_F));
function remoteCfg(c) {
  const base = CHARS[(c && CHARS[c.char]) ? c.char : 0];
  if (!c || !c.look) return base;
  const o = Object.assign({}, base, c.look); o.extras = (c.look.extras || []).slice();
  if (!HAIR_OK.has(o.hair)) o.hair = base.hair; if (!OUTFIT_NAMES[o.outfit]) o.outfit = base.outfit;
  if (o.extras.includes('aura') && !o.glow) o.glow = o.acc1; return o;
}
function netConnect() {
  if (!NET.on || NET.ws || !G.user || G.state !== 'play') return;
  if (!onSite && !API) return;
  let ws; try { ws = new WebSocket((API ? 'wss://' + ONLINE_HOST : (location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host) + '/api/ws?name=' + encodeURIComponent(G.user.name) + '&key=' + encodeURIComponent(G.user.key || '')); } catch (e) { NET.status = 'nicht möglich'; return; }
  NET.ws = ws; NET.status = 'verbinde …';
  ws.onopen = () => { NET.ok = true; NET.tries = 0; NET.status = 'online'; NET.retry = 0; NET.cfgDirty = true; };
  ws.onmessage = ev => { let m; try { m = JSON.parse(ev.data); } catch (e) { return; } netMsg(m); };
  ws.onclose = ev => { NET.ws = null; if (ev && ev.code === 4002) { NET.on = false; NET.status = 'vom Admin entfernt (10 Min.)'; for (const id of [...others.keys()]) dropOther(id); return; } if (NET.tries > 3 && !NET.ok) { NET.status = 'Name schon vergeben oder Server nicht erreichbar'; } NET.ok = false; NET.tries = (NET.tries || 0) + 1; NET.status = NET.on ? 'getrennt – neuer Versuch …' : 'aus'; for (const id of [...others.keys()]) dropOther(id); NET.retry = Math.min(30, (NET.retry || 2) * 2); setTimeout(netConnect, NET.retry * 1000); };
  ws.onerror = () => { NET.status = 'Server nicht erreichbar'; };
}
function netSend(o) { if (NET.ws && NET.ws.readyState === 1) NET.ws.send(JSON.stringify(o)); }
function netMsg(m) {
  if (m.t === 'hreq') { if (isAdmin()) { msg('📨 Neuer Antrag für ein Custom-Haus! (Handy → Haus-Anträge)', true); hAdm.list = null; } return; }
  if (m.t === 'hello') { NET.id = m.id; NET.admin = !!m.admin; for (const p of m.players) { addOther(p.id, p.name, p.cfg); if (p.s) others.get(p.id).tgt = p.s; } if (m.players.length) msg(`🌐 Online! ${m.players.length} andere Spieler sind da.`); else msg('🌐 Online! Du bist gerade allein auf dem Server.'); }
  else if (m.t === 'join') { addOther(m.id, m.name, null); msg('🌐 ' + m.name + ' ist da!'); }
  else if (m.t === 'leave') { const o = others.get(m.id); if (o) msg('🌐 ' + o.name + ' ist gegangen'); dropOther(m.id); }
  else if (m.t === 'chat') { CH.pollT = -99; }
  else if (m.t === 'abq') brQueueInfo(m); else if (m.t === 'ablob') brLobInfo(m); else if (m.t === 'abstart') { if (BR.queue) brStart(m); else netSend({ t: 'abx' }); } else if (m.t === 'abm') brNet(m.from, m.d); else if (m.t === 'abgone') brGone(m);
  else if (m.t === 's') { const o = others.get(m.id); if (o) { if (!o.tgt) { o.pos.set(m.s[0], m.s[1], m.s[2]); } o.tgt = m.s; } }
  else if (m.t === 'cfg') { const o = others.get(m.id); if (o) { o.cfg = m.cfg; buildOther(o); } }
  else if (m.t === 'adm') admApply(m.a, m.arg, m.from);
  else if (m.t === 'bm') bmNet(m);
  else if (m.t === 'rc') rcNet(m);
  else if (m.t === 'e') { const o = others.get(m.id); if (o && EMOTES[m.e]) showEmote(o, EMOTES[m.e]); }
}
function addOther(id, name, cfg) {
  if (others.has(id)) return;
  const o = { id, name, cfg, pos: new T.Vector3(0, -500, 0), face: 0, tgt: null, model: null, label: makeLabel(name, .42, { color: '#ffe08a', bg: 'rgba(20,14,26,.7)' }), veh: null, vk: '', emote: null, flags: 0 };
  scene.add(o.label); others.set(id, o); buildOther(o);
}
function buildOther(o) { if (o.model) scene.remove(o.model.root); o.model = buildHumanoid(remoteCfg(o.cfg)); scene.add(o.model.root); }
function dropOther(id) { const o = others.get(id); if (!o) return; if (o.model) scene.remove(o.model.root); scene.remove(o.label); if (o.veh) scene.remove(o.veh); if (o.emote) scene.remove(o.emote); others.delete(id); }
function showEmote(o, txt) { if (o.emote) scene.remove(o.emote); o.emote = makeLabel(txt, .6, { bg: 'rgba(255,255,255,.92)', color: '#17121c', stroke: null }); o.emoteT = 4; scene.add(o.emote); sfx('coin'); }
function sendEmote(i) { netSend({ t: 'e', e: i }); const me = { pos: P.pos, emote: null }; if (myEmote) scene.remove(myEmote); myEmote = makeLabel(EMOTES[i], .6, { bg: 'rgba(255,255,255,.92)', color: '#17121c', stroke: null }); myEmoteT = 4; scene.add(myEmote); }
let myEmote = null, myEmoteT = 0;
function updateOnline(dt) {
  if (NET.on && !NET.ws && G.user && !NET.pending) { NET.pending = true; setTimeout(() => { NET.pending = false; netConnect(); }, 400); }
  if (NET.ws && NET.ws.readyState === 1) {
    if (NET.cfgDirty) { NET.cfgDirty = false; netSend({ t: 'cfg', cfg: { char: S.char, look: S.look ? Object.fromEntries(Object.entries(S.look).filter(([k]) => k !== 'voice' && k !== 'persona')) : null } }); }
    NET.sendT -= dt;
    if (NET.sendT <= 0) { NET.sendT = .1; const v = P.veh; const fl = (P.punch > .5 ? 1 : 0) | (P.slash > .5 ? 2 : 0) | (P.cast > .5 ? 4 : 0) | (P.onGround ? 8 : 0) | (P.fly ? 16 : 0) | (P.gest ? (P.gest.g + 1) << 5 : 0) | (P.kata ? (P.kata.k + 1) << 8 : 0);
      netSend({ t: 's', s: [P.pos.x, P.pos.y, P.pos.z, P.face, Math.hypot(P.vel.x, P.vel.z), fl, v ? v.kind : '', v ? v.yaw : 0, v ? v.pitch : 0, v ? v.roll : 0] }); }
  }
  for (const o of others.values()) {
    const t = o.tgt; if (!t) continue;
    const k = Math.min(1, 10 * dt); o.pos.x += (t[0] - o.pos.x) * k; o.pos.y += (t[1] - o.pos.y) * k; o.pos.z += (t[2] - o.pos.z) * k;
    let df = t[3] - o.face; df = Math.atan2(Math.sin(df), Math.cos(df)); o.face += df * k;
    const far = o.pos.distanceToSquared(camera.position) > 700 * 700, vk = t[6] || '';
    if (vk !== o.vk) { if (o.veh) scene.remove(o.veh); o.veh = null; o.vk = vk; if (CAR_KINDS[vk]) { o.veh = makeCar(vk, '#9aa3ad'); } else if (PLANE_INFO[vk]) { o.veh = planeMesh(vk); scene.add(o.veh); } }
    const bike = CAR_KINDS[vk] && CAR_KINDS[vk].bike;
    if (o.veh) { o.veh.visible = !far; o.veh.position.copy(o.pos); o.veh.rotation.set(PLANE_INFO[vk] ? -t[8] : t[8], t[7], t[9]); if (o.veh.userData.prop) o.veh.userData.prop.rotation[vk === 'heli' ? 'y' : 'z'] += dt * 30; }
    const m = o.model; m.root.visible = !far && (!o.veh || bike);
    if (m.root.visible) {
      m.root.position.copy(o.pos); m.root.rotation.set(0, o.face, 0);
      if ((t[5] & 1) && !(o.flags & 1)) o.punch = 1; if ((t[5] & 4) && !(o.flags & 4)) o.cast = 1; { const gg = (t[5] >> 5) & 7; if (gg && ((o.flags >> 5) & 7) !== gg) o.gest = { g: gg - 1, t: 0 }; const kk = (t[5] >> 8) & 7; if (kk && ((o.flags >> 8) & 7) !== kk) o.kata = { k: kk - 1, t: 0 }; } o.flags = t[5];
      o.punch = Math.max(0, (o.punch || 0) - dt * 3); o.cast = Math.max(0, (o.cast || 0) - dt * 2); if (o.gest && (o.gest.t += dt) > GESTURES[o.gest.g].dur) o.gest = null; if (o.kata && (o.kata.t += dt) > KATA[o.kata.k % KATA.length].dur) o.kata = null;
      animH(m, dt, { speed: bike ? 0 : t[4], air: !(t[5] & 8) && !(t[5] & 16), fly: !!(t[5] & 16), punch: o.punch, side: 0, cast: o.cast, gest: o.gest, kata: o.kata, slash: (t[5] & 2) ? .5 : 0 });
      if (bike) { m.root.rotation.set(0, t[7], 0); m.hL.rotation.x = m.hR.rotation.x = -1.35; m.kL.rotation.x = m.kR.rotation.x = 1.6; m.sL.rotation.x = m.sR.rotation.x = -1.15; }
    }
    o.label.visible = !far; o.label.position.copy(o.pos).setY(o.pos.y + (o.veh && !bike ? 4 : 2.35));
    if (o.emote) { o.emoteT -= dt; o.emote.position.copy(o.pos).setY(o.pos.y + (o.veh && !bike ? 5 : 3.1)); if (o.emoteT <= 0) { scene.remove(o.emote); o.emote = null; } }
  }
  if (myEmote) { myEmoteT -= dt; myEmote.position.copy(P.pos).setY(P.pos.y + 3); if (myEmoteT <= 0) { scene.remove(myEmote); myEmote = null; } }
  NET.scoreT -= dt; if (NET.scoreT <= 0 && NET.on && G.user) { NET.scoreT = 60; postScore(); }
}
function postScore() {
  fetch(API + '/api/score', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(myStats()) }).then(r => r.json()).then(d => { if (d && d.rank) NET.rank = d.rank; }).catch(() => { });
}
function renderOnline() {
  const list = [...others.values()].map(o => ({ o, d: o.pos.distanceTo(P.pos) })).sort((a, b) => a.d - b.d);
  return phoneHead('🌐 Online') + `<div class="pwall"><div class="pbig">${NET.on ? (NET.status === 'online' ? '🟢 Online' : '🟡 ' + NET.status) : '⚪ Aus'}</div><div>${others.size + (NET.status === 'online' ? 1 : 0)} Spieler auf dem Server</div></div>` +
    `<div class="opts"><button class="opt ${NET.on ? 'on' : ''}" data-net="toggle">${NET.on ? 'Online-Modus an' : 'Online-Modus aus'}</button></div>` +
    (!onSite && !API ? '<p class="pnote">Online geht nur auf der Website.</p>' : '') +
    `<h4>Emotes</h4><div class="opts">${EMOTES.map((e, i) => `<button class="opt" data-emote="${i}">${e}</button>`).join('')}</div>` +
    `<h4>Spieler</h4>${list.length ? list.map(({ o, d }) => `<div class="scard"><div class="t">${esc(o.name)}<small>${Math.round(d)} m</small></div><div class="opts"><button class="opt" data-goto="${o.id}">Hinreisen</button></div></div>`).join('') : '<p class="pnote">Gerade ist niemand sonst online. Schick deinen Freunden den Link!</p>'}` +
    `<p class="pnote">Zum Schutz gibt es keinen freien Chat, nur Emotes. Melde dich bei einem Erwachsenen, wenn jemand komisch ist.</p>`;
}
const RANKS = { prog: ['⭐', 'Fortschritt', 'prog'], yen: ['💰', 'Geld', 'yen'], kills: ['💀', 'Abschüsse', 'kills'], ms: ['🎯', 'Missionen', 'ms'] };
function myStats() {
  const lvl = charLevel(), ms = Math.max(S.msCount || 0, (S.msDone || []).length), homes = propCount() + (S.doener && S.doener.own ? 1 : 0), yen = Math.max(0, Math.floor(S.yen)), kills = S.kills | 0, temples = S.destroyed.length;
  const prog = lvl * 1000 + Math.min(ms, 500) * 800 + homes * 1500 + temples * 500 + Math.floor(Math.min(yen, 5000000) / 100) + Math.min(kills, 5000) * 2;
  return { name: G.user ? G.user.name : '', lvl, ms, homes, yen, kills, temples, prog, style: S.style };
}
function renderRanking() {
  const by = NET.rankBy || 'prog'; NET.tops = NET.tops || {}; const t = NET.tops[by], me = G.user ? G.user.name.toLowerCase() : '', R = RANKS[by], my = myStats();
  if (!t) { NET.tops[by] = 'load'; fetch(API + '/api/top?by=' + by + '&me=' + encodeURIComponent(me)).then(r => r.json()).then(d => { NET.tops[by] = d; if (G.ui === 'phone' && phoneApp === 'rank') renderPhone(); }).catch(() => { NET.tops[by] = { err: true }; if (G.ui === 'phone' && phoneApp === 'rank') renderPhone(); }); }
  const fmt = (e, k) => k === 'yen' ? '¥' + (e[k] || 0).toLocaleString('de-DE') : (e[k] || 0).toLocaleString('de-DE');
  const note = { prog: 'Fortschritt = Level × 1000 + Missionen × 800 + Häuser × 1500 + Dämonentempel × 500 + Geld ÷ 100 + Abschüsse × 2', yen: 'Wer hat am meisten Yen?', kills: 'Besiegte Gegner und Leute', ms: 'Geschaffte Nebenmissionen' }[by];
  return phoneHead('🏆 Ranglisten') + `<div class="opts">${Object.keys(RANKS).map(k => `<button class="opt ${k === by ? 'on' : ''}" data-rk="${k}">${RANKS[k][0]} ${RANKS[k][1]}</button>`).join('')}</div>` +
    `<p class="pnote">${note}</p><div class="scard"><div class="t">Du: ${R[0]} ${fmt(my, by)}${t && t.myRank ? ' · Platz ' + t.myRank + ' von ' + t.total : ''}</div><p>💰 ¥${my.yen.toLocaleString('de-DE')} · 💀 ${my.kills} · 🎯 ${my.ms} Missionen · 🏠 ${my.homes} Häuser · Lv ${my.lvl}</p></div>` +
    (!t || t === 'load' ? '<p>Lädt …</p>' : t.err ? '<p class="pnote">Rangliste nicht erreichbar (nur auf der Website).</p>' : !t.top.length ? '<p class="pnote">Noch niemand auf dieser Liste.</p>' :
      `<table class="rank"><tr><th>#</th><th>Name</th><th>Lv</th><th>${R[0]} ${R[1]}</th></tr>${t.top.map((e, i) => `<tr class="${e.name.toLowerCase() === me ? 'me' : ''}"><td>${i < 3 ? ['🥇', '🥈', '🥉'][i] : i + 1}</td><td>${esc(e.name)} ${STYLES[e.style] ? STYLES[e.style].icon : ''}</td><td>${e.lvl}</td><td><b>${fmt(e, by)}</b></td></tr>`).join('')}</table>`) +
    `<p class="pnote">Deine Werte werden im Online-Modus jede Minute gesendet.</p><div class="opts" style="margin-top:10px"><button class="opt" data-net="refresh">Aktualisieren</button><button class="opt" data-net="post">Meine Werte jetzt senden</button></div>`;
}
function wireOnline(b) {
  b.querySelectorAll('[data-net]').forEach(x => x.onclick = () => {
    const a = x.dataset.net;
    if (a === 'toggle') { NET.on = !NET.on; try { localStorage.setItem('je.online', NET.on ? '1' : '0'); } catch (e) { } if (!NET.on && NET.ws) NET.ws.close(); NET.status = NET.on ? 'verbinde …' : 'aus'; }
    if (a === 'refresh') NET.tops = {};
    if (a === 'post') { if (!NET.on) msg('Schalte zuerst den Online-Modus ein (Handy → Online).'); NET.scoreT = 0; setTimeout(() => { NET.tops = {}; renderPhone(); }, 1500); }
    renderPhone();
  });
  b.querySelectorAll('[data-rk]').forEach(x => x.onclick = () => { NET.rankBy = x.dataset.rk; renderPhone(); });
  b.querySelectorAll('[data-emote]').forEach(x => x.onclick = () => { sendEmote(+x.dataset.emote); closeUI(); });
  b.querySelectorAll('[data-goto]').forEach(x => x.onclick = () => { const o = others.get(+x.dataset.goto); if (!o) return; if (P.veh) exitVehicle(); P.pos.set(o.pos.x + 3, groundAt(o.pos.x + 3, o.pos.z + 3) + .5, o.pos.z + 3); P.vel.set(0, 0, 0); closeUI(); msg('Du bist bei ' + o.name); });
}
// Automatische Updates: neue Version wird erkannt, Spiel speichert und lädt neu
const UPD = { v: null, t: 20 };
function checkUpdate() {
  if (location.hostname !== ONLINE_HOST) return;
  fetch('/version.json', { cache: 'no-store' }).then(r => r.json()).then(d => {
    if (!d || !d.v) return; if (!UPD.v) { UPD.v = d.v; return; }
    if (d.v !== UPD.v && !UPD.pending) { UPD.pending = true; let n = 5; const tick = () => { msg(`⬆ Neues Update! Spiel lädt in ${n} s neu …`, true); if (n-- <= 0) { save(); try { if (G.state === 'play') sessionStorage.setItem('je.resume', '1'); } catch (e) { } location.reload(); } else setTimeout(tick, 1000); }; tick(); }
  }).catch(() => { });
}
checkUpdate(); setInterval(checkUpdate, 45000);

/* ================= Hauptschleife ================= */
let incomeT = 0, saveT = 0, last = performance.now();
function update(dt) {
  G.time += dt;
  readInput();
  if (!G.ui) {
    if (pressed.has('view') && !HT) {
      if (P.veh && P.veh.type === 'plane') { // Flug-Kameras durchschalten
        const N = ['Hinten', 'Weit hinten', 'Von der Seite', 'Von vorne', 'Von oben', 'Cockpit'];
        let i = C.mode === 'fps' ? 5 : (P.flyCam || 0); i = (i + 1) % N.length;
        if (i === 5) C.mode = 'fps'; else { C.mode = 'tps'; P.flyCam = i; } C.fo = C.fp = 0;
        msg('🎥 Kamera: ' + N[i] + (isTouch ? ' · Wischen dreht die Kamera' : ''));
      } else { C.mode = C.mode === 'tps' ? 'fps' : 'tps'; msg(C.mode === 'fps' ? 'Ego-Sicht' : 'Sicht von hinten'); }
    }
    if (pressed.has('map')) openUI('map');
    if (pressed.has('help')) openUI('help');
    if (pressed.has('heroes')) openHeroes();
    if (pressed.has('phone')) openPhone();
    if (pressed.has('fleet')) openPhone('fleet');
    if (pressed.has('emotes')) openPhone('online');
    if (pressed.has('flyaim') && false) { flyAim = !flyAim; try { localStorage.setItem('je.flyAim', flyAim ? '1' : '0'); } catch (e) { } msg(flyAim ? '✈ Blicksteuerung an: das Flugzeug fliegt, wohin du schaust' : '✈ Klassische Steuerung'); if (P.veh && P.veh.type === 'plane') setFlightButtons(P.veh); }
    if ((G.time | 0) % 5 === 0) returnParkedPlanes();
    if (pressed.has('vehicle')) { if (P.veh) exitVehicle(); else { const v = findVehicle(); if (v && v.tower && !v.tower.owned) msg('Das gehört zum ' + v.tower.name + ' – kaufe den Turm, dann gehört es dir!'); else if (v) { if (v.type === 'plane') boardPlane(v); else enterVehicle(v); } } }
    curInteract = findInteract();
    if (pressed.has('interact') && curInteract) curInteract.act();
    for (const id in P.cds) P.cds[id] = Math.max(0, P.cds[id] - dt);
    if (P.veh) {
      if (P.veh.type === 'car') { if (P.board || P.alight) { P.veh.speed = 0; } else updateCar(P.veh, dt); } else updatePlane(P.veh, dt);
      if (P.veh) { P.model.root.position.copy(P.pos); riderPose(dt); carSeatPose(dt); }
    } else {
      engineSound(false, 0);
      updatePlayer(dt);
    }
    for (const c of cars) if (c.ai && !c.parked) {
      updateAICar(c, dt);
      if (!P.veh && P.dead <= 0) { const d = c.pos.distanceTo(P.pos); if (d < 2.4) { const push = _v.copy(P.pos).sub(c.pos).setY(0).normalize(); P.vel.addScaledVector(push, 12); P.vel.y = 6; hurtPlayer(10); } }
      if (P.veh && P.veh !== c && c.pos.distanceTo(P.veh.pos) < 3.2) c.s -= c.dir * 2;
    }
    for (let i = planes.length - 1; i >= 0; i--) {
      const pl = planes[i]; if (pl === P.veh) continue;
      const gr = surfaceBelow(pl.pos.x, pl.pos.z, pl.pos.y - PLANE_INFO[pl.kind].gear) + PLANE_INFO[pl.kind].gear;
      if (pl.pos.y > gr + .1) {
        pl.pos.y -= 28 * dt; pl.pos.x += Math.sin(pl.yaw) * pl.speed * dt * .5; pl.pos.z += Math.cos(pl.yaw) * pl.speed * dt * .5; pl.pitch = Math.max(-.9, pl.pitch - dt);
        pl.mesh.position.copy(pl.pos); pl.mesh.rotation.set(-pl.pitch, pl.yaw, pl.roll);
        if (pl.pos.y <= gr + .1) { if (pl.speed < 12 && Math.abs(pl.pitch) < .5) { pl.pos.y = gr; pl.speed = 0; pl.pitch = 0; } else if (pl.free && pl.home) { explode(pl.pos.clone(), 8, 40); pl.pos.copy(pl.home.pos); pl.yaw = pl.home.yaw; pl.speed = pl.pitch = pl.roll = 0; pl.mesh.position.copy(pl.pos); pl.mesh.rotation.set(0, pl.yaw, 0); } else { explode(pl.pos.clone(), 8, 40); scene.remove(pl.mesh); planes.splice(i, 1); } }
      }
    }
    for (const sp of spinners) sp.mesh.rotation.y += sp.speed * dt;
    updateEnemies(dt); updateBossState(dt); hotelTick(dt); terminalTick(dt); updateFinds(dt); ykTick(dt); islandTick(dt); petsTick(dt); parkTick(); wantedTick(dt); missionTick(dt); sightTick(dt); chatTick(); if (G.time - TB.claimT > 180 && G.user && G.user.key) tubeClaim(); updateDuel(); updateProjectiles(dt); updateEffects(dt); updateClones(dt); updateNPCs(dt);
    // Münzen
    let ci = 0; const spin = G.time * 3;
    for (const c of coins) {
      if (c.on) {
        const d2 = (c.x - P.pos.x) ** 2 + (c.z - P.pos.z) ** 2, rr = P.veh ? 25 : 2.6;
        if (d2 < 49 && !P.veh) { c.x += (P.pos.x - c.x) * Math.min(1, 6 * dt); c.z += (P.pos.z - c.z) * Math.min(1, 6 * dt); c.y += (P.pos.y + 1 - c.y) * Math.min(1, 6 * dt); }
        if (d2 < rr && Math.abs(c.y - P.pos.y - 1) < 4) { c.on = false; S.yen += c.val; sfx('coin'); particles.emit(_v.set(c.x, c.y, c.z), 8, '#ffd23f', { speed: 3, size: .7, life: .4 }); if (c.world) { c.t = 90; } }
      } else if (c.world && c.t > 0) { c.t -= dt; if (c.t <= 0) worldCoin(c); }
      _m4.compose(_v.set(c.x, c.on ? c.y + Math.sin(spin + c.x) * .15 : -999, c.z), _q.setFromAxisAngle(_v2.set(0, 1, 0), spin + c.z), _s.set(1, 1, 1));
      coinMesh.setMatrixAt(ci++, _m4);
    }
    coinMesh.instanceMatrix.needsUpdate = true;
    // Einkommen eigener Tempel
    incomeT += dt;
    if (incomeT > 10) { incomeT = 0; const n = temples.filter(t => t.kind === 'owned').length; if (n) { S.yen += n * 25; msg('Tempel-Einnahmen: +¥' + (n * 25)); } const tw = towersList.filter(t => t.owned); if (tw.length) { const r = tw.reduce((a, t) => a + (t.sky ? 400 : 40 + t.NF * 6), 0); S.yen += r; msg('Miete aus deinen Türmen: +¥' + r); } const vl = villas.filter(v => v.owned); if (vl.length) { const r = vl.reduce((a, v) => a + v.rent, 0); S.yen += r; msg('Miete von der Palmeninsel: +¥' + r); } }
    saveT += dt; if (saveT > 8) { saveT = 0; save(); }
  }
  pressed.clear();
  particles.update(dt);
  grassTime.value = G.time; updateGrass();
  if (waterMesh.material.normalMap) waterMesh.material.normalMap.offset.set(G.time * .004, G.time * .0025);
  updateCamera(dt); photoTick(dt); if ((G.time * 4 | 0) % 2 === 0) lockTick(); updateWorldTime(dt); hotelLight(); updateLabels(dt); updateOnline(dt);
  updateHUD();
  if ((G.time * 10 | 0) % 2 === 0) drawMini();
}
function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min(.05, (now - last) / 1000); last = now;
  if (G.state === 'play') {
    let sdt = dt;
    if (G.hitstop > 0) { G.hitstop -= dt; sdt = dt * .08; } else if (G.slowmo > 0) { G.slowmo -= dt; sdt = dt * .4; }
    comboTimer -= dt; if (comboTimer <= 0 && comboN) { comboN = 0; $('combo').style.opacity = 0; }
    if (BR.on) brFrame(dt); else { update(sdt); renderer.render(scene, camera); if (PH.snap) photoSnapNow(); }
  }
  else if (G.state === 'menu') renderMenu(dt);
}

/* ================= Menü ================= */
const menuScene = new T.Scene(); menuScene.background = new T.Color(0x1a1220);
const menuCam = new T.PerspectiveCamera(32, 1, .1, 200);
let menuModel = null, menuT = 0;
{
  menuScene.add(new T.HemisphereLight(0xffe9e0, 0x2a1830, .8));
  const d = new T.DirectionalLight(0xffffff, 1.1); d.position.set(3, 6, 5); d.castShadow = true; d.shadow.mapSize.set(1024, 1024); menuScene.add(d);
  const rim = new T.DirectionalLight(0xff6a50, .8); rim.position.set(-4, 3, -4); menuScene.add(rim);
  const sunDisc = new T.Mesh(new T.CircleGeometry(4.2, 64), new T.MeshBasicMaterial({ color: 0xe63b2e })); sunDisc.position.set(0, 2.6, -9); menuScene.add(sunDisc);
  const fl = new T.Mesh(new T.CylinderGeometry(1.6, 1.7, .2, 48), new T.MeshStandardMaterial({ color: 0x2a2030, roughness: .6 })); fl.position.y = -.1; fl.receiveShadow = true; menuScene.add(fl);
  const tb = new PB(); tb.cyl('#d23a2c', -2.6, 2.4, 0, .16, 4.8).cyl('#d23a2c', 2.6, 2.4, 0, .16, 4.8).box('#2a2a2a', 0, 4.9, 0, 7.2, .3, .5).box('#d23a2c', 0, 4.3, 0, 6.4, .22, .35);
  const tm = tb.mesh(); tm.position.set(0, 0, -3.5); menuScene.add(tm);
}
function setMenuChar(i) {
  selChar = i; if (menuModel) menuScene.remove(menuModel.root);
  menuModel = buildHumanoid(CHARS[i]); menuModel.root.scale.multiplyScalar(1); menuScene.add(menuModel.root);
  const c = CHARS[i], ok = menuOwns(i);
  $('cinfo').innerHTML = `<div class="role">${c.role}</div><div class="name">${c.name}${ok ? '' : ' 🔒'}</div><p>${c.desc}</p>` + (c.price === 0 ? '<p style="color:#7be07b;font-weight:800">✅ Start-Skin – gratis (10 von ' + CHARS.length + ')</p>' : '') + (ok ? '' : `<p style="color:#f5c24c;font-weight:800">${c.adminOnly ? 'Nur für Admins.' : c.pack ? 'Im Manga-Paket – im Spiel im 📚 Anime-Laden kaufen.' : 'Kostet ¥' + c.price.toLocaleString('de-DE') + ' – im Spiel über Handy → Skins kaufen.'}</p>`) + ['Tempo', 'Stärke', 'Magie'].map((n, k) => `<div class="stat">${n}<i><s style="width:${c.stats[k] * 20}%"></s></i></div>`).join('');
  document.querySelectorAll('#chars .ch').forEach((el, k) => el.classList.toggle('on', k === i));
  $('play').disabled = !menuOwns(i, true); $('cont').disabled = !menuOwns(i);
  $('play').textContent = menuOwns(i, true) ? 'Neues Spiel starten' : 'Gesperrt – freien Helden wählen';
}
function menuOwns(i, fresh) {
  const c = CHARS[i]; if (G.user && G.user.admin) return true; if (c.adminOnly) return false; if (c.price === 0) return true;
  const s = loadSave(); return !!(s && ((s.skins && s.skins.includes(i)) || s.char === i));
}
function markLocked() {
  document.querySelectorAll('#chars .ch').forEach(el => { const i = +el.dataset.i; el.classList.toggle('locked', !menuOwns(i)); });
}
function renderMenu(dt) {
  menuT += dt;
  const w = innerWidth, h = innerHeight, wide = w > 820;
  menuCam.aspect = w / h; menuCam.updateProjectionMatrix();
  if (wide) { const off = (w - Math.min(580, Math.max(320, w * .42))) / 2; menuCam.setViewOffset(w, h, (w / 2 - off) * .9, 0, w, h); }
  else { menuCam.setViewOffset(w, h, 0, h * .27, w, h); }
  menuCam.position.set(0, 1.3, 6.2); menuCam.lookAt(0, 1.0, 0);
  if (menuModel) { menuModel.root.rotation.y = Math.sin(menuT * .5) * .6; animH(menuModel, dt, { speed: 0 }); }
  renderer.render(menuScene, menuCam);
}
async function buildPortraits() {
  const r = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true, alpha: true });
  r.setSize(128, 160); r.setPixelRatio(1); r.outputEncoding = T.sRGBEncoding; r.toneMapping = T.ACESFilmicToneMapping; r.toneMappingExposure = 1.3;
  const sc = new T.Scene(); sc.add(new T.HemisphereLight(0xffffff, 0x443355, .9)); const d = new T.DirectionalLight(0xffffff, .9); d.position.set(2, 3, 4); sc.add(d);
  const cam = new T.PerspectiveCamera(24, 128 / 160, .1, 20); cam.position.set(0, 1.52, 2.1); cam.lookAt(0, 1.45, 0);
  const html = [];
  for (let i = 0; i < CHARS.length; i++) {
    const h = buildHumanoid(CHARS[i], { noShadow: true }); h.root.rotation.y = .35; animH(h, .5, { speed: 0 }); sc.add(h.root);
    r.render(sc, cam); const url = r.domElement.toDataURL('image/png'); sc.remove(h.root);
    html.push(`<div class="ch" data-i="${i}" role="button" tabindex="0"><img alt="" src="${url}"><span>${CHARS[i].name}</span></div>`);
    if (i % 10 === 9) await progress(.82 + i / CHARS.length * .16, 'Helden werden gezeichnet …');
  }
  r.dispose(); try { r.forceContextLoss(); } catch (e) { }
  $('chars').innerHTML = html.join('');
  document.querySelectorAll('.ch').forEach(el => { el.onclick = () => setMenuChar(+el.dataset.i); el.onkeydown = e => { if (e.key === 'Enter') setMenuChar(+el.dataset.i); }; });
}
function toMenu() {
  G.state = 'menu'; $('menu').classList.remove('hide'); $('hud').classList.add('hide'); $('touch').classList.add('hide');
  if (locked) try { document.exitPointerLock(); } catch (e) { }
  const s = loadSave();
  $('cont').classList.toggle('hide', !s);
  if (s) $('cont').textContent = `Weiterspielen (${CHARS[s.char].name}, ¥${s.yen})`;
  setMenuChar(s ? s.char : selChar); markLocked();
  $('who').innerHTML = G.user ? `Angemeldet als <b>${esc(G.user.name)}</b>${G.user.admin ? ' <span class="adm">ADMIN</span>' : ''} · <a href="#" id="logout">Abmelden</a>` : '';
  const lo = $('logout'); if (lo) lo.onclick = e => { e.preventDefault(); try { sessionStorage.removeItem('je.user'); } catch (er) { } G.user = null; showLogin(); };
}
function applySave(s) {
  Object.assign(S, { skins: (s.skins || []).concat(s.skins && s.skins.includes(s.char || 0) ? [] : [s.char || 0]), look: s.look || null, style: s.style || 'samurai', sxp: s.sxp || {}, xp: s.xp || 0, vehicles: s.vehicles || [], tune: s.tune || {}, katanas: s.katanas || [], katana: s.katana || null, equip: s.equip || (s.powers || []).slice(0, SLOTS), lvl: s.lvl || {}, yen: s.yen, powers: s.powers || [], planes: s.planes || [], owned: s.owned || [], destroyed: s.destroyed || [], char: s.char || 0, sel: s.sel || 0, kills: s.kills || 0 });
  S.towers = s.towers || []; S.bossWon = !!s.bossWon; S.hotelWon = !!s.hotelWon; S.found = s.found || 0; S.twSetup = s.twSetup || {}; S.yokai = s.yokai || {}; S.yokaiPrize = !!s.yokaiPrize; S.islChest = s.islChest || {}; S.islFound = s.islFound || []; S.spyPics = s.spyPics || []; S.villas = s.villas || []; S.pets = s.pets || []; S.trip = s.trip || null; S.packs = s.packs || []; S.favs = s.favs || []; S.park = s.park || []; S.msDone = s.msDone || []; S.contacts = s.contacts || []; S.msCd = s.msCd || {}; S.train = s.train || {}; S.auras = s.auras || []; S.aura = s.aura || null; S.auraInt = s.auraInt == null ? 2 : s.auraInt; S.trailOff = !!s.trailOff; S.doener = s.doener || null; S.race = s.race || null; S.raceWins = s.raceWins || 0; S.msCount = s.msCount || 0; S.arcade = s.arcade || {}; S.brawl = s.brawl || null; S.sights = s.sights || []; S.sightPics = s.sightPics || []; S.okikuHair = s.okikuHair || null;
  for (const id of S.towers) { const t = towersList.find(t => t.id === id); if (t && !t.owned) ownTower(t, false); }
  for (const id of S.villas) { const v = villas.find(v => v.id === id); if (v && !v.owned) ownVilla(v, false); }
  for (const id of S.owned) { const p = plots.find(p => p.id === id); if (p && !p.owned) ownPlot(p, false); }
  for (const id of S.destroyed) { const t = etemples.find(t => t.id === id); if (t && t.alive) destroyTemple(t, false); }
}
let worldDirty = false;
/* ---------- Als Handy-App installieren (Home-Bildschirm, Vollbild) ---------- */
const APPI = { ev: null };
(function appInstall() {
  try { if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => { }); } catch (e) { }
  const standalone = matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches || navigator.standalone;
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const phone = matchMedia('(pointer:coarse)').matches;
  const btn = document.getElementById('appinst'), help = document.getElementById('apphelp'); if (!btn || standalone) return;
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); APPI.ev = e; btn.classList.remove('hide'); });
  if (ios || phone) btn.classList.remove('hide');
  btn.onclick = async () => {
    if (APPI.ev) { APPI.ev.prompt(); const r = await APPI.ev.userChoice.catch(() => null); if (r && r.outcome === 'accepted') btn.classList.add('hide'); APPI.ev = null; return; }
    help.classList.toggle('hide');
    help.innerHTML = ios ? '<b>So geht’s auf dem iPhone/iPad (Safari):</b><br>1. Unten auf <b>Teilen</b> tippen (Viereck mit Pfeil ⬆️)<br>2. <b>„Zum Home-Bildschirm“</b> wählen<br>3. <b>Hinzufügen</b> tippen – fertig! Dann startet Japan Empire wie eine App im Vollbild.'
      : '<b>So geht’s auf Android (Chrome):</b><br>1. Oben rechts auf <b>⋮</b> tippen<br>2. <b>„App installieren“</b> oder <b>„Zum Startbildschirm hinzufügen“</b> wählen<br>3. Bestätigen – fertig! Das Symbol ist jetzt auf deinem Handy.';
  };
})();
function startGame(s) {
  if (worldDirty) { location.reload(); return; }
  worldDirty = true;
  if (s) applySave(s);
  else {
    let k = null; try { k = JSON.parse(sessionStorage.getItem('je.keep')); sessionStorage.removeItem('je.keep'); } catch (e) { }
    k = k || {}; S.bossWon = !!k.bossWon; S.hotelWon = !!k.hotelWon; S.found = k.found || 0; S.twSetup = k.twSetup || {}; S.yokai = k.yokai || {}; S.yokaiPrize = !!k.yokaiPrize; S.islChest = k.islChest || {}; S.islFound = k.islFound || []; S.spyPics = k.spyPics || []; S.villas = []; S.pets = k.pets || []; S.packs = k.packs || []; S.favs = k.favs || []; S.park = k.park || []; S.msDone = k.msDone || []; S.contacts = k.contacts || []; S.msCd = k.msCd || {}; S.train = {}; S.auras = []; S.aura = null; S.trailOff = false; S.doener = null; S.race = null; S.raceWins = 0; S.msCount = 0; S.arcade = k.arcade || {}; S.brawl = k.brawl || null; S.sights = k.sights || []; S.sightPics = k.sightPics || []; S.okikuHair = k.okikuHair || null;
    Object.assign(S, { skins: k.skins || (k.char != null ? [k.char] : []), look: k.look || null, style: k.style || 'samurai', sxp: k.sxp || {}, xp: k.xp || 0, vehicles: k.vehicles || [], tune: k.tune || {}, katanas: k.katanas || [], katana: k.katana || null,
      equip: k.equip || (k.powers || []).slice(0, SLOTS), lvl: k.lvl || {}, yen: selChar === 0 ? 800 : 300, powers: k.powers || [], planes: k.planes || [], towers: [], owned: [], destroyed: [], char: selChar, sel: 0, kills: k.kills || 0 });
  }
  spawnPlayerModel();
  if (s && s.pos && Math.abs(s.pos[0]) < HALF && Math.abs(s.pos[2]) < HALF) { P.pos.set(s.pos[0], s.pos[1], s.pos[2]); P.hp = s.hp || 100; if (s.veh) G.pendingVeh = s.veh; }
  else placeAtTemple(temples.find(t => t.place.name === 'Tokio'));
  spawnParkedPlanes(); buildHarbors(); buildBadmintonHalls(); buildPortal(); buildBossArena(); if (!hotel) buildHotel(); if (!finds.length) buildFinds(); if (!YK.toilets.length) buildYokai(); ykPrize();
  if (!S.planes.includes('prop')) S.planes.unshift('prop');
  if (!S.skins.includes(S.char)) S.skins.push(S.char);
  P.maxHp = 100 + (charLevel() - 1) * 6 + trLvl('ausdauer') * 10; P.maxMana = 100 + trLvl('konz') * 10;
  if (s && s.clock != null) G.clock = s.clock;
  $('menu').classList.add('hide'); $('hud').classList.remove('hide'); setApply(); if (isTouch) $('touch').classList.remove('hide'); if (SET.view === 'fps') C.mode = 'fps';
  G.state = 'play'; renderHotbar(); audio();
  if (G.pendingVeh) { const d = G.pendingVeh; G.pendingVeh = null; restoreVeh(d); }
  if (!s) { openUI('help'); msg('Willkommen in Japan, ' + CHARS[S.char].name + '!', true); }
  else msg('Willkommen zurück, ' + CHARS[S.char].name + '!', true);
  save();
}
$('heroBtn').addEventListener('click', e => { e.stopPropagation(); if (G.state === 'play' && !G.ui) openHeroes(); });
$('camBtn').addEventListener('click', e => { e.stopPropagation(); if (PH.on) photoClose(); else photoOpen(); });
for (const [id, f] of [['phl', 'tl'], ['phr', 'tr']]) { const el = $(id); el.addEventListener('pointerdown', e => { e.stopPropagation(); e.preventDefault(); PH[f] = true; try { el.setPointerCapture(e.pointerId); } catch (er) { } }); for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(ev, () => { PH[f] = false; }); }
$('phshot').addEventListener('click', e => { e.stopPropagation(); PH.snap = true; });
$('phclose').addEventListener('click', e => { e.stopPropagation(); photoClose(); });
$('photoui').addEventListener('pointerdown', e => { if (e.target.closest('button')) e.stopPropagation(); });
$('recBtn').addEventListener('click', e => { e.stopPropagation(); if (G.state === 'play') toggleRec(); });
$('fleetBtn').addEventListener('click', e => { e.stopPropagation(); if (G.state === 'play' && !G.ui) openPhone('fleet'); });
$('phoneBtn').addEventListener('click', e => { e.stopPropagation(); if (G.state === 'play' && !G.ui) openPhone(); });
$('play').addEventListener('click', () => {
  const old = loadSave();
  if (old && !confirm('Neues Spiel starten?\n\nYen, Tempel und Grundstücke fangen neu an.\nDeine Kräfte, Katanas, Skins, Fahrzeuge und Flugzeuge bleiben!')) return;
  try { if (old) sessionStorage.setItem('je.keep', JSON.stringify(old)); localStorage.removeItem(SAVE_KEY); } catch (e) { }
  startGame(null);
});
$('cont').addEventListener('click', () => { const s = loadSave(); if (s) { s.char = selChar; startGame(s); } });

addEventListener('resize', () => { renderer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); });
window.claude?.hot?.snapshot?.(() => G.state === 'play' ? snapshot() : null);

async function boot(data) {
  hotData = data && data.v === 1 ? data : null;
  try {
    await buildWorld();
    await buildPortraits();
    await progress(1, 'Fertig!');
  } catch (err) { loadText.textContent = 'Fehler beim Laden: ' + err.message; console.error(err); return; }
  $('loading').classList.add('hide');
  if (hotData) { try { localStorage.setItem(SAVE_KEY, JSON.stringify(hotData)); } catch (e) { } startGame(hotData); }
  else { let u = null; try { u = sessionStorage.getItem('je.user'); } catch (e) { } const us = getUsers(); if (u && us[u]) { setUser(us[u]); let r = null; try { r = sessionStorage.getItem('je.resume'); sessionStorage.removeItem('je.resume'); } catch (e) { } const sv = r && loadSave(); if (sv) { selChar = sv.char || 0; startGame(sv); } else toMenu(); } else showLogin(); }
  requestAnimationFrame(t => { last = t; loop(t); });
}
const hot = window.claude?.hot;
if (hot && hot.ready) hot.ready(d => boot(d)); else boot(null);
// Test-Hook
window.__JE = { SET: () => SET, setApply, keyMap, RT, RC, raceStart, raceEnd, openRaceMenu, rcNet, raceHostStart, gx, gz, ISLANDS, trAdd, trLvl, GYM, AURAS, exitVehicle, KB: () => KB, openKebab, doenerCash, closeUI, roads, harbors, stealthInteract, MS, MISSIONS, msStart, msEnd, CONTACTS, usePerk, etemples, temples, reserved, colliders, onRoad, hitEnemy, WT, civList, civDamage, wantedTick, places, enemies, towersList, plots, parkSet, PK, parkTake, cockpitTick, get myRide() { return myRide; }, get mySky() { return mySky; }, brLobInfo, brLobView, findInteract, TERM, airports, openCheckin, terminalInteract, BR, BRAWLERS, brawlLobby, brStart, brS, brNet, brTryFire, AR, arcHalls, openArcade, arcStart, sellVehicle, renderFleet, PACKS, openAnime, buyPack, summonPack, animeShops, hasPack, pkItemImg, PH, photoOpen, photoClose, galAll, GAL, CH, sights, nearSight, renderChat, chatOpenConv, chatState, TB, tapi, renderTube, tubeUploadForm, REC, toggleRec, metroSt, openTravel, travelTo, buyPet, petsLive, homeSpot, PETS, petMesh, villas, islPorts, buyVilla, myProps, updatePlane, fleetList, spawnSky, get mySky() { return mySky; }, spyPhoto, CHARS, ownsChar, ISLANDS, islandAt, islChests, ykPrize, groundAt, heightAt2: (x, z) => heightAt(x, z), YK, ykStart, ykRemove, ykTick, kisLeave, redRoom, renderYokaiBook, buildOkiku, get renderer() { return renderer; }, towerLocal, applyTowerSetup, HELI_SKINS, myProps, sellProp, buyPlot, temples, plots, hForm, hAdm, hapi, applyTune, renderGarage, openPhone, boardPlane, get pboard() { return P.pboard; }, finds, startPick, FIND, enterHotel, leaveHotel, get HT() { return HT; }, hcabs, hChoose, hPanel, hCall, get hotel() { return hotel; }, get figMesh() { return figMesh; }, hInside, hCenter, hFront, get hMaze() { return hMaze; }, F666, snapshot, restoreVeh, planeMesh, get BM() { return BM; }, startBM, endBM, bmHalls, openBadminton, bmFinish, hitEnemy, startBoss, usePortal, get boss() { return boss; }, get portal() { return portal; }, ARENA, etemples, hitTemple, harbors, makeShip, summonVehicle, attachKatana, updatePlane, inp, planes, PLANE_INFO, KATA, buildKatana, KAT, towersList, rideLift, buyTower, openLift, placeBy, towerAt, surfaceBelow, GESTURES, buildHumanoid, animH, playerCfg, scene, camera, NET, others, sendEmote, openPhone, doSpecial: () => doSpecial(stats()), summonVehicle, setWeather, get myRide() { return myRide; }, VEH, STYLES, doLogin, buySkin, buyKatana, KATANAS, get vm() { return vmKatana; }, openShop, usePower, POWERS, selectPower, enemyTarget: () => enemies.find(e => !e.dead), arenas, openDuel, startDuel, DUELS, onRoad, get duel() { return duel; }, S, P, C, G, places, etemples, temples, plots, airports, cars, planes, enemies, startGame, spawnPlane, enterVehicle, heightAt };
})();
