// El Taller: aquí el jugador talla y pinta su propio alebrije. La abuela Chelo opina.
import * as THREE from 'three';
import { Scene } from '../core/scene.js';
import { Character } from '../gfx/character.js';
import { prop } from '../gfx/props.js';
import { roseta, disco } from '../gfx/floors.js';
import { PALETTES, STYLES } from '../gfx/palettes.js';
import { h, ico } from '../core/ui.js';
import { save } from '../core/save.js';
import { heroCfg, heroRaw, DEFAULT } from '../core/heroes.js';
import { ABUELA } from '../games/color/cast.js';
import { damp, rnd, rpick, fmt, TAU } from '../core/math.js';
import { haptic } from '../core/native.js';

const N = {
  head: [['jaguar', 'Jaguar', 0], ['xolo', 'Xolo', 0], ['conejo', 'Conejo', 0], ['ajolote', 'Ajolote', 0], ['buho', 'Búho', 0], ['aguila', 'Águila', 80], ['venado', 'Venado', 120], ['toro', 'Toro', 120], ['iguana', 'Iguana', 160], ['mono', 'Mono', 160], ['calaca', 'Calaca', 300], ['polilla', 'Polilla', 350]],
  tail: [['none', 'Sin cola', 0], ['gato', 'Felina', 0], ['zorro', 'Zorro', 0], ['bola', 'Pompón', 0], ['lagarto', 'Lagarto', 60], ['pez', 'Pez', 90], ['pavo', 'Pavorreal', 220]],
  wings: [['none', 'Sin alas', 0], ['ave', 'Ave', 0], ['mariposa', 'Mariposa', 0], ['colibri', 'Colibrí', 140], ['murcielago', 'Murciélago', 180]],
  style: Object.keys(STYLES).map((k, i) => [k, STYLES[k].n, i < 3 ? 0 : 40 + i * 15]),
  palette: Object.keys(PALETTES).filter((k) => k !== 'gris').map((k) => [k, PALETTES[k].n, { fiesta: 0, turquesa: 0, cempa: 0, uva: 0, jade: 0, coral: 0, noche: 60, grana: 60, nopal: 60, ajolote: 90, hielo: 90, obsidiana: 150, oro: 250 }[k] ?? 80]),
  eyes: [['normal', 'Normales', 0], ['grandes', 'Tiernos', 0], ['reptil', 'Reptil', 70], ['brillo', 'Brillantes', 150]],
};
const TABS = [['head', 'Cabeza', 'paw'], ['palette', 'Colores', 'drop'], ['style', 'Dibujo', 'brush'], ['wings', 'Alas', 'wing'], ['tail', 'Cola', 'bolt'], ['eyes', 'Ojos', 'eye']];
const DICE = { head: ['¡Ay, qué carita!', 'Esa la tallé pensando en ti.', '¡Mira nomás qué orejas!'], palette: ['¡Esos colores cantan!', 'Con ese color te ven hasta la luna.', 'Combina con todo, mi vida.'], style: ['Puntito por puntito, como debe ser.', '¡Ese dibujo me lo enseñó mi mamá!'], wings: ['Con esas sí vuelas, ¿eh?', 'Nada más no te me vayas lejos.'], tail: ['¡Ja! Mírala cómo se mueve.', 'Toda cola cuenta una historia.'], eyes: ['Los ojos van al final: ahí despiertan.', '¡Ya me vio!'] };
const NOMBRES = ['Copal', 'Tizoc', 'Chispa', 'Nopalín', 'Citlali', 'Pinole', 'Xoco', 'Tequio', 'Mole', 'Jícara', 'Canela', 'Tochtli', 'Relámpago', 'Pitaya', 'Balam', 'Chapulín', 'Cocol', 'Yolotl', 'Huarache', 'Tlayuda', 'Azafrán', 'Mazapán', 'Colorín', 'Quetzal', 'Trueno', 'Chamoy', 'Itzel', 'Cacahuate', 'Mezcalito', 'Alebrijito'];
const key = (k, v) => `${k}:${v}`, own = (k, v) => { const it = N[k].find((x) => x[0] === v); return !it || !it[2] || save.has(key(k, v)); };

