// Cielos pintados: degradado, sol o luna, nubes, estrellas y auroras. También generan la luz ambiente.
import * as THREE from 'three';
import { NOISE_GLSL } from './paint.js';

export const SKIES = {
  dia: { top: '#1f6fe0', mid: '#5db8ff', hor: '#c9efff', bot: '#5f8f7a', sun: '#fff1c4', sunK: 14, cloud: '#ffffff', cloudS: '#9db7e6', clouds: 0.5, stars: 0, aurora: 0 },
  atardecer: { top: '#3b2a9c', mid: '#e0559a', hor: '#ffb45e', bot: '#5b2b52', sun: '#ffd27a', sunK: 12, cloud: '#ffb199', cloudS: '#8a3f9e', clouds: 0.55, stars: 0.25, aurora: 0 },
  noche: { top: '#070a2e', mid: '#1c2470', hor: '#4a3fa0', bot: '#0b0d28', sun: '#dfe8ff', sunK: 5, cloud: '#39418f', cloudS: '#10143f', clouds: 0.35, stars: 1, aurora: 0.4 },
  alba: { top: '#5b8fe0', mid: '#ffc2d8', hor: '#ffe3a8', bot: '#8a6f8f', sun: '#ffe9b0', sunK: 10, cloud: '#fff0f3', cloudS: '#c79ad0', clouds: 0.5, stars: 0.05, aurora: 0 },
  sueno: { top: '#2b1a78', mid: '#8a3fd0', hor: '#ff9ecb', bot: '#3a1a6a', sun: '#ffe7ff', sunK: 7, cloud: '#ffc2ef', cloudS: '#5a2fb0', clouds: 0.6, stars: 0.6, aurora: 0.6 },
};
const FRAG = /* glsl */`
varying vec3 vD; uniform vec3 uTop,uMid,uHor,uBot,uSun,uCl,uClS,uSunDir; uniform float uSunK,uClouds,uStars,uAur,uTime,uGray,uMoon; ${NOISE_GLSL}
void main(){ vec3 d=normalize(vD); float y=d.y; vec3 c=mix(uHor,uMid,smoothstep(0.,.28,y)); c=mix(c,uTop,smoothstep(.18,.85,y)); c=mix(c,uBot,smoothstep(.02,-.25,y));
 float sd=max(dot(d,uSunDir),0.); c+=uSun*(pow(sd,8.)*.22+pow(sd,64.)*.45);
 float disc=smoothstep(.9988-uMoon*.0022,.9992-uMoon*.0018,sd);
 if(uMoon>.5&&disc>0.){ vec3 a=normalize(cross(uSunDir,vec3(0.,1.,0.))),b=cross(a,uSunDir); vec2 q=vec2(dot(d,a),dot(d,b))*26.; float cr=vnoise(q*2.)*.35+vnoise(q*5.)*.2; c=mix(c,uSun*(uSunK*(.82-cr*.7)),disc);} else c+=uSun*uSunK*disc;
 if(uStars>.01&&y>-.05){ vec3 p=d*190.; vec3 i=floor(p); float h=hash13(i); vec3 f=fract(p)-.5; float s=smoothstep(.22,.0,length(f))*step(.985,h); float tw=.55+.45*sin(uTime*2.+h*900.); c+=s*tw*uStars*mix(vec3(.7,.85,1.),vec3(1.,.8,.7),fract(h*77.))*2.6*smoothstep(-.02,.2,y); c+=uStars*.10*vec3(.5,.35,.9)*smoothstep(.25,.0,abs(dot(d,normalize(vec3(.4,.5,-.6)))))*fbm(d.xz*5.+d.y*3.); }
 if(uAur>.01&&y>0.){ vec2 q=d.xz/(y+.25); float w=fbm(q*1.1+vec2(uTime*.03,0.)); float b=smoothstep(.5,.0,abs(q.y*.35+w*1.6-.9)); float r=.6+.4*sin(q.x*22.+w*24.+uTime*.6); c+=b*r*uAur*mix(vec3(.05,.9,.65),vec3(.7,.2,1.),smoothstep(.1,.7,y))*.55*smoothstep(.02,.25,y); }
 if(uClouds>.01&&y>.0){ vec2 q=d.xz/(y+.16)*.95; float t=uTime*.012; float n=fbm(q*1.3+t)+.35*fbm(q*3.1-t*1.7); float cv=smoothstep(.98-uClouds*.62,1.22-uClouds*.45,n*1.35); float n2=fbm(q*1.3+t+uSunDir.xz*.12); float li=clamp((n-n2)*3.5+.55,0.,1.); vec3 cc=mix(uClS,uCl,li)+uSun*pow(sd,10.)*.5*(1.-cv*.6); c=mix(c,cc,cv*smoothstep(.0,.16,y)*.92); }
 float g=dot(c,vec3(.3,.55,.15)); c=mix(c,vec3(g)*vec3(.93,.95,1.05)*.85+.08,uGray); gl_FragColor=vec4(c,1.); }`;
const VERT = `varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.); gl_Position=p.xyww; }`;

export class Sky {
  constructor(preset = 'dia', sunDir = [0.5, 0.6, 0.3], o = {}) {
    const c = () => new THREE.Color(); this.u = { uTop: { value: c() }, uMid: { value: c() }, uHor: { value: c() }, uBot: { value: c() }, uSun: { value: c() }, uCl: { value: c() }, uClS: { value: c() }, uSunDir: { value: new THREE.Vector3(...sunDir).normalize() }, uSunK: { value: 10 }, uClouds: { value: 0.5 }, uStars: { value: 0 }, uAur: { value: 0 }, uTime: { value: 0 }, uGray: { value: 0 }, uMoon: { value: o.moon ? 1 : 0 } };
    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 28), new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: this.u, side: THREE.BackSide, depthWrite: false, depthTest: true, fog: false, toneMapped: false })); this.mesh.frustumCulled = false; this.mesh.renderOrder = -1000; this.set(preset);
  }
  _p(p) { return typeof p === 'string' ? SKIES[p] : p; }
  set(p) { return this.mix(p, p, 0); }
  mix(a, b, t) {
    a = this._p(a); b = this._p(b); const u = this.u, C = (k, n) => u[k].value.set(a[n]).lerp(_c.set(b[n]), t), N = (k, n) => (u[k].value = a[n] + (b[n] - a[n]) * t);
    C('uTop', 'top'); C('uMid', 'mid'); C('uHor', 'hor'); C('uBot', 'bot'); C('uSun', 'sun'); C('uCl', 'cloud'); C('uClS', 'cloudS'); N('uSunK', 'sunK'); N('uClouds', 'clouds'); N('uStars', 'stars'); N('uAur', 'aurora'); return this;
  }
  get sunDir() { return this.u.uSunDir.value; }
  update(dt) { this.u.uTime.value += dt; }
  // Genera la iluminación ambiente a partir del cielo.
  env(renderer) {
    const g = (_pm ||= new THREE.PMREMGenerator(renderer)); const s = new THREE.Scene(), m = this.mesh.clone(); m.material = this.mesh.material.clone(); for (const k in this.u) m.material.uniforms[k].value = this.u[k].value; m.material.uniforms.uSunK.value = Math.min(this.u.uSunK.value, 3); m.material.uniforms.uStars.value = 0; m.scale.setScalar(50); s.add(m); const rt = g.fromScene(s, 0.02, 0.1, 100); m.material.dispose(); return rt;
  }
}
const _c = new THREE.Color(); let _pm = null;
