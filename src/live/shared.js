import { LinearSRGBColorSpace, SRGBColorSpace, TextureLoader } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { file } from '../files.js';

const loader = new TextureLoader();
/** a downloaded picture as a texture, already decoded so the first frame does not have to */
export const picture = async (n) => {
  const u = URL.createObjectURL(await file(n));
  try { const t = await loader.loadAsync(u); await t.image.decode().catch(() => {}); return t; } finally { URL.revokeObjectURL(u); }
};
export const model = async (n) => new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(await (await file(n)).arrayBuffer(), '');
export const texture = async (n, srgb = true) => {
  const t = await picture(n);
  t.flipY = false; t.colorSpace = srgb ? SRGBColorSpace : LinearSRGBColorSpace; t.anisotropy = 8;
  return t;
};
export const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

export const CAUSTIC = `
float caustic(vec2 p, float t){
  p = mod(p * .62, 6.28318) - 250.; vec2 i = p; float c = 1.; t = t * .42 + 23.;
  for (int n = 0; n < 4; n++) { float a = t * (1. - 3.5 / float(n + 1));
    i = p + vec2(cos(a - i.x) + sin(a + i.y), sin(a - i.y) + cos(a + i.x));
    c += 1. / length(vec2(p.x / (sin(i.x + a) / .005), p.y / (cos(i.y + a) / .005))); }
  c = 1.17 - pow(c / 4., 1.4); return clamp(pow(abs(c), 8.), 0., 1.4);
}`;

// The colour water adds with distance. The Blender plates are fogged with exactly the same numbers.
export const FOG = `
uniform vec3 uFogK, uFogA, uFogB; uniform float uFogY, uSurf;
vec3 fogged(vec3 c, vec3 w){ float d = distance(w, cameraPosition);
  if (cameraPosition.y > uSurf) d *= clamp((uSurf - w.y) / (cameraPosition.y - w.y), 0., 1.); // looking in from the air
  vec3 k = exp(-uFogK * d);
  vec3 r = normalize(w - cameraPosition); return c * k + mix(uFogB, uFogA, smoothstep(-.35, .45, r.y + uFogY)) * (1. - exp(-uFogK.g * d)); }`;

/** patch a standard material so it is lit like something under water */
export function water(m, uniforms, { fins = false, vertex, iris = 0, eyes = false } = {}) {
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms);
    let v = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vWp;\n${vertex?.head || ''}`)
      .replace('#include <project_vertex>', `#include <project_vertex>
vec4 wp4 = vec4(transformed, 1.);
#ifdef USE_INSTANCING
wp4 = instanceMatrix * wp4;
#endif
vWp = (modelMatrix * wp4).xyz;`);
    if (vertex) v = v.replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>\n${vertex.normal}`).replace('#include <begin_vertex>', `#include <begin_vertex>\n${vertex.position}`);
    s.vertexShader = v;
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vWp; uniform float uTime, uWater, uCauSize; uniform vec3 uSun; ${CAUSTIC} ${FOG}`)
      .replace('#include <opaque_fragment>', `
vec3 nW = inverseTransformDirection(normal, viewMatrix);
float up = clamp(dot(nW, uSun) * .8 + .2, 0., 1.);
float cs = caustic((vWp.xz - uSun.xz / uSun.y * vWp.y) * uCauSize, uTime);
outgoingLight *= 1. + uWater * up * (cs * 1.1 - .16);
${fins ? 'outgoingLight += diffuseColor.rgb * .20;' : 'outgoingLight += diffuseColor.rgb * vec3(.10,.065,.05) * (1. - up);'}
${iris ? `{ float bl = smoothstep(.12, .45, diffuseColor.b - diffuseColor.r); float fr = 1. - abs(dot(normalize(vViewPosition), normal));
  outgoingLight += bl * ${iris.toFixed(2)} * mix(vec3(.02,.42,.62), vec3(.16,.10,.75), fr) * (.35 + .5 * up); }` : ''}
if (uWater > 0.) outgoingLight = mix(outgoingLight, fogged(outgoingLight, vWp), .55); // the fish keep more of their colour than the background
#include <opaque_fragment>`);
    if (eyes) s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', eyes);
  };
  const key = `${fins}|${iris}|${!!eyes}|${vertex?.head || ''}`;
  m.customProgramCacheKey = () => key;
  return m;
}
