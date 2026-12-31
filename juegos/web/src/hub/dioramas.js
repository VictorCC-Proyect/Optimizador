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
import { MODELOS_P, ofrenda, Flamas } from '../games/llorona/panteon.js';
import { Ella } from '../games/llorona/ella.js';
import { RIV, MASCARAS, pintaMascara } from '../games/lucha/rivales.js';
import { enmascara } from '../games/lucha/mascaras.js';
import { kit, P as KP } from '../gfx/kit.js';
import { CFG_TORTUGA, maqueta, tormenta, RP } from '../games/tortuga/mundo.js';
import { maqueta as volcan } from '../games/volcan/maqueta.js';
import { crea } from '../games/tortuga/guardias.js';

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
  async llorona(d, next) {
    const put = (n, x, z, s, ry = 0) => { const q = MODELOS_P[n](); return d.add(new THREE.Mesh(q.geo, q.mat), x, 0, z, s, ry); }; put('cripta', -1.85, -1.55, 0.72, 0.55); put('seco', 2.3, -1.9, 0.62, 0.4); await next(); put('cruzota', 2.75, 1.5, 0.36, -0.7); put('lapida', -2.75, 0.75, 0.42, 0.9); put('calavera', 2.95, -0.75, 0.4, -0.9); await next(); const o = ofrenda(); d.add(new THREE.Mesh(o.geo, o.mat), 1.75, 0, 0.35, 0.6, -0.5); const F = new Flamas(24); d.g.add(F.mesh); F.add(1.8, 0.98, 0.25, 0.6, '#ff9a3c', 1.1); for (let i = 0; i < 9; i++) { const a = i * 0.7 + 0.3, r = 2.2 + (i % 3) * 0.4; F.add(Math.sin(a) * r, 0.16, Math.cos(a) * r, 0.24, '#ffb04a', 0.8); } const fl = MODELOS_P.flor(); for (let i = 0; i < 12; i++) { const t = i / 11, m = d.add(new THREE.Mesh(fl.geo, fl.mat), -0.9 + t * 2.0 + Math.sin(i * 2.3) * 0.16, 0.01, 2.9 - t * 2.9, 0.55 + (i % 3) * 0.12, i); m.castShadow = false; } await next();
    const g = { scene: d.g, pl: { x: 0, z: 9 }, sfx() {}, zonas: () => [], pan: null }, E = new Ella(g, { noche: 1 }); E.fijo = true; E.modo = 'ronda'; E.p.x = -0.15; E.p.z = -0.35; E.pena = 1; E.lz.intensity = 0; E.lz.visible = false; E.esc = 1.3; d.L.push({ update() {}, root: E.ch.root, dispose: () => E.ch.dispose() }); d.tick((dt, t) => { E.p.x = -0.1 + Math.sin(t * 0.32) * 0.75; E.p.z = -0.35 + Math.cos(t * 0.32) * 0.3; E.yaw = Math.sin(t * 0.32 + 1.2) * 0.7; E.pena = 0.5 + 0.5 * Math.sin(t * 0.5); E.gr = t % 11 > 9.6 ? 1 : 0; E.brazo += (E.gr - E.brazo) * dt * 4; E.v = 0.8; E.update(dt, t); F.update(t); }); d.hero = { x: -1.3, z: 2.05, yaw: 0.35, anim: 'idle' };
  },
  async lucha(d, next) {
    const r = kit((k) => { k.Z('lona', KP('rayas', 6, 6, '#fff1d6', '#ffe0b0', '#ff5f86', '#14c7c0', 0.05), { polar: 1, len: 1 }).cyl([0, 0.62, 0], [0, 0.72, 0], 2.2, 2.2, { seg: 4, cap: 1 }); k.Z('falda', KP('zigzag', 7, 1.2, '#d61f45', '#8f0f35', '#ffd23f', '#14d6c9', 0.12), { len: 0.6 }).cyl([0, 0, 0], [0, 0.63, 0], 2.16, 2.2, { seg: 4 }); const e = 1.5; k.Z('poste', KP('greca', 3, 6, '#ffd23f', '#ff9d1c', '#d61f45', '#fff', 0.3), { len: 1.4 }); for (const x of [-e, e]) for (const z of [-e, e]) { k.cyl([x, 0.6, z], [x, 2.05, z], 0.085, 0.075, { seg: 8, cap: 1 }).ball([x, 2.12, z], 0.13, { seg: 8 }); } [['#fff3c4', 1.15], ['#ff5fa8', 1.5], ['#14d6c9', 1.86]].forEach(([c, y], i) => { k.Z('c' + i, KP('liso', 1, 1, c, c, c, c, 0.25)); for (const q of [[-e, -e, e, -e], [e, -e, e, e], [e, e, -e, e], [-e, e, -e, -e]]) if (q[1] !== e || q[3] !== e) k.cyl([q[0], y, q[1]], [q[2], y, q[3]], 0.035, 0.035, { seg: 6 }); }); }, { bev: 0.03, edgeW: 0.008 }); d.add(new THREE.Mesh(r.geo, r.mat), 0.35, 0, -0.45, 1, 0.12); await next();
    const A = ['tamal', 'chancla'].map((id, i) => { const f = RIV[id], M = MASCARAS[id], c = d.char({ ...f.cfg, paint: { ...(f.cfg.paint || {}), ...pintaMascara(M) } }, { x: i ? 1.05 : -0.35, y: 0.72, z: -0.35, yaw: i ? -1.1 : 1.1, s: 1.08, anim: 'idle', mood: 'furia' }); enmascara(c, M); return c; }); await next(); let w = 1.5, n = 0; d.tick((dt) => { w -= dt; if (w < 0) { const a = A[n % 2], b = A[(n + 1) % 2]; n++; w = rnd(1.4, 2.6); a.play(rpick(['atk1', 'atk2', 'atk3']), 0.45); setTimeout(() => { b.play?.('hurt', 0.5); b.squash?.(0.75); }, 190); if (rnd() < 0.3) setTimeout(() => a.play?.('cheer', 1.1), 700); } }); d.hero = { x: -1.75, z: 1.75, yaw: 0.35, anim: 'cheer' };
  },
  async tortuga(d, next) {
    const T = d.quad(CFG_TORTUGA, { x: -0.36, z: -0.5, s: 1.36, yaw: 0.52, mood: 'feliz', opts: { glow: 0.4, rim: '#ffcf8a' } }); T.set('auto'); await next(); const { aro } = maqueta(T); await next();
    const G = ['aguila', 'ajolote', 'conejo', 'calaca', 'jaguar'].map((id, i) => { const a = (i / 5) * TAU, c = crea(id); aro.add(c.root); c.root.position.set(Math.sin(a) * RP, 0.17, Math.cos(a) * RP); c.yaw = a; c.scale = 1.75; c.set('idle'); d.L.push(c); return c; }); await next();
    const st = tormenta(3.05, 3.0); st.rotation.y = 0.12; d.g.add(st); st.renderOrder = 1; let w = 2; d.tick((dt, t) => { aro.rotation.y += dt * 0.32; const u = st.u; u.uT.value += dt * 1.6; u.uR.value = Math.max(0, u.uR.value - dt * 3); const o = u.uO.value; o.x = Math.min(1, Math.max(0, Math.sin(t * 0.6) * 3)); o.y = Math.min(1, Math.max(0, Math.sin(t * 0.6 + 2.1) * 3)); o.z = Math.min(1, Math.max(0, Math.sin(t * 0.6 + 4.2) * 3)); u.uM.value.set(Math.sin(t * 0.7), 0); w -= dt; if (w < 0) { w = rnd(0.7, 1.8); rpick(G).play(rpick(['cheer', 'atk1', 'jump', 'dance']), 1); if (rnd() < 0.25) u.uR.value = 1; } }); d.hero = { x: 0.71, z: 1.46, y: 1.7, yaw: 0.3, anim: 'cheer', s: 0.56 };
  },
  volcan,
};
export { rpick, hyp, TAU };
