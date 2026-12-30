// Escultor digital: se arman criaturas con volúmenes que se funden entre sí (como plastilina)
// y se convierten en una malla suave con huesos, zonas de pintura y sombra propia ya calculada.
import * as THREE from 'three';

const ELL = 0, CAP = 1, BOX = 2, TOR = 3;
const _m = new THREE.Matrix4(), _e = new THREE.Euler();

export class SdfModel {
  constructor({ h = 0.02, ao = 1 } = {}) {
    this.h = h; this.aoScale = ao;
    this.prims = []; this.bones = []; this.boneIdx = {}; this.zones = []; this.zoneIdx = {};
    this.B = null; this.Z = null; this.K = 0.03;
  }
  // rot = giro en reposo alrededor de z (los brazos se esculpen abiertos pero la postura cero es colgando).
  bone(name, parent, pos, rot = 0) { this.boneIdx[name] = this.bones.length; this.bones.push({ name, parent, pos, rot }); this.B = name; return this; }
  // Zona de pintura: o = origen, axis = eje, up = referencia del ángulo, len = largo, group = sin línea entre zonas del mismo grupo.
  zone(name, z) { this.zoneIdx[name] = this.zones.length; this.zones.push({ name, o: [0, 0, 0], axis: [0, 1, 0], up: [0, 0, 1], len: 1, group: name, ...z }); this.Z = name; return this; }
  on(bone, zone, k) { this.B = bone; if (zone) this.Z = zone; if (k !== undefined) this.K = k; return this; }
  _add(p, o) { p.bone = o.bone ?? this.B; p.zone = o.zone ?? this.Z; p.k = o.k ?? this.K; p.sub = !!o.sub; p.rigid = o.rigid; this.prims.push(p); return this; }
  ell(c, r, o = {}) { return this._add({ t: ELL, a: c, r: Array.isArray(r) ? r : [r, r, r], rot: o.rot }, o); }
  cap(a, b, ra, rb = ra, o = {}) { return this._add({ t: CAP, a, b, ra, rb }, o); }
  box(c, half, round = 0.02, o = {}) { return this._add({ t: BOX, a: c, r: half, ra: round, rot: o.rot }, o); }
  tor(c, R, r, o = {}) { return this._add({ t: TOR, a: c, ra: R, rb: r, rot: o.rot }, o); }
  // Cadena curva de cápsulas (cuernos, colas, trompas): puntos con radio [x,y,z,r].
  chain(pts, o = {}) { for (let i = 0; i < pts.length - 1; i++) { const p = pts[i], q = pts[i + 1]; this.cap(p.slice(0, 3), q.slice(0, 3), p[3], q[3], { ...o, bone: o.bones ? o.bones[Math.min(i, o.bones.length - 1)] : o.bone }); } return this; }
  // Repite en espejo: fn(s, lado) con s = 1 (izquierda, +X) y s = -1 (derecha).
  mir(fn) { fn(1, 'L'); fn(-1, 'R'); return this; }

