// Constructor de personajes de dos patas: alebrijes, humanos, calacas. Todo sale de una receta (cfg).
import * as THREE from 'three';
import { SdfModel } from './sdf.js';
import { PALETTES, STYLES } from './palettes.js';
import { paintMaterial, eyeMaterial, mouthMaterial } from './paint.js';
import { wingMesh, WINGS } from './wings.js';

const BODY = { hipY: 0.42, hipW: 0.105, legR: 0.09, footL: 0.13, torsoR: 0.195, torsoH: 0.34, chestR: 0.155, shW: 0.155, armR: 0.062, armLen: 0.36, handR: 0.078, headR: 0.33, neck: 0.1, belly: 1, headZ: 0.02 };

export function bipedPaint(cfg) {
  const p = typeof cfg.palette === 'object' ? cfg.palette : PALETTES[cfg.palette || 'fiesta'];
  const st = STYLES[cfg.style || 'clasico'], g = cfg.glow ?? 0.25;
  const z = (name, base, base2, c1, c2, x = {}) => { const [pat, u, v] = st[name]; return { pat, u, v, base, base2, c1, c2, glow: g, ...x }; };
  const map = {
    body: z('body', p.a, p.b, p.c, p.e), belly: z('belly', p.d, p.e, p.c, p.a, { glow: g * 0.5 }), head: z('head', p.a, p.b, p.d, p.e),
    face: { pat: 'liso', base: p.d, base2: p.e }, arm: z('arm', p.b, p.a, p.d, p.e), hand: { pat: 'liso', base: p.c, base2: p.c }, leg: z('leg', p.b, p.a, p.d, p.e), foot: { pat: 'liso', base: p.c, base2: p.d },
    ear: z('ear', p.a, p.c, p.b, p.e), earIn: { pat: 'liso', base: p.c, base2: p.d }, tail: z('tail', p.b, p.a, p.c, p.e), horn: { pat: 'ondas', u: 2, v: 7, base: p.e, base2: p.d, c1: p.c, c2: p.b, rough: 0.3 },
    beak: { pat: 'liso', base: p.c, base2: '#ffb300', rough: 0.25 }, nose: { pat: 'liso', base: p.k, base2: p.k, rough: 0.2 }, wing: { pat: 'plumas', u: 1, v: 3, base: p.d, base2: p.b, c1: p.a, c2: p.e, glow: g * 1.4 },
    white: { pat: 'liso', base: '#fffaf0', base2: '#ffffff', rough: 0.3 }, gill: { pat: 'rayas', u: 3, v: 6, base: p.c, base2: p.a, c1: p.d, c2: p.e, glow: g * 1.6 },
  };
  return { map: Object.assign(map, cfg.paint || {}), pal: p };
}

