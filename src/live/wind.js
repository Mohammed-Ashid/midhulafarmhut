// One breeze for the whole place. Its gusts travel over the pond: they ruffle the water, rock the lily leaves and then stir the plants on the bank.
// gust() exists twice, here and in WIND for the shaders, with the same numbers.
import { DataTexture, FloatType, LinearFilter, LinearMipmapLinearFilter, NearestFilter, RedFormat, RepeatWrapping, RGBAFormat, UnsignedByteType, Vector4 } from 'three';
import PADS from './pads.json'; // every leaf and flower on the water, from kerala.blend: x, z, radius, height, turn, flower
import PATH from './path.json';
import { cut } from '../files.js';

const FROM = 4.35, PACE = 1.5, LEVEL = -0.654, SUN = [-0.72, 0.86]; // where the wind goes (radians in x, z), metres a second, height of the leaves, sun x and z over its height
const { sin, cos, exp, min, max, hypot, abs, sqrt } = Math, soft = (a, b, t) => { const k = min(1, max(0, (t - a) / (b - a))); return k * k * (3 - 2 * k); };
const blow = new Vector4(cos(FROM), sin(FROM), 0.8, 0); // direction, strength, how far the wind has run

/** how hard it blows at x, z: 0 a lull, 1 the middle of a gust */
export const gust = (x, z) => {
  const a = x * blow.x + z * blow.y - blow.w, c = z * blow.x - x * blow.y;
  return blow.z * soft(-0.35, 0.95, 0.50 * sin(0.42 * a + 0.9 * sin(0.27 * c + 0.05 * blow.w)) + 0.32 * sin(0.93 * a + 1.7 + 1.2 * sin(0.55 * c - 0.03 * blow.w)) + 0.22 * sin(0.17 * a - 0.31 * c + 4));
};

/* ---- the lily leaves: each is a small raft on a long stem, pushed by the wind and by the rings on the water */
const N = PADS.length, eye = PATH[cut()].stops[0], ex = eye[0], ey = eye[2], ez = -eye[1], rnd = (i, k) => { const v = sin(i * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v); };
const L = PADS.map(([x, z, r, y, , flower], i) => ({ i, r, flower: !!flower, x, z, px: x, pz: z, top: flower ? 9 : y, dx: 0, dz: 0, vx: 0, vz: 0, turn: 0, vt: 0, tx: 0, tz: 0, ux: 0, uz: 0, a: rnd(i, 1) * 6.28, b: rnd(i, 2) * 6.28, own: 0.8 + 0.4 * rnd(i, 3), host: null, near: [], kx: (x - ex) / (ey - LEVEL), kz: (z - ez) / (ey - LEVEL) }));
for (const f of L) if (f.flower) { for (const p of L) if (!p.flower && hypot(p.x - f.x, p.z - f.z) < 0.16) f.host = p; f.px += 0.07 * f.kx; f.pz += 0.07 * f.kz; f.r = f.r * 1.12 + 0.045 * hypot(f.kx, f.kz); } // a flower stands up from the water, so it is seen a little further back
for (const p of L) p.near = L.filter((o) => o !== p && !o.flower && hypot(o.x - p.x, o.z - p.z) < (o.r + p.r) * 1.25);
// a map of the pond that names the three leaves nearest to every place, so that a pixel only asks those
const BOX = [-8.4, 6.6, 16, 10.8], MW = 256, MH = 176, REACH = 0.12, cells = new Uint8Array(MW * MH * 4);
{ const near = new Float32Array(MW * MH * 3).fill(REACH);
  for (const p of L) { const R = p.r * 1.15 + REACH, sx = BOX[2] / MW, sz = BOX[3] / MH;
    for (let j = max(0, Math.floor((p.pz - R - BOX[1]) / sz)); j <= min(MH - 1, Math.ceil((p.pz + R - BOX[1]) / sz)); j++) for (let i = max(0, Math.floor((p.px - R - BOX[0]) / sx)); i <= min(MW - 1, Math.ceil((p.px + R - BOX[0]) / sx)); i++) {
      const d = hypot(BOX[0] + (i + 0.5) * sx - p.px, BOX[1] + (j + 0.5) * sz - p.pz) - p.r * 1.15, o = (j * MW + i); let k = 0; while (k < 3 && near[o * 3 + k] <= d) k++; if (k > 2) continue;
      for (let q = 2; q > k; q--) { near[o * 3 + q] = near[o * 3 + q - 1]; cells[o * 4 + q] = cells[o * 4 + q - 1]; } near[o * 3 + k] = d; cells[o * 4 + k] = p.i + 1;
    } } }
const tMap = new DataTexture(cells, MW, MH, RGBAFormat, UnsignedByteType); tMap.minFilter = tMap.magFilter = NearestFilter; tMap.needsUpdate = true;
const now = new Float32Array(N * 12), tPads = new DataTexture(now, 3, N, RGBAFormat, FloatType); tPads.minFilter = tPads.magFilter = NearestFilter; tPads.needsUpdate = true;

