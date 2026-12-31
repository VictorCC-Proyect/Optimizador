// Pisos decorados: anillos de figuras que siguen al centro (rosetón). El tamaño de los dibujos va en metros.
import * as THREE from 'three';
import { paintShared } from './paint.js';
import { sculpt } from './sculpt.js';
const col = (c) => new THREE.Color(c);
// o.cols: [fondo1, fondo2, figura1, figura2, línea], o.w ancho de cada anillo, o.glow brillo propio
export function rosetaMat(R, o = {}) {
  const C = o.cols || ['#24105c', '#5b1fb0', '#ffd23f', '#ff2d7e', '#14d6c9', '#fff3c4'];
  const u = { uR: { value: R }, uW: { value: o.w ?? 1.9 }, uG: { value: o.glow ?? 0.55 }, uTime: paintShared().uTime, uC: { value: C.map(col) }, uLuna: { value: o.luna ?? 1 }, uPul: { value: 0 } };
  const m = new THREE.MeshStandardMaterial({ roughness: o.rough ?? 0.42, envMapIntensity: o.env ?? 0.75 }); m.userData.u = u; m.customProgramCacheKey = () => 'roseta';
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vDq;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvDq=position.xz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
uniform float uR,uW,uG,uTime,uLuna,uPul; uniform vec3 uC[6]; varying vec2 vDq; vec3 rEm;
float rA; float rf(float d){ return 1.-smoothstep(-rA,rA,d); }
vec3 roseta(){
  vec2 q=vDq*uR; float r=length(q), th=atan(q.y,q.x); rA=fwidth(r)*.8+1e-4; rEm=vec3(0.);
  float k=floor(r/uW), f=fract(r/uW), rm=(k+.5)*uW, n=max(6.,floor(6.2832*rm/(uW*2.05)+.5)*2.), L=6.2832*rm/n;
  float tt=th+(mod(k,2.)<.5?1.:-1.)*uTime*.012; float a=fract(tt/6.2832*n+.5)-.5, x=a*L, y=(f-.5)*uW, H=uW*.5; float t=mod(k,5.);
  vec3 c=mix(uC[0],uC[1],mod(k,2.)*.75+.1); float m1=0.,m2=0.; vec3 A=uC[2],B=uC[3];
  if(k<.5&&uLuna>.5){ float R0=uW*.62; m1=rf(r-R0); float b=rf(length(q-vec2(R0*.42,R0*.1))-R0*.86); A=uC[5]; m2=m1*(1.-b)*.0+m1*b*.35; B=uC[2]; float p=cos(th*12.); m1=max(m1,rf((r-R0*1.16-.16*uW*p*.9))*step(R0*1.05,r)); }
  else if(t<1.5&&t>.5){ float d=abs(x)-L*.46*(1.-f); m1=rf(d*.8); m2=rf((abs(x)-L*.46*(1.-f)+L*.17)*.8)*step(f,.72); A=uC[2]; B=uC[3]; }
  else if(t<2.5&&t>1.5){ float d=length(vec2(x,y)); m1=rf(d-H*.7); m2=rf(d-H*.45)*(1.-rf(d-H*.26)*.0); A=uC[4]; B=uC[1]; float d3=rf(d-H*.2); m2=max(m2,0.); c=mix(c,c,d3); if(d3>.5){ A=uC[5]; m1=1.; m2=0.; } }
  else if(t<3.5&&t>2.5){ float s=floor(f*5.)/5.; float d=abs(x)-L*.5*(1.-s)+.02; m1=rf(d); m2=rf(abs(x)-L*.5*(.62-s)); A=uC[3]; B=uC[2]; }
  else if(t>3.5){ float w=L*.36*sqrt(max(0.,1.-pow(abs(y)/(H*.86),2.))); m1=rf(abs(x)-w); m2=rf(abs(x)-w*.52+.02); A=uC[5]; B=uC[3]; }
  else { float w=abs(fract(tt/6.2832*n)-.5)*2.; float d=abs(f-.28-w*.44)*uW-uW*.11; m1=rf(d); A=uC[2]; m2=rf(abs(f-.28-w*.44+.2)*uW-uW*.05); B=uC[4]; }
  c=mix(c,A,m1); c=mix(c,B,m2); float g=max(m1*.55,m2*.7);
  float e=min(f,1.-f)*uW; float ln=rf(e-uW*.045)*step(.5,k+step(.5,f)); c=mix(c,uC[2],ln); g=max(g,ln);
  float o=rf(abs(e-uW*.075)-uW*.022); c*=1.-.55*o*(1.-ln);
  float hs=smoothstep(.5,.12,rA*9.); c*=1.+(sin(r*58.)*.5+sin(th*r*0.+tt*n*22.)*.5)*.07*hs;
  rEm=c*g*uG*(.55+.45*sin(uTime*1.3-r*.55)+uPul*(1.5+sin(r*1.2-uTime*9.))); return c; }`)
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb*=roseta();').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=rEm;');
  }; return m;
}
const G = { v: null };
// Disco horizontal de radio R (los dibujos se adaptan al tamaño)
export function roseta(R, o = {}) { const g = (G.v ||= new THREE.CircleGeometry(1, 96).rotateX(-Math.PI / 2)); const m = new THREE.Mesh(g, rosetaMat(R, o)); m.scale.setScalar(R); m.receiveShadow = true; return m; }
// Isla flotante de radio 1: orilla labrada y raíz de madera que cuelga
export const disco = (c = ['#ffb01f', '#ff6a00', '#5b1fb0', '#8a5a33', '#5b3216']) => sculpt((m, Z) => { Z('t', { o: [0, 0, 0], axis: [0, 1, 0], up: [0, 0, 1], polar: true, plano: true, len: 1 }, { pat: 'petalos', u: 26, v: 9, base: '#5b1fb0', base2: '#ff2d7e', c1: '#ffd23f', c2: '#14d6c9', glow: 0.35 }); m.cap([0, -0.09, 0], [0, -0.05, 0], 0.93, 0.93); m.box([0, 0.5, 0], [1.2, 0.5, 1.2], 0.01, { sub: true }); m.box([0, -0.7, 0], [1.2, 0.5, 1.2], 0.01, { sub: true }); Z('b', { o: [0, 0, 0], axis: [0, 1, 0], up: [0, 0, 1], polar: true, k: 0.02 }, { pat: 'greca', u: 60, v: 4, base: c[0], base2: c[1], c1: c[2], c2: '#fff3c4', glow: 0.25 }); m.tor([0, -0.06, 0], 0.95, 0.055, { rot: [Math.PI / 2, 0, 0] }); Z('r', { o: [0, -0.2, 0], axis: [0, -1, 0], polar: true, k: 0.05 }, { pat: 'zigzag', u: 14, v: 6, base: c[3], base2: c[4], c1: c[0], c2: '#ff8fc4', glow: 0.1 }); m.chain([[0, -0.2, 0, 0.62], [0, -0.42, 0, 0.36], [0.02, -0.72, 0, 0.12]]); }, { h: 0.036, edgeW: 0.006 });
