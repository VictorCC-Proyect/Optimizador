// Alas: plumas por capas, membranas de mariposa y de murciélago. En reposo están abiertas (postura de planeo).
import * as THREE from 'three';
import { lerp } from '../core/math.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
class Buf {
  constructor() { this.p = []; this.n = []; this.l = []; this.t = []; this.e = []; this.i = []; }
  // Superficie de (nu × nv) con ambas caras. fn(u,v) -> {p, l:[u,ancho,v], t, e}
  sheet(nu, nv, fn, flip = false, thick = 0.004) {
    const g = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) g.push(fn(i / nu, j / nv));
    const at = (i, j) => g[Math.min(nv, Math.max(0, j)) * (nu + 1) + Math.min(nu, Math.max(0, i))].p, a = V(), b = V();
    for (const side of [1, -1]) {
      const base = this.p.length / 3, f = side * (flip ? -1 : 1);
      for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
        const q = g[j * (nu + 1) + i]; a.subVectors(at(i + 1, j), at(i - 1, j)); b.subVectors(at(i, j + 1), at(i, j - 1)); a.cross(b); if (a.lengthSq() < 1e-14) a.set(0, 1, 0); a.normalize().multiplyScalar(f);
        this.p.push(q.p.x + a.x * thick, q.p.y + a.y * thick, q.p.z + a.z * thick); this.n.push(a.x, a.y, a.z); this.l.push(...q.l); this.t.push(q.t); this.e.push(q.e ?? 0.2);
      }
      for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const A = base + j * (nu + 1) + i, B = A + 1, C = A + nu + 1, D = C + 1; if (f > 0) this.i.push(A, B, C, B, D, C); else this.i.push(A, C, B, B, C, D); }
    }
  }
}

export const WINGS = { ave: 1, mariposa: 1, murcielago: 1, colibri: 1 };
export function wingMesh(type, s, o, w = 1) {
  const b = new Buf(), O = V(...o), flip = s < 0;
  const arm = (t) => { const P = [[0, 0, 0], [0.3, 0.12, -0.05], [0.58, 0.16, -0.07], [0.74, 0.15, -0.1]], q = Math.min(t * 2.4, 2.999), i = Math.floor(q), f = q - i; return V(s * lerp(P[i][0], P[i + 1][0], f) * w, lerp(P[i][1], P[i + 1][1], f) * w, lerp(P[i][2], P[i + 1][2], f) * w).add(O); };
  if (type === 'ave' || type === 'colibri') {
    const k = type === 'colibri' ? 0.8 : 1;
    const row = (n, t0, t1, l0, l1, wd, lift, a0, a1) => {
      for (let i = 0; i < n; i++) {
        const f = n > 1 ? i / (n - 1) : 0, t = lerp(t0, t1, f), r = arm(t), an = lerp(a0, a1, f ** 1.4), L = lerp(l0, l1, Math.sin(Math.min(1, f * 1.15) * Math.PI * 0.5)) * w * k, W = wd * w;
        const dir = V(s * Math.sin(an), -0.04, -Math.cos(an)).normalize(), sd = V(-dir.z, 0, dir.x).multiplyScalar(s);
        b.sheet(4, 9, (u, v) => {
          const x = u * 2 - 1, prof = Math.min(1, 0.45 + v * 2.2) * Math.sqrt(Math.max(0, 1 - Math.max(0, (v - 0.62) / 0.38) ** 2.4)), y = lift * w - Math.abs(x) * 0.012 * w + Math.sin(v * 2.4) * 0.035 * w - v * v * 0.05 * w;
          const p = r.clone().addScaledVector(dir, v * L).addScaledVector(sd, x * W * prof); p.y += y; return { p, l: [u, W * 2, v], t: t * 1.02, e: 0.2 };
        }, flip, 0.0025 * w);
      }
    };
    row(9, 0.32, 1.22, 0.36, 0.78, 0.07, -0.012, 0.35, 1.38); row(8, 0.0, 0.66, 0.4, 0.4, 0.075, -0.006, -0.05, 0.4); row(9, 0.04, 1.1, 0.24, 0.32, 0.062, 0.012, 0.05, 1.15); row(8, 0.04, 1.05, 0.13, 0.17, 0.052, 0.03, 0.1, 1.1);
    // Brazo del ala
    b.sheet(8, 10, (u, v) => { const c = arm(v * 1.22), a = u * Math.PI * 2, r = (0.042 - v * 0.022) * w; return { p: V(c.x, c.y + Math.cos(a) * r + 0.012 * w, c.z + Math.sin(a) * r * 1.2), l: [u, 0.2, v], t: v * 1.22 }; }, flip, 0);
  } else if (type === 'mariposa') {
    const lobe = (a0, a1, R, waist, dy) => b.sheet(18, 12, (u, v) => {
      const a = lerp(a0, a1, u), e = Math.sin(u * Math.PI) ** 0.55, rr = R * (waist + (1 - waist) * e) * (1 + 0.035 * Math.sin(u * 34)) * w * v, x = Math.cos(a) * rr, z = -Math.sin(a) * rr;
      return { p: V(O.x + s * x, O.y + dy * w + 0.16 * x + Math.sin(v * 3) * 0.02 * w, O.z + z), l: [u, rr * Math.abs(a1 - a0), v], t: Math.min(1.25, (x / w) / 0.62) };
    }, !flip, 0.003);
    lobe(-0.72, 0.42, 0.98, 0.5, 0.02); lobe(0.36, 1.42, 0.66, 0.62, -0.004);
  } else {
    const tips = [[0.36, -0.62], [0.72, -0.62], [1.02, -0.42], [1.14, -0.02]];
    let prev = null; const top = (t) => arm(t * 1.0);
    for (let k = -1; k < 3; k++) {
      const A = k < 0 ? [0.02, -0.34] : tips[k], B = tips[k + 1];
      b.sheet(8, 9, (u, v) => { const a0 = k < 0 ? 0 : 0.78, a1 = 0.78; const r0 = top(lerp(a0, a1, u)), sag = 1 - 0.2 * Math.sin(u * Math.PI), tx = lerp(A[0], B[0], u) * w, tz = lerp(A[1], B[1], u) * w * sag, q = V(O.x + s * tx * (0.94 + 0.06 * sag), O.y + 0.02 * w, O.z + tz); const p = r0.lerp(q, v); p.y += Math.sin(v * Math.PI) * 0.05 * w; return { p, l: [(k + 1 + u) / 4, 0.3 * w, v], t: Math.min(1.25, Math.abs(p.x - O.x) / w / 0.62), e: Math.min(u, 1 - u) * 0.12 * w }; }, !flip, 0.003);
    }
    b.sheet(8, 10, (u, v) => { const c = arm(v * 0.8), a = u * Math.PI * 2, r = (0.034 - v * 0.012) * w; return { p: V(c.x, c.y + Math.cos(a) * r, c.z + Math.sin(a) * r), l: [u, 0.2, v], t: v }; }, flip, 0);
  }
  return b;
}
