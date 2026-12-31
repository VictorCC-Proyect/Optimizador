// Criaturas de cuatro patas y bolas: jaguar, ajolote, tortuga, coyote, venado, armadillo enrollado, serpiente…
import * as THREE from 'three';
import { SdfModel } from './sdf.js';
import { bipedPaint, eyeGeometry, mouthGeometry, eyeMaterial, mouthMaterial, paintMaterial } from './biped.js';
import { clamp, lerp, damp, Spring, TAU, wrapAngle, ease, rnd, smooth } from '../core/math.js';
import { MOODS, Character } from './character.js';
import { wingMesh } from './wings.js';

const S = Math.sin, C = Math.cos, PI = Math.PI;

function base(cfg, h) {
  const m = new SdfModel({ h, ao: cfg.ao ?? 1 }), { map, pal } = bipedPaint(cfg), used = new Set();
  const Z = (name, z) => { if (!used.has(name)) { used.add(name); m.zone(name, { ...z, paint: map[z?.paintAs || name] }); } m.Z = name; };
  return { m, map, pal, Z, cfg };
}
// Pata: cadera/hombro → rodilla → tobillo → pie con dedos.
function leg(c, id, s, x, y, z, o) {
  const { m, Z } = c, d = id + (s > 0 ? 'L' : 'R'), kx = x * 1.04, kz = z + (o.kz ?? 0), ky = y * (o.k ?? 0.52), fz = z + (o.fz ?? 0), r = o.r;
  m.bone('u' + d, o.bone, [x, y, z]).bone('l' + d, 'u' + d, [kx, ky, kz]).bone('f' + d, 'l' + d, [kx, o.fh ?? r * 0.9, fz]);
  Z('leg' + d, { o: [x, y + r, z], axis: [0, -1, 0], up: [0, 0, 1], len: y + r, group: 'leg', paintAs: 'leg' });
  m.on('u' + d, 'leg' + d, o.blend ?? 0.06).cap([x * 0.9, y + r * 0.2, z], [kx, ky, kz], r * (o.top ?? 1.5), r * 1.02); m.on('l' + d, undefined, 0.03).cap([kx, ky, kz], [kx, (o.fh ?? r * 0.9) + r * 0.2, fz], r * 1.02, r * 0.85);
  Z('foot' + d, { o: [kx, r, fz], axis: [0, 0, 1], group: 'foot', paintAs: 'foot' }); const f = r * (o.foot ?? 1.25);
  m.on('f' + d, 'foot' + d, 0.02).ell([kx, f * 0.55, fz + f * 0.35], [f * 0.95, f * 0.58, f * 1.15]); const n = o.toes ?? 3;
  for (let i = 0; i < n; i++) { const q = (i - (n - 1) / 2) * (f * 1.5 / n); m.ell([kx + q, f * 0.36, fz + f * 1.38 - Math.abs(q) * 0.35], [f * 0.3, f * 0.36, f * 0.36], { k: f * 0.18 }); }
  if (o.claws) { Z('claw', { group: 'claw', paintAs: 'white' }); for (let i = 0; i < n; i++) { const q = (i - (n - 1) / 2) * (f * 1.5 / n); m.on('f' + d, 'claw', 0.004).cap([kx + q, f * 0.32, fz + f * 1.6 - Math.abs(q) * 0.35], [kx + q, f * 0.12, fz + f * 1.98 - Math.abs(q) * 0.4], f * 0.13, f * 0.04); } }
}
const bones = (m, L) => L.forEach(([n, p, ...q]) => m.bone(n, p, q));

