// Imagen final: HDR con suavizado, resplandor, rayos de luz, desenfoque de miniatura, color de cine y nitidez.
import * as THREE from 'three';
import { NOISE_GLSL } from './paint.js';
import { clamp, damp } from '../core/math.js';

const VS = /* glsl */`out vec2 vUv; void main(){ vec2 p=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2)); vUv=p; gl_Position=vec4(p*2.-1.,0.,1.); }`;
const mat = (fs, uniforms, o = {}) => new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: 'precision highp float;\n' + VS, fragmentShader: 'precision highp float; precision highp int; in vec2 vUv; out vec4 o;\n' + fs, uniforms, depthTest: false, depthWrite: false, ...o });

const DOWN = /* glsl */`uniform sampler2D t; uniform vec2 px; uniform float th; uniform float first;
vec3 g(vec2 d){ return min(texture(t, vUv+d*px).rgb, vec3(24.)); } float L(vec3 c){ return max(c.r,max(c.g,c.b)); }
void main(){ vec3 a=g(vec2(-2,2)),b=g(vec2(0,2)),c=g(vec2(2,2)),d=g(vec2(-2,0)),e=g(vec2(0)),f=g(vec2(2,0)),h=g(vec2(-2,-2)),i=g(vec2(0,-2)),j=g(vec2(2,-2)),k=g(vec2(-1,1)),l=g(vec2(1,1)),m=g(vec2(-1,-1)),n=g(vec2(1,-1));
 vec3 s; if(first>.5){ vec3 q0=(k+l+m+n)*.25,q1=(a+b+d+e)*.25,q2=(b+c+e+f)*.25,q3=(d+e+h+i)*.25,q4=(e+f+i+j)*.25; float w0=.5/(1.+L(q0)),w1=.125/(1.+L(q1)),w2=.125/(1.+L(q2)),w3=.125/(1.+L(q3)),w4=.125/(1.+L(q4)); s=(q0*w0+q1*w1+q2*w2+q3*w3+q4*w4)/(w0+w1+w2+w3+w4); float br=L(s), kn=th*.6; float sf=clamp(br-th+kn,0.,2.*kn); sf=sf*sf/(4.*kn+1e-4); s*=max(sf,br-th)/max(br,1e-4); }
 else s=e*.125+(a+c+h+j)*.03125+(b+d+f+i)*.0625+(k+l+m+n)*.125; o=vec4(max(s,0.),1.); }`;
const UP = /* glsl */`uniform sampler2D t; uniform sampler2D b; uniform vec2 px; uniform float r; uniform float mixv;
void main(){ vec2 p=px*r; vec3 s=texture(t,vUv).rgb*4.+(texture(t,vUv+vec2(p.x,0)).rgb+texture(t,vUv-vec2(p.x,0)).rgb+texture(t,vUv+vec2(0,p.y)).rgb+texture(t,vUv-vec2(0,p.y)).rgb)*2.+texture(t,vUv+p).rgb+texture(t,vUv-p).rgb+texture(t,vUv+vec2(p.x,-p.y)).rgb+texture(t,vUv+vec2(-p.x,p.y)).rgb; o=vec4(s/16.*mixv+texture(b,vUv).rgb,1.); }`;
const RAYS = /* glsl */`uniform sampler2D t; uniform vec2 sun; uniform float k; ${NOISE_GLSL}
void main(){ vec2 d=(vUv-sun)*.92/20.; vec2 p=vUv-d*hash12(gl_FragCoord.xy); vec3 s=vec3(0.); float w=1.; for(int i=0;i<20;i++){ s+=min(texture(t,p).rgb,vec3(3.))*w; p-=d; w*=.955; } o=vec4(s/20.*k,1.); }`;
const FINAL = /* glsl */`uniform sampler2D tScene,tBloom,tBlur,tRays; uniform vec2 px; uniform float uBloom,uExp,uCon,uSat,uVig,uGrain,uAb,uTilt,uTiltC,uTiltR,uRad,uTime,uFade,uGrayAll,uRaysK,uSharp,uWarp; uniform vec3 uShadow,uHigh,uTint,uFlash,uFadeC,uHurtC; uniform float uHurt; uniform vec2 uRadC;
${NOISE_GLSL}
vec3 tone(vec3 c){ // compresión suave que conserva los colores vivos
  float x=min(c.r,min(c.g,c.b)); float f=x<.08?x-6.25*x*x:.04; c-=f; float p=max(c.r,max(c.g,c.b)); const float s=.76; if(p<s) return c; float d=1.-s; float n=1.-d*d/(p+d-s); c*=n/p; float g=1.-1./(.15*(p-n)+1.); return mix(c,vec3(n),g); }
vec3 scn(vec2 u){ return texture(tScene,u).rgb; }
void main(){ vec2 u=vUv, c=u-.5; float r2=dot(c,c);
 if(uWarp>.001){ u+=vec2(sin(u.y*22.+uTime*3.),cos(u.x*18.+uTime*2.6))*.006*uWarp; }
 vec3 s=scn(u);
 if(uAb>.0001){ vec2 q=c*r2*uAb; s.r=scn(u+q).r; s.b=scn(u-q).b; }
 if(uSharp>.001){ vec3 b=(scn(u+vec2(px.x,0.))+scn(u-vec2(px.x,0.))+scn(u+vec2(0.,px.y))+scn(u-vec2(0.,px.y)))*.25; s=max(s+(s-b)*uSharp,0.); }
 if(uTilt>.001){ float a=smoothstep(uTiltR*.35,uTiltR,abs(u.y-uTiltC))*uTilt; s=mix(s,texture(tBlur,u).rgb,a); }
 if(uRad>.001){ vec2 d=(u-uRadC)*uRad*.05; vec3 q=s; float w=1.; for(int i=1;i<7;i++){ q+=scn(u-d*float(i)*(.9+.2*hash12(gl_FragCoord.xy))); w+=1.; } s=mix(s,q/w,smoothstep(.02,.22,dot(u-uRadC,u-uRadC))); }
 s+=texture(tBloom,u).rgb*uBloom; s+=texture(tRays,u).rgb*uRaysK;
 s*=uExp*uTint; s=tone(s);
 s=pow(clamp(s,0.,1.),vec3(1./2.2)); float l=dot(s,vec3(.3,.59,.11));
 s=mix(vec3(l),s,uSat*(1.-uGrayAll)); s=mix(s,s*s*(3.-2.*s),uCon); s+=uShadow*(1.-l)*(1.-l)+uHigh*l*l;
 float v=smoothstep(.95,.25,length(c*vec2(1.,1.08))*1.25); s*=mix(1.,v,uVig); s=mix(s,uHurtC,uHurt*smoothstep(.08,.42,r2));
 s+=(hash12(gl_FragCoord.xy+fract(uTime)*91.)-.5)*uGrain; s=mix(s+uFlash,uFadeC,uFade); o=vec4(s,1.); }`;

