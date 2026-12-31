// Cuerpos de trapo: física de muñeco (verlet) montada sobre el esqueleto. Se activa al volar y luego el personaje se vuelve a parar.
import * as THREE from 'three';
import { clamp, hyp, rnd } from '../../core/math.js';

const V3 = THREE.Vector3, Q4 = THREE.Quaternion, H = 1 / 120;
// Puntos: 0 pelvis 1 pecho 2 cuello 3 cabeza · 4-6 brazo izq. (hombro, codo, mano) 7-9 der. · 10-12 pierna izq. (cadera, rodilla, pie) 13-15 der.
export const PT = { pel: 0, pec: 1, cue: 2, cab: 3, maL: 6, maR: 9, roL: 11, piL: 12, roR: 14, piR: 15 };
const BN = ['hips', 'chest', 'head', null, 'armL', 'foreL', 'handL', 'armR', 'foreR', 'handR', 'legL', 'shinL', 'footL', 'legR', 'shinR', 'footR'], HU = ['hips', 'spine', 'chest', 'neck', 'head', 'armL', 'foreL', 'handL', 'armR', 'foreR', 'handR', 'legL', 'shinL', 'footL', 'legR', 'shinR', 'footR'];
const W = [0.3, 0.32, 0.6, 0.62, 0.6, 1, 1.15, 0.6, 1, 1.15, 0.55, 0.9, 1, 0.55, 0.9, 1];
const _a = new V3(), _b = new V3(), _c = new V3(), _d = new V3(), _x = new V3(), _y = new V3(), _z = new V3(), _m = new THREE.Matrix4(), _q = new Q4(), _p = new Q4(), DN = new V3(0, -1, 0);

