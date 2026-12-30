// Pintura de alebrije: patrones hechos a mano (puntos, grecas, escamas, rosetas…) calculados en la GPU.
import * as THREE from 'three';

export const PAT = { liso: 0, puntos: 1, zigzag: 2, escamas: 3, rayas: 4, rosetas: 5, greca: 6, petalos: 7, espiral: 8, mezcla: 9, plumas: 10, ondas: 11, ventanas: 12, ojo: 13, adoquin: 14 };

export const NOISE_GLSL = /* glsl */`
float hash13(vec3 p){ p = fract(p*.1031); p += dot(p, p.zyx+31.32); return fract((p.x+p.y)*p.z); }
float hash12(vec2 p){ vec3 q = fract(vec3(p.xyx)*.1031); q += dot(q, q.yzx+33.33); return fract((q.x+q.y)*q.z); }
vec2 hash22(vec2 p){ vec3 q = fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); q += dot(q, q.yzx+33.33); return fract((q.xx+q.yz)*q.zy); }
float vnoise3(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(mix(hash13(i),hash13(i+vec3(1,0,0)),f.x),mix(hash13(i+vec3(0,1,0)),hash13(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(hash13(i+vec3(0,0,1)),hash13(i+vec3(1,0,1)),f.x),mix(hash13(i+vec3(0,1,1)),hash13(i+vec3(1,1,1)),f.x),f.y),f.z); }
float vnoise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hash12(i),hash12(i+vec2(1,0)),f.x),mix(hash12(i+vec2(0,1)),hash12(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<4;i++){ s+=a*vnoise(p); p=p*2.03+vec2(17.3,9.1); a*=.5; } return s; }
`;