export class Taller extends Scene {
  async load(prog) {
    this.light({ sky: 'alba', dir: [-0.5, 0.8, 0.75], sunDir: [0.4, 0.22, -0.9], range: 5.5, dist: 26, sun: 2.7, color: '#ffe2c4', env: 0.95, fog: ['#ffd9d0', 18, 60] }); await prog(0.1); this.set = new THREE.Group(); this.scene.add(this.set);
    const g = disco(['#ff2d7e', '#e0163e', '#ffd23f', '#6a3a8a', '#3a1a5a']), b = new THREE.Mesh(g.geo, g.mat); b.scale.set(5.2, 6, 5.2); const p = roseta(5.05, { w: 0.95, glow: 0.3 }); p.position.y = 0.012; b.receiveShadow = true; this.set.add(b, p); await prog(0.25);
    const put = (n, x, y, z, s, ry = 0, o = {}) => { const q = prop(n, o, 1.25), m = new THREE.Mesh(q.geo, q.mat); m.position.set(x, y, z); m.scale.setScalar(s); m.rotation.y = ry; m.castShadow = m.receiveShadow = true; this.set.add(m); }; put('farol', -2.5, 0, -2.2, 1.25); put('olla', 2.7, 0, -1.6, 1); put('olla', 3.3, 0, -0.9, 0.7, 1, { seed: 3 }); put('cempa', 2.2, 0, -2.6, 0.9); put('cempa', -3.4, 0, -1, 0.7, 1); await prog(0.45); put('copal', 1.4, 0, -4.2, 1.5); put('casa', -4.6, -0.05, -5.2, 1.6, 0.5);
    this.ab = new Character(ABUELA, {}); this.ab.root.position.set(-1.75, 0, -1.35); this.ab.yaw = 0.75; this.ab.scale = 1.2; this.ab.setMood('feliz'); this.scene.add(this.ab.root); await prog(0.65);
    this.cfg = heroRaw(); this.me = null; this.yaw = 0.35; this.vy = 0; this.tab = 'head'; this.build(); await prog(0.85); this._mini(); this.Q = []; this.th = new Map();
  }
  build() { const old = this.me; const c = this.cfg, sv = save.d.hero; save.d.hero = { ...c }; const cfg = heroCfg(); save.d.hero = sv; this.me = new Character(cfg, {}); this.me.scale = 1.55; this.me.setMood('feliz'); this.scene.add(this.me.root); if (old) { old.dispose(); } }
  // ——— Miniaturas en 3D ———
  _mini() { const S = (this.ms = new THREE.Scene()); S.environment = this.env.texture; S.environmentIntensity = 0.9; const l = new THREE.DirectionalLight('#fff0dc', 2.6); l.position.set(-2, 3, 4); S.add(l); this.mc = new THREE.PerspectiveCamera(26, 1, 0.1, 30); this.rt = new THREE.WebGLRenderTarget(132, 132, { samples: 4 }); this.px = new Uint8Array(132 * 132 * 4); }
  shot(k, v) {
    const c = { ...this.cfg, [k]: v }, sv = save.d.hero; save.d.hero = c; const cfg = { ...heroCfg(), h: 0.034 }; save.d.hero = sv; if (k === 'head' || k === 'eyes') { delete cfg.wings; cfg.tail = 'none'; } if (k === 'style') { delete cfg.wings; } if (k === 'tail') delete cfg.wings;
    const q = new Character(cfg, { shadow: false }); q.setMood('feliz'); q.yaw = k === 'tail' ? 2.5 : k === 'wings' ? 0.5 : 0.35; q.update(0.4); q.update(0.4); q.root.updateMatrixWorld(true); this.ms.add(q.root); const H = q.height, C = this.mc; if (k === 'head' || k === 'eyes') { C.position.set(0, H * 0.78, H * (k === 'eyes' ? 1.75 : 2.25)); C.lookAt(0, H * 0.74, 0); } else if (k === 'tail') { C.position.set(0, H * 0.7, H * 2.9); C.lookAt(0, H * 0.42, 0); } else { C.position.set(0, H * 0.65, H * (k === 'wings' ? 3.5 : 2.6)); C.lookAt(0, H * 0.5, 0); }
    const r = this.app.r, a = r.getClearAlpha(), col = r.getClearColor(new THREE.Color()); r.setRenderTarget(this.rt); r.setClearColor(0x000000, 0); r.clear(); r.render(this.ms, C); r.readRenderTargetPixels(this.rt, 0, 0, 132, 132, this.px); r.setRenderTarget(null); r.setClearColor(col, a); this.ms.remove(q.root); q.dispose();
    const cv = document.createElement('canvas'); cv.width = cv.height = 132; const x = cv.getContext('2d'), im = x.createImageData(132, 132), P = this.px; for (let j = 0; j < 132; j++) for (let i = 0; i < 132; i++) { const s = ((131 - j) * 132 + i) * 4, d = (j * 132 + i) * 4; for (let n = 0; n < 3; n++) im.data[d + n] = 255 * Math.min(1, (P[s + n] / 255) ** 0.4545 * 1.02); im.data[d + 3] = P[s + 3]; } x.putImageData(im, 0, 0); return cv;
  }
  start() {
    const ui = this.ui; this.audio.music.play('cubo'); this.audio.music.setLevel(2); this.p.rays = 0.3; this.p.vig = 0.3; this.cc = h('b', fmt(save.d.cacao)); save.onCacao = (v) => (this.cc.textContent = fmt(v)); this.nm = h('b', this.cfg.name || 'Copal'); const nb = h('button.nombre', { type: 'button' }, ico('brush', 17), this.nm); ui.tap(nb, () => this.nombre());
    this.tabs = h('div.tabs', TABS.map(([k, t, ic]) => { const b = h('button', { type: 'button' }, ico(ic, 21), h('span', t)); b.k = k; return ui.tap(b, () => { this.tab = k; this.lista(); }); })); this.ops = h('div.ops.scroll'); this.buy = h('div.buy');
    ui.hud.append(h('div.taller', h('div.hr', h('div.chip', ico('cacao', 20), this.cc)), h('div.tl', ui.btn('', () => this.salir(), { icon: 'back', cls: 'round', aria: 'Volver' }), nb, ui.btn('', () => this.azar(), { icon: 'rotate', cls: 'round', aria: 'Al azar' })), h('div.panel', this.buy, this.tabs, this.ops))); this.lista(); this.compra();
    this.input.on('move', (p, dx) => { this.vy = dx * 0.011; this.yaw += this.vy; this.man = 2.5; }).on('tap', () => { this.me.play(rpick(['wave', 'cheer', 'dance', 'dance2', 'spin', 'flex' in this.me ? 'flex' : 'cheer']), 1.6); this.me.squash(1.3); this.sfx('pick'); haptic('light'); }); if (!save.d.seen.taller) { save.d.seen.taller = 1; this.wait(0.6, () => this.dice('¡Bienvenido a mi taller, criatura! Escoge con calma.')); }
  }
  lista() {
    const k = this.tab; [...this.tabs.children].forEach((b) => b.classList.toggle('on', b.k === k)); this.Q = []; const sig = JSON.stringify([this.cfg.palette, this.cfg.style, k === 'eyes' ? this.cfg.head : 0]);
    this.ops.replaceChildren(...N[k].map(([v, n, cost]) => { const ok = own(k, v), el = h('button.op' + (this.cfg[k] === v ? '.on' : '') + (ok ? '' : '.lk'), { type: 'button' }), P = k === 'palette' && PALETTES[v]; let im; if (P) im = h('i.sw', { style: { background: `conic-gradient(from 20deg,${P.a} 0 30%,${P.b} 0 52%,${P.c} 0 72%,${P.d} 0 88%,${P.e} 0)`, borderColor: P.k } }); else { im = h('i.mi'); const tk = k + v + sig, t = this.th.get(tk); if (t) im.append(t); else this.Q.push([k, v, im, tk]); } el.append(im, h('span', n)); if (!ok) el.append(h('em', ico('cacao', 14), String(cost))); el.v = v; return this.ui.tap(el, () => this.pone(k, v), { scroll: true, snd: 'tick' }); })); const on = this.ops.querySelector('.on'); if (on) this.ops.scrollLeft = on.offsetLeft - innerWidth / 2 + 45; else this.ops.scrollLeft = 0;
  }
  pone(k, v) { if (this.cfg[k] === v) return; this.cfg[k] = v; for (const b of this.ops.children) b.classList.toggle('on', b.v === v); this.sfx('pintar', { v: 0.7 }); haptic('medium'); this.build(); this.me.squash(0.55); this.me.update(0.02); this.fx.splat(new THREE.Vector3(0, 1.1, 0), [PALETTES[this.cfg.palette].a, PALETTES[this.cfg.palette].c, PALETTES[this.cfg.palette].d], 26, 5, 0.17).stars(new THREE.Vector3(0, 1.2, 0), undefined, 8, 3); if (k === 'tail' || k === 'wings') this.toYaw = k === 'tail' ? 2.6 : 0.5; else this.toYaw = 0.35; this.man = 0; this.me.play(rpick(['cheer', 'wave', 'dance']), 1.3); if (Math.random() < 0.4) this.dice(rpick(DICE[k])); this.compra(); }
  falta() { return Object.keys(N).filter((k) => !own(k, this.cfg[k])); }
  compra() { const f = this.falta(); if (!f.length) { this.buy.replaceChildren(); this.guarda(); return; } const t = f.reduce((a, k) => a + N[k].find((x) => x[0] === this.cfg[k])[2], 0), ok = save.d.cacao >= t; this.buy.replaceChildren(this.ui.btn(ok ? `Comprar por ${t}` : `Te faltan ${fmt(t - save.d.cacao)} cacaos`, () => { if (!ok) { this.sfx('error'); this.ui.toast('Juega para ganar más cacaos', { icon: 'cacao' }); return; } save.addCacao(-t); for (const k of f) save.own(key(k, this.cfg[k])); this.sfx('logro'); haptic('success'); this.fx.confetti(new THREE.Vector3(0, 2.4, 0), 60, 7); this.me.play('dance', 2); this.lista(); this.compra(); }, { icon: 'cacao', cls: ok ? 'main' : 'off' })); }
  guarda() { save.d.hero = { ...this.cfg }; save.touch(); }
  azar() { const c = this.cfg; for (const k in N) c[k] = rpick(N[k].filter((x) => own(k, x[0])))[0]; if (Math.random() < 0.8 && c.wings === 'none') c.wings = 'ave'; this.sfx('giro'); this.build(); this.me.squash(0.5); this.vy = 0.5; this.man = 1.5; this.fx.splat(new THREE.Vector3(0, 1.1, 0), undefined, 40, 6, 0.18); this.me.play('spin', 0.8); this.lista(); this.compra(); }
  nombre() {
    const i = h('input', { type: 'text', maxlength: 12, value: this.cfg.name || 'Copal', autocomplete: 'off', spellcheck: 'false' }), w = h('div.modal', h('div.sheet', h('h3', '¿Cómo se llama?'), h('div.nom', i, this.ui.btn('', () => { i.value = rpick(NOMBRES); }, { icon: 'rotate', cls: 'round', aria: 'Otro nombre' })), h('div.col', this.ui.btn('Listo', () => { const v = i.value.replace(/[<>{}]/g, '').trim().slice(0, 12); this.cfg.name = v || 'Copal'; this.nm.textContent = this.cfg.name; const s = save.d.hero || { ...DEFAULT }; save.d.hero = { ...s, name: this.cfg.name }; save.touch(); i.blur(); w.remove(); this.me.play('cheer', 1.4); this.sfx('pigmento'); }, { cls: 'main', icon: 'check' })))); i.style.userSelect = i.style.webkitUserSelect = 'text'; i.addEventListener('touchstart', (e) => e.stopPropagation()); this.ui.layer.append(w);
  }
  dice(t) { this.bub?.remove(); const e = (this.bub = h('div.bub', t)); this.ui.pops.append(e); this.ab.play('talk', 1.6); this.ab.setMood('risa'); this.tk = 1.6; let i = 0; const f = () => { if (i < t.length && e.isConnected) { this.audio.babble(3, t[i]); i += 3; setTimeout(f, 85); } }; f(); setTimeout(() => e.classList.add('out'), 2900); setTimeout(() => e.remove(), 3300); }
  async salir() { if (this.falta().length) { const sv = heroRaw(); if (!(await this.ui.confirm('¿Salir sin comprar?', 'Tu alebrije se queda como estaba antes.', 'Salir', 'Seguir aquí'))) return; this.cfg = sv; } this.app.home(); }
  resize() { const por = this.app.portrait; this.cam.fov = por ? 38 : 34; this.cz = por ? 7.6 : 6.6; this.cy = por ? 1.9 : 1.7; this.ly = por ? 0.42 : 0.72; this.lx = por ? 0 : 1.15; }
  update(dt) {
    if (this.Q?.length && !this.busy1 && this.real > 0.6 && (this.fr = (this.fr || 0) + 1) % 3 === 0) { const [k, v, el, tk] = this.Q.shift(); if (el.isConnected) { const c = this.shot(k, v); this.th.set(tk, c); el.append(c); } }
    this.man = (this.man || 0) - dt; if (!this.input.pointers.size) { this.yaw += this.vy * dt * 60 * 0.9; this.vy *= Math.exp(-4 * dt); if (this.man <= 0) { if (this.toYaw !== undefined) { const d = Math.atan2(Math.sin(this.toYaw - this.yaw), Math.cos(this.toYaw - this.yaw)); this.yaw += d * (1 - Math.exp(-5 * dt)); if (Math.abs(d) < 0.02) this.hold = (this.hold || 0) + dt; if (this.hold > 3) { this.toYaw = undefined; this.hold = 0; } } else this.yaw += dt * 0.28; } } this.me.yaw = this.yaw % TAU; this.me.update(dt);
    if (this.tk > 0) { this.tk -= dt; this.ab.talk = 0.4 + Math.random() * 0.5; if (this.tk <= 0) { this.ab.talk = 0; this.ab.setMood('feliz'); } } this.ab.update(dt); const c = this.cam, t = this.time; c.position.set(this.lx * 0.6 + Math.sin(t * 0.3) * 0.12, this.cy + Math.sin(t * 0.4) * 0.05, this.cz); c.lookAt(this.lx, this.ly, 0); this.shadowAt(0, 0, 0); if (Math.random() < dt * 3) this.fx.emit({ at: new THREE.Vector3(rnd(-3, 3), rnd(2.5, 4.5), rnd(-3, 2)), n: 1, up: -0.4, sh: 'petalo', size: 0.1, life: 6, turb: 1.2, g: 0.04 }); this.p.rays = damp(this.p.rays, this.post.setSun(this.sky.sunDir, c) * 0.4, 3, dt);
  }
  dispose() { this.rt?.dispose(); save.onCacao = null; save.flush(); }
}