export function buildBiped(cfg = {}) {
  const B = { ...BODY, ...(cfg.body || {}) }, m = new SdfModel({ h: cfg.h ?? 0.021 });
  const { map, pal } = bipedPaint(cfg), used = new Set(), H = B.hipY, chY = H + B.torsoH * 0.88, nkY = H + B.torsoH * 1.12, hR = B.headR, hdY = nkY + hR * 0.86, hz = B.headZ;
  const Z = (name, z) => { if (!used.has(name)) { used.add(name); m.zone(name, { ...z, paint: map[z?.paintAs || name] }); } m.Z = name; };
  // Huesos
  m.bone('hips', null, [0, H + 0.03, 0]).bone('spine', 'hips', [0, H + B.torsoH * 0.38, 0]).bone('chest', 'spine', [0, H + B.torsoH * 0.72, 0]).bone('neck', 'chest', [0, nkY - 0.02, 0]).bone('head', 'neck', [0, nkY + 0.05, 0]);
  const A = 0.66, ca = Math.cos(A), sa = Math.sin(A), sy = chY - 0.01, L = B.armLen;
  m.mir((s, d) => {
    const rz = s * (Math.PI / 2 - A); m.bone('arm' + d, 'chest', [s * B.shW, sy, 0], rz).bone('fore' + d, 'arm' + d, [s * (B.shW + ca * L * 0.5), sy - sa * L * 0.5, 0], rz).bone('hand' + d, 'fore' + d, [s * (B.shW + ca * L), sy - sa * L, 0.01], rz);
    m.bone('leg' + d, 'hips', [s * B.hipW, H, 0]).bone('shin' + d, 'leg' + d, [s * B.hipW * 1.05, H * 0.54, 0.012]).bone('foot' + d, 'shin' + d, [s * B.hipW * 1.05, 0.075, 0]);
  });
  m.bone('jaw', 'head', [0, hdY - hR * 0.35, hR * 0.35]);
  m.mir((s, d) => { m.bone('ear' + d, 'head', [s * hR * 0.5, hdY + hR * 0.7, 0]).bone('ear2' + d, 'ear' + d, [s * hR * 0.62, hdY + hR * 1.25, -0.02]); });
  // Zonas principales
  Z('body', { o: [0, H - 0.12, 0], axis: [0, 1, 0], up: [0, 0, 1], len: B.torsoH + 0.3, group: 'body' });
  const T = B.torsoR;
  m.on('hips', 'body', 0.09).ell([0, H + 0.03, -0.005], [T * 0.94, T * 0.82, T * 0.86]);
  m.on('spine').ell([0, H + B.torsoH * 0.4, 0.006], [T, T * 1.02, T * 0.9 * B.belly]);
  m.on('chest').ell([0, H + B.torsoH * 0.8, 0], [B.chestR * 1.04, B.chestR * 0.94, B.chestR * 0.9]);
  if (!cfg.noBelly) { Z('belly', { o: [0, H + B.torsoH * 0.42, 0], axis: [0, 0, 1], up: [0, 1, 0], polar: true, group: 'belly' }); m.on('spine', 'belly', 0.016).ell([0, H + B.torsoH * 0.43, T * 0.46 * B.belly], [T * 0.72, T * 1.08, T * 0.56]); }
  m.on('neck', 'body', 0.07).cap([0, nkY - 0.06, 0], [0, nkY + 0.06, 0], B.neck, B.neck * 0.95);
  // Brazos y manos
  m.mir((s, d) => {
    const sh = [s * (B.shW - 0.015), sy, 0], el = [s * (B.shW + ca * L * 0.5), sy - sa * L * 0.5, -0.004], wr = [s * (B.shW + ca * L), sy - sa * L, 0.008];
    Z('arm' + d, { o: sh, axis: [s * ca, -sa, 0], up: [0, 0, 1], len: L, group: 'arm', paintAs: 'arm' });
    const R = B.armR; m.on('arm' + d, 'arm' + d, 0.05).cap(sh, el, R * 1.12, R * (B.elbow ?? 0.92)); m.on('fore' + d, undefined, 0.03).cap(el, wr, R * (B.elbow ?? 0.92), R * (B.wrist ?? 0.95));
    Z('hand' + d, { o: wr, axis: [s * ca, -sa, 0], group: 'hand', paintAs: 'hand' });
    const h = B.handR, hc = [wr[0] + s * ca * h * 0.55, wr[1] - sa * h * 0.55, wr[2] + 0.006];
    m.on('hand' + d, 'hand' + d, 0.028).ell(hc, [h * 0.95, h * 0.82, h * 0.86], { rot: [0, 0, -s * A] });
    const fr = h * 0.36, dx = s * ca, dy = -sa, px = -s * sa * -1, py = ca;
    for (let f = -1; f <= 1; f++) { const bx = hc[0] + dx * h * 0.55, by = hc[1] + dy * h * 0.55, bz = hc[2] + f * h * 0.5; m.cap([bx, by, bz], [bx + dx * h * 0.72, by + dy * h * 0.72, bz + f * h * 0.14 + 0.012], fr, fr * 0.86, { k: 0.018 }); }
    m.cap([hc[0] + dx * h * 0.1, hc[1] + dy * h * 0.1, hc[2] + h * 0.6], [hc[0] + dx * h * 0.55 + 0.0 * px, hc[1] + dy * h * 0.35 + py * h * 0.35, hc[2] + h * 1.15], fr, fr * 0.86, { k: 0.018 });
  });
  // Piernas y pies
  m.mir((s, d) => {
    const x = s * B.hipW, x2 = x * 1.05, R = B.legR;
    Z('leg' + d, { o: [x, H + 0.04, 0], axis: [0, -1, 0], up: [0, 0, 1], len: H, group: 'leg', paintAs: 'leg' });
    m.on('leg' + d, 'leg' + d, 0.05).cap([x, H - 0.005, 0], [x2, H * 0.54, 0.012], R * 1.12, R * 0.94); m.on('shin' + d, undefined, 0.03).cap([x2, H * 0.54, 0.012], [x2, 0.085, 0], R * 0.94, R * 0.86);
    Z('foot' + d, { o: [x2, 0.05, 0], axis: [0, 0, 1], group: 'foot', paintAs: 'foot' });
    const F = B.footL; m.on('foot' + d, 'foot' + d, 0.03).ell([x2, 0.058, F * 0.36], [F * 0.7, 0.06, F]);
    if (!cfg.shoes) for (let f = -1; f <= 1; f++) m.ell([x2 + f * F * 0.42, 0.04, F * 1.14 - Math.abs(f) * F * 0.1], [F * 0.26, 0.038, F * 0.3], { k: 0.014 });
    m.box([x2, -0.05, 0.05], [0.2, 0.05, 0.3], 0.001, { sub: true, k: 0.012 });
  });
  // Cabeza
  Z('head', { o: [0, hdY, hz], axis: [0, 0.12, 1], up: [0, 1, 0], polar: true, group: 'head', clear: cfg.faceClear ?? 0.3 });
  const ctx = { m, Z, B, H, hdY, hR, hz, cfg, map, pal, eye: { x: hR * 0.42, y: hdY + hR * 0.04, r: hR * 0.27 }, mouth: { y: hdY - hR * 0.42, w: hR * 0.34, h: hR * 0.24 }, sockets: true };
  (HEADS[cfg.head || 'jaguar'] || HEADS.jaguar)(ctx);
  (TAILS[cfg.tail || 'none'] || TAILS.none)(ctx);
  if (cfg.wings && WINGS[cfg.wings]) {
    const w = cfg.wingScale ?? 1, wy = chY + 0.02, wz = -B.chestR * 0.72;
    m.mir((s, d) => { m.bone('wing' + d, 'chest', [s * 0.05, wy, wz]).bone('wing2' + d, 'wing' + d, [s * (0.05 + 0.3 * w), wy + 0.12 * w, wz - 0.05]).bone('wing3' + d, 'wing2' + d, [s * (0.05 + 0.58 * w), wy + 0.16 * w, wz - 0.07]); });
    Z('wing', { o: [0, 0, 0], group: 'wing', len: 1, plano: true }); m.mir((s, d) => m.addMesh(wingMesh(cfg.wings, s, [s * 0.05, wy, wz], w), (i, g) => { const t = g.t[i]; const a = Math.min(1, Math.max(0, t * 2.4 - 0.25)), b = Math.min(1, Math.max(0, t * 2.4 - 1.15)); return [['wing' + d, 1 - a], ['wing2' + d, a - b], ['wing3' + d, b]].filter((q) => q[1] > 0); }, 'wing'));
  }
  for (const f of cfg.extras || []) f(ctx);
  m.build();
  return { m, ctx, B, hdY, chY, nkY, height: hdY + hR };
}