  _compile() {
    const P = this.prims, n = P.length;
    // Los huecos se restan al final.
    P.sort((a, b) => (a.sub ? 1 : 0) - (b.sub ? 1 : 0));
    const f = (m = n) => new Float64Array(m);
    this.n = n; this.ty = new Uint8Array(n); this.kk = f(); this.isub = new Uint8Array(n);
    this.bx = f(); this.by = f(); this.bz = f(); this.br = f(); this.D = f(n * 16); this.M = f(n * 9); this.hasRot = new Uint8Array(n);
    this.eps = f(); this.pb = new Int32Array(n); this.pz = new Int32Array(n);
    let mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
    P.forEach((p, i) => {
      this.ty[i] = p.t; this.kk[i] = Math.max(p.k, 1e-4); this.isub[i] = p.sub ? 1 : 0;
      this.pb[i] = this.boneIdx[p.bone] ?? 0; this.pz[i] = this.zoneIdx[p.zone] ?? 0;
      let c, R, minr; const o = i * 16, D = this.D;
      if (p.t === CAP) {
        const dx = p.b[0] - p.a[0], dy = p.b[1] - p.a[1], dz = p.b[2] - p.a[2], l2 = Math.max(dx * dx + dy * dy + dz * dz, 1e-8), l = Math.sqrt(l2), rr = p.ra - p.rb;
        c = [p.a[0] + dx / 2, p.a[1] + dy / 2, p.a[2] + dz / 2]; R = l / 2 + Math.max(p.ra, p.rb); minr = Math.min(p.ra, p.rb);
        D.set([p.a[0], p.a[1], p.a[2], dx, dy, dz, l2, rr, Math.max(l2 - rr * rr, 1e-9), 1 / l2, p.ra, p.rb], o);
      } else {
        c = p.a;
        if (p.rot) { this.hasRot[i] = 1; _m.makeRotationFromEuler(_e.set(p.rot[0], p.rot[1], p.rot[2])).transpose(); const q = _m.elements; this.M.set([q[0], q[4], q[8], q[1], q[5], q[9], q[2], q[6], q[10]], i * 9); }
        if (p.t === ELL) { R = Math.max(...p.r); minr = Math.min(...p.r); D.set([1 / p.r[0], 1 / p.r[1], 1 / p.r[2], 1 / p.r[0] ** 2, 1 / p.r[1] ** 2, 1 / p.r[2] ** 2, minr], o); }
        else if (p.t === BOX) { R = Math.hypot(...p.r); minr = Math.min(...p.r); D.set([p.r[0] - p.ra, p.r[1] - p.ra, p.r[2] - p.ra, p.ra], o); }
        else { R = p.ra + p.rb; minr = p.rb; D.set([p.ra, p.rb], o); }
      }
      this.bx[i] = c[0]; this.by[i] = c[1]; this.bz[i] = c[2]; this.br[i] = R;
      this.eps[i] = 0.22 * minr + 0.006;
      if (!p.sub) for (let j = 0; j < 3; j++) { mn[j] = Math.min(mn[j], c[j] - R); mx[j] = Math.max(mx[j], c[j] + R); }
    });
    this.min = mn; this.max = mx;
  }

  _prim(i, x, y, z) {
    const o = i * 16, D = this.D, t = this.ty[i];
    if (t === CAP) {
      const pax = x - D[o], pay = y - D[o + 1], paz = z - D[o + 2], bx = D[o + 3], by = D[o + 4], bz = D[o + 5], l2 = D[o + 6], rr = D[o + 7], a2 = D[o + 8], il2 = D[o + 9];
      if (a2 <= 1e-9) return Math.min(Math.sqrt(pax * pax + pay * pay + paz * paz) - D[o + 10], Math.sqrt((pax - bx) ** 2 + (pay - by) ** 2 + (paz - bz) ** 2) - D[o + 11]); // una bola contiene a la otra
      const yy = pax * bx + pay * by + paz * bz, zz = yy - l2;
      const qx = pax * l2 - bx * yy, qy = pay * l2 - by * yy, qz = paz * l2 - bz * yy, x2 = qx * qx + qy * qy + qz * qz;
      const y2 = yy * yy * l2, z2 = zz * zz * l2, k = (rr < 0 ? -1 : 1) * rr * rr * x2;
      if ((zz < 0 ? -1 : 1) * a2 * z2 > k) return Math.sqrt(x2 + z2) * il2 - D[o + 11];
      if ((yy < 0 ? -1 : 1) * a2 * y2 < k) return Math.sqrt(x2 + y2) * il2 - D[o + 10];
      return (Math.sqrt(x2 * a2 * il2) + yy * rr) * il2 - D[o + 10];
    }
    x -= this.bx[i]; y -= this.by[i]; z -= this.bz[i];
    if (this.hasRot[i]) { const M = this.M, m = i * 9, X = M[m] * x + M[m + 1] * y + M[m + 2] * z, Y = M[m + 3] * x + M[m + 4] * y + M[m + 5] * z; z = M[m + 6] * x + M[m + 7] * y + M[m + 8] * z; x = X; y = Y; }
    if (t === ELL) {
      const ax = x * D[o], ay = y * D[o + 1], az = z * D[o + 2], k0 = Math.sqrt(ax * ax + ay * ay + az * az);
      if (k0 < 1e-5) return -D[o + 6];
      const cx = x * D[o + 3], cy = y * D[o + 4], cz = z * D[o + 5], k1 = Math.sqrt(cx * cx + cy * cy + cz * cz);
      return k0 * (k0 - 1) / k1;
    }
    if (t === BOX) {
      const qx = Math.abs(x) - D[o], qy = Math.abs(y) - D[o + 1], qz = Math.abs(z) - D[o + 2];
      const mx = qx > 0 ? qx : 0, my = qy > 0 ? qy : 0, mz = qz > 0 ? qz : 0;
      return Math.sqrt(mx * mx + my * my + mz * mz) + Math.min(Math.max(qx, qy, qz), 0) - D[o + 3];
    }
    const q = Math.sqrt(x * x + y * y) - D[o];
    return Math.sqrt(q * q + z * z) - D[o + 1];
  }