const PATTERN_GLSL = /* glsl */`
uniform vec4 uZa[NZ]; uniform vec3 uZb[NZ]; uniform vec3 uZc[NZ]; uniform vec3 uZd[NZ]; uniform vec3 uZe[NZ]; uniform vec4 uZf[NZ]; uniform vec4 uZg[NZ];
uniform vec3 uEdge; uniform float uGlow; uniform vec3 uRim; uniform float uRimP; uniform float uFlash; uniform vec3 uFlashC; uniform float uTime; uniform float uGray; uniform float uAsh; uniform float uEw;
varying vec3 vLoc; varying vec3 vZea; varying vec3 vRest;
const uint GRECA[8] = uint[8](255u,129u,189u,165u,181u,133u,253u,1u);
float ln(float d, float w, float aa){ return 1.-smoothstep(w-aa, w+aa, d); }
// Regresa: x = tinta 1, y = tinta 2, z = brillo, w = sombra del trazo
vec4 pattern(int pat, vec3 L, float repU, float repV, float mode, float len, out float S){
  bool polar = mode>.5 && mode<1.5, plano = mode>1.5;
  float r = plano ? L.y/6.2831853 : length(L.xy); vec2 c = L.xy/max(length(L.xy),1e-4);
  float a = plano ? L.x : atan(c.x, c.y)/6.2831853;
  float fa = plano ? fwidth(L.x) : length(vec2(length(dFdx(c)), length(dFdy(c))))/6.2831853;
  float s = polar ? acos(clamp(L.z/max(length(L),1e-4),-1.,1.))/3.14159265 : L.z;
  S = s;
  float U = a*repU, V = s*repV, fu = clamp(fa*repU,.001,1.), fv = clamp(fwidth(V),.001,1.);
  float w = 6.2831853*r/max(repU,1.), h = polar ? length(L)*3.14159265/repV : len/repV; float mn = min(w,h);
  float aa = max(fu,fv);
  float fadeA = 1.-smoothstep(.35,.8,aa);
  vec4 o = vec4(0.);
  if(pat==1){ float row=floor(V); vec2 q = vec2(fract(U+.5*mod(row,2.))-.5, fract(V)-.5)*vec2(w,h)/mn; float d=length(q), e=aa*1.2;
    o.x = ln(d,.26,e); o.y = ln(abs(d-.39),.045,e); o.z=o.x; }
  else if(pat==2){ float z=abs(fract(U)-.5)*2.; float v=fract(V+z*.5); o.x = ln(abs(v-.5),.17,aa); o.y = ln(abs(abs(v-.5)-.29),.045,aa); vec2 q=vec2((fract(U)-.5)*w,(fract(V+.5)-.5)*h)/mn; o.z=o.y; }
  else if(pat==3){ float v=V, row=floor(v); float bd=9., bs=0.; for(int i=0;i<2;i++){ float rw=row-float(i); vec2 q=vec2(fract(U+.5*mod(rw,2.))-.5, v-rw-.35); q.x*=1.; float d=length(q*vec2(1.05,.92)); if(d<.78 && float(i)<bs+1.5){ if(bd>8.){ bd=d; bs=float(i);} } }
    float e=aa*1.1; o.x = smoothstep(.1,.75,bd)*.75*step(bd,8.); o.y = ln(abs(bd-.66),.07,e); o.z=o.y*.6; }
  else if(pat==4){ float n=vnoise(vec2(a*14.,V*.7))+.5*vnoise(vec2(-a*22.,V*1.7+9.)); float v=abs(fract(V+n*.55)-.5)*2.; float th=.42+.2*sin(a*6.2831853*2.); o.x=smoothstep(th+aa,th-aa,v); o.y=ln(abs(v-th-.12),.035,aa); o.z=o.y; }
  else if(pat==5){ float row=floor(V); vec2 id=vec2(floor(U+.5*mod(row,2.)),row); id.x=mod(id.x,repU); vec2 q=vec2(fract(U+.5*mod(row,2.))-.5,fract(V)-.5)*vec2(w,h)/mn; vec2 j=hash22(id+3.1)-.5; q-=j*.14; float d=length(q), an=atan(q.y,q.x); float gap=smoothstep(-.35,.1,sin(an*3.+j.x*20.)); float e=aa*1.2; o.x=ln(abs(d-.3),.085,e)*gap; o.y=ln(d,.17,e); o.z=o.y*.7; }
  else if(pat==6){ float bi=floor(V); float bv=fract(V); vec2 g=vec2(fract(U)*8., bv*8.); if(mod(bi,2.)>.5) g.x=8.-g.x; ivec2 q=ivec2(clamp(g,0.,7.)); float b=float((GRECA[7-q.y]>>uint(q.x))&1u); o.x=b*fadeA; o.y=ln(min(bv,1.-bv),.03,fv); o.z=o.y; }
  else if(pat==7){ float ring=floor(V), v=fract(V); float uu=fract(U+.5*mod(ring,2.))-.5; float pt=sqrt(max(0.,1.-pow(abs(uu)*2.,2.4)))*.86; float e=aa*1.3; o.x=smoothstep(pt+e,pt-e,v)*.85; o.y=ln(abs(v-pt),.05,e)+ln(length(vec2(uu*w,(v-.45)*h)/mn),.12,e); o.z=o.y; }
  else if(pat==8){ float row=floor(V); vec2 q=vec2(fract(U+.5*mod(row,2.))-.5,fract(V)-.5)*vec2(w,h)/mn; float d=length(q), an=atan(q.y,q.x)/6.2831853; float sp=abs(fract(d*4.6-an+uTime*.0)-.5); float e=aa*2.2; float m=ln(d,.44,e); o.x=ln(sp,.2,e*1.2)*m; o.y=ln(abs(d-.46),.035,e); o.z=o.x*.6; }
  else if(pat==9){ float bi=mod(floor(V),4.), v=fract(V); float e=aa*1.2; if(bi<.5){ vec2 q=vec2(fract(U*1.)-.5,v-.5)*vec2(w,h)/mn; float d=length(q); o.y=ln(d,.27,e); o.x=ln(abs(d-.4),.05,e); }
    else if(bi<1.5){ float z=abs(fract(U)-.5)*2.; float t=smoothstep(-e,e,(z*.8+.1)-v); o.x=t; o.y=ln(abs(z*.8+.1-v),.05,e); }
    else if(bi<2.5){ o.y=ln(abs(v-.5),.11,fv); o.x=ln(abs(abs(v-.5)-.3),.06,fv); vec2 q=vec2(fract(U*2.)-.5,(v-.5)*h/w*2.); o.x=max(o.x,0.); }
    else { float uu=fract(U)-.5; float pt=sqrt(max(0.,1.-4.*uu*uu))*.8; o.x=ln(abs(v-pt),.07,e); o.y=ln(length(vec2(uu*w,(v-.28)*h)/mn),.13,e); }
    float eg=min(v,1.-v); o.y=max(o.y,ln(eg,.035,fv)); o.z=o.y; }
  else if(pat==10){ float row=floor(V), v=fract(V); float uu=fract(U+.5*mod(row,2.))-.5; float e=aa*1.2; float cap=.95-3.2*uu*uu; o.x=smoothstep(.2,.95,v)*smoothstep(cap+e,cap-e,v)*.9; o.y=ln(abs(v-cap),.05,e)+ln(abs(uu),.03,fu)*step(v,cap); o.y+=ln(abs(fract((v+abs(uu)*1.4)*5.)-.5),.12,e*5.)*.35*step(v,cap); o.z=ln(abs(v-cap),.05,e); }
  else if(pat==11){ float v=fract(V+.22*sin(U*6.2831853)); o.x=ln(abs(v-.5),.2,aa); o.y=ln(abs(abs(v-.5)-.34),.05,aa); o.z=o.y; }
  else if(pat==12){ vec2 q=abs(vec2(fract(U),fract(V))-.5); vec2 e=vec2(fu,fv)*.8; vec2 g2=smoothstep(vec2(.27,.30)+e,vec2(.27,.30)-e,q), f2=smoothstep(vec2(.35,.38)+e,vec2(.35,.38)-e,q); float g=g2.x*g2.y, f=f2.x*f2.y, hs=hash12(floor(vec2(U,V))+floor(len*7.+r*31.)); float lit=step(.6,hs); o.x=g*(1.-lit); o.y=max(f-g,g*lit); o.z=g*lit; return clamp(o,0.,1.); }
  else if(pat==13){ vec3 e=normalize(L); float d=length(e.xy), w1=fwidth(d)+.01; float hl=1.-smoothstep(.13-w1,.13+w1,length(e.xy-vec2(-.17,.2))); o.x=(1.-smoothstep(.40-w1,.40+w1,d))*(1.-hl); o.y=(1.-smoothstep(.56-w1,.56+w1,d))*smoothstep(.40-w1,.40+w1,d); o.z=hl*.5; return clamp(o,0.,1.); }
  else if(pat==14){ float row=floor(V); vec2 q=abs(vec2(fract(U+.5*mod(row,2.)),fract(V))-.5); vec2 e=vec2(fu,fv); o.x=1.-smoothstep(.44-e.x,.44+e.x,q.x)*1.; o.x*=smoothstep(.42+e.y,.42-e.y,q.y); o.x*=.5+.5*hash12(vec2(floor(U+.5*mod(row,2.)),row)); }
  o.xyz*=mix(.35,1.,fadeA);
  return clamp(o,0.,1.);
}
vec3 woodCol(vec3 p){ float n=vnoise3(p*vec3(7.,2.2,7.)); float g=fract(n*5.+p.y*1.2); float l=smoothstep(.0,.35,g)*smoothstep(1.,.55,g); float f=vnoise3(p*vec3(60.,9.,60.)); vec3 c=mix(vec3(.50,.30,.15),vec3(.82,.60,.36),.45+.55*l); return c*(.86+.2*f); }
`;