// ————— Cabezas —————
const skull = (c, w = 1, h = 1, d = 1) => { const { m, hdY, hR, hz } = c; m.on('head', 'head', 0.06).ell([0, hdY, hz], [hR * 1.03 * w, hR * 0.94 * h, hR * 0.94 * d]); };
const cheeks = (c, k = 1) => c.m.mir((s) => c.m.on('head', 'head', 0.09).ell([s * c.hR * 0.5, c.hdY - c.hR * 0.36, c.hz + c.hR * 0.5], [c.hR * 0.42 * k, c.hR * 0.36 * k, c.hR * 0.36 * k]));
const muzzle = (c, z0, z1, r0, r1, y = -0.34, drop = 0.06, wide = 1.15) => {
  const { m, Z, hdY, hR, hz } = c; Z('face', { o: [0, hdY + y * hR, hz + z1 * hR], axis: [0, 0, 1], group: 'face' });
  m.on('head', 'face', 0.05).ell([0, hdY + y * hR, hz + z0 * hR], [r0 * hR * wide, r0 * hR, r0 * hR]).ell([0, hdY + (y - drop) * hR, hz + z1 * hR], [r1 * hR * wide, r1 * hR * 0.86, r1 * hR]);
  Z('nose', { group: 'nose' }); m.on('head', 'nose', 0.012).ell([0, hdY + (y - drop) * hR + r1 * hR * 0.62, hz + (z1 + r1 * 0.78) * hR], [r1 * hR * 0.46, r1 * hR * 0.3, r1 * hR * 0.32]);
};
const earPair = (c, o) => c.m.mir((s, d) => {
  const { m, Z, hdY, hR, hz } = c, x = s * o.x * hR, y = hdY + o.y * hR, z = hz + (o.z ?? 0) * hR, rz = -s * (o.tilt ?? 0.3), R = o.r.map((v) => v * hR);
  const ux = Math.sin(-rz), uy = Math.cos(rz), up = [ux, uy, 0];
  Z('ear' + d, { o: [x, y, z], axis: up, up: [0, 0, 1], len: R[1] * 2, group: 'ear', paintAs: 'ear' });
  const c0 = [x + up[0] * R[1] * 0.7, y + up[1] * R[1] * 0.7, z];
  if (o.two) { m.on('ear' + d, 'ear' + d, 0.035).ell([x + up[0] * R[1] * 0.45, y + up[1] * R[1] * 0.45, z], [R[0] * 0.92, R[1] * 0.62, R[2]], { rot: [0, 0, rz] }); m.on('ear2' + d, 'ear' + d, 0.05).ell([x + up[0] * R[1] * 1.2, y + up[1] * R[1] * 1.2, z - 0.01], [R[0], R[1] * 0.75, R[2]], { rot: [0, 0, rz] }); }
  else m.on('ear' + d, 'ear' + d, 0.035).ell(c0, R, { rot: [o.rx ?? 0, (o.ry ?? 0) * s, rz] });
  if (o.inner !== 0) { Z('earIn' + d, { group: 'earIn', paintAs: 'earIn' }); const q = o.inner ?? 0.62; m.on(o.two ? 'ear2' + d : 'ear' + d, 'earIn' + d, 0.012).ell([c0[0] + (o.two ? up[0] * R[1] * 0.2 : 0), c0[1] - R[1] * (o.two ? -0.2 : 0.06), c0[2] + R[2] * 0.62], [R[0] * q, R[1] * q * (o.two ? 1.05 : 1), R[2] * 0.6], { rot: [o.rx ?? 0, (o.ry ?? 0) * s, rz] }); }
});

