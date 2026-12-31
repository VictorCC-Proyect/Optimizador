// El paisaje de fondo: el valle allá abajo, la sierra, la Iztaccíhuatl dormida y Don Goyo, el volcán con cara.
import * as THREE from 'three';
import { sculpt, single } from '../../gfx/sculpt.js';
import { kit, P } from '../../gfx/kit.js';
import { NOISE_GLSL } from '../../gfx/paint.js';
import { BIO_GLSL } from '../tortuga/mundo.js';
import { S, C, PI, V3, clamp, lerp, smooth, RNG } from './pista.js';
import { damp } from '../../core/math.js';

const liso = (a, b = a, g = 0.05, x = {}) => P('liso', 1, 1, a, b, '#fff', '#fff', g, x);
// Los cerros están lejísimos: su propia neblina para que se vean pintados y no tapados
function lejano(mat, U) { const prev = mat.onBeforeCompile; mat.fog = false; mat.onBeforeCompile = (s, r) => { prev?.(s, r); Object.assign(s.uniforms, U); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vAl;').replace('#include <project_vertex>', '#include <project_vertex>\nvAl=(modelMatrix*vec4(transformed,1.)).y;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vAl; uniform vec3 uNe; uniform vec3 uNk;').replace('#include <opaque_fragment>', 'outgoingLight=mix(outgoingLight,uNe,clamp(uNk.x+uNk.y*smoothstep(uNk.z+120.,uNk.z-110.,vAl),0.,1.));\n#include <opaque_fragment>'); }; const k = mat.customProgramCacheKey?.() || ''; mat.customProgramCacheKey = () => k + 'lej'; return mat; }

const NI = P('mezcla', 34, 13, '#eaf2ff', '#b9c4ff', '#8fa0ff', '#ffb8e0', 0.12), FALDA = P('petalos', 30, 9, '#5a3fae', '#2f1f7a', '#8f7cff', '#ff8fc4', 0.12), PIEL = liso('#c9a6e0', '#a884d0', 0.08);
export class Izta {
  constructor(U) {
    const g = (this.root = new THREE.Group()), cu = sculpt((m, Z) => {
      Z('fal', { o: [0, -3.7, 0], axis: [0, 1, 0], up: [0, 0, 1], len: 3.6, k: 0.34 }, FALDA); m.cap([-0.1, -3.7, -0.4], [-0.1, -0.65, 0], 3.6, 0.9).cap([-1.7, -3.7, 0], [-1.5, -0.5, 0], 2.6, 0.62).cap([1.8, -3.7, 0], [1.5, -0.6, 0], 2.8, 0.62).ell([0, -0.42, 0], [2.75, 0.5, 0.95]); for (let i = 0; i < 11; i++) { const x = (i - 5) * 0.52; m.cap([x * 0.95, -0.45, 0.62], [x * 1.45, -2.9 - (i % 3) * 0.3, 2.3], 0.3, 0.42); }
      Z('cob', { o: [-2.6, 0.2, 0], axis: [1, 0, 0], up: [0, 1, 0], len: 4.8, k: 0.16 }, NI); m.ell([-0.92, 0.36, 0], [0.62, 0.44, 0.62]).ell([-0.15, 0.24, 0], [0.75, 0.36, 0.62]).cap([0.35, 0.26, 0.02], [1.12, 0.7, 0.02], 0.4, 0.33).cap([1.12, 0.7, 0.02], [1.95, 0.24, 0.02], 0.33, 0.24).ell([2.2, 0.42, 0.03], [0.17, 0.3, 0.27]).ell([0.6, 0.02, 0], [2.0, 0.34, 0.85]);
      Z('pe', { o: [-2.0, 0.5, 0], axis: [-0.7, -0.7, 0], up: [0, 0, 1], len: 1.8, k: 0.12 }, P('ondas', 9, 7, '#3a2a8e', '#1d1450', '#8f7cff', '#6f5cf0', 0.2)); m.ell([-1.95, 0.4, -0.05], [0.42, 0.34, 0.46]).chain([[-2.1, 0.45, 0.1, 0.34], [-2.55, 0.12, 0.3, 0.3], [-2.95, -0.3, 0.42, 0.24], [-3.4, -0.72, 0.4, 0.16]]).chain([[-2.0, 0.3, 0.3, 0.26], [-2.3, -0.1, 0.55, 0.22], [-2.55, -0.55, 0.65, 0.16]]);
      Z('ma', { k: 0.08 }, PIEL); m.cap([-1.36, 0.42, 0.1], [-1.66, 0.52, 0.03], 0.19, 0.19); m.chain([[-0.95, 0.56, 0.5, 0.15], [-0.45, 0.62, 0.44, 0.13], [-0.1, 0.66, 0.24, 0.12]]);
    }, { h: 0.09, edgeW: 0.018, glow: 0.2 });
    lejano(cu.mat, U); g.add(single(cu, { cast: false, receive: false }));
    const ca = (this.cab = new THREE.Group()), q = sculpt((m, Z) => { Z('ca', { k: 0.1 }, PIEL); m.ell([0, 0, 0], [0.4, 0.44, 0.4]).ell([0, -0.2, 0.12], [0.28, 0.24, 0.28]); m.ell([0, -0.03, 0.4], [0.052, 0.1, 0.09]); Z('pel', { o: [0, 0.2, 0], axis: [0, 1, -0.4], up: [0, 0, 1], len: 0.8, k: 0.03 }, P('ondas', 12, 5, '#3a2a8e', '#1d1450', '#8f7cff', '#6f5cf0', 0.2)); m.ell([0, 0.12, -0.12], [0.46, 0.45, 0.42]).ell([0.2, 0.3, 0.14], [0.27, 0.17, 0.27], { rot: [0, 0, -0.5] }).ell([-0.2, 0.3, 0.14], [0.27, 0.17, 0.27], { rot: [0, 0, 0.5] }); }, { h: 0.045, edgeW: 0.012, glow: 0.2 }); lejano(q.mat, U); ca.add(single(q, { cast: false, receive: false }));
    const arc = (k, x, y, z, r, a0, a1, w, n = 7) => { for (let i = 0; i < n; i++) { const p = (t) => { const a = lerp(a0, a1, t / n); return [x + C(a) * r, y + S(a) * r * 0.75, z + 0.012 * S((t / n) * PI)]; }; k.cyl(p(i), p(i + 1), w, w, { seg: 5, cap: 0 }); } };
    const cer = kit((k) => { k.Z('p', liso('#2a1450')); for (const s of [-1, 1]) { arc(k, s * 0.17, 0.0, 0.375, 0.085, PI, PI * 2, 0.014); arc(k, s * 0.18, 0.16, 0.37, 0.1, 0.5, 2.6, 0.011); } k.Z('b', liso('#e0457e', '#e0457e', 0.2)); arc(k, 0, -0.225, 0.392, 0.07, PI * 1.1, PI * 1.9, 0.02, 5); k.Z('c', liso('#ff8fb8', '#ff8fb8', 0.3)); for (const s of [-1, 1]) k.ball([s * 0.255, -0.1, 0.3], [0.062, 0.042, 0.03], { seg: 9, rows: 5 }); }, { bev: 0.004, edgeW: 0.003 });
    const abi = kit((k) => { k.eyes(0.17, 0.0, 0.33, 0.1, { cruz: 0.1 }); k.Z('p', liso('#2a1450')); for (const s of [-1, 1]) { arc(k, s * 0.17, 0.02, 0.385, 0.108, 0.25, PI - 0.25, 0.017); arc(k, s * 0.18, 0.19, 0.36, 0.1, 0.5, 2.6, 0.011); } k.Z('b', liso('#e0457e', '#e0457e', 0.2)); arc(k, 0, -0.19, 0.4, 0.11, PI * 1.08, PI * 1.92, 0.024, 7); k.Z('c', liso('#ff8fb8', '#ff8fb8', 0.3)); for (const s of [-1, 1]) k.ball([s * 0.26, -0.1, 0.3], [0.066, 0.046, 0.03], { seg: 9, rows: 5 }); }, { bev: 0.004, edgeW: 0.003 });
    for (const x of [cer, abi]) lejano(x.mat, U); this.cer = single(cer, { cast: false, receive: false }); this.abi = single(abi, { cast: false, receive: false }); this.abi.visible = false; ca.add(this.cer, this.abi); ca.position.set(-1.98, 0.72, 0.06); g.add(ca); this.des = 0; this.v = 0; this._gira(); g.scale.setScalar(98);
  }
  // 0 dormida (boca arriba), 1 despierta volteando hacia ti
  _gira() { const k = this.v; this.cab.rotation.set(lerp(-1.22, 0.04, k), lerp(-0.42, 0.34, k), lerp(-0.25, 0.06, k), 'YXZ'); this.cab.position.set(lerp(-1.98, -1.86, k), lerp(0.72, 0.98, k), lerp(0.06, 0.24, k)); this.cer.visible = k < 0.55; this.abi.visible = !this.cer.visible; }
  update(dt, t) { this.v = damp(this.v, this.des, 1.6, dt); this._gira(); this.cab.position.y += S(t * 0.9) * 0.008; }
}
const ROC = P('mezcla', 44, 12, '#4a2358', '#2a1040', '#ff7a2a', '#a04a8a', 0.22), CEN = P('ondas', 24, 5, '#8a6a9e', '#5a3a7a', '#c9a8d8', '#ffb35c', 0.12);
export class Goyo {
  constructor(U, k = 1) {
    const g = (this.root = new THREE.Group()), q = sculpt((m, Z) => {
      Z('ro', { o: [0, -1.6, 0], axis: [0, 1, 0], up: [0, 0, 1], len: 3, k: 0.3 }, ROC); m.cap([0, -3.6, -0.5], [0, -0.75, -0.1], 3.9, 1.2).cap([0, -0.55, 0.06], [0, 0.7, 0.02], 1.16, 1.0).ell([-1.5, -1.7, 0.5], [0.9, 0.7, 0.9]).ell([1.6, -1.9, 0.4], [1.0, 0.7, 0.9]);
      Z('cen', { o: [0, 0.4, 0], axis: [0, 1, 0], up: [0, 0, 1], len: 1.3, k: 0.12 }, CEN); m.cap([0, 0.62, 0], [0, 1.2, 0], 0.98, 0.7).tor([0, 1.36, 0], 0.6, 0.17, { rot: [PI / 2, 0, 0] }); for (let i = 0; i < 9; i++) { const a = (i / 9) * PI * 2; m.cap([S(a) * 0.72, 1.24, C(a) * 0.72], [S(a) * 1.02, 0.3 - (i % 3) * 0.2, C(a) * 1.02], 0.15, 0.07); }
      m.box([0, 1.62, 0], [0.46, 0.36, 0.46], 0.1, { sub: true, k: 0.05 });
      Z('na', { k: 0.12 }, liso('#c8586a', '#8a2f5a', 0.12)); m.ell([0, 0.1, 1.26], [0.25, 0.32, 0.34]).ell([-0.2, 0.0, 1.22], [0.17, 0.16, 0.2]).ell([0.2, 0.0, 1.22], [0.17, 0.16, 0.2]); Z('me', { k: 0.2 }, liso('#d8607a', '#8a2f6a', 0.12)); m.ell([-0.64, 0.02, 0.98], [0.28, 0.23, 0.26]).ell([0.64, 0.02, 0.98], [0.28, 0.23, 0.26]);
    }, { h: 0.085 * k, edgeW: 0.018, glow: 0.3 });
    lejano(q.mat, U); g.add(single(q, { cast: false, receive: false }));
    const A = (o) => { lejano(o.mat, U); const m = single(o, { cast: false, receive: false }); g.add(m); return m; };
    this.ojos = A(kit((k) => k.eyes(0.42, 0.5, 1.04, 0.22, { cruz: 0.05, alto: 1.1 }), { bev: 0.004, edgeW: 0.006 })); this.par = A(sculpt((m, Z) => { Z('p', {}, liso('#6a2f7a', '#4a1f5a')); for (const s of [-1, 1]) m.ell([s * 0.42, 0.0, 0.0], [0.27, 0.13, 0.2]); }, { h: 0.045 * k, edgeW: 0.01 })); this.par.position.set(0, 0.68, 1.08);
    this.ce = [-1, 1].map((s) => { const m = A(sculpt((k, Z) => { Z('c', { o: [-0.4, 0, 0], axis: [1, 0, 0], up: [0, 1, 0], len: 0.8 }, P('rayas', 5, 7, '#d8c8e8', '#9a80b8', '#fff', '#6a4a8a', 0.05)); k.chain([[-s * 0.3, -0.05, 0.05, 0.09], [0, 0.03, 0.09, 0.13], [s * 0.34, -0.06, -0.06, 0.06]]); }, { h: 0.04 * k, edgeW: 0.01 })); m.position.set(s * 0.46, 0.86, 1.08); return m; });
    this.big = A(sculpt((m, Z) => { Z('b', { o: [0, 0, 0], axis: [0, -1, 0.2], up: [1, 0, 0], len: 0.7 }, P('ondas', 9, 4, '#e8dcf4', '#a890c8', '#fff', '#7a5a9e', 0.05)); m.mir((s) => m.chain([[s * 0.06, 0.02, 0.1, 0.13], [s * 0.36, -0.03, 0.08, 0.17], [s * 0.74, 0.0, -0.1, 0.11], [s * 0.98, 0.18, -0.3, 0.045]])); }, { h: 0.045 * k, edgeW: 0.01 })); this.big.position.set(0, -0.24, 1.42);
    this.bo = A(kit((k) => { k.Z('f', liso('#2a0716', '#2a0716')).ball([0, 0, 0], [0.34, 0.2, 0.12], { seg: 14, rows: 8 }); k.Z('l', P('petalos', 9, 3, '#ff8a1f', '#ff3a1f', '#ffd23f', '#fff3c4', 1.6)).ball([0, -0.1, 0.06], [0.22, 0.09, 0.09], { seg: 12, rows: 6 }); }, { bev: 0.01, edgeW: 0.008 })); this.bo.position.set(0, -0.5, 1.36);
    this.lab = A(sculpt((m, Z) => { Z('l', {}, liso('#b04a6a', '#7a2a5a')); m.chain([[-0.36, 0.06, -0.04, 0.09], [-0.18, -0.03, 0.05, 0.12], [0.18, -0.03, 0.05, 0.12], [0.36, 0.06, -0.04, 0.09]]); m.ell([0, -0.17, -0.02], [0.26, 0.15, 0.16]); }, { h: 0.04 * k, edgeW: 0.01 })); this.lab.position.set(0, -0.66, 1.42);
    this.cr = A(kit((k) => k.Z('l', P('petalos', 12, 3, '#ffb01f', '#ff4a1a', '#fff0a8', '#ffd23f', 2.4), { polar: true }).ball([0, 1.36, 0], [0.56, 0.1, 0.56], { seg: 20, rows: 6 }), { bev: 0.01, edgeW: 0.01 })); g.scale.setScalar(104); this.humor = 0; this.hab = 0; this.h = 0; this.pp = 0;
  }
  // humor: −1 triste, 0 tranquilo, 1 enojado
  update(dt, t) { this.h = damp(this.h, this.humor, 3, dt); const h = this.h, k = this.hab ? Math.abs(S(t * 9.5)) * 0.7 + 0.3 * Math.abs(S(t * 15.1)) : 0; this.b = damp(this.b || 0, k, 18, dt); this.bo.scale.set(1, 0.25 + this.b * 1.3, 1); this.lab.position.y = -0.62 - this.b * 0.17; this.big.position.y = -0.24 + S(t * 1.3) * 0.012 + this.b * 0.025; this.pp -= dt; if (this.pp < -3.5) this.pp = 0.16; const pa = this.pp > 0 ? 1 : 0; this.par.position.y = damp(this.par.position.y, 0.76 - pa * 0.22 - Math.max(0, h) * 0.1 - Math.max(0, -h) * 0.05, 22, dt); this.par.rotation.x = 0.2; this.ce.forEach((m, i) => { const s = i ? 1 : -1; m.rotation.z = s * (h * 0.42 + 0.05 * S(t * 1.1)); m.position.y = 0.89 - Math.max(0, h) * 0.07 + this.b * 0.03 + Math.max(0, -h) * 0.05; }); }
}
// ——— Valle y sierra ———
export class Fondo {
  constructor(sc) {
    this.sc = sc; this.root = new THREE.Group(); sc.scene.add(this.root); this.U = { uNe: { value: new THREE.Color('#7a4a9e') }, uNk: { value: new V3(0.18, 0.75, -60) } };
    const u = (this.u = { uT: { value: 0 }, uK: { value: 0 }, uP: { value: Array.from({ length: 7 }, () => new THREE.Color()) }, uFin: { value: new V3() }, uNe: this.U.uNe, uLz: { value: 1 }, uRi: { value: new THREE.Color('#ff6a1a') } }), m = new THREE.MeshStandardMaterial({ roughness: 0.95, envMapIntensity: 0.6, fog: false }); m.customProgramCacheKey = () => 'valle';
    m.onBeforeCompile = (s) => { Object.assign(s.uniforms, u); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWp=(modelMatrix*vec4(position,1.)).xyz;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vWp; uniform float uT,uK,uLz; uniform vec3 uP[7],uFin,uNe,uRi; vec3 gE; float gR; ${NOISE_GLSL}${BIO_GLSL}
vec3 val(){ vec2 w=vWp.xz, p=w*.2; px=max(length(dFdx(p)),length(dFdy(p)))*.75+1e-5; gE=vec3(0.); gR=0.; vec3 c=bio(vec2(p.x+sign(p.x)*9.,p.y),uK>2.5?0.:uK,uP[0],uP[1],uP[2],uP[3],uP[4],uP[5],uP[6]); if(uK>3.5) c=mix(c,vec3(.75,.82,1.),.55); c*=.8;
  vec2 q=w/26., i=floor(q), o=(fract(q)-.5)*26.; float hh=hash12(i); o+=(hash22(i+3.)-.5)*14.; gE+=mix(vec3(1.,.72,.3),vec3(1.,.45,.6),fract(hh*7.))*step(.62,hh)*smoothstep(3.6,.4,length(o))*uLz*(1.6+.5*sin(uT*2.+hh*40.));
  float z=w.y-uFin.z, x=w.x-uFin.x-sin(z*.012)*46.*smoothstep(0.,160.,z)-sin(z*.031+2.)*16.*smoothstep(0.,90.,z); float an=7.+4.*sin(z*.05), r=smoothstep(an+3.,an-2.,abs(x))*step(0.,z); gE+=uRi*r*(1.5+.8*vnoise(vec2(x*.12,z*.05-uT*.4)))+uRi*exp(-abs(x)*.045)*step(0.,z)*.16; c*=1.-r; return c; }`)
        .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb=val();').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=gE;').replace('#include <opaque_fragment>', 'outgoingLight=mix(outgoingLight,uNe,smoothstep(260.,1500.,length(vWp-cameraPosition))*.96);\n#include <opaque_fragment>'); };
    this.valle = new THREE.Mesh(new THREE.PlaneGeometry(4200, 4200, 6, 6).rotateX(-PI / 2), m); this.valle.frustumCulled = false; this.root.add(this.valle);
    // Sierra: dos aros de cerros
    const w = new RNG(5), sie = kit((k) => { for (let c = 0; c < 2; c++) { const n = 34, R = c ? 1750 : 1480; k.Z('s' + c, c ? P('zigzag', 9, 4, '#6a4ab8', '#4a2f9a', '#8f7cff', '#ff9ecb', 0.1) : P('petalos', 9, 4, '#4a2f9a', '#33207a', '#7a5cff', '#ff8fc4', 0.1), { len: 120 }); for (let i = 0; i < n; i++) { const a = ((i + w.range(-0.3, 0.3)) / n) * PI * 2, b = R * 0.115 * w.range(0.9, 1.25), h = w.range(120, 330) * (c ? 1.25 : 1), x = S(a) * R, z = C(a) * R; k.cyl([x, -40, z], [x, h, z], b, b * 0.08, { seg: 7, cap: 0 }); } } }, { bev: 6, edgeW: 1.6 });
    lejano(sie.mat, { uNe: this.U.uNe, uNk: { value: new V3(0.5, 0.5, -60) } }); this.sierra = single(sie, { cast: false, receive: false }); this.sierra.frustumCulled = false; this.root.add(this.sierra); this.izta = new Izta(this.U); this.goyo = new Goyo(this.U); this.root.add(this.izta.root, this.goyo.root); for (const o of [this.izta, this.goyo]) o.root.traverse((q) => { q.frustumCulled = false; }); this.izta.root.rotation.y = PI; this.baja = 150;
  }
  pinta(B) { this.U.uNe.value.set(B.lejos || B.fog[0]); this.u.uK.value = B.k; B.piso.forEach((c, i) => this.u.uP.value[i].set(c)); this.u.uLz.value = B.luces ?? 1; }
  update(dt, t, cam, fin) { if (this.meta) { const M = this.meta; for (const [k, q] of [['ix', 'x'], ['iy', 'y'], ['iz', 'z']]) this[k] = damp(this[k] || 0, M[q], 1.1, dt); } const p = cam.position, y = p.y - this.baja; this.u.uT.value = t; if (fin) this.u.uFin.value.copy(fin); this.valle.position.set(p.x, y, p.z); this.sierra.position.set(p.x, y, p.z); this.izta.root.position.set(p.x + (this.ix || 0), p.y - 4 + (this.iy || 0), p.z + 960 + (this.iz || 0)); this.goyo.root.position.set(p.x + (this.gx || 0), p.y + (this.gy ?? 405), p.z - 900); this.izta.update(dt, t); this.goyo.update(dt, t); this.sierra.material.userData.lej; this.U.uNk.value.z = y + 70; }
}
export { clamp, smooth };