let _shared = null;
export function paintShared() { return (_shared ||= { uTime: { value: 0 }, uRim: { value: new THREE.Color(0.5, 0.6, 1) }, uGlowAll: { value: 1 } }); }

const col = (c) => new THREE.Color(c);

// zones: lista de zonas del modelo con su pintura {pat,u,v,glow,base,base2,c1,c2,polar,rough}
export function paintMaterial(zones, o = {}) {
  const NZ = zones.length;
  const u = {
    uZa: { value: [] }, uZb: { value: [] }, uZc: { value: [] }, uZd: { value: [] }, uZe: { value: [] }, uZf: { value: [] }, uZg: { value: [] },
    uEdge: { value: col(o.edge ?? '#1a0f2e') }, uGlow: { value: o.glow ?? 0.35 }, uRim: { value: col(o.rim ?? '#7aa2ff') }, uRimP: { value: o.rimPower ?? 2.6 },
    uFlash: { value: 0 }, uFlashC: { value: new THREE.Vector3(1, 1, 1) }, uTime: { value: 0 }, uGray: { value: 0 }, uAsh: { value: o.ash ?? 0 }, uEw: { value: o.edgeW ?? 0.0075 },
  };
  for (const z of zones) {
    const p = z.paint || {};
    u.uZa.value.push(new THREE.Vector4(PAT[p.pat] ?? 0, p.u ?? 8, p.v ?? 6, p.glow ?? 0));
    u.uZb.value.push(col(p.base ?? '#ff4fa3')); u.uZc.value.push(col(p.base2 ?? p.base ?? '#ff4fa3')); u.uZd.value.push(col(p.c1 ?? '#ffe14d')); u.uZe.value.push(col(p.c2 ?? '#ffffff'));
    u.uZg.value.push(new THREE.Vector4(z.clear ?? -1, 0, 0, 0));
    u.uZf.value.push(new THREE.Vector4(z.plano ? 2 : z.polar ? 1 : 0, p.paint ?? 1, p.rough ?? 0.42, z.len || 1));
  }
  const Mat = o.lacquer ? THREE.MeshPhysicalMaterial : THREE.MeshStandardMaterial;
  const m = new Mat({ color: 0xffffff, roughness: 0.45, metalness: 0, envMapIntensity: o.env ?? 0.9, ...(o.lacquer ? { clearcoat: o.lacquer, clearcoatRoughness: 0.22 } : {}), ...(o.mat || {}) });
  m.userData.u = u;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute vec3 aLoc; attribute vec3 aZea; varying vec3 vLoc; varying vec3 vZea; varying vec3 vRest;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvLoc=aLoc; vZea=aZea; vRest=position;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n#define NZ ${NZ}\n${NOISE_GLSL}\n${PATTERN_GLSL}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        int zi = int(vZea.x+.5); vec4 za=uZa[zi], zf=uZf[zi], zf2=uZg[zi]; float S; vec4 pt = pattern(int(za.x+.5), vLoc, za.y, za.z, zf.x, zf.w, S); pt *= smoothstep(zf2.x-.04, zf2.x+.04, S);
        float br = vnoise3(vRest*vec3(38.,16.,38.))*.5+vnoise3(vRest*11.)*.5;
        vec3 pc = mix(uZb[zi], uZc[zi], smoothstep(.05,.95,S)); pc *= .90+.2*br;
        pc = mix(pc, uZd[zi], pt.x); pc = mix(pc, uZe[zi], pt.y);
        float pxs = .5*(length(dFdx(vRest))+length(dFdy(vRest))); float ed = abs(vZea.y); float el = 1.-smoothstep(uEw-pxs*.6,uEw+pxs*.8,ed); float el2 = ln(abs(ed-uEw*2.7),uEw*.5,pxs*.9);
        pc = mix(pc, uZe[zi], el2*.85); pc = mix(pc, uEdge, el);
        float glowM = max(pt.z, el2*.8)*(1.-el);
        float wp = zf.y; float wn = vnoise3(vRest*9.)*.7+vnoise3(vRest*27.)*.3; float pm = smoothstep(wn-.04, wn+.04, wp*1.2-.1);
        vec3 wd = woodCol(vRest); if(uAsh>.001){ vec3 as=mix(vec3(.040,.034,.060),vec3(.135,.12,.175),S)*(.8+.4*br); as=mix(as,vec3(.42,.39,.50),pt.x*.75); as=mix(as,vec3(.74,.71,.80),pt.y*.8); as=mix(as,vec3(.80,.78,.86),el2*.6); as=mix(as,vec3(.008,.006,.014),el); wd=mix(wd,as,uAsh); } float wipe = (1.-smoothstep(.0,.09,abs(wn-(wp*1.2-.1))))*step(.001,wp)*step(wp,.999);
        diffuseColor.rgb = mix(wd, pc, pm); glowM *= pm;
        #ifdef USE_COLOR
        { float hh=vColor.x*6.2831853, cs=cos(hh), sn=sin(hh); const vec3 k3=vec3(.57735); vec3 v0=diffuseColor.rgb; v0=max(v0*cs+cross(k3,v0)*sn+k3*dot(k3,v0)*(1.-cs),0.); diffuseColor.rgb=mix(vec3(dot(v0,vec3(.33))),v0,vColor.y)*vColor.z; }
        #endif
        { float gg = dot(diffuseColor.rgb, vec3(.3,.55,.15)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(gg*.8+.12)*vec3(.96,.97,1.05), uGray); glowM *= 1.-uGray; }`)
      .replace('#include <roughnessmap_fragment>', `float roughnessFactor = mix(.78, zf.z + br*.12, pm);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        totalEmissiveRadiance += uZe[zi]*glowM*(uGlow+za.w) + pc*za.w*.25*pm + wipe*uZe[zi]*mix(3.,1.1,uAsh);`)
      .replace('#include <aomap_fragment>', `float vao = vZea.z; reflectedLight.indirectDiffuse *= vao; reflectedLight.indirectSpecular *= vao*vao; reflectedLight.directDiffuse *= .45+.55*vao;`)
      .replace('#include <opaque_fragment>', `float fr = pow(1.-saturate(dot(normal, normalize(vViewPosition))), uRimP); outgoingLight += uRim*fr*(.55+.45*normal.y)*(.35+.65*vao); outgoingLight = mix(outgoingLight, uFlashC*(.8+.5*fr), uFlash*.8);\n#include <opaque_fragment>`);
    m.userData.shader = s;
  };
  m.customProgramCacheKey = () => `paint${NZ}${o.lacquer ? 'L' : ''}`;
  return m;
}