export class Trapo {
  // mundo(i, P, Q, r, self): choca un punto con el ring
  constructor(ch, s, mundo) {
    this.ch = ch; this.s = s; this.mundo = mundo; const { B, hdY, chY, nkY } = ch.assets.b, h = B.hipY, L = B.armLen, sy = chY - 0.01, R = [[0, h + 0.03, 0], [0, h + B.torsoH * 0.72, 0], [0, nkY + 0.05, 0], [0, hdY, 0]]; for (const k of [1, -1]) R.push([k * B.shW, sy, 0], [k * B.shW, sy - L / 2, 0], [k * B.shW, sy - L, 0.01]); for (const k of [1, -1]) R.push([k * B.hipW, h, 0], [k * B.hipW * 1.05, h * 0.54, 0.012], [k * B.hipW * 1.05, 0.075, 0]);
    this.R = R.map((q) => q.map((v) => v * s)); this.hd = (hdY - nkY - 0.05) * s; this.hy = (h + 0.03) * s; this.r = [B.torsoR * 0.95, B.chestR, B.neck, B.headR * 0.92, B.armR * 1.3, B.armR, B.handR * 0.8, B.armR * 1.3, B.armR, B.handR * 0.8, B.legR * 1.1, B.legR, 0.075, B.legR * 1.1, B.legR, 0.075].map((v) => v * s); this.P = new Float64Array(48); this.Q = new Float64Array(48); this.on = false; this.mez = 0; this.L = []; this.M = []; this.imp = []; this.hold = null; this.tono = 0.5; this.t = 0;
    const l = (i, j, k = 1) => this.L.push([i, j, this._d0(i, j), k]), mn = (i, j, f) => this.M.push([i, j, this._d0(i, j) * f]); l(0, 1); l(1, 2); l(2, 3); l(4, 7); l(1, 4); l(1, 7); l(2, 4, 0.7); l(2, 7, 0.7); l(0, 10); l(0, 13); l(10, 13); l(1, 10, 0.5); l(1, 13, 0.5); l(4, 10, 0.35); l(7, 13, 0.35); l(4, 13, 0.25); l(7, 10, 0.25); l(3, 4, 0.3); l(3, 7, 0.3); l(4, 5); l(5, 6); l(7, 8); l(8, 9); l(10, 11); l(11, 12); l(13, 14); l(14, 15); mn(4, 6, 0.4); mn(7, 9, 0.4); mn(10, 12, 0.45); mn(13, 15, 0.45); mn(11, 14, 0.7); mn(12, 15, 0.6); mn(3, 0, 0.72); mn(6, 1, 0.5); mn(9, 1, 0.5); mn(12, 1, 0.45); mn(15, 1, 0.45); this.sv = {};
  }
  _d0(i, j) { const a = this.R[i], b = this.R[j]; return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]); }
  get(i, o = _a) { const k = i * 3; return o.set(this.P[k], this.P[k + 1], this.P[k + 2]); }
  vel(i, o = _b) { const k = i * 3; return o.set(this.P[k] - this.Q[k], this.P[k + 1] - this.Q[k + 1], this.P[k + 2] - this.Q[k + 2]).divideScalar(H); }
  // Pasa de animado a muñeco, con una velocidad inicial
  activa(v = null, giro = 0) {
    const { ch, P, Q } = this; if (!this.on) { ch.root.updateMatrixWorld(true); for (let i = 0; i < 16; i++) { if (BN[i]) ch.by[BN[i]].getWorldPosition(_a); else ch.by.head.localToWorld(_a.set(0, this.hd / this.s, 0)); P[i * 3] = _a.x; P[i * 3 + 1] = _a.y; P[i * 3 + 2] = _a.z; Q.set(P.subarray(i * 3, i * 3 + 3), i * 3); } this.on = true; this.mez = 0; }
    if (v) this.empuja(v, giro); return this;
  }
  // Suma velocidad a todo el cuerpo; giro = voltereta alrededor del centro
  empuja(v, giro = 0, eje = null) { const { P, Q } = this, cx = P[0], cy = P[1]; for (let i = 0; i < 16; i++) { const k = i * 3; Q[k] -= v.x * H; Q[k + 1] -= v.y * H; Q[k + 2] -= v.z * H; if (giro) { const dy = P[k + 1] - cy, dx = P[k] - cx; if (eje === 'z') { Q[k + 2] -= giro * dy * H; } else { Q[k] -= giro * dy * H; Q[k + 1] += giro * dx * H; } } } }
  toca(i, v) { const k = i * 3; this.Q[k] -= v.x * H; this.Q[k + 1] -= v.y * H; this.Q[k + 2] -= v.z * H; }
  paso(dt) {
    const { P, Q, L, M } = this; this.ac = Math.min((this.ac || 0) + dt, 0.05); this.imp.length = 0; while (this.ac >= H) {
      this.ac -= H; this.t += H; const fl = this.patalea || 0; for (let i = 0; i < 16; i++) { const k = i * 3; for (let a = 0; a < 3; a++) { const x = P[k + a], v = (x - Q[k + a]) * 0.9985; Q[k + a] = x; P[k + a] = x + v; } P[k + 1] -= 11.5 * H * H; if (fl && (i === 6 || i === 9 || i === 12 || i === 15)) { P[k] += Math.sin(this.t * 21 + i * 2) * fl * H * H; P[k + 1] += Math.cos(this.t * 17 + i * 3) * fl * H * H; P[k + 2] += Math.sin(this.t * 19 + i) * fl * H * H; } }
      for (let q = 0; q < 7; q++) {
        if (this.hold) for (const h of this.hold) { const k = h.i * 3, f = h.k ?? 0.5; P[k] += (h.x - P[k]) * f; P[k + 1] += (h.y - P[k + 1]) * f; P[k + 2] += (h.z - P[k + 2]) * f; }
        for (const c of L) { const i = c[0] * 3, j = c[1] * 3; let dx = P[j] - P[i], dy = P[j + 1] - P[i + 1], dz = P[j + 2] - P[i + 2]; const d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6, wa = W[c[0]], wb = W[c[1]], e = ((d - c[2]) / d / (wa + wb)) * c[3]; dx *= e; dy *= e; dz *= e; P[i] += dx * wa; P[i + 1] += dy * wa; P[i + 2] += dz * wa; P[j] -= dx * wb; P[j + 1] -= dy * wb; P[j + 2] -= dz * wb; }
        for (const c of M) { const i = c[0] * 3, j = c[1] * 3; let dx = P[j] - P[i], dy = P[j + 1] - P[i + 1], dz = P[j + 2] - P[i + 2]; const d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6; if (d >= c[2]) continue; const e = ((d - c[2]) / d) * 0.5; dx *= e; dy *= e; dz *= e; P[i] += dx; P[i + 1] += dy; P[i + 2] += dz; P[j] -= dx; P[j + 1] -= dy; P[j + 2] -= dz; }
        if (q === 3 || q === 6) for (let i = 0; i < 16; i++) this.mundo(i, P, Q, this.r[i], this, q === 6);
      }
    }
  }
  choque(i, v, t) { this.imp.push([i, v, t, this.P[i * 3], this.P[i * 3 + 1], this.P[i * 3 + 2]]); }
  _b(q, u, x) { _y.copy(u).normalize(); _z.crossVectors(x, _y); if (_z.lengthSq() < 1e-6) _z.set(0, 0, 1); _z.normalize(); _x.crossVectors(_y, _z); return q.setFromRotationMatrix(_m.makeBasis(_x, _y, _z)); }
  _df(o, i, j) { const P = this.P; return o.set(P[j * 3] - P[i * 3], P[j * 3 + 1] - P[i * 3 + 1], P[j * 3 + 2] - P[i * 3 + 2]); }
  // Orienta un hueso para que apunte de i a j
  _lim(by, n, pq, i, j) { _d.copy(DN).applyQuaternion(pq); this._df(_c, i, j).normalize(); const q = (this['w' + n] ||= new Q4()); q.setFromUnitVectors(_d, _c).multiply(pq); by[n].quaternion.copy(_p.copy(pq).invert()).multiply(q); return q; }
  aplica() {
    const { ch, P } = this, by = ch.by, q = (this.wq ||= [0, 1, 2, 3, 4].map(() => new Q4())); ch.root.position.set(P[0], P[1] - this.hy, P[2]); ch.root.rotation.set(0, 0, 0); ch.pivot.rotation.set(0, 0, 0); ch.pivot.scale.set(1, 1, 1); ch.yaw = 0; by.hips.position.copy(by.hips.userData.rest);
    this._b(q[0], this._df(_a, 0, 1), this._df(_b, 13, 10)); this._b(q[2], this._df(_a, 1, 2), this._df(_b, 7, 4)); q[1].copy(q[0]).slerp(q[2], 0.5); this._b(q[4], this._df(_a, 2, 3), this._df(_b, 7, 4)); q[3].copy(q[2]).slerp(q[4], 0.5); ['hips', 'spine', 'chest', 'neck', 'head'].forEach((n, i) => { by[n].quaternion.copy(q[i]); if (i) by[n].quaternion.premultiply(_p.copy(q[i - 1]).invert()); });
    for (const [d, a, b, c] of [['L', 4, 5, 6], ['R', 7, 8, 9]]) { this._lim(by, 'fore' + d, this._lim(by, 'arm' + d, q[2], a, b), b, c); by['hand' + d].quaternion.identity(); } for (const [d, a, b, c] of [['L', 10, 11, 12], ['R', 13, 14, 15]]) { this._lim(by, 'shin' + d, this._lim(by, 'leg' + d, q[0], a, b), b, c); by['foot' + d].quaternion.setFromEuler(new THREE.Euler(0.4, 0, 0)); }
  }
  // Deja de ser muñeco: guarda la postura y se mezcla con la animación
  suelta(dur = 0.45) { if (!this.on) return; const by = this.ch.by; for (const n of HU) (this.sv[n] ||= new Q4()).copy(by[n].quaternion); (this.sp ||= new V3()).set(this.P[0], this.P[1], this.P[2]); this.on = false; this.hold = null; this.patalea = 0; this.mez = 1; this.md = dur; }
  mezcla(dt) {
    if (this.mez <= 0) return; this.mez = Math.max(0, this.mez - dt / this.md); const m = this.mez, e = m * m * (3 - 2 * m), ch = this.ch, by = ch.by; _q.setFromAxisAngle(_y.set(0, 1, 0), -ch.yaw); for (const n of HU) { _p.copy(this.sv[n]); if (n === 'hips') _p.premultiply(_q); by[n].quaternion.slerp(_p, e); }
    _a.copy(this.sp).sub(ch.root.position).applyQuaternion(_q).divideScalar(this.s); by.hips.position.lerp(_a, e);
  }
  // ¿Boca arriba o boca abajo? y hacia dónde apunta la cabeza
  get cara() { this._b(_q, this._df(_a, 1, 2), this._df(_b, 7, 4)); _c.set(0, 0, 1).applyQuaternion(_q); return _c.y; }
  get rap() { const v = this.vel(0, _b); return v.length(); }
  get quieto() { let m = 0; for (const i of [0, 1, 3]) m = Math.max(m, this.vel(i, _b).length()); return m < 0.6; }
}
// Brazo elástico: la mano llega al punto aunque quede lejos (son de trapo)
const _s = new V3(), _w = new Q4(), _u = new Q4(), RX = new V3(1, 0, 0);
export function estira(ch, d, x, y, z, s) {
  const by = ch.by, a = by['arm' + d], f = by['fore' + d], h = by['hand' + d]; a.getWorldPosition(_s); by.chest.getWorldQuaternion(_w); _c.set(x, y, z).sub(_s); const D = _c.length() || 1e-3, L = ch.assets.b.B.armLen * s, r = D / L; _c.divideScalar(D); _d.copy(DN).applyQuaternion(_w); _u.setFromUnitVectors(_d, _c).multiply(_w); a.quaternion.copy(_w).invert().multiply(_u);
  if (r < 0.98) { const g = Math.acos(clamp(r, 0.2, 1)); a.quaternion.multiply(_u.setFromAxisAngle(RX, g)); f.quaternion.setFromAxisAngle(RX, -2 * g); a.scale.y = h.scale.y = 1; } else { a.scale.y = r; f.quaternion.identity(); h.scale.y = 1 / r; } h.quaternion.identity();
}
export const encoge = (ch) => { for (const d of ['L', 'R']) { ch.by['arm' + d].scale.y = 1; ch.by['hand' + d].scale.y = 1; } };
void hyp; void rnd;