  dist(x, y, z) {
    let d = 1e6; const n = this.n;
    for (let i = 0; i < n; i++) {
      const k = this.kk[i], ex = x - this.bx[i], ey = y - this.by[i], ez = z - this.bz[i], lb = Math.sqrt(ex * ex + ey * ey + ez * ez) - this.br[i];
      if (this.isub[i]) {
        if (-lb < d - k) continue;
        const e = -this._prim(i, x, y, z), h = Math.max(k - Math.abs(d - e), 0) / k; d = Math.max(d, e) + h * h * k * 0.25;
      } else {
        if (lb > d + k) continue;
        const e = this._prim(i, x, y, z), h = Math.max(k - Math.abs(d - e), 0) / k; d = Math.min(d, e) - h * h * k * 0.25;
      }
    }
    return d;
  }
  grad(x, y, z, out, e = 0.004) {
    const a = this.dist(x + e, y - e, z - e), b = this.dist(x - e, y - e, z + e), c = this.dist(x - e, y + e, z - e), d = this.dist(x + e, y + e, z + e);
    let nx = a - b - c + d, ny = -a - b + c + d, nz = -a + b - c + d; const l = Math.hypot(nx, ny, nz) || 1;
    out[0] = nx / l; out[1] = ny / l; out[2] = nz / l; return out;
  }
  // Busca la superficie desde un punto en una dirección (para pegar ojos, bocas o adornos).
  ray(o, d, max = 2) { if (this.n === undefined) this._compile(); let t = 0; for (let i = 0; i < 90 && t < max; i++) { const r = this.dist(o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t); if (r < 0.0008) return [o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t]; t += Math.max(r * 0.8, 0.0008); } return null; }

