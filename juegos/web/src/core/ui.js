// Interfaz: botones, diálogos con voz de caricatura, avisos, pausa, ajustes y resultados.
import { icon, medalSvg, papel } from './icons.js';
import { haptic, orientation, setHaptics, isNative } from './native.js';
import { save } from './save.js';
import { fmt } from './math.js';

export function h(sel, props, ...kids) {
  const [tag, ...cls] = sel.split('.'); const e = document.createElement(tag || 'div'); if (cls.length) e.className = cls.join(' ');
  if (props && (typeof props !== 'object' || props instanceof Node || Array.isArray(props))) { kids.unshift(props); props = null; }
  for (const k in props || {}) { const v = props[k]; if (k === 'html') e.innerHTML = v; else if (k === 'style') { for (const q in v) q[0] === '-' ? e.style.setProperty(q, v[q]) : (e.style[q] = v[q]); } else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k === 'cls') e.className += ' ' + v; else if (v !== undefined && v !== null && v !== false) e.setAttribute(k, v); }
  for (const c of kids.flat(3)) if (c !== null && c !== undefined && c !== false) e.append(c instanceof Node ? c : document.createTextNode(c)); return e;
}
export const ico = (n, s) => { const e = document.createElement('span'); e.className = 'ico'; e.innerHTML = icon(n, s); return e; };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

