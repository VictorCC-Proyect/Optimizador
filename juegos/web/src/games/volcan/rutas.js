// Las bajadas: piezas con las que se arma cada camino, las ocho etapas, sus cartas y la historia.
import { RNG, S, C, PI, clamp, lerp } from './pista.js';
export const CAR = [-5.4, -2.7, 0, 2.7, 5.4];
const TAU = PI * 2;
// Timbres siguiendo el arco de un brinco
const arco = (g, s, x, v0 = 12.6, n = 9, dx = 0) => { const T = (2 * v0) / 26, V = g.vel; for (let i = 0; i < n; i++) { const t = T * (0.12 + (0.76 * i) / (n - 1)); g.timbre(s + V * t, x + dx * (t / T), v0 * t - 13 * t * t + 0.7); } };
const fila = (g, s0, s1, n, xf, hf = () => 0.7) => { for (let i = 0; i < n; i++) { const k = i / (n - 1); g.timbre(lerp(s0, s1, k), xf(k), hf(k)); } };
const muro = (g, s, w, d, hu) => { let n = 0; CAR.forEach((x, i) => { if (i === hu) return; if (Math.abs(i - hu) > 1 || w.next() < 0.35 + d * 0.5) { g.piedra(s + w.range(-1.6, 1.6), x + w.range(-0.3, 0.3)); n++; } }); return n; };
// t: tipo de cauce · L: largo · b: buzones que trae
export const MODS = {
  linea: { t: 'rio', L: 38, f(g, s, w) { const x = w.pick(CAR); fila(g, s + 4, s + 32, 10, () => x); } },
  curva: { t: 'rio', L: 60, f(g, s, w) { const a = w.range(0, 6); fila(g, s + 3, s + 56, 19, (k) => 5 * S(k * 5.5 + a)); } },
  calma: { t: 'rio', L: 60, f(g, s, w) { const a = w.range(0, 6); fila(g, s + 6, s + 50, 12, (k) => 4.4 * S(k * 3.5 + a)); } },
  aire: { t: 'rio', L: 34, f() {} },
  piedras: { t: 'rio', L: 54, f(g, s, w, d) { const h = w.int(0, 4); muro(g, s + 32, w, d, h); fila(g, s + 10, s + 40, 10, () => CAR[h]); } },
  doble: { t: 'rio', L: 92, f(g, s, w, d) { let h = w.int(0, 4), k = clamp(h + w.sign() * 2, 0, 4); if (k === h) k = h > 2 ? h - 2 : h + 2; muro(g, s + 30, w, d, h); muro(g, s + 72, w, d, k); fila(g, s + 14, s + 36, 7, () => CAR[h]); fila(g, s + 56, s + 78, 7, () => CAR[k]); } },
  picos: { t: 'rio', L: 104, f(g, s, w, d) { const z = w.sign(); for (let i = 0; i < 4; i++) { const q = i % 2 ? z : -z; g.pico(s + 18 + i * 24, q * 2.1); g.pico(s + 18 + i * 24, q * 5.4); if (d > 0.55) g.pico(s + 18 + i * 24, -q * 0.7, 0.75); } fila(g, s + 8, s + 100, 24, (k) => 4 * -S((k * 92 - 10) / 24 * PI + PI / 2) * -z); } },
  tronco: { t: 'rio', L: 60, f(g, s, w) { const x = w.range(-3, 3); g.tronco(s + 32, x); arco(g, s + 32 - g.vel * 0.47, x); } },
  troncos: { t: 'rio', L: 124, f(g, s, w, d) { for (let i = 0; i < 3; i++) { const x = w.range(-2.5, 2.5); g.tronco(s + 26 + i * 40, x, 1 + d * 0.35); arco(g, s + 26 + i * 40 - g.vel * 0.47, x, 12.6, 7); } } },
  rampa: { t: 'rio', L: 110, b: 1, f(g, s, w) { const x = w.pick([-3.6, 0, 3.6]), V = g.vel; g.rampa(s + 14, x); fila(g, s + 2, s + 12, 4, () => x); arco(g, s + 16.5, x, 15.4, 10); g.aro(s + 16.5 + V * 0.58, x, 5.0); for (const q of CAR) if (w.next() < 0.7) g.piedra(s + 16 + V * w.range(0.45, 0.7), q); g.buzon(s + 88, w.sign()); } },
  rampas: { t: 'rio', L: 132, f(g, s, w) { let x = w.pick([-3.6, 3.6]), V = g.vel; for (let i = 0; i < 2; i++) { g.rampa(s + 12 + i * 56, x); arco(g, s + 14.5 + i * 56, x, 15.4, 9, i ? 0 : -x); g.aro(s + 14.5 + i * 56 + V * 0.58, x * (i ? 1 : 0.5), 5.0); x = -x; } } },
  geiser: { t: 'rio', L: 134, f(g, s, w) { const x = w.pick([-4, 0, 4]), V = g.vel, z = x ? -Math.sign(x) : w.sign(); g.geiser(s + 14, x); fila(g, s + 2, s + 11, 4, () => x); arco(g, s + 14, x, 22, 15, z * 6); for (const t of [0.45, 0.9, 1.3]) g.aro(s + 14 + V * t, x + z * 6 * (t / 1.7), 22 * t - 13 * t * t + 0.9); } },
  riel: { t: 'rio', L: 140, b: 2, f(g, s, w, d) { const x0 = w.pick([-3, 0, 3]), a = w.range(0, 6), z = w.sign(), xf = (q) => x0 * 0.7 + 3 * S(((q - s) / 34) * (1 + d * 0.3) + a) * clamp((q - s - 14) / 20), x1 = xf(s + 12); g.riel(s + 12, s + 112, xf, (q) => 0.1 + 2.1 * clamp((q - s - 12) / 12)); fila(g, s + 2, s + 11, 4, () => x1); for (let q = s + 26; q < s + 110; q += 5) g.timbre(q, xf(q), 3.1); for (let i = 0; i < 5; i++) { const q = s + 36 + i * 17; g[i % 2 ? 'pico' : 'piedra'](q, xf(q) + (i % 2 ? 2.6 : -2.6) * z, 0.7); } g.buzon(s + 56, z); g.buzon(s + 96, -z); } },
  buzon: { t: 'rio', L: 48, b: 1, f(g, s, w) { g.buzon(s + 40, w.sign()); } },
  buzones: { t: 'rio', L: 124, b: 3, f(g, s, w) { let z = w.sign(); for (let i = 0; i < 3; i++) { g.buzon(s + 42 + i * 34, z); z = -z; } const a = w.range(0, 6); fila(g, s + 6, s + 110, 16, (k) => 3.6 * S(k * 7 + a)); } },
  chamuco: { t: 'rio', L: 80, f(g, s, w) { g.chamuco(s + 66, w.range(-4, 4)); fila(g, s + 8, s + 40, 8, () => w.pick([-2.7, 0, 2.7])); } },
  chamucos: { t: 'rio', L: 140, f(g, s, w) { for (let i = 0; i < 3; i++) g.chamuco(s + 60 + i * 34, CAR[(i * 2 + w.int(0, 1)) % 5]); } },
  peces: { t: 'rio', L: 116, f(g, s, w, d) { const n = 3 + (d > 0.5 ? 1 : 0); let z = w.sign(); for (let i = 0; i < n; i++) { g.pez(s + 30 + i * 25, z, i); z = -z; } fila(g, s + 14, s + 108, 14, (k) => 4.6 * S(k * 9)); } },
  bombas: { t: 'rio', L: 120, f(g, s, w, d) { const n = 4 + Math.round(d * 3); for (let i = 0; i < n; i++) g.bomba(s + 24 + i * (90 / n), w.range(-5.5, 5.5)); fila(g, s + 10, s + 110, 14, (k) => 4 * S(k * 8 + 2)); } },
  olas: { t: 'rio', L: 140, olas: [[8, 2.1, 26], [44, 2.6, 30], [86, 3, 34]], f(g, s, w) { for (const [a, l] of [[8, 26], [44, 30], [86, 34]]) { const x = w.pick([-3, 0, 3]); g.aro(s + a + l * 0.86, x, 3.4); fila(g, s + a + 2, s + a + l * 0.55, 5, () => x); } } },
  pipa: { t: 'pipa', L: 124, b: 2, f(g, s, w) { const z = w.sign(); fila(g, s + 14, s + 118, 26, (k) => 10.4 * S(k * PI * 4) * z); g.buzon(s + 44, z); g.buzon(s + 98, -z); } },
  pipaaro: { t: 'pipa', L: 130, f(g, s, w) { let z = w.sign(); for (let i = 0; i < 3; i++) { const q = s + 30 + i * 36; fila(g, q - 18, q - 3, 6, (k) => z * lerp(3, 11.4, k)); g.aro(q + 8, z * 13.4, 1.9); g.timbre(q + 8, z * 13.4, 1.9); z = -z; } } },
  canal: { t: 'canal', L: 120, b: 1, f(g, s, w, d) { const z = w.sign(); fila(g, s + 10, s + 112, 22, (k) => 7 * S(k * PI * 3) * z); for (let i = 0; i < 3; i++) g.piedra(s + 34 + i * 32, (i % 2 ? -1 : 1) * z * 1.6); if (d > 0.4) g.pico(s + 82, z * 6); g.buzon(s + 66, z); } },
  tubo: { t: 'tubo', L: 136, f(g, s, w) { const z = w.sign(), a = w.range(-1, 1); fila(g, s + 12, s + 130, 34, (k) => 8 * (a + z * k * TAU * 1.25)); for (let i = 0; i < 3; i++) g.piedra(s + 40 + i * 36, 8 * (a + z * ((28 + i * 36) / 118) * TAU * 1.25 + PI), 0.9); } },
  tubopicos: { t: 'tubo', L: 140, b: 1, f(g, s, w, d) { let a = w.range(-0.5, 0.5); for (let i = 0; i < 4; i++) { const q = s + 26 + i * 30; for (let k = 0; k < 8; k++) { const e = Math.atan2(S((k / 8) * TAU - a), C((k / 8) * TAU - a)); if (Math.abs(e) > (d > 0.5 ? 0.75 : 1.1)) g.pico(q, 8 * ((k / 8) * TAU), 0.62); } fila(g, q - 11, q + 3, 5, () => 8 * a); a += w.sign() * w.range(1.1, 1.9); } g.buzon(s + 132, 0, 2.1 * w.sign()); } },
  tubobuzon: { t: 'tubo', L: 110, b: 3, f(g, s, w) { let z = w.sign(); for (let i = 0; i < 3; i++) { g.buzon(s + 38 + i * 30, 0, z * w.range(1.3, 2.4)); z = -z; } fila(g, s + 10, s + 104, 22, (k) => 8 * 1.4 * S(k * 7)); } },
  // Túnel que lleva a otro lugar (solo en la bajada sin fin)
  portal: { t: 'tubo', L: 168, f(g, s, w) { const z = w.sign(), a = w.range(-1, 1), V = g.viaje, id = V.sig; fila(g, s + 6, s + 160, 40, (k) => 8 * (a + z * k * TAU * 1.5)); g.evento(s + 58, () => V.va(id)); g.evento(s + 160, () => V.llega()); } },
  // Montado en la serpiente: vuelo libre
  vuelo: { t: 'cielo', L: 130, f(g, s, w) { const a = w.range(0, 6), b = w.range(0, 6); for (let i = 0; i < 24; i++) { const k = i / 23; g.timbre(s + 6 + k * 120, 7 * S(k * 6 + a), 6 + 3.6 * S(k * 5 + b), 1); } } },
  vueloaros: { t: 'cielo', L: 150, b: 1, f(g, s, w) { let x = 0, y = 6; for (let i = 0; i < 4; i++) { x = clamp(x + w.range(-6.5, 6.5), -7.5, 7.5); y = clamp(y + w.range(-4, 4), 3, 10.5); g.aro(s + 22 + i * 34, x, y); g.timbre(s + 22 + i * 34, x, y, 1); } g.buzon(s + 84, w.sign()); } },
  vuelopicos: { t: 'cielo', L: 150, b: 1, f(g, s, w) { for (let i = 0; i < 5; i++) { const x = w.range(-7, 7); g.pico(s + 24 + i * 27, x, 2.3); if (w.next() < 0.6) g.pico(s + 24 + i * 27, x + (x > 0 ? -9 : 9), 1.7); } fila(g, s + 12, s + 140, 20, (k) => 7 * S(k * 12), (k) => 6 + 3 * C(k * 9)); g.buzon(s + 110, w.sign()); } },
  vuelobuz: { t: 'cielo', L: 140, b: 4, f(g, s, w) { let z = w.sign(); for (let i = 0; i < 4; i++) { g.buzon(s + 40 + i * 28, z); z = -z; } fila(g, s + 8, s + 130, 18, (k) => 5 * S(k * 8), () => 5); } },
};
const EXTRA = { tormenta: ['bombas', 'bombas', 'peces'], campo: ['chamucos', 'rampas'], calzada: ['riel', 'rampas', 'geiser'], nevero: ['picos', 'peces', 'doble'], corazon: ['geiser', 'olas', 'buzones'], pueblo: ['buzones', 'chamuco'] };
const CAUCE = { rio: () => ({ p: 0.3 }), pipa: () => ({ p: 0.31, r: 9.5, A: 1.25, Wl: 6.5 }), canal: () => ({ p: 0.3, r: 12.5, A: 0.92, Wl: 7.5 }), tubo: () => ({ p: 0.3, r: 8, A: 3.1416, Wl: 6 }), cielo: () => ({ p: 0.24 }) };
// Arma el camino a partir de la lista de piezas de la etapa (o sin fin)
export class Ruta {
  constructor(g, E) { this.g = g; this.E = E; this.w = new RNG(E.seed || 5); this.L = E.seq ? E.seq.trim().split(/\s+/) : null; this.i = 0; this.d = E.dif ?? 0.2; this.fin = false; this.pre = null; this.n = 0; this.tipo = 'rio'; }
  _sig() {
    if (this.pre) { const q = this.pre; this.pre = null; return q; } if (this.g.esperaJefe && !this.g.jefeOK) return { ...MODS.calma, id: 'calma', ev: [] }; const ev = [];
    if (!this.L) return { ...this._inf(), ev }; while (this.i < this.L.length) { const k = this.L[this.i++]; if (k.includes(':')) { ev.push(k.split(':')); if (k.startsWith('jefe')) { this.g.esperaJefe = true; return { ...MODS.calma, id: 'calma', ev }; } continue; } if (k === 'persigue') return { t: 'rio', L: this.E.per || 430, f(g, s) { g.evento(s + 4, () => g.persigue()); }, id: k, ev }; return { ...MODS[k], id: k, ev }; } if (ev.length) return { ...MODS.aire, ev }; return null;
  }
  _inf() {
    const w = this.w, n = this.n++, d = (this.d = clamp(0.08 + n * 0.012)); if (n < 2) return MODS[n ? 'curva' : 'linea']; const mt = this.g.pista?.sf || 0, vj = this.g.viaje; if (vj && mt - (this.ul || 0) > 1100) { this.ul = mt; this.res = 0; return { ...MODS.portal, id: 'portal' }; } if (n % 17 === 16) return { t: 'rio', L: 400, f(g, s) { g.evento(s + 4, () => g.persigue()); } }; if (this.res > 0) { this.res--; return MODS[w.pick(this.gr)]; }
    const T = [['rio', 6], ['pipa', 1.6], ['canal', 1.3], ['tubo', n > 9 ? 1.5 : 0]], t = w.weighted(T, (q) => q[1])[0], B = { rio: ['piedras', 'piedras', 'doble', 'picos', 'tronco', 'troncos', 'rampa', 'rampas', 'geiser', 'riel', 'riel', 'buzones', 'buzones', 'chamuco', 'olas', ...(n > 6 ? ['chamucos', 'peces', 'bombas'] : []), ...(n < 14 ? ['curva', 'buzon'] : []), ...(EXTRA[vj?.id(mt)] || [])], pipa: ['pipa', 'pipaaro'], canal: ['canal'], tubo: ['tubo', 'tubopicos', 'tubobuzon'] }[t]; this.gr = B; this.res = t === 'rio' ? w.int(1, 3) : 1; return MODS[w.pick(B)];
  }
  tramo(p) {
    if (this.fin) return null; const g = this.g, w = this.w, a = this._sig(); if (!a) { this.fin = true; g.ponMeta(p.sf + 60); return { L: 640, g: 0, p: 0.12 }; } const M = [a]; let L = a.L; while (M.length < 3 && L < 230) { const n = this._sig(); if (!n) break; if (n.t !== a.t) { this.pre = n; break; } M.push(n); L += n.L; }
    // Vueltas alternadas para no perder de vista a la Izta
    const th = p.th, mg = this.E.vueltas ?? 0.8, z = Math.abs(th) > 0.35 ? Math.sign(th) : w.sign(), gi = a.t === 'cielo' ? z * 0.3 : z * w.range(0.35, 1) * mg * Math.min(1, L / 160), q = { ...CAUCE[a.t](), L, g: gi, olas: [] }; let s = p.sf; const ent = (a.t !== 'rio' && a.t !== 'cielo' ? 22 : 0) + (this.ini ? 0 : 48); this.ini = 1; q.L += ent; s += ent; if (a.id === 'portal') g.viaje.sig = g.viaje.marca(s + a.L * 0.5);
    for (const m of M) { for (const [t, h, l] of m.olas || []) q.olas.push([s - p.sf + t, h, l]); g.cola.push({ s, L: m.L, m, d: this.d, w: new RNG(w.int(1, 1e6)) }); s += m.L; } return q;
  }
}
// ——— Voces ———
export const QUIEN = { goyo: ['Don Goyo', '#ff7a3c', 0.55], xiuh: ['Xiuhcóatl', '#1fd6b4', 0.72], izta: ['Izta', '#a9b8ff', 1.12], buzon: ['Buzón', '#ff5fa8', 1.75], chamuco: ['Chamuco', '#ff3d4e', 1.5] };
// ——— Etapas ———
export const ETAPAS = [
  { n: 'La Boca del Volcán', lugar: 'crater', v: 25, seed: 11, dif: 0.1, pts: 15000, vueltas: 0.7,
    seq: 'guia:mueve linea curva guia:carta buzon buzon guia:brinca tronco tronco curva guia:truco rampa olas guia:buzones buzones piedras guia:fuego linea piedras pipa voz:0 riel curva geiser buzones linea',
    carta: ['Querida Izta:', 'Hoy amaneció bonito y pensé que a lo mejor lo hiciste tú. ¿Fuiste tú?', 'Contéstame cuando despiertes.', 'Goyo', 'P. D. No es urgente. Es urgentísimo.'],
    intro: [['goyo', '¡Ejem! ¿Tú vienes por lo del correo? ¡Qué bueno! Al anterior se le quemó la bici.'], ['goyo', 'Llevo mil años escribiéndole a Izta, la montaña de allá enfrente. Está dormida. Nunca me ha contestado. Ni una.'], ['goyo', 'Las cartas bajan por la lava, de buzón en buzón, hasta llegar con ella. Es el único correo que no se atora.'], ['goyo', 'Bueno… casi nunca. ¡Agarra tu tabla y no te me vayas a chamuscar!']],
    voces: [['goyo', '¡Eso! ¡Así bajaba yo cuando era roca joven!']],
    fin: [['buzon', '¡Ñam! Esta carta sabe a… ¡amor con humo! La paso al siguiente buzón.'], ['goyo', '¿Ya contestó? ¿No? Bueno. Voy a escribir otra. Por si las dudas.']] },
  { n: 'El Pueblo de los Buzones', lugar: 'pueblo', v: 27, seed: 23, dif: 0.25, pts: 26000,
    seq: 'curva buzones piedras voz:0 buzones troncos rampa pipa pipaaro buzones guia:chamuco chamuco curva riel voz:1 chamucos canal buzones olas rampas doble pipa buzones geiser voz:2 riel linea',
    carta: ['Querida Izta:', '¿Te acuerdas cuando éramos gente? Tú traías trenza y yo traía miedo de hablarte.', 'Ahora echo humo para que me veas desde lejos. ¿Se nota?', 'Goyo', 'P. D. El humo es por ti. El ruido es por los frijoles.'],
    intro: [['goyo', 'Ahí abajo hay un pueblo. Duermen tranquilos porque yo me aguanto los corajes.'], ['goyo', 'Reparte rapidito y sin despertar a nadie. ¡QUE NO HAGAS RUIDO, TE DIGO!']],
    voces: [['buzon', '¡Aquí, aquí! ¡Yo llevo tres días sin comer carta!'], ['chamuco', '¡Nadie puede surfear mejor que YO! ¡Quítate!'], ['buzon', 'Oye… ¿y las cartas de ayer? Nunca llegaron al siguiente buzón…']],
    fin: [['buzon', 'Qué raro. Aquí hay un sobre… mordido.'], ['buzon', 'Alguien se está comiendo el correo. Y tiene una bocota así de grande.'], ['goyo', '¿Qué dicen allá abajo? ¡Desde aquí no oigo! ¿Que si mordí un sobre? ¡Yo no como papel!']] },
  { n: 'La Cueva de Obsidiana', lugar: 'cueva', v: 28, seed: 37, dif: 0.35, pts: 21000, vueltas: 1,
    seq: 'canal tubo voz:0 tubobuzon picos chamucos tubo tubopicos ojo:0 pipa buzones tubopicos voz:1 riel canal tubobuzon ojo:1 doble troncos tubo tubopicos buzones ojo:2 riel pipaaro tubobuzon linea',
    carta: ['Querida Izta:', 'Anoche roncaste. Fue el temblor más bonito del año.', 'En los pueblos hasta sacaron sillas para oírte.', 'Goyo', 'P. D. No le digas a nadie que te dije que roncas.'],
    intro: [['goyo', 'La lava pasa por una cueva. Está oscura, está llena de picos y dicen que algo vive ahí.'], ['goyo', 'Yo digo que son puros chismes. Pero… tú llévate dos cartas de más, por si hay que sobornar.']],
    voces: [['buzon', 'Shhh… no hagas ruido. Aquí hay algo que… huele papel.'], ['buzon', '¡No voltees! ¡Bueno, sí voltea! ¡Bueno, NO!']],
    ojos: ['…¿Quién anda repartiendo cartas en MI cueva?', 'Huelo tinta fresca. Huelo… cariño.', '¡ESAS CARTAS SON MÍAS!'],
    fin: [['buzon', '¡Era Xiuhcóatl! ¡La serpiente de fuego! ¡Vive aquí desde antes de que hubiera antes!'], ['goyo', '¿Xiuhcóatl? ¿Esa víbora chismosa sigue viva? ¡Que ni se acerque a mis cartas!']] },
  { n: 'Campo de Cempasúchil', lugar: 'campo', v: 29, seed: 41, dif: 0.45, pts: 28000, per: 520,
    seq: 'curva buzones doble geiser voz:0 rampas buzones chamucos pipa voz:1 persigue buzones troncos riel peces buzones canal persigue rampas olas buzones linea',
    carta: ['Querida Izta:', 'Mandé sembrar un campo de flores del tamaño de mi vergüenza. Por eso no se le ve el fin.', 'Son para que encuentres el camino si un día te da por levantarte.', 'Goyo', 'P. D. Las regué yo. Por eso unas salieron tatemadas.'],
    intro: [['goyo', 'Esas flores las sembré para Izta. Cuídamelas, no las vayas a pisar.'], ['goyo', 'Y si ves una víbora enorme con penacho… pues… rema más rápido.']],
    voces: [['goyo', '¿Verdad que huelen bonito? Son cuatro mil millones. Las conté.'], ['buzon', 'La lava se está inflando atrás de ti. No quiero asustarte, pero… ¡CORRE!']],
    grito: '¡ESA CARTA ES MÍA!', grito2: '¿Otra vez tú? ¡Y con más cartas! ¡Trae acá!',
    fin: [['xiuh', '¡Tengo hambre! ¡Mil años con hambre! ¡Y tú hueles a papel recién escrito!'], ['buzon', '¿Viste? Cuando le aventaste una carta… se detuvo a leerla. Movía los labios.'], ['buzon', 'Las serpientes no leen lo que se comen. ¿O sí?']] },
  { n: 'La Calzada de los Dioses', lugar: 'calzada', v: 30, seed: 53, dif: 0.5, pts: 52000,
    seq: 'linea riel buzones picos voz:0 rampas chamucos canal buzones riel troncos geiser buzones voz:1 jefe:0 buzones linea',
    carta: ['Querida Izta:', 'Los dioses de aquí dicen que ya la suelte, que ya fue mucho. Qué saben ellos. Son de piedra.', 'Yo también soy de piedra, pero por dentro estoy hirviendo.', 'Goyo', 'P. D. ¿Te gustan las pirámides? Son como nosotros, pero chiquitas.'],
    intro: [['goyo', 'Ya me enteré de todo. ¡La víbora se come mis cartas! ¡MIS CARTAS!'], ['goyo', 'Baja por la calzada. Si te sale… tú sabrás. Dale un sustito. O una carta. Yo qué sé, ¡soy volcán, no veterinario!']],
    voces: [['chamuco', 'La serpiente nos cae bien. Nunca nadie le ha escrito. A nosotros tampoco. Snif.'], ['buzon', '¡Ya no hay más buzones adelante! ¡Se los tragó! ¡Ahí viene!']],
    reto: '¡Nadie le escribe a una serpiente! ¡NADIE! ¡Entonces me las como TODAS!', rondas: ['¿Qué dice esta? «…lo hiciste tú»… ¡Dame otra!', '«Fue el temblor más bonito del año»… ¡Me… me pica un ojo! ¡Otra!', '…Ya no tengo hambre.'],
    fin: [['xiuh', 'Mil años viendo pasar cartas. Ninguna decía «Xiuhcóatl» en el sobre.'], ['xiuh', 'Primero me comí una nada más por ver qué decía. Estaba… bien bonita. Ya no pude parar.'], ['buzon', 'Oye, ¿y Don Goyo ya sabe que NINGUNA carta ha llegado… en mil años?'], ['goyo', '¿¿¿QUÉÉÉ???']] },
  { n: 'La Noche del Berrinche', lugar: 'tormenta', v: 31, seed: 67, dif: 0.65, pts: 30000, enojo: 1,
    seq: 'bombas buzones voz:0 doble peces pipa buzones bombas riel voz:1 chamucos geiser buzones bombas canal picos voz:2 buzones tubo rampas bombas pipaaro voz:3 buzones troncos doble riel voz:4 buzones curva linea',
    carta: ['IZTA:', '¡¡¡MIL AÑOS!!!', '¡¡¡TODAS!!! ¡¡¡NINGUNA!!! ¡¡¡LA VÍBORA!!!', 'GOYO', 'P. D. ¡¡¡AAAAAH!!!'],
    intro: [['goyo', '¡¡MIL AÑOS!! ¡¡MIL AÑOS HABLÁNDOLE A UNA PANZA DE VÍBORA!!'], ['buzon', 'Está haciendo erupción de puro coraje. ¡Hay que bajar las cartas que quedan antes de que se quemen!'], ['goyo', '¡¡¡YA NO QUIERO SABER NADA DE CARTAS!!!']],
    voces: [['goyo', '¡AAAAAH! ¡Toma piedra! ¡Y TOMA OTRA PIEDRA!'], ['goyo', '¡¿Y si ya se le olvidó cómo me llamo?!'], ['goyo', '…¿Y si nunca me contestó porque nunca supo que le escribí?'], ['goyo', '…Entonces… no es que no me quisiera.'], ['goyo', 'Perdón por lo de las piedras. ¿Te di? ¿Te di mucho?']],
    fin: [['goyo', 'Ya. Ya se me pasó. Perdón. A veces se me junta todo aquí, en la cámara de magma.'], ['goyo', 'Lleva esta última carta tú, en persona. Sin buzones. Hasta la mera nieve de Izta.'], ['xiuh', '¿Puedo… ir? No me la como. Lo juro por mi cola.']] },
  { n: 'El Nevero de Izta', lugar: 'nevero', v: 32, seed: 79, dif: 0.7, pts: 38000,
    seq: 'curva picos buzones voz:0 rampas pipa pipaaro buzones tubopicos tubo voz:1 geiser riel buzones peces canal voz:2 chamucos picos buzones olas rampas tubobuzon voz:3 doble troncos riel buzones linea',
    carta: ['Querida Izta:', 'Se me acabaron las palabras. Ya te las mandé todas y se las comieron.', 'Me quedan nada más estas: aquí sigo.', 'Goyo', '(No hay posdata. Es la primera vez.)'],
    intro: [['goyo', 'Más allá de aquí la lava se enfría. Yo no puedo pasar: si me acerco, la derrito.'], ['xiuh', 'Yo te abro camino por el hielo. Y no me voy a comer nada. Tengo… un nudo aquí. Todo yo soy un nudo.']],
    voces: [['xiuh', 'Oye… estos copos de nieve traen letras.'], ['buzon', '¡Es cierto! Este dice: «Querido Goyo: sí, el amanecer lo hice yo.»'], ['xiuh', '«Querido Goyo: yo NO ronco.» ¡Ja! ¡Son de ELLA!'], ['xiuh', 'Las contestó… todas. En nieve. Y con el calor del volcán… se le derretían antes de llegar.']],
    fin: [['xiuh', 'Mil años contestando. Mil años derritiéndose. ¡Nadie recibió nada!'], ['xiuh', 'Súbete a mi cabeza. Tenemos que despertarla. Yo me sé las cartas de memoria. TODAS.']] },
  { n: 'El Corazón de Izta', lugar: 'corazon', v: 30, seed: 97, dif: 0.6, pts: 34000, monta: 1,
    seq: 'guia:vuela vuelo vueloaros voz:0 vuelobuz vuelopicos voz:1 vuelo vueloaros vuelobuz voz:2 vuelopicos vueloaros voz:3 vuelopicos vuelobuz voz:4 vueloaros vuelo vuelobuz vuelo',
    carta: ['Para quien abra esta carta:', 'Aquí van las mil. No están en papel. Están en una serpiente.', 'Sube con cuidado, que es de sentimientos delicados.', 'Goyo', 'P. D. Dile que buenos días.'],
    intro: [['xiuh', '¿Listo el equipaje? Yo nunca había llevado a nadie. Casi siempre los persigo.'], ['xiuh', '¡Agárrate del penacho! ¡Correo exprés para Izta!']],
    voces: [['xiuh', '«Querida Izta: hoy amaneció bonito y pensé que a lo mejor lo hiciste tú…»'], ['xiuh', '«Tú traías trenza y yo traía miedo de hablarte…»'], ['xiuh', '«Mandé sembrar un campo de flores del tamaño de mi vergüenza…»'], ['xiuh', '«Por dentro estoy hirviendo…» ¡Snif! ¡Esta siempre me gana!'], ['xiuh', '«Me quedan nada más estas: aquí sigo.»']],
    fin: [] },
];
export const FINAL = [
  ['izta', '…¿Goyo?'], ['izta', '…Yo no ronco.'], ['goyo', '¡¡IZTA!! ¡Te escribí! ¡Te escribí mil años!'], ['izta', 'Y yo te contesté todas, menso. Te las mandé en nieve.'], ['goyo', '¿En… nieve? Izta, mi vida… yo soy un volcán.'], ['izta', '…Ay. Se te derretían.'], ['goyo', '¡Yo pensaba que era lluvia! ¡Cada año, esa lluviecita tan bonita! …Eran tus cartas.'], ['izta', '¿Y por qué tardaste tanto en venir?'], ['goyo', 'Porque soy una montaña, Izta.'], ['izta', '…Es cierto. Yo también.'], 'flores',
  ['izta', 'Tú, serpiente. Ven. Esto es para ti. Tiene tu nombre en el sobre.'], ['xiuh', '¿Pa… para mí? «Xiuhcóatl: gracias por guardarlas todas. Escríbeme tú también. Tu amiga, Izta.»'], ['xiuh', '…¿Me la puedo comer?'], ['izta', 'No.'], ['xiuh', 'Bueno. La voy a guardar. Para siempre. Aquí, junto al corazón.'], ['buzon', '¿Y ahora quién va a llevar tantas cartas?'], ['goyo', '¡Pues quién va a ser! ¡La mejor tabla de todo el correo!']];
export const INF = { n: 'Bajada sin Fin', lugar: 'crater', v: 26, dif: 0.1, inf: 1 };
export { RNG };