export const HEADS = {
  jaguar(c) { skull(c, 1.04, 0.95); cheeks(c, 1.05); muzzle(c, 0.78, 0.98, 0.4, 0.32); earPair(c, { x: 0.62, y: 0.6, r: [0.32, 0.34, 0.15], tilt: 0.5, inner: 0.66 }); c.mouth = { y: c.hdY - c.hR * 0.53, w: c.hR * 0.3, h: c.hR * 0.2 }; },
  xolo(c) { skull(c, 0.94, 0.96); cheeks(c, 0.8); muzzle(c, 0.7, 1.28, 0.37, 0.25, -0.26, 0.1, 1.05); earPair(c, { x: 0.5, y: 0.6, r: [0.25, 0.62, 0.1], tilt: 0.3, inner: 0.64 }); c.mouth = { y: c.hdY - c.hR * 0.47, w: c.hR * 0.24, h: c.hR * 0.15 }; c.eye.x *= 0.98; },
  conejo(c) {
    skull(c, 1, 0.96); cheeks(c, 1.12); muzzle(c, 0.86, 0.94, 0.3, 0.24); earPair(c, { x: 0.36, y: 0.76, r: [0.23, 0.72, 0.12], tilt: 0.16, two: true, inner: 0.6 });
    c.Z('white', { group: 'white' }); c.m.on('head', 'white', 0.004).box([0, c.hdY - c.hR * 0.66, c.hz + c.hR * 0.98], [0.036, 0.034, 0.013], 0.01); c.mouth = { y: c.hdY - c.hR * 0.52, w: c.hR * 0.2, h: c.hR * 0.12 };
  },
  aguila(c) {
    skull(c, 0.98, 0.98); cheeks(c, 0.7); const { m, Z, hdY, hR, hz } = c; Z('beak', { o: [0, hdY, hz + hR], axis: [0, 0, 1], group: 'beak' });
    m.on('head', 'beak', 0.03).chain([[0, hdY - 0.14 * hR, hz + 0.72 * hR, 0.3 * hR], [0, hdY - 0.16 * hR, hz + 1.12 * hR, 0.21 * hR], [0, hdY - 0.32 * hR, hz + 1.38 * hR, 0.1 * hR], [0, hdY - 0.5 * hR, hz + 1.42 * hR, 0.04 * hR]]);
    m.on('jaw', 'beak', 0.02).cap([0, hdY - 0.42 * hR, hz + 0.76 * hR], [0, hdY - 0.46 * hR, hz + 1.1 * hR], 0.15 * hR, 0.07 * hR);
    crest(c, 6, 0.62, 'ear'); c.mouth = null; c.eye.y += hR * 0.08; c.brow = 0.45;
  },
  ajolote(c) {
    skull(c, 1.2, 0.86, 1.0); cheeks(c, 1.05); const { m, Z, hdY, hR, hz } = c;
    m.mir((s, d) => {
      Z('gill' + d, { o: [s * hR, hdY, hz - 0.05], axis: [s, 0.5, 0], up: [0, 0, 1], len: hR * 1.2, group: 'gill', paintAs: 'gill' });
      for (let i = 0; i < 3; i++) {
        const a = [0.95, 0.35, -0.22][i], l = [0.92, 1, 0.78][i] * hR, x0 = s * hR * 0.98, y0 = hdY + hR * (0.32 - i * 0.26), z0 = hz - hR * 0.22; const p = (t) => [x0 + s * Math.cos(a) * l * t, y0 + Math.sin(a) * l * t + 0.12 * hR * t * t, z0 - t * t * 0.18 * hR];
        m.on('ear' + d, 'gill' + d, 0.02).cap(p(0), p(0.55), 0.1 * hR, 0.085 * hR).on('ear2' + d).cap(p(0.55), p(1), 0.085 * hR, 0.05 * hR);
        for (let q = 1; q <= 4; q++) { const t = 0.2 + q * 0.19, b = p(t), n = [-Math.sin(a) * s, Math.cos(a)], fl = hR * 0.2 * (1.15 - t * 0.5); for (const e of [-1, 1]) m.on((t > 0.55 ? 'ear2' : 'ear') + d, undefined, 0.012).cap(b, [b[0] + n[0] * e * fl + s * 0.02, b[1] + n[1] * e * fl + 0.015, b[2] - 0.01], 0.042 * hR + 0.004, 0.012); }
      }
    });
    c.eye = { x: hR * 0.66, y: hdY + hR * 0.02, r: hR * 0.2 }; c.mouth = { y: hdY - hR * 0.26, w: hR * 0.5, h: hR * 0.26 }; c.beady = true; c.freckles = true;
  },
  venado(c) {
    skull(c, 0.92, 0.98); cheeks(c, 0.75); muzzle(c, 0.72, 1.16, 0.36, 0.24, -0.3, 0.12, 1.05); const { m, Z, hdY, hR, hz } = c;
    c.m.mir((s, d) => {
      Z('ear' + d, { o: [s * hR * 0.8, hdY + hR * 0.35, hz], axis: [s, 0.35, 0], len: hR, group: 'ear', paintAs: 'ear' }); m.on('ear' + d, 'ear' + d, 0.03).ell([s * hR * 1.18, hdY + hR * 0.46, hz - 0.03], [hR * 0.44, hR * 0.2, hR * 0.1], { rot: [0, 0, s * 0.35] });
      Z('horn', { o: [0, hdY + hR * 0.8, hz], axis: [0, 1, 0], len: hR * 2, group: 'horn' }); const y = hdY + hR * 0.8;
      m.on('head', 'horn', 0.018).chain([[s * 0.32 * hR, y, hz, 0.1 * hR], [s * 0.55 * hR, y + 0.45 * hR, hz - 0.05, 0.085 * hR], [s * 0.72 * hR, y + 1.0 * hR, hz, 0.07 * hR], [s * 0.6 * hR, y + 1.45 * hR, hz + 0.05, 0.035 * hR]]);
      m.cap([s * 0.52 * hR, y + 0.4 * hR, hz - 0.04], [s * 0.32 * hR, y + 0.85 * hR, hz + 0.09], 0.07 * hR, 0.032 * hR).cap([s * 0.69 * hR, y + 0.88 * hR, hz], [s * 1.08 * hR, y + 1.28 * hR, hz + 0.03], 0.065 * hR, 0.032 * hR);
    });
    c.mouth = { y: hdY - hR * 0.52, w: hR * 0.2, h: hR * 0.13 };
  },
  buho(c) {
    skull(c, 1.1, 0.96); const { m, Z, hdY, hR, hz } = c; Z('face', { o: [0, hdY, hz + hR], axis: [0, 0, 1], group: 'face', polar: true });
    m.mir((s) => m.on('head', 'face', 0.03).ell([s * hR * 0.44, hdY + hR * 0.02, hz + hR * 0.68], [hR * 0.52, hR * 0.54, hR * 0.24]));
    Z('beak', { o: [0, hdY, hz + hR], axis: [0, 0, 1], group: 'beak' }); m.on('head', 'beak', 0.015).chain([[0, hdY - 0.12 * hR, hz + 0.9 * hR, 0.13 * hR], [0, hdY - 0.34 * hR, hz + 1.06 * hR, 0.045 * hR]]);
    earPair(c, { x: 0.68, y: 0.52, r: [0.17, 0.48, 0.13], tilt: 0.62, inner: 0 }); c.eye = { x: hR * 0.44, y: hdY + hR * 0.02, r: hR * 0.38 }; c.mouth = null;
  },
  toro(c) {
    skull(c, 1.05, 0.98); cheeks(c, 0.8); muzzle(c, 0.76, 1.06, 0.42, 0.34, -0.36, 0.08, 1.3); const { m, Z, hdY, hR, hz } = c;
    m.mir((s, d) => { Z('horn' + d, { o: [s * hR * 0.6, hdY + hR * 0.55, hz], axis: [s * 0.7, 0.7, 0], len: hR * 1.3, group: 'horn', paintAs: 'horn' }); m.on('head', 'horn' + d, 0.03).chain([[s * 0.66 * hR, hdY + 0.6 * hR, hz, 0.2 * hR], [s * 1.14 * hR, hdY + 0.78 * hR, hz, 0.15 * hR], [s * 1.38 * hR, hdY + 1.16 * hR, hz + 0.02, 0.09 * hR], [s * 1.3 * hR, hdY + 1.5 * hR, hz + 0.05, 0.03 * hR]]); });
    earPair(c, { x: 0.98, y: 0.18, r: [0.17, 0.36, 0.1], tilt: 1.5, inner: 0.6 }); Z('ring', { o: [0, 0, 0], group: 'ring', paintAs: 'beak' }); m.on('head', 'ring', 0.004).tor([0, hdY - 0.6 * hR, hz + 1.42 * hR], 0.1 * hR, 0.03 * hR);
    c.mouth = { y: hdY - hR * 0.64, w: hR * 0.3, h: hR * 0.14 };
  },
  iguana(c) {
    skull(c, 0.95, 0.9); cheeks(c, 0.95); muzzle(c, 0.72, 1.16, 0.42, 0.33, -0.28, 0.06, 1.1); crest(c, 7, 0.5, 'horn'); c.mouth = { y: c.hdY - c.hR * 0.44, w: c.hR * 0.36, h: c.hR * 0.18 }; c.slit = 1; c.eye.y += c.hR * 0.08;
    c.m.mir((s, d) => { c.Z('ear' + d, { group: 'ear', paintAs: 'ear', o: [s * c.hR, c.hdY, 0], axis: [s, 0.2, 0], len: c.hR }); for (let i = 0; i < 3; i++) c.m.on('ear' + d, 'ear' + d, 0.02).cap([s * c.hR * 0.9, c.hdY + c.hR * (0.2 - i * 0.26), c.hz - 0.06], [s * c.hR * (1.45 - i * 0.08), c.hdY + c.hR * (0.42 - i * 0.36), c.hz - 0.13], 0.1 * c.hR, 0.03 * c.hR); });
  },
  mono(c) {
    skull(c, 1, 0.98); cheeks(c, 0.9); const { m, Z, hdY, hR, hz } = c; Z('face', { o: [0, hdY, hz + hR], axis: [0, 0, 1], group: 'face' });
    m.mir((s) => m.on('head', 'face', 0.05).ell([s * hR * 0.36, hdY + hR * 0.08, hz + hR * 0.62], [hR * 0.42, hR * 0.44, hR * 0.32])); m.ell([0, hdY - hR * 0.42, hz + hR * 0.74], [hR * 0.5, hR * 0.36, hR * 0.36]);
    Z('nose', { group: 'nose' }); m.on('head', 'nose', 0.01).mir((s) => m.ell([s * 0.07 * hR, hdY - hR * 0.22, hz + hR * 1.05], [0.035 * hR + 0.004, 0.03 * hR + 0.003, 0.02]));
    earPair(c, { x: 0.98, y: -0.02, r: [0.3, 0.32, 0.12], tilt: 1.35, inner: 0.66 }); crest(c, 3, 0.3, 'ear'); c.mouth = { y: hdY - hR * 0.52, w: hR * 0.36, h: hR * 0.22 };
  },
  // Cabeza humana (abuela, luchadores, charros). La máscara o el pelo van aparte.
  humano(c) {
    const { m, Z, hdY, hR, hz } = c; skull(c, 0.92, 1); m.on('head', 'head', 0.08).ell([0, hdY - hR * 0.42, hz + hR * 0.16], [hR * 0.66, hR * 0.5, hR * 0.62]);
    Z('noseH', { group: 'head', paintAs: c.map.noseH ? 'noseH' : 'head' }); m.on('head', 'noseH', 0.03).ell([0, hdY - hR * 0.16, hz + hR * 0.98], [hR * 0.13, hR * 0.12, hR * 0.13]); m.mir((s) => m.on('head', 'noseH', 0.02).ell([s * hR * 0.95, hdY - hR * 0.08, hz], [hR * 0.1, hR * 0.18, hR * 0.13]));
    c.eye = { x: hR * 0.36, y: hdY + hR * 0.02, r: hR * 0.21 }; c.mouth = { y: hdY - hR * 0.5, w: hR * 0.32, h: hR * 0.2 };
  },
  calaca(c) {
    const { m, Z, hdY, hR, hz } = c; m.on('head', 'head', 0.05).ell([0, hdY + hR * 0.1, hz - 0.01], [hR * 1.0, hR * 0.92, hR * 0.96]); m.mir((s) => m.ell([s * hR * 0.5, hdY - hR * 0.26, hz + hR * 0.5], [hR * 0.26, hR * 0.2, hR * 0.28]));
    m.on('head', 'head', 0.04).box([0, hdY - hR * 0.56, hz + hR * 0.4], [hR * 0.42, hR * 0.24, hR * 0.36], 0.05); m.mir((s) => m.ell([s * hR * 0.4, hdY + hR * 0.02, hz + hR * 0.98], [hR * 0.29, hR * 0.3, hR * 0.24], { sub: true, k: 0.03 })); m.ell([0, hdY - hR * 0.27, hz + hR * 0.98], [hR * 0.09, hR * 0.14, hR * 0.16], { sub: true, k: 0.015 });
    c.eye = { x: hR * 0.4, y: hdY + hR * 0.02, r: hR * 0.2, z: hz + hR * 0.62 }; c.mouth = { y: hdY - hR * 0.6, w: hR * 0.38, h: hR * 0.14, teeth: true };
  },
  // Larva o polilla: cabeza redonda con antenas.
  polilla(c) {
    skull(c, 1, 0.92); const { m, Z, hdY, hR, hz } = c; m.mir((s, d) => { Z('ear' + d, { o: [s * hR * 0.3, hdY + hR * 0.8, hz], axis: [s * 0.4, 1, 0], len: hR * 1.2, group: 'ear', paintAs: 'ear' }); const p = (t) => [s * hR * (0.28 + 0.75 * t), hdY + hR * (0.8 + 0.95 * t - 0.25 * t * t), hz + 0.05 - 0.05 * t]; m.on('ear' + d, 'ear' + d, 0.015).cap(p(0), p(0.5), 0.05 * hR, 0.05 * hR).on('ear2' + d).cap(p(0.5), p(1), 0.05 * hR, 0.04 * hR); for (let i = 1; i <= 5; i++) { const b = p(0.2 + i * 0.16), w = hR * 0.2 * Math.sin(Math.PI * (0.25 + i * 0.13)); m.on((i > 2 ? 'ear2' : 'ear') + d, undefined, 0.01).cap([b[0] - w, b[1] + w * 0.4, b[2]], [b[0] + w, b[1] + w * 0.4, b[2]], 0.02 * hR + 0.006, 0.02 * hR + 0.004); } });
    c.eye = { x: hR * 0.46, y: hdY + hR * 0.0, r: hR * 0.36 }; c.mouth = { y: hdY - hR * 0.5, w: hR * 0.2, h: hR * 0.12 };
  },
};
function crest(c, n, size, paintAs) {
  const { m, Z, hdY, hR, hz } = c; Z('crest', { o: [0, hdY + hR * 0.5, hz], axis: [0, 1, 0], len: hR * 1.6, group: 'crest', paintAs });
  for (let i = 0; i < n; i++) { const t = i / Math.max(n - 1, 1), a = 0.35 - t * 2.1, y = hdY + Math.cos(a) * hR * 0.82, z = hz + Math.sin(a) * hR * 0.82, l = hR * size * (0.6 + Math.sin(t * Math.PI) * 0.6); m.on('head', 'crest', 0.03).cap([0, y, z], [0, y + Math.cos(a - 0.5) * l, z + Math.sin(a - 0.5) * l], 0.11 * hR, 0.035 * hR); }
}