/* ---- the skin of the water: one small tile of real wave trains, used at three sizes. Slopes in r and g */
const skin = () => {
  const n = 256, wave = Float32Array.from({ length: n }, (_, i) => sin((i / n) * 2 * Math.PI)), sx = new Float32Array(n * n), sz = new Float32Array(n * n), out = new Uint8Array(n * n * 4); let s = 0;
  for (let w = 0; w < 54; w++) { const k = 2.5 + 16 * rnd(w, 5) ** 1.3, a = (rnd(w, 6) + rnd(w, 7) - 1) * 0.95, kx = Math.round(k * cos(a)), ky = Math.round(k * sin(a)), f = Math.floor(rnd(w, 8) * n), h = (hypot(kx, ky) + 1) ** -0.35, l = hypot(kx, ky) || 1;
    for (let y = 0, o = 0; y < n; y++) for (let x = 0; x < n; x++, o++) { const v = h * wave[(kx * x + ky * y + f) & (n - 1)]; sx[o] += (v * kx) / l; sz[o] += (v * ky) / l; } }
  for (let o = 0; o < n * n; o++) s += sx[o] * sx[o] + sz[o] * sz[o]; s = 127 / (3.2 * sqrt(s / (n * n)));
  for (let o = 0; o < n * n; o++) { out[o * 4] = min(255, max(0, 128 + sx[o] * s)); out[o * 4 + 1] = min(255, max(0, 128 + sz[o] * s)); out[o * 4 + 3] = 255; }
  const t = new DataTexture(out, n, n, RGBAFormat, UnsignedByteType); t.wrapS = t.wrapT = RepeatWrapping; t.minFilter = LinearMipmapLinearFilter; t.magFilter = LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
};

const rings = [], at = (x, z) => { let best = null, m = 1.1; for (const p of L) { if (p.flower && p.host) continue; const d = hypot(x - p.x, z - p.z) / p.r; if (d < m) { m = d; best = p; } } return best; };
/** something touched the water at x, z: the ring will reach the leaves */
export const kick = (x, z, power) => { if (abs(power) < 0.12) return; if (rings.length > 23) rings.shift(); rings.push({ x, z, w: power, r: 0 }); };
/** what the leaf that lies at x, z has done with that place, in metres and radians; null where there is no leaf. All zero is the place in the Blender scene */
export const leafMotion = (x, z, out = {}) => { const p = at(x, z); if (!p) return null; const c = cos(p.turn), s = sin(p.turn), ax = x - p.x, az = z - p.z, bx = c * ax - s * az, bz = s * ax + c * az; out.dx = p.dx + bx - ax; out.dz = p.dz + bz - az; out.dy = p.tx * bx + p.tz * bz; out.turn = -p.turn; out.tipX = p.tx; out.tipZ = p.tz; return out; };

let t = 0; const H = 1 / 60;
function move(dt) {
  const G = L.map((p) => gust(p.x, p.z)), dirX = blow.x, dirZ = blow.y;
  for (const r of rings) { const r1 = r.r + 0.9 * dt; for (const p of L) { if (p.host) continue; const x = p.x - r.x, z = p.z - r.z, d = hypot(x, z) || 0.01; if (d < r.r || d >= r1) continue; const k = (r.w * exp(-0.55 * d)) / (1 + 1.4 * d) / d; p.vx += 0.055 * k * x; p.vz += 0.055 * k * z; p.ux -= 0.42 * k * x; p.uz -= 0.42 * k * z; } r.r = r1; }
  while (rings.length && rings[0].r > 4) rings.shift();
  for (const p of L) {
    if (p.host) continue; const g = G[p.i], w = 1.55 / p.own / (0.8 + p.r), go = 0.010 + 0.045 * g * p.own;
    let ax = w * w * (go * dirX + 0.009 * sin(0.31 * t + p.a) - p.dx), az = w * w * (go * dirZ + 0.009 * sin(0.27 * t + p.b) - p.dz);
    if (p.near.length) { let mx = 0, mz = 0; for (const o of p.near) { mx += o.dx; mz += o.dz; } const n = p.near.length; ax += 2.4 * (mx / n - p.dx); az += 2.4 * (mz / n - p.dz); } // leaves that touch go together
    p.vx += (ax - 0.62 * w * p.vx) * dt; p.vz += (az - 0.62 * w * p.vz) * dt; p.dx += p.vx * dt; p.dz += p.vz * dt;
    p.vt += (1.2 * (0.075 * g * sin(p.a) + 0.05 * sin(0.21 * t + p.b) - p.turn) - 0.8 * p.vt) * dt; p.turn += p.vt * dt;
    // the wind gets under the near edge now and then; in between the leaf rides the small waves
    const lift = -0.11 * soft(0.42, 0.95, g) * (0.55 + 0.45 * sin(1.9 * t + p.a * 3)), ride = 0.010 + 0.022 * g, f = 2.5 * p.own;
    p.ux += (17 * (lift * dirX + ride * sin(f * t + p.a) - p.tx) - 2.9 * p.ux) * dt; p.uz += (17 * (lift * dirZ + ride * sin(f * 1.13 * t + p.b) - p.tz) - 2.9 * p.uz) * dt; p.tx += p.ux * dt; p.tz += p.uz * dt;
  }
}
const write = () => {
  for (const f of L) {
    const p = f.host || f, c = cos(p.turn), s = sin(p.turn), x = f.px - p.x, z = f.pz - p.z;
    // from where a point is seen now back to where it was in the picture: turned, and tipped towards the camera or away
    const a = 1 + p.kx * p.tx, b = p.kx * p.tz, d = p.kz * p.tx, e = 1 + p.kz * p.tz, A = a * c + b * s, B = b * c - a * s, C = d * c + e * s, D = e * c - d * s, q = 1 / (A * D - B * C), o = f.i * 12, cx = p.x + p.dx + A * x + B * z, cz = p.z + p.dz + C * x + D * z;
    now[o] = cx; now[o + 1] = cz; now[o + 2] = f.px; now[o + 3] = f.pz; now[o + 4] = D * q; now[o + 5] = -B * q; now[o + 6] = -C * q; now[o + 7] = A * q; now[o + 8] = f.r; now[o + 9] = f.top; now[o + 10] = -(p.tx * SUN[0] + p.tz * SUN[1]); now[o + 11] = f.flower ? 1 : 0;
  }
  tPads.needsUpdate = true;
};

