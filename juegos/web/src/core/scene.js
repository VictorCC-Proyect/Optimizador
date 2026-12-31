// Base de cada juego: escena 3D, cámara con sacudidas, luces con sombras, cielo y limpieza de memoria.
import * as THREE from 'three';
import { FX } from '../gfx/fx.js';
import { Sky } from '../gfx/sky.js';
import { clamp, damp, noise2 } from './math.js';

const _p = new THREE.Vector3();
export class Scene {
  constructor(app, args = {}) { this.app = app; this.args = args; this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(50, 1, 0.1, 900); this.time = 0; this.real = 0; this.dt = 0; this.ready = false; this.playing = false; this.trauma = 0; this.kick = new THREE.Vector3(); this.timers = []; this.actors = []; this.shakeK = 1; }
  get ui() { return this.app.ui; } get input() { return this.app.input; } get audio() { return this.app.audio; } get post() { return this.app.post; } get p() { return this.app.post.p; }
  _setup() { this.fx = new FX(this); }
  async load() {} update() {} resize() {} dispose() {}
  // Luz del sol con sombra que sigue al jugador, cielo y luz ambiente tomada del cielo.
  light(o = {}) {
    const dir = new THREE.Vector3(...(o.dir || [0.5, 0.75, 0.4])).normalize(); this.sky = new Sky(o.sky || 'dia', (o.sunDir || dir).toArray?.() || o.sunDir || dir.toArray(), { moon: o.moon }); this.scene.add(this.sky.mesh); this.env = this.sky.env(this.app.r); this.scene.environment = this.env.texture; this.scene.environmentIntensity = o.env ?? 0.75;
    const s = (this.sun = new THREE.DirectionalLight(o.color || '#fff0d4', o.sun ?? 2.7)); this.sunOff = dir.clone().multiplyScalar(o.dist ?? 60); s.position.copy(this.sunOff); const low = this.app.lowq; if (o.shadow !== false) { s.castShadow = true; const m = o.map ?? (low ? 1024 : 2048), R = o.range ?? 18, c = s.shadow.camera; s.shadow.mapSize.set(m, m); c.left = c.bottom = -R; c.right = c.top = R; c.near = 1; c.far = (o.dist ?? 60) * 2.2; s.shadow.bias = o.bias ?? -0.0006; s.shadow.normalBias = o.nbias ?? 0.035; s.shadow.radius = 2.2; this.shR = R; this.shM = m; } this.scene.add(s, s.target);
    if (o.fog) this.scene.fog = new THREE.Fog(o.fog[0], o.fog[1], o.fog[2]); if (o.fill) { this.hemi = new THREE.HemisphereLight(o.fill[0], o.fill[1], o.fill[2]); this.scene.add(this.hemi); } return s;
  }
  // Centra la sombra (ajustada a pixeles para que no tiemble)
  shadowAt(x, y, z) { const s = this.sun; if (!s) return; const q = (this.shR * 2) / this.shM * 4; s.target.position.set(Math.round(x / q) * q, y, Math.round(z / q) * q); s.position.copy(s.target.position).add(this.sunOff); }
  relight(sky, o = {}) { this.sky.set(sky); this.env?.dispose(); this.env = this.sky.env(this.app.r); this.scene.environment = this.env.texture; if (o.env) this.scene.environmentIntensity = o.env; }
  shake(v = 0.4) { this.trauma = Math.min(1, this.trauma + v); }
  // Asegura un campo de visión horizontal mínimo (para que en vertical se vea bien)
  fov(v, hMin = 0) { const a = this.app.w / this.app.h, R = Math.PI / 180; this.cam.fov = hMin ? Math.max(v, (2 * Math.atan(Math.tan((hMin * R) / 2) / a)) / R) : v; this.cam.updateProjectionMatrix(); return this.cam.fov; }
  wait(t, fn) { const o = { t, fn }; this.timers.push(o); return o; }
  delay(t) { return new Promise((r) => this.wait(t, r)); }
  after(dt, raw) {
    for (let i = this.timers.length - 1; i >= 0; i--) { const o = this.timers[i]; if (!o) continue; o.t -= dt; if (o.t <= 0) { this.timers.splice(i, 1); o.fn(); } }
    this.fx?.update(dt); this.sky?.update(dt); if (this.sky && !this.skyFixed) this.sky.mesh.position.copy(this.cam.position);
    this.trauma = Math.max(0, this.trauma - raw * 1.5); const t2 = this.trauma ** 2 * this.shakeK, T = this.real * 34; this.sx = noise2(T, 1.5) * t2 * 0.5; this.sy = noise2(T, 9.5) * t2 * 0.5; this.sr = noise2(T, 17.5) * t2 * 0.07; this.cam.updateMatrixWorld(); this.audio.setListener(this.cam);
  }
  draw() { const c = this.cam; if (this.trauma > 0.001) { _p.copy(c.position); const r = c.rotation.z, d = this.shakeD ?? 1; c.translateX(this.sx * d); c.translateY(this.sy * d); c.rotateZ(this.sr); this.post.render(this.scene, c, this.real); c.position.copy(_p); c.rotateZ(-this.sr); c.updateMatrixWorld(); } else this.post.render(this.scene, c, this.real); }
  sfx(n, o) { return this.audio.play(n, o); }
  _free() { // libera toda la memoria de video de la escena
    this.fx?.dispose(); this.env?.dispose(); const seen = new Set(), mt = (m) => { if (seen.has(m)) return; seen.add(m); for (const k in m) if (m[k]?.isTexture && m[k] !== this.env?.texture) m[k].dispose(); if (m.uniforms) for (const k in m.uniforms) { const v = m.uniforms[k].value; if (v?.isTexture) v.dispose(); } m.dispose(); };
    this.scene.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(mt); if (o.isInstancedMesh) o.dispose(); if (o.isSkinnedMesh) o.skeleton?.dispose(); if (o.shadow?.map) o.shadow.map.dispose(); }); this.scene.clear(); this.timers.length = 0;
  }
}
export { THREE, clamp, damp };
