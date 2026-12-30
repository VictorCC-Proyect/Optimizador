// Gota: la última gota de pintura con vida. Acompaña, guía y opina de todo. Y los personajes del camino.
import * as THREE from 'three';
import { SdfModel } from '../../gfx/sdf.js';
import { eyeGeometry, mouthGeometry, eyeMaterial, mouthMaterial, paintMaterial } from '../../gfx/biped.js';
import { Quad } from '../../gfx/quad.js';
import { Character } from '../../gfx/character.js';
import { damp, dampAngle, clamp, Spring, rnd, hyp, wrapAngle } from '../../core/math.js';

const _a = new THREE.Vector3(), _b = new THREE.Vector3();
let geo = null;
export class Gota {
  constructor(g) {
    this.g = g; const m = new SdfModel({ h: 0.02, ao: 0.7 }); m.bone('hips', null, [0, 0, 0]); m.zone('c', { o: [0, 0, 0], axis: [0, 0, 1], up: [0, 1, 0], polar: true, group: 'c', clear: 0.55, paint: { pat: 'ondas', u: 6, v: 5, base: '#ff2d7e', base2: '#ff8a00', c1: '#ffd23f', c2: '#fff3c4', glow: 0.5, rough: 0.12 } }); m.on('hips', 'c', 0.12).ell([0, 0, 0], [0.3, 0.29, 0.28]).ell([0, -0.06, 0], [0.315, 0.25, 0.29]).chain([[0, 0.16, 0, 0.19], [0, 0.36, -0.03, 0.09], [0.0, 0.5, -0.09, 0.03]]); m.build(); const gg = (geo = { b: m.geometry(), e: eyeGeometry(m, { x: 0.115, y: 0.03, r: 0.085 }, 0), m: mouthGeometry(m, { y: -0.115, w: 0.08, h: 0.06 }) });
    const { skeleton, roots, by } = m.skeleton(); this.sk = skeleton; this.root = new THREE.Group(); this.pivot = new THREE.Group(); this.root.add(this.pivot); this.mat = paintMaterial(m.zones, { edge: '#5a0a3a', edgeW: 0.004, lacquer: 1, glow: 0.55, rim: '#ffd9a0', env: 1.3 }); this.mesh = new THREE.SkinnedMesh(gg.b, this.mat); this.mesh.add(roots[0]); this.mesh.bind(skeleton, new THREE.Matrix4()); this.mesh.castShadow = true; this.mesh.frustumCulled = false; this.eyeMat = eyeMaterial({ iris: '#ffd23f', iris2: '#ff6a00', lid: '#ff2d7e', size: 0.84, pupil: 0.46 }); this.mouthMat = mouthMaterial({ teeth: 0, ink: '#5a0a3a' }); this.pivot.add(this.mesh, new THREE.Mesh(gg.e, this.eyeMat), new THREE.Mesh(gg.m, this.mouthMat)); g.scene.add(this.root); void by;
    this.pos = this.root.position; this.vel = new THREE.Vector3(); this.yaw = 0; this.t = 0; this.sq = new Spring(1, 180, 9); this.mood = 'feliz'; this.mv = { b: 0, sq: 0, sl: 0, sm: 0.7 }; this.look = new THREE.Vector2(); this.lookT = new THREE.Vector2(); this.talk = 0; this.talkV = 0; this.blink = 0; this.blinkT = 2; this.once = null; this.u = 0; this.trail = g.fx.trail({ col: '#ffd23f', col2: '#ff2d7e', w: 0.11, n: 22, boost: 1.4, solid: 0.5 }); this.height = 0.75; this.mode = 'sigue'; this.name = 'Gota'; this.scale = 1; this.cols = ['#ff2d7e', '#ff8a00', '#ffd23f'];
  }
  setMood(m) { this.mood = m; return this; } squash(v = 1.4) { this.sq.v = v; this.sq.x = 0; }
  color(a, b, c) { const u = this.mat.userData.u; u.uZb.value[0].set(a); u.uZc.value[0].set(b); u.uZd.value[0].set(c); this.trail.setColor(c, a); this.eyeMat.userData.u.uLid.value.set(a); this.cols = [a, b, c]; }
  to(v, o = {}) { this.mode = 'punto'; this.dest = v.clone ? v.clone() : v; this.arr = o.r ?? 0.4; this.sp = o.sp ?? 7; return new Promise((r) => (this.done = r)); }
  follow() { this.mode = 'sigue'; this.done = null; }
  // En las escenas se pone del lado que no estorba a la cámara
  lado(a) {
    const g = this.g; if (!g.cine || !g.shotT) return (this.ld = 1); const H = g.hero, c = g.shotT.p2 && g.shotT.t / g.shotT.dur > 0.5 ? g.shotT.p2 : g.shotT.p, l = g.shotT.l, ev = (s) => { const x = H.pos.x - Math.cos(a) * 0.95 * s - Math.sin(a) * 0.55 - c.x, y = H.pos.y + 1.62 - c.y, z = H.pos.z + Math.sin(a) * 0.95 * s - Math.cos(a) * 0.55 - c.z, dx = l.x - c.x, dy = l.y - c.y, dz = l.z - c.z, L2 = dx * dx + dy * dy + dz * dz || 1, t = clamp((x * dx + y * dy + z * dz) / L2, 0, 1); return Math.min(1.4, hyp(x - dx * t, z - dz * t)) + Math.min(2.4, Math.hypot(x, y, z)) * 0.8; };
    const o = this.ld || 1; if (ev(-o) > ev(o) + 0.25) { this.ld = -o; this.pos.x = H.pos.x - Math.cos(a) * 0.95 * -o - Math.sin(a) * 0.55; this.pos.z = H.pos.z + Math.sin(a) * 0.95 * -o - Math.cos(a) * 0.55; } return this.ld || o;
  }
  update(dt) {
    const g = this.g, H = g.hero; this.t += dt; const t = this.t; if (this.mode === 'sigue') { const a = H.yaw, s = (H.form === 'ball' ? 0.2 : 1) * this.lado(a); _a.set(H.pos.x - Math.cos(a) * 0.95 * s - Math.sin(a) * 0.55, H.pos.y + (H.form === 'ball' ? 1.7 : 1.62) + Math.sin(t * 2.6) * 0.1, H.pos.z + Math.sin(a) * 0.95 * s - Math.cos(a) * 0.55); const d = _a.distanceTo(this.pos); if (d > 26) this.pos.copy(_a); const k = 1 - Math.exp(-(d > 4 ? 7 : 4.6) * dt); this.pos.lerp(_a, k); this.yaw = dampAngle(this.yaw, this.faceYaw ?? H.yaw, 6, dt); } else if (this.mode === 'punto') { _b.subVectors(this.dest, this.pos); const d = _b.length(), v = Math.min(this.sp, d * 4 + 0.6); if (d > this.arr) { this.pos.addScaledVector(_b.normalize(), Math.min(d, v * dt)); this.pos.y += Math.sin(t * 6) * 0.01; if (d > 1.5) this.yaw = dampAngle(this.yaw, Math.atan2(_b.x, _b.z), 8, dt); } else if (this.done) { const r = this.done; this.done = null; r(); } if (d <= Math.max(1.5, this.arr)) this.yaw = dampAngle(this.yaw, this.faceYaw ?? Math.atan2(H.pos.x - this.pos.x, H.pos.z - this.pos.z), 6, dt); } else if (this.mode === 'fijo') { this.pos.y = this.dest.y + Math.sin(t * 2.4) * 0.08; this.yaw = dampAngle(this.yaw, this.faceYaw ?? this.yaw, 6, dt); }
    const q = this.sq.step(dt), br = 1 + Math.sin(t * 5.2) * 0.035, y = q * br, w = 1 / Math.sqrt(Math.max(0.3, y)); this.pivot.scale.set(w * 1.05, y * 1.05, w * 1.05); this.root.scale.setScalar(this.scale); this.root.rotation.y = this.yaw; this.pivot.rotation.z = Math.sin(t * 2.1) * 0.08; this.lookT.set(Math.sin(t * 0.7) * 0.25, Math.sin(t * 0.9) * 0.12); Quad.prototype._face.call(this, dt, t); this.trail.push(_a.copy(this.pos)); if (Math.random() < dt * 2.2 && this.root.visible) g.fx.emit({ at: this.pos, n: 1, up: -0.6, g: 5, col: this.cols, sh: 'gota', size: 0.05, life: 0.7 });
  }
  dispose() { this.sk.dispose(); }
}
export const disposeGota = () => { geo = null; };

