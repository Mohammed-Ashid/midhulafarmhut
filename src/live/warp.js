// Real movement between the pictures of the walk. Every picture comes with a small depth picture; a fine net is hung over it and
// stands in the world as the place itself does. Seen from the camera of the moment, the nets of the two nearest pictures tell for
// every pixel where to look in each of them. What one picture could not see, the other one shows.
import { BufferAttribute, BufferGeometry, DataTexture, FrontSide, GLSL3, HalfFloatType, LinearFilter, Matrix3, Matrix4, Mesh, NearestFilter, NoBlending, NoColorSpace, OrthographicCamera, PlaneGeometry, Quaternion, RGBAFormat, Scene, ShaderMaterial, Texture, Vector2, Vector3, WebGLArrayRenderTarget, WebGLRenderTarget } from 'three';
import { WIND } from './wind.js';

const SIDE = 0.3; // how far the net goes on past the edge of a picture, where the picture is mirrored

/* once for each depth picture: 1 / metres instead of bytes, and every near thing one step larger, so that its whole outline goes with it.
   out: nearness with that margin, what it is (1 leaf, 2 water, 3 boy), nearness without the margin, whether that is a leaf */
const PREP = `precision highp float; precision highp sampler2D; uniform sampler2D t; uniform vec2 uGrid; uniform float uFlat; layout(location=0) out vec4 o;
float metre(float q){ return q < .5 ? .0025 : q / 65535. * (4. - 1. / 60.) + 1. / 60.; }
void main(){ if (uFlat > 0.) { o = vec4(uFlat, 0., uFlat, 0.); return; }
  vec2 c = floor(gl_FragCoord.xy), z = vec2(textureSize(t, 0)), r = z / uGrid; ivec2 m = ivec2(z) - 1, a = ivec2(floor(c * r + .01)), b = ivec2(ceil((c + 1.) * r - .01)) - 1; vec2 far = vec2(-1., 0.), own = far;
  for (int y = a.y - 1; y <= b.y + 1; y++) for (int x = a.x - 1; x <= b.x + 1; x++) { vec3 s = texelFetch(t, clamp(ivec2(x, y), ivec2(0), m), 0).rgb * 255.; float q = s.r * 256. + s.g;
    if (q > far.x) far = vec2(q, s.b); if (q > own.x && x >= a.x && x <= b.x && y >= a.y && y <= b.y) own = vec2(q, s.b); }
  if (far.x < .5) { float best = 99.; for (int y = -3; y < 4; y++) for (int x = -3; x < 4; x++) { ivec2 n = clamp((a + b) / 2 + ivec2(vec2(x, y) * r), ivec2(0), m); vec3 s = texelFetch(t, n, 0).rgb * 255.; float e = length(vec2(x, y)); if (s.b > 200. && e < best) { best = e; far = own = vec2(s.r * 256. + s.g, s.b); } } } // the sky between the leaflets of a palm goes with the palm
  o = vec4(metre(far.x), far.y > 200. ? 1. : far.y > 96. ? 2. : far.y > 32. ? 3. : 0., metre(own.x), own.y > 200. ? 1. : 0.); }`;

/* the net: a point for every place of the depth picture. Leaves go with the wind, the boy with his bones */
const NETV = `precision highp float; precision highp sampler2D; precision highp sampler2DArray;
in vec3 at; uniform sampler2DArray tNear; uniform float uLayer, uHalf; uniform mat3 uBack; uniform vec2 uS; uniform vec3 uE, uEye; uniform mat4 uVP; uniform float uTime, uWind, uPads;
out vec3 vP; out vec2 vUv; out vec4 vM; out float vZ;
${WIND}
#ifdef BONES
uniform mat4 uBone[BONES]; uniform vec3 uHead[BONES], uTail[BONES]; uniform float uCarry;
vec3 carry(vec3 P){ vec3 s = vec3(0.); float n = 0.; for (int i = 0; i < BONES; i++) { vec3 a = P - uHead[i], b = uTail[i] - uHead[i]; float d = length(a - b * clamp(dot(a, b) / dot(b, b), 0., 1.)), w = 1. / pow(d + .012, 6.); s += (uBone[i] * vec4(P, 1.)).xyz * w; n += w; } return s / n; }
#endif
void main(){ vec4 g = textureLod(tNear, vec3(clamp(at.xy, .001, .999), uLayer), 0.); float z = 1. / g.x; int kind = int(g.y + .5);
  vec3 P = uE + uBack * vec3((2. * at.x - 1.) * uS.y + uS.x, 1. - 2. * at.y, 1.) * z;
  if (kind == 1 && uWind > 0.) P += sway(P, uTime) * uWind * (P.y < -.5 ? uPads : 1.);
#ifdef BONES
  if (kind == 3 && uCarry > 0.) P = carry(P);
#endif
  vP = P - uEye; vUv = at.xy; vM = vec4(at.z, kind == 1, kind == 2, kind == 3); vZ = z; gl_Position = uVP * vec4(vP, 1.); gl_Position.z = gl_Position.w - .1; }`;
