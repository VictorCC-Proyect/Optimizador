// La parada: cartas para contratar, ficha de cada guardián, caminos, reliquias y estrenos.
import { h, ico } from '../../core/ui.js';
import { icon } from '../../core/icons.js';
import { haptic } from '../../core/native.js';
import { hyp } from '../../core/math.js';
import { GUARDIAS, ELEM, RELIQUIAS, CAMINOS } from './guardias.js';
import { BICHOS } from './bichos.js';
import { JEFES } from './jefes.js';

// Mazorca: la moneda del viaje
export const MZ = (s = 20) => `<svg viewBox="0 0 24 24" width="${s}" height="${s}"><path d="M12 1.6c3.2 1.6 4.8 5 4.8 9.2 0 4.700-1.900 8.600-4.800 10.200-2.900-1.600-4.800-5.500-4.800-10.200 0-4.200 1.600-7.600 4.800-9.200z" fill="#ffd23f"/><path d="M9.300 6.200h5.400M8 9.200h8M7.700 12.200h8.600M8.200 15.200h7.600M10.200 3.600v14M13.800 3.600v14" stroke="#e08a00" stroke-width="1" fill="none"/><path d="M12 22.600c-4.900-.4-8-4-8.400-9.600 3.300.900 5.900 3.100 8.400 9.600zM12 22.600c4.900-.4 8-4 8.400-9.600-3.300.900-5.900 3.100-8.400 9.600z" fill="#2fae5a"/></svg>`;
const paso = (k) => (k >= 6 ? null : k >= 3 ? [k - 3, 3] : [k - 1, 2]); // cuánto falta para el siguiente nivel
export const estrellas = (n) => h('span.fst', [1, 2, 3].map((i) => h('i' + (i <= n ? '.s' : ''), { html: icon('star', 13) })));