  build() {
    this._compile();
    const h = this.h, pad = 2 * h, mn = this.min.map((v) => v - pad), S = 4;
    const cells = [0, 1, 2].map((j) => Math.ceil((this.max[j] - this.min[j] + 2 * pad) / h / S) * S);
    const [cx, cy, cz] = cells, nx = cx + 1, ny = cy + 1, nxy = nx * ny, F = new Float32Array(nxy * (cz + 1)).fill(NaN);
    const cidx = new Int32Array(cx * cy * cz).fill(-1), active = [];
    const half = S * h * 0.5, lim = half * 1.7321 * 1.6 + 0.004;
    for (let bk = 0; bk < cz; bk += S) for (let bj = 0; bj < cy; bj += S) for (let bi = 0; bi < cx; bi += S) {
      const d = this.dist(mn[0] + bi * h + half, mn[1] + bj * h + half, mn[2] + bk * h + half);
      if (Math.abs(d) > lim) continue;
      active.push(bi, bj, bk);
      for (let k = bk; k <= bk + S; k++) for (let j = bj; j <= bj + S; j++) { let id = bi + j * nx + k * nxy; for (let i = bi; i <= bi + S; i++, id++) if (F[id] !== F[id]) F[id] = this.dist(mn[0] + i * h, mn[1] + j * h, mn[2] + k * h); }
    }
    const pos = [], EA = [0, 1, 0, 2, 1, 3, 2, 3, 4, 5, 4, 6, 5, 7, 6, 7, 0, 4, 1, 5, 2, 6, 3, 7], v = new Float64Array(8);
    for (let a = 0; a < active.length; a += 3) for (let k = active[a + 2]; k < active[a + 2] + S; k++) for (let j = active[a + 1]; j < active[a + 1] + S; j++) for (let i = active[a]; i < active[a] + S; i++) {
      const id = i + j * nx + k * nxy; let mask = 0;
      for (let c = 0; c < 8; c++) { v[c] = F[id + (c & 1) + ((c >> 1) & 1) * nx + (c >> 2) * nxy]; if (v[c] < 0) mask |= 1 << c; }
      if (mask === 0 || mask === 255) continue;
      let sx = 0, sy = 0, sz = 0, m = 0;
      for (let e = 0; e < 24; e += 2) { const p = EA[e], q = EA[e + 1]; if (((mask >> p) & 1) === ((mask >> q) & 1)) continue; const t = v[p] / (v[p] - v[q]); sx += (p & 1) + t * ((q & 1) - (p & 1)); sy += ((p >> 1) & 1) + t * (((q >> 1) & 1) - ((p >> 1) & 1)); sz += (p >> 2) + t * ((q >> 2) - (p >> 2)); m++; }
      cidx[i + j * cx + k * cx * cy] = pos.length / 3;
      pos.push(mn[0] + (i + sx / m) * h, mn[1] + (j + sy / m) * h, mn[2] + (k + sz / m) * h);
    }
    const quads = [], cxy = cx * cy, C = (i, j, k) => cidx[i + j * cx + k * cxy];
    for (let a = 0; a < active.length; a += 3) for (let k = active[a + 2]; k < active[a + 2] + S; k++) for (let j = active[a + 1]; j < active[a + 1] + S; j++) for (let i = active[a]; i < active[a] + S; i++) {
      if (C(i, j, k) < 0) continue;
      const id = i + j * nx + k * nxy, s0 = F[id] < 0;
      if (j > 0 && k > 0 && F[id + 1] < 0 !== s0) { const q = [C(i, j - 1, k - 1), C(i, j, k - 1), C(i, j, k), C(i, j - 1, k)]; s0 ? quads.push(q[0], q[1], q[2], q[3]) : quads.push(q[3], q[2], q[1], q[0]); }
      if (i > 0 && k > 0 && F[id + nx] < 0 !== s0) { const q = [C(i - 1, j, k - 1), C(i - 1, j, k), C(i, j, k), C(i, j, k - 1)]; s0 ? quads.push(q[0], q[1], q[2], q[3]) : quads.push(q[3], q[2], q[1], q[0]); }
      if (i > 0 && j > 0 && F[id + nxy] < 0 !== s0) { const q = [C(i - 1, j - 1, k), C(i, j - 1, k), C(i, j, k), C(i - 1, j, k)]; s0 ? quads.push(q[0], q[1], q[2], q[3]) : quads.push(q[3], q[2], q[1], q[0]); }
    }
    const nv = pos.length / 3, X = new Float64Array(pos), N = new Float64Array(nv * 3), g = [0, 0, 0];
    const project = () => { for (let i = 0; i < nv; i++) { const o = i * 3; this.grad(X[o], X[o + 1], X[o + 2], g, h * 0.35); const d = Math.max(-h, Math.min(h, this.dist(X[o], X[o + 1], X[o + 2]))); X[o] -= g[0] * d; X[o + 1] -= g[1] * d; X[o + 2] -= g[2] * d; } };
    project();
    { // Relajar la malla para que los triángulos queden parejos.
      const A = new Float64Array(nv * 3), c = new Uint8Array(nv), link = (p, q) => { A[p * 3] += X[q * 3]; A[p * 3 + 1] += X[q * 3 + 1]; A[p * 3 + 2] += X[q * 3 + 2]; c[p]++; };
      for (let q = 0; q < quads.length; q += 4) for (let e = 0; e < 4 && Math.min(quads[q], quads[q + 1], quads[q + 2], quads[q + 3]) >= 0; e++) { link(quads[q + e], quads[q + ((e + 1) & 3)]); link(quads[q + ((e + 1) & 3)], quads[q + e]); }
      for (let i = 0; i < nv; i++) if (c[i]) for (let j = 0; j < 3; j++) X[i * 3 + j] += (A[i * 3 + j] / c[i] - X[i * 3 + j]) * 0.6;
      project();
    }
    const nz = this.zones.length, ZD = new Float32Array(nv * nz).fill(1e3), Z1 = new Float32Array(nv * nz).fill(1e3), Z2 = new Float32Array(nv * nz).fill(1e3), dl = h * 0.5, SI = new Uint16Array(nv * 4), SW = new Float32Array(nv * 4), AO = new Float32Array(nv), bw = new Float64Array(this.bones.length);
    const steps = [0.025, 0.06, 0.11, 0.18].map((s) => s * this.aoScale);
    for (let i = 0; i < nv; i++) {
      const o = i * 3, x = X[o], y = X[o + 1], z = X[o + 2]; this.grad(x, y, z, g, h * 0.3); N[o] = g[0]; N[o + 1] = g[1]; N[o + 2] = g[2];
      bw.fill(0);
      let ax = -g[1], ay = g[0], az = 0; if (Math.abs(g[2]) > 0.9) { ax = 0; ay = -g[2]; az = g[1]; } { const l = Math.hypot(ax, ay, az) || 1; ax /= l; ay /= l; az /= l; } const qx = g[1] * az - g[2] * ay, qy = g[2] * ax - g[0] * az, qz = g[0] * ay - g[1] * ax;
      for (let p = 0; p < this.n; p++) {
        if (this.isub[p]) continue;
        const d = Math.max(this._prim(p, x, y, z), -0.001), zi = i * nz + this.pz[p]; if (d < ZD[zi]) ZD[zi] = d;
        { const near = d < 0.12, d1 = near ? this._prim(p, x + ax * dl, y + ay * dl, z + az * dl) : d, d2 = near ? this._prim(p, x + qx * dl, y + qy * dl, z + qz * dl) : d; if (d1 < Z1[zi]) Z1[zi] = d1; if (d2 < Z2[zi]) Z2[zi] = d2; }
        const e = this.eps[p], w = e / (Math.max(d, 0) + e); bw[this.pb[p]] = Math.max(bw[this.pb[p]], w ** 5);
      }
      let tot = 0; for (let s = 0; s < 4; s++) { let bi = -1, b = 0; for (let j = 0; j < bw.length; j++) if (bw[j] > b) { b = bw[j]; bi = j; } if (bi < 0 || b < 0.012) break; SI[i * 4 + s] = bi; SW[i * 4 + s] = b; tot += b; bw[bi] = 0; }
      if (tot === 0) SW[i * 4] = 1; else for (let s = 0; s < 4; s++) SW[i * 4 + s] /= tot;
      let occ = 0, sc = 1; for (const s of steps) { occ += Math.max(0, s - this.dist(x + g[0] * s, y + g[1] * s, z + g[2] * s)) / s * sc; sc *= 0.72; }
      AO[i] = Math.max(0.12, 1 - occ * 0.42);
    }
    // Separar por zonas: cada triángulo pertenece a una sola zona de pintura.
    const frames = this.zones.map((z) => {
      const ax = new THREE.Vector3(...z.axis).normalize(), up = new THREE.Vector3(...z.up); up.addScaledVector(ax, -up.dot(ax)); if (up.lengthSq() < 1e-6) up.set(1, 0, 0).addScaledVector(ax, -ax.x); up.normalize();
      return { o: z.o, ax, up, sd: new THREE.Vector3().crossVectors(up, ax), il: 1 / z.len };
    });
    const groups = this.zones.map((z) => z.group), map = new Map(), oP = [], oN = [], oL = [], oZ = [], oE = [], oA = [], oSI = [], oSW = [], idx = [];
    const vert = (i, z) => {
      const key = i * 64 + z; let r = map.get(key); if (r !== undefined) return r;
      r = oP.length / 3; map.set(key, r); const o = i * 3, x = X[o], y = X[o + 1], zz = X[o + 2], f = frames[z];
      oP.push(x, y, zz); oN.push(N[o], N[o + 1], N[o + 2]);
      const dx = x - f.o[0], dy = y - f.o[1], dz = zz - f.o[2];
      oL.push(dx * f.sd.x + dy * f.sd.y + dz * f.sd.z, dx * f.up.x + dy * f.up.y + dz * f.up.z, (dx * f.ax.x + dy * f.ax.y + dz * f.ax.z) * f.il);
      const df = (Q) => { let me = 1e3, ot = 1e3; for (let q = 0; q < nz; q++) { const d = Q[i * nz + q]; if (groups[q] === groups[z]) { if (d < me) me = d; } else if (d < ot) ot = d; } return ot - me; };
      // Distancia real sobre la piel hasta la zona vecina (para que el contorno tenga grosor parejo).
      const e0 = df(ZD), gr = Math.hypot(df(Z1) - e0, df(Z2) - e0) / dl;
      oZ.push(z); oE.push(Math.max(-0.2, Math.min(0.2, Math.abs(e0) > 0.11 ? e0 * 0.6 : e0 / Math.max(gr, 0.12)))); oA.push(AO[i]);
      for (let s = 0; s < 4; s++) { oSI.push(SI[i * 4 + s]); oSW.push(SW[i * 4 + s]); }
      return r;
    };
    const zoneOf = (a, b, c) => { let best = 0, bd = 1e9; for (let q = 0; q < nz; q++) { const d = ZD[a * nz + q] + ZD[b * nz + q] + ZD[c * nz + q]; if (d < bd) { bd = d; best = q; } } return best; };
    const tri = (a, b, c) => { if (a === b || b === c || a === c) return; const z = zoneOf(a, b, c); idx.push(vert(a, z), vert(b, z), vert(c, z)); };
    const D2 = (a, b) => (X[a * 3] - X[b * 3]) ** 2 + (X[a * 3 + 1] - X[b * 3 + 1]) ** 2 + (X[a * 3 + 2] - X[b * 3 + 2]) ** 2;
    for (let q = 0; q < quads.length; q += 4) { const [a, b, c, d] = [quads[q], quads[q + 1], quads[q + 2], quads[q + 3]]; if (a < 0 || b < 0 || c < 0 || d < 0) continue; if (D2(a, c) < D2(b, d)) { tri(a, b, c); tri(a, c, d); } else { tri(a, b, d); tri(b, c, d); } }
    this.out = { P: oP, N: oN, L: oL, Z: oZ, E: oE, A: oA, SI: oSI, SW: oSW, I: idx };
    for (const x of this.extra || []) this._append(x);
    return this;
  }

