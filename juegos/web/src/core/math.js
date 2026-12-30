// Utilidades de matemáticas, azar con semilla y ruido.
export const TAU = Math.PI * 2;
export const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const inv = (a, b, v) => clamp((v - a) / (b - a));
export const smooth = (a, b, v) => { const t = inv(a, b, v); return t * t * (3 - 2 * t); };
export const remap = (v, a, b, c, d) => lerp(c, d, inv(a, b, v));
// Suavizado exponencial independiente de los fps.
export const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
export const wrapAngle = (a) => { a = (a + Math.PI) % TAU; if (a < 0) a += TAU; return a - Math.PI; };
export const dampAngle = (a, b, k, dt) => a + wrapAngle(b - a) * (1 - Math.exp(-k * dt));
export const approach = (a, b, d) => (a < b ? Math.min(b, a + d) : Math.max(b, a - d));
export const sign = (v) => (v < 0 ? -1 : 1);
export const mod = (a, b) => ((a % b) + b) % b;
export const dist2 = (ax, az, bx, bz) => { const x = ax - bx, z = az - bz; return x * x + z * z; };
export const hyp = Math.hypot;

export const ease = {
  in2: (t) => t * t, out2: (t) => 1 - (1 - t) * (1 - t),
  io2: (t) => (t < 0.5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2),
  in3: (t) => t ** 3, out3: (t) => 1 - (1 - t) ** 3,
  io3: (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2),
  out4: (t) => 1 - (1 - t) ** 4,
  outBack: (t, s = 1.70158) => 1 + (s + 1) * (t - 1) ** 3 + s * (t - 1) ** 2,
  inBack: (t, s = 1.70158) => (s + 1) * t ** 3 - s * t * t,
  outElastic: (t) => (t <= 0 ? 0 : t >= 1 ? 1 : 2 ** (-10 * t) * Math.sin((t * 10 - 0.75) * (TAU / 3)) + 1),
  outBounce: (t) => {
    const n = 7.5625, d = 2.75;
    if (t < 1 / d) return n * t * t;
    if (t < 2 / d) return n * (t -= 1.5 / d) * t + 0.75;
    if (t < 2.5 / d) return n * (t -= 2.25 / d) * t + 0.9375;
    return n * (t -= 2.625 / d) * t + 0.984375;
  },
};

export class RNG {
  constructor(seed = 1) { this.s = (typeof seed === 'string' ? hashStr(seed) : seed) >>> 0 || 1; }
  next() { // mulberry32
    let t = (this.s = (this.s + 0x6d2b79f5) >>> 0);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  range(a, b) { return a + (b - a) * this.next(); }
  int(a, b) { return Math.floor(this.range(a, b + 1)); }
  pick(arr) { return arr[Math.floor(this.next() * arr.length)]; }
  chance(p) { return this.next() < p; }
  sign() { return this.next() < 0.5 ? -1 : 1; }
  shuffle(arr) { for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(this.next() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; } return arr; }
  weighted(items, w) { let t = 0; for (const i of items) t += w(i); let r = this.next() * t; for (const i of items) { r -= w(i); if (r <= 0) return i; } return items[items.length - 1]; }
}
export const hashStr = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };
export const hash2 = (x, y) => { let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
export const rnd = (a = 1, b) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a));
export const rpick = (a) => a[Math.floor(Math.random() * a.length)];

// Ruido Perlin clásico 2D/3D, rango aproximado [-1, 1].
const P = new Uint8Array(512);
{ const r = new RNG(1337), p = Array.from({ length: 256 }, (_, i) => i); r.shuffle(p); for (let i = 0; i < 512; i++) P[i] = p[i & 255]; }
const fade = (t) => t * t * t * (t * (t * 6 - 15) + 10);
const g2 = (h, x, y) => { const a = h & 1 ? -x : x, b = h & 2 ? -y : y; return h & 4 ? a + b : (h & 8 ? a * 1.41 : b * 1.41); };
export function noise2(x, y) {
  const X = Math.floor(x), Y = Math.floor(y), fx = x - X, fy = y - Y, u = fade(fx), v = fade(fy);
  const a = P[X & 255] + (Y & 255), b = P[(X + 1) & 255] + (Y & 255);
  return lerp(lerp(g2(P[a], fx, fy), g2(P[b], fx - 1, fy), u), lerp(g2(P[a + 1], fx, fy - 1), g2(P[b + 1], fx - 1, fy - 1), u), v) * 0.8;
}
const g3 = (h, x, y, z) => { h &= 15; const u = h < 8 ? x : y, v = h < 4 ? y : h === 12 || h === 14 ? x : z; return (h & 1 ? -u : u) + (h & 2 ? -v : v); };
export function noise3(x, y, z) {
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), fx = x - X, fy = y - Y, fz = z - Z, u = fade(fx), v = fade(fy), w = fade(fz);
  const A = P[X & 255] + (Y & 255), B = P[(X + 1) & 255] + (Y & 255), z0 = Z & 255;
  const AA = P[A & 511] + z0, AB = P[(A + 1) & 511] + z0, BA = P[B & 511] + z0, BB = P[(B + 1) & 511] + z0;
  return lerp(
    lerp(lerp(g3(P[AA & 511], fx, fy, fz), g3(P[BA & 511], fx - 1, fy, fz), u), lerp(g3(P[AB & 511], fx, fy - 1, fz), g3(P[BB & 511], fx - 1, fy - 1, fz), u), v),
    lerp(lerp(g3(P[(AA + 1) & 511], fx, fy, fz - 1), g3(P[(BA + 1) & 511], fx - 1, fy, fz - 1), u), lerp(g3(P[(AB + 1) & 511], fx, fy - 1, fz - 1), g3(P[(BB + 1) & 511], fx - 1, fy - 1, fz - 1), u), v), w);
}
export function fbm2(x, y, oct = 4, lac = 2.03, gain = 0.5) { let a = 0.5, s = 0; for (let i = 0; i < oct; i++) { s += a * noise2(x, y); x = x * lac + 17.3; y = y * lac + 9.1; a *= gain; } return s; }
export function ridge2(x, y, oct = 4) { let a = 0.5, s = 0; for (let i = 0; i < oct; i++) { const n = 1 - Math.abs(noise2(x, y)); s += a * n * n; x = x * 2.03 + 11.7; y = y * 2.03 + 5.3; a *= 0.5; } return s; }

// Resorte amortiguado para rebotes y arrastres.
export class Spring {
  constructor(v = 0, k = 180, c = 16) { this.v = v; this.x = 0; this.t = v; this.k = k; this.c = c; }
  step(dt) { const n = Math.max(1, Math.ceil(dt / 0.012)); const h = dt / n; for (let i = 0; i < n; i++) { this.x += (-this.k * (this.v - this.t) - this.c * this.x) * h; this.v += this.x * h; } return this.v; }
  kick(i) { this.x += i; return this; }
}

export const fmt = (n) => Math.round(n).toLocaleString('es-MX');
export const mmss = (s) => { s = Math.max(0, Math.floor(s)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
