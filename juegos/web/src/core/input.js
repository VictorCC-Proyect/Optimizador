// Controles táctiles: palanca flotante, cámara con el dedo, toques, deslizar y botones. También teclado y ratón.
import { clamp, hyp } from './math.js';
export class Input {
  constructor(el) {
    this.el = el; this.keys = new Set(); this.pointers = new Map(); this.handlers = {}; this.reset();
    const o = { passive: false };
    el.addEventListener('pointerdown', (e) => this._down(e), o); el.addEventListener('pointermove', (e) => this._move(e), o); for (const n of ['pointerup', 'pointercancel']) el.addEventListener(n, (e) => this._up(e, n === 'pointercancel'), o);
    for (const n of ['touchstart', 'touchmove', 'gesturestart', 'contextmenu', 'dblclick']) document.addEventListener(n, (e) => { if (!e.target.closest?.('.scroll')) e.preventDefault(); }, o);
    addEventListener('keydown', (e) => { if (e.repeat) return; this.keys.add(e.code); this._emit('key', e.code); if (this.keyBtn[e.code]) this.press(this.keyBtn[e.code]); if (/Arrow|Space/.test(e.code)) e.preventDefault(); }); addEventListener('keyup', (e) => { this.keys.delete(e.code); if (this.keyBtn[e.code]) this.release(this.keyBtn[e.code]); });
    addEventListener('blur', () => this.clear());
  }
  // mode: 'stick' (palanca izq. + cámara der.), 'free' (solo eventos), stickFull = palanca en toda la pantalla
  reset() { this.mode = 'free'; this.stickFull = false; this.joy = { x: 0, y: 0, m: 0, on: false, cx: 0, cy: 0, px: 0, py: 0 }; this.look = { x: 0, y: 0 }; this.pinch = 1; this.btn = {}; this.pressed = new Set(); this.released = new Set(); this.keyBtn = {}; this.handlers = {}; this.pointers.clear(); this.stickEl?.remove(); this.stickEl = null; this.enabled = true; this.virtual = null; }
  clear() { this.pointers.clear(); this.joy.on = false; this.joy.x = this.joy.y = this.joy.m = 0; this.keys.clear(); for (const b in this.btn) this.btn[b] = false; if (this.stickEl) this.stickEl.classList.remove('on'); }
  on(ev, fn) { (this.handlers[ev] ||= []).push(fn); return this; }
  _emit(ev, ...a) { if (this.enabled) for (const f of this.handlers[ev] || []) f(...a); }
  useStick(full = false) { this.mode = 'stick'; this.stickFull = full; if (!this.stickEl) { this.stickEl = document.createElement('div'); this.stickEl.className = 'stick'; this.stickEl.innerHTML = '<i></i>'; document.getElementById('ui').prepend(this.stickEl); } return this; }
  _down(e) {
    e.preventDefault(); try { this.el.setPointerCapture(e.pointerId); } catch { /* puntero ya suelto */ }
    const p = { id: e.pointerId, x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t: performance.now(), role: 'free', moved: 0, lx: e.clientX, ly: e.clientY, swiped: false }; this.pointers.set(p.id, p);
    if (this.mode === 'stick') { if ((this.stickFull || p.x < innerWidth * 0.48) && !this.joy.on) { p.role = 'joy'; Object.assign(this.joy, { on: true, cx: p.x, cy: p.y, x: 0, y: 0, m: 0 }); this._drawStick(p.x, p.y); } else p.role = 'look'; }
    this._emit('down', p);
  }
  _move(e) {
    const p = this.pointers.get(e.pointerId); if (!p) return; const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY; p.moved += Math.abs(dx) + Math.abs(dy);
    if (p.role === 'joy') { const j = this.joy, R = 56; let x = p.x - j.cx, y = p.y - j.cy; const l = hyp(x, y); if (l > R * 1.35) { j.cx += x * (1 - (R * 1.35) / l); j.cy += y * (1 - (R * 1.35) / l); x = p.x - j.cx; y = p.y - j.cy; } const m = hyp(x, y), k = clamp((m - 5) / (R - 5)); j.x = m ? (x / m) * k : 0; j.y = m ? (-y / m) * k : 0; j.m = k; this._drawStick(p.x, p.y); }
    else if (p.role === 'look') { this.look.x += dx; this.look.y += dy; }
    if (!p.swiped && hyp(p.x - p.sx, p.y - p.sy) > 26 && performance.now() - p.t < 420) { p.swiped = true; const X = p.x - p.sx, Y = p.y - p.sy; this._emit('swipe', Math.abs(X) > Math.abs(Y) ? (X > 0 ? 'right' : 'left') : Y > 0 ? 'down' : 'up', p); }
    this._emit('move', p, dx, dy);
  }
  _up(e, cancel) {
    const p = this.pointers.get(e.pointerId); if (!p) return; this.pointers.delete(e.pointerId);
    if (p.role === 'joy') { Object.assign(this.joy, { on: false, x: 0, y: 0, m: 0 }); this.stickEl?.classList.remove('on'); }
    if (!cancel && p.moved < 14 && performance.now() - p.t < 320) this._emit('tap', p); this._emit('up', p);
  }
  _drawStick(x, y) { const s = this.stickEl; if (!s) return; const j = this.joy; s.classList.add('on'); s.style.transform = `translate(${j.cx}px,${j.cy}px)`; let dx = x - j.cx, dy = y - j.cy; const l = hyp(dx, dy), R = 46; if (l > R) { dx *= R / l; dy *= R / l; } s.firstChild.style.transform = `translate(${dx}px,${dy}px)`; }
  // Botones virtuales
  press(n) { if (!this.btn[n]) { this.btn[n] = true; this.pressed.add(n); this._emit('press', n); } }
  release(n) { if (this.btn[n]) { this.btn[n] = false; this.released.add(n); this._emit('release', n); } }
  hit(n) { return this.enabled && this.pressed.has(n); }
  held(n) { return this.enabled && !!this.btn[n]; }
  bind(map) { Object.assign(this.keyBtn, map); return this; }
  // Vector de movimiento (palanca o teclado)
  get move() {
    if (!this.enabled) return { x: 0, y: 0, m: 0 }; if (this.virtual) return this.virtual; if (this.joy.on) return this.joy; const k = this.keys; let x = (k.has('KeyD') || k.has('ArrowRight') ? 1 : 0) - (k.has('KeyA') || k.has('ArrowLeft') ? 1 : 0), y = (k.has('KeyW') || k.has('ArrowUp') ? 1 : 0) - (k.has('KeyS') || k.has('ArrowDown') ? 1 : 0); const l = hyp(x, y); if (l > 1) { x /= l; y /= l; } return { x, y, m: Math.min(1, l) };
  }
  takeLook() { const l = { x: this.look.x, y: this.look.y }; this.look.x = this.look.y = 0; return this.enabled ? l : { x: 0, y: 0 }; }
  endFrame() { this.pressed.clear(); this.released.clear(); }
}
