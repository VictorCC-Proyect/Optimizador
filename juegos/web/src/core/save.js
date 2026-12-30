// Partida guardada: en el iPhone la guarda la app; en el navegador, localStorage.
import { isNative, nativeSave } from './native.js';
const KEY = 'alebria.v1';
const DEF = () => ({ v: 1, cacao: 0, xp: 0, hero: null, owned: {}, games: {}, seen: {}, ach: {}, daily: { day: '', streak: 0, done: false }, set: { music: 0.7, sfx: 0.9, haptics: true, quality: 'auto', orient: 'any', fps: false, invert: false, sens: 1 }, stats: { time: 0, plays: 0 } });
const merge = (a, b) => { for (const k in b) if (b[k] && typeof b[k] === 'object' && !Array.isArray(b[k]) && a[k] && typeof a[k] === 'object') merge(a[k], b[k]); else a[k] = b[k]; return a; };
class Save {
  constructor() {
    this.d = DEF(); let raw = null;
    try { raw = window.__ALEBRIA_SAVE__ || localStorage.getItem(KEY); if (typeof raw === 'string') raw = JSON.parse(raw); } catch { raw = null; }
    if (raw && raw.v) merge(this.d, raw); this.t = null;
    if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => { if (document.hidden) this.flush(); });
  }
  touch() { if (!this.t) this.t = setTimeout(() => this.flush(), 700); }
  flush() { clearTimeout(this.t); this.t = null; const s = JSON.stringify(this.d); if (isNative) nativeSave(s); try { localStorage.setItem(KEY, s); } catch { /* lleno o bloqueado */ } }
  game(id, def = {}) { const g = (this.d.games[id] ||= { best: 0, plays: 0, medal: 0 }); for (const k in def) if (g[k] === undefined) g[k] = structuredClone(def[k]); return g; }
  addCacao(n) { this.d.cacao = Math.max(0, Math.round(this.d.cacao + n)); this.touch(); this.onCacao?.(this.d.cacao, n); return this.d.cacao; }
  own(id) { this.d.owned[id] = 1; this.touch(); }
  has(id) { return !!this.d.owned[id]; }
  reset() { const s = this.d.set; this.d = DEF(); this.d.set = s; this.flush(); }
}
export const save = new Save();