  // Agrega piezas de malla dura (alas, sombreros, máscaras) al mismo cuerpo. g: {p,n,i,l?,ao?}; bone: nombre o función(i)->[[hueso,peso],…].
  addMesh(g, bone, zone) { (this.extra ||= []).push({ g, bone, zone }); return this; }
  _append({ g, bone, zone }) {
    const o = this.out, base = o.P.length / 3, n = g.p.length / 3, z = this.zoneIdx[zone] ?? 0;
    for (let i = 0; i < n; i++) {
      o.P.push(g.p[i * 3], g.p[i * 3 + 1], g.p[i * 3 + 2]); o.N.push(g.n[i * 3], g.n[i * 3 + 1], g.n[i * 3 + 2]);
      if (g.l) o.L.push(g.l[i * 3], g.l[i * 3 + 1], g.l[i * 3 + 2]); else o.L.push(0, 0, 0);
      o.Z.push(z); o.E.push(g.e ? g.e[i] : 0.2); o.A.push(g.ao ? g.ao[i] : 1);
      const w = typeof bone === 'function' ? bone(i, g) : [[bone, 1]];
      for (let s = 0; s < 4; s++) { o.SI.push(w[s] ? this.boneIdx[w[s][0]] : 0); o.SW.push(w[s] ? w[s][1] : 0); }
    }
    for (const i of g.i) o.I.push(i + base);
  }