// Ojos: una sola malla con los dos ojos. Parpadean, miran y cambian de humor.
export function eyeMaterial(o = {}) {
  const u = {
    uIris: { value: col(o.iris ?? '#2bd4c8') }, uIris2: { value: col(o.iris2 ?? '#0b5c8a') }, uLid: { value: col(o.lid ?? '#7a2fd0') }, uSclera: { value: col(o.sclera ?? '#ffffff') },
    uE: { value: new THREE.Vector4(o.size ?? 0.7, o.pupil ?? 0.36, o.slit ?? 0, o.glow ?? 0) }, uLook: { value: new THREE.Vector2() }, uLidP: { value: new THREE.Vector4(0, 0, 0, 0) }, uFlash: { value: 0 }, uGray: { value: 0 },
  };
  const m = new THREE.MeshPhysicalMaterial({ roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 1.2 });
  m.userData.u = u;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aEye; varying vec3 vEye;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvEye=aEye;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vEye; uniform vec3 uIris,uIris2,uLid,uSclera; uniform vec4 uE,uLidP; uniform vec2 uLook; uniform float uFlash,uGray; float eGlow; float lidM;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      vec2 p=vEye.xy; float sd=vEye.z; float aw=fwidth(p.y)*1.2+.004;
      vec3 ec=mix(uSclera,uSclera*vec3(.66,.70,.84),smoothstep(.45,1.05,length(p-vec2(0.,-.15))));
      vec2 q=p-uLook*.38; float r=length(q); float R=uE.x;
      float an=atan(q.y,q.x); float st=.5+.5*sin(an*22.+sin(an*7.)*2.);
      vec3 ic=mix(uIris2,uIris,smoothstep(.55,-.75,q.y/R)); ic*=.82+.3*st*smoothstep(uE.y,R,r); ic=mix(ic,uIris2*.25,smoothstep(R*.80,R*.98,r));
      ec=mix(ec,ic,1.-smoothstep(R-aw,R+aw,r));
      float pr=mix(r,length(q*vec2(2.7,.82)),uE.z); ec=mix(ec,vec3(.012,.008,.02),1.-smoothstep(uE.y-aw,uE.y+aw,pr));
      eGlow=(1.-smoothstep(R*.6,R,r))*smoothstep(uE.y,uE.y+.1,pr)*uE.w;
      float h1=1.-smoothstep(.16-aw,.16+aw,length(p-uLook*.25-vec2(-.2,.30))); float h2=1.-smoothstep(.08-aw,.08+aw,length(p-uLook*.3-vec2(.22,-.22)));
      ec=mix(ec,vec3(1.),max(h1,h2*.8));
      float up=mix(1.25,-1.05,uLidP.x)-uLidP.z*p.x*sd*-1.-.28*p.x*p.x*(1.-uLidP.x); float lo=mix(-1.35,.55,uLidP.y)+.45*p.x*p.x*-1.;
      float ld=max(smoothstep(up-aw,up+aw,p.y), smoothstep(lo+aw,lo-aw,p.y)); lidM=ld;
      float edge=1.-smoothstep(.0,.07+aw,abs(p.y-up)); 
      ec=mix(ec*(1.-.35*smoothstep(.45,.0,up-p.y)),uLid*(.8+.3*p.y),ld); ec=mix(ec,uLid*.12,edge*step(uLidP.x+abs(uLidP.z)*.5,.98)*.9);
      diffuseColor.rgb=mix(ec,vec3(dot(ec,vec3(.33))),uGray); eGlow*=(1.-ld)*(1.-uGray);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(.12,.5,lidM);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance+=uIris*eGlow+max(h1,h2*.7)*(1.-ld)*.6;')
      .replace('#include <opaque_fragment>', 'outgoingLight=mix(outgoingLight,vec3(1.),uFlash);\n#include <opaque_fragment>');
  };
  m.customProgramCacheKey = () => 'eye';
  return m;
}