export class UI {
  constructor(app) {
    this.app = app; this.root = document.getElementById('ui'); this.hud = h('div.hud'); this.pops = h('div.pops'); this.toasts = h('div.toasts'); this.layer = h('div.layer'); this.iris = document.getElementById('iris'); this.root.append(this.hud, this.pops, this.toasts, this.layer); this.open = 0; this.irisR = 1; this.speed = 1;
  }
  get blocked() { return this.layer.childElementCount > 0; }
  // Toque seguro: responde al soltar dentro del botón, con sonido y vibración.
  tap(el, fn, o = {}) {
    let on = false; const set = (v) => { on = v; el.classList.toggle('down', v); };
    el.addEventListener('pointerdown', (e) => { e.stopPropagation(); set(true); this.app.audio.unlock(); if (o.fast) { this.app.audio.play(o.snd ?? 'tap'); haptic(o.hap ?? 'light'); fn(e); } });
    el.addEventListener('pointerup', (e) => { e.stopPropagation(); if (!on) return; set(false); if (!o.fast) { const r = el.getBoundingClientRect(); if (e.clientX > r.left - 14 && e.clientX < r.right + 14 && e.clientY > r.top - 14 && e.clientY < r.bottom + 14 && !(el._sx !== undefined && Math.hypot(e.clientX - el._sx, e.clientY - el._sy) > 12)) { this.app.audio.play(o.snd ?? 'tap'); haptic(o.hap ?? 'light'); fn(e); } } });
    if (o.scroll) el.addEventListener('pointerdown', (e) => { el._sx = e.clientX; el._sy = e.clientY; }); for (const n of ['pointercancel', 'pointerleave']) el.addEventListener(n, () => set(false)); return el;
  }
  btn(label, fn, o = {}) { const b = h('button.btn' + (o.cls ? '.' + o.cls : ''), { type: 'button', 'aria-label': o.aria ?? (typeof label === 'string' ? label : undefined) }, o.icon && ico(o.icon, o.isz ?? 22), label && h('span', label)); return this.tap(b, fn, o); }
  // ——— HUD ———
  clear() { this.hud.replaceChildren(); this.pops.replaceChildren(); this.toasts.replaceChildren(); this.layer.replaceChildren(); this.hud.className = 'hud'; this.open = 0; }
  addPause(fn) { const b = this.btn('', () => (fn ? fn() : this.app.pauseMenu()), { icon: 'pause', cls: 'round.pausebtn', aria: 'Pausa' }); this.hud.append(b); return b; }
  // Botones de acción: [{id, icon, label, color, x, y, size}] con x,y desde la esquina inferior derecha.
  actions(list) {
    const box = h('div.actions'); this.act = {};
    for (const a of list) { const b = h('div.abtn', { style: { right: a.x + 'px', bottom: a.y + 'px', width: a.size + 'px', height: a.size + 'px', '--c': a.color || '#ff9d1c' }, role: 'button', 'aria-label': a.label }, h('i.cd'), ico(a.icon, a.size * 0.5), a.label && h('b', a.label)); const I = this.app.input; const dn = (e) => { e.preventDefault(); e.stopPropagation(); this.app.audio.unlock(); try { b.setPointerCapture(e.pointerId); } catch { /* ya suelto */ } b.classList.add('down'); I.press(a.id); haptic('soft'); }, up = (e) => { e.stopPropagation(); b.classList.remove('down'); I.release(a.id); }; b.addEventListener('pointerdown', dn); b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up); box.append(b); this.act[a.id] = b; if (a.key) I.bind({ [a.key]: a.id }); }
    this.hud.append(box); return this.act;
  }
  cooldown(id, f) { const b = this.act?.[id]; if (b) { b.style.setProperty('--f', f.toFixed(3)); b.classList.toggle('off', f > 0.001); } }
  toast(text, o = {}) { const t = h('div.toast' + (o.cls ? '.' + o.cls : ''), o.icon && ico(o.icon, 22), o.html ? h('span', { html: o.html }) : h('span', text)); this.toasts.append(t); while (this.toasts.childElementCount > 3) this.toasts.firstChild.remove(); setTimeout(() => t.classList.add('out'), o.dur ?? 2300); setTimeout(() => t.remove(), (o.dur ?? 2300) + 400); return t; }
  banner(title, sub, o = {}) { const b = h('div.banner' + (o.cls ? '.' + o.cls : ''), o.papel !== false && h('div', { html: papel(7) }), sub && !o.subBelow && h('small', sub), h('h2', { style: o.font ? { fontFamily: o.font } : {} }, title), sub && o.subBelow && h('small', sub)); this.pops.append(b); const d = o.dur ?? 2600; setTimeout(() => b.classList.add('out'), d); setTimeout(() => b.remove(), d + 600); return b; }
  // Texto que salta en la pantalla (x,y en pixeles)
  pop(x, y, text, cls = '') { if (this.pops.childElementCount > 26) return; const p = h('div.pop' + (cls ? '.' + cls : ''), { style: { left: x + 'px', top: y + 'px' } }, text); this.pops.append(p); setTimeout(() => p.remove(), 900); return p; }
  pop3(v, text, cls) { const p = this.app.project(v); if (p.z < 1) return this.pop(p.x, p.y, text, cls); }
  hint(text, o = {}) { this.hintEl?.remove(); if (!text) return; const e = (this.hintEl = h('div.hint', o.gesture && h('div.gest.' + o.gesture, h('i')), o.icon && ico(o.icon, 26), h('span', text))); this.pops.append(e); if (o.dur) setTimeout(() => { e.classList.add('out'); setTimeout(() => e.remove(), 350); }, o.dur); return e; }
  // ——— Diálogos ———
  // lines: [{who, name, color, text, voice, mood}]; onLine se usa para mover la cámara y la boca.
  async dialog(lines, o = {}) {
    const I = this.app.input, prev = I.enabled, dim = this.hud.classList.contains('dim'); I.enabled = false; I.clear(); this.hud.classList.add('dim'); const nm = h('div.dn'), tx = h('p'), nx = h('i.next'), box = h('div.dialog', nm, tx, nx), skip = this.btn('Saltar', () => { sk = true; go?.(); }, { cls: 'skip' }), wrap = h('div.dwrap', box, lines.length > 2 && skip); this.layer.append(wrap); let go = null, sk = false; const onTap = (e) => { e.stopPropagation(); go?.(); }; wrap.addEventListener('pointerdown', onTap); this.advance = () => go?.();
    for (const l of lines) {
      if (sk) break; if (typeof l === 'function') { await l(); continue; } o.onLine?.(l); l.on?.(); nm.textContent = l.name || ''; nm.style.setProperty('--c', l.color || '#ff9d1c'); nm.style.display = l.name ? '' : 'none'; box.classList.toggle('narr', !l.name); box.classList.remove('in'); void box.offsetWidth; box.classList.add('in'); nx.classList.remove('on'); tx.textContent = '';
      const s = l.text, chars = [...s]; let i = 0, fast = this.app.testing; tx.replaceChildren(...chars.map((c) => h('span', c))); const sp = tx.children; go = () => { fast = true; };
      while (i < chars.length && !sk) { const n = fast ? chars.length : this.app.testing ? chars.length : 1; for (let k = 0; k < n && i < chars.length; k++, i++) sp[i].classList.add('v'); if (!fast) { const c = chars[i - 1]; if (/[a-záéíóúñü]/i.test(c) && i % 2 === 0) { this.app.audio.babble(l.voice ?? 1, c); l.who && (l.who.talk = 0.35 + Math.random() * 0.65); } else if (/[\s.,;:!?…]/.test(c) && l.who) l.who.talk = 0; await wait(/[.!?…]/.test(c) ? 150 : /[,;:]/.test(c) ? 90 : 21); } }
      if (l.who) l.who.talk = 0; if (sk) break; nx.classList.add('on'); await new Promise((r) => { go = r; if (this.app.testing && !this.hold) setTimeout(r, 0); else if (l.auto) setTimeout(r, l.auto); }); this.app.audio.play('tick'); go = null;
    }
    wrap.classList.add('out'); setTimeout(() => wrap.remove(), 180); this.advance = null; if (!dim) this.hud.classList.remove('dim'); I.enabled = prev; I.clear();
  }
  choose(title, options, o = {}) { // tarjetas para escoger
    return new Promise((res) => { const w = h('div.modal' + (o.cls ? '.' + o.cls : ''), h('div.sheet.pick', h('div', { html: papel(7) }), title && h('h3', title), o.sub && h('p.sub', o.sub), h('div.cards', options.map((c, i) => { const el = h('button.card' + (c.cls ? '.' + c.cls : ''), { type: 'button', style: { '--c': c.color || '#ff9d1c', '--i': i } }, h('div.cico', { html: c.svg || icon(c.icon || 'star', 40) }), h('b', c.title), c.text && h('span', c.text), c.tag && h('em', c.tag)); return this.tap(el, () => { w.classList.add('out'); setTimeout(() => w.remove(), 200); res(c.value ?? i); }, { snd: 'pick', hap: 'medium' }); })), o.extra)); this.layer.append(w); this.pickNow = (i) => { w.remove(); res(options[i].value ?? i); }; });
  }
  // ——— Pausa y ajustes ———
  pause(o = {}) {
    return new Promise((res) => {
      const close = (v) => { m.classList.add('out'); setTimeout(() => m.remove(), 180); res(v); };
      const m = h('div.modal', h('div.sheet', h('div', { html: papel(7) }), h('h3', o.title || 'Pausa'), o.info, h('div.col', this.btn('Seguir', () => close('go'), { icon: 'play', cls: 'main' }), o.retry !== false && this.btn('Empezar de nuevo', () => close('retry'), { icon: 'retry' }), (o.extra || []).map((e) => this.btn(e.label, () => close(e.value), { icon: e.icon })), this.btn('Ajustes', async () => { m.style.display = 'none'; await this.settings(); m.style.display = ''; }, { icon: 'gear' }), this.btn('Salir al menú', () => close('exit'), { icon: 'home' }))));
      this.layer.append(m);
    });
  }
  settings() {
    return new Promise((res) => {
      const s = save.d.set; if (s.sensN === undefined) s.sensN = 0.5; const A = this.app, upd = () => { A.applySettings(); save.touch(); };
      const slider = (label, key, ic) => { const f = h('i'), tr = h('div.track', f), row = h('div.row', ico(ic, 22), h('span', label), tr); const set = (e) => { const r = tr.getBoundingClientRect(); s[key] = Math.round(Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)) * 20) / 20; f.style.width = s[key] * 100 + '%'; upd(); }; f.style.width = s[key] * 100 + '%'; let on = false; tr.addEventListener('pointerdown', (e) => { on = true; tr.setPointerCapture(e.pointerId); set(e); }); tr.addEventListener('pointermove', (e) => on && set(e)); tr.addEventListener('pointerup', () => { on = false; A.audio.play('tap'); }); return row; };
      const seg = (label, key, opts, ic) => { const row = h('div.row.seg', ico(ic, 22), h('span', label), h('div.opts', opts.map(([v, t]) => { const b = h('button', { type: 'button' }, t); if (s[key] === v) b.classList.add('on'); return this.tap(b, () => { s[key] = v; [...b.parentNode.children].forEach((c) => c.classList.toggle('on', c === b)); upd(); }); }))); return row; };
      const m = h('div.modal', h('div.sheet', h('div', { html: papel(7) }), h('h3', 'Ajustes'), h('div.scroll', slider('Música', 'music', 'music'), slider('Efectos', 'sfx', 'sound'), seg('Vibración', 'haptics', [[true, 'Sí'], [false, 'No']], 'bolt'), seg('Gráficos', 'quality', [['auto', 'Auto'], ['alta', 'Alta'], ['media', 'Media'], ['baja', 'Ahorro']], 'eye'), isNative && seg('Pantalla', 'orient', [['any', 'Libre'], ['portrait', 'Vertical'], ['landscape', 'Horizontal']], 'rotate'), slider('Giro de cámara', 'sensN', 'target'), seg('Cámara vertical', 'invert', [[false, 'Normal'], [true, 'Invertida']], 'arrow')), h('div.col', this.btn('Listo', () => { m.remove(); s.sens = 0.4 + (s.sensN ?? 0.5) * 1.2; save.touch(); res(); }, { cls: 'main', icon: 'check' }))));
      this.layer.append(m);
    });
  }
  confirm(title, text, yes = 'Sí', no = 'No') { return new Promise((res) => { const m = h('div.modal', h('div.sheet', h('h3', title), text && h('p.sub', text), h('div.col', this.btn(yes, () => { m.remove(); res(true); }, { cls: 'main' }), this.btn(no, () => { m.remove(); res(false); })))); this.layer.append(m); }); }
  // r: {title, sub, stats:[[etiqueta, valor]], medal, best, isBest, cacao, next, retry, goals:[[texto, hecho]]}
  results(r) {
    return new Promise((res) => {
      const close = (v) => { m.classList.add('out'); setTimeout(() => m.remove(), 180); res(v); }, coin = h('b', '0');
      const m = h('div.modal.res' + (r.win === false ? '.lose' : ''), h('div.sheet', h('div', { html: papel(7) }), r.medal !== undefined && h('div.medal', { html: medalSvg(r.medal, 92) }), h('h3', r.title), r.sub && h('p.sub', r.sub), r.isBest && h('div.newbest', '¡Nuevo récord!'), h('div.stats', (r.stats || []).map(([k, v], i) => h('div', { style: { '--i': i } }, h('span', k), h('b', v)))), r.goals && h('ul.goals', r.goals.map(([t, d]) => h('li' + (d ? '.ok' : ''), ico(d ? 'check' : 'target', 18), t))), r.cacao ? h('div.earn', ico('cacao', 26), coin) : null, h('div.col', r.next && this.btn(r.next, () => close('next'), { cls: 'main', icon: 'arrow' }), r.retry !== false && this.btn(r.retryLabel || 'Otra vez', () => close('retry'), { cls: r.next ? '' : 'main', icon: 'retry' }), r.extra && this.btn(r.extra.label, () => close(r.extra.value), { icon: r.extra.icon }), this.btn('Menú', () => close('exit'), { icon: 'home' }))));
      this.layer.append(m); this.closeRes = close; if (r.cacao) { const t0 = performance.now(), f = () => { const k = Math.min(1, (performance.now() - t0) / 900); coin.textContent = '+' + fmt(r.cacao * (1 - (1 - k) ** 3)); if (k < 1 && coin.isConnected) requestAnimationFrame(f); }; f(); }
    });
  }
  // ——— Transición de flor ———
  irisTo(v, dur = 420) { const c = this.iris, x = c.getContext('2d'), a = this.irisR, t0 = performance.now(); c.style.display = 'block'; this._ir = (this._ir || 0) + 1; const id = this._ir; if (this.app.testing) dur = 1; return new Promise((res) => { const f = () => { if (id !== this._ir) return res(); const k = Math.min(1, (performance.now() - t0) / dur), e = v > a ? k * k : 1 - (1 - k) ** 2; this.irisR = a + (v - a) * e; const w = (c.width = innerWidth), H = (c.height = innerHeight), R = this.irisR * Math.hypot(w, H) * 0.72; x.fillStyle = '#12082a'; x.beginPath(); x.rect(0, 0, w, H); if (R > 1) { const n = 8, rot = this.irisR * 1.6; for (let i = 0; i <= 96; i++) { const q = -(i / 96) * Math.PI * 2, rr = R * (0.86 + 0.14 * Math.abs(Math.cos(q * n / 2 + rot))); const px = w / 2 + Math.cos(q) * rr, py = H / 2 + Math.sin(q) * rr; i ? x.lineTo(px, py) : x.moveTo(px, py); } } x.closePath(); x.fill('evenodd'); if (k < 1) requestAnimationFrame(f); else { if (v >= 1) c.style.display = 'none'; res(); } }; f(); }); }
  loading(title, tip, font) { this.loadEl?.remove(); if (!title) { this.loadEl = null; return; } this.loadBar = h('i'); this.loadEl = h('div.loading', h('div.flower', { html: icon('flower', 74) }), h('h2', { style: font ? { fontFamily: font } : {} }, title), h('div.bar', this.loadBar), tip && h('p', tip)); document.body.append(this.loadEl); }
  progress(f) { if (this.loadBar) this.loadBar.style.width = Math.round(f * 100) + '%'; }
}
export { orientation, setHaptics };