  geometry() {
    if (!this.out) this.build();
    const o = this.out, g = new THREE.BufferGeometry(), n = o.P.length / 3;
    g.setAttribute('position', new THREE.Float32BufferAttribute(o.P, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(o.N, 3));
    g.setAttribute('aLoc', new THREE.Float32BufferAttribute(o.L, 3));
    const x = new Float32Array(n * 3); for (let i = 0; i < n; i++) { x[i * 3] = o.Z[i]; x[i * 3 + 1] = o.E[i]; x[i * 3 + 2] = o.A[i]; }
    g.setAttribute('aZea', new THREE.BufferAttribute(x, 3));
    if (this.bones.length) { g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(o.SI, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(o.SW, 4)); }
    g.setIndex(n > 65535 ? new THREE.Uint32BufferAttribute(o.I, 1) : new THREE.Uint16BufferAttribute(o.I, 1));
    g.computeBoundingSphere(); g.computeBoundingBox();
    return g;
  }
  skeleton() {
    const bs = this.bones.map((b) => { const q = new THREE.Bone(); q.name = b.name; return q; }), inv = [], by = {}, W = [];
    this.bones.forEach((b, i) => {
      const q = bs[i]; by[b.name] = q; W[i] = new THREE.Matrix4().makeRotationZ(b.rot || 0).setPosition(b.pos[0], b.pos[1], b.pos[2]);
      const v = new THREE.Vector3(...b.pos); if (b.parent) { v.applyMatrix4(W[this.boneIdx[b.parent]].clone().invert()); bs[this.boneIdx[b.parent]].add(q); }
      q.position.copy(v); q.userData.rest = v.clone(); inv.push(W[i].clone().invert());
    });
    return { skeleton: new THREE.Skeleton(bs, inv), roots: bs.filter((_, i) => !this.bones[i].parent), by };
  }
}
