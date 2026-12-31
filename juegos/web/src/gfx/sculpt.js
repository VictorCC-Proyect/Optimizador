// Objetos esculpidos y pintados (árboles, piedras, casas, ollas…) con los mismos patrones de los alebrijes. Se pueden repetir cientos de veces.
import * as THREE from 'three';
import { SdfModel } from './sdf.js';
import { paintMaterial } from './paint.js';

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3(), _p = new THREE.Vector3();
// fn(m, Z): m = SdfModel; Z(nombre, {o,axis,len…}, pintura) cambia de zona de pintura.
export function sculpt(fn, o = {}) {
  const m = new SdfModel({ h: o.h ?? 0.05, ao: o.ao ?? 1.6 }); m.bone('r', null, [0, 0, 0]); const used = new Set(); const Z = (name, z = {}, paint = {}) => { if (!used.has(name)) { used.add(name); m.zone(name, { ...z, paint }); } m.on('r', name, z.k); return m; }; fn(m, Z); const g = m.geometry(); g.deleteAttribute('skinIndex'); g.deleteAttribute('skinWeight'); g.computeBoundingSphere(); g.computeBoundingBox();
  const mat = paintMaterial(m.zones, { edge: o.edge ?? '#1c0b38', edgeW: o.edgeW ?? (o.h ?? 0.05) * 0.42, rim: o.rim, glow: o.glow ?? 0.25, env: o.env, lacquer: o.lacquer ?? 0 }); if (o.wind || o.paintMap || o.fade) worldPatch(mat, o); return { geo: g, mat, zones: m.zones, tris: g.index.count / 3 };
}
// Agrega al material: viento, mapa de color del mundo (gris → pintado) y luz de atardecer.
export function worldPatch(mat, o = {}) {
  const prev = mat.onBeforeCompile, U = { uWind: { value: o.wind ?? 0 }, uWT: o.time ?? WT, ...(o.paintMap ? o.paintMap.uniforms : {}) }; mat.userData.w = U;
  mat.onBeforeCompile = (s, r) => {
    prev?.(s, r); Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nuniform float uWind; uniform float uWT; varying vec3 vWp;`).replace('#include <begin_vertex>', `#include <begin_vertex>
      { vec3 ip=vec3(0.); 
      #ifdef USE_INSTANCING
        ip=instanceMatrix[3].xyz;
      #endif
      if(uWind>0.){ float hh=max(0.,position.y); float k=uWind*hh*hh*.02; transformed.x+=k*sin(uWT*1.6+ip.x*.35+ip.z*.2+position.y*.6); transformed.z+=k*.7*cos(uWT*1.3+ip.z*.3+position.x*.4); } }`).replace('#include <project_vertex>', `#include <project_vertex>
      { vec4 w4=vec4(transformed,1.);
      #ifdef USE_INSTANCING
        w4=instanceMatrix*w4;
      #endif
      vWp=(modelMatrix*w4).xyz; }`);
    if (o.paintMap) s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vWp;\n${PM_GLSL}`).replace('#include <metalnessmap_fragment>', `float pmk=paintAt(vWp); { float gg=dot(diffuseColor.rgb,vec3(.3,.55,.15)); diffuseColor.rgb=mix(paperCol(gg,vWp),diffuseColor.rgb,pmk); }\n#include <metalnessmap_fragment>`).replace('#include <opaque_fragment>', `outgoingLight=mix(vec3(dot(outgoingLight,vec3(.3,.55,.15)))*vec3(1.02,1.,.97),outgoingLight,.25+.75*pmk);\n#include <opaque_fragment>`);
    else s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp;');
  };
  const k = mat.customProgramCacheKey?.() || ''; mat.customProgramCacheKey = () => `${k}w${o.paintMap ? 'P' : ''}`; return mat;
}
export const WT = { value: 0 }; // reloj del viento (compartido)
export const PM_GLSL = /* glsl */`uniform sampler2D uPM; uniform float uPMs; uniform float uPMall;
float pmHash(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float pmN(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(pmHash(i),pmHash(i+vec2(1,0)),f.x),mix(pmHash(i+vec2(0,1)),pmHash(i+vec2(1,1)),f.x),f.y); }
float paintAt(vec3 w){ float v=texture2D(uPM,w.xz*uPMs+.5).r; float n=pmN(w.xz*.9+w.y*.5)*.65+pmN(w.xz*3.1-w.y)*.35; return max(uPMall,smoothstep(n*.55+.12,n*.55+.3,v)); }
vec3 paperCol(float g,vec3 w){ float n=pmN(w.xz*.35)*.5+pmN(w.xz*1.7+w.y)*.5; return mix(vec3(.50,.44,.42),vec3(.96,.91,.83),clamp(.25+g*.85+n*.12,0.,1.)); }`;
// Repite un objeto: lista de {x,y,z,s,ry,rx,rz,sy}
export function scatter(sc, list, o = {}) {
  const n = list.length, im = new THREE.InstancedMesh(sc.geo, sc.mat, Math.max(1, n)); list.forEach((t, i) => im.setMatrixAt(i, mat4(t))); im.count = n; im.castShadow = o.cast ?? true; im.receiveShadow = o.receive ?? true; if (o.cull === false) im.frustumCulled = false; else if (n) im.computeBoundingSphere(); return im;
}
export const mat4 = (t) => { const s = t.s ?? 1; return _m.compose(_p.set(t.x || 0, t.y || 0, t.z || 0), t.q || _q.setFromEuler(_e.set(t.rx || 0, t.ry || 0, t.rz || 0, 'YXZ')), _s.set(s * (t.sx ?? 1), s * (t.sy ?? 1), s * (t.sz ?? 1))); };
export const single = (sc, o = {}) => { const m = new THREE.Mesh(sc.geo, sc.mat); m.castShadow = o.cast ?? true; m.receiveShadow = o.receive ?? true; return m; };
