// El mundo de "El Último Color": una isla de papel y madera que se va pintando por donde pasas.
import * as THREE from 'three';
import { clamp, lerp, smooth, noise2, fbm2, ridge2, RNG, TAU, hyp } from '../../core/math.js';
import { prop, sculptMat } from '../../gfx/props.js';
import { PM_GLSL, WT, mat4 } from '../../gfx/sculpt.js';

export const HALF = 400, N = 401, STEP = (HALF * 2) / (N - 1);
// Regiones: 0 barranca, 1 campos, 2 laguna, 3 selva (el pueblo está al centro)
export const REG = [
  { id: 'barranca', name: 'Barranca Roja', x: -215, z: 95, r: 135, col: '#ff5a3c' }, { id: 'campos', name: 'Mesas del Viento', x: 190, z: 175, r: 140, col: '#ffb01f' },
  { id: 'laguna', name: 'Laguna de los Cenotes', x: 215, z: -140, r: 135, col: '#22c7ff' }, { id: 'selva', name: 'Selva de Jade', x: -145, z: -205, r: 140, col: '#1fd67a' },
];
export const MESAS = [[150, 130, 34, 30], [222, 128, 30, 44], [252, 200, 36, 58], [178, 222, 32, 40], [205, 172, 20, 74]]; // x, z, radio, alto
export const CENOTES = [[190, -118, 24], [252, -112, 20], [228, -182, 27], [170, -180, 17], [282, -160, 16]];
// Claros planos para las peleas grandes: x, z, radio, altura
export const ARENAS = [[-236, 86, 27, 5], [-168, -234, 28, 13], [-142, 84, 12, 6], [96, 100, 12, 12], [112, -76, 11, 8], [-112, -158, 12, 12]];
export const PATHS = [[[0, 24], [-40, 52], [-92, 58], [-140, 84], [-186, 96], [-232, 84]], [[14, 22], [52, 62], [92, 98], [128, 128], [172, 168], [206, 196]], [[22, -8], [66, -44], [112, -76], [152, -100], [178, -138], [206, -152]], [[-16, -18], [-44, -62], [-84, -104], [-112, -158], [-142, -200], [-168, -232]]];
const segD = (x, z, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz)); return hyp(x - a[0] - dx * t, z - a[1] - dz * t); };
export const pathD = (x, z) => { let d = 1e9; for (const p of PATHS) for (let i = 0; i < p.length - 1; i++) d = Math.min(d, segD(x, z, p[i], p[i + 1])); return d + noise2(x * 0.06, z * 0.06) * 3; };
export function weights(x, z, out = [0, 0, 0, 0]) { let c = Math.exp(-((x * x + z * z) / (95 * 95)) * 1.3) * 1.1 + 0.02, t = c; for (let i = 0; i < 4; i++) { const R = REG[i], d = hyp(x - R.x, z - R.z) + noise2(x * 0.018 + i * 9, z * 0.018) * 26; out[i] = Math.exp(-((d / R.r) ** 2) * 1.6); t += out[i]; } for (let i = 0; i < 4; i++) out[i] /= t; return out; }
const canyon = (x, z) => { const u = (x + 215) * 0.9 + (z - 95) * 0.35, v = -(x + 215) * 0.35 + (z - 95) * 0.9; return Math.abs(v + Math.sin(u * 0.035) * 26 + Math.sin(u * 0.09) * 6); };
const w4 = [0, 0, 0, 0];
function rawH(x, z) {
  const r = hyp(x, z) + noise2(x * 0.011, z * 0.011) * 34 + noise2(x * 0.04, z * 0.04) * 6, e = 1 - smooth(318, 388, r); if (e <= 0) return -9; const w = weights(x, z, w4), wc = 1 - w[0] - w[1] - w[2] - w[3];
  let h = 9 + fbm2(x * 0.0075, z * 0.0075, 4) * 17;
  if (w[0] > 0.02) { const q = ridge2(x * 0.011 + 3, z * 0.011, 3) * 34 - 4, s = 8.5, f = q / s, i = Math.floor(f), t = (i + smooth(0.62, 0.98, f - i)) * s; const c = canyon(x, z); let b = lerp(q, t, 0.88) + 8; b = lerp(-3.5, b, smooth(9, 21, c)); b = Math.min(b, lerp(7, 60, smooth(20, 34, c))) ; h = lerp(h, b, smooth(0.12, 0.5, w[0])); }
  if (w[1] > 0.02) { const b = 10 + fbm2(x * 0.012 + 8, z * 0.012, 3) * 15 + noise2(x * 0.03, z * 0.03) * 1.6; h = lerp(h, b, smooth(0.1, 0.5, w[1])); }
  if (w[2] > 0.02) { let b = 3.2 + fbm2(x * 0.02, z * 0.02 + 5, 3) * 9; const lk = hyp(x - 222, z + 146) + noise2(x * 0.03, z * 0.03) * 22; b -= smooth(96, 40, lk) * 5.4; h = lerp(h, b, smooth(0.12, 0.5, w[2])); }
  if (w[3] > 0.02) { const b = 12 + ridge2(x * 0.012, z * 0.012 + 7, 3) * 22 - 8 + noise2(x * 0.05, z * 0.05) * 1.8; h = lerp(h, b, smooth(0.1, 0.5, w[3])); }
  for (const [mx, mz, mr, mh] of MESAS) { const d = hyp(x - mx, z - mz) + noise2(x * 0.09, z * 0.09) * 2.6; if (d < mr + 9) h = lerp(h, 12 + mh + noise2(x * 0.08, z * 0.08) * 0.7, 1 - smooth(mr - 3.5, mr + 2.5, d)); }
  for (const [cx, cz, cr] of CENOTES) { const d = hyp(x - cx, z - cz) + noise2(x * 0.12, z * 0.12) * 1.2; if (d < cr + 12) { h = lerp(h, 3.4, 1 - smooth(cr + 3, cr + 12, d)); h = lerp(h, -13, 1 - smooth(cr - 4, cr - 0.5, d)); } }
  for (const [ax, az, ar, ah] of ARENAS) { const d = hyp(x - ax, z - az) + noise2(x * 0.08, z * 0.08) * 1.5; if (d < ar + 15) h = lerp(h, ah, 1 - smooth(ar, ar + 15, d)); }
  // Pueblo plano con la loma del árbol
  const rc = hyp(x, z); h = lerp(11 + smooth(17, 4, hyp(x, z + 6)) * 2.2, h, smooth(38, 78, rc + noise2(x * 0.03, z * 0.03) * 10));
  return lerp(-7, h, smooth(0, 0.42, e)) ;
}
export class World {
  constructor(sc) { this.sc = sc; this.H = new Float32Array(N * N); this.cols = new Map(); this.fields = []; this.bounce = []; this.winds = MESAS.slice(0, 4).map(([x, z, r, h]) => ({ x: x + r + 7, z: z + 3, r: 8, top: 12 + h + 14 })); }
  async build(prog) {
    const H = this.H; for (let j = 0; j < N; j++) { for (let i = 0; i < N; i++) H[j * N + i] = rawH(-HALF + i * STEP, -HALF + j * STEP); if (j % 80 === 0) await prog(0.02 + (j / N) * 0.1); }
    // Caminos: se suaviza el terreno a lo largo
    this.path = new Float32Array(N * N); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x = -HALF + i * STEP, z = -HALF + j * STEP, d = pathD(x, z); this.path[j * N + i] = 1 - smooth(2.4, 4.4, d); } { const T = H.slice(); for (let q = 0; q < 5; q++) for (let j = 1; j < N - 1; j++) for (let i = 1; i < N - 1; i++) { const k = j * N + i, x = -HALF + i * STEP, z = -HALF + j * STEP; if (q === 0) T[k] = 1 - smooth(3, 13, pathD(x, z)); if (T[k] > 0.02) H[k] = lerp(H[k], (H[k - 1] + H[k + 1] + H[k - N] + H[k + N] + H[k] * 2) / 6, T[k] * 0.85); } }
    await prog(0.16); this._maps(); this._terrain(); await prog(0.22); this._water(); this._grass(); await prog(0.26);
  }
  // Altura del terreno (bilineal, igual a la malla)
  h(x, z) { const u = (x + HALF) / STEP, v = (z + HALF) / STEP, i = Math.floor(u), j = Math.floor(v); if (i < 0 || j < 0 || i >= N - 1 || j >= N - 1) return -9; const f = u - i, g = v - j, k = j * N + i, H = this.H, a = H[k], b = H[k + 1], c = H[k + N], d = H[k + N + 1]; return f + g < 1 ? a + (b - a) * f + (c - a) * g : d + (c - d) * (1 - f) + (b - d) * (1 - g); }
  normal(x, z, o = new THREE.Vector3()) { const e = 1.2; return o.set(this.h(x - e, z) - this.h(x + e, z), 2 * e, this.h(x, z - e) - this.h(x, z + e)).normalize(); }
  // ——— Mapas en textura ———
  _maps() {
    const hf = new Uint16Array(N * N); for (let i = 0; i < N * N; i++) hf[i] = THREE.DataUtils.toHalfFloat(this.H[i]); const ht = (this.hTex = new THREE.DataTexture(hf, N, N, THREE.RedFormat, THREE.HalfFloatType)); ht.minFilter = ht.magFilter = THREE.LinearFilter; ht.needsUpdate = true;
    const M = 200, a = new Uint8Array(M * M * 4), b = new Uint8Array(M * M * 4), w = [0, 0, 0, 0], n = new THREE.Vector3(); for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) { const x = -HALF + ((i + 0.5) / M) * HALF * 2, z = -HALF + ((j + 0.5) / M) * HALF * 2, k = (j * M + i) * 4; weights(x, z, w); for (let q = 0; q < 4; q++) a[k + q] = w[q] * 255; const h = this.h(x, z), ny = this.normal(x, z, n).y, p = 1 - smooth(2.2, 5, pathD(x, z)); b[k] = p * 255; b[k + 1] = clamp(smooth(0.8, 0.93, ny) * smooth(0.5, 1.6, h) * (1 - p) * (hyp(x, z) < 24 ? 0.25 : 1)) * 255; b[k + 2] = clamp(0.5 + noise2(x * 0.03, z * 0.03) * 0.8) * 255; b[k + 3] = 255; }
    const mk = (d) => { const t = new THREE.DataTexture(d, M, M, THREE.RGBAFormat); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t; }; this.rTex = mk(a); this.iTex = mk(b);
    // Mapa de pintura
    const Q = (this.Q = 512), P = (this.P = new Uint8Array(Q * Q)), pt = (this.pTex = new THREE.DataTexture(P, Q, Q, THREE.RedFormat)); pt.minFilter = pt.magFilter = THREE.LinearFilter; pt.needsUpdate = true; this.pU = { uPM: { value: pt }, uPMs: { value: 1 / (HALF * 2) }, uPMall: { value: 0 } }; this.paintMap = { uniforms: this.pU }; this.dirty = false; this.regOf = new Uint8Array(Q * Q); this.total = [0, 0, 0, 0, 0]; for (let j = 0; j < Q; j++) for (let i = 0; i < Q; i++) { const x = -HALF + ((i + 0.5) / Q) * 800, z = -HALF + ((j + 0.5) / Q) * 800; weights(x, z, w); let m = 4, v = 1 - w[0] - w[1] - w[2] - w[3]; for (let q = 0; q < 4; q++) if (w[q] > v) { v = w[q]; m = q; } const ok = this.h(x, z) > -3; this.regOf[j * Q + i] = ok ? m : 255; if (ok) this.total[m]++; } this.done = [0, 0, 0, 0, 0];
  }
  // Pinta un círculo. Regresa cuánto terreno nuevo se pintó.
  brush(x, z, r, v = 255) {
    const Q = this.Q, k = Q / 800, cx = (x + HALF) * k, cz = (z + HALF) * k, R = r * k, i0 = Math.max(0, Math.floor(cx - R)), i1 = Math.min(Q - 1, Math.ceil(cx + R)), j0 = Math.max(0, Math.floor(cz - R)), j1 = Math.min(Q - 1, Math.ceil(cz + R)); let n = 0; for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const d = hyp(i + 0.5 - cx, j + 0.5 - cz) / R; if (d >= 1) continue; const q = j * Q + i, o = this.P[q], a = Math.min(v, Math.round(v * Math.min(1, (1 - d) * 1.9))); if (a > o) { this.P[q] = a; if (o < 128 && a >= 128) { const g = this.regOf[q]; if (g < 5) { this.done[g]++; n++; } } this.dirty = true; } } return n;
  }
  paintAt(x, z) { const Q = this.Q, i = Math.floor((x + HALF) / 800 * Q), j = Math.floor((z + HALF) / 800 * Q); return i < 0 || j < 0 || i >= Q || j >= Q ? 0 : this.P[j * Q + i] / 255; }
  pct(g) { return this.done[g] / Math.max(1, this.total[g]); }
  // Pinta una región entera en forma de ola que crece
  flood(g, x, z, r) { const Q = this.Q, P = this.P, k = 800 / Q, r2 = r * r; for (let j = 0; j < Q; j++) { const Z = -HALF + (j + 0.5) * k - z; for (let i = 0; i < Q; i++) { const q = j * Q + i; if (P[q] === 255 || (g >= 0 && this.regOf[q] !== g)) continue; const X = -HALF + (i + 0.5) * k - x, d = X * X + Z * Z; if (d < r2) { const v = Math.min(255, Math.round((r - Math.sqrt(d)) * 26)); if (v > P[q]) { if (P[q] < 128 && v >= 128 && this.regOf[q] < 5) this.done[this.regOf[q]]++; P[q] = v; this.dirty = true; } } } } }
  // Las polillas se comen el color desde un punto hacia afuera
  drain(x, z, r) { const Q = this.Q, P = this.P, k = 800 / Q, r2 = r * r; for (let j = 0; j < Q; j++) { const Z = -HALF + (j + 0.5) * k - z; for (let i = 0; i < Q; i++) { const q = j * Q + i; if (!P[q]) continue; const X = -HALF + (i + 0.5) * k - x, d = X * X + Z * Z; if (d < r2) P[q] = Math.max(0, Math.min(P[q], Math.round(255 - (r - Math.sqrt(d)) * 26))); } } this.dirty = true; }
  packPaint() { const Q = this.Q, o = new Uint8Array((128 * 128) / 8); for (let j = 0; j < 128; j++) for (let i = 0; i < 128; i++) { const s = (this.P[(j * 4 + 1) * Q + i * 4 + 1] + this.P[(j * 4 + 2) * Q + i * 4 + 2]) / 2; if (s > 120) o[(j * 128 + i) >> 3] |= 1 << ((j * 128 + i) & 7); } let s = ''; for (const b of o) s += String.fromCharCode(b); return btoa(s); }
  unpackPaint(str) { try { const s = atob(str); for (let j = 0; j < 128; j++) for (let i = 0; i < 128; i++) if (s.charCodeAt((j * 128 + i) >> 3) & (1 << ((j * 128 + i) & 7))) this.brush(-HALF + ((i + 0.5) / 128) * 800, -HALF + ((j + 0.5) / 128) * 800, 7.2); } catch { /* dañado */ } }
  // ——— Terreno ———
  _terrain() {
    const g0 = (this.terrain = new THREE.Group()), CH = 16, C = N - 1, cs = C / CH; this.sc.scene.add(g0); this.chunks = []; const w = [0, 0, 0, 0], n = new THREE.Vector3(); const mat = (this.tMat = this._terrainMat());
    for (let cj = 0; cj < CH; cj++) for (let ci = 0; ci < CH; ci++) {
      const x0 = -HALF + ci * cs * STEP, z0 = -HALF + cj * cs * STEP, W = cs * STEP; let mx = -99; for (let j = 0; j <= cs; j++) for (let i = 0; i <= cs; i++) mx = Math.max(mx, this.H[(cj * cs + j) * N + ci * cs + i]); if (mx < -6.5) continue; const lods = [];
      for (const seg of [cs, Math.ceil(cs / 2.5), 5]) { const p = [], nn = [], rg = [], pa = [], ix = [], M = seg + 1; const vert = (i, j, dy) => { const x = x0 + (i / seg) * W, z = z0 + (j / seg) * W, h = this.h(Math.min(x, HALF - 0.01), Math.min(z, HALF - 0.01)); p.push(x, h - dy, z); this.normal(x, z, n); nn.push(n.x, n.y, n.z); weights(x, z, w); rg.push(...w.map((v) => Math.round(v * 255))); pa.push(Math.round((1 - smooth(2.4, 4.2, pathD(x, z))) * 255)); }; for (let j = 0; j <= seg; j++) for (let i = 0; i <= seg; i++) vert(i, j, 0); for (let j = 0; j < seg; j++) for (let i = 0; i < seg; i++) { const a = j * M + i; ix.push(a, a + M, a + 1, a + 1, a + M, a + M + 1); }
        const edge = [[0, 1, 0, 0], [0, 1, 0, seg], [1, 0, 0, 0], [1, 0, seg, 0]]; edge.forEach(([vx, , ex, ez], q) => { const b = p.length / 3; for (let i = 0; i <= seg; i++) q < 2 ? vert(i, ez, 2.5) : vert(ex, i, 2.5); for (let i = 0; i < seg; i++) { const t = q < 2 ? ez * M + i : i * M + ex, t2 = q < 2 ? t + 1 : t + M; ix.push(t, t2, b + i, t2, b + i + 1, b + i, t, b + i, t2, t2, b + i, b + i + 1); } void vx; });
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nn, 3)); g.setAttribute('aReg', new THREE.Uint8BufferAttribute(rg, 4, true)); g.setAttribute('aPath', new THREE.Uint8BufferAttribute(pa, 1, true)); g.setIndex(ix); g.computeBoundingSphere(); lods.push(g); }
      const m = new THREE.Mesh(lods[2], mat); m.receiveShadow = true; m.castShadow = false; m.userData = { lods, x: x0 + W / 2, z: z0 + W / 2 }; g0.add(m); this.chunks.push(m);
    }
  }
  _terrainMat() {
    const m = new THREE.MeshStandardMaterial({ roughness: 0.92, metalness: 0, envMapIntensity: 0.8 }), U = { ...this.pU, uWT: WT, uHero: (this.uHero = { value: new THREE.Vector3() }) }; m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, U); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aReg; attribute float aPath; varying vec4 vReg; varying float vPath; varying vec3 vWp; varying vec3 vWn;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvReg=aReg; vPath=aPath; vWp=position; vWn=normal;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec4 vReg; varying float vPath; varying vec3 vWp; varying vec3 vWn; uniform float uWT; uniform vec3 uHero;\n${PM_GLSL}\n${TERR_FULL}`)
        .replace('#include <color_fragment>', `vec4 rg=vReg; float gl,pen; vec3 tc=terra(vWp,normalize(vWn),rg,vPath,gl,pen); float pv=texture2D(uPM,vWp.xz*uPMs+.5).r, pn=pmN(vWp.xz*.9+vWp.y*.5)*.65+pmN(vWp.xz*3.1-vWp.y)*.35; float pk=max(uPMall,smoothstep(pn*.55+.12,pn*.55+.16,pv)); float rim=(1.-smoothstep(.0,.07,abs(pv-pn*.55-.14)))*(1.-uPMall);
        float gg=dot(tc,vec3(.3,.55,.15)); vec3 pp=paperCol(.62,vWp); float cl=contour(vWp,1.6); pp*=1.-.36*cl; pp*=1.-.42*pen; pp=mix(pp,pp*vec3(.93,.90,.86),vPath*.8); diffuseColor.rgb=mix(pp,tc,pk); diffuseColor.rgb=mix(diffuseColor.rgb,rimCol(rg)*1.1,rim*.85); gl*=pk;`)
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=tc*gl*.35+rimCol(rg)*rim*.55*step(.02,pv);');
    }; return m;
  }
  // ——— Agua ———
  _water() {
    const g = new THREE.PlaneGeometry(2600, 2600, 1, 1).rotateX(-Math.PI / 2); const m = (this.wMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...this.pU, uHT: { value: this.hTex }, uRT: { value: this.rTex }, uWT: WT, uSun: { value: new THREE.Vector3(0.5, 0.7, 0.4) }, uSunC: { value: new THREE.Color('#fff0c8') }, uHor: { value: new THREE.Color('#c9efff') }, uSkyC: { value: new THREE.Color('#5db8ff') }, uFogC: { value: new THREE.Color('#c9efff') }, uFogR: { value: new THREE.Vector2(120, 420) }, uHero: this.uHero ?? { value: new THREE.Vector3() }, uGrayW: { value: 1 } },
      vertexShader: 'varying vec3 w; void main(){ vec4 p=modelMatrix*vec4(position,1.); w=p.xyz; gl_Position=projectionMatrix*viewMatrix*p; }',
      fragmentShader: `varying vec3 w; uniform sampler2D uHT,uRT; uniform float uWT,uGrayW; uniform vec3 uSun,uSunC,uHor,uSkyC,uFogC,uHero; uniform vec2 uFogR;\n${PM_GLSL}
      void main(){ vec2 uv=w.xz*uPMs+.5; bool inn=uv.x>0.&&uv.x<1.&&uv.y>0.&&uv.y<1.; float h=inn?texture2D(uHT,uv).r:-9.; float d=max(0.,-h); float t=uWT; vec3 V=normalize(cameraPosition-w); float dist=length(cameraPosition-w);
       float e=.35; vec2 q=w.xz; float n0=pmN(q*.22+t*.12)+.5*pmN(q*.7-t*.25), nx=pmN((q+vec2(e,0.))*.22+t*.12)+.5*pmN((q+vec2(e,0.))*.7-t*.25), nz=pmN((q+vec2(0.,e))*.22+t*.12)+.5*pmN((q+vec2(0.,e))*.7-t*.25); float nk=1.1*smoothstep(260.,20.,dist)+.12; vec3 N=normalize(vec3((n0-nx)*nk,1.,(n0-nz)*nk));
       float pk=inn?max(uPMall,smoothstep(.2,.6,texture2D(uPM,uv).r)):(1.-uGrayW); vec3 deep=vec3(.015,.19,.42), mid=vec3(.02,.50,.62), sh=vec3(.28,.90,.80); vec3 c=mix(sh,mid,smoothstep(.2,2.6,d)); c=mix(c,deep,smoothstep(2.5,8.,d));
       // Olas dibujadas como en papel
       vec2 s=q*.11+vec2(n0*.35,t*.05); float row=floor(s.y*2.6); vec2 f=vec2(fract(s.x+.5*mod(row,2.))-.5,fract(s.y*2.6)); float a=length(vec2(f.x*1.05,f.y*.62-.02)); float ln=smoothstep(.035,.0,abs(fract(a*4.2)-.5)-.10)*step(a,.55)*step(.1,a); c=mix(c,c*1.45+.05,ln*.55*smoothstep(190.,30.,dist));
       vec3 pp=mix(vec3(.80,.79,.80),vec3(.52,.51,.56),smoothstep(.0,7.,d)); pp*=1.-.16*ln; c=mix(pp,c,pk);
       float fo=smoothstep(1.35,.0,d+.25*sin(t*1.3+n0*5.))*(.55+.45*step(.5,fract(d*2.2-t*.35+n0*.8))); float sl=smoothstep(.16,.0,abs(d-.9-.35*sin(t*.8+n0*4.)));
       float fr=pow(1.-max(dot(V,N),0.),4.); vec3 R=reflect(-V,N); vec3 sk=mix(uHor,uSkyC,clamp(R.y*1.6,0.,1.)); c=mix(c,sk,fr*.72+.06); float sp=pow(max(dot(R,uSun),0.),220.)*6.+pow(max(dot(R,uSun),0.),26.)*.3; c+=uSunC*sp; c=mix(c,vec3(1.,.99,.95),clamp(fo*.85+sl*.5,0.,1.)*.9);
       float rp=length(q-uHero.xz); float rr=smoothstep(.12,.0,abs(fract(rp*.55-t*1.1)-.5)-.33)*smoothstep(5.,.6,rp)*step(uHero.y,.6); c+=rr*.35;
       float al=clamp(smoothstep(.0,.5,d)*.5+smoothstep(.3,3.2,d)*.42+fo*.6+fr*.3,0.,.97); float fg=smoothstep(uFogR.x,uFogR.y,dist); c=mix(c,uFogC,fg); al=mix(al,1.,fg); if(h>.6) discard; gl_FragColor=vec4(c,al); }` })); const w = (this.water = new THREE.Mesh(g, m)); w.renderOrder = 5; w.frustumCulled = false; this.sc.scene.add(w);
  }
  // ——— Pasto y flores que brotan donde hay color ———
  _grass() {
    const low = this.sc.app.lowq, F = 52, U = (this.gU = { ...this.pU, uHT: { value: this.hTex }, uRT: { value: this.rTex }, uIT: { value: this.iTex }, uWT: WT, uC: { value: new THREE.Vector2() }, uF: { value: F }, uHero: this.uHero });
    const make = (geo, n, kind) => { const g = new THREE.InstancedBufferGeometry(); g.index = geo.index; for (const k in geo.attributes) g.setAttribute(k, geo.attributes[k]); const o = new Float32Array(n * 4), r = new RNG(kind * 77 + 5), q = Math.ceil(Math.sqrt(n)); for (let i = 0; i < n; i++) { o[i * 4] = ((i % q) + r.next()) / q; o[i * 4 + 1] = (Math.floor(i / q) + r.next()) / q; o[i * 4 + 2] = r.next(); o[i * 4 + 3] = r.next(); } g.setAttribute('aO', new THREE.InstancedBufferAttribute(o, 4)); g.instanceCount = n;
      const m = new THREE.MeshStandardMaterial({ roughness: 0.75, side: THREE.DoubleSide, envMapIntensity: 0.9 }); m.onBeforeCompile = (s) => { Object.assign(s.uniforms, U); s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute vec4 aO; attribute float aT; uniform sampler2D uHT,uRT,uIT; uniform vec2 uC; uniform float uF,uWT; uniform vec3 uHero; varying vec3 vCo; varying float vGl;\n${PM_GLSL}\n${TERR_GLSL}`)
        .replace('#include <beginnormal_vertex>', `vec2 wp=mod(aO.xy*uF-uC,uF)-uF*.5+uC; vec2 uv0=wp*uPMs+.5; float hh=texture2D(uHT,uv0).r; vec4 inf=texture2D(uIT,uv0); vec4 rg=texture2D(uRT,uv0); float pv=max(uPMall,texture2D(uPM,uv0).r); float gd=distance(wp,uC)/(uF*.5); float grow=smoothstep(.28+aO.z*.45,.45+aO.z*.45,pv)*smoothstep(1.,.72,gd)*smoothstep(.25,.7,inf.g+(aO.w-.5)*.3); ${kind ? 'grow*=step(.35,inf.b+(aO.z-.5)*.5);' : ''}
          float el=grow*(1.+.35*sin(grow*3.1416)); float sz=(.7+.6*aO.w)*el*${kind ? '1.15' : '(.8+.6*inf.b+rg.w*.5)'}; float an=aO.z*6.2832; mat2 rt=mat2(cos(an),-sin(an),sin(an),cos(an)); vec3 objectNormal=normalize(vec3(rt*normal.xz,normal.y).xzy${kind ? '' : '+vec3(0.,1.3,0.)'});`)
        .replace('#include <begin_vertex>', `vec3 transformed=position*sz; ${kind ? 'if(aT>.99){ float L=floor(aT)-1., f=fract(aT), ty=aO.z<.45?0.:aO.w<.55?1.:2.; float R=ty<.5?.21:ty<1.5?(L<.5?.27:.085):.13; float up=ty<.5?.10+L*.075:ty<1.5?(L<.5?.03:.05+L*.03):.02+L*.02; float cu=ty<.5?.22:ty<1.5?(L<.5?.10:.1):.75; transformed=vec3(position.x*R,.5+up+position.y*cu*(ty>1.5?1.:.6),position.z*R)*sz; transformed.y+=.0; }' : ''} transformed.xz=rt*transformed.xz; float k=transformed.y; transformed.xz+=vec2(sin(uWT*1.9+wp.x*.31+wp.y*.17),cos(uWT*1.5+wp.y*.27))*k*k*${kind ? '.13' : '.2'}; vec2 aw=wp-uHero.xz; float ad=length(aw); transformed.xz+=aw/max(ad,.1)*smoothstep(1.5,.2,ad)*k*1.1*step(abs(hh-uHero.y),2.5); transformed.y*=1.-.45*smoothstep(1.2,.2,ad)*step(abs(hh-uHero.y),2.5); transformed+=vec3(wp.x,hh-.05,wp.y); if(sz<.02) transformed=vec3(wp.x,-60.,wp.y);
          vec3 pA,pB,pC,pL; pal(rg,pA,pB,pC,pL); ${kind ? 'float hq=fract(aO.z*7.3+aO.w*3.1); vec3 fc=hq<.4?pC:hq<.7?pL:hq<.86?vec3(1.,.95,.88):mix(pB,pC,.6)*1.1; float f=fract(aT), L=floor(aT)-1.; bool da=aO.z>=.45&&aO.w<.55; if(da&&L>.5) fc=vec3(1.,.66,.05); vCo=aT>.99?fc*mix(.5,1.12,f)*(1.+L*.12):mix(pA*.5,pA,.6); vGl=aT>.99?.34:0.;' : 'float bv=pmN(wp*.09); vec3 b0=mix(pA,pB,smoothstep(.2,.8,bv))*.72; vec3 b1=mix(b0*1.9+.04,mix(pL,pA*2.,.35),.35+aO.w*.45); b1=mix(b1,pC,step(.9,aO.w)*.6); vCo=mix(b0,b1,smoothstep(.1,1.,aT)); vGl=0.;'}`)
        .replace('#include <project_vertex>', 'vec4 mvPosition=viewMatrix*vec4(transformed,1.); gl_Position=projectionMatrix*mvPosition;').replace('#include <worldpos_vertex>', 'vec4 worldPosition=vec4(transformed,1.);');
        s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vCo; varying float vGl;').replace('#include <color_fragment>', 'diffuseColor.rgb=vCo;').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=vCo*(.06+vGl);').replace('vec3 normal = normalize( vNormal );', 'vec3 normal = normalize( vNormal );'); }; m.customProgramCacheKey = () => 'grass' + kind; const M = new THREE.Mesh(g, m); M.frustumCulled = false; M.receiveShadow = true; M.castShadow = false; this.sc.scene.add(M); return M; };
    this.grass = make(bladeGeo(), low ? 2400 : 5600, 0); this.flowers = make(flowerGeo(), low ? 420 : 1100, 1);
  }
  // ——— Objetos repetidos con dos niveles de detalle ———
  field(name, list, o = {}) {
    if (!list.length) return; const pm = { paintMap: this.paintMap, ...(o.wind ? { wind: o.wind } : {}) }, hi = prop(name, { ...o.p, ...pm }), lo = prop(name, { ...o.p, ...pm }, o.lod ?? 2.6), r = hi.geo.boundingSphere.radius, c = hi.geo.boundingSphere.center; const mk = (g, mat, cast) => { const m = new THREE.InstancedMesh(g, mat, list.length); m.frustumCulled = false; m.castShadow = cast; m.receiveShadow = true; m.count = 0; this.sc.scene.add(m); return m; }; lo.mat = hi.mat;
    const f = { a: mk(hi.geo, hi.mat, false), b: mk(lo.geo, hi.mat, false), s: shadowMesh(mk(lo.geo, SHM, true)), n: o.near ?? 34, far: o.far ?? 210, L: list.map((t) => ({ m: mat4(t).clone(), x: t.x, y: t.y + c.y * (t.s ?? 1), z: t.z, r: r * (t.s ?? 1) * Math.max(t.sx ?? 1, t.sy ?? 1, t.sz ?? 1), t })) }; this.fields.push(f); for (const t of list) { if (o.col) this.collide(t.x, t.z, o.col * (t.s ?? 1), t.y - 3, t.y + (o.top ?? 9) * (t.s ?? 1), o.bounce); } return f;
  }
  // Colisión cilíndrica: radio, base y tapa (se puede pisar)
  collide(x, z, r, y0, y1, bounce, tag) { const c = { x, z, r, y0, y1, bounce, tag }; for (let i = Math.floor((x - r - 1) / 16); i <= Math.floor((x + r + 1) / 16); i++) for (let j = Math.floor((z - r - 1) / 16); j <= Math.floor((z + r + 1) / 16); j++) { const k = i * 4096 + j; let l = this.cols.get(k); if (!l) this.cols.set(k, (l = [])); l.push(c); } return c; }
  uncollide(c) { for (const l of this.cols.values()) { const i = l.indexOf(c); if (i >= 0) l.splice(i, 1); } }
  near(x, z) { return this.cols.get(Math.floor(x / 16) * 4096 + Math.floor(z / 16)) || NONE; }
  // Suelo bajo un punto: terreno o tapa de un objeto
  ground(x, z, y) { let g = this.noTerrain ? -99 : this.h(x, z), hit = null; for (const c of this.near(x, z)) if (y > c.y1 - 0.75 && c.y1 > g && (x - c.x) ** 2 + (z - c.z) ** 2 < c.r * c.r) { g = c.y1; hit = c; } this.gHit = hit; return g; }
  // Empuja hacia afuera de los objetos
  push(p, rad) { let hit = null; for (const c of this.near(p.x, p.z)) { if (p.y > c.y1 - 0.75 || p.y < c.y0) continue; const dx = p.x - c.x, dz = p.z - c.z, R = c.r + rad, d2 = dx * dx + dz * dz; if (d2 < R * R) { const d = Math.sqrt(d2) || 0.01; p.x = c.x + (dx / d) * R; p.z = c.z + (dz / d) * R; hit = c; } } return hit; }
  update(dt, cam, focus) {
    WT.value += dt; if (this.dirty) { this.dirtyT = (this.dirtyT || 0) + dt; if (this.dirtyT > 0.045) { this.pTex.needsUpdate = true; this.dirty = false; this.dirtyT = 0; } }
    this.gU.uC.value.set(focus.x + (focus.x - cam.position.x) * 1.2, focus.z + (focus.z - cam.position.z) * 1.2); this.uHero.value.copy(focus);
    _pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); _fr.setFromProjectionMatrix(_pm); const cx = cam.position.x, cy = cam.position.y, cz = cam.position.z;
    for (const m of this.chunks) { const d = hyp(m.userData.x - cx, m.userData.z - cz), l = d < 62 ? 0 : d < 150 ? 1 : 2; if (m.userData.l !== l) { m.userData.l = l; m.geometry = m.userData.lods[l]; } }
    this.fk = (this.fk || 0) + 1; for (let i = 0; i < this.fields.length; i++) { if ((this.fk + i) % 2) continue; const f = this.fields[i]; let a = 0, b = 0, c = 0; for (const o of f.L) { if (o.off) continue; const d = hyp(o.x - cx, o.y - cy, o.z - cz); if (d > f.far + o.r * 6) continue; if (d < 46 + o.r * 2) f.s.setMatrixAt(c++, o.m); _sp.center.set(o.x, o.y, o.z); _sp.radius = o.r + 1; if (!_fr.intersectsSphere(_sp)) continue; if (d < f.n + o.r * 1.5) f.a.setMatrixAt(a++, o.m); else f.b.setMatrixAt(b++, o.m); } f.a.count = a; f.b.count = b; f.s.userData.n = c; f.s.visible = c > 0; f.a.visible = a > 0; f.b.visible = b > 0; for (const [m, n] of [[f.a, a], [f.b, b], [f.s, c]]) if (n) { m.instanceMatrix.clearUpdateRanges(); m.instanceMatrix.addUpdateRange(0, n * 16); m.instanceMatrix.needsUpdate = true; } }
  }
  dispose() { for (const m of this.chunks) m.userData.lods.forEach((g) => g.dispose()); this.hTex.dispose(); this.rTex.dispose(); this.iTex.dispose(); this.pTex.dispose(); }
}
const SHM = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
// Malla que solo proyecta sombra: se dibuja en el mapa de sombras y se omite en la imagen
export const shadowMesh = (m) => { m.onBeforeShadow = function () { this.count = this.userData.n || 0; }; m.onBeforeRender = function () { this.count = 0; }; return m; };
const NONE = [], _pm = new THREE.Matrix4(), _fr = new THREE.Frustum(), _sp = new THREE.Sphere();
// Colores del suelo por región: bandas que siguen las curvas de la montaña, con puntos y líneas
export const TERR_GLSL = /* glsl */`
void pal(vec4 r,out vec3 a,out vec3 b,out vec3 c,out vec3 l){ float k=max(0.,1.-r.x-r.y-r.z-r.w);
 a=vec3(.36,.60,.10)*k+vec3(.80,.20,.09)*r.x+vec3(.42,.56,.05)*r.y+vec3(.16,.66,.44)*r.z+vec3(.02,.44,.20)*r.w;
 b=vec3(.09,.44,.26)*k+vec3(.45,.05,.16)*r.x+vec3(.92,.46,.03)*r.y+vec3(.30,.30,.78)*r.z+vec3(.01,.23,.28)*r.w;
 c=vec3(.95,.22,.42)*k+vec3(1.,.55,.08)*r.x+vec3(1.,.34,.02)*r.y+vec3(1.,.36,.62)*r.z+vec3(.95,.12,.48)*r.w;
 l=vec3(1.,.80,.30)*k+vec3(1.,.74,.42)*r.x+vec3(1.,.82,.16)*r.y+vec3(.72,1.,.88)*r.z+vec3(.72,.98,.28)*r.w; }
vec3 rimCol(vec4 r){ float k=max(0.,1.-r.x-r.y-r.z-r.w); return vec3(1.,.68,.10)*k+vec3(1.,.16,.12)*r.x+vec3(1.,.62,.02)*r.y+vec3(.06,.82,1.)*r.z+vec3(.12,1.,.42)*r.w; }
`;
const CONT = /* glsl */`
float cvar(vec3 w){ return w.y*.40+pmN(w.xz*.055)*3.4+pmN(w.xz*.19)*.75; }
float contour(vec3 w,float k){ float h=cvar(w)*k, f=max(fwidth(h),1e-4); float d=abs(fract(h)-.5); return smoothstep(.055+f*.8,.055-f*.2,d)*smoothstep(.75,.25,f); }
// Flores, puntos y espirales dibujados en el suelo: x relleno, y centro, z contorno, w azar
vec4 motif(vec2 p,float sc,float dens,float aa){ vec2 q=p*sc, ce=floor(q); float h1=pmHash(ce+.5), h2=pmHash(ce+7.3), h3=pmHash(ce+13.7); if(h1>dens) return vec4(0.,0.,0.,h3); vec2 d=fract(q)-.5-(vec2(h1/dens,h2)-.5)*.36; float r=length(d), a=atan(d.y,d.x)+h2*6.28; float R=h3<.3?.10:h3<.65?.225*(.74+.30*cos(a*5.)):h3<.85?.24*(.60+.42*abs(cos(a*4.))):.17; float e=r-R; float k=aa*sc; vec4 o=vec4(smoothstep(k,-k,e),smoothstep(.062+k,.062-k,r)*step(.3,h3),smoothstep(.022+k,.022-k*.5,abs(e)),h3); if(h3>.85){ o.x*=smoothstep(.055-k,.055+k,abs(r-.095)); } return o; }
vec3 terra(vec3 w,vec3 n,vec4 r,float path,out float gl,out float pen){ vec3 a,b,c,l; pal(r,a,b,c,l); float h=cvar(w), f=max(fwidth(h),1e-4), i=floor(h), u=fract(h); float vis=smoothstep(.7,.22,f); float rn=pmHash(vec2(i,3.7)), rn2=pmHash(vec2(i,9.1)); float cd=distance(cameraPosition,w), aa=length(fwidth(w.xz))*.7;
 float st=1.-smoothstep(.62,.84,n.y); vec3 g=mix(a,b,smoothstep(.15,.85,pmN(w.xz*.09+i*.7)*.8+rn*.3)); vec3 rk=mix(mix(b,c,.35)*.75,mix(c,l,.45),rn); vec3 o=mix(g,rk,st);
 float br=pmN(vec2(dot(w.xz,vec2(.8,.6))*.55,dot(w.xz,vec2(-.6,.8))*4.2)+w.y*2.)*.6+pmN(w.xz*vec2(7.1,2.3))*.4; o*=.80+.36*br; o=mix(o,o*vec3(1.12,1.04,.8)+l*.05,smoothstep(.6,.8,br)*.5);
 float e=min(u,1.-u); float ln=smoothstep(.05+f,.05-f*.3,e)*vis; o=mix(o,mix(l,o*.42,step(.55,rn2)*(1.-st)),ln*.75);
 float nr=smoothstep(46.,12.,cd); float h4=h*5., f4=max(fwidth(h4),1e-4); float l4=smoothstep(.09+f4,.09-f4*.4,abs(fract(h4)-.5))*smoothstep(.6,.2,f4)*nr; o=mix(o,mix(o*.72,l,step(.6,rn)*.55),l4*.42);
 float ok=(1.-st)*smoothstep(75.,30.,cd); vec4 m1=motif(w.xz,.62,.52,aa)*ok, m2=motif(w.xz+31.7,1.35,.30,aa)*ok; float wn=(1.-smoothstep(.3,.6,path)); m1*=wn; m2*=wn; vec3 fc=m1.w<.45*ok?c:mix(l,vec3(1.),.35); o=mix(o,o*.38,m1.z*.8); o=mix(o,fc,m1.x*.92); o=mix(o,m1.w<.45*ok?l:c,m1.y); o=mix(o,mix(l,c,step(.5,rn2)),m2.x*.85); gl=(m1.x*.35+m1.y*.6+m2.x*.4)*.5; pen=max(max(m1.z,m1.y*.7),m2.z*.8)*.8+l4*.35;
 vec2 pq=w.xz*1.45+pmN(w.xz*.5)*.4; vec2 pi=floor(pq); float pd=9., pe=9., ph=0.; for(int y=-1;y<2;y++) for(int x=-1;x<2;x++){ vec2 g2=vec2(float(x),float(y)); vec2 o2=vec2(pmHash(pi+g2),pmHash(pi+g2+4.7))*.75+.12; float q2=length(g2+o2-fract(pq)); if(q2<pd){ pe=pd; pd=q2; ph=pmHash(pi+g2+1.9); } else if(q2<pe) pe=q2; } float jn=smoothstep(.03,.03+max(.1,aa*1.6),pe-pd); vec3 stc=mix(vec3(.90,.50,.28),vec3(1.,.80,.50),ph); stc=mix(stc,ph>.82?c:l,ph>.82?.65:.18); stc*=.88+.2*smoothstep(.6,.1,pd); vec3 pc=mix(b*.5+vec3(.12,.06,.05),stc,jn); float pm=smoothstep(.35,.6,path)*(1.-st); o=mix(o,pc,pm); pen=mix(pen,(1.-jn)*.7*smoothstep(80.,30.,cd),pm);
 float sh=smoothstep(1.9,.7,w.y); o=mix(o,mix(vec3(1.,.83,.52),vec3(1.,.68,.50),pmN(w.xz*.3))*(1.-.15*ln)*(.9+.16*br),sh*(1.-st)); gl*=1.-sh; return o; }
`;
export const TERR_FULL = TERR_GLSL + CONT;
function bladeGeo() { const p = [], n = [], t = [], ix = [], r = new RNG(8), B = 6; for (let b = 0; b < B; b++) { const a = (b / B) * TAU + r.range(-0.35, 0.35), lx = Math.cos(a), lz = Math.sin(a), q = r.range(0.02, 0.26), ox = lx * q, oz = lz * q, h = r.range(0.34, 0.68), w = r.range(0.042, 0.075), bx = -lz, bz = lx, bend = r.range(0.14, 0.36), i0 = p.length / 3; for (const [v, k] of [[0, 0.55], [0.36, 1], [0.72, 0.72]]) { const y = v * h * (1 - 0.12 * v), o = v * v * bend; for (const s of [-1, 1]) { p.push(ox + lx * o + bx * w * k * s, y, oz + lz * o + bz * w * k * s); n.push(lx * 0.5 + bx * s * 0.35, 0.7, lz * 0.5 + bz * s * 0.35); t.push(v); } } p.push(ox + lx * bend, h * 0.88, oz + lz * bend); n.push(lx * 0.4, 0.9, lz * 0.4); t.push(1); ix.push(i0, i0 + 1, i0 + 2, i0 + 1, i0 + 3, i0 + 2, i0 + 2, i0 + 3, i0 + 4, i0 + 3, i0 + 5, i0 + 4, i0 + 4, i0 + 5, i0 + 6); } return bg(p, n, t, ix); }
// Flor de tres capas; en el sombreado se vuelve cempasúchil, margarita o tulipán
function flowerGeo() { const p = [], n = [], t = [], ix = []; const w = 0.024; for (const a of [0, 1.57]) { const x = Math.cos(a) * w, z = Math.sin(a) * w, i = p.length / 3; p.push(-x, 0, -z, x, 0, z, -x, 0.5, -z, x, 0.5, z); for (let q = 0; q < 4; q++) { n.push(z * 20, 0.8, -x * 20); t.push(0.1); } ix.push(i, i + 1, i + 2, i + 1, i + 3, i + 2); }
  for (let L = 0; L < 3; L++) { const m = 8 - L * 2, R = 1 - L * 0.28; for (let k = 0; k < m; k++) { const a = (k / m) * TAU + L * 0.4, h = Math.PI / m, i = p.length / 3, P = (q, rr, y, tt) => { p.push(Math.cos(a + q) * R * rr, y, Math.sin(a + q) * R * rr); n.push(Math.cos(a + q) * (0.25 + rr * 0.35), 0.85, Math.sin(a + q) * (0.25 + rr * 0.35)); t.push(1 + L + tt); }; P(0, 0.06, 0, 0); P(-h, 0.62, 0.3, 0.55); P(0, 0.66, 0.34, 0.5); P(h, 0.62, 0.3, 0.55); P(-h * 0.55, 0.95, 0.36, 0.9); P(h * 0.55, 0.95, 0.36, 0.9); ix.push(i, i + 2, i + 1, i, i + 3, i + 2, i + 1, i + 2, i + 4, i + 2, i + 5, i + 4, i + 2, i + 3, i + 5); } } return bg(p, n, t, ix); }
const bg = (p, n, t, ix) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('aT', new THREE.Float32BufferAttribute(t, 1)); g.setIndex(ix); return g; };
export { sculptMat };