// Boca pintada: sonrisa, enojo, hablar. Se pega a la cabeza siguiendo su forma.
export function mouthMaterial(o = {}) {
  const u = { uM: { value: new THREE.Vector4(0, 0.5, o.w ?? 0.16, o.teeth ?? 0) }, uInk: { value: col(o.ink ?? '#2a0f22') }, uTongue: { value: col(o.tongue ?? '#ff6f8f') } };
  const m = new THREE.MeshStandardMaterial({ roughness: 0.5, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, transparent: true });
  m.userData.u = u;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vM;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvM=uv*2.-1.;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vM; uniform vec4 uM; uniform vec3 uInk,uTongue;')
      .replace('#include <color_fragment>', `#include <color_fragment>
      float x=vM.x, y=vM.y, aw=fwidth(y)*1.3+.004; float sm=uM.y, op=uM.x; float e=1.-smoothstep(.72,.86,abs(x));
      float up=sm*(x*x-.5)*.9; float lo=up-op*1.25*sqrt(max(0.,1.-x*x*1.55)); float th=uM.z*(1.-.45*abs(x));
      float inn=smoothstep(up+aw,up-aw,y)*smoothstep(lo-aw,lo+aw,y)*step(abs(x),.803);
      float l=1.-smoothstep(th-aw,th+aw,abs(y-up)); float l2=(1.-smoothstep(th*.7-aw,th*.7+aw,abs(y-lo)))*step(.02,op)*step(abs(x),.8);
      float a=max(max(l*e,l2),inn); if(a<.02) discard;
      vec3 mc=mix(uInk*.6,uTongue,smoothstep(.05,-.05,y-lo-op*.45+x*x*.35)*step(.05,op)); float tt=smoothstep(up-.16-op*.12-aw,up-.16-op*.12+aw,y)*uM.w; mc=mix(mc,vec3(.98,.96,.9),tt*inn);
      diffuseColor.rgb=mix(uInk,mc,inn*(1.-l*.9)*(1.-l2)); diffuseColor.a=a;`);
  };
  m.customProgramCacheKey = () => 'mouth';
  return m;
}
