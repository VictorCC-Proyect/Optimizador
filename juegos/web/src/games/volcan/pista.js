// La bajada: un camino que se va creando adelante de ti. El corte del río siempre es un arco de círculo:
// muy abierto es un río plano, a la mitad es un medio tubo y cerrado es un túnel.
import * as THREE from 'three';
import { NOISE_GLSL } from '../../gfx/paint.js';
import { BIO_GLSL } from '../tortuga/mundo.js';
import { clamp, lerp, smooth, noise2, fbm2, RNG } from '../../core/math.js';

const S = Math.sin, C = Math.cos, PI = Math.PI, V3 = THREE.Vector3;
export const DS = 2, CH = 20, LC = DS * CH; // metros por muestra, muestras por pedazo, metros por pedazo
const NC = 30, DB = [0, 0.3, 1.1, 2.6, 5.5, 10, 18, 31, 49, 74], NB = DB.length;
const mez = (a, b, k) => a + (b - a) * k;

// ——— Lava y paredes ———
export const LAVA = { u: { uT: { value: 0 }, uCal: { value: 1 }, uL: { value: ['#2b0b26', '#571236', '#ff2a00', '#ff8a00', '#fff0a8', '#ff4f9e'].map((c) => new THREE.Color(c)) }, uM: { value: ['#2a1450', '#4a1f7a', '#ffb01f', '#ff3d86', '#14d6c9', '#fff0c4'].map((c) => new THREE.Color(c)) }, uMg: { value: 0.35 }, uHie: { value: 0 } } };
export function lavaMat() {
  const u = LAVA.u, m = new THREE.MeshStandardMaterial({ roughness: 0.55, envMapIntensity: 0.32, side: THREE.DoubleSide }); m.userData.u = u; m.customProgramCacheKey = () => 'lava';
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aQ; varying vec4 vQ; uniform float uT;').replace('#include <begin_vertex>', `#include <begin_vertex>
      vQ=aQ; { float k=smoothstep(0.,2.5,aQ.z-abs(aQ.x)); transformed+=normal*k*(.16*sin(aQ.y*.52-uT*3.1+aQ.x*.3)+.11*sin(aQ.y*.9+aQ.x*.8-uT*4.3)); }`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec4 vQ; uniform float uT,uCal,uMg,uHie; uniform vec3 uL[6],uM[6]; vec3 lE; float lR,lH; ${NOISE_GLSL}
vec3 voro(vec2 p){ vec2 n=floor(p), f=p-n; float a=9.,b=9.,id=0.; for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){ vec2 g=vec2(float(i),float(j)); vec2 o=hash22(n+g); vec2 r=g+.5+.4*sin(uT*.5+6.2831*o)-f; float d=dot(r,r); if(d<a){ b=a; a=d; id=o.x; } else if(d<b) b=d; } return vec3(sqrt(a),sqrt(b)-sqrt(a),id); }
// Una capa de lava: placas pintadas, grietas y chorros calientes
vec4 capa(vec2 q,float cal){ float n=fbm(q*.55); vec3 v=voro(q*vec2(.46,.34)+n*.35); float an=.045+.30*cal*cal+.5*smoothstep(.62,1.05,cal); float k=v.y+(n-.5)*.10; float w=min(.45,fwidth(k)*.8); float pl=smoothstep(an*.55-w,an+w,k); float ce=1.-smoothstep(0.,an,k);
  float vt=vnoise(q*vec2(1.3,.42)+7.); vec3 c=mix(uL[2],uL[3],smoothstep(.12,.8,ce)*(.45+.75*vt)); float ve=(1.-smoothstep(.012-w,.05+.03*cal+w,k))*(.07/(.07+w*.7)); float fl=abs(fract(n*4.6+vt*.9)-.5), fw=fwidth(n*4.6)+.02; float li=smoothstep(.07+fw,.05,fl)*smoothstep(.25,.6,cal); c=mix(c,uL[4],max(ve*.9,li*.6)); c*=.62+.62*vt; c=c*(1.-pl)*mix(1.3,.74,smoothstep(.25,.75,cal)); c+=uL[4]*ve*(1.-pl)*.75;
  float e=fwidth(v.x)*1.3; float d1=smoothstep(e,-e,abs(v.x-.2)-.022)+smoothstep(e,-e,v.x-.07); c+=mix(uL[5],uL[3],step(.5,v.z))*d1*pl*.42*smoothstep(.12,.02,e)*smoothstep(.55,.2,cal); c+=uL[2]*.55*exp(-(k-an)*13.)*pl; return vec4(c,pl); }
// Paredes con franjas pintadas
float rA; float rf(float d){ return 1.-smoothstep(-rA,rA,d); }
vec3 pared(vec2 p){ float W=1.75, k=floor(p.y/W), f=fract(p.y/W), L=W*1.9, x=(fract(p.x/L+.5*mod(k,2.))-.5)*L, y=(f-.5)*W, H=W*.5, t=mod(k,5.); rA=max(fwidth(p.x),fwidth(p.y))*.8+1e-4; vec3 c=mix(uM[0],uM[1],mod(k,2.)*.8+.1), A=uM[2], B=uM[3]; float a=0.,b=0.;
  if(t<.5){ float w=abs(fract(p.x/L)-.5)*2.; a=rf(abs(f-.3-w*.42)*W-W*.10); b=rf(abs(f-.1-w*.42)*W-W*.04); B=uM[4]; }
  else if(t<1.5){ float d=length(vec2(x,y)); a=rf(d-H*.66); b=rf(d-H*.42); A=uM[4]; B=uM[1]; if(d<H*.2){ a=1.; b=0.; A=uM[5]; } }
  else if(t<2.5){ float d=abs(x)-L*.46*(1.-f); a=rf(d*.8); b=rf((d+L*.17)*.8)*step(f,.7); A=uM[2]; B=uM[3]; }
  else if(t<3.5){ float s=floor(f*4.)/4.; a=rf(abs(x)-L*.48*(1.-s)); b=rf(abs(x)-L*.48*(.58-s)); A=uM[3]; B=uM[2]; }
  else { vec2 q=vec2(x,y); float r=length(q), th=atan(q.y,q.x); a=rf(r-H*.74*(.72+.28*cos(th*6.))); b=rf(r-H*.24); A=uM[5]; B=uM[3]; }
  c=mix(c,A,a); c=mix(c,B,b); float g=max(a*.5,b*.7), e=min(f,1.-f)*W, l=rf(e-W*.04); c=mix(c,uM[2],l); g=max(g,l); c*=1.-.5*rf(abs(e-W*.08)-W*.025)*(1.-l); lE+=c*g*uMg; return c; }
vec3 lav(){ vec2 p=vQ.xy; float ax=abs(p.x), Wl=vQ.z, t=uT; lE=vec3(0.); lR=.62; lH=0.; float ori=Wl+.35*sin(p.y*.31+t*1.1)+.28*sin(p.y*.83-t*1.9)+(vnoise(vec2(p.y*.6,t*.7))-.5)*.9-ax; if(vQ.w-Wl<.15) ori=max(ori,vQ.w-ax);
  float pxx=fwidth(p.x)*.7+1e-3; vec3 c=vec3(0.);
  if(ori>-.7){ float k=clamp(1.-ax*ax/(Wl*Wl),0.,1.), v=mix(1.4,8.5,k); float a=fract(t*.22), b=fract(t*.22+.5), cal=smoothstep(.36,.72,fbm(vec2(p.x*.17,p.y*.028-t*.2)+3.))*.95*k+.12; cal=clamp(cal*uCal,0.,1.15); vec4 A=capa(vec2(p.x,p.y-v*a*4.5),cal), B=capa(vec2(p.x+31.,p.y-v*b*4.5+17.),cal); float w=smoothstep(.22,.78,abs(a*2.-1.)); vec4 q=mix(A,B,w); lE=q.rgb*uCal; c=mix(uL[0],uL[1],vnoise(p*.7)*.8)*q.a; lH=q.a*.09; lR=.62; float fo=smoothstep(.55,.0,abs(ori-.1)); lE+=mix(uL[3],uL[4],fo)*fo*1.7*uCal; }
  if(ori<pxx){ vec3 E0=lE; lE=vec3(0.); vec2 q=vec2(p.y,ax-Wl); vec3 w=pared(q)*(.75+.5*fbm(p*.8)); float hu=exp(-max(0.,-ori)*.85); w=mix(w,vec3(.03,.008,.03),hu*.55); lE+=uL[2]*hu*.5*uCal; float m=smoothstep(pxx,-pxx,ori); c=mix(c,w,m); lE=mix(E0,lE,m); lR=mix(lR,.5,m); lH*=1.-m; }
  return c; }
vec3 bul(vec3 sp,vec3 n,float h,float fd){ vec3 sx=dFdx(sp), sy=dFdy(sp); vec3 r1=cross(sy,n), r2=cross(n,sx); float det=dot(sx,r1)*fd; vec3 g=sign(det)*(dFdx(h)*r1+dFdy(h)*r2); return normalize(abs(det)*n-g); }`)
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb=lav();').replace('#include <roughnessmap_fragment>', 'float roughnessFactor=lR;').replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal=bul(-vViewPosition,normal,lH,faceDirection);').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=lE;');
  }; return m;
}
// ——— Laderas: ceniza con curvas de nivel (3), nieve (4) y las parcelas de la tortuga (0 a 2) ———
export const TIERRA = { u: { uT: LAVA.u.uT, uK: { value: 3 }, uP: { value: Array.from({ length: 7 }, () => new THREE.Color()) }, uLu: { value: new THREE.Color('#ff5a1f') }, uLk: { value: 1 } } };
export function tierraMat() {
  const u = TIERRA.u, m = new THREE.MeshStandardMaterial({ roughness: 0.88, envMapIntensity: 0.7, side: THREE.DoubleSide }); m.userData.u = u; m.customProgramCacheKey = () => 'ladera';
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aQ; varying vec4 vQ;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvQ=aQ;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec4 vQ; uniform float uT,uK,uLk; uniform vec3 uP[7],uLu; vec3 gE; float gR; ${NOISE_GLSL}${BIO_GLSL}
vec3 cen(vec2 p){ float n=fbm(p*.2), h=fbm(p*.036+5.)*11.; vec3 r=mix(uP[0],uP[1],smoothstep(.2,.8,fract(h*.5)))*(.72+.55*n); float w=fwidth(h)*.9, l=abs(fract(h)-.5), fd=smoothstep(.9,.2,px); r=mix(r,uP[6],smoothstep(.04+w,.04,.5-l)*.5); float gr=smoothstep(.024+w,.024,abs(l-.16)); r=mix(r,uP[3],gr*.45); gE+=uP[3]*gr*.12;
  vec2 q=p/13., i=floor(q), o=(fract(q)-.5)*13.; float hh=hash12(i+4.); if(hh>.5){ o+=(hash22(i)-.5)*4.; float R=length(o), t=atan(o.y,o.x), P=hh>.75?6.:9.; float a=st(R-3.6*(.7+.3*cos(t*P))), b=st(R-2.2*(.74+.26*cos(t*P+3.14))), c=st(R-.8); vec3 q1=hh>.8?uP[4]:hh>.65?uP[5]:uP[3]; r=mix(r,q1*.7,a*.8); r=mix(r,uP[1]*.6,b*.85); r=mix(r,uP[6],c); gE+=q1*(a-b)*.12; }
  else { vec2 f=(fract(p/1.6)-.5)*1.6, j=floor(p/1.6); float z=hash12(j); r=mix(r,z>.5?uP[4]:uP[5],step(.86,z)*st(length(f)-.22)*fd*.9); } return r; }
vec3 nie(vec2 p){ float n=fbm(p*.16), h=fbm(p*.045+9.)*7.; vec3 r=mix(uP[0],uP[1],smoothstep(.35,.65,n)); float w=fwidth(h), l=abs(fract(h)-.5); r=mix(r,uP[2],smoothstep(.05+w,.05,.5-l)*.6); vec2 q=p/11., i=floor(q), o=(fract(q)-.5)*11.; float hh=hash12(i+2.); if(hh>.42){ o+=(hash22(i)-.5)*3.; float R=length(o), t=atan(o.y,o.x), a6=abs(fract(t/6.2832*6.)-.5)*2.; float br=st(abs(a6-1.)*R*.52-.10)*step(R,3.4); float ra=st(abs(R-1.9-(1.-a6)*.9)-.09)*step(.45,a6)+st(abs(R-1.1-(1.-a6)*.6)-.08)*step(.4,a6); vec3 k=hh>.7?uP[3]:uP[4]; float m=min(1.,br+ra+st(R-.35)); r=mix(r,k,m*.75); gE+=k*m*.10; } float sp=step(.985,hash12(floor(p*5.)+floor(uT*1.5)*.0)); gE+=vec3(.6,.8,1.)*sp*step(.6,sin(uT*3.+hash12(floor(p*5.)+3.)*40.))*smoothstep(.12,.03,px); gR-=.25; return r; }
vec3 tie(){ vec2 p=vQ.xy; px=max(length(dFdx(p)),length(dFdy(p)))*.75+1e-5; gE=vec3(0.); gR=0.; vec3 c; if(uK>3.5) c=nie(p); else if(uK>2.5) c=cen(p); else c=bio(vec2(p.x+sign(p.x)*2.,p.y),uK,uP[0],uP[1],uP[2],uP[3],uP[4],uP[5],uP[6]);
  float d=vQ.z; float bo=st(abs(d-1.05)-.62); if(bo>0.){ float z=abs(fract(p.y/1.5)-.5)*2.; vec3 b=mix(uP[1]*.5,mix(uP[4],uP[3],step(.5,fract(p.y/3.))),st(abs(d-1.05)-.5*(1.-z)+.03)); b=mix(b,uP[6],st(abs(abs(d-1.05)-.54)-.06)); c=mix(c,b,bo); }
  float g=exp(-d*.42)*(.75+.5*vnoise(vec2(p.y*.4,uT*.9)))*uLk; gE+=uLu*g*.55*(c*1.4+.12); return c; }`)
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb=tie();').replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(roughness+gR,.1,1.);').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=gE;');
  }; return m;
}

const marco = () => ({ s: 0, p: new V3(), T: new V3(0, 0, 1), R: new V3(-1, 0, 0), U: new V3(0, 1, 0), r: 40, A: 0.2, Wl: 8, kh: 0, kv: 0, th: 0, ph: 0 });
export const _f = marco(), _g = marco();
export class Pista {
  // o.gen(pista) regresa el siguiente tramo: {L, g: vuelta a la derecha, p: pendiente, r, A, Wl, olas:[[t,h,l]], …}
  constructor(sc, o = {}) {
    this.sc = sc; this.o = o; this.M = []; this.b = 0; this.sf = 0; this.root = new THREE.Group(); sc.scene.add(this.root); this.ml = lavaMat(); this.mt = tierraMat(); this.pz = []; this.lib = []; this.th = o.th || 0; this.ph = 0.16; this.P = new V3(...(o.p0 || [0, 0, 0])); this.ro = 0; this.r = 44; this.A = 0.19; this.Wl = 0; this.fin = false; this.secs = []; this.ver = o.ver ?? 560; this._sig(); this._muestra();
    const ix = [], n1 = NC + 1; for (let i = 0; i < CH; i++) for (let j = 0; j < NC; j++) { const a = i * n1 + j; ix.push(a, a + 1, a + n1, a + 1, a + n1 + 1, a + n1); } this.ixC = new THREE.BufferAttribute(new Uint16Array(ix), 1); const iy = []; for (const q of [0, 1]) for (let i = 0; i < CH; i++) for (let j = 0; j < NB - 1; j++) { const a = q * (CH + 1) * NB + i * NB + j; if (q) iy.push(a, a + 1, a + NB, a + 1, a + NB + 1, a + NB); else iy.push(a, a + NB, a + 1, a + 1, a + NB, a + NB + 1); } this.ixB = new THREE.BufferAttribute(new Uint16Array(iy), 1);
  }
  _sig() { const q = this.o.gen(this); if (!q) { this.fin = true; this.sec = { L: 1e9, g: 0, p: 0.1, r: 44, A: 0.19, s0: this.sf, olas: [] }; return; } q.s0 = this.sf; q.olas ||= []; q.s1 = q.s0 + q.L; this.sec = q; this.secs.push(q); this.o.tramo?.(q); }
  // Agrega una muestra (2 m) al final
  _muestra() {
    const q = this.sec, t = clamp((this.sf - q.s0) / q.L); const kr = ((q.g || 0) / q.L) * (1 - C(t * PI * 2)); const f = 1 - Math.exp(-DS / 16); this.ph += ((q.p ?? 0.16) - this.ph) * f; this.r += (Math.min(44, q.r ?? 44) - this.r) * (1 - Math.exp(-DS / 22)); this.A += (Math.min(q.A ?? 0.19, PI) - this.A) * (1 - Math.exp(-DS / 22)); if ((q.A ?? 0) >= 3.1 && this.A > 3.02) this.A += (PI - this.A) * 0.3; this.ro += (-kr * 15 * (q.pe ?? 1) - this.ro) * (1 - Math.exp(-DS / 12)); const W = this.r * this.A, wl = Math.min(W, q.Wl ?? 99); this.Wl = this.Wl ? Math.min(W, this.Wl + (wl - this.Wl) * (1 - Math.exp(-DS / 14))) : wl; if (wl === W) this.Wl = W;
    let po = 0; for (const [a, h, l] of q.olas) { const u = (this.sf - q.s0 - a) / l; if (u > 0 && u < 1) po -= ((h * PI) / l) * S(2 * PI * u); }
    const m = marco(); m.s = this.sf; m.p.copy(this.P); m.th = this.th; m.ph = this.ph + po; m.kh = kr; m.r = this.r; m.A = this.A; m.Wl = this.Wl; m.ab = 1 - smooth(1.5, 2.3, this.A); m.pipa = smooth(0.35, 0.9, this.A); const cp = C(m.ph); m.T.set(S(m.th) * cp, -S(m.ph), C(m.th) * cp); m.R.set(-m.T.z, 0, m.T.x).normalize(); m.U.crossVectors(m.R, m.T); if (this.ro) { const c = C(this.ro), s = S(this.ro), x = m.R.clone(); m.R.multiplyScalar(c).addScaledVector(m.U, s); m.U.multiplyScalar(c).addScaledVector(x, -s); } const a = this.M[this.M.length - 1]; if (a) { a.kv = (m.ph - a.ph) / DS; m.kv = a.kv; } this.M.push(m);
    this.P.addScaledVector(m.T, DS); this.th -= kr * DS; this.sf += DS; if (this.sf >= q.s0 + q.L - 0.01) this._sig(); return m;
  }
  // Marco del camino en s (interpolado)
  at(s, o = _f) { const k = clamp(s / DS - this.b, 0, this.M.length - 1.001), i = Math.floor(k), f = k - i, a = this.M[i], b = this.M[i + 1] || a; o.s = s; o.p.lerpVectors(a.p, b.p, f); if (s < a.s) o.p.addScaledVector(a.T, s - a.s); o.T.lerpVectors(a.T, b.T, f).normalize(); o.R.lerpVectors(a.R, b.R, f).normalize(); o.U.lerpVectors(a.U, b.U, f).normalize(); for (const k2 of ['r', 'A', 'Wl', 'kh', 'kv', 'th', 'ph', 'ab', 'pipa']) o[k2] = mez(a[k2], b[k2], f); return o; }
  // Punto a x metros del centro (medidos sobre el arco) y h metros sobre la lava
  en(s, x, h, out, nor) { const f = this.at(s), a = x / f.r, r = f.r - h, sa = S(a), ca = C(a); out.copy(f.p).addScaledVector(f.R, sa * r).addScaledVector(f.U, f.r - ca * r); nor?.set(0, 0, 0).addScaledVector(f.R, -sa).addScaledVector(f.U, ca); return f; }
  plano(s, X, Y, out) { const f = this.at(s); out.copy(f.p).addScaledVector(f.R, X).addScaledVector(f.U, Y); return f; }
  // Altura del terreno a d metros de la orilla
  alto(f, sg, d) { const b = this.bio || {}, k = f.ab, n = fbm2(f.s * 0.021 + sg * 37, d * 0.034 + sg * 5) - 0.5, e = smooth(0.3, 2.2, d); return 0.42 * smooth(0, 0.6, d) * (1 - 0.5 * smooth(1.6, 3.2, d)) + e * k * ((b.alza ?? 0.16) * d * (1 - f.pipa * 1.5) + n * Math.min(d, 40) * (b.loma ?? 0.42)); }
  lado(s, sg, d, out) { const f = this.at(s), a = f.A, r = f.r, W = this._d(f, sg, d); out.copy(f.p).addScaledVector(f.R, sg * (S(a) * r + W)).addScaledVector(f.U, r * (1 - C(a)) + this.alto(f, sg, W)); return f; }
  _d(f, sg, d) { const k = f.kh * sg; let m = 1; if (k > 0.004) m = Math.min(1, (0.72 / k - f.r * S(Math.min(f.A, 1.57))) / 74); return d * Math.max(0.1, m) * f.ab; }
  _nuevo() {
    const q = this.lib.pop(); if (q) return q; const nv = (CH + 1) * (NC + 1), nb = 2 * (CH + 1) * NB, mk = (n, ix, mat) => { const g = new THREE.BufferGeometry(); for (const [k, z] of [['position', 3], ['normal', 3], ['aQ', 4]]) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(n * z), z).setUsage(THREE.DynamicDrawUsage)); g.setIndex(ix); g.boundingSphere = new THREE.Sphere(new V3(), 100); const m = new THREE.Mesh(g, mat); m.receiveShadow = true; this.root.add(m); return m; }; return { c: mk(nv, this.ixC, this.ml), t: mk(nb, this.ixB, this.mt) };
  }
  // Construye el siguiente pedazo de 40 m
  extiende() {
    const i0 = this.M.length - 1; for (let i = 0; i < CH; i++) this._muestra(); const F = this.M.slice(i0, i0 + CH + 1), o = F[0].p, q = this._nuevo(); q.s0 = F[0].s; q.s1 = F[CH].s; q.c.position.copy(o); q.t.position.copy(o);
    let p = q.c.geometry.attributes.position.array, n = q.c.geometry.attributes.normal.array, a = q.c.geometry.attributes.aQ.array, k = 0, h = 0; for (const f of F) for (let j = 0; j <= NC; j++) { const al = mez(-f.A, f.A, j / NC), sa = S(al), ca = C(al), X = sa * f.r, Y = (1 - ca) * f.r; p[k] = f.p.x - o.x + f.R.x * X + f.U.x * Y; p[k + 1] = f.p.y - o.y + f.R.y * X + f.U.y * Y; p[k + 2] = f.p.z - o.z + f.R.z * X + f.U.z * Y; n[k] = -f.R.x * sa + f.U.x * ca; n[k + 1] = -f.R.y * sa + f.U.y * ca; n[k + 2] = -f.R.z * sa + f.U.z * ca; a[h] = al * f.r; a[h + 1] = f.s; a[h + 2] = f.Wl; a[h + 3] = f.A * f.r; k += 3; h += 4; }
    p = q.t.geometry.attributes.position.array; n = q.t.geometry.attributes.normal.array; a = q.t.geometry.attributes.aQ.array; k = h = 0; for (const sg of [-1, 1]) for (const f of F) { const bx = S(f.A) * f.r, by = (1 - C(f.A)) * f.r; for (let j = 0; j < NB; j++) { const d = this._d(f, sg, DB[j]), X = sg * (bx + d), Y = by + this.alto(f, sg, d); p[k] = f.p.x - o.x + f.R.x * X + f.U.x * Y; p[k + 1] = f.p.y - o.y + f.R.y * X + f.U.y * Y; p[k + 2] = f.p.z - o.z + f.R.z * X + f.U.z * Y; a[h] = sg * (f.r * f.A + d); a[h + 1] = f.s; a[h + 2] = d; a[h + 3] = f.ab; k += 3; h += 4; } }
    // Normales del terreno por diferencias
    const nx = NB, ny = CH + 1; for (let g = 0; g < 2; g++) for (let i = 0; i < ny; i++) for (let j = 0; j < nx; j++) { const at = (y, x) => (g * ny * nx + clamp(y, 0, ny - 1) * nx + clamp(x, 0, nx - 1)) * 3, l = at(i, j - 1), r = at(i, j + 1), u = at(i - 1, j), v = at(i + 1, j), ax = p[r] - p[l], ay = p[r + 1] - p[l + 1], az = p[r + 2] - p[l + 2], bx = p[v] - p[u], by = p[v + 1] - p[u + 1], bz = p[v + 2] - p[u + 2]; let x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx; const e = (y < 0 ? -1 : 1) / (Math.hypot(x, y, z) || 1), w = at(i, j); n[w] = x * e; n[w + 1] = y * e || 1; n[w + 2] = z * e; }
    for (const m of [q.c, q.t]) { for (const k2 of ['position', 'normal', 'aQ']) m.geometry.attributes[k2].needsUpdate = true; m.visible = true; } q.c.geometry.boundingSphere.radius = 74; q.t.geometry.boundingSphere.radius = 130; q.c.geometry.boundingSphere.center.copy(F[10].p).sub(o); q.t.geometry.boundingSphere.center.copy(F[10].p).sub(o); q.t.visible = F.some((f) => f.ab > 0.02); this.pz.push(q); this.o.pedazo?.(q.s0, q.s1, F); return q;
  }
  mueve(s) { let n = 0; while (this.pz.length === 0 || this.pz[this.pz.length - 1].s1 < s + this.ver) { this.extiende(); if (++n > 40) break; } while (this.pz.length && this.pz[0].s1 < s - (this.atras ?? 60)) { const q = this.pz.shift(); q.c.visible = q.t.visible = false; this.lib.push(q); } const k = Math.floor((s - (this.atras ?? 60) - 80) / DS) - this.b; if (k > 200) { this.M.splice(0, k); this.b += k; } }
}

// ——— Montones de objetos repetidos, ordenados por dónde van en el camino ———
const _m = new THREE.Matrix4(), _b = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new V3(), _p = new V3();
export class Monton {
  constructor(root, q, cap = 200, o = {}) { this.L = []; this.i0 = 0; this.cap = cap; this.lejos = o.lejos ?? 260; this.q = q; const m = (this.mesh = new THREE.InstancedMesh(q.geo, q.mat, cap)); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3).fill(1), 3); m.instanceColor.setUsage(THREE.DynamicDrawUsage); m.count = 0; m.frustumCulled = false; m.castShadow = o.cast ?? true; m.receiveShadow = o.receive ?? true; root.add(m); }
  add(it) { it.m ||= new Float32Array(16); it.col ||= [0, 1, 1]; const L = this.L; let k = L.length; while (k > this.i0 && L[k - 1].s > it.s) k--; if (k === L.length) L.push(it); else L.splice(k, 0, it); return it; }
  // Sube a la tarjeta lo que está entre s-atrás y s+lejos. fn(it) puede mover cada objeto antes
  sube(s, atras = 16, fn) { const L = this.L, A = this.mesh.instanceMatrix.array, K = this.mesh.instanceColor.array; let i = this.i0, n = 0; while (i < L.length && (L[i].s < s - atras || L[i].x_)) i++; this.i0 = i; if (i > 400) { L.splice(0, i); this.i0 = i = 0; } for (; i < L.length && L[i].s < s + this.lejos && n < this.cap; i++) { const it = L[i]; if (it.x_ || it.s < s - atras) continue; if (fn && fn(it) === false) continue; A.set(it.m, n * 16); K.set(it.col, n * 3); n++; } const M = this.mesh; M.count = n; M.visible = n > 0; if (n) for (const [b, z] of [[M.instanceMatrix, 16], [M.instanceColor, 3]]) { b.clearUpdateRanges(); b.addUpdateRange(0, n * z); b.needsUpdate = true; } return n; }
}
// Acomoda un objeto parado en el punto p, con el frente hacia f y arriba u
export function para(it, p, u, f, s, giro = 0, sy = 1) { const z = _s.copy(f).addScaledVector(u, -f.dot(u)).normalize(), x = _p.crossVectors(u, z); _b.makeBasis(x, u, z); _q.setFromRotationMatrix(_b); if (giro) _q.multiply(new THREE.Quaternion().setFromAxisAngle(new V3(0, 1, 0), giro)); _m.compose(p, _q, _s.set(s, s * sy, s)); it.m ||= new Float32Array(16); it.m.set(_m.elements); return it; }
export { marco, S, C, PI, V3, clamp, lerp, smooth, noise2, RNG };
