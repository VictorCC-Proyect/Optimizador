// El cartero surfista: física sobre la lava, brincos, trucos en el aire, rieles y turbo.
import * as THREE from 'three';
import { marco, S, C, PI, V3, clamp, lerp, smooth } from './pista.js';
import { damp, ease, rnd } from '../../core/math.js';
import { TABLAS, MODELO_TABLA } from './cosas.js';
import { single } from '../../gfx/sculpt.js';
import { haptic } from '../../core/native.js';
const G = 26, TAU = PI * 2, X = new V3(1, 0, 0), Yv = new V3(0, 1, 0);
export const TRUCOS = { left: ['Rehilete', Yv, 1], right: ['Trompo', Yv, -1], up: ['Machincuepa', X, 1], down: ['Maroma', X, -1] };
const _x = new V3(), _y = new V3(), _z = new V3(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _a = new V3(), _b = new V3(), F = marco();
export class Jinete {
  constructor(g, hero, tabla = 'obsidiana') {
    this.g = g; this.hero = hero; const T = (this.T = TABLAS[tabla] || TABLAS.obsidiana); this.nodo = new THREE.Group(); this.eje = new THREE.Group(); this.cu = new THREE.Group(); g.scene.add(this.nodo); this.nodo.add(this.eje); this.eje.add(this.cu); this.eje.position.y = 0.85; this.cu.position.y = -0.85;
    this.cu.add(hero.root); hero.root.position.set(0, 0.13, 0); hero.scale = 1.12; hero.set('surf'); const q = MODELO_TABLA[tabla](); this.tab = single(q); this.tab.scale.setScalar(1.22); this.tab.position.y = 0.02; this.cu.add(this.tab); this.tq = tabla;
    this.kv = 0.9 + T.v * 0.034; this.kg = 0.8 + T.g * 0.07; this.ka = 0.91 + T.a * 0.03; this.base = 28; this.est = [];
    this.s = 20; this.x = this.vx = this.h = 0; this.X = this.Y = this.vX = this.vY = 0; this.aire = false; this.v = 0; this.dir = 0; this.dirY = 0; this.fuego = 0; this.turbo = 0; this.inv = 0; this.tr = null; this.cola = []; this.aer = []; this.ta = 0; this.gr = 0; this.agarra = false; this.riel = null; this.alza = 0; this.ramp = null; this.caido = 0; this.modo = 'tabla'; this.N = new V3(0, 1, 0); this.Fw = new V3(0, 0, 1); this.P = new V3(); this.lean = 0; this.quieto = true; this.vis = 0; this.pie = new V3(); this.f = marco(); this.lt = 0; this.sal = 0;
    const fx = g.fx; this.est = [-1, 1].map(() => fx.trail({ n: 15, w: 0.17, col: '#ffcf6a', col2: '#ff3a1f', boost: 0.95, solid: 0.35, taper: true })); this.fue = fx.trail({ n: 16, w: 0.95, col: '#ffb01f', col2: '#ff2d5e', boost: 0.8, solid: 0.15, taper: true });
    const mk = new THREE.Mesh(new THREE.RingGeometry(0.62, 0.82, 28).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ color: '#fff3c4', transparent: true, opacity: 0, depthWrite: false, fog: false, toneMapped: false })); mk.renderOrder = 9; mk.frustumCulled = false; g.scene.add(mk); this.marca = mk;
  }
  cambiaTabla(k) { const T = (this.T = TABLAS[k]); this.tq = k; this.kv = 0.9 + T.v * 0.034; this.kg = 0.8 + T.g * 0.07; this.ka = 0.91 + T.a * 0.03; const q = MODELO_TABLA[k](), v = this.tab; this.tab = single(q); this.tab.scale.copy(v.scale); this.tab.position.copy(v.position); this.cu.add(this.tab); v.removeFromParent(); v.geometry.dispose(); v.material.dispose(); }
  // Al aire: pasa de la superficie al plano del corte
  _al(vn, ex = 0) { const f = this.f, a = this.x / f.r, sa = S(a), ca = C(a), r = f.r - this.h; this.X = sa * r; this.Y = f.r - ca * r; this.vX = this.vx * ca - vn * sa + ex; this.vY = this.vx * sa + vn * ca; this.aire = true; this.ta = 0; this.aer = []; this.gr = 0; this.riel = null; this.hero.squash(1.3); }
  salta(k = 1, o = {}) {
    if (this.quieto || this.caido > 0) return false; if (this.modo === 'monta') return this.g.piruetaMonta?.(); if (this.aire && !this.riel) { if (this.ta < 0.12 || this.coy > 0) return false; this.buf = 0.14; return false; }
    const v = (12.6 * this.ka + this.v * 0.02) * k; this._al(v, this.riel ? this.dir * 7 : 0); this.sfxSalto(o); return true;
  }
  sfxSalto() { const g = this.g; g.sfx('salto2', { v: 0.55 }); g.sfx('aire', { v: 0.25 }); g.fx.sparks(this.P, ['#ffd23f', '#ff6a1a'], 10, 7, 0.11); haptic('light'); g.salto?.(); }
  truco(d) { if (!this.aire || this.caido > 0 || this.modo === 'monta') return false; if (this.tr) { if (this.cola.length < 1) this.cola.push(d); return true; } this._tr(d); return true; }
  _tr(d) { const [n, ax, s] = TRUCOS[d]; this.tr = { d, n, ax, s, t: 0, T: 0.5 / this.kg }; this.gr = 0; this.g.sfx('aire2', { v: 0.45, p: 0.95 + this.aer.length * 0.08 }); if (this.tq === 'guitarra') this.g.sfx('cuerda', { v: 0.6, p: [1, 1.19, 1.33, 1.5, 1.78][this.aer.length % 5] }); haptic('light'); }
  prende() { if (this.fuego < 1 || this.turbo > 0 || this.quieto || this.caido > 0) return false; this.fuego = 0; this.turbo = 3.1; this.g.sfx('fuego', { v: 0.8 }); this.g.sfx('arranque', { v: 0.7 }); this.g.post.burst(0.25, [1, 0.6, 0.2]); this.g.shake(0.3); haptic('heavy'); this.g.turbo?.(); return true; }
  // Tropezón. fuerte = quita un corazón; si no, solo la cadena
  cae(fuerte, dir = 0) { if (fuerte && (this.inv > 0 || this.turbo > 0)) return false; this.v *= fuerte ? 0.42 : 0.62; this.inv = Math.max(this.inv, fuerte ? 2.1 : 0.5); this.caido = fuerte ? 0.62 : 0.5; this.cg = 0; this.tr = null; this.cola = []; this.riel = null; this.vx = dir * 8; if (this.aire) { this.vY = Math.min(this.vY, 2); } else if (fuerte) this._al(7, dir * 4); this.hero.play('hurt', 0.55).setMood('susto'); this.hero.hitFlash(1); this.g.wait(1, () => this.hero.setMood('normal')); return true; }
  update(dt) {
    const g = this.g, P = g.pista, hero = this.hero; this.inv -= dt; this.turbo = Math.max(0, this.turbo - dt); this.caido -= dt; this.sal -= dt; this.buf = (this.buf || 0) - dt; const tb = this.turbo > 0 ? 1 : 0;
    const obj = this.quieto ? 0 : this.base * this.kv * (1 + tb * 0.5) * (this.caido > 0 ? 0.55 : 1) * (this.vk ?? 1); this.v = damp(this.v, obj, this.quieto ? 1.5 : obj > this.v ? (tb ? 3.4 : 1.5) : 0.9, dt); this.s += this.v * dt; const f = P.at(this.s, this.f), v2 = this.v * this.v;
    if (this.modo === 'monta') return this._monta(dt, f);
    const tx = clamp(this.dir, -1, 1) * 17.5 * (0.82 + 0.18 * this.kg) * (this.caido > 0 ? 0.3 : 1);
    if (this.riel) this._riel(dt, f);
    else if (!this.aire) {
      const a = this.x / f.r, tub = f.A > 3; let ax = (tx - this.vx) * 7.5 - G * S(a) * (tub ? 0.3 : 0.62) * f.pipa; ax -= v2 * f.kh * 0.32 * (1 - f.pipa); this.vx += ax * dt; this.x += this.vx * dt; const L = f.r * f.A - (f.pipa > 0.5 ? 0.35 : 0.9);
      if (tub) { const w = TAU * f.r; if (this.x > w / 2) this.x -= w; if (this.x < -w / 2) this.x += w; } else if (Math.abs(this.x) > L) { const sg = Math.sign(this.x); if (f.pipa > 0.6 && this.vx * sg > 6.5) { this.x = sg * L; const u = Math.abs(this.vx); this._al(0); this.vX = -sg * 1.5; this.vY = Math.min(19, u * 0.55 + 7.5) * this.ka; this.sfxSalto(); g.cresta?.(); } else { this.x = sg * L; if (this.vx * sg > 5) { this.vx *= -0.35; g.orilla?.(sg); } else this.vx = Math.min(0, this.vx * sg) * sg; } }
      // La ola se cae más rápido que tú: despegas
      if (!this.aire && !this.ramp && this.v > 14 && v2 * f.kv > G * 1.12 && !tub) { this._al(Math.min(5.5, 1.5 + v2 * f.kv * 0.035)); g.sfx('aire', { v: 0.4 }); }
      if (!this.aire && this.buf > 0) { this.buf = 0; this.salta(); }
    }
    if (this.aire) {
      this.ta += dt; const tub = f.A > 3, ge = G - clamp(v2 * f.kv, -30, 46) * (tub ? 0 : 1); this.vY -= ge * dt; this.vX = damp(this.vX, tx * 0.82, 3.2, dt); this.X += this.vX * dt; this.Y += this.vY * dt; const r = f.r, lx = r * S(Math.min(f.A, PI / 2)); if (!tub) this.X = clamp(this.X, -lx + 0.5, lx - 0.5);
      const dx = this.X, dy = r - this.Y, di = Math.hypot(dx, dy); this.x = Math.atan2(dx, dy) * r; this.h = r - di; if (!tub && dy <= 0) { this.h = this.Y; this.x = (dx / lx) * r * f.A; }
      if (this.h <= 0 && this.ta > 0.06) { const a = this.x / r, sa = S(a), ca = C(a), imp = -(this.vY * ca - this.vX * sa); this.h = 0; this.vx = this.vX * ca + this.vY * sa; if (f.pipa > 0.6) this.vx = clamp(this.vx, -15, 15); this.aire = false; this._aterriza(imp); }
    } else this.h = damp(this.h, this.alza, this.alza ? 40 : 14, dt);
    this._trucos(dt); this._pose(dt, f, tb);
  }
  _trucos(dt) {
    const g = this.g; if (this.tr) { const t = this.tr; t.t += dt; if (t.t >= t.T) { this.aer.push(t.d); g.hizo?.(t.n, this.aer); this.tr = null; if (this.cola.length && this.aire) this._tr(this.cola.shift()); else this.cola = []; } }
    if (this.aire && this.agarra && !this.tr && this.ta > 0.15 && this.h > 0.8) { this.gr += dt; if (this.gr > 0.22 && !this.aer.includes('hold')) { this.aer.push('hold'); g.hizo?.('Agarrón de huarache', this.aer); } if (this.gr > 0.22) g.puntos?.(dt * 90, 1); } else this.gr = Math.max(0, this.gr - dt * 4);
  }
  _aterriza(imp) {
    const g = this.g, t = this.tr, mal = t && t.t / t.T < 0.52; if (t && !mal) { this.aer.push(t.d); g.hizo?.(t.n, this.aer); } this.tr = null; this.cola = []; this.riel = null; this.hero.squash(clamp(1 - imp * 0.02, 0.62, 0.95)); this.sal = 0.2; const f = clamp(imp / 16);
    g.fx.splat(this.P, g.salpica || ['#ffd23f', '#ff6a1a', '#fff0a8'], Math.round(10 + f * 26), 5 + f * 5, 0.1); g.sfx('caer', { v: 0.3 + f * 0.5 }); if (f > 0.35) { g.fx.ring(this.P, '#ffb01f', 2 + f * 2.5, 0.4, { w: 0.35 }); g.shake(0.1 + f * 0.16); } haptic(f > 0.5 ? 'medium' : 'light'); if (mal && this.caido <= 0) { this.cae(false); g.zape?.(); } else g.aterrizo?.(this.aer, this.ta, f); this.aer = [];
  }
  monta(r) { this.riel = r; this.aire = true; this.vY = this.vX = 0; this.ta = 0.2; if (this.tr && this.tr.t / this.tr.T > 0.4) { this.aer.push(this.tr.d); this.g.hizo?.(this.tr.n, this.aer); } this.tr = null; this.cola = []; this.g.enRiel?.(r); }
  _riel(dt, f) { const r = this.riel, k = this.s, g = this.g; if (k > r.s1) { this.x = r.x(r.s1); this.h = r.h(r.s1); this.riel = null; const a = this.x / f.r, q = f.r - this.h; this.X = S(a) * q; this.Y = f.r - C(a) * q; this.vX = 0; this.vY = 8.5; this.ta = 0; this.aire = true; g.sfx('salto2', { v: 0.5 }); return; } this.x = damp(this.x, r.x(k), 22, dt); this.h = damp(this.h, r.h(k) + 0.2, 26, dt); const a = this.x / f.r, q = f.r - this.h; this.X = S(a) * q; this.Y = f.r - C(a) * q; this.vx = 0; this.lt -= dt; if (this.lt <= 0) { this.lt = 0.05; g.fx.emit({ at: this.P, n: 3, r: 0.15, v: { x: -this.Fw.x * 6, y: 3, z: -this.Fw.z * 6 }, sp: 3, g: 14, life: 0.45, size: 0.22, col: ['#fff0a8', '#ffb01f', '#8ff0ff'], sh: 'chispa', boost: 2 }); } g.puntos?.(dt * 60, 1); }
  _monta(dt, f) { const tx = clamp(this.dir, -1, 1) * 13, ty = clamp(this.dirY, -1, 1) * 9; this.vx = damp(this.vx, tx, 4.5, dt); this.vY = damp(this.vY, ty, 4.5, dt); this.x = clamp(this.x + this.vx * dt, -9, 9); this.h = clamp(this.h + this.vY * dt, 1.6, 12); if (Math.abs(this.x) > 8.9) this.vx = 0; this.aire = true; this.X = this.x; this.Y = this.h; this._pose(dt, f, this.turbo > 0 ? 1 : 0); }
  _pose(dt, f, tb) {
    const hero = this.hero, g = this.g, mo = this.modo === 'monta', a = this.x / f.r, sa = S(a), ca = C(a), r = f.r - this.h; this.px = sa * r; this.py = f.r - ca * r; this.P.copy(f.p).addScaledVector(f.R, sa * r).addScaledVector(f.U, f.r - ca * r);
    const k = this.aire && !this.riel ? 0.45 * (1 - f.pipa * 0.3) : 1; _y.copy(f.U).multiplyScalar(1 - k + k * ca).addScaledVector(f.R, -sa * k).normalize(); this.N.lerp(_y, 1 - Math.exp(-dt * (this.aire ? 7 : 20))).normalize(); const v = Math.max(8, this.v), vl = this.aire ? this.vX : this.vx, vu = this.aire && !this.riel ? this.vY * 0.42 : this.ramp ? this.v * 0.34 : 0;
    _z.copy(f.T).multiplyScalar(v).addScaledVector(f.R, vl * ca * 0.8).addScaledVector(f.U, (this.aire ? 0 : vl * sa) + vu).normalize(); this.Fw.lerp(_z, 1 - Math.exp(-dt * 16)).normalize(); _z.copy(this.Fw).addScaledVector(this.N, -this.Fw.dot(this.N)).normalize(); _x.crossVectors(this.N, _z); _m.makeBasis(_x, this.N, _z); this.nodo.quaternion.setFromRotationMatrix(_m); this.nodo.position.copy(this.P);
    this.lean = damp(this.lean, this.aire ? this.dir * 0.4 : this.dir * 0.75 + this.vx * 0.012, 9, dt); this.eje.quaternion.setFromAxisAngle(_a.set(0, 0, 1), this.lean * 0.42); if (this.tr) { const t = this.tr, u = clamp(t.t / t.T), e = lerp(u, ease.io2(u), 0.5); this.eje.quaternion.multiply(_q.setFromAxisAngle(t.ax, e * TAU * t.s)); } if (this.caido > 0) { this.cg += dt; this.eje.quaternion.multiply(_q.setFromAxisAngle(Yv, S(Math.min(1, this.cg / 0.5) * PI) * 1.1)); }
    hero.lean = this.lean; const gr = clamp(this.gr * 6); hero.crouch = damp(hero.crouch || 0, gr ? 1.5 : this.tr ? 1.2 : this.aire ? 0.15 : 0.35 + tb * 0.5 + (this.sal > 0 ? 0.8 : 0), 12, dt); this.gk = gr; hero.vy = 0; hero.speed = 0; const vi = this.inv > 0 && !(this.turbo > 0) && this.inv < 2 ? S(g.time * 34) > -0.2 : true; this.cu.visible = vi; hero.update(dt);
    // Estelas, salpicaduras y marca de dónde vas a caer
    const suelo = !this.aire && this.v > 6; this.est.forEach((t, i) => { const s = i ? 1 : -1; t.on = suelo; t.push(_a.copy(this.P).addScaledVector(_x, s * 0.34).addScaledVector(this.N, 0.1).addScaledVector(_z, -0.8), clamp(this.v / 26), _x); }); this.fue.on = tb > 0; this.fue.push(_a.copy(this.P).addScaledVector(this.N, 0.8).addScaledVector(_z, -0.5), 1);
    this.vis -= dt; if (suelo && this.vis <= 0) { this.vis = 0.028; const u = Math.abs(this.lean), sd = -Math.sign(this.lean || 1); g.fx.emit({ at: _a.copy(this.P).addScaledVector(_z, -0.7).addScaledVector(_x, -sd * 0.3), n: 3 + (u > 0.35 ? 6 : 0) + tb * 3, r: 0.25, v: { x: _x.x * sd * -u * 7 - _z.x * 2 + f.T.x * this.v * 0.35, y: 3.2 + u * 3, z: _x.z * sd * -u * 7 - _z.z * 2 + f.T.z * this.v * 0.35 }, sp: 2.4, g: 15, life: 0.5, size: 0.075 + u * 0.05, end: 0.3, col: g.salpica || ['#ff6a1a', '#ffd23f', '#ff2d3e', '#fff0a8'], sh: rnd() < 0.55 ? 'gota' : 'chispa', boost: 1.7 }); } if (tb && g.time % 0.05 < dt) g.fx.emit({ at: _a.copy(this.P).addScaledVector(this.N, 0.7), n: 4, r: 0.5, v: { x: f.T.x * this.v * 0.6, y: 1.5, z: f.T.z * this.v * 0.6 }, sp: 2, g: -3, life: 0.4, size: 0.34, end: 0.1, col: ['#ffd23f', '#ff6a1a', '#ff2d5e'], sh: 'luz', boost: 1.1 });
    const mk = this.marca, al = this.aire && !mo && this.h > 0.9 && !this.riel ? clamp(1 - this.h / 16) * 0.75 : 0; mk.material.opacity = damp(mk.material.opacity, al, 14, dt); mk.visible = mk.material.opacity > 0.02; if (mk.visible) { g.pista.en(this.s, this.x, 0.14, mk.position, _b); mk.quaternion.setFromUnitVectors(Yv, _b); mk.scale.setScalar(1 + this.h * 0.1); }
  }
  // Pose de agarre: una mano a la tabla (se aplica encima de surf)
  static agarre(P, t, ch, j) { const k = j.gk || 0; if (!k) return; const L = (n, x, y, z) => { const i = ch.idx[n] * 3; if (i >= 0) { ch.tgt[i] = lerp(ch.tgt[i], x, k); ch.tgt[i + 1] = lerp(ch.tgt[i + 1], y, k); ch.tgt[i + 2] = lerp(ch.tgt[i + 2], z, k); } }; L('armR', 0.9, 0, -0.35); L('foreR', -0.1, 0, 0); L('armL', -0.4, 0, 2.4); L('spine', 0.6, 0.3, 0); }
}
export { smooth };