export class Feria {
  constructor(g) {
    this.g = g; this.car = h('div.fcs'); this.cam = g.ui.tap(h('button.btn.fcam', { type: 'button' }, ico('retry', 20), h('span')), () => g.cambia()); this.ya = g.ui.btn('¡A pelear!', () => g.pelear(), { cls: 'main', icon: 'fist' }); this.vie = h('div.fvi'); this.fic = h('div.fic'); this.el = h('div.feria', this.fic, h('div.fpa', this.vie, this.car, h('div.fbo', this.cam, this.ya))); g.ui.hud.append(this.el); this.pinta(true); this.vienen();
  }
  quita() { const e = this.el; e.classList.add('out'); setTimeout(() => e.remove(), 260); this.fan?.remove(); this.g.sel = null; }
  vienen() { const g = this.g, n = g.run.n; if (g.esJefe(n)) { const id = ['coyote', 'quetzal', 'negra'][(n / 5 - 1) % 3]; this.vie.replaceChildren(h('b', 'Viene:'), h('span.jf', { style: { '--c': JEFES[id].col } }, ico('skull', 18), JEFES[id].n)); return; } const c = {}; for (const q of g.prox) { const k = `${q.k}|${q.deb || ''}`; c[k] = (c[k] || 0) + q.n; } this.vie.replaceChildren(h('b', 'Vienen:'), ...Object.keys(c).sort((a, b) => c[b] - c[a]).slice(0, 7).map((k) => { const [b, d] = k.split('|'), E = ELEM[d]; return g.ui.tap(h('button' + (d ? '.co' : ''), { type: 'button', style: d ? { '--c': E.c } : {}, 'aria-label': BICHOS[b].n }, h('img', { src: g.fotosB[b], alt: '', draggable: 'false' }), h('i', c[k])), () => g.ui.toast(`${BICHOS[b].n}: ${BICHOS[b].t}${d ? `. Le duele: ${E.n}` : ''}`, { icon: d ? E.i : undefined, dur: 3200 })); })); }
  pinta(nuevo) {
    const g = this.g; this.cam.lastChild.replaceChildren(...(g.gratis > 0 ? ['Cambiar gratis'] : ['Cambiar ', h('b', '1'), h('span.ico', { html: MZ(16) })])); this.cam.classList.toggle('off', g.gratis < 1 && g.run.maiz < 1); this.ya.classList.toggle('late', g.run.maiz < 2 || !g.cartas.some(Boolean));
    this.car.replaceChildren(...g.cartas.map((c, i) => this._carta(c, i, nuevo)));
  }
  _carta(c, i, nuevo) {
    const g = this.g; if (!c) return h('div.fc.va', h('span', '¡Contratado!')); const G = GUARDIAS[c.id], E = ELEM[G.el], u = g.us.find((q) => q.id === c.id), p = g.precio(c.id), s = u && paso(u.k), sube = s && s[0] === s[1] - 1, e = h('button.fc.r' + G.r + (p > g.run.maiz ? '.caro' : '') + (u ? '.ya' : '') + (sube ? '.sube' : '') + (nuevo ? '.in' : ''), { type: 'button', style: { '--c': E.c, '--c2': E.c2, '--i': i }, 'aria-label': `${G.n}, cuesta ${p}` }, h('span.fe', { html: icon(E.i, 15) }), h('img', { src: g.fotos[c.id], alt: '', draggable: 'false' }), h('b', G.n), h('span.fk', u ? (s ? Array.from({ length: s[1] }, (_, j) => h('i' + (j < s[0] ? '.s' : j === s[0] ? '.v' : ''))) : '★★★') : '¡Nuevo!'), h('em', p, h('span.ico', { html: MZ(16) })), sube && h('u', '¡Crece!'));
    let d = null; e.addEventListener('pointerdown', (ev) => { ev.preventDefault(); ev.stopPropagation(); g.audio.unlock(); try { e.setPointerCapture(ev.pointerId); } catch { /* ya suelto */ } d = { x: ev.clientX, y: ev.clientY }; e.classList.add('down'); this.info(c.id, u); });
    e.addEventListener('pointermove', (ev) => { if (!d) return; if (!d.g && hyp(ev.clientX - d.x, ev.clientY - d.y) > 16) { d.g = this.fan = h('img.fan', { src: g.fotos[c.id], alt: '' }); g.ui.pops.append(d.g); e.classList.add('ida'); g.sfx('pick', { v: 0.4 }); haptic('light'); } if (d.g) { d.g.style.transform = `translate(${ev.clientX}px,${ev.clientY - 30}px)`; const q = g.puestoDe(ev.clientX, ev.clientY - 20); if (q !== d.s) { d.s = q; g.marcaPuesto(q); if (q >= 0) haptic('light'); } } });
    const fin = (ok) => (ev) => { if (!d) return; const q = d; d = null; e.classList.remove('down', 'ida'); q.g?.remove(); this.fan = null; g.marcaPuesto(-1); this.info(null); if (!ok) return; if (q.g) { if (q.s >= 0) g.compra(i, q.s); else if (ev.clientY < this.car.getBoundingClientRect().top - 20) g.compra(i); } else { haptic('medium'); g.compra(i); } }; e.addEventListener('pointerup', fin(true)); e.addEventListener('pointercancel', fin(false)); return e;
  }
  // Ficha: mientras tocas una carta, o al tocar a un guardián
  info(id, u) { if (!id) { if (!this.g.sel) this.fic.classList.remove('on'); return; } this._ficha(GUARDIAS[id], u); }
  ficha(u) { const g = this.g; g.sel = u; if (!u) { this.fic.classList.remove('on'); g.rango(null); return; } g.rango(u); g.sfx('tap', { v: 0.5 }); haptic('light'); u.ch.play('wave', 0.9); this._ficha(u.G, u, true); }
  _ficha(G, u, venta) { const g = this.g; g.ui.hint(); const E = ELEM[G.el], s = u && paso(u.k); this.fic.replaceChildren(h('img', { src: g.fotos[G.id], alt: '' }), h('div', h('b', G.n, h('small', ` ${G.t}`), estrellas(u?.nv || 1)), h('p', G.d), h('p.fel', { style: { '--c': E.c } }, h('span.ico', { html: icon(E.i, 14) }), E.n, h('span', `Golpe ${Math.round(G.dps * (u ? u.pot : 1))} · Alcance ${Math.round(u ? u.al : G.al)}`)), venta && h('p.fsi', s ? `${s[1] - s[0]} ${s[1] - s[0] > 1 ? 'repetidos' : 'repetido'} más y sube a nivel ${u.nv + 1}` : 'Nivel máximo')), venta && g.ui.btn(h('span', 'Vender ', h('i', `+${g.valor(u)}`)), () => { g.vende(u); this.ficha(null); }, { cls: 'fven' })); this.fic.style.setProperty('--c', E.c); this.fic.classList.add('on'); }
}
// Dos caminos: escoges uno
export async function camino(g) {
  const L = Object.keys(CAMINOS).filter((k) => !(k === 'manantial' && g.hp > g.mx - 12) && !(k === 'ruinas' && g.run.rel.length > 11) && !(k === 'pueblo' && g.libre() === undefined && !g.us.length)), a = g.w.pick(L), b = g.w.pick(L.filter((k) => k !== a)), O = [a, b]; g.modo = 'menu'; const k = await g.ui.choose('¿Por dónde, Ayotl?', O.map((q) => ({ title: CAMINOS[q].n, text: CAMINOS[q].d, icon: CAMINOS[q].i, color: CAMINOS[q].c, value: q })), { cls: 'tgpick' }), R = g.run; g.sfx('estrella', { v: 0.5 });
  if (k === 'milpa') g.maiz(6); else if (k === 'manantial') { g.cura(35); g.sfx('curar', { v: 0.8 }); } else if (k === 'tianguis') { R.desc = 1; R.gratis = 2; } else if (k === 'fiesta') { R.lleno = 1; R.fiesta = 1; g.sfx('publico', { v: 0.5 }); } else if (k === 'ruinas') { R.fuerte = 0.35; await reliquia(g); } else if (k === 'pueblo') { const P = g.pool(), s = g.libre(), id = g.w.pick(s === undefined ? g.us.map((u) => u.id) : P), u = g.us.find((q) => q.id === id); if (u) g.sube(u, 1); else g.contrata(id, s); g.ui.toast(`¡Se subió: ${GUARDIAS[id].n}!`, { icon: 'home', dur: 2600 }); await g.delay(1.2); }
}
export async function reliquia(g) {
  const L = g.w.shuffle(Object.keys(RELIQUIAS).filter((k) => !g.run.rel.includes(k))).slice(0, 3); if (!L.length) return; g.sfx('magia', { v: 0.7 }); const k = await g.ui.choose('Escoge una reliquia', L.map((q) => ({ title: RELIQUIAS[q].n, text: RELIQUIAS[q].d, icon: RELIQUIAS[q].i, color: RELIQUIAS[q].c, value: q })), { cls: 'tgpick', sub: 'Se queda contigo todo el viaje' }); g.run.rel.push(k); g._cuenta(); g.sfx('nivel', { v: 0.7 }); g.ui.toast(RELIQUIAS[k].n, { icon: RELIQUIAS[k].i, dur: 2200 });
}
// Guardianes nuevos que se quedan para siempre
export function estreno(g, ids) {
  return new Promise((r) => { g.sfx('logro', { v: 0.9 }); haptic('success'); const w = h('div.modal.tgpick', h('div.sheet', h('h3', ids.length > 1 ? '¡Guardianes nuevos!' : '¡Guardián nuevo!'), h('p.sub', 'Desde hoy salen en las cartas de todos tus viajes'), h('div.tgest', ids.map((id, i) => { const G = GUARDIAS[id], E = ELEM[G.el]; return h('figure', { style: { '--c': E.c, '--i': i } }, h('img', { src: g.fotos[id], alt: '' }), h('b', G.n), h('span', G.d)); })), h('div.col', g.ui.btn('¡Bienvenidos!', () => { w.remove(); r(); }, { cls: 'main', icon: 'check' })))); g.ui.layer.append(w); g.ui.pickNow = () => { w.remove(); r(); }; });
}