// Personajes con los que se puede hablar. gris = todavía sin color (estatua)
export class Npc {
  constructor(g, o) { this.g = g; this.o = o; this.id = o.id; this.name = o.name; this.color = o.color || '#ff9d1c'; this.voice = o.voice ?? 1; this.c = new Character(o.cfg, { matOpts: { ash: 1 } }); this.c.scale = o.scale ?? 1.12; this.pos = this.c.root.position; this.yaw = o.yaw ?? 0; this.c.yaw = this.yaw; const y = o.y ?? g.world.ground(o.x, o.z, 999); this.pos.set(o.x, y, o.z); g.scene.add(this.c.root); this.gris = !!o.gris; this.anim = o.anim || 'idle'; this.c.set(this.anim); this.lines = o.lines || []; this.li = 0; this.home = this.yaw; if (this.gris) { this.c.setPaint(0); this.c.setMood('susto'); this.gray(1); } else this.c.setMood(o.mood || 'feliz'); this.c.update(0.4); this.col = g.world.collide(o.x, o.z, 0.42, y - 1, y + 1.6); this.rad = 0.5; }
  gray(v) { if (this.c.eyeMat) this.c.eyeMat.userData.u.uGray.value = v; }
  get talk() { return this.c.talk; } set talk(v) { this.c.talk = v; } get height() { return this.c.height * this.c.scale; }
  setMood(m) { this.c.setMood(m); return this; } play(...a) { this.c.play(...a); return this; } set(a) { this.anim = a; this.c.set(a); return this; }
  wake(slow) { if (!this.gris) return; this.gris = false; const g = this.g; let k = 0; const f = () => { k = Math.min(1, k + (slow ? 0.03 : 0.07)); this.c.setPaint(k); this.gray(1 - k); if (k < 1) g.wait(0.035, f); }; f(); _a.copy(this.pos).y += 0.8; g.fx.splat(_a, [this.color, '#ffd23f', '#fff'], 20, 4).stars(_a, undefined, 10, 3); this.c.squash(1.3); this.c.setMood('feliz'); g.sfx('brote', { at: this.pos }); }
  freeze(fx) { this.gris = true; this.walk = null; this.c.setPaint(0); this.c.setMood('susto'); this.c.update(0.02); this.gray(1); this.c.squash(1.1); if (fx) { _a.copy(this.pos).y += 0.8; this.g.fx.emit({ at: _a, n: 26, r: 0.5, sp: 2.4, up: 1.6, col: ['#8f88a8', '#5d586b', '#d9d5e6'], sh: 'ceniza', size: 0.32, life: 1.3 }); } }
  move(x, z, yaw) { this.g.world.uncollide(this.col); const y = this.g.world.ground(x, z, 999); this.pos.set(x, y, z); if (yaw !== undefined) this.home = this.yaw = this.c.yaw = yaw; this.col = this.g.world.collide(x, z, 0.42, y - 1, y + 1.6); this.c.first = true; }
  walkTo(x, z, sp = 3) { this.g.world.uncollide(this.col); return new Promise((r) => { this.walk = { x, z, sp, r }; }); }
  hide() { this.c.root.visible = false; this.gone = true; this.g.world.uncollide(this.col); } show() { this.c.root.visible = true; this.gone = false; }
  update(dt) {
    if (this.gone) return; const H = this.g.hero, d = hyp(H.pos.x - this.pos.x, H.pos.z - this.pos.z); this.far = d; if (d > 95) { this.c.root.visible = false; return; } this.c.root.visible = true; if (this.gris) { this.c.root.rotation.y = this.yaw; return; }
    if (this.walk) { const w = this.walk, X = w.x - this.pos.x, Z = w.z - this.pos.z, q = hyp(X, Z); if (q < 0.25) { this.walk = null; this.c.speed = 0; this.c.set(this.anim); this.home = this.yaw; const y = this.pos.y; this.col = this.g.world.collide(this.pos.x, this.pos.z, 0.42, y - 1, y + 1.6); w.r(); } else { this.yaw = dampAngle(this.yaw, Math.atan2(X, Z), 8, dt); this.pos.x += (X / q) * w.sp * dt; this.pos.z += (Z / q) * w.sp * dt; this.pos.y = this.g.world.ground(this.pos.x, this.pos.z, this.pos.y + 1); this.c.set('auto'); this.c.speed = w.sp / 7; } } else { const face = this.face ?? (d < 7 && this.anim === 'idle' ? Math.atan2(H.pos.x - this.pos.x, H.pos.z - this.pos.z) : this.home); this.yaw = dampAngle(this.yaw, face, 5, dt); }
    if (d < 9) { const a = wrapAngle(Math.atan2(H.pos.x - this.pos.x, H.pos.z - this.pos.z) - this.yaw); this.c.lookT.set(clamp(a * 0.6, -0.5, 0.5), 0.05); } if (d < 60 || (this.k = !this.k)) { this.c.yaw = this.yaw; this.c.update(d < 60 ? dt : dt * 2); }
  }
}
export { damp, rnd };
