// Reparto: la abuela Chelo, la gente de San Copal y los que ayudan en cada región.
const S = Math.sin, C = Math.cos;
const piel = (a, b) => ({ pat: 'liso', base: a, base2: b, rough: 0.55 });
// Rebozo, trenzas, falda y lentes (piezas que se agregan al cuerpo)
export function abuelaX(c) {
  const { m, Z, hdY, hR, hz } = c, H = c.H; m.mir((s) => m.on('head', 'head', 0.03).ell([s * hR * 0.42, hdY - hR * 0.34, hz + hR * 0.62], [hR * 0.26, hR * 0.22, hR * 0.2]));
  Z('pelo', { o: [0, hdY + 0.05, hz], axis: [0, 0, 1], up: [0, 1, 0], polar: true, group: 'pelo', paintAs: 'pelo' }); m.on('head', 'pelo', 0.03).ell([0, hdY + hR * 0.3, hz - hR * 0.16], [hR * 1.0, hR * 0.84, hR * 0.94]).ell([0, hdY + hR * 0.62, hz - hR * 0.86], [hR * 0.42, hR * 0.42, hR * 0.38]);
  m.mir((s) => { m.on('head', 'pelo', 0.02).chain([[s * hR * 0.86, hdY - hR * 0.1, hz - hR * 0.2, 0.05], [s * hR * 0.98, hdY - hR * 0.7, hz + 0.0, 0.05], [s * hR * 0.72, hdY - hR * 1.25, hz + hR * 0.42, 0.042]]); }); Z('mono', { group: 'mono', paintAs: 'mono' }); m.mir((s) => m.on('head', 'mono', 0.01).ell([s * hR * 0.7, hdY - hR * 1.3, hz + hR * 0.44], [0.055, 0.04, 0.045])); for (let i = 0; i < 5; i++) { const a = -0.8 + i * 0.4; m.on('head', 'mono', 0.01).ell([S(a) * hR * 0.72, hdY + hR * (0.98 - Math.abs(a) * 0.18), hz + hR * 0.18], [0.052, 0.052, 0.045]); }
  Z('reb', { o: [0, H + 0.24, 0], axis: [0, 1, 0], up: [0, 0, 1], len: 0.3, group: 'reb', paintAs: 'reb' }); m.on('chest', 'reb', 0.04).ell([0, H + 0.27, 0], [0.255, 0.12, 0.215]); m.mir((s) => m.on('spine', 'reb', 0.03).cap([s * 0.1, H + 0.2, 0.18], [s * 0.13, H - 0.06, 0.23], 0.06, 0.045));
  Z('fal', { o: [0, H - 0.3, 0], axis: [0, 1, 0], up: [0, 0, 1], len: 0.42, group: 'fal', paintAs: 'fal' }); m.on('hips', 'fal', 0.05).cap([0, H + 0.06, 0], [0, 0.17, 0.01], 0.17, 0.235).box([0, -0.03, 0], [0.4, 0.09, 0.4], 0.02, { sub: true, k: 0.02 });
  Z('len', { group: 'len', paintAs: 'len' }); m.mir((s) => m.on('head', 'len', 0.004).tor([s * hR * 0.39, hdY + hR * 0.0, hz + hR * 1.06], hR * 0.34, 0.017)); m.cap([-hR * 0.08, hdY + hR * 0.05, hz + hR * 1.08], [hR * 0.08, hdY + hR * 0.05, hz + hR * 1.08], 0.016); m.mir((s) => m.on('head', 'len', 0.004).cap([s * hR * 0.72, hdY + hR * 0.06, hz + hR * 1.0], [s * hR * 1.02, hdY + hR * 0.08, hz + hR * 0.3], 0.015, 0.015));
}
export const ABUELA = { head: 'humano', palette: 'fiesta', style: 'greca', tail: 'none', body: { hipY: 0.36, torsoH: 0.31, headR: 0.29, torsoR: 0.19, legR: 0.075, armLen: 0.32 }, eyes: { size: 0.7, iris: '#7a4a24', iris2: '#3b1d10', lid: '#a86a48', sclera: '#fffaf0' }, paint: { head: piel('#c98a62', '#b87850'), hand: piel('#c98a62', '#b87850'), arm: { pat: 'petalos', u: 8, v: 5, base: '#fff6e6', base2: '#ffe3c0', c1: '#ff2d7e', c2: '#14b8a0', glow: 0 }, body: { pat: 'petalos', u: 12, v: 5, base: '#fff6e6', base2: '#ffe3c0', c1: '#ff2d7e', c2: '#14b8a0', glow: 0 }, pelo: { pat: 'ondas', u: 9, v: 7, base: '#efe9f4', base2: '#bdb2ca', c1: '#8f82a3', c2: '#ffffff', glow: 0 }, mono: { pat: 'petalos', u: 8, v: 3, base: '#ff2d7e', base2: '#ff8a00', c1: '#ffd23f', c2: '#fff', glow: 0.2 }, reb: { pat: 'greca', u: 22, v: 5, base: '#d6156b', base2: '#8a1f9a', c1: '#ffc928', c2: '#fff3c4', glow: 0.15 }, fal: { pat: 'mezcla', u: 20, v: 8, base: '#1457b8', base2: '#14a0b8', c1: '#ffc928', c2: '#ff5fa0', glow: 0.1 }, len: { pat: 'liso', base: '#ffc928', base2: '#ff9d1c', rough: 0.2 }, foot: piel('#7a4a24', '#5b3216') }, extras: [abuelaX] };
export const CAST = {
  abuela: { name: 'Abuela Chelo', color: '#d6156b', voice: 3, cfg: ABUELA, scale: 1.2 },
  teco: { name: 'Don Tecolote', color: '#c9571a', voice: 0, cfg: { head: 'buho', palette: 'oro', style: 'pluma', tail: 'none', wings: 'ave', body: { torsoR: 0.23, hipY: 0.34 } }, scale: 1.25 },
  canelo: { name: 'Canelo', color: '#e8314f', voice: 5, cfg: { head: 'xolo', palette: 'coral', style: 'tigre', tail: 'gato', body: { hipY: 0.36, torsoH: 0.28, headR: 0.34 } }, scale: 0.92 },
  jaca: { name: 'Maestra Jacaranda', color: '#8d3cff', voice: 4, cfg: { head: 'venado', palette: 'uva', style: 'viento', tail: 'bola' }, scale: 1.2 },
  iguana: { name: 'Doña Iguana', color: '#e0163e', voice: 2, cfg: { head: 'iguana', palette: 'grana', style: 'selva', tail: 'lagarto' }, scale: 1.25 },
  toro: { name: 'Toro Güero', color: '#2a7de1', voice: 0, cfg: { head: 'toro', palette: 'hielo', style: 'greca', tail: 'gato', body: { torsoR: 0.25, armR: 0.085, shW: 0.2 } }, scale: 1.45 },
  luna: { name: 'Luna', color: '#4b3fe0', voice: 5, cfg: { head: 'conejo', palette: 'noche', style: 'viento', tail: 'bola', body: { hipY: 0.36, torsoH: 0.27 } }, scale: 0.92 },
  lino: { name: 'Lino', color: '#ff8a00', voice: 6, cfg: { head: 'conejo', palette: 'cempa', style: 'clasico', tail: 'bola', body: { hipY: 0.36, torsoH: 0.27 } }, scale: 0.92 },
  xochi: { name: 'Mamá Xóchitl', color: '#ff6aa5', voice: 4, cfg: { head: 'ajolote', palette: 'ajolote', style: 'viento', tail: 'pez' }, scale: 1.2 },
  pancho: { name: 'Chango Pancho', color: '#2f8f2f', voice: 1, cfg: { head: 'mono', palette: 'nopal', style: 'jaguar', tail: 'gato' }, scale: 1.15 },
};
export const NINOS = [['ajolote', 'viento'], ['turquesa', 'clasico'], ['coral', 'selva'], ['uva', 'jaguar']].map(([palette, style]) => ({ head: 'ajolote', palette, style, tail: 'pez', body: { hipY: 0.33, torsoH: 0.24, headR: 0.33 } }));
void C;
