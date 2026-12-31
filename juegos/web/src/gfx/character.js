// Personaje animado: une el cuerpo esculpido, la cara y las animaciones (todas calculadas, sin archivos).
import * as THREE from 'three';
import { bipedAssets, eyeMaterial, mouthMaterial, paintMaterial } from './biped.js';
import { clamp, lerp, damp, dampAngle, smooth, Spring, TAU, wrapAngle, ease, rnd } from '../core/math.js';

const S = Math.sin, C = Math.cos, PI = Math.PI;

// ————— Posturas —————  P(hueso, x, y, z)   s=+1 izquierda
const sides = [[1, 'L'], [-1, 'R']];
export const ANIMS = {
  idle(P, t, c) {
    const b = S(t * 2.1), w = S(t * 0.9);
    P.root(0, 0.006 * b, 0); P('hips', 0, w * 0.03, w * 0.02); P('spine', 0.03 + b * 0.012, 0, -w * 0.02); P('chest', -0.03 + b * 0.02, 0, 0); P('head', 0.02 + b * 0.012, S(t * 0.6) * 0.12, w * 0.03);
    for (const [s, d] of sides) { P('arm' + d, 0.05 + b * 0.02, 0, s * (0.24 + b * 0.02)); P('fore' + d, -0.35, 0, 0); P('hand' + d, 0, 0, -s * 0.1); P('leg' + d, 0, 0, s * 0.05); }
  },
  run(P, t, c) {
    const ph = c.phase, k = clamp(c.gait, 0, 1.6), a = 0.5 + 0.5 * k;
    P.root(0, Math.abs(S(ph + 0.5)) * (0.02 + 0.055 * k) - 0.015 * k, 0); P('hips', 0.04 * k, S(ph) * 0.16 * a, C(ph) * 0.05); P('spine', 0.06 + 0.16 * k, -S(ph) * 0.12, 0); P('chest', 0.04 * k, -S(ph) * 0.22 * a, 0); P('head', -0.06 - 0.14 * k, S(ph) * 0.12, -C(ph) * 0.03);
    for (const [s, d] of sides) {
      const p = ph + (s > 0 ? 0 : PI), f = S(p), sw = Math.max(0, C(p));
      P('leg' + d, -f * (0.5 + 0.5 * k) - 0.1 * k, 0, s * 0.03); P('shin' + d, 0.12 + sw ** 1.2 * (0.7 + 0.95 * k) + Math.max(0, -f) * 0.35 * k, 0, 0); P('foot' + d, 0.25 * -f - sw * 0.2, 0, 0);
      P('arm' + d, f * (0.55 + 0.5 * k), 0, s * (0.2 + 0.1 * k)); P('fore' + d, -(0.45 + 0.95 * k) + f * 0.25, 0, 0); P('hand' + d, 0, 0, 0);
    }
  },
  jump(P, t, c) {
    const u = clamp(c.vy / 8, -1, 1), up = Math.max(0, u), dn = Math.max(0, -u);
    P('hips', 0.05, 0, 0); P('spine', 0.12 * up - 0.05 * dn, 0, 0); P('chest', -0.1 * up, 0, 0); P('head', -0.18 * up + 0.22 * dn, 0, 0);
    P('legL', -0.95 * up - 0.45 * dn, 0, 0.08); P('shinL', 1.25 * up + 0.7 * dn, 0, 0); P('legR', 0.35 * up - 0.15 * dn, 0, -0.08); P('shinR', 0.75 * up + 0.35 * dn, 0, 0); P('footL', 0.4, 0, 0); P('footR', 0.5, 0, 0);
    const fl = S(t * 22) * 0.18 * dn; for (const [s, d] of sides) { P('arm' + d, -0.5 * up - 0.2 * dn, 0, s * (0.9 * up + 1.75 * dn + fl)); P('fore' + d, -0.7 * up - 0.35 * dn, 0, 0); }
  },
  land(P, t) { const k = 1 - clamp(t * 4); P.root(0, -0.1 * k, 0); P('spine', 0.4 * k, 0, 0); P('head', -0.2 * k, 0, 0); for (const [s, d] of sides) { P('leg' + d, -0.75 * k, 0, s * 0.15); P('shin' + d, 1.35 * k, 0, 0); P('foot' + d, -0.6 * k, 0, 0); P('arm' + d, 0.4 * k, 0, s * (0.3 + 0.7 * k)); P('fore' + d, -0.4, 0, 0); } },
  glide(P, t, c) {
    const w = S(t * 3.1) * 0.03; P.root(0, 0, 0); P('hips', 0.1, 0, w); P('spine', -0.1, 0, 0); P('chest', -0.18, 0, 0); P('neck', -0.3, 0, 0); P('head', -0.62, 0, 0);
    for (const [s, d] of sides) { P('arm' + d, 0.55, 0, s * 0.55); P('fore' + d, -0.15, 0, 0); P('leg' + d, 0.25 + S(t * 3 + s) * 0.06, 0, s * 0.07); P('shin' + d, 0.2, 0, 0); P('foot' + d, 0.7, 0, 0); }
  },
  swim(P, t, c) {
    const k = S(t * 7), q = C(t * 7); P('hips', 0.05, 0, 0); P('spine', -0.05, 0, 0); P('neck', -0.35, 0, 0); P('head', -0.6, k * 0.06, 0);
    for (const [s, d] of sides) { P('arm' + d, -2.1 - k * 0.75, 0, s * (0.35 + 0.55 * Math.max(0, q))); P('fore' + d, -0.35 + k * 0.3, 0, 0); P('leg' + d, s * S(t * 13) * 0.42, 0, s * 0.08); P('shin' + d, 0.35 + s * C(t * 13) * 0.2, 0, 0); P('foot' + d, 0.8, 0, 0); }
  },
  atk1(P, t, c) { const u = c.u, a = ease.out3(clamp(u * 2.6)), r = smooth(0.55, 1, u); const y = lerp(0.75, -0.85, a) * (1 - r); P('hips', 0, y * 0.4, 0); P('spine', 0.18, y * 0.5, 0); P('chest', 0.05, y * 0.6, 0); P('head', -0.05, -y * 0.9, 0); P('armR', lerp(-0.5, -1.9, a) * (1 - r), 0, -lerp(1.7, 0.1, a) * (1 - r)); P('foreR', -0.3, 0, 0); P('armL', 0.5, 0, 0.6); P('foreL', -0.9, 0, 0); P('legL', -0.45, 0, 0.1); P('shinL', 0.4, 0, 0); P('legR', 0.4, 0, -0.1); P('shinR', 0.3, 0, 0); },
  atk2(P, t, c) { const u = c.u, a = ease.out3(clamp(u * 2.6)), r = smooth(0.55, 1, u); const y = lerp(-0.75, 0.85, a) * (1 - r); P('hips', 0, y * 0.4, 0); P('spine', 0.18, y * 0.5, 0); P('chest', 0.05, y * 0.6, 0); P('head', -0.05, -y * 0.9, 0); P('armL', lerp(-0.5, -1.9, a) * (1 - r), 0, lerp(1.7, 0.1, a) * (1 - r)); P('foreL', -0.3, 0, 0); P('armR', 0.5, 0, -0.6); P('foreR', -0.9, 0, 0); P('legR', -0.45, 0, -0.1); P('shinR', 0.4, 0, 0); P('legL', 0.4, 0, 0.1); P('shinL', 0.3, 0, 0); },
  atk3(P, t, c) { const u = c.u, a = ease.out3(clamp((u - 0.18) * 3.4)), w = clamp(u * 5.5) * (1 - a), r = smooth(0.6, 1, u); P.root(0, 0.16 * S(clamp(u * 1.8) * PI), 0); P('spine', (-0.4 * w + 0.6 * a) * (1 - r), 0, 0); P('chest', (-0.25 * w + 0.25 * a) * (1 - r), 0, 0); P('head', (0.1 * w - 0.35 * a) * (1 - r), 0, 0); for (const [s, d] of sides) { P('arm' + d, (-2.9 * w - 1.0 * a) * (1 - r), 0, s * (0.25 + 0.3 * w)); P('fore' + d, -0.5 * w - 0.2, 0, 0); P('leg' + d, -0.5 * w - 0.25 * a, 0, s * 0.16); P('shin' + d, 0.8 * w + 0.45 * a, 0, 0); } },
  spin(P, t, c) { P.root(0, 0.05, 0); P('spine', 0.1, 0, 0); for (const [s, d] of sides) { P('arm' + d, -0.1, 0, s * 1.5); P('fore' + d, -0.1, 0, 0); P('leg' + d, -0.3 * s, 0, s * 0.2); P('shin' + d, 0.5, 0, 0); } },
  dive(P, t) { P('spine', 0.5, 0, 0); P('chest', 0.3, 0, 0); P('head', -0.1, 0, 0); for (const [s, d] of sides) { P('arm' + d, 0.9, 0, s * 0.5); P('fore' + d, -0.2, 0, 0); P('leg' + d, -1.5, 0, s * 0.12); P('shin' + d, 1.9, 0, 0); } },
  hurt(P, t) { const k = 1 - clamp(t * 2.4); P('hips', -0.25 * k, 0, 0); P('spine', -0.35 * k, 0.2 * k, 0); P('head', 0.45 * k, 0.2, 0.2 * k); for (const [s, d] of sides) { P('arm' + d, -1.1 * k, 0, s * (0.3 + 1.1 * k)); P('fore' + d, -0.7, 0, 0); P('leg' + d, -0.3 * k * (s > 0 ? 1.6 : 0.2), 0, s * 0.12); P('shin' + d, 0.5 * k, 0, 0); } },
  ko(P, t) { P('spine', -0.1, 0, 0); P('head', -0.25, S(t * 2) * 0.05, 0.25); for (const [s, d] of sides) { P('arm' + d, -0.2, 0, s * 1.5); P('fore' + d, -0.25, 0, 0); P('leg' + d, -0.12, 0, s * 0.32); P('shin' + d, 0.15, 0, 0); } },
  talk(P, t, c) { ANIMS.idle(P, t, c); const g = S(t * 2.7) * 0.5 + 0.5, h = S(t * 1.9 + 1); P('head', 0.03 + S(t * 5.2) * 0.04, h * 0.14, S(t * 3.1) * 0.05); P('armR', -0.75 - g * 0.35, 0.2, -0.35); P('foreR', -1.15 + h * 0.35, 0, 0); P('handR', 0, h * 0.4, -0.3); P('armL', -0.1 - (1 - g) * 0.4, 0, 0.28); P('foreL', -0.6 - (1 - g) * 0.5, 0, 0); },
  wave(P, t, c) { ANIMS.idle(P, t, c); P('armR', -0.15, 0, -2.5 + S(t * 9) * 0.12); P('foreR', -0.2, 0, -S(t * 9) * 0.5 - 0.1); P('head', 0, 0, -0.1); P('spine', 0, 0, 0.05); },
  cheer(P, t) { const b = Math.abs(S(t * 6.5)); P.root(0, b * 0.2, 0); P('spine', -0.05, 0, 0); P('head', -0.18, S(t * 6.5) * 0.1, 0); for (const [s, d] of sides) { P('arm' + d, -0.2, 0, s * (2.55 + 0.25 * S(t * 13))); P('fore' + d, -0.25, 0, 0); P('leg' + d, -0.35 * b, 0, s * 0.12); P('shin' + d, 0.75 * b, 0, 0); } },
  dance(P, t) { const k = t * 7.4, a = S(k), b = Math.abs(S(k)); P.root(a * 0.07, b * 0.07 - 0.03, 0); P('hips', 0, a * 0.35, a * 0.16); P('spine', 0.04, -a * 0.25, -a * 0.16); P('chest', 0, -a * 0.2, -a * 0.1); P('head', 0.06 * b, a * 0.2, a * 0.14); for (const [s, d] of sides) { P('arm' + d, -1.0 + s * a * 0.55, 0, s * (0.55 + 0.25 * b)); P('fore' + d, -1.55 - s * a * 0.4, 0, 0); P('leg' + d, -0.25 - s * a * 0.32, 0, s * 0.14); P('shin' + d, 0.45 + s * a * 0.45, 0, 0); P('foot' + d, -0.15, 0, 0); } },
  dance2(P, t) { const k = t * 7.4, a = S(k / 2), q = S(k), b = Math.abs(q); P.root(0, b * 0.1, 0); P('hips', 0, a * 0.5, 0); P('spine', 0.12 * b, a * 0.3, 0); P('head', -0.1 * b, -a * 0.5, 0); P('armL', -0.4, 0, 1.2 + a * 1.2); P('armR', -0.4, 0, -1.2 + a * 1.2); P('foreL', -0.9, 0, 0); P('foreR', -0.9, 0, 0); P('legL', -Math.max(0, q) * 0.9, 0, 0.12); P('shinL', Math.max(0, q) * 1.2, 0, 0); P('legR', -Math.max(0, -q) * 0.9, 0, -0.12); P('shinR', Math.max(0, -q) * 1.2, 0, 0); },
  sit(P, t) { const b = S(t * 1.8); P.root(0, -0.26, 0); P('spine', 0.1 + b * 0.015, 0, 0); P('head', -0.05 + b * 0.02, S(t * 0.7) * 0.2, 0); for (const [s, d] of sides) { P('leg' + d, -1.5, 0, s * 0.3); P('shin' + d, 0.25, 0, 0); P('arm' + d, 0.25, 0, s * 0.35); P('fore' + d, -0.35, 0, 0); } },
  sad(P, t) { const b = S(t * 1.5); P('spine', 0.28 + b * 0.02, 0, 0); P('chest', 0.12, 0, 0); P('head', 0.42 + b * 0.02, S(t * 0.8) * 0.1, 0); for (const [s, d] of sides) { P('arm' + d, -0.12, 0, s * 0.1); P('fore' + d, -0.12, 0, 0); } },
  think(P, t, c) { ANIMS.idle(P, t, c); P('armR', -0.9, 0.3, -0.1); P('foreR', -2.1, 0, 0); P('armL', -0.45, -0.3, 0.05); P('foreL', -1.35, 0, 0); P('head', 0.08, 0.2, 0.12); },
  point(P, t, c) { ANIMS.idle(P, t, c); P('armR', -1.55, 0, -0.15); P('foreR', -0.05, 0, 0); P('spine', 0.05, 0.25, 0); },
  hold(P, t, c) { ANIMS.idle(P, t, c); for (const [s, d] of sides) { P('arm' + d, -0.95, 0, s * 0.12); P('fore' + d, -0.85, -s * 0.3, 0); } },
  carry(P, t, c) { ANIMS.run(P, t, c); for (const [s, d] of sides) { P('arm' + d, -2.9, 0, s * 0.35); P('fore' + d, -0.35, 0, 0); } P('head', -0.1, 0, 0); },
  surf(P, t, c) { const k = c.lean || 0, q = c.crouch || 0; P.root(0, -0.06 - 0.1 * q, 0); P('hips', 0.12, 1.15, 0); P('spine', 0.25 + 0.2 * q, 0.1, -k * 0.25); P('chest', 0.05, -0.35, -k * 0.15); P('head', -0.12, -0.75, k * 0.2); P('legL', -0.55 - 0.3 * q, 0, 0.42); P('shinL', 0.85 + 0.5 * q, 0, 0); P('footL', -0.3, 0, -0.2); P('legR', -0.35 - 0.3 * q, 0, -0.42); P('shinR', 0.75 + 0.5 * q, 0, 0); P('footR', -0.35, 0, 0.2); P('armL', -0.3 + S(t * 5) * 0.06, 0, 1.25 + k * 0.5); P('foreL', -0.35, 0, 0); P('armR', 0.1, 0, -1.2 + k * 0.5); P('foreR', -0.4, 0, 0); },
  aim(P, t, c) { P('spine', 0.05, 0.5, 0); P('chest', 0, 0.3, 0); P('head', 0, -0.75, 0); P('armL', -1.5, 0, 0.5); P('foreL', -0.05, 0, 0); P('armR', -1.35, 0, -0.55); P('foreR', -1.7 + 0.4 * (c.u || 0), 0, 0); P('legL', -0.2, 0, 0.15); P('legR', 0.2, 0, -0.15); },
  cast(P, t, c) { const u = c.u ?? 0.5, a = S(clamp(u) * PI); P.root(0, 0.04 * a, 0); P('spine', -0.15 * a, 0, 0); P('head', -0.25 * a, 0, 0); for (const [s, d] of sides) { P('arm' + d, -1.2 - 1.4 * a, 0, s * (0.35 + 0.35 * a)); P('fore' + d, -0.7 * (1 - a) - 0.15, 0, 0); } },
  float(P, t) { const b = S(t * 1.6); P.root(0, b * 0.05, 0); P('spine', 0.08, 0, 0); P('head', 0.05 + b * 0.04, 0, 0); for (const [s, d] of sides) { P('arm' + d, -0.35 + b * 0.08, 0, s * 0.45); P('fore' + d, -0.55, 0, 0); P('leg' + d, 0.25 + S(t * 1.6 + s) * 0.08, 0, s * 0.04); P('shin' + d, 0.4, 0, 0); P('foot' + d, 0.7, 0, 0); } },
  guitar(P, t) { const k = S(t * 14.8), b = S(t * 7.4); P.root(0, Math.abs(b) * 0.035, 0); P('hips', 0, b * 0.1, b * 0.06); P('spine', 0.05, -b * 0.08, -b * 0.05); P('head', 0.12 + Math.abs(b) * 0.1, b * 0.15, 0.1); P('armR', -0.55, 0.45, -0.3); P('foreR', -1.5 + k * 0.22, 0, 0); P('armL', -0.9, 0, 0.75); P('foreL', -1.0 + S(t * 3.7) * 0.15, 0, 0); P('legL', -0.1 - Math.max(0, b) * 0.3, 0, 0.12); P('shinL', Math.max(0, b) * 0.5, 0, 0); P('legR', 0, 0, -0.12); },
};