// ————— Colas —————
const tailBones = (c, pts) => { let p = 'hips'; pts.forEach((q, i) => { c.m.bone('tail' + (i + 1), p, q.slice(0, 3)); p = 'tail' + (i + 1); }); };
const tailZone = (c, len = 0.9) => c.Z('tail', { o: [0, c.H + 0.05, -0.12], axis: [0, 0.45, -0.9], up: [0, 1, 0], len, group: 'tail' });
export const TAILS = {
  none() {},
  gato(c) { const y = c.H, P = [[0, y + 0.03, -0.14, 0.06], [0, y - 0.02, -0.3, 0.052], [0, y + 0.06, -0.46, 0.05], [0, y + 0.22, -0.54, 0.05], [0, y + 0.38, -0.5, 0.056]]; tailBones(c, P); tailZone(c); c.m.K = 0.03; c.m.chain(P, { zone: 'tail', bones: ['tail1', 'tail2', 'tail3', 'tail4'], k: 0.035 }).ell([0, y + 0.41, -0.485], [0.068, 0.085, 0.068], { bone: 'tail5', k: 0.03 }); },
  zorro(c) { const y = c.H, P = [[0, y + 0.03, -0.13, 0.05], [0, y + 0.0, -0.27, 0.09], [0, y + 0.07, -0.44, 0.135], [0, y + 0.23, -0.56, 0.12], [0, y + 0.42, -0.58, 0.05]]; tailBones(c, P); tailZone(c, 0.85); c.m.chain(P, { zone: 'tail', bones: ['tail1', 'tail2', 'tail3', 'tail4'], k: 0.05 }).ell([0, y + 0.47, -0.575], [0.035, 0.07, 0.035], { bone: 'tail5', k: 0.05 }); },
  lagarto(c) { const y = c.H, P = [[0, y + 0.02, -0.1, 0.12], [0, y - 0.08, -0.28, 0.095], [0, y - 0.18, -0.48, 0.07], [0, y - 0.2, -0.68, 0.05], [0, y - 0.12, -0.86, 0.022]]; tailBones(c, P); c.Z('tail', { o: [0, y, -0.1], axis: [0, -0.25, -1], up: [0, 1, 0], len: 0.8, group: 'tail' }); c.m.chain(P, { zone: 'tail', bones: ['tail1', 'tail2', 'tail3', 'tail4'], k: 0.06 }); c.Z('spike', { group: 'crest', paintAs: 'horn' }); for (let i = 0; i < 6; i++) { const t = i / 5, z = -0.2 - t * 0.55, yy = y - 0.0 - Math.sin(t * 1.9) * 0.2 + 0.05 - t * 0.03; c.m.on('tail' + Math.min(4, 1 + Math.floor(t * 4)), 'spike', 0.015).cap([0, yy, z], [0, yy + 0.1 - t * 0.04, z - 0.06], 0.03 - t * 0.008, 0.01); } },
  pez(c) { const y = c.H, P = [[0, y + 0.02, -0.1, 0.11], [0, y - 0.03, -0.27, 0.08], [0, y - 0.02, -0.44, 0.055], [0, y + 0.05, -0.58, 0.04], [0, y + 0.14, -0.7, 0.03]]; tailBones(c, P); tailZone(c, 0.8); c.m.chain(P, { zone: 'tail', bones: ['tail1', 'tail2', 'tail3', 'tail4'], k: 0.06 }); c.Z('fin', { o: [0, y + 0.05, -0.55], axis: [0, 0.3, -1], up: [0, 1, 0], len: 0.4, group: 'fin', paintAs: 'gill' }); c.m.on('tail4', 'fin', 0.02).ell([0, y + 0.13, -0.5], [0.018, 0.15, 0.24], { rot: [0.35, 0, 0] }).on('tail5').ell([0, y + 0.16, -0.72], [0.018, 0.17, 0.14], { rot: [0.5, 0, 0] }); },
  bola(c) { const y = c.H; c.m.bone('tail1', 'hips', [0, y + 0.05, -0.16]); c.Z('tail', { o: [0, y + 0.06, -0.24], axis: [0, 0, -1], polar: true, group: 'tail' }); c.m.on('tail1', 'tail', 0.02).ell([0, y + 0.07, -0.23], [0.1, 0.1, 0.09]); },
  pavo(c) { TAILS.gato(c); },
};