const KINDS = {
  jaguar(cfg) {
    const c = base(cfg, cfg.h ?? 0.021), { m, Z } = c, H = 0.5, hy = 0.8, hz = 0.62, R = 0.25;
    bones(m, [['hips', null, 0, H, -0.36], ['spine', 'hips', 0, H + 0.02, -0.08], ['chest', 'spine', 0, H, 0.2], ['neck', 'chest', 0, H + 0.1, 0.38], ['head', 'neck', 0, hy - 0.08, 0.52], ['jaw', 'head', 0, hy - 0.12, 0.72], ['tail1', 'hips', 0, H + 0.07, -0.5], ['tail2', 'tail1', 0, H + 0.02, -0.68], ['tail3', 'tail2', 0, H + 0.02, -0.86], ['tail4', 'tail3', 0, H + 0.14, -1.0], ['tail5', 'tail4', 0, H + 0.3, -1.04], ['earL', 'head', 0.14, hy + 0.17, 0.55], ['earR', 'head', -0.14, hy + 0.17, 0.55]]);
    Z('body', { o: [0, H, -0.6], axis: [0, 0, 1], up: [0, 1, 0], len: 1.2, group: 'body' }); m.on('hips', 'body', 0.1).ell([0, H + 0.0, -0.36], [0.17, 0.18, 0.2]); m.on('spine').ell([0, H - 0.005, -0.06], [0.155, 0.165, 0.26]); m.on('chest').ell([0, H - 0.01, 0.22], [0.18, 0.205, 0.22]); m.on('neck').cap([0, H + 0.06, 0.32], [0, hy - 0.1, 0.52], 0.145, 0.13);
    Z('belly', { o: [0, H - 0.1, 0], axis: [0, -1, 0], polar: true, group: 'belly' }); m.on('spine', 'belly', 0.02).ell([0, H - 0.075, 0.02], [0.115, 0.12, 0.34]);
    const L = { r: 0.066, bone: 'chest', claws: true, toes: 3, top: 1.45 }; m.mir((s) => { leg(c, 'F', s, s * 0.125, H - 0.05, 0.27, { ...L, kz: -0.03, fz: 0.0 }); leg(c, 'B', s, s * 0.125, H - 0.02, -0.36, { ...L, bone: 'hips', kz: 0.07, fz: -0.04, top: 1.75 }); });
    Z('head', { o: [0, hy, hz], axis: [0, 0.1, 1], up: [0, 1, 0], polar: true, group: 'head', clear: 0.3 }); m.on('head', 'head', 0.06).ell([0, hy, hz], [R * 1.05, R * 0.94, R * 0.96]); m.mir((s) => m.ell([s * R * 0.5, hy - R * 0.36, hz + R * 0.5], [R * 0.42, R * 0.36, R * 0.36], { k: 0.07 }));
    Z('face', { o: [0, hy, hz + R], axis: [0, 0, 1], group: 'face' }); m.on('head', 'face', 0.04).ell([0, hy - 0.34 * R, hz + 0.8 * R], [0.46 * R, 0.4 * R, 0.4 * R]).ell([0, hy - 0.4 * R, hz + 1.0 * R], [0.37 * R, 0.28 * R, 0.32 * R]); Z('nose', { group: 'nose' }); m.on('head', 'nose', 0.01).ell([0, hy - 0.2 * R, hz + 1.25 * R], [0.15 * R, 0.1 * R, 0.11 * R]);
    m.mir((s, d) => { Z('ear' + d, { o: [s * 0.15, hy + 0.12, hz], axis: [s * 0.5, 1, 0], len: 0.2, group: 'ear', paintAs: 'ear' }); m.on('ear' + d, 'ear' + d, 0.03).ell([s * 0.175, hy + 0.215, hz - 0.03], [0.08, 0.088, 0.04], { rot: [0, 0, -s * 0.45] }); Z('earIn' + d, { group: 'earIn', paintAs: 'earIn' }); m.on('ear' + d, 'earIn' + d, 0.01).ell([s * 0.173, hy + 0.208, hz - 0.004], [0.052, 0.058, 0.024], { rot: [0, 0, -s * 0.45] }); });
    Z('tail', { o: [0, H, -0.5], axis: [0, 0.2, -1], up: [0, 1, 0], len: 0.7, group: 'tail' }); m.chain([[0, H + 0.06, -0.5, 0.055], [0, H + 0.02, -0.68, 0.048], [0, H + 0.02, -0.86, 0.045], [0, H + 0.14, -1.0, 0.046], [0, H + 0.32, -1.05, 0.055]], { zone: 'tail', bones: ['tail1', 'tail2', 'tail3', 'tail4'], k: 0.04 });
    return { c, eye: { x: R * 0.42, y: hy + R * 0.05, r: R * 0.28 }, mouth: { y: hy - R * 0.56, w: R * 0.32, h: R * 0.2 }, headTop: hy + R, len: 1.1 };
  },
  ajolote(cfg) {
    const c = base(cfg, cfg.h ?? 0.026), { m, Z } = c, H = 0.3, hz = 0.72, hy = 0.42;
    bones(m, [['hips', null, 0, H, -0.36], ['spine', 'hips', 0, H + 0.01, -0.05], ['chest', 'spine', 0, H + 0.02, 0.26], ['neck', 'chest', 0, H + 0.05, 0.44], ['head', 'neck', 0, hy, 0.52], ['jaw', 'head', 0, hy - 0.08, 0.62], ['tail1', 'hips', 0, H, -0.56], ['tail2', 'tail1', 0, H, -0.8], ['tail3', 'tail2', 0, H + 0.01, -1.04], ['tail4', 'tail3', 0, H + 0.02, -1.26], ['tail5', 'tail4', 0, H + 0.03, -1.45]]);
    m.mir((s, d) => m.bone('ear' + d, 'head', [s * 0.33, hy + 0.06, 0.6]).bone('ear2' + d, 'ear' + d, [s * 0.52, hy + 0.2, 0.54]));
    Z('body', { o: [0, H, -0.7], axis: [0, 0, 1], up: [0, 1, 0], len: 1.4, group: 'body' }); m.on('hips', 'body', 0.12).ell([0, H, -0.36], [0.19, 0.17, 0.26]); m.on('spine').ell([0, H, -0.04], [0.225, 0.19, 0.3]); m.on('chest').ell([0, H + 0.01, 0.26], [0.215, 0.185, 0.24]);
    Z('belly', { o: [0, H - 0.1, 0], axis: [0, -1, 0], polar: true, group: 'belly' }); m.on('spine', 'belly', 0.02).ell([0, H - 0.07, 0.02], [0.17, 0.14, 0.42]);
    const L = { r: 0.062, bone: 'chest', toes: 4, top: 1.25, foot: 1.35, blend: 0.05 }; m.mir((s) => { leg(c, 'F', s, s * 0.235, H - 0.06, 0.27, { ...L, kz: 0.0, fz: 0.03 }); leg(c, 'B', s, s * 0.215, H - 0.06, -0.36, { ...L, bone: 'hips', kz: 0.02, fz: 0.0 }); });
    Z('head', { o: [0, hy, hz], axis: [0, 0.2, 1], up: [0, 1, 0], polar: true, group: 'head', clear: 0.34 }); m.on('head', 'head', 0.1).ell([0, hy, hz], [0.36, 0.235, 0.3]).ell([0, hy - 0.06, hz + 0.1], [0.33, 0.17, 0.25]); m.on('neck').ell([0, H + 0.05, 0.48], [0.22, 0.19, 0.2]);
    m.mir((s, d) => {
      Z('gill' + d, { o: [s * 0.3, hy, 0.6], axis: [s, 0.45, -0.1], up: [0, 0, 1], len: 0.5, group: 'gill', paintAs: 'gill' });
      for (let i = 0; i < 3; i++) { const a = [1.0, 0.42, -0.12][i], l = [0.4, 0.44, 0.33][i], x0 = s * 0.31, y0 = hy + 0.11 - i * 0.085, z0 = 0.6 - i * 0.03, p = (t) => [x0 + s * C(a) * l * t, y0 + S(a) * l * t + 0.05 * t * t, z0 - 0.1 * t * t]; m.on('ear' + d, 'gill' + d, 0.03).cap(p(0), p(0.55), 0.044, 0.036).on('ear2' + d).cap(p(0.55), p(1), 0.036, 0.02); for (let q = 1; q <= 5; q++) { const t = 0.16 + q * 0.16, b = p(t), nx = -S(a) * s, ny = C(a), fl = 0.085 * (1.2 - t * 0.6); for (const e of [-1, 1]) m.on((t > 0.55 ? 'ear2' : 'ear') + d, undefined, 0.014).cap(b, [b[0] + nx * e * fl + s * 0.015, b[1] + ny * e * fl + 0.01, b[2] - 0.015], 0.019, 0.011); } }
    });
    Z('tail', { o: [0, H, -0.5], axis: [0, 0, -1], up: [0, 1, 0], len: 1.0, group: 'tail' }); m.chain([[0, H, -0.5, 0.15], [0, H, -0.8, 0.105], [0, H + 0.01, -1.06, 0.07], [0, H + 0.02, -1.28, 0.045], [0, H + 0.03, -1.45, 0.025]], { zone: 'tail', bones: ['tail1', 'tail2', 'tail3', 'tail4'], k: 0.06 });
    Z('fin', { o: [0, H, -0.6], axis: [0, 0, -1], up: [0, 1, 0], len: 1.0, group: 'fin', paintAs: 'gill' }); [[-0.66, 0.12, 'tail1'], [-0.9, 0.17, 'tail2'], [-1.14, 0.17, 'tail3'], [-1.36, 0.12, 'tail4']].forEach(([z, r, b]) => m.on(b, 'fin', 0.03).ell([0, H + 0.05, z], [0.02, r, 0.2]));
    m.on('spine', 'fin', 0.03).ell([0, H + 0.17, -0.1], [0.018, 0.07, 0.36]);
    if (cfg.spikes) { Z('horn', { o: [0, H, 0], axis: [0, 1, 0], len: 0.4, group: 'horn' }); for (let i = 0; i < 6; i++) { const z = 0.34 - i * 0.24, b = z > 0.12 ? 'chest' : z > -0.2 ? 'spine' : z > -0.5 ? 'hips' : z > -0.75 ? 'tail1' : 'tail2'; m.on(b, 'horn', 0.02).cap([0, H + 0.14 - Math.max(0, -z - 0.4) * 0.1, z], [0, H + 0.14 + 0.2 * (1 - Math.abs(i - 2) * 0.16), z - 0.09], 0.05, 0.012); } }
    return { c, eye: { x: 0.225, y: hy + 0.03, r: 0.062, sink: 0.25 }, mouth: { y: hy - 0.09, w: 0.17, h: 0.09 }, beady: true, headTop: hy + 0.3, len: 1.6 };
  },
  tortuga(cfg) {
    const c = base(cfg, cfg.h ?? 0.045), { m, Z } = c, H = 0.86, hy = 1.12, hz = 1.62;
    bones(m, [['hips', null, 0, H, -0.5], ['spine', 'hips', 0, H + 0.1, 0], ['chest', 'spine', 0, H, 0.5], ['neck', 'chest', 0, H + 0.02, 0.95], ['neck2', 'neck', 0, H + 0.1, 1.2], ['head', 'neck2', 0, hy - 0.04, 1.42], ['jaw', 'head', 0, hy - 0.12, 1.55], ['tail1', 'hips', 0, H - 0.1, -1.05], ['tail2', 'tail1', 0, H - 0.2, -1.25], ['tail3', 'tail2', 0, H - 0.26, -1.42]]);
    Z('body', { o: [0, H, -1], axis: [0, 0, 1], up: [0, 1, 0], len: 2, group: 'body' }); m.on('spine', 'body', 0.1).ell([0, H - 0.02, 0], [0.86, 0.36, 1.04]); m.on('neck', 'body', 0.12).cap([0, H, 0.8], [0, H + 0.1, 1.2], 0.25, 0.2).on('neck2').cap([0, H + 0.1, 1.2], [0, hy - 0.02, 1.48], 0.2, 0.18);
    Z('shell', { o: [0, H + 0.05, 0], axis: [0, 1, 0], up: [0, 0, 1], polar: true, group: 'shell', paintAs: 'shell' }); m.on('spine', 'shell', 0.03).ell([0, H + 0.12, 0], [1.02, 0.7, 1.18]).box([0, H + 1.12, 0], [2, 0.42, 2], 0.05, { sub: true, k: 0.12 });
    Z('rim', { o: [0, H, 0], axis: [0, 1, 0], up: [0, 0, 1], len: 0.4, group: 'rim', paintAs: 'rim' }); for (let i = 0; i < 18; i++) { const a = i / 18 * TAU; m.on('spine', 'rim', 0.04).ell([S(a) * 1.0, H + 0.07, C(a) * 1.16], [0.19, 0.12, 0.19]); }
    const L = { r: 0.2, bone: 'chest', toes: 4, top: 1.2, foot: 1.12, blend: 0.1, fh: 0.2 }; m.mir((s) => { leg(c, 'F', s, s * 0.68, H - 0.16, 0.62, { ...L }); leg(c, 'B', s, s * 0.66, H - 0.16, -0.66, { ...L, bone: 'hips' }); });
    Z('head', { o: [0, hy, hz], axis: [0, 0.1, 1], up: [0, 1, 0], polar: true, group: 'head', clear: 0.3 }); m.on('head', 'head', 0.09).ell([0, hy, hz], [0.27, 0.25, 0.3]).ell([0, hy - 0.05, hz + 0.18], [0.21, 0.17, 0.19]); Z('face', { o: [0, hy, hz + 0.3], axis: [0, 0, 1], group: 'face' }); m.on('head', 'face', 0.03).ell([0, hy - 0.09, hz + 0.25], [0.18, 0.12, 0.15]);
    Z('tail', { o: [0, H, -1], axis: [0, -0.3, -1], len: 0.5, group: 'tail' }); m.chain([[0, H - 0.08, -1.02, 0.14], [0, H - 0.2, -1.25, 0.09], [0, H - 0.26, -1.42, 0.04]], { zone: 'tail', bones: ['tail1', 'tail2'], k: 0.08 });
    return { c, eye: { x: 0.165, y: hy + 0.05, r: 0.078 }, mouth: { y: hy - 0.13, w: 0.13, h: 0.05 }, headTop: hy + 0.3, len: 2.6 };
  },
  coyote(cfg) {
    const c = base(cfg, cfg.h ?? 0.022), { m, Z } = c, H = 0.58, hy = 0.92, hz = 0.62, R = 0.2;
    bones(m, [['hips', null, 0, H, -0.36], ['spine', 'hips', 0, H + 0.02, -0.08], ['chest', 'spine', 0, H, 0.2], ['neck', 'chest', 0, H + 0.12, 0.34], ['head', 'neck', 0, hy - 0.06, 0.5], ['jaw', 'head', 0, hy - 0.08, 0.7], ['tail1', 'hips', 0, H + 0.04, -0.5], ['tail2', 'tail1', 0, H - 0.02, -0.66], ['tail3', 'tail2', 0, H - 0.04, -0.84], ['tail4', 'tail3', 0, H + 0.02, -1.0], ['tail5', 'tail4', 0, H + 0.1, -1.12], ['earL', 'head', 0.1, hy + 0.14, 0.56], ['earR', 'head', -0.1, hy + 0.14, 0.56]]);
    Z('body', { o: [0, H, -0.6], axis: [0, 0, 1], up: [0, 1, 0], len: 1.2, group: 'body' }); m.on('hips', 'body', 0.09).ell([0, H, -0.36], [0.145, 0.16, 0.18]); m.on('spine').ell([0, H, -0.06], [0.135, 0.15, 0.26]); m.on('chest').ell([0, H - 0.01, 0.22], [0.16, 0.2, 0.2]); m.on('neck').cap([0, H + 0.06, 0.3], [0, hy - 0.06, 0.52], 0.14, 0.11);
    const L = { r: 0.055, bone: 'chest', claws: true, toes: 3, top: 1.4 }; m.mir((s) => { leg(c, 'F', s, s * 0.11, H - 0.06, 0.26, { ...L, kz: -0.03 }); leg(c, 'B', s, s * 0.11, H - 0.02, -0.36, { ...L, bone: 'hips', kz: 0.08, fz: -0.05, top: 1.9 }); });
    Z('head', { o: [0, hy, hz], axis: [0, 0.1, 1], up: [0, 1, 0], polar: true, group: 'head', clear: 0.3 }); m.on('head', 'head', 0.05).ell([0, hy, hz], [R, R * 0.95, R * 0.98]); Z('face', { o: [0, hy, hz + R], axis: [0, 0, 1], group: 'face' }); m.on('head', 'face', 0.04).ell([0, hy - 0.28 * R, hz + 0.7 * R], [0.42 * R, 0.4 * R, 0.4 * R]).ell([0, hy - 0.38 * R, hz + 1.5 * R], [0.27 * R, 0.24 * R, 0.4 * R]); Z('nose', { group: 'nose' }); m.on('head', 'nose', 0.01).ell([0, hy - 0.22 * R, hz + 1.86 * R], [0.13 * R, 0.1 * R, 0.1 * R]);
    m.mir((s, d) => { Z('ear' + d, { o: [s * 0.1, hy + 0.12, hz], axis: [s * 0.3, 1, 0], len: 0.3, group: 'ear', paintAs: 'ear' }); m.on('ear' + d, 'ear' + d, 0.03).ell([s * 0.135, hy + 0.26, hz - 0.04], [0.06, 0.15, 0.035], { rot: [0, 0, -s * 0.3] }); Z('earIn' + d, { group: 'earIn', paintAs: 'earIn' }); m.on('ear' + d, 'earIn' + d, 0.01).ell([s * 0.134, hy + 0.25, hz - 0.018], [0.038, 0.105, 0.02], { rot: [0, 0, -s * 0.3] }); });
    Z('tail', { o: [0, H, -0.5], axis: [0, 0.05, -1], up: [0, 1, 0], len: 0.7, group: 'tail' }); m.chain([[0, H + 0.03, -0.48, 0.045], [0, H - 0.02, -0.66, 0.085], [0, H - 0.04, -0.84, 0.11], [0, H + 0.02, -1.0, 0.085], [0, H + 0.12, -1.14, 0.025]], { zone: 'tail', bones: ['tail1', 'tail2', 'tail3', 'tail4'], k: 0.05 });
    return { c, eye: { x: R * 0.44, y: hy + R * 0.12, r: R * 0.27 }, mouth: { y: hy - R * 0.52, w: R * 0.24, h: R * 0.13 }, headTop: hy + R, len: 1.1 };
  },
  armadillo(cfg) {
    const c = base(cfg, cfg.h ?? 0.022), { m, Z } = c, H = 0.42, hy = 0.5, hz = 0.74, R = 0.17;
    bones(m, [['hips', null, 0, H, -0.34], ['spine', 'hips', 0, H + 0.04, -0.05], ['chest', 'spine', 0, H + 0.02, 0.24], ['neck', 'chest', 0, H + 0.03, 0.42], ['head', 'neck', 0, hy - 0.02, 0.56], ['jaw', 'head', 0, hy - 0.08, 0.72], ['tail1', 'hips', 0, H - 0.04, -0.6], ['tail2', 'tail1', 0, H - 0.1, -0.78], ['tail3', 'tail2', 0, H - 0.17, -0.96], ['tail4', 'tail3', 0, H - 0.22, -1.12], ['tail5', 'tail4', 0, H - 0.24, -1.28], ['earL', 'head', 0.09, hy + 0.13, 0.62], ['earR', 'head', -0.09, hy + 0.13, 0.62]]);
    Z('belly', { o: [0, H - 0.1, 0], axis: [0, -1, 0], polar: true, group: 'belly' }); m.on('hips', 'belly', 0.08).ell([0, H - 0.05, -0.3], [0.22, 0.2, 0.26]).on('chest').ell([0, H - 0.05, 0.2], [0.21, 0.19, 0.24]).on('spine').ell([0, H - 0.05, -0.04], [0.23, 0.2, 0.3]); m.on('neck').cap([0, H + 0.02, 0.36], [0, hy - 0.02, 0.62], 0.13, 0.11);
    Z('body', { o: [0, H, -0.62], axis: [0, 0, 1], up: [0, 1, 0], len: 1.15, group: 'body' }); for (let i = 0; i < 9; i++) { const z = -0.53 + i * 0.112, r = 0.345 * Math.sqrt(Math.max(0.12, 1 - ((z + 0.06) / 0.62) ** 2)); m.on(z < -0.2 ? 'hips' : z < 0.1 ? 'spine' : 'chest', 'body', 0.014).ell([0, H + 0.045, z], [r, r * 0.95, 0.082]); } m.on('spine', 'body', 0.03).box([0, H - 0.42, 0], [0.6, 0.2, 0.9], 0.04, { sub: true, k: 0.05 });
    if (cfg.spikes !== false) { Z('horn', { o: [0, H, 0], axis: [0, 1, 0], len: 0.5, group: 'horn', paintAs: 'horn' }); for (let i = 0; i < 7; i++) { const z = -0.47 + i * 0.135, r = 0.33 * Math.sqrt(Math.max(0.12, 1 - ((z + 0.06) / 0.62) ** 2)); for (const a of [-0.62, 0, 0.62]) m.on(z < -0.2 ? 'hips' : z < 0.1 ? 'spine' : 'chest', 'horn', 0.018).cap([S(a) * r * 0.95, H + 0.045 + C(a) * r * 0.9, z], [S(a) * (r + 0.09), H + 0.045 + C(a) * (r + 0.085), z - 0.05], 0.036, 0.01); } }
    const L = { r: 0.062, bone: 'chest', claws: true, toes: 4, top: 1.4, foot: 1.35 }; m.mir((s) => { leg(c, 'F', s, s * 0.17, H - 0.12, 0.26, { ...L, kz: -0.02 }); leg(c, 'B', s, s * 0.18, H - 0.12, -0.34, { ...L, bone: 'hips', kz: 0.04, fz: -0.01, top: 1.7 }); });
    Z('head', { o: [0, hy, hz], axis: [0, 0, 1], up: [0, 1, 0], polar: true, group: 'head', clear: 0.28 }); m.on('head', 'head', 0.05).ell([0, hy, hz], [R, R * 0.92, R * 1.1]); Z('plate', { o: [0, hy + 0.05, hz], axis: [0, 1, 0], polar: true, group: 'body', paintAs: 'body' }); m.on('head', 'plate', 0.012).ell([0, hy + 0.075, hz - 0.03], [R * 0.86, R * 0.62, R * 0.98]); Z('face', { o: [0, hy, hz + R], axis: [0, 0, 1], group: 'face' }); m.on('head', 'face', 0.04).cap([0, hy - 0.05, hz + 0.1], [0, hy - 0.11, hz + 0.36], 0.095, 0.05); Z('nose', { group: 'nose' }); m.on('head', 'nose', 0.01).ell([0, hy - 0.1, hz + 0.415], [0.036, 0.03, 0.03]);
    m.mir((s, d) => { Z('ear' + d, { o: [s * 0.09, hy + 0.1, hz - 0.08], axis: [s * 0.4, 1, 0], len: 0.26, group: 'ear', paintAs: 'ear' }); m.on('ear' + d, 'ear' + d, 0.02).ell([s * 0.13, hy + 0.23, hz - 0.12], [0.062, 0.14, 0.035], { rot: [0.15, 0, -s * 0.35] }); Z('earIn' + d, { group: 'earIn', paintAs: 'earIn' }); m.on('ear' + d, 'earIn' + d, 0.008).ell([s * 0.128, hy + 0.225, hz - 0.098], [0.038, 0.1, 0.022], { rot: [0.15, 0, -s * 0.35] }); });
    Z('tail', { o: [0, H, -0.56], axis: [0, -0.3, -1], up: [0, 1, 0], len: 0.85, group: 'tail' }); m.chain([[0, H - 0.02, -0.54, 0.13], [0, H - 0.1, -0.78, 0.095], [0, H - 0.17, -0.96, 0.072], [0, H - 0.22, -1.12, 0.05], [0, H - 0.24, -1.3, 0.024]], { zone: 'tail', bones: ['tail1', 'tail2', 'tail3', 'tail4'], k: 0.03 });
    return { c, eye: { x: 0.092, y: hy + 0.03, r: 0.05 }, mouth: { y: hy - 0.12, w: 0.06, h: 0.03 }, headTop: hy + R + 0.2, len: 1.5 };
  },
  // Ave quetzal: alas grandes y cola larguísima con ojos de pluma
  quetzal(cfg) {
    const w = cfg.wingScale ?? 1.75, c = base(cfg, cfg.h ?? 0.027), { m, Z } = c, H = 0.74, hy = 1.24, hz = 0.44, R = 0.21;
    bones(m, [['hips', null, 0, H, -0.12], ['spine', 'hips', 0, H + 0.06, 0.02], ['chest', 'spine', 0, H + 0.12, 0.12], ['neck', 'chest', 0, H + 0.26, 0.22], ['head', 'neck', 0, hy - 0.1, 0.36], ['jaw', 'head', 0, hy - 0.08, 0.56], ['tail1', 'hips', 0, H - 0.02, -0.4], ['tail2', 'tail1', 0, H - 0.04, -0.75], ['tail3', 'tail2', 0, H - 0.06, -1.12], ['tail4', 'tail3', 0, H - 0.08, -1.5], ['tail5', 'tail4', 0, H - 0.1, -1.9]]); m.mir((s, d) => m.bone('wing' + d, 'chest', [s * 0.14, H + 0.22, 0.04]).bone('wing2' + d, 'wing' + d, [s * (0.14 + 0.3 * w), H + 0.22 + 0.12 * w, -0.01]).bone('wing3' + d, 'wing2' + d, [s * (0.14 + 0.58 * w), H + 0.22 + 0.16 * w, -0.03]));
    Z('body', { o: [0, H, -0.4], axis: [0, 0.3, 1], up: [0, 1, 0], len: 0.9, group: 'body' }); m.on('hips', 'body', 0.1).ell([0, H, -0.16], [0.21, 0.21, 0.29]).on('chest').ell([0, H + 0.1, 0.1], [0.235, 0.26, 0.26]); m.on('neck').cap([0, H + 0.2, 0.16], [0, hy - 0.08, 0.38], 0.165, 0.14); Z('belly', { o: [0, H, 0.2], axis: [0, -0.4, 1], polar: true, group: 'belly' }); m.on('chest', 'belly', 0.02).ell([0, H + 0.05, 0.17], [0.175, 0.22, 0.22]);
    m.mir((s) => leg(c, 'B', s, s * 0.11, H - 0.16, -0.04, { r: 0.042, bone: 'hips', claws: true, toes: 3, foot: 1.9, kz: 0.06, fz: 0.0, top: 2.3, blend: 0.08 }));
    Z('head', { o: [0, hy, hz], axis: [0, 0.1, 1], up: [0, 1, 0], polar: true, group: 'head', clear: 0.3 }); m.on('head', 'head', 0.05).ell([0, hy, hz], [R, R * 0.95, R]); Z('beak', { o: [0, hy, hz + R], axis: [0, 0, 1], group: 'beak' }); m.on('head', 'beak', 0.02).chain([[0, hy - 0.03, hz + 0.15, 0.07], [0, hy - 0.04, hz + 0.3, 0.05], [0, hy - 0.1, hz + 0.38, 0.014]]); m.on('jaw', 'beak', 0.01).cap([0, hy - 0.085, hz + 0.15], [0, hy - 0.1, hz + 0.28], 0.036, 0.012);
    Z('crest', { o: [0, hy + 0.1, hz], axis: [0, 1, -0.3], len: 0.5, group: 'crest', paintAs: 'ear' }); for (let i = 0; i < 6; i++) { const a = -0.55 + i * 0.36, l = 0.3 + 0.12 * S((i / 5) * PI); m.on('head', 'crest', 0.02).ell([0, hy + C(a) * (R + l * 0.42) * 0.95, hz - S(a) * (R + l * 0.42)], [0.026, l * 0.55, 0.052], { rot: [-a, 0, 0] }); }
    Z('tail', { o: [0, H, -0.35], axis: [0, 0, -1], up: [0, 1, 0], len: 1.9, group: 'tail', paintAs: 'wing' }); for (const [x, l] of [[0, 5], [-0.11, 4], [0.11, 4], [-0.2, 2.6], [0.2, 2.6]]) for (let i = 0; i < l * 2; i++) { const t = i / 2, q = Math.min(5, Math.floor(t) + 1); m.on('tail' + q, 'tail', 0.02).ell([x * (1 + t * 0.35), H + 0.01 - t * 0.022 + (x ? -0.01 : 0.012), -0.42 - t * 0.33], [0.085 - t * 0.006, 0.02, 0.2]); } Z('eyeT', { axis: [0, 1, 0], polar: true, group: 'horn', paintAs: 'horn' }); for (const [x, z, q] of [[0, -2.12, 5], [-0.27, -1.78, 4], [0.27, -1.78, 4], [-0.4, -1.3, 3], [0.4, -1.3, 3]]) m.on('tail' + q, 'eyeT', 0.02).ell([x, H - 0.04 + z * 0.02, z], [0.12, 0.026, 0.15]);
    Z('wing', { o: [0, 0, 0], group: 'wing', len: 1, plano: true }); m.mir((s, d) => m.addMesh(wingMesh('ave', s, [s * 0.14, H + 0.22, 0.04], w), (i, g) => { const t = g.t[i], a = Math.min(1, Math.max(0, t * 2.4 - 0.25)), b = Math.min(1, Math.max(0, t * 2.4 - 1.15)); return [['wing' + d, 1 - a], ['wing2' + d, a - b], ['wing3' + d, b]].filter((q) => q[1] > 0); }, 'wing'));
    return { c, eye: { x: R * 0.5, y: hy + R * 0.12, r: R * 0.27 }, mouth: { y: hy - R * 0.62, w: 0.02, h: 0.01 }, headTop: hy + R + 0.3, len: 2.4 };
  },
  // Armadillo enrollado: la forma de rodar.
  bola(cfg) {
    const c = base(cfg, cfg.h ?? 0.024), { m, Z } = c, R = 0.44; bones(m, [['hips', null, 0, 0, 0]]);
    Z('body', { o: [-R, 0, 0], axis: [1, 0, 0], up: [0, 1, 0], len: R * 2, group: 'body' });
    for (let i = 0; i < 7; i++) { const x = (i - 3) * 0.12, r = Math.sqrt(Math.max(0.01, R * R - x * x)); m.on('hips', 'body', 0.016).ell([x, 0, 0], [0.098, r * 1.0, r * 1.0]); } m.ell([0, 0, 0], [R * 0.93, R * 0.93, R * 0.93], { k: 0.02 });
    Z('horn', { o: [-R, 0, 0], axis: [1, 0, 0], up: [0, 1, 0], len: R * 2, group: 'horn', paintAs: 'horn' }); for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; for (const x of [-0.12, 0.12]) { const r = Math.sqrt(R * R - x * x), b = a + (x > 0 ? 0.35 : 0); m.on('hips', 'horn', 0.018).cap([x, S(b) * r * 0.95, C(b) * r * 0.95], [x * 1.15, S(b) * (r + 0.07), C(b) * (r + 0.07)], 0.04, 0.016); } }
    return { c, noFace: true, headTop: R, len: R };
  },
};