const uBreeze = { value: 1 };
export const wind = {
  /** spread into the uniforms of the picture; without them the shader leaves everything still */
  uniforms: { uBlow: { value: blow }, uBreeze, tPads: { value: tPads }, tPadMap: { value: tMap }, uPadBox: { value: new Vector4(...BOX) }, tSkin: { value: skin() } },
  /** once a frame, before anything that sits on a leaf; pond: whether any of the pond can be seen */
  tick(dt, rain = 0, pond = true) {
    t += dt; const hard = 0.80 + 0.13 * sin(t * 0.083) + 0.09 * sin(t * 0.031 + 2) + 0.42 * rain, dir = FROM + 0.16 * sin(t * 0.021) + 0.07 * sin(t * 0.057 + 1);
    blow.set(cos(dir), sin(dir), hard, blow.w + PACE * (0.85 + 0.3 * rain + 0.15 * sin(t * 0.11)) * dt); if (!pond) return;
    for (let k = min(4, max(1, Math.round(dt / H))), h = min(dt, 4 * H) / k; k--;) move(h); write();
  },
};
for (let i = 0; i < 110; i++) { blow.w += PACE / 18; t += 1 / 18; move(1 / 18); } write(); // it was already blowing

export const WIND = `
uniform vec4 uBlow, uPadBox; uniform float uBreeze; uniform highp sampler2D tPads; uniform sampler2D tPadMap, tSkin;
float gust(vec2 p){ // the same as gust() in wind.js
  float a = dot(p, uBlow.xy) - uBlow.w, c = p.y * uBlow.x - p.x * uBlow.y;
  return uBlow.z * smoothstep(-.35, .95, .50 * sin(.42 * a + .9 * sin(.27 * c + .05 * uBlow.w)) + .32 * sin(.93 * a + 1.7 + 1.2 * sin(.55 * c - .03 * uBlow.w)) + .22 * sin(.17 * a - .31 * c + 4.));
}
/** the slope of the wind's own waves. xy: all of them, for what the surface mirrors; zw: only the long ones, which bend the look down to the bed. Short ones come where a gust touches the water */
vec4 ruffle(vec2 p, float t, float g){
  const mat2 A = mat2(-0.355, 0.935, -0.935, -0.355), B = mat2(0.058, 0.998, -0.998, 0.058), C = mat2(-0.615, 0.789, -0.789, -0.615); // into the direction of each train
  vec2 a = (texture2D(tSkin, A * p * .21 - vec2(t * .110, 0.)).rg - .502) * A, b = (texture2D(tSkin, B * p * .59 + .37 - vec2(t * .21, 0.)).rg - .502) * B, c = (texture2D(tSkin, C * p * 1.45 + .71 - vec2(t * .40, 0.)).rg - .502) * C;
  vec2 low = a * (.10 + .16 * g) + b * (.03 + .08 * g); return vec4(low + b * (.10 + .20 * g) + c * (.09 + .42 * g), low);
}
/** the leaf that covers p now. xy: where that bit of leaf is in the picture; z: its light; w: 1, or 0 for none. bare: p lies where a leaf is in the picture */
vec4 padAt(vec2 p, sampler2D data, mat3 m, vec2 s, vec2 eye, float drop, out float bare){
  bare = 0.; vec4 best = vec4(0.), spare = best; float top = -9.; vec2 u = (p - uPadBox.xy) / uPadBox.zw; if (min(min(u.x, u.y), min(1. - u.x, 1. - u.y)) < 0.) return best;
  vec3 id = texture2D(tPadMap, u).rgb * 255.; if (id.r < .5) return best; vec4 a[3], c[3]; vec4 b; vec2 q[3];
  for (int i = 0; i < 3; i++) { int n = int(id[i] + .5) - 1; if (n < 0) { a[i] = vec4(99.); c[i] = vec4(.001, -9., 0., 0.); q[i] = vec2(-99.); continue; }
    a[i] = texelFetch(tPads, ivec2(0, n), 0); b = texelFetch(tPads, ivec2(1, n), 0); c[i] = texelFetch(tPads, ivec2(2, n), 0); vec2 e = p - a[i].xy; q[i] = a[i].zw + vec2(dot(b.xy, e), dot(b.zw, e)); bare = max(bare, step(length(p - a[i].zw), c[i].x * 1.26)); }
  for (int i = 0; i < 3; i++) { float d = length(q[i] - a[i].zw) / c[i].x; if (d > 1.18) continue; bool mine = true;
    for (int j = 0; j < 3; j++) if (j != i) { float o = length(q[i] - a[j].zw) / c[j].x; if (o < 1. && (d > 1.02 || c[j].y > c[i].y)) mine = false; } if (!mine && (d > .97 || spare.w > .5)) continue; // that bit of the picture shows another leaf
    vec3 k = m * vec3(q[i].x - eye.x, drop, q[i].y - eye.y); float w = 1. - smoothstep(.12, .52, texture2D(data, vec2(.5 + (k.x / k.z - s.x) / (2. * s.y), .5 - .5 * k.y / k.z)).g);
    vec4 r = vec4(q[i], c[i].z, w); if (!mine) { spare = r; continue; }
    if (w > .01 && (best.w < .5 || c[i].y > top)) { r.w = max(w, best.w); best = r; top = c[i].y; } }
  if (best.w < .5 && spare.w > best.w) best = spare; // a strip that was hidden under its neighbour until now
  return best;
}
/** how far a leaf of a tree, a plant or the pond that belongs at P has been pushed, in metres. Smooth over P, so a frond bends as one and its neighbour does something else */
vec3 sway(vec3 P, float t){
  if (P.y < -.50) { vec2 u = (P.xz - uPadBox.xy) / uPadBox.zw; if (min(min(u.x, u.y), min(1. - u.x, 1. - u.y)) > 0.) { int n = int(texture2D(tPadMap, u).r * 255. + .5) - 1; if (n >= 0) { vec4 a = texelFetch(tPads, ivec2(0, n), 0), b = texelFetch(tPads, ivec2(1, n), 0); vec2 e = P.xz - a.xy, q = a.zw + vec2(dot(b.xy, e), dot(b.zw, e)); return vec3(P.x - q.x, 0., P.z - q.y); } } }
  float h = max(P.y + .45, 0.), g = gust(P.xz - uBlow.xy * .6), big = h / (h + 3.2), low = 1. - big; vec3 k = P * vec3(.55, .3, .50); vec2 side = vec2(-uBlow.y, uBlow.x);
  float f = sin(P.x * .45 + 1.1 * sin(P.z * .38)) * 2.2 + sin(P.z * .52 - P.y * .25) * 1.6; // every plant in its own time
  float slow = big * sin(t * .78 + f) + low * sin(t * 1.45 + f * 1.3), late = big * sin(t * 1.13 + f * .8 + k.x) + low * sin(t * 1.9 + f + k.z);
  float tip = sin(t * 4.3 + dot(P, vec3(2.1, 1.5, 1.8)) + f) * sin(t * 1.37 + f * 2.); // now and then a tip trembles
  float calm = 1. - .75 * smoothstep(5.8, 5.2, abs(P.x)) * smoothstep(1.9, 2.3, P.z) * smoothstep(4.6, 3.9, P.z) * smoothstep(1.5, .9, h); // the flowers against the brick plinth: hardly, or the bricks would seem to move
  float a = .130 * big * smoothstep(0., .35, h) * calm; vec3 d;
  d.xz = uBlow.xy * a * (.62 * g + (.16 + .34 * g) * slow) + side * a * (.10 + .30 * g) * late; d.y = -a * (.30 * g + (.10 + .30 * g) * late); return d + vec3(side * .4, 1.).xzy * tip * (.0010 + .0060 * g) * (.35 + big) * calm;
}`;
