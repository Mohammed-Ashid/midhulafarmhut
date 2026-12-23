// What every pixel does: the pictures of the walk, the living pond mixed in, wind and rain. The uniforms are filled in index.js.
import { CAUSTIC } from './shared.js';
import { WAVES } from './waves.js';
import { WARP } from './warp.js';
import { WIND, wind } from './wind.js';
import { PHONE } from '../files.js';

const TOOLS = `// the colour treatment Blender gave the pictures, so that what is mixed here looks the same
vec3 grade(vec3 l){ vec3 q = pow(clamp(l / 12., 0., 1.), vec3(.33333)) * 31.; float b = floor(q.b), f = q.b - b; vec2 u = vec2((q.r + .5) / 1024., (q.g + .5) / 32.); return mix(texture2D(tLut, u + vec2(b / 32., 0.)).rgb, texture2D(tLut, u + vec2(min(b + 1., 31.) / 32., 0.)).rgb, f); }
float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + 1.), f.x), f.y); }
vec2 patter(vec2 p, float t){ vec2 g = vec2(0.); for (int k = 0; k < 2; k++) { vec2 q = p * (1.5 + float(k) * .9) + float(k) * 7.3, i = floor(q); float h = hash(i), a = fract(t * (.75 + .5 * h) + h * 9.); vec2 c = i + .25 + .5 * vec2(hash(i + 3.1 + floor(t * (.75 + .5 * h) + h * 9.)), hash(i + 8.7 + floor(t * (.75 + .5 * h) + h * 9.))), d = q - c; float r = length(d) + .001; g += d / r * sin((r - a * .55) * 46.) * exp(-pow((r - a * .5) / .07, 2.)) * (1. - a); } return g; }
/** the joints between the dry steps are marked as water in the picture */
float dry(vec2 p){ return max(smoothstep(6.68, 6.76, p.y), smoothstep(2.5, 2.7, abs(p.x))); }
/** palm shade on the bed, moving: how much lighter or darker than in the picture */
float shade(vec2 u, vec2 p){
  float g = gust(p + uBlow.xy * 1.5); vec2 e = vec2(sin(uTime * .78 + p.x * .5), sin(uTime * .61 + p.x * .35 + 2.)) * (.0035 + .0085 * g) + vec2(-.6, .5) * .009 * g + vec2(sin(uTime * 1.9 + p.x * 1.7), sin(uTime * 2.3 + p.y * 1.9)) * .0012 * (.4 + g);
  const vec3 l = vec3(.3, .59, .11); return clamp((dot(textureLod(tUnder, u + e, 3.5).rgb, l) + .03) / (dot(textureLod(tUnder, u, 3.5).rgb, l) + .03), .6, 1.6);
}
/** down through the surface: the bed, the light playing on it, whatever swims there, and over it all the mirrored sky. scene linear in, picture out */
vec3 pondAt(vec2 p, vec2 us, vec2 uk, vec2 at, vec2 g, float gu, float ring, float dapple, vec2 low){
  vec2 wob = vec2(g.x, -g.y), bent = vec2(low.x, -low.y) * mix(1., smoothstep(5.4, 8.6, p.y), smoothstep(2.9, 2.4, abs(p.x))) * min(1.2, 5.2 / distance(uEye, vec3(p.x, uLevel, p.y))); vec3 bed = 1.10 * pow(texture2D(tUnder, us + bent * .060).rgb * dapple, vec3(2.2)) * uRange.x; float lit = smoothstep(.05, .32, dot(bed, vec3(.3, .59, .11)));
  bed *= 1. + lit * (caustic(p * 2.1 + g * 1.4, uTime) * (1.05 + .7 * gu) - .22) * (1. - .8 * uRain);
  vec4 f = texture2D(tFish, at + bent * vec2(1., -1.) * (.10 / (1. + 7. * length(low)))); vec3 w = bed * (1. - f.a) + f.rgb * vec3(1.02, .94, .90);
  vec2 v = uk + uLook * -.35 + wob * vec2(.17, .52); vec3 sky = pow(texture2D(tSky, v).rgb, vec3(2.2)); // rough water draws a reflection out, up and down
#ifndef LITE
  if (uBreeze > .5) { float l = .001 + .012 * gu; vec2 o = vec2(0., l); sky = .5 * sky + .25 * pow(texture2D(tSky, v + o).rgb, vec3(2.2)) + .25 * pow(texture2D(tSky, v - o * 1.3).rgb, vec3(2.2)); }
#endif
  if (uBreeze > .5) sky *= 1.12 - .42 * smoothstep(.25, .95, gu);
  w += sky * uRange.y * max(0., .80 + dot(g, vec2(-2.6, -4.6))) + vec3(1., .96, .86) * max(ring, 0.) * .16;
  return grade(max(w * (1. - .22 * max(-ring, 0.)), 0.));
}
/** a bit of lily leaf from the picture in its own light: brighter when it tips to the sun, and then the wax shines */
vec3 leafAt(sampler2D t, vec2 u, vec2 e, float tip){
#ifdef LITE
  vec3 l = texture2D(t, u).rgb;
#else
  vec3 l = .25 * (texture2D(t, u + e).rgb + texture2D(t, u - e).rgb + texture2D(t, u + vec2(e.x, -e.y)).rgb + texture2D(t, u + vec2(-e.x, e.y)).rgb);
#endif
  return l * (1. + 1.5 * tip) + vec3(.95, 1., .92) * max(tip, 0.) * smoothstep(.25, .6, dot(l, vec3(.3, .59, .11))) * .9;
}`;