/* near: 1 / metres; how far this place can be trusted (a piece of net stretched over a gap shows nothing real); leaf; water. more: from the straight look to the true place in the picture; boy */
const NETF = `precision highp float; in vec3 vP; in vec2 vUv; in vec4 vM; in float vZ; uniform mat3 uM; uniform vec2 uS; uniform vec3 uFromE; uniform float uCell; layout(location=0) out vec4 near; layout(location=1) out vec4 more;
void main(){ vec2 a = dFdx(vUv), b = dFdy(vUv); float r = abs(a.x * b.y - a.y * b.x) * gl_FragCoord.w * gl_FragCoord.w * vZ * vZ / uCell; vec3 q = uM * (vP + uFromE);
  near = vec4(gl_FragCoord.w, smoothstep(.22, .68, r) * vM.x, vM.y, vM.z); more = vec4(vUv - vec2(.5 + (q.x / q.z - uS.x) / (2. * uS.y), .5 - .5 * q.y / q.z), vM.w, 1.); }`;
const FLAT = 'void main(){ gl_Position = vec4(position.xy, 0., 1.); }';

/** for shader.js: look() finds the place of a pixel in both pictures, ofA() and ofB() take the colours */
export const WARP = `
precision highp sampler2DArray;
uniform sampler2D tA, tB, tNet, tMore; uniform sampler2DArray tNear; uniform mat3 mA, mB, m0; uniform vec2 sA, sB, s0, uTexel, uLayer; uniform vec3 eA, eB, uFrom; uniform float uK, uBase, uSharp, uSeam, uFine;
struct Seen { vec2 a, b; float wa, wb, z; vec2 leaf, wet; };
vec2 on(mat3 m, vec2 s, vec3 d){ vec3 q = m * d; return vec2(.5 + (q.x / q.z - s.x) / (2. * s.y), .5 - .5 * q.y / q.z); }
vec2 inPlate0(vec3 P){ return on(m0, s0, P - uFrom); }
float inside(vec2 u){ vec2 e = min(u, 1. - u); return smoothstep(-.002, .010, min(e.x, e.y)); }
// the margin round a near thing shows what lies behind it: look there once more with the depth of what lies behind
void beyond(inout vec4 n, inout vec4 m, inout vec2 u, float layer, mat3 M, vec2 S, vec3 off, vec3 dir){
  vec3 f = vec3(M[0].z, M[1].z, M[2].z); float o = dot(off, f), q = dot(dir, f), z = o + q / n.x; vec4 g = texture(tNear, vec3(u, layer)); float gap = 1. / z - g.z; if (gap * uBase < 1.5 || gap * z < .07) return; // z: how far it is from the camera of the picture
  float t = (1. / g.z - o) / q; vec2 v = on(M, S, off + dir * t); if (abs(texture(tNear, vec3(v, layer)).z - g.z) > .05 * g.z) return;
  u = v; n = vec4(1. / t, max(n.y, .6), 0., n.w); m = vec4(0.); }
// the farthest thing round a place: what neither picture has seen is most likely more of it
float hind(vec2 u, float layer){ vec2 c = 1. / vec2(textureSize(tNear, 0).xy); float n = 9.; for (int i = -2; i < 3; i++) n = min(n, texture(tNear, vec3(u + vec2(float(i) * 3.4 * c.x, 0.), layer)).z); return min(n, min(texture(tNear, vec3(u + vec2(0., 4. * c.y), layer)).z, texture(tNear, vec3(u - vec2(0., 4. * c.y), layer)).z)); }
Seen look(vec2 scr, vec3 dir){
  vec2 l = vec2(min(scr.x * .5, .5 - uSeam), scr.y), r = vec2(max(scr.x * .5 + .5, .5 + uSeam), scr.y); vec4 a = texture2D(tNet, l), b = texture2D(tNet, r), ma = texture2D(tMore, l), mb = texture2D(tMore, r); Seen s;
  vec3 fa = uEye - eA, fb = uEye - eB; s.a = on(mA, sA, fa + dir / a.x) + ma.xy; s.b = on(mB, sB, fb + dir / b.x) + mb.xy;
  if (uFine > .5) { beyond(a, ma, s.a, uLayer.x, mA, sA, fa, dir); beyond(b, mb, s.b, uLayer.y, mB, sB, fb, dir); } s.leaf = vec2(a.z, b.z); s.wet = vec2(a.w, b.w);
  float boy = smoothstep(.2, .5, max(ma.z, mb.z)), k, ia = inside(s.a), ib = inside(s.b), ca = a.y * ia, cb = b.y * ib, d = (b.x - a.x) * uBase; // d: by how many pixels the two disagree
  float gap = 1. - smoothstep(.12, .45, max(ca, cb)); if (gap > 0. && min(ia, ib) > .5) { float na = hind(s.a, uLayer.x), nb = hind(s.b, uLayer.y); vec2 ua = on(mA, sA, fa + dir / na), ub = on(mB, sB, fb + dir / nb);
    if (na < a.x * .9 && a.y < .45) { s.a = ua; ca = max(ca, .45 * inside(ua)); a.x = na; } if (nb < b.x * .9 && b.y < .45) { s.b = ub; cb = max(cb, .45 * inside(ub)); b.x = nb; } d = 0.; }
  float w = mix(.5, .1, smoothstep(1.5, 6., abs(d))); k = uK <= .5 - w ? 0. : uK >= .5 + w ? 1. : smoothstep(.5 - w, .5 + w, uK); k = mix(k, smoothstep(.40, .60, uK), boy); // where they disagree the nearer picture is believed, so that nothing is seen twice; a gap in one is filled from the other
  s.wa = (1. - k) * ca + (1. - uK) * (.02 * ca + .0002 * ia + .000004); s.wb = k * cb + uK * (.02 * cb + .0002 * ib + .000004); float n = 1. / (s.wa + s.wb); s.wa *= n; s.wb *= n; s.z = 1. / (a.x * s.wa + b.x * s.wb); return s; }
vec3 crisp(sampler2D t, vec2 u, float h){ vec3 c = texture2D(t, u).rgb; if (h < .01) return c; vec3 b = (texture2D(t, u + vec2(uTexel.x, 0.)).rgb + texture2D(t, u - vec2(uTexel.x, 0.)).rgb + texture2D(t, u + vec2(0., uTexel.y)).rgb + texture2D(t, u - vec2(0., uTexel.y)).rgb) * .25; return max(c + clamp((c - b) * h, -.10, .10), 0.); }
vec3 ofA(Seen s, vec2 off){ return s.wa < .004 ? vec3(0.) : crisp(tA, s.a + off, uSharp * (1. + 1.6 * s.wb)); }
vec3 ofB(Seen s, vec2 off){ return s.wb < .004 ? vec3(0.) : crisp(tB, s.b + off, uSharp * (1. + 1.6 * s.wa)); }
`;