export function quadPaintExtra(cfg, pal) { return { shell: { pat: 'mezcla', u: 18, v: 9, base: pal.b, base2: pal.a, c1: pal.c, c2: pal.e, glow: 0.3 }, rim: { pat: 'liso', base: pal.c, base2: pal.d }, ...(cfg.paint || {}) }; }
const cache = new Map();
export function quadAssets(cfg) {
  const key = JSON.stringify(cfg); let a = cache.get(key); if (a) return a;
  const pal = bipedPaint({ ...cfg, paint: null }).pal, r = KINDS[cfg.kind]({ ...cfg, paint: quadPaintExtra(cfg, pal) }); r.c.m.build(); a = { r, m: r.c.m, pal, geo: r.c.m.geometry() };
  if (!r.noFace) { a.eyes = eyeGeometry(r.c.m, r.eye, 0); a.mouth = mouthGeometry(r.c.m, r.mouth); a.headOrigin = r.c.m.bones[r.c.m.boneIdx.head].pos; }
  cache.set(key, a); return a;
}

// ————— Movimiento de cuatro patas —————
const LEGS = ['FL', 'FR', 'BL', 'BR'];
export const QANIMS = {
  idle(P, t, c) { const b = S(t * 2); P.root(0, b * 0.006, 0); P('chest', b * 0.015, 0, 0); P('neck', -0.05 + b * 0.02, S(t * 0.6) * 0.12, 0); P('head', 0.04, S(t * 0.6 + 0.4) * 0.14, 0); },
  walk(P, t, c) { const p = c.phase, k = c.gaitK ?? 1; LEGS.forEach((l, i) => { const q = p + [0, PI, PI * 1.5, PI * 0.5][i], f = S(q), u = Math.max(0, C(q)); P('u' + l, -f * 0.42 * k, 0, 0); P('l' + l, u * (l[0] === 'F' ? 0.75 : 0.5) * k, 0, 0); P('f' + l, f * 0.2 - u * 0.35, 0, 0); }); P.root(0, Math.abs(S(p)) * 0.018, S(p) * 0); P('hips', 0, S(p) * 0.05, C(p) * 0.03); P('chest', 0, -S(p) * 0.06, -C(p) * 0.03); P('neck', S(p * 2) * 0.03, 0, 0); P('head', -S(p * 2) * 0.03, S(p) * 0.04, 0); },
  run(P, t, c) { const p = c.phase, k = clamp(c.speed, 0.4, 1.5); LEGS.forEach((l, i) => { const q = p + [0, 0.45, PI + 0.2, PI + 0.65][i], f = S(q), u = Math.max(0, C(q)); P('u' + l, -f * 0.85 * k, 0, 0); P('l' + l, l[0] === 'F' ? u * 1.25 * k : -0.1 + u * 1.05 * k, 0, 0); P('f' + l, f * 0.35, 0, 0); }); const b = S(p + 0.8); P.root(0, Math.max(0, b) * 0.13 * k, 0); P('hips', b * 0.13 * k, 0, 0); P('spine', -b * 0.16 * k, 0, 0); P('chest', -b * 0.13 * k, 0, 0); P('neck', b * 0.12, 0, 0); P('head', b * 0.1, 0, 0); },
  jump(P, t, c) { const u = clamp(c.vy / 8, -1, 1); P('hips', -0.1 * u, 0, 0); P('spine', -0.06, 0, 0); for (const l of LEGS) { const f = l[0] === 'F'; P('u' + l, f ? -0.9 * Math.max(0.1, u + 0.4) : 0.75 * Math.max(0.1, u + 0.4), 0, 0); P('l' + l, f ? 0.5 : 0.3, 0, 0); P('f' + l, 0.4, 0, 0); } P('head', 0.15 * u, 0, 0); },
  swim(P, t, c) { const p = t * 9; P('hips', 0, S(p) * 0.1, 0); P('spine', 0, S(p - 0.7) * 0.08, 0); P('chest', 0, S(p - 1.4) * 0.07, 0); P('head', 0, -S(p - 1.4) * 0.12, 0); for (const l of LEGS) { const s = l[1] === 'L' ? 1 : -1; P('u' + l, 1.0 + S(p * 0.5 + (l[0] === 'F' ? 0 : 2)) * 0.25, 0, s * 0.35); P('l' + l, 0.3, 0, 0); P('f' + l, 0.5, 0, 0); } },
  swipe(P, t, c) { const u = c.u, a = ease.out3(clamp(u * 2.4)), r = 1 - smooth(0.55, 1, u); P('hips', -0.18 * r, 0, 0); P('chest', -0.3 * r, lerp(0.35, -0.4, a) * r, 0); P('head', 0.3 * r, 0, 0); P('uFR', lerp(-0.5, -1.7, a) * r, 0, lerp(-1.1, 0.3, a) * r); P('lFR', 0.3 * r, 0, 0); P('uFL', 0.3 * r, 0, 0); P('uBL', -0.2 * r, 0, 0); P('uBR', 0.2 * r, 0, 0); },
  swipe2(P, t, c) { const u = c.u, a = ease.out3(clamp(u * 2.4)), r = 1 - smooth(0.55, 1, u); P('hips', -0.18 * r, 0, 0); P('chest', -0.3 * r, lerp(-0.35, 0.4, a) * r, 0); P('head', 0.3 * r, 0, 0); P('uFL', lerp(-0.5, -1.7, a) * r, 0, lerp(1.1, -0.3, a) * r); P('lFL', 0.3 * r, 0, 0); P('uFR', 0.3 * r, 0, 0); P('uBR', -0.2 * r, 0, 0); P('uBL', 0.2 * r, 0, 0); },
  pounce(P, t, c) { P('hips', 0.1, 0, 0); P('chest', -0.15, 0, 0); P('head', 0.1, 0, 0); for (const l of LEGS) { const f = l[0] === 'F'; P('u' + l, f ? -1.35 : 1.0, 0, (l[1] === 'L' ? 1 : -1) * (f ? 0.18 : 0)); P('l' + l, 0.15, 0, 0); } },
  bite(P, t, c) { const u = c.u, a = S(clamp(u * 1.6) * PI); P('chest', -0.12 * a, 0, 0); P('neck', -0.35 * a, 0, 0); P('head', 0.45 * a - 0.35 * S(clamp(u * 3) * PI), 0, 0); P('jaw', 0.7 * S(clamp(u * 2.5) * PI), 0, 0); },
  roar(P, t, c) { const u = c.u, a = Math.min(1, u * 6, (1 - u) * 6), w = S(t * 42) * 0.03 * a; P('hips', 0.08 * a, 0, 0); P('chest', -0.22 * a, 0, w); P('neck', -0.4 * a, w, 0); P('head', -0.3 * a, 0, w); P('jaw', 0.8 * a, 0, 0); P('uFL', 0.15 * a, 0, 0.12 * a); P('uFR', 0.15 * a, 0, -0.12 * a); },
  stomp(P, t, c) { const u = c.u, a = clamp(u * 2.6), b = ease.in3(clamp((u - 0.42) * 6)), k = a * (1 - b); P.root(0, 0.05 * k, 0); P('hips', -0.42 * k, 0, 0); P('chest', -0.1 * k, 0, 0); P('head', 0.2 * k, 0, 0); P('uFL', -1.0 * k, 0, 0.1); P('uFR', -1.0 * k, 0, -0.1); P('lFL', 0.8 * k, 0, 0); P('lFR', 0.8 * k, 0, 0); P('uBL', 0.42 * k, 0, 0); P('uBR', 0.42 * k, 0, 0); },
  fly(P, t, c) { const f = S(t * (c.flapRate ?? 5)); P.root(0, -f * 0.09 * (c.wingFlap ?? 1), 0); P('hips', 0.12, 0, 0); P('chest', 0.1 + f * 0.03, 0, 0); P('neck', -0.25, S(t * 0.7) * 0.1, 0); P('head', 0.12 - f * 0.05, S(t * 0.7) * 0.12, 0); for (const l of ['BL', 'BR']) { P('u' + l, 0.95 + f * 0.05, 0, 0); P('l' + l, -0.3, 0, 0); P('f' + l, 0.7, 0, 0); } },
  stoop(P, t) { P('hips', 0.55, 0, 0); P('chest', 0.25, 0, 0); P('neck', -0.3, 0, 0); P('head', -0.3, 0, S(t * 30) * 0.02); for (const l of ['BL', 'BR']) { P('u' + l, 1.3, 0, 0); P('l' + l, 0.2, 0, 0); P('f' + l, 0.8, 0, 0); } },
  peck(P, t, c) { const u = c.u, a = S(clamp(u * 1.5) * PI), w = clamp(u * 6) * (1 - clamp((u - 0.16) * 6)); P('hips', 0.35 * a - 0.15 * w, 0, 0); P('chest', 0.3 * a - 0.2 * w, 0, 0); P('neck', 0.5 * a - 0.4 * w, 0, 0); P('head', 0.2 * a, 0, 0); P('jaw', 0.5 * a, 0, 0); },
  stun(P, t, c) { P.root(0, -(c.stunDrop ?? 0.12), 0); P('neck', 0.35, S(t * 5) * 0.2, 0); P('head', 0.3 + S(t * 9) * 0.06, S(t * 5 + 1) * 0.25, S(t * 5) * 0.2); for (const l of LEGS) { P('u' + l, (l[0] === 'F' ? -0.5 : 0.4) + S(t * 7 + l.charCodeAt(1)) * 0.12, 0, (l[1] === 'L' ? 1 : -1) * 0.35); P('l' + l, 0.3, 0, 0); } P('jaw', 0.35, 0, 0); },
  belly(P, t, c) { for (const [i, l] of LEGS.entries()) { P('u' + l, S(t * 11 + i * 1.7) * 0.5, 0, (l[1] === 'L' ? 1 : -1) * 0.3); P('l' + l, 0.4 + S(t * 13 + i) * 0.4, 0, 0); } P('neck', 0.3, S(t * 6) * 0.25, 0); P('head', 0.2, S(t * 6 + 1) * 0.2, 0); P('jaw', 0.4, 0, 0); void c; },
  hurt(P, t) { const k = 1 - clamp(t * 2.2); P('chest', 0.15 * k, 0.3 * k, 0.1 * k); P('head', 0.35 * k, 0.3 * k, 0.2 * k); for (const l of LEGS) P('u' + l, (l[0] === 'F' ? 0.3 : -0.3) * k, 0, 0); },
  sleep(P, t, c) { const b = S(t * 1.3); P.root(0, -(c.restDrop ?? 0.3), 0); P('chest', b * 0.02, 0, 0); P('neck', 0.35, 0.3, 0); P('head', 0.1 + b * 0.02, 0.3, 0.1); for (const l of LEGS) { P('u' + l, l[0] === 'F' ? -1.35 : 1.2, 0, (l[1] === 'L' ? 1 : -1) * 0.25); P('l' + l, l[0] === 'F' ? 0.2 : -0.2, 0, 0); } },
};
const _v = new THREE.Vector3();
export class Quad {
  constructor(cfg, o = {}) {
    this.cfg = cfg; const a = (this.assets = quadAssets(cfg)), { skeleton, roots, by } = a.m.skeleton(); this.by = by; this.root = new THREE.Group(); this.pivot = new THREE.Group(); this.root.add(this.pivot); this.height = a.r.headTop;
    this.mat = paintMaterial(a.m.zones, { edge: a.pal.k, lacquer: o.lacquer ?? 0.5, rim: o.rim, glow: o.glow, env: o.env, edgeW: o.edgeW ?? (cfg.kind === 'tortuga' ? 0.014 : 0.0075), ...(o.matOpts || {}) }); this.mesh = new THREE.SkinnedMesh(a.geo, this.mat); this.mesh.add(roots[0]); this.mesh.bind(skeleton, new THREE.Matrix4()); this.mesh.castShadow = o.shadow ?? true; this.mesh.receiveShadow = o.receive ?? true; this.mesh.frustumCulled = false; this.pivot.add(this.mesh);
    if (a.eyes) { const h = a.headOrigin, e = cfg.eyes || {}, p = a.pal, bd = a.r.beady; this.eyeMat = eyeMaterial({ iris: e.iris ?? p.d, iris2: e.iris2 ?? p.b, lid: e.lid ?? p.a, sclera: e.sclera, size: e.size ?? (bd ? 1.25 : 0.76), pupil: e.pupil ?? (bd ? 1.1 : 0.36), slit: e.slit ?? 0, glow: e.glow ?? 0 }); this.eyes = new THREE.Mesh(a.eyes, this.eyeMat); this.eyes.position.set(-h[0], -h[1], -h[2]); by.head.add(this.eyes); this.mouthMat = mouthMaterial({ teeth: cfg.teeth ?? 0.8, ink: p.k }); this.mouth = new THREE.Mesh(a.mouth, this.mouthMat); this.mouth.position.copy(this.eyes.position); by.head.add(this.mouth); }
    this.names = a.m.bones.map((b) => b.name); this.idx = a.m.boneIdx; const n = this.names.length; this.cur = new Float32Array(n * 3); this.tgt = new Float32Array(n * 3); this.rp = new THREE.Vector3(); this.rt = new THREE.Vector3();
    const set = (nm, x, y, z) => { const i = this.idx[nm]; if (i === undefined) return; const q = i * 3; this.tgt[q] = x; this.tgt[q + 1] = y; this.tgt[q + 2] = z; }; set.root = (x, y, z) => this.rt.set(x, y, z); this.P = set;
    this.t = rnd(10); this.phase = 0; this.vy = 0; this.u = 0; this.anim = 'auto'; this.at = 0; this.rate = 14; this.once = null; this.speed = 0; this.grounded = true; this.pitch = 0; this.roll = 0; this.yaw = 0; this.scale = 1; this.sq = new Spring(1, 260, 14); this.blinkT = rnd(1, 4); this.blink = 0; this.mood = 'normal'; this.mv = { b: 0, sq: 0, sl: 0, sm: 0.5 }; this.talk = 0; this.talkV = 0; this.flash = 0; this.look = new THREE.Vector2(); this.lookT = new THREE.Vector2(); this.pp = new THREE.Vector3(); this.pyaw = 0; this.first = true; this.stride = o.stride ?? 1; this.tailAmp = o.tailAmp ?? 1; this.wing = 0; this.wingFlap = 0;
    this.tail = ['tail1', 'tail2', 'tail3', 'tail4', 'tail5'].filter((x) => by[x]).map((x) => ({ bone: by[x], x: 0, y: 0, vx: 0, vy: 0 })); this.ears = [['earL', 1], ['earR', -1], ['ear2L', 1], ['ear2R', -1]].filter(([x]) => by[x]).map(([x, s]) => ({ bone: by[x], s, x: 0, vx: 0 }));
  }
  get pos() { return this.root.position; }
  set(name, rate = 14) { if (this.anim !== name) { this.anim = name; this.at = 0; } this.rate = rate; return this; }
  play(name, dur = 0.45, o = {}) { this.once = { name, t: 0, dur, rate: o.rate ?? 30, cb: o.cb }; return this; }
  squash(v = 0.75) { this.sq.v = v; this.sq.x = 0; return this; }
  setMood(m) { this.mood = m; return this; }
  hitFlash(v = 1) { this.flash = v; return this; }
  setPaint(v, zone) { this.assets.m.zones.forEach((z, i) => { if (!zone || z.group === zone) this.mat.userData.u.uZf.value[i].y = v; }); return this; }
  update(dt) {
    this.t += dt; this.at += dt; const t = this.t; this.phase += dt * this.stride * (4.5 + 8.5 * this.speed) * (this.speed > 0.02 ? 1 : 0); this.tgt.fill(0); this.rt.set(0, 0, 0);
    let n = this.anim, tt = this.at, rate = this.rate; if (n === 'auto') { n = !this.grounded ? 'jump' : this.speed > 0.55 ? 'run' : this.speed > 0.03 ? 'walk' : 'idle'; tt = t; }
    (QANIMS[n] || QANIMS.idle)(this.P, tt, this); if (this.once) { const o = this.once; o.t += dt; this.u = o.t / o.dur; if (o.t >= o.dur) { this.once = null; o.cb?.(); } else { if (o.name !== 'bite') { this.tgt.fill(0); this.rt.set(0, 0, 0); } QANIMS[o.name](this.P, o.t, this); rate = o.rate; } }
    this.poseFn?.(this.P, t, this);
    const k = 1 - Math.exp(-rate * dt), c = this.cur, g = this.tgt; for (let i = 0; i < c.length; i++) c[i] += (g[i] - c[i]) * k; this.rp.lerp(this.rt, k); for (let i = 0; i < this.names.length; i++) this.by[this.names[i]].rotation.set(c[i * 3], c[i * 3 + 1], c[i * 3 + 2]);
    const r = this.by.hips.userData.rest; this.by.hips.position.set(r.x + this.rp.x, r.y + this.rp.y, r.z + this.rp.z); this._sec(dt, t); this._face(dt, t); if (this.by.wingL) Character.prototype._wings.call(this, dt, t);
    const q = this.sq.step(dt), w = 1 / Math.sqrt(Math.max(q, 0.2)); this.pivot.scale.set(w, q, w); this.pivot.rotation.set(this.pitch, 0, this.roll); this.root.scale.setScalar(this.scale); this.root.rotation.y = this.yaw; this.flash = Math.max(0, this.flash - dt * 5); this.mat.userData.u.uFlash.value = this.flash;
  }
  _sec(dt, t) {
    this.root.getWorldPosition(_v); const h = Math.max(dt, 1e-4); if (this.first) { this.pp.copy(_v); this.pyaw = this.yaw; this.first = false; }
    const vy = clamp((_v.y - this.pp.y) / h / this.scale, -20, 20), yr = clamp(wrapAngle(this.yaw - this.pyaw) / h, -10, 10); this.pp.copy(_v); this.pyaw = this.yaw; const n = Math.max(1, Math.ceil(dt / 0.016)), d = dt / n, w = this.tailAmp;
    this.tail.forEach((b, i) => { const g = (i + 1) * 0.5, sw = this.anim === 'swim' ? 0.34 : 0.13 + 0.12 * Math.min(1, this.speed), f = this.anim === 'swim' ? 9 : 2.4 + this.speed * 5, tx = clamp(-vy * 0.045, -0.5, 0.5) + S(t * 1.8 - i * 0.6) * 0.05, ty = (clamp(-yr * 0.09, -0.6, 0.6) * g + S(t * f - i * 0.75) * sw) * w; for (let q = 0; q < n; q++) { b.vx += ((tx - b.x) * 140 - b.vx * 11) * d; b.vy += ((ty - b.y) * 140 - b.vy * 11) * d; b.x += b.vx * d; b.y += b.vy * d; } b.bone.rotation.set(-b.x, b.y, 0); });
    for (const e of this.ears) { const tx = clamp(vy * 0.03 - this.speed * 0.15, -0.5, 0.4) + S(t * 1.7 + e.s) * 0.05; for (let q = 0; q < n; q++) { e.vx += ((tx - e.x) * 150 - e.vx * 10) * d; e.x += e.vx * d; } e.bone.rotation.set(e.x, 0, e.s * S(t * 1.9 + e.s) * 0.06); }
  }
  _face(dt, t) {
    if (!this.eyeMat) return; const M = MOODS[this.mood] || MOODS.normal, v = this.mv, k = 1 - Math.exp(-12 * dt); v.b += (M.b - v.b) * k; v.sq += (M.sq - v.sq) * k; v.sl += (M.sl - v.sl) * k; v.sm += (M.sm - v.sm) * k; this.blinkT -= dt; if (this.blinkT < 0) { this.blink = 1; this.blinkT = rnd(1.6, 5); } this.blink = Math.max(0, this.blink - dt * 7); this.look.lerp(this.lookT, k);
    const u = this.eyeMat.userData.u; u.uLook.value.copy(this.look); u.uLidP.value.set(clamp(v.b + S(clamp(this.blink) * PI) * 1.05, 0, 1), v.sq, v.sl, 0); this.talkV = damp(this.talkV, this.talk, 26, dt); const q = this.mouthMat.userData.u.uM.value; q.x = clamp(Math.max(this.talkV, M.op || 0, this.once && (this.once.name === 'roar' || this.once.name === 'bite') ? S(clamp(this.u * 1.4) * PI) : 0)); q.y = v.sm;
  }
  dispose() { this.mat.dispose(); this.eyeMat?.dispose(); this.mouthMat?.dispose(); this.mesh.skeleton.dispose(); this.root.removeFromParent(); }
}
export const clearQuadCache = () => { for (const a of cache.values()) { a.geo.dispose(); a.eyes?.dispose(); a.mouth?.dispose(); } cache.clear(); };
