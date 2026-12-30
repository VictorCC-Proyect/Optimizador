// Corazón de la app: dibujo, bucle, cambio de escenas, pausa, ajustes, resolución adaptable y resultados.
import * as THREE from 'three';
import { AudioEngine } from './audio.js';
import { Input } from './input.js';
import { UI } from './ui.js';
import { save } from './save.js';
import { Post } from '../gfx/post.js';
import { paintShared } from '../gfx/paint.js';
import { clearBipedCache } from '../gfx/biped.js';
import { clearQuadCache } from '../gfx/quad.js';
import { clearBugCache } from '../gfx/bugs.js';
import { setHaptics, orientation, keepAwake, nativeReady, haptic } from './native.js';
import { clamp } from './math.js';

const _v = new THREE.Vector3();
const CAPS = { alta: 2.5, media: 1.7, baja: 1.25, auto: 2.15 };
export class App {
  constructor() {
    this.testing = /test/.test(location.hash); this.canvas = document.getElementById('view'); this.save = save;
    const r = (this.r = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: this.testing }));
    r.toneMapping = THREE.NoToneMapping; r.outputColorSpace = THREE.LinearSRGBColorSpace; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.setPixelRatio(1); r.info.autoReset = false; r.setClearColor(0x12082a, 1);
    this.audio = new AudioEngine(); this.input = new Input(this.canvas); this.ui = new UI(this); this.post = new Post(r); this.scene = null; this.paused = false; this.hs = 0; this.slowT = 0; this.slowK = 1; this.t = 0; this.games = {}; this.busy = false;
    this.dpr = 2; this.adT = 0; this.adOk = 0; this.fails = 0; this.ema = 16.7; this.applySettings(); this.resize();
    addEventListener('resize', () => this.resize()); addEventListener('orientationchange', () => setTimeout(() => this.resize(), 120));
    document.addEventListener('visibilitychange', () => { if (document.hidden) { this.audio.suspend(); if (this.scene?.playing && !this.paused && !this.ui.blocked) this.pauseMenu(); } else { this.audio.resume(); this.last = performance.now(); if (this.lost) location.reload(); } });
    this.canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.lost = true; save.flush(); if (!document.hidden) setTimeout(() => location.reload(), 300); });
    this.canvas.addEventListener('pointerdown', () => this.audio.unlock()); addEventListener('keydown', (e) => { this.audio.unlock(); if (e.code === 'Escape' && this.scene?.playing && !this.paused && !this.ui.blocked) this.pauseMenu(); });
    this.last = performance.now(); this._f = (n) => this.frame(n); requestAnimationFrame(this._f); nativeReady();
  }
  get w() { return innerWidth; } get h() { return innerHeight; } get portrait() { return innerHeight > innerWidth; }
  get lowq() { return save.d.set.quality === 'baja'; }
  applySettings() { const s = save.d.set; this.audio.setVol({ music: s.music, sfx: s.sfx }); setHaptics(s.haptics); orientation(s.orient); const cap = Math.min(CAPS[s.quality] || 2, Math.max(1, devicePixelRatio || 1)); if (this.q !== s.quality) { this.q = s.quality; this.dpr = this.testing ? devicePixelRatio : Math.min(cap, s.quality === 'auto' ? 2 : cap); this.fails = 0; if (this.post) this.resize(); } this.cap = cap; }
  resize() { const W = Math.round(this.w * this.dpr), H = Math.round(this.h * this.dpr); if (W < 4 || H < 4) return; this.r.setSize(W, H, false); this.post.setSize(W, H); this.input.stickEl?.classList.remove('on'); const s = this.scene; if (s) { s.cam.aspect = this.w / this.h; s.resize?.(this.w, this.h); s.cam.updateProjectionMatrix(); } this.ui.onResize?.(); }
  // Baja o sube la resolución según qué tan fluido va.
  adapt(ms) {
    if (this.q !== 'auto' || this.busy || ms > 90 || window.__LPM__) return; this.ema += (ms - this.ema) * 0.04; this.adT += ms / 1000; if (this.adT < 1.4) return;
    if (this.ema > 19.4 && this.dpr > 1.2) { this.dpr = Math.max(1.2, this.dpr * (this.ema > 26 ? 0.8 : 0.89)); this.fails++; this.adT = 0; this.adOk = 0; this.ema = 16.7; this.resize(); } else if (this.ema < 17.4) { this.adOk += ms / 1000; if (this.adOk > 14 + this.fails * 25 && this.dpr < this.cap) { this.dpr = Math.min(this.cap, this.dpr * 1.08); this.adOk = 0; this.adT = 0; this.resize(); } }
  }
  frame(now) { requestAnimationFrame(this._f); const ms = now - this.last; this.last = now; if (this.testing || document.hidden || this.lost) return; this.adapt(ms); this.step(Math.min(ms / 1000, 0.05)); this.draw(); }
  step(dt) {
    const s = this.scene; this.t += dt; if (!s || !s.ready) { this.input.endFrame(); return; }
    if (!this.paused) { let k = 1; if (this.hs > 0) { this.hs -= dt; k = 0.03; } else if (this.slowT > 0) { this.slowT -= dt; k = this.slowK; } const d = dt * k; s.time += d; s.real += dt; s.dt = d; this.post.decay(dt); s.update(d, dt); s.after(d, dt); if (s.playing) save.d.stats.time += dt; }
    this.input.endFrame();
  }
  draw() { const s = this.scene; if (!s || !s.ready || this.lost) return; this.r.info.reset(); paintShared().uTime.value = s.time; s.draw(); }
  steps(n, dt = 1 / 60) { for (let i = 0; i < n; i++) this.step(dt); }
  hitstop(t = 0.07) { this.hs = Math.max(this.hs, t); } slow(k = 0.3, t = 0.5) { this.slowK = k; this.slowT = t; }
  // Punto del mundo → pixeles de la pantalla
  project(v) { _v.copy(v).project(this.scene.cam); return { x: (_v.x * 0.5 + 0.5) * this.w, y: (-_v.y * 0.5 + 0.5) * this.h, z: _v.z }; }
  yield() { return new Promise((r) => (this.testing ? setTimeout(r, 0) : requestAnimationFrame(() => setTimeout(r, 0)))); }
  // ——— Escenas ———
  async go(make, o = {}) {
    if (this.busy) return; this.busy = true; this.input.reset(); await this.ui.irisTo(0, 380); this.audio.stopLoops(); this.kill(); if (o.title) this.ui.loading(o.title, o.tip, o.font); await this.yield(); await this.yield();
    const s = make(); this.scene = s; const T = performance.now();
    try { if (!s.loaded) { s._setup(); await s.load(async (f) => { this.ui.progress(f); await this.yield(); }); s.loaded = true; } s.cam.aspect = this.w / this.h; s.resize?.(this.w, this.h); s.cam.updateProjectionMatrix(); s.scene.updateMatrixWorld(true); this.ui.progress(0.97); await this.yield(); if (!this.testing) { this.post.mFinal.uniforms.tScene.value = null; this.r.compile(s.scene, s.cam); } } catch (e) { console.error(e); this.error = e; if (this.testing) throw e; }
    s.ready = true; this.ui.progress(1); this.hs = this.slowT = 0; this.paused = false; this.audio.muffle(false); s.update(1 / 60, 1 / 60); s.after(1 / 60, 1 / 60); this.draw(); if (!this.testing) { await this.yield(); this.draw(); } const min = o.title && !this.testing ? 900 - (performance.now() - T) : 0; if (min > 0) await new Promise((r) => setTimeout(r, min)); this.ui.loading(null); this.last = performance.now(); this.ema = 16.7; this.adT = 0; this.busy = false; s.start?.(); keepAwake(true); await this.ui.irisTo(1, 520); return s;
  }
  kill() { const s = this.scene; if (!s) return; s.ready = false; s.playing = false; this.scene = null; this.ui.clear(); this.ui.hintEl = null; if (s.keep) { s.sleep?.(); this.post.reset(); this.post.over = null; return; } try { s.dispose(); } catch (e) { console.error(e); } s._free(); clearBipedCache(); clearQuadCache(); clearBugCache(); this.r.renderLists.dispose(); this.post.reset(); this.post.over = null; }
  // ——— Pausa ———
  async pauseMenu(o = {}) {
    const s = this.scene; if (!s || this.paused || this.busy) return; this.paused = true; this.input.clear(); this.audio.muffle(true); this.audio.stopLoops(); const v = await this.ui.pause({ ...(s.pauseOpts?.() || {}), ...o }); this.audio.muffle(false); save.flush();
    if (v === 'retry') return s.retry ? s.retry() : this.play(s.gid, s.args); if (v === 'exit') return this.home(); this.paused = false; if (v !== 'go') s.onPause?.(v);
  }
  play(id, args = {}) { const g = this.games[id]; const d = save.game(id); d.plays++; save.d.stats.plays++; save.touch(); return this.go(() => { const s = new g.scene(this, args); s.gid = id; s.args = args; s.meta = g; return s; }, { title: g.title, tip: g.tips?.[Math.floor(Math.random() * g.tips.length)], font: g.font }); }
  home() { return this.go(this.homeScene, {}); }
  // Guarda el resultado, reparte cacaos y muestra la ventana final. medals = [bronce, plata, oro, obsidiana]
  async finish(o) {
    const s = this.scene, id = s.gid, g = save.game(id), sc = o.score ?? 0, m = o.medal ?? (o.medals ? o.medals.reduce((a, v, i) => ((o.less ? sc <= v : sc >= v) ? i + 1 : a), 0) : 0), key = o.key ? 'best_' + o.key : 'best', old = g[key] || 0, isBest = o.score !== undefined && (o.less ? !old || sc < old : sc > old) && sc > 0; if (isBest) g[key] = sc; const up = Math.max(0, m - (g.medal || 0)); if (m > (g.medal || 0)) g.medal = m;
    s.playing = false; const cacao = Math.round((o.cacao ?? 0) + up * 60); if (cacao) save.addCacao(cacao); save.touch(); this.daily(id, m, sc); this.audio.play(o.win === false ? 'derrota' : 'victoria'); haptic(o.win === false ? 'error' : 'success'); this.audio.music.setLevel(0);
    const v = await this.ui.results({ ...o, medal: m, isBest, cacao }); if (v === 'exit') return this.home(); if (v === 'retry') return s.retry ? s.retry() : this.play(id, s.args); if (v === 'next' && o.onNext) return o.onNext(); return v;
  }
  daily(id, m) { const d = save.d.daily, t = dailyOf(this.gameIds); if (d.done && d.day === t.day) return; if (id === t.id && m >= 1) { const y = new Date(Date.now() - 864e5).toISOString().slice(0, 10); d.streak = d.last === y ? d.streak + 1 : 1; d.last = t.day; d.day = t.day; d.done = true; save.addCacao(100 + Math.min(6, d.streak - 1) * 25); this.ui.toast(`¡Reto del día cumplido! Racha: ${d.streak}`, { icon: 'fire', dur: 3400 }); } }
  get gameIds() { return Object.keys(this.games); }
}
// Reto del día: cambia solo con la fecha, sin internet.
export function dailyOf(ids) { const day = new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10); let h = 7; for (const c of day) h = (h * 31 + c.charCodeAt(0)) >>> 0; return { day, id: ids[h % ids.length] }; }
export { clamp };
