// Una maqueta viva por juego: lo que se ve en cada isla del menú.
import * as THREE from 'three';
import { Character } from '../gfx/character.js';
import { Quad } from '../gfx/quad.js';
import { Bug } from '../gfx/bugs.js';
import { prop } from '../gfx/props.js';
import { hyp, rnd, TAU, rpick } from '../core/math.js';
import { Gota } from '../games/color/gota.js';
import { brushProp } from '../games/color/hero.js';
import { MODELOS } from '../games/ajolote/cosas.js';

const V3 = THREE.Vector3, _a = new V3();
// Ayudante para poner cosas sobre una isla
export class Dio {
  constructor(hub, meta) { this.hub = hub; this.meta = meta; this.g = new THREE.Group(); this.L = []; this.T = []; this.t = rnd(9); this.hero = { x: -1.55, z: 1.55, yaw: 0.3, anim: 'idle' }; }
  _put(c, o) { c.root.position.set(o.x || 0, o.y || 0, o.z || 0); c.yaw = o.yaw || 0; c.scale = o.s || 1; if (o.anim) c.set(o.anim); if (o.mood) c.setMood?.(o.mood); c.o = o; this.g.add(c.root); this.L.push(c); c.update(0.02); return c; }
  char(cfg, o = {}) { return this._put(new Character(cfg, o.opts || {}), o); }
  quad(cfg, o = {}) { return this._put(new Quad(cfg, o.opts || {}), o); }
  bug(kind, o = {}) { return this._put(new Bug(kind, o.opts || {}), o); }
  prop(name, o, x, y, z, s = 1, ry = 0) { const p = prop(name, o, 1.25), m = new THREE.Mesh(p.geo, p.mat); return this.add(m, x, y, z, s, ry); }
  add(m, x = 0, y = 0, z = 0, s = 1, ry = 0) { m.position.set(x, y, z); m.scale.setScalar(s); m.rotation.y = ry; m.castShadow = m.receiveShadow = true; this.g.add(m); return m; }
  tick(f) { this.T.push(f); }
  world(o) { return _a.set(o.x ?? 0, o.y ?? 0, o.z ?? 0).applyMatrix4(this.g.matrixWorld); }
  update(dt) { this.t += dt; for (const c of this.L) c.update(dt); for (const f of this.T) f(dt, this.t); }
}

export const DIORAMAS = {
  async color(d, next) {
    const g = d.g, fx = d.hub.fx; d.prop('vida', {}, 0.9, -0.05, -1.35, 1.9); d.prop('casa', {}, -1.7, -0.02, -1.1, 1.15, 0.5); await next();
    d.prop('olla', {}, 2.35, 0, 0.35, 0.8, 0.4); d.prop('cempa', {}, 2.2, 0, 1.3, 0.8); d.prop('cempa', {}, 1.5, 0, 2.2, 0.6, 1); d.prop('cempa', {}, -2.6, 0, 0.5, 0.7, 2); const b = brushProp(); const m = d.add(new THREE.Mesh(b.geo, b.mat), 0.75, 0.95, 1.6, 1.15, 0.4); m.rotation.set(0.12, 0.5, 2.9); await next();
    const pol = d.bug('polilla', { x: 1.6, y: 2.6, z: -0.2, s: 1.15 }); pol.setPaint?.(0, true); d.tick((dt, t) => { pol.root.position.set(1.3 + Math.sin(t * 0.7) * 1.3, 2.7 + Math.sin(t * 1.3) * 0.3, 0.1 + Math.cos(t * 0.7) * 1); pol.yaw = t * 0.7 + Math.PI / 2; });
    const G = new Gota({ scene: g, fx, hero: { pos: new V3(), yaw: 0, form: 'bi' } }); G.mode = 'fijo'; G.dest = new V3(-0.55, 1.75, 1.9); G.pos.copy(G.dest); G.trail.mesh.visible = false; G.trail.push = () => {}; G.yaw = G.faceYaw = -0.1; G.o = {}; G.play = () => G.squash(1.5); d.L.push(G); d.hero = { x: -1.5, z: 1.75, yaw: 0.25, anim: 'idle' };
  },
  async ajolote(d, next) {
    const put = (n, x, z, s, ry = 0) => { const q = MODELOS[n](), b = q.geo.boundingBox, m = new THREE.Mesh(q.geo, q.mat), k = s / (b.max.y - b.min.y); return d.add(m, x, -b.min.y * k, z, k, ry); }; [['torre', -2.1, -1.7, 2.7, 0.3], ['torre2', -0.9, -2.5, 2.3, 0], ['torre3', 0.6, -2.7, 2.5, -0.2], ['torre', 2.0, -2.2, 2.1, -0.5], ['edificio', 2.9, -1.0, 1.3, -0.6], ['edificio', -3.0, -0.4, 1.2, 0.6]].forEach((a) => put(...a)); await next(); [['casa', 2.7, 0.6, 0.62, -0.7], ['casa2', -2.6, 1.0, 0.6, 0.9], ['casa', 1.9, 2.3, 0.55, -0.4], ['arbol', 3.1, 1.6, 0.6, 0], ['arbol2', -3.2, 0.5, 0.6, 0]].forEach((a) => put(...a)); const au = [put('vocho', 0, 2.6, 0.24), put('vocho', 0, 2.6, 0.24, 1), put('micro', 0, 2.6, 0.34)]; await next();
    const a = d.quad({ kind: 'ajolote', palette: 'ajolote', style: 'selva', spikes: true }, { x: 0.35, y: 0, z: 0.1, s: 1.75, yaw: 0.35, mood: 'risa' }); a.set('idle'); let w = 3; d.tick((dt, t) => { au.forEach((m, i) => { const q = t * 0.32 + i * 2.1, r = 2.95; m.position.x = Math.sin(q) * r; m.position.z = Math.cos(q) * r; m.rotation.y = q + Math.PI / 2; m.position.y = Math.abs(Math.sin(t * 9 + i)) * 0.03; }); w -= dt; if (w < 0) { w = rnd(3, 6); a.play(rpick(['roar', 'bite', 'bite']), 1); a.squash(0.8); } }); d.hero = { x: 0.2, z: 0.05, y: 0.92, yaw: 0.35, anim: 'sit', s: 0.62 };
  },
};
export { rpick, hyp, TAU };