const _v = new THREE.Vector3(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _eu = new THREE.Euler();
export class Character {
  constructor(cfg, o = {}) {
    this.cfg = cfg; const a = (this.assets = bipedAssets(cfg)), { skeleton, roots, by } = a.b.m.skeleton();
    this.root = new THREE.Group(); this.pivot = new THREE.Group(); this.root.add(this.pivot); this.by = by; this.height = a.b.height;
    this.mat = paintMaterial(a.b.m.zones, { edge: a.b.ctx.pal.k, rim: o.rim, glow: o.glow, env: o.env, lacquer: o.lacquer ?? 0.55, ...(o.matOpts || {}) });
    this.mesh = new THREE.SkinnedMesh(a.geo, this.mat); this.mesh.add(roots[0]); this.mesh.bind(skeleton, new THREE.Matrix4()); this.mesh.castShadow = o.shadow ?? true; this.mesh.receiveShadow = o.receive ?? true; this.mesh.frustumCulled = false; this.pivot.add(this.mesh);
    const hp = a.headOrigin, e = cfg.eyes || {}, pal = a.b.ctx.pal, ctx = a.b.ctx;
    if (a.eyes) { this.eyeMat = eyeMaterial({ iris: e.iris ?? pal.d, iris2: e.iris2 ?? pal.b, lid: e.lid ?? pal.a, sclera: e.sclera, size: e.size ?? (ctx.beady ? 1.25 : 0.74), pupil: e.pupil ?? (ctx.beady ? 1.1 : 0.37), slit: e.slit ?? ctx.slit ?? 0, glow: e.glow ?? 0 }); this.eyes = new THREE.Mesh(a.eyes, this.eyeMat); this.eyes.position.set(-hp[0], -hp[1], -hp[2]); by.head.add(this.eyes); }
    if (a.mouth) { this.mouthMat = mouthMaterial({ teeth: cfg.teeth ?? (ctx.mouth.teeth ? 1 : 0.6), ink: cfg.ink ?? pal.k }); this.mouth = new THREE.Mesh(a.mouth, this.mouthMat); this.mouth.position.set(-hp[0], -hp[1], -hp[2]); by.head.add(this.mouth); }
    this.names = a.b.m.bones.map((b) => b.name); this.idx = a.b.m.boneIdx; const n = this.names.length;
    this.cur = new Float32Array(n * 3); this.tgt = new Float32Array(n * 3); this.rp = new THREE.Vector3(); this.rt = new THREE.Vector3();
    const set = (name, x, y, z) => { const i = this.idx[name]; if (i === undefined) return; const o = i * 3; this.tgt[o] = x; this.tgt[o + 1] = y; this.tgt[o + 2] = z; }; set.root = (x, y, z) => this.rt.set(x, y, z); this.P = set;
    this.t = rnd(10); this.phase = 0; this.gait = 0; this.vy = 0; this.u = 0; this.anim = 'idle'; this.at = 0; this.rate = 14; this.once = null;
    this.speed = 0; this.grounded = true; this.wing = 0; this.wingFlap = 0; this.pitch = 0; this.roll = 0; this.yaw = 0; this.scale = 1;
    this.sq = new Spring(1, 260, 14); this.blinkT = rnd(1, 4); this.blink = 0; this.mood = 'normal'; this.moodV = { b: 0, sq: 0, sl: 0, sm: 0.5 }; this.look = new THREE.Vector2(); this.lookT = new THREE.Vector2(); this.talk = 0; this.talkV = 0; this.flash = 0;
    this.pv = new THREE.Vector3(); this.pp = new THREE.Vector3(); this.pyaw = 0; this.first = true;
    this.chains = [['tail1', 'tail2', 'tail3', 'tail4', 'tail5'], ['earL', 'ear2L'], ['earR', 'ear2R']].map((c, i) => ({ k: i === 0 ? 'tail' : 'ear', s: i === 1 ? 1 : -1, b: c.filter((x) => by[x]).map((x) => ({ bone: by[x], x: 0, y: 0, vx: 0, vy: 0 })) })).filter((c) => c.b.length);
    this.sway = cfg.sway ?? 1; this.extra = cfg.poseFn || null;
  }
  get pos() { return this.root.position; }
  // Animación de fondo (en bucle)
  set(name, rate = 14) { if (this.anim !== name) { this.anim = name; this.at = 0; } this.rate = rate; return this; }
  // Animación de una vez encima de la de fondo
  play(name, dur = 0.4, o = {}) { this.once = { name, t: 0, dur, rate: o.rate ?? 34, cb: o.cb }; return this; }
  squash(v = 0.75) { this.sq.v = v; this.sq.x = 0; return this; }
  setMood(m) { this.mood = m; return this; }
  hitFlash(v = 1) { this.flash = v; return this; }
  setPaint(v, zone) { this.assets.b.m.zones.forEach((z, i) => { if (!zone || z.group === zone || z.name === zone || (z.paint && zone.includes?.(z.group))) this.mat.userData.u.uZf.value[i].y = v; }); return this; }
  update(dt) {
    this.t += dt; this.at += dt; const t = this.t;
    this.gait = this.speed; this.phase += dt * (5.2 + 7.2 * Math.min(this.speed, 1.5) ** 0.8) * (this.speed > 0.02 ? 1 : 0) * (this.strideK ?? 1);
    this.tgt.fill(0); this.rt.set(0, 0, 0);
    let name = this.anim, rate = this.rate, tt = this.at;
    if (name === 'auto') { name = !this.grounded ? 'jump' : this.speed > 0.05 ? 'run' : 'idle'; tt = t; if (name !== 'jump') rate = 13; }
    if (name === 'run' || name === 'carry') this.gait = this.speed;
    (ANIMS[name] || ANIMS.idle)(this.P, tt, this);
    if (name === 'run' && this.speed < 0.35) { const k = this.speed / 0.35; for (let i = 0; i < this.tgt.length; i++) this.tgt[i] *= 0.4 + 0.6 * k; for (const [s, d] of sides) this.P('arm' + d, this.tgt[this.idx['arm' + d] * 3], 0, s * 0.24); }
    if (this.once) { const o = this.once; o.t += dt; this.u = o.t / o.dur; if (o.t >= o.dur) { this.once = null; o.cb?.(); } else { this.tgt.fill(0); this.rt.set(0, 0, 0); ANIMS[o.name](this.P, o.t, this); rate = o.rate; } }
    this.extra?.(this.P, t, this);
    const k = 1 - Math.exp(-rate * dt), cu = this.cur, tg = this.tgt; for (let i = 0; i < cu.length; i++) cu[i] += (tg[i] - cu[i]) * k; this.rp.lerp(this.rt, k);
    const by = this.by, nm = this.names; for (let i = 0; i < nm.length; i++) by[nm[i]].rotation.set(cu[i * 3], cu[i * 3 + 1], cu[i * 3 + 2]);
    const r = by.hips.userData.rest; by.hips.position.set(r.x + this.rp.x, r.y + this.rp.y, r.z + this.rp.z);
    this._wings(dt, t); this._secondary(dt, t); this._face(dt, t);
    const q = this.sq.step(dt), w = 1 / Math.sqrt(Math.max(q, 0.2)); this.pivot.scale.set(w, q, w); this.pivot.rotation.set(this.pitch, 0, this.roll); this.root.scale.setScalar(this.scale); this.root.rotation.y = this.yaw;
    this.flash = Math.max(0, this.flash - dt * 5); this.mat.userData.u.uFlash.value = this.flash; if (this.eyeMat) this.eyeMat.userData.u.uFlash.value = this.flash * 0.7;
  }
  _wings(dt, t) {
    const b = this.by; if (!b.wingL) return; const o = this.wing, f = this.wingFlap, fr = this.flapRate ?? 17, fl = S(t * fr) * f, br = S(t * 2.2) * 0.04;
    for (const [s, d] of sides) {
      _eu.set(0.05, 0, s * (0.12 + br + fl * 0.85), 'XYZ'); _q.setFromEuler(_eu); _eu.set(-1.32, s * 0.95, s * 0.1 + s * br, 'YXZ'); _q2.setFromEuler(_eu); b['wing' + d].quaternion.copy(_q2).slerp(_q, o); b['wing' + d].scale.setScalar(lerp(0.66, 1, o));
      _eu.set(0, 0, s * (0.05 + S(t * fr - 0.7) * f * 0.5)); _q.setFromEuler(_eu); _eu.set(0, s * 1.5, 0); _q2.setFromEuler(_eu); b['wing2' + d].quaternion.copy(_q2).slerp(_q, o);
      _eu.set(0, 0, s * (S(t * fr - 1.4) * f * 0.45)); _q.setFromEuler(_eu); _eu.set(0, s * 0.35, 0); _q2.setFromEuler(_eu); b['wing3' + d].quaternion.copy(_q2).slerp(_q, o);
    }
  }
  _secondary(dt, t) {
    this.root.getWorldPosition(_v); const h = Math.max(dt, 1e-4);
    if (this.first) { this.pp.copy(_v); this.pyaw = this.yaw; this.first = false; }
    const vx = clamp((_v.x - this.pp.x) / h, -30, 30), vy = clamp((_v.y - this.pp.y) / h, -20, 20), vz = clamp((_v.z - this.pp.z) / h, -30, 30), yr = clamp(wrapAngle(this.yaw - this.pyaw) / h, -12, 12); this.pp.copy(_v); this.pyaw = this.yaw;
    const c = C(this.yaw), s = S(this.yaw), lz = (vx * s + vz * c) / this.scale, lx = (vx * c - vz * s) / this.scale, ly = vy / this.scale, n = Math.max(1, Math.ceil(dt / 0.016)), d = dt / n;
    for (const ch of this.chains) ch.b.forEach((b, i) => {
      let tx, ty; const g = (i + 1) * 0.5;
      if (ch.k === 'tail') { tx = clamp(lz * 0.035 - ly * 0.05, -0.55, 0.45) + S(t * 2 - i * 0.7) * 0.05 * this.sway + C(this.phase * 2 - i) * 0.05 * Math.min(1, this.speed); ty = clamp(-yr * 0.09 - lx * 0.03, -0.6, 0.6) * g + S(t * 2.6 - i * 0.75) * 0.13 * this.sway + S(this.phase - i * 0.6) * 0.1 * Math.min(1, this.speed); }
      else { tx = clamp(-lz * 0.03 + ly * 0.03, -0.7, 0.5) * g + S(t * 1.7 + i) * 0.03 - Math.abs(S(this.phase)) * 0.08 * Math.min(1, this.speed); ty = clamp(-lx * 0.02, -0.3, 0.3) + ch.s * S(t * 1.3 + i) * 0.02; }
      for (let q = 0; q < n; q++) { b.vx += ((tx - b.x) * 150 - b.vx * 11) * d; b.vy += ((ty - b.y) * 150 - b.vy * 11) * d; b.x += b.vx * d; b.y += b.vy * d; }
      if (ch.k === 'tail') b.bone.rotation.set(-b.x, b.y, 0); else b.bone.rotation.set(b.x, 0, b.y + (this.earFold ? ch.s * -this.earFold : 0));
    });
  }
  _face(dt, t) {
    if (!this.eyeMat && !this.mouthMat) return;
    const M = MOODS[this.mood] || MOODS.normal, v = this.moodV, k = 1 - Math.exp(-12 * dt); v.b += (M.b - v.b) * k; v.sq += (M.sq - v.sq) * k; v.sl += (M.sl - v.sl) * k; v.sm += (M.sm - v.sm) * k;
    this.blinkT -= dt; if (this.blinkT < 0) { this.blink = 1; this.blinkT = rnd(1.6, 5); } this.blink = Math.max(0, this.blink - dt * 7);
    this.look.lerp(this.lookT, k); const brow = this.assets.b.ctx.brow || 0;
    if (this.eyeMat) { const u = this.eyeMat.userData.u; u.uLook.value.copy(this.look); u.uLidP.value.set(clamp(v.b + S(clamp(this.blink) * PI) * 1.05, 0, 1), v.sq, v.sl + brow * 0.5, 0); }
    this.talkV = damp(this.talkV, this.talk, 26, dt); if (this.mouthMat) { const u = this.mouthMat.userData.u.uM.value; u.x = clamp(Math.max(this.talkV, M.op || 0)); u.y = v.sm; }
    if (this.by.jaw) this.by.jaw.rotation.x = Math.max(this.talkV, M.op || 0) * 0.35;
  }
  dispose() { this.mat.dispose(); this.eyeMat?.dispose(); this.mouthMat?.dispose(); this.mesh.skeleton.dispose(); this.root.removeFromParent(); }
}
// b = párpado, sq = párpado de abajo, sl = inclinación (+ enojo, − tristeza), sm = sonrisa, op = boca abierta
export const MOODS = {
  normal: { b: 0.12, sq: 0, sl: 0, sm: 0.45 }, feliz: { b: 0.1, sq: 0.62, sl: 0, sm: 0.85, op: 0.55 }, risa: { b: 0.1, sq: 0.95, sl: 0, sm: 0.95, op: 0.8 }, enojo: { b: 0.24, sq: 0.1, sl: 0.55, sm: -0.55 }, furia: { b: 0.2, sq: 0.1, sl: 0.75, sm: -0.3, op: 0.7 }, triste: { b: 0.26, sq: 0, sl: -0.5, sm: -0.6 },
  susto: { b: 0, sq: 0, sl: -0.15, sm: -0.2, op: 0.7 }, serio: { b: 0.3, sq: 0.12, sl: 0.12, sm: 0.02 }, sueno: { b: 0.62, sq: 0.1, sl: -0.1, sm: 0.1 }, dormido: { b: 1, sq: 0, sl: 0, sm: 0.3 }, picaro: { b: 0.36, sq: 0.25, sl: 0.2, sm: 0.8 }, ko: { b: 0.8, sq: 0.3, sl: -0.3, sm: -0.4, op: 0.4 },
};
