// The surface of the hero pond as a small height field on the graphics card: touches, splashes and fins push it, and the rings run on, cross and fade.
import { HalfFloatType, LinearFilter, Mesh, OrthographicCamera, PlaneGeometry, RGFormat, Scene, ShaderMaterial, Vector4, WebGLRenderTarget } from 'three';
import { kick } from './wind.js';

const BOX = [-6.4, 6, 12.8, 12.8], SPEED = 0.9, FADE = 0.7, THICK = 0.0007, DEEP = 0.03; // metres, m/s, 1/s, m2/s, metres pushed down at power 1
const H = 1 / 60, MOST = 3, PER = 16, ROOM = 64, CALM = 4e-4;

const STEP = `precision highp float;
uniform highp sampler2D tLast; uniform vec4 uPush[${PER}]; uniform int uCount; uniform float uC, uThick, uFade, uKeep, uRim;
void main(){
  ivec2 i = ivec2(gl_FragCoord.xy), n = textureSize(tLast, 0) - 1; vec2 q = texelFetch(tLast, i, 0).rg;
  #define AT(x, y) texelFetch(tLast, clamp(i + ivec2(x, y), ivec2(0), n), 0).rg
  // nine points, so that a ring stays round
  vec2 bend = (4. * (AT(1, 0) + AT(-1, 0) + AT(0, 1) + AT(0, -1)) + AT(1, 1) + AT(-1, 1) + AT(1, -1) + AT(-1, -1) - 20. * q) / 6.;
  float v = q.g + bend.r * uC * uC + bend.g * uThick, h = q.r;
  // at the rim a wave walks out of the box instead of coming back
  ivec2 in1 = clamp(i, ivec2(1), n - 1); if (in1 != i) v = uC * (texelFetch(tLast, in1, 0).r - h);
  ivec2 e = min(i, n - i); float rim = clamp(1. - float(min(e.x, e.y)) / uRim, 0., 1.), keep = uFade * (1. - .10 * rim * rim);
  for (int k = 0; k < uCount; k++) { vec4 p = uPush[k]; vec2 d = gl_FragCoord.xy - p.xy; float a = dot(d, d) * p.z; if (a < 12.) h -= p.w * (1. - a) * exp(-a); } // a dent and the collar it throws up: nothing added in all
  gl_FragColor = vec4((h + v) * keep, v * keep, 0., 1.) * uKeep;
}`;

export function waves(renderer, { phone = false } = {}) {
  const n = phone ? 224 : 320, cell = BOX[2] / n, box = new Vector4(...BOX);
  const make = () => new WebGLRenderTarget(n, n, { type: HalfFloatType, format: RGFormat, minFilter: LinearFilter, magFilter: LinearFilter, depthBuffer: false, stencilBuffer: false, generateMipmaps: false });
  let now = make(), next = make();
  const pushes = Array.from({ length: PER }, () => new Vector4()), U = { tLast: { value: null }, uPush: { value: pushes }, uCount: { value: 0 }, uC: { value: SPEED * H / cell }, uThick: { value: THICK * H / (cell * cell) }, uFade: { value: Math.exp(-FADE * H) }, uKeep: { value: 1 }, uRim: { value: 0.5 / cell } };
  const mat = new ShaderMaterial({ uniforms: U, vertexShader: 'void main(){ gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: STEP, depthTest: false, depthWrite: false }), sheet = new PlaneGeometry(2, 2), quad = new Mesh(sheet, mat);
  quad.frustumCulled = false; const scene = new Scene(), cam = new OrthographicCamera(-1, 1, 1, -1, 0, 1); scene.add(quad); scene.matrixWorldAutoUpdate = false;
  const wait = new Float32Array(ROOM * 4); let from = 0, held = 0, left = 0, stir = 0; // stir: the most the surface can still be out of level, metres
  const once = () => { U.tLast.value = now.texture; renderer.setRenderTarget(next); renderer.render(scene, cam); const t = now; now = next; next = t; };
  return {
    box, texel: 1 / n,
    get texture() { return now.texture; },
    get awake() { return stir > 0 || held > 0; },
    /** press the water down at x, z (metres); radius in metres, power 1 is a firm touch, below 0 lifts it */
    push(x, z, radius, power) {
      kick(x, z, power); // the leaves feel it too
      const a = (x - BOX[0]) / cell, b = (z - BOX[1]) / cell; if (!(a > 0 && b > 0 && a < n && b < n && power && held < ROOM)) return;
      const r = Math.max(2, radius / cell), i = ((from + held++) % ROOM) * 4; wait[i] = a; wait[i + 1] = b; wait[i + 2] = 1 / (r * r); wait[i + 3] = power * DEEP;
    },
    step(dt) {
      if (!stir && !held) { left = 0; return; }
      left += Math.abs(dt - H) < 0.003 ? H : dt; // a screen at 60 gets exactly one step a frame
      let k = Math.min(MOST, Math.floor(left / H + 1e-4)); if (!k) return; left = Math.max(0, left - k * H); if (left > H) left = 0;
      const to = renderer.getRenderTarget(), face = renderer.getActiveCubeFace(), mip = renderer.getActiveMipmapLevel();
      while (k--) {
        const c = Math.min(PER, held); for (let j = 0; j < c; j++) { pushes[j].fromArray(wait, from * 4); stir += Math.abs(pushes[j].w); from = (from + 1) % ROOM; } held -= c; U.uCount.value = c;
        once(); stir *= U.uFade.value;
        if (stir < CALM && !held) { stir = 0; U.uKeep.value = 0; once(); once(); U.uKeep.value = 1; break; } // level again: wipe both and sleep
      }
      renderer.setRenderTarget(to, face, mip);
    },
    dispose() { now.dispose(); next.dispose(); mat.dispose(); sheet.dispose(); },
  };
}

/** for the picture's own shader: the slope of the surface at world x, z, and the turn a firm touch gives the water */
export const WAVES = `
uniform highp sampler2D tWave; uniform vec4 uWave;
vec2 waveSlope(vec2 p){
  vec2 u = (p - uWave.xy) / uWave.zw, e = min(u, 1. - u); float k = smoothstep(0., .03, min(e.x, e.y)); if (k <= 0.) return vec2(0.);
  vec2 s = 1. / vec2(textureSize(tWave, 0)), x = vec2(s.x, 0.), y = vec2(0., s.y);
  return k * vec2(texture2D(tWave, u + x).r - texture2D(tWave, u - x).r, texture2D(tWave, u + y).r - texture2D(tWave, u - y).r) / (2. * s * uWave.zw);
}
vec2 swirl(vec2 p, vec4 drops[10], float t){
  vec2 q = p;
  for (int i = 0; i < 10; i++) { float a = t - drops[i].z; if (drops[i].w < .9 || a <= 0. || a > 2.75) continue;
    float R = mix(.40, .60, smoothstep(0., 2., a)); vec2 e = q - drops[i].xy; float m = 1. - dot(e, e) / (3. * R * R); if (m <= 0.) continue;
    float w = 1.3 * m * m * m * smoothstep(0., .25, a) * (1. - smoothstep(.25, 2.75, a)), c = cos(w), s = sin(w); q = drops[i].xy + vec2(c * e.x - s * e.y, s * e.x + c * e.y); }
  return q - p;
}`;