export class Post {
  constructor(renderer) {
    this.r = renderer; this.scene = new THREE.Scene(); this.cam = new THREE.Camera(); this.quad = new THREE.Mesh(new THREE.BufferGeometry(), null); this.quad.geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3)); this.quad.frustumCulled = false; this.scene.add(this.quad);
    const u = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, { value: v }]));
    this.mDown = mat(DOWN, u({ t: null, px: new THREE.Vector2(), th: 1, first: 0 })); this.mUp = mat(UP, u({ t: null, b: null, px: new THREE.Vector2(), r: 1, mixv: 1 })); this.mRays = mat(RAYS, u({ t: null, sun: new THREE.Vector2(0.5, 0.8), k: 1 }));
    const black = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); black.needsUpdate = true; this.black = black;
    this.mFinal = mat(FINAL, u({ tScene: null, tBloom: black, tBlur: black, tRays: black, px: new THREE.Vector2(), uBloom: 0.6, uExp: 1, uCon: 0.3, uSat: 1.12, uVig: 0.3, uGrain: 0.02, uAb: 0, uTilt: 0, uTiltC: 0.5, uTiltR: 0.4, uRad: 0, uTime: 0, uFade: 0, uGrayAll: 0, uRaysK: 0, uSharp: 0.25, uWarp: 0, uShadow: new THREE.Vector3(), uHigh: new THREE.Vector3(), uTint: new THREE.Vector3(1, 1, 1), uFlash: new THREE.Vector3(), uFadeC: new THREE.Vector3(), uHurtC: new THREE.Vector3(0.7, 0, 0.05), uHurt: 0, uRadC: new THREE.Vector2(0.5, 0.5) }));
    this.levels = 5; this.samples = 4; this.rts = null; this.scale = 1; this.reset();
  }
  reset() { this.p = { bloom: 0.55, threshold: 1, exposure: 1, contrast: 0.3, sat: 1.12, vig: 0.24, grain: 0.022, ab: 0, tilt: 0, tiltC: 0.5, tiltR: 0.42, radial: 0, radC: [0.5, 0.5], rays: 0, sun: null, sharp: 0.22, warp: 0, shadow: [0.0, 0.0, 0.02], high: [0, 0, 0], tint: [1, 1, 1], fade: 0, fadeC: [0, 0, 0], gray: 0, hurt: 0, hurtC: [0.75, 0, 0.08] }; this.flash = [0, 0, 0]; }
  // Destello de pantalla que se apaga solo
  burst(v = 0.5, c = [1, 0.95, 0.85]) { for (let i = 0; i < 3; i++) this.flash[i] = Math.max(this.flash[i], v * c[i]); }
  decay(dt) { for (let i = 0; i < 3; i++) this.flash[i] = Math.max(0, this.flash[i] - dt * (0.5 + this.flash[i] * 2.4)); }
  setSize(w, h) { // en pixeles de salida
    w = Math.max(2, Math.round(w)); h = Math.max(2, Math.round(h)); if (this.w === w && this.h === h && this.rts) return; this.w = w; this.h = h; this.disposeRT();
    const f = { type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, stencilBuffer: false, generateMipmaps: false };
    this.main = new THREE.WebGLRenderTarget(w, h, { ...f, depthBuffer: true, samples: this.samples }); this.rts = [];
    let a = w, b = h; for (let i = 0; i < this.levels; i++) { a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); this.rts.push({ d: new THREE.WebGLRenderTarget(a, b, f), u: new THREE.WebGLRenderTarget(a, b, f), w: a, h: b }); }
    this.ray = new THREE.WebGLRenderTarget(Math.max(2, w >> 2), Math.max(2, h >> 2), f); this.blur = [0, 1, 2].map((i) => new THREE.WebGLRenderTarget(Math.max(2, w >> (i + 1)), Math.max(2, h >> (i + 1)), f)); this.blurU = [0, 1].map((i) => new THREE.WebGLRenderTarget(Math.max(2, w >> (i + 1)), Math.max(2, h >> (i + 1)), f));
  }
  disposeRT() { this.main?.dispose(); this.rts?.forEach((r) => { r.d.dispose(); r.u.dispose(); }); this.ray?.dispose(); this.blur?.forEach((r) => r.dispose()); this.blurU?.forEach((r) => r.dispose()); this.rts = null; }
  _pass(m, target) { this.quad.material = m; this.r.setRenderTarget(target); this.r.render(this.scene, this.cam); }
  render(scene, camera, time) {
    const r = this.r, p = this.p, D = this.mDown.uniforms, U = this.mUp.uniforms, F = this.mFinal.uniforms;
    r.setRenderTarget(this.main); r.clear(); r.render(scene, camera); if (this.over) { r.autoClearColor = false; r.clearDepth(); r.render(this.over.scene, this.over.camera); r.autoClearColor = true; }
    const auto = r.autoClear; r.autoClear = false;
    D.th.value = p.threshold; let src = this.main.texture, sw = this.w, sh = this.h;
    for (let i = 0; i < this.rts.length; i++) { const t = this.rts[i]; D.t.value = src; D.px.value.set(1 / sw, 1 / sh); D.first.value = i === 0 ? 1 : 0; this._pass(this.mDown, t.d); src = t.d.texture; sw = t.w; sh = t.h; }
    let up = this.rts[this.rts.length - 1].d.texture; for (let i = this.rts.length - 2; i >= 0; i--) { const t = this.rts[i], q = this.rts[i + 1]; U.t.value = up; U.b.value = t.d.texture; U.px.value.set(1 / q.w, 1 / q.h); U.r.value = 1; U.mixv.value = 0.9; this._pass(this.mUp, t.u); up = t.u.texture; }
    F.tRays.value = this.black; if (p.rays > 0.01 && p.sun) { const R = this.mRays.uniforms; R.t.value = this.rts[1].d.texture; R.sun.value.set(p.sun[0], p.sun[1]); R.k.value = 1; this._pass(this.mRays, this.ray); F.tRays.value = this.ray.texture; }
    if (p.tilt > 0.01) { D.first.value = 0; src = this.main.texture; sw = this.w; sh = this.h; for (let i = 0; i < 3; i++) { D.t.value = src; D.px.value.set(1.2 / sw, 1.2 / sh); this._pass(this.mDown, this.blur[i]); src = this.blur[i].texture; sw = this.blur[i].width; sh = this.blur[i].height; } U.mixv.value = 1; let q = this.blur[2]; for (let i = 1; i >= 0; i--) { U.t.value = q.texture; U.b.value = this.black; U.px.value.set(1 / q.width, 1 / q.height); this._pass(this.mUp, this.blurU[i]); q = this.blurU[i]; } F.tBlur.value = q.texture; }
    F.tScene.value = this.main.texture; F.tBloom.value = up; F.px.value.set(1 / this.w, 1 / this.h); F.uBloom.value = p.bloom * 0.32; F.uExp.value = p.exposure; F.uCon.value = p.contrast; F.uSat.value = p.sat; F.uVig.value = p.vig; F.uGrain.value = p.grain; F.uAb.value = p.ab; F.uTilt.value = p.tilt; F.uTiltC.value = p.tiltC; F.uTiltR.value = p.tiltR; F.uRad.value = p.radial; F.uRadC.value.set(...p.radC); F.uTime.value = time % 100; F.uFade.value = p.fade; F.uFadeC.value.set(...p.fadeC); F.uGrayAll.value = p.gray; F.uRaysK.value = p.rays; F.uSharp.value = p.sharp; F.uWarp.value = p.warp; F.uShadow.value.set(...p.shadow); F.uHigh.value.set(...p.high); F.uTint.value.set(...p.tint); F.uFlash.value.set(...this.flash); F.uHurt.value = p.hurt; F.uHurtC.value.set(...p.hurtC);
    this._pass(this.mFinal, null); r.autoClear = auto;
  }
  // Posición del sol en pantalla para los rayos de luz.
  setSun(dir, camera) { const v = (this._v ||= new THREE.Vector3()).copy(dir).multiplyScalar(500).add(camera.position).project(camera); const on = v.z < 1 && Math.abs(v.x) < 1.6 && Math.abs(v.y) < 1.6; this.p.sun = on ? [v.x * 0.5 + 0.5, v.y * 0.5 + 0.5] : null; return on ? clamp(1.6 - Math.max(Math.abs(v.x), Math.abs(v.y))) : 0; }
}