/* look() in warp.js says where this pixel lies in the two nearest pictures; everything else happens here. EXTRA: the wind's own uniforms */
export const EXTRA = wind.uniforms;
export const WALK = `precision highp float;
${PHONE ? '#define LITE' : ''}
varying vec3 dir; varying vec2 scr;
uniform sampler2D tData, tFish, tAir, tUnder, tSky, tLut, tKid; uniform float uFish, uTime, uRain, uLevel, uGlass, uAir, uPond, uKidOn, uKidMix, uKidN, uKidZ, uFront; uniform vec3 uEye; uniform vec4 uDrops[10], uKidBox; uniform vec2 uLook, uRange, uKidA, uKidB;
${CAUSTIC}
${WAVES}
${WIND}
${WARP}
${TOOLS}
void main(){
  Seen s = look(scr, dir); vec3 d = normalize(dir), P = uEye + dir * s.z; vec2 g = vec2(0.), low = vec2(0.), sw = vec2(0.), ps = vec2(0.), ahead = normalize(d.xz + 1e-5), off = vec2(0.); float ring = 0., gu = 0., far = 1., wet = dot(s.wet, vec2(s.wa, s.wb));
  bool pond = d.y < -.015 && uEye.y > uLevel && (wet > .01 || uPond > .001);
  if (pond) { far = (uLevel - uEye.y) / d.y; ps = uEye.xz + d.xz * far; gu = gust(ps); vec4 r = ruffle(ps, uTime, gu); g = r.xy; low = r.zw;
    vec2 sl = waveSlope(ps) * 22., r2 = sl / (1. + 1.5 * length(sl)); sw = swirl(ps, uDrops, uTime); if (uRain > .01) r2 += patter(ps, uTime) * .30 * uRain * (1. - smoothstep(6., 15., far));
    ring = dot(r2, normalize(vec2(-.5, -.8))); g += r2 * .42; low += r2 * .42; off = vec2(dot(g, vec2(-ahead.y, ahead.x)), -dot(g, ahead) * .55) * .034 / (.55 + far * .16) * wet; }
  vec3 ca = ofA(s, off), cb = ofB(s, off); float paw = smoothstep(.25, .95, gu), lit = wet;
  { vec2 k = 1. + s.wet * (1. - uPond) * (-dot(low * 1.3 + g * .8, ahead) - .11 * paw); ca *= k.x; cb *= k.y; } // the gust on water that is only a picture
  if (uPond > .001) {
    bool here = distance(eA, uFrom) < 1e-3; // A is the resting picture of the pond itself, which can be taken apart
    vec3 G = pond && s.z > far * .97 ? uEye + d * far : P; vec2 ug = inPlate0(G); float dapple = shade(ug, G.xz), soft = pow(dapple, .45); vec2 m = s.wet; float bare = 0., seen = 1.; vec4 pad = vec4(0.); dapple = mix(1., dapple, inside(ug));
    if (pond) { seen = mix(smoothstep(.88, .95, s.z * length(dir) / far), 1., smoothstep(.97, 1., uPond)); if (here) { vec2 u0 = inPlate0(vec3(ps.x, uLevel, ps.y)); pad = padAt(ps, tData, m0, s0, uFrom.xz, uLevel + .006 - uFrom.y, bare); m.x = max(texture2D(tData, u0).g * dry(ps), bare) * seen * inside(u0); }
      if (max(m.x, m.y) > .01) { vec3 b = uEye + d * (uLevel - .45 - uEye.y) / d.y, z = vec3(sw.x, 0., sw.y); vec2 us = inPlate0(b + z), u1 = inPlate0(b), ds = (us - u1) * vec2(dFdx(scr.x) / dFdx(u1.x), dFdy(scr.y) / dFdy(u1.y)), uk = inPlate0(uFrom + d * 50.);
        vec3 w = pondAt(ps + sw, us, uk, scr + ds, g, gu, ring, dapple, low); vec2 k = m * uPond * inside(us) * inside(uk); ca = mix(ca, w, k.x); cb = mix(cb, w, k.y); lit = max(wet, dot(m, vec2(s.wa, s.wb))); } }
    if (here) { ca *= mix(1., soft, (1. - m.x) * uPond * inside(ug));
      if (pad.w > .01) { vec2 up = inPlate0(vec3(pad.x, uLevel + .006, pad.y)); ca = mix(ca, leafAt(tA, up, vec2(dFdx(scr.x), dFdy(scr.y)) * .3, pad.z) * soft, pad.w * uPond * seen); lit *= 1. - pad.w; }
      if (uKidOn > .001) { vec2 q = (inPlate0(uEye + dir * uKidZ) - uKidBox.xy) / (uKidBox.zw - uKidBox.xy); if (q.x > 0. && q.x < 1. && q.y > 0. && q.y < 1.) { q = clamp(q, .004, .996); vec4 k = mix(texture2D(tKid, (uKidA + q) / uKidN), texture2D(tKid, (uKidB + q) / uKidN), uKidMix); ca = ca * (1. - k.a * uKidOn) + k.rgb * uKidOn; } } }
  }
  vec3 c = ca * s.wa + cb * s.wb;
  if (uAir > .001) { vec4 f = texture2D(tAir, scr); if (f.a > .003) c = mix(c, grade(f.rgb / f.a * .80), f.a * uAir); }
  float lum = dot(c, vec3(.3, .59, .11)), over = uFish * (1. - uPond) * (1. - (1. - uGlass) * smoothstep(uFront, uFront + .15, P.z)); // what stands nearer than the shelf hides the fish in the bowls
  if (over > .001) { vec4 f = texture2D(tFish, scr + (low + g * .15) * vec2(.05, .028) / (.55 + far * .16) * wet); if (f.a > .003) { vec3 fc = pow(clamp(f.rgb / f.a, 0., 1.), vec3(.4545)); float veil = mix(1., wet * (1. - .62 * smoothstep(.55, .90, lum)) * (1. - .7 * pow(1. - abs(d.y), 2.)), uGlass); c = mix(c, fc, f.a * veil * over * mix(.93, .90, uGlass)); } }
  c += vec3(1., .97, .88) * (max(ring, 0.) * .34 - max(-ring, 0.) * .12) * lit;
  if (uRain > .001) { float l = dot(c, vec3(.3, .59, .11)); c = mix(c, mix(vec3(l), c, .72) * vec3(.70, .79, .84), uRain); vec2 q = scr * vec2(sA.y, 1.); float s = 0.;
    for (int i = 0; i < 3; i++) { float z = 1. + float(i) * .8; vec2 p = vec2(q.x * 34. * z + q.y * 2.4 * z, q.y * 2.1 * z + uTime * (3.4 + float(i) * .5)); vec2 n = floor(p); float h = hash(n + float(i) * 17.); vec2 f = fract(p); s += step(.72, h) * smoothstep(.10, .0, abs(f.x - .5) * 1.4) * smoothstep(0., .35, f.y) * smoothstep(1., .55, f.y) * (.55 / z); }
    c += vec3(.75, .82, .86) * s * .30 * uRain; }
  gl_FragColor = vec4(c, 1.);
}`;