/** rows of the matrix that takes a direction in the world to a place in a picture. pose: x, y, z (Blender metres), yaw, pitch, fov, shift */
export function basis(p, m) {
  const D = Math.PI / 180, yaw = p[3] * D, pit = p[4] * D, t = Math.tan((p[5] * D) / 2), cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pit), sp = Math.sin(pit);
  return m.set(sy / t, 0, cy / t, -cy * sp / t, cp / t, sy * sp / t, cy * cp, sp, -sy * cp);
}
/** everything the net needs to know about the camera of a picture */
export const lens = (pose, ar) => { const m = basis(pose, new Matrix3()), t = Math.tan((pose[5] * Math.PI) / 360); return { m, back: m.clone().invert(), s: new Vector2(2 * pose[6], ar), e: new Vector3(pose[0], pose[2], -pose[1]), area: 4 * t * t * ar }; };

export function warper(renderer, { phone = false, kind = 'wide', layers = 16, uniforms = {}, bones = 0 } = {}) {
  const [N, M] = kind === 'wide' ? [480, 279] : [216, 386];
  /* the points of the net, with one more row all round */
  const w = N + 2, h = M + 2, pts = new Float32Array(w * h * 3), idx = new Uint32Array((w - 1) * (h - 1) * 6), along = (i, n) => (i < 0 ? -SIDE : i >= n ? 1 + SIDE : (i + 0.5) / n);
  for (let y = 0, o = 0; y < h; y++) for (let x = 0; x < w; x++) { pts[o++] = along(x - 1, N); pts[o++] = along(y - 1, M); pts[o++] = x && y && x < w - 1 && y < h - 1 ? 1 : 0; }
  for (let y = 0, o = 0; y < h - 1; y++) for (let x = 0; x < w - 1; x++) { const a = y * w + x, b = a + 1, c = a + w, d = c + 1; idx[o++] = a; idx[o++] = c; idx[o++] = b; idx[o++] = b; idx[o++] = c; idx[o++] = d; }
  const geo = new BufferGeometry(); geo.setAttribute('at', new BufferAttribute(pts, 3)); geo.setAttribute('position', geo.getAttribute('at')); geo.setIndex(new BufferAttribute(idx, 1));
  const near = new WebGLArrayRenderTarget(N, M, layers, { type: HalfFloatType, format: RGBAFormat, depthBuffer: false, generateMipmaps: false }); near.texture.minFilter = near.texture.magFilter = NearestFilter; near.texture.colorSpace = NoColorSpace;
  const U = { tNear: { value: near.texture }, uLayer: { value: 0 }, uBack: { value: null }, uM: { value: null }, uS: { value: null }, uE: { value: null }, uFromE: { value: new Vector3() }, uEye: { value: new Vector3() }, uVP: { value: new Matrix4() }, uCell: { value: 1 }, uTime: { value: 0 }, uWind: { value: 0 }, uPads: { value: 1 }, ...uniforms };
  if (bones) Object.assign(U, { uCarry: { value: 0 }, uBone: { value: Array.from({ length: bones }, () => new Matrix4()) }, uHead: { value: Array.from({ length: bones }, () => new Vector3()) }, uTail: { value: Array.from({ length: bones }, () => new Vector3()) } });
  /** from where the boy's bones are in a picture to where they are now. from, to: [head, tail, turn w x y z] of each, in Blender metres */
  const h0 = new Vector3(), h1 = new Vector3(), q0 = new Quaternion(), q1 = new Quaternion(), one = new Vector3(1, 1, 1), carry = (from, to) => {
    U.uCarry.value = from && to ? 1 : 0; if (from && to) from.forEach((a, i) => { const b = to[i]; h0.set(a[0], a[2], -a[1]); h1.set(b[0], b[2], -b[1]); U.uHead.value[i].copy(h0); U.uTail.value[i].set(a[3], a[5], -a[4]); q0.set(a[7], a[9], -a[8], a[6]).invert(); q1.set(b[7], b[9], -b[8], b[6]).multiply(q0); U.uBone.value[i].compose(h1.sub(h0.applyQuaternion(q1)), q1, one); });
  };
  const net = new Mesh(geo, new ShaderMaterial({ glslVersion: GLSL3, defines: bones ? { BONES: bones } : {}, uniforms: U, vertexShader: NETV, fragmentShader: NETF, side: FrontSide, blending: NoBlending, toneMapped: false })); net.frustumCulled = false;
  const stage = new Scene(), flat = new OrthographicCamera(-1, 1, 1, -1, 0, 1); stage.add(net); stage.matrixWorldAutoUpdate = false;
  const prepU = { t: { value: null }, uFlat: { value: 0 }, uGrid: { value: new Vector2(N, M) } }, prep = new Scene(), sheet = new Mesh(new PlaneGeometry(2, 2), new ShaderMaterial({ glslVersion: GLSL3, uniforms: prepU, vertexShader: FLAT, fragmentShader: PREP, depthTest: false, depthWrite: false, blending: NoBlending, toneMapped: false })); sheet.frustumCulled = false; prep.add(sheet);
  // both views side by side in one target: the shader of the page has no more than 16 textures on a phone
  const seen = new WebGLRenderTarget(8, 4, { count: 2, type: HalfFloatType, generateMipmaps: false, depthBuffer: true }); for (const x of seen.textures) { x.minFilter = x.magFilter = LinearFilter; x.colorSpace = NoColorSpace; }
  const none = new DataTexture(new Uint8Array(4), 1, 1), eye = new Vector3(), rot = new Matrix4(); none.needsUpdate = true; let wide = 4, high = 4;
  /** what the shader of the page needs */
  const out = { tNet: { value: seen.textures[0] }, tMore: { value: seen.textures[1] }, tNear: { value: near.texture }, uLayer: { value: new Vector2() }, uBase: { value: 0 }, uSeam: { value: 0 }, uFine: { value: phone ? 0 : 1 }, mA: { value: null }, mB: { value: null }, sA: { value: null }, sB: { value: null }, eA: { value: null }, eB: { value: null } };
  return {
    out, net, stage, cam: flat, U,
    size(W, H) { const k = Math.min(1, (phone ? 400 : 620) / Math.min(W, H)); wide = Math.max(4, Math.round(W * k)); high = Math.max(4, Math.round(H * k)); seen.setSize(wide * 2, high); out.uSeam.value = 0.5 / (wide * 2); },
    /** a depth picture goes into one layer of the store; null when it was lost: then the place is taken as one far wall */
    near(img, layer) {
      const was = renderer.getRenderTarget(); let src = none; if (img) { src = new Texture(img); src.colorSpace = NoColorSpace; src.flipY = false; src.generateMipmaps = false; src.minFilter = src.magFilter = NearestFilter; src.needsUpdate = true; }
      prepU.t.value = src; prepU.uFlat.value = img ? 0 : 0.12; renderer.setRenderTarget(near, layer); renderer.render(prep, flat); renderer.setRenderTarget(was); if (img) { src.dispose(); img.close?.(); }
    },
    /** see both pictures from the camera of the moment. a, b: { layer, lens }; b may be a */
    draw(cam, a, b, set, bonesNow) {
      eye.setFromMatrixPosition(cam.matrixWorld); rot.copy(cam.matrixWorld).setPosition(0, 0, 0).invert(); U.uVP.value.multiplyMatrices(cam.projectionMatrix, rot); U.uEye.value.copy(eye); const p = cam.projectionMatrix.elements, was = renderer.getRenderTarget(); let far = a === b ? 0 : a.lens.e.distanceTo(b.lens.e);
      seen.scissorTest = false; seen.viewport.set(0, 0, wide * 2, high); renderer.setRenderTarget(seen); renderer.setClearColor(0, 0); renderer.clear();
      [a, b].forEach((o, i) => { if (i && b === a) return; const L = o.lens; far = Math.max(far, eye.distanceTo(L.e)); U.uLayer.value = o.layer; U.uBack.value = L.back; U.uM.value = L.m; U.uS.value = L.s; U.uE.value = L.e; U.uFromE.value.copy(eye).sub(L.e); U.uCell.value = (4 / (p[0] * p[5] * wide * high)) / L.area; seen.viewport.set(i * wide, 0, wide, high); renderer.setRenderTarget(seen); set?.(U); if (bones) carry(o.bones, bonesNow); renderer.render(stage, flat); });
      renderer.setRenderTarget(was); const A = a.lens, B = b.lens; out.mA.value = A.m; out.mB.value = B.m; out.sA.value = A.s; out.sB.value = B.s; out.eA.value = A.e; out.eB.value = B.e; out.uLayer.value.set(a.layer, b.layer);
      out.uBase.value = far * 1116 / Math.sqrt(A.area / A.s.y); return a !== b; // false: only the first half holds anything
    },
  };
}
