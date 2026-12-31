// La bajada sin fin recorre los ocho lugares: cada túnel es una puerta y adentro se funden el cielo, la luz, el suelo y la lava.
import * as THREE from 'three';
import { LUGARES } from './lugares.js';
import { LAVA, TIERRA, clamp, lerp } from './pista.js';
import { fmt } from '../../core/math.js';
const c = new THREE.Color(), v = new THREE.Vector3(), w = new THREE.Vector3(), mz = (o, a, b, t) => o.set(a).lerp(c.set(b), t), n = (a, b, d, t) => lerp(a ?? d, b ?? d, t);
export const ORDEN = ['crater', 'pueblo', 'campo', 'cueva', 'calzada', 'tormenta', 'nevero', 'corazon'];
export class Viaje {
  constructor(g) { this.g = g; this.i = 0; this.L = [{ s: -1e9, id: ORDEN[0] }]; this.t = 1; }
  get cosas() { const M = new Map(); for (const id of ORDEN) for (const q of LUGARES[id].cosas) M.has(q[0]) || M.set(q[0], q); return [...M.values()]; }
  // Qué lugar toca en el metro s
  id(s) { let r = this.L[0]; for (const q of this.L) if (q.s <= s) r = q; return r.id; }
  marca(s) { const id = ORDEN[++this.i % ORDEN.length]; this.L.push({ s, id }); if (this.L.length > 4) this.L.shift(); this.g.pista.bio = LUGARES[id]; return id; }
  va(id) { this.a = this.g.B; this.b = LUGARES[id]; this.t = 0; this.m = false; this.g.sfx('magia', { v: 0.4, p: 0.7 }); }
  tick(dt) {
    if (this.t >= 1) return; const g = this.g, a = this.a, b = this.b; this.t = Math.min(1, this.t + dt / 1.5); const t = this.t * this.t * (3 - 2 * this.t);
    if (!this.m && t > 0.5) { this.m = true; g.B = b; g.salpica = b.gota; g.j.est.forEach((q) => q.setColor(...(b.nieve ? ['#dff6ff', '#3a8aff'] : ['#ffcf6a', '#ff3a1f']))); TIERRA.u.uK.value = b.k; g.fondo.u.uK.value = b.k; g.fondo.root.visible = !b.cerrado; g.sky.mix(a.cielo, b.cielo, 1); g.env?.dispose(); g.env = g.sky.env(g.app.r); g.scene.environment = g.env.texture; }
    g.sky.mix(a.cielo, b.cielo, t); const U = g.sky.u; U.uMoon.value = n(a.luna, b.luna, 0, t); v.set(...a.dir).normalize().lerp(w.set(...b.dir).normalize(), t).normalize(); U.uSunDir.value.copy(v); g.sunOff.copy(v).multiplyScalar(60); mz(g.sun.color, a.sol[0], b.sol[0], t); g.sun.intensity = lerp(a.sol[1], b.sol[1], t); mz(g.hemi.color, a.fill[0], b.fill[0], t); mz(g.hemi.groundColor, a.fill[1], b.fill[1], t); g.hemi.intensity = lerp(a.fill[2], b.fill[2], t); g.scene.environmentIntensity = lerp(a.env, b.env, t); const F = g.scene.fog; mz(F.color, a.fog[0], b.fog[0], t); F.near = lerp(a.fog[1], b.fog[1], t); F.far = lerp(a.fog[2], b.fog[2], t);
    LAVA.u.uL.value.forEach((q, i) => mz(q, a.lava[i], b.lava[i], t)); LAVA.u.uM.value.forEach((q, i) => mz(q, a.pared[i], b.pared[i], t)); LAVA.u.uMg.value = n(a.brillo, b.brillo, 0.35, t); LAVA.u.uHie.value = n(a.nieve, b.nieve, 0, t); TIERRA.u.uP.value.forEach((q, i) => mz(q, a.piso[i], b.piso[i], t)); mz(TIERRA.u.uLu.value, a.luzL || '#ff5a1f', b.luzL || '#ff5a1f', t); g.fondo.u.uP.value.forEach((q, i) => mz(q, a.piso[i], b.piso[i], t)); mz(g.fondo.U.uNe.value, a.lejos || a.fog[0], b.lejos || b.fog[0], t);
  }
  llega() { const g = this.g; g.noLet = g.time + 1.4; g.ui.banner(this.b.n, `Metro ${fmt(Math.floor(g.metros() / 100) * 100)}`, { font: 'Shrikhand', dur: 1500, cls: 'vban' }); g.sfx('estrella', { v: 0.5 }); }
}
void clamp;
