// Piezas de pocas caras con la misma pintura de los alebrijes (edificios, coches, muebles…): sirven para repetir miles.
import * as THREE from 'three';
import { paintMaterial } from './paint.js';
import { worldPatch } from './sculpt.js';
import { TAU } from '../core/math.js';

const V = (a) => new THREE.Vector3(...a), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3();
export const P = (pat, u, v, base, base2, c1, c2, glow = 0, x = {}) => ({ pat, u, v, base, base2, c1, c2, glow, ...x });
export const OJO = P('ojo', 1, 1, '#ffffff', '#ffffff', '#1a0a26', '#5a2fd0', 0.12, { rough: 0.12 });
export class Kit {
  constructor(o = {}) { this.o = o; this.p = []; this.n = []; this.l = []; this.z = []; this.i = []; this.zones = []; this.by = {}; this.zi = 0; this.bev = o.bev ?? 0.035; this.ed = (o.edgeW ?? 0.012) * 4.4; this.M = null; }
  // Zona de pintura. len = tamaño (en unidades del modelo) que ocupa una vuelta completa del patrón.
  Z(name, paint, o = {}) { if (this.by[name] === undefined) { this.by[name] = this.zones.length; this.zones.push({ paint: paint || {}, plano: !o.polar, polar: o.polar, len: o.len ?? 1, clear: o.clear, group: name }); } this.zi = this.by[name]; this.cz = this.zones[this.zi]; return this; }
  // Transformación para las piezas que siguen (posición, giro)
  at(x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0) { this.M = x || y || z || ry || rx || rz ? new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), new THREE.Vector3(1, 1, 1)) : null; return this; }
  _v(p, n, l, ed, ao) { const q = _a.copy(p), m = _b.copy(n); if (this.M) { q.applyMatrix4(this.M); m.transformDirection(this.M); } const k = this.p.length / 3; this.p.push(q.x, q.y, q.z); this.n.push(m.x, m.y, m.z); this.l.push(...l); this.z.push(this.zi, ed, ao ?? (q.y < 0.02 ? 0.62 : 1)); return k; }
  // Cara plana de 3 o 4 esquinas (en contra del reloj vista desde afuera) con orilla pintada
  face(ps, o = {}) {
    ps = ps.map((q) => (q.isVector3 ? q : V(q))); const n = ps.length, N = new THREE.Vector3().subVectors(ps[1], ps[0]).cross(_c.subVectors(ps[n - 1], ps[0])).normalize(), ctr = ps.reduce((a, q) => a.add(q), new THREE.Vector3()).multiplyScalar(1 / n), ux = new THREE.Vector3().subVectors(ps[1], ps[0]).normalize(), uy = new THREE.Vector3().crossVectors(N, ux), W = ps[0].distanceTo(ps[1]), H = Math.max(...ps.map((q) => _c.subVectors(q, ps[0]).dot(uy))), Zn = this.cz, L = Zn.len, b = Math.min(this.bev, W * 0.3, H * 0.3), rU = Zn.paint.u ?? 8;
    const map = (q) => { const x = _c.subVectors(q, ps[0]).dot(ux), y = _c.dot(uy); return o.fit ? [((x / W) * o.fit) / rU, (W * rU) / o.fit, y / H] : [x / L + 0.0001, L, (o.v0 ?? 0) + y / L]; }, out = [], inn = [], soft = o.soft ?? 0.55;
    for (let k = 0; k < n; k++) { const q = ps[k], e1 = new THREE.Vector3().subVectors(ps[(k + 1) % n], q).normalize(), e0 = new THREE.Vector3().subVectors(ps[(k + n - 1) % n], q).normalize(), s = b / Math.max(0.25, Math.sin(Math.acos(Math.max(-1, Math.min(1, e0.dot(e1)))))), r = q.clone().addScaledVector(e1, s).addScaledVector(e0, s), nn = N.clone().addScaledVector(_c.subVectors(q, ctr).normalize(), soft).normalize(); out.push(this._v(q, nn, map(q), 0)); inn.push(this._v(r, N, map(r), this.ed)); }
    for (let k = 0; k < n; k++) { const m = (k + 1) % n; this.i.push(out[k], out[m], inn[m], out[k], inn[m], inn[k]); } for (let k = 1; k < n - 1; k++) this.i.push(inn[0], inn[k], inn[k + 1]); return this;
  }
  // Caja: centro, medias medidas; tx,tz = cuánto se angosta arriba; fit = [columnas frente, columnas lado]
  box(c, h, o = {}) {
    const tx = o.tx ?? 1, tz = o.tz ?? 1, R = o.rot ? new THREE.Quaternion().setFromEuler(new THREE.Euler(...o.rot, 'YXZ')) : null, g = (x, y, z) => { const q = new THREE.Vector3(x * h[0] * (y > 0 ? tx : 1), y * h[1], z * h[2] * (y > 0 ? tz : 1)); if (R) q.applyQuaternion(R); return q.add(_a.set(...c)); }, F = o.fit || [], no = o.no || '';
    const f = (id, a, b, d, e, n) => { if (!no.includes(id)) this.face([g(...a), g(...b), g(...d), g(...e)], { fit: n }); };
    f('f', [-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1], F[0]); f('b', [1, -1, -1], [-1, -1, -1], [-1, 1, -1], [1, 1, -1], F[0]); f('r', [1, -1, 1], [1, -1, -1], [1, 1, -1], [1, 1, 1], F[1]); f('l', [-1, -1, -1], [-1, -1, 1], [-1, 1, 1], [-1, 1, -1], F[1]); f('t', [-1, 1, 1], [1, 1, 1], [1, 1, -1], [-1, 1, -1]); if (o.bot) f('d', [-1, -1, -1], [1, -1, -1], [1, -1, 1], [-1, -1, 1]); return this;
  }
  // Techo de dos aguas (la cumbrera va en z)
  roof(c, w, hh, d) { const [x, y, z] = c, A = [x - w, y, z + d], B = [x + w, y, z + d], T = [x, y + hh, z + d], a = [x - w, y, z - d], b = [x + w, y, z - d], t = [x, y + hh, z - d]; this.face([B, b, t, T]).face([a, A, T, t]).face([A, B, T]).face([b, a, t]); return this.face([a, b, B, A]); }
  cyl(a, b, r1, r2 = r1, o = {}) {
    a = V(a); b = V(b); const S = o.seg ?? 12, D = new THREE.Vector3().subVectors(b, a), L = D.length(); D.normalize(); const X = Math.abs(D.y) > 0.9 ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(0, 1, 0), U = new THREE.Vector3().crossVectors(X, D).normalize(), W = new THREE.Vector3().crossVectors(D, U), e = Math.min(this.bev, L * 0.3), Zl = o.len ?? this.cz.len, polar = this.cz.polar; const E = this.ed, rows = [[0, 0], [e / L, E], [1 - e / L, E], [1, 0]], id = [];
    rows.forEach(([t, ed], j) => { id[j] = []; for (let i = 0; i <= S; i++) { const th = (i / S) * TAU, r = r1 + (r2 - r1) * t, nx = U.clone().multiplyScalar(Math.cos(th)).addScaledVector(W, Math.sin(th)), nn = nx.clone().addScaledVector(D, (r1 - r2) / L + (j === 0 && o.cap !== 0 ? -0.6 : j === 3 && o.cap !== 0 ? 0.6 : 0)).normalize(), q = a.clone().addScaledVector(D, t * L).addScaledVector(nx, r); id[j].push(this._v(q, nn, polar ? [Math.cos(th), Math.sin(th), 0.4] : [i / S, TAU * Math.max(r1, r2), (o.v0 ?? 0) + (t * L) / Zl], ed)); } });
    for (let j = 0; j < 3; j++) for (let i = 0; i < S; i++) this.i.push(id[j][i], id[j][i + 1], id[j + 1][i + 1], id[j][i], id[j + 1][i + 1], id[j + 1][i]); if (o.cap === 0) return this;
    for (const [c, r, s] of [[a, r1, -1], [b, r2, 1]]) { if (r < 0.004 || (s < 0 && o.cap === 1)) continue; const n = D.clone().multiplyScalar(s), C = this._v(c, n, polar ? [0, 0.001, 1] : [0.5, TAU * r, 0.5], this.ed), I = [], O = []; for (let i = 0; i <= S; i++) { const th = (i / S) * TAU, d = U.clone().multiplyScalar(Math.cos(th)).addScaledVector(W, Math.sin(th)), ri = Math.max(r * 0.3, r - e); const l = (q) => (polar ? [d.x === undefined ? 0 : Math.cos(th) * q, Math.sin(th) * q, 1 - q * 0.45] : [i / S, TAU * r, q]); O.push(this._v(c.clone().addScaledVector(d, r), n.clone().addScaledVector(d, 0.6).normalize(), l(1), 0)); I.push(this._v(c.clone().addScaledVector(d, ri), n, l(ri / r), this.ed)); } for (let i = 0; i < S; i++) { const [p, q] = s > 0 ? [i, i + 1] : [i + 1, i]; this.i.push(O[p], O[q], I[q], O[p], I[q], I[p], C, I[p], I[q]); } }
    return this;
  }
  // Bola o elipsoide; con zona polar, el dibujo nace del eje ax
  ball(c, r, o = {}) {
    r = typeof r === 'number' ? [r, r, r] : r; const S = o.seg ?? 12, K = o.rows ?? Math.max(4, S >> 1), ax = V(o.ax || [0, 1, 0]).normalize(), up = Math.abs(ax.y) > 0.9 ? new THREE.Vector3(0, 0, -1) : new THREE.Vector3(0, 1, 0), U = new THREE.Vector3().crossVectors(up, ax).normalize(), W = new THREE.Vector3().crossVectors(ax, U), id = [], t1 = o.to ?? 1, polar = this.cz.polar;
    for (let j = 0; j <= K; j++) { id[j] = []; const ph = (j / K) * Math.PI * t1; for (let i = 0; i <= S; i++) { const th = (i / S) * TAU, x = Math.sin(ph) * Math.cos(th), y = Math.sin(ph) * Math.sin(th), z = Math.cos(ph), d = U.clone().multiplyScalar(x).addScaledVector(W, y).addScaledVector(ax, z), q = new THREE.Vector3(c[0] + d.x * r[0], c[1] + d.y * r[1], c[2] + d.z * r[2]), n = new THREE.Vector3(d.x / r[0], d.y / r[1], d.z / r[2]).normalize(); id[j].push(this._v(q, n, polar ? [x || 1e-4, y, z] : [i / S, TAU * r[0], 1 - j / K], 0.5, o.ao)); } }
    for (let j = 0; j < K; j++) for (let i = 0; i < S; i++) { if (j) this.i.push(id[j][i], id[j + 1][i], id[j][i + 1]); if (j < K - 1 || t1 < 1) this.i.push(id[j][i + 1], id[j + 1][i], id[j + 1][i + 1]); } return this;
  }
  // Un par de ojos simpáticos mirando al frente (+z)
  eyes(x, y, z, r, o = {}) { for (const s of o.uno ? [0] : [-1, 1]) this.Z('ojo', o.paint || OJO, { polar: true }).ball([(o.cx || 0) + s * x, y, z], [r, r * (o.alto ?? 1.15), r * 0.6], { ax: [o.cruz ? -s * o.cruz : 0, 0, 1], seg: 9, rows: 3, to: 0.6, ao: 1 }); return this; }
  geometry() { const g = new THREE.BufferGeometry(), f = (n, a) => g.setAttribute(n, new THREE.Float32BufferAttribute(a, 3)); f('position', this.p); f('normal', this.n); f('aLoc', this.l); f('aZea', this.z); g.setIndex(this.i); g.computeBoundingSphere(); g.computeBoundingBox(); return g; }
  build(o = {}) { o = { ...this.o, ...o }; const mat = paintMaterial(this.zones, { edge: o.edge ?? '#1c0b38', edgeW: o.edgeW ?? 0.012, glow: o.glow ?? 0.2, env: o.env ?? 0.8, rim: o.rim }); if (o.wind || o.paintMap) worldPatch(mat, o); return { geo: this.geometry(), mat, zones: this.zones, tris: this.i.length / 3 }; }
}
export const kit = (fn, o) => { const k = new Kit(o); fn(k); return k.build(); };
