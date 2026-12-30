// Motor de sonido: mezcla, reverberación, efectos con posición, voces de caricatura y música por capas.
import workerSrc from 'worker:./synth.worker.js';
import { render } from './synth.worker.js';
import { SR } from './synth.js';
import { clamp } from './math.js';
import { Music } from './music.js';

const VOICES = [150, 215, 285, 345, 120, 98, 400, 250];
export class AudioEngine {
  constructor() { this.ctx = null; this.bufs = new Map(); this.wait = new Map(); this.id = 0; this.vol = { music: 0.7, sfx: 0.9 }; this.loops = new Map(); this.listener = null; this.last = new Map(); this.music = new Music(this); this.muted = false; }
  unlock() {
    if (this.ctx) { if (this.ctx.state !== 'running') this.ctx.resume?.().catch(() => {}); return; }
    try {
      const C = window.AudioContext || window.webkitAudioContext; if (!C) return; try { if (navigator.audioSession) navigator.audioSession.type = 'ambient'; } catch { /* no disponible */ }
      const c = (this.ctx = new C({ latencyHint: 'interactive' })); this.master = c.createGain(); const comp = c.createDynamicsCompressor(); comp.threshold.value = -12; comp.knee.value = 14; comp.ratio.value = 5; comp.attack.value = 0.004; comp.release.value = 0.2; this.master.connect(comp); comp.connect(c.destination); this.master.gain.value = 0.9;
      this.gM = c.createGain(); this.duckG = c.createGain(); this.gM.connect(this.duckG); this.duckG.connect(this.master); this.gS = c.createGain(); this.gS.connect(this.master); this.lp = c.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.frequency.value = 20000; this.gMi = c.createGain(); this.gMi.connect(this.lp); this.lp.connect(this.gM);
      const len = Math.floor(c.sampleRate * 2.1), ir = c.createBuffer(2, len, c.sampleRate); for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); let y = 0; for (let i = 0; i < len; i++) { const t = i / len, n = (Math.random() * 2 - 1) * (1 - t) ** 3.4; y += (n - y) * (0.85 - t * 0.6); d[i] = y * (i < 400 ? i / 400 : 1); } }
      this.rev = c.createConvolver(); this.rev.buffer = ir; this.revG = c.createGain(); this.revG.gain.value = 0.55; this.rev.connect(this.revG); this.revG.connect(this.master); this.setVol(); if (c.state !== 'running') c.resume?.().catch(() => {}); this.music.wake();
    } catch { this.ctx = null; }
  }
  setVol(v) { Object.assign(this.vol, v); if (!this.ctx) return; const t = this.ctx.currentTime; this.gM.gain.setTargetAtTime(this.vol.music ** 1.5 * 0.85, t, 0.05); this.gS.gain.setTargetAtTime(this.vol.sfx ** 1.5, t, 0.05); }
  suspend() { this.ctx?.suspend?.().catch(() => {}); } resume() { if (this.ctx) this.ctx.resume?.().catch(() => {}); }
  // ——— Sonidos calculados ———
  _worker() { if (this.w !== undefined) return this.w; try { const u = URL.createObjectURL(new Blob([workerSrc], { type: 'text/javascript' })); this.w = new Worker(u); this.w.onmessage = (e) => this._got(e.data.id, e.data.b); this.w.onerror = () => { this.w = null; for (const [id, r] of this.wait) if (!r.done) this._slow(id, r); }; } catch { this.w = null; } return this.w; }
  _slow(id, r) { (this.q ||= []).push([id, r]); if (!this.qt) { const f = () => { const x = this.q.shift(); if (!x) { this.qt = null; return; } this._got(x[0], render(x[1].kind, x[1].name, x[1].arg)); this.qt = setTimeout(f, 4); }; this.qt = setTimeout(f, 4); } }
  _got(id, b) { const r = this.wait.get(id); if (!r) return; this.wait.delete(id); this.raw ||= new Map(); const c = this.ctx; if (!c) { this.raw.set(r.key, b); } else this.bufs.set(r.key, this._mk(b)); r.res(); }
  _mk(b) { const a = this.ctx.createBuffer(1, b.length, SR); a.copyToChannel(b, 0); return a; }
  need(kind, name, arg) { // pide un sonido y regresa una promesa
    const key = kind + name + (arg ?? ''); if (this.bufs.has(key) || this.raw?.has(key)) return Promise.resolve(); const p = (this.pend ||= new Map()).get(key); if (p) return p; const id = ++this.id, r = { key, kind, name, arg }; const pr = new Promise((res) => (r.res = () => { this.pend.delete(key); res(); })); this.pend.set(key, pr); this.wait.set(id, r); const w = this._worker(); if (w) w.postMessage({ id, kind, name, arg }); else this._slow(id, r); return pr;
  }
  buf(kind, name, arg) { const key = kind + name + (arg ?? ''); let b = this.bufs.get(key); if (b) return b; const r = this.raw?.get(key); if (r && this.ctx) { b = this._mk(r); this.raw.delete(key); this.bufs.set(key, b); return b; } this.need(kind, name, arg); return null; }
  warm(list) { return Promise.all(list.map((n) => this.need('s', n))); }
  // ——— Reproducir ———
  play(name, o = {}) {
    const c = this.ctx; if (!c || c.state !== 'running' || this.muted) return null; const now = c.currentTime, lk = this.last.get(name) || 0; if (now - lk < (o.gap ?? 0.03)) return null; const b = this.buf('s', name); if (!b) return null; this.last.set(name, now);
    let v = o.v ?? 1, pan = o.pan ?? 0; if (o.at && this.listener) { const L = this.listener, dx = o.at.x - L.x, dy = (o.at.y || 0) - (L.y || 0), dz = o.at.z - L.z, d = Math.hypot(dx, dy, dz), R = o.range ?? 40; if (d > R) return null; v *= (1 - d / R) ** 1.6; pan = d > 0.5 ? clamp((dx * L.rx + dz * L.rz) / d, -1, 1) * 0.8 : 0; } if (v < 0.01) return null;
    const s = c.createBufferSource(); s.buffer = b; s.playbackRate.value = (o.p ?? 1) * (o.jit === 0 ? 1 : 1 + (Math.random() - 0.5) * (o.jit ?? 0.08)); const g = c.createGain(); g.gain.value = v * 0.8; s.connect(g); let n = g; if (Math.abs(pan) > 0.02 && c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = pan; g.connect(p); n = p; } n.connect(this.gS); if (o.rv) { const r = c.createGain(); r.gain.value = o.rv; n.connect(r); r.connect(this.rev); } s.start(now + (o.d ?? 0)); return { s, g };
  }
  // Sonido continuo con volumen y tono ajustables (viento, rodar, lava…)
  loop(name, v, p = 1) {
    const c = this.ctx; if (!c) return; let l = this.loops.get(name); if (!l) { if (v < 0.01) return; const b = this.buf('s', name); if (!b) return; const s = c.createBufferSource(), g = c.createGain(); s.buffer = b; s.loop = true; g.gain.value = 0; s.connect(g); g.connect(this.gS); s.start(); l = { s, g }; this.loops.set(name, l); } l.g.gain.setTargetAtTime(v, c.currentTime, 0.12); l.s.playbackRate.setTargetAtTime(p, c.currentTime, 0.1);
  }
  stopLoops() { for (const l of this.loops.values()) { try { l.g.gain.setTargetAtTime(0, this.ctx.currentTime, 0.1); l.s.stop(this.ctx.currentTime + 0.5); } catch { /* ya terminó */ } } this.loops.clear(); }
  babble(voice, ch) { const c = this.ctx; if (!c || c.state !== 'running') return; const f = VOICES[voice % VOICES.length], v = 'aeiou'['aáeéiíoóuúü'.indexOf(ch.toLowerCase()) >= 0 ? Math.min(4, Math.floor('aáeéiíoóuúü'.indexOf(ch.toLowerCase()) / 2)) : ch.charCodeAt(0) % 5], b = this.buf('v', v, f); if (!b) return; const s = c.createBufferSource(), g = c.createGain(); s.buffer = b; s.playbackRate.value = 0.9 + ((ch.charCodeAt(0) * 7) % 12) / 45 + Math.random() * 0.05; g.gain.value = 0.5; s.connect(g); g.connect(this.gS); s.start(); }
  duck(v = 0.4, t = 0.5) { if (!this.ctx) return; const g = this.duckG.gain, n = this.ctx.currentTime; g.cancelScheduledValues(n); g.setTargetAtTime(v, n, 0.03); g.setTargetAtTime(1, n + t, 0.25); }
  muffle(on) { if (this.ctx) this.lp.frequency.setTargetAtTime(on ? 620 : 20000, this.ctx.currentTime, 0.12); }
  setListener(cam) { const e = cam.matrixWorld.elements; this.listener = { x: e[12], y: e[13], z: e[14], rx: e[0], rz: e[2] }; }
}