// ————— Personaje listo para usar —————
const cache = new Map();
export function bipedAssets(cfg) {
  const key = JSON.stringify(cfg, (k, v) => (typeof v === 'function' ? v.name + v.toString().length : v)); let a = cache.get(key);
  if (!a) {
    const b = buildBiped(cfg), geo = b.m.geometry(), ctx = b.ctx; a = { b, geo, eyes: null, mouth: null };
    if (!cfg.noEyes) a.eyes = eyeGeometry(b.m, ctx.eye, ctx.hz);
    if (ctx.mouth && !cfg.noMouth) a.mouth = mouthGeometry(b.m, ctx.mouth);
    a.headOrigin = b.m.bones[b.m.boneIdx.head].pos; cache.set(key, a);
  }
  return a;
}
export const clearBipedCache = () => { for (const a of cache.values()) { a.geo.dispose(); a.eyes?.dispose(); a.mouth?.dispose(); } cache.clear(); };

export function eyeGeometry(m, e, hz = 0) {
  const P = [], N = [], E = [], I = [], v = new THREE.Vector3(), q = new THREE.Quaternion(), f = new THREE.Vector3(0, 0, 1), g = [0, 0, 0], SEG = 20, RNG = 11;
  for (const s of [1, -1]) {
    const hit = e.z !== undefined ? [s * e.x, e.y, e.z] : m.ray([s * e.x, e.y, 2], [0, 0, -1], 3) || [s * e.x, e.y, hz + e.x];
    m.grad(hit[0], hit[1], hit[2], g); if (e.z !== undefined) { g[0] = s * 0.12; g[1] = 0; g[2] = 1; }
    const dir = new THREE.Vector3(g[0] * 0.72, g[1] * 0.35, g[2] + 0.45).normalize(); q.setFromUnitVectors(f, dir);
    const depth = e.flat ?? 0.62, c = new THREE.Vector3(...hit).addScaledVector(dir, -e.r * (e.sink ?? 0.3)), base = P.length / 3;
    for (let j = 0; j <= RNG; j++) for (let i = 0; i <= SEG; i++) { const ph = (j / RNG) * Math.PI * 0.56, th = (i / SEG) * Math.PI * 2, sx = Math.sin(ph) * Math.cos(th), sy = Math.sin(ph) * Math.sin(th), sz = Math.cos(ph); v.set(sx * e.r, sy * e.r * (e.tall ?? 1.1), sz * e.r * depth).applyQuaternion(q).add(c); P.push(v.x, v.y, v.z); v.set(sx, sy, sz / depth).normalize().applyQuaternion(q); N.push(v.x, v.y, v.z); const k = Math.min(ph / (Math.PI * 0.5), 1.15); E.push(Math.cos(th) * k, Math.sin(th) * k, s); }
    for (let j = 0; j < RNG; j++) for (let i = 0; i < SEG; i++) { const a = base + j * (SEG + 1) + i, b = a + SEG + 1; I.push(a, b, a + 1, b, b + 1, a + 1); }
  }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); geo.setAttribute('aEye', new THREE.Float32BufferAttribute(E, 3)); geo.setIndex(I); return geo;
}
export function mouthGeometry(m, o) {
  const NX = 16, NY = 9, P = [], N = [], U = [], I = [], g = [0, 0, 0]; let last = 0.3;
  for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) { const u = i / NX, v = j / NY, x = (u * 2 - 1) * o.w, y = o.y + (v * 2 - 1) * o.h; const h = m.ray([x, y, 2], [0, 0, -1], 3); if (h) last = h[2]; m.grad(x, y, last, g); P.push(x + g[0] * 0.003, y + g[1] * 0.003, last + g[2] * 0.004); N.push(...g); U.push(u, v); }
  for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const a = j * (NX + 1) + i, b = a + NX + 1; I.push(a, a + 1, b, b, a + 1, b + 1); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); geo.setIndex(I); return geo;
}
export { eyeMaterial, mouthMaterial, paintMaterial };
