// The hero: four natural freshwater scenes rendered in Blender with depth, and live fish swimming in them.
import {
  BufferAttribute, BufferGeometry, Color, DynamicDrawUsage, InstancedBufferAttribute, InstancedMesh, LinearFilter, Matrix4, Mesh, NoColorSpace, PerspectiveCamera, PlaneGeometry,
  Quaternion, ShaderMaterial, Vector3, MathUtils,
} from 'three';
import { loadKoi } from './koi.js';
import { loadSpecies } from './species.js';
import { meal, pellets } from './food.js';
import { backFile } from '../files.js';
import { CAUSTIC, FOG, clamp, wrap, picture } from './shared.js';
import META from './scenes.json';


// x to the right, y up, z towards the viewer. Fish that should not live together never share a scene.
// Only a few fish in each: enough to feel alive, never a crowd.
// food: pellet size, how fast it sinks, how many fall and how far apart; at = the depth it falls at when seen from the side
const CAST = {
  bank: { food: { size: 0.145, sink: 0.55, count: 8, spread: 2.1 }, warm: 671, floor: -5, pivot: 33, cau: 0.5, glow: 0.22, water: { surf: 0, k: [0.072, 0.036, 0.062], a: [0.33, 0.42, 0.31], b: [0.23, 0.32, 0.22] }, fish: [
    { kind: 'koi', of: ['kohaku', 'ogon'], size: 1.25, speed: 1.1, ring: { c: [3.6, -2.6, -6.6], r: [3.9, 0.4, 3.3] } },
    { kind: 'comet', n: 1, size: 0.78, speed: 1.15, beat: 1.5, box: [[0, 6.3], [-2.6, -1.8], [0.9, 3]] },
    { kind: 'sarasa', n: 1, size: 0.7, speed: 1, beat: 1.45, box: [[4, 9], [-2.4, -1.7], [-1.6, 0]] },
    { kind: 'guppy', n: 3, size: 0.34, speed: 0.6, beat: 3.2, box: [[8, 11.4], [-1.2, -0.8], [-11, -3]] }] },
  planted: { food: { size: 0.055, sink: 0.36, count: 10, spread: 1, at: -10.9 }, warm: 1172, floor: 0.2, pivot: 12, cau: 1.15, glow: 0.30, fish: [
    { kind: 'comet', n: 1, size: 0.36, speed: 0.62, beat: 1.6, box: [[-0.4, 4.2], [3.2, 3.7], [-12, -10.4]] },
    { kind: 'sarasa', n: 1, size: 0.32, speed: 0.55, beat: 1.5, box: [[0, 3.8], [1.9, 2.3], [-11.4, -10]] },
    { kind: 'cardinal', n: 8, size: 0.19, speed: 0.6, beat: 4.6, burst: true, shoal: { c: [2.0, 4.75, -11.4], r: [1.7, 0.2, 0.9], spread: [0.95, 0.38, 0.6] } },
    { kind: 'guppy', n: 2, size: 0.225, speed: 0.4, beat: 3.6, box: [[0.1, 4.2], [5.7, 6.1], [-12.3, -10.6]] }] },
  pond: { food: { size: 0.145, sink: 0.6, count: 7, spread: 2, at: -22.4 }, warm: 651, floor: 0.3, pivot: 23, cau: 0.55, glow: 0.30, fish: [
    { kind: 'koi', of: ['kohaku', 'showa'], size: 1.12, speed: 1.2, ring: { c: [4.3, 5.6, -22.6], r: [4.5, 1.1, 2.9] } },
    { kind: 'comet', n: 2, size: 0.68, speed: 1.25, beat: 1.6, box: [[-2, 8.5], [8.2, 9.8], [-26, -21]] }] },
  betta: { food: { size: 0.075, sink: 0.4, count: 3, spread: 0.6, at: -17.5 }, floor: null, pivot: 18, cau: 0.7, glow: 0.2, fish: [
    { kind: 'betta', n: 1, size: 0.72, speed: 0.42, rush: 2.1, beat: 1.25, row: 3.6, box: [[0.4, 4.2], [7.1, 8.5], [-18.4, -16.9]] }] },
};

const seeded = (s) => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const ease = (rate, dt) => 1 - Math.exp(-rate * dt);

const image = async (n) => {
  const t = await picture(n);
  t.colorSpace = NoColorSpace; t.generateMipmaps = false; t.minFilter = LinearFilter; return t;
};

/** the rendered plate, pushed out to its real depth so it shifts properly as you look around */
async function plate(file, name, m, u) {
  const { W, H } = m;
  const [back, front, depth] = await Promise.all([image(backFile(file)), image(`${file}-front.webp`), image(`${file}-depth.webp`)]);
  front.premultiplyAlpha = true;
  const c = document.createElement('canvas'), dw = (c.width = depth.image.width), dh = (c.height = depth.image.height), g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(depth.image, 0, 0); const px = g.getImageData(0, 0, dw, dh).data; depth.dispose();
  const at = (s, t) => { let v = 0; const x = clamp(s, 0, 1) * dw - 0.5, y = clamp(t, 0, 1) * dh - 0.5; for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) v += px[(clamp(Math.round(y + j), 0, dh - 1) * dw + clamp(Math.round(x + i), 0, dw - 1)) * 4]; return v / 9 / 255; };
  const [NX, NY] = W > H ? [150, 82] : [82, 150], PAD = 0.07; const pos = [], uv = [], idx = [], hw = (W * m.OV) / 2 / m.f, hh = (H * m.OV) / 2 / m.f;
  const cam = new Vector3(m.cam[0], m.cam[2], -m.cam[1]), q = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), MathUtils.degToRad(m.pitch)), v = new Vector3();
  for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) {
    const s = -PAD + (i / NX) * (1 + 2 * PAD), t = -PAD + (j / NY) * (1 + 2 * PAD), z = 1 / (at(s, t) * (1 / m.near - 1 / m.far) + 1 / m.far);
    v.set((s * 2 - 1) * hw * z, -(t * 2 - 1) * hh * z, -z).applyQuaternion(q).add(cam); pos.push(v.x, v.y, v.z); uv.push(s, 1 - t);
    if (i < NX && j < NY) { const a = j * (NX + 1) + i, b = a + NX + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  }
  const geo = new BufferGeometry(); geo.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); geo.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2)); geo.setIndex(idx);
  const live = { ...u, uMap: { value: back }, uLive: { value: CAST[name].water ? 1 : 0 }, uGlow: { value: CAST[name].glow }, uTop: { value: m.surf ?? 1e4 }, uFloor: { value: CAST[name].floor ?? -1e4 } };
  const bg = new Mesh(geo, new ShaderMaterial({
    uniforms: live, depthTest: false, depthWrite: false,
    vertexShader: 'varying vec2 vUv; varying vec3 vWp; void main(){ vUv = uv; vWp = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec2 vUv; varying vec3 vWp; uniform sampler2D uMap; uniform float uTime, uLive, uGlow, uTop, uFloor, uCauSize; uniform vec3 uSun; ${CAUSTIC} ${FOG}
void main(){
  float far = distance(vWp, cameraPosition), top = smoothstep(uTop - 2.2, uTop - .2, vWp.y);
  vec2 p = vWp.xz, w = vec2(sin(p.x * 1.1 + uTime * .8) + sin(p.y * .7 - uTime * 1.1), sin(p.y * .9 + uTime * .7) + sin(p.x * .6 + p.y * .5 + uTime));
  vec3 rd = normalize(vWp - cameraPosition); vec2 sp = cameraPosition.xz + rd.xz * (-cameraPosition.y / min(rd.y, -.05));
  vec2 g = vec2(cos(sp.x * .9 + sp.y * .5 + uTime * .9) * .5 + cos(sp.x * 1.9 - sp.y * 1.3 - uTime * 1.2) * .3, cos(sp.y * 1.1 - sp.x * .4 + uTime * .8) * .5 + cos(sp.y * 2.3 + sp.x * 1.1 + uTime * 1.4) * .3);
  vec3 c = texture2D(uMap, vUv + w * .0016 * top + g * .0017 * uLive).rgb;
  float cs = caustic((p - uSun.xz / uSun.y * vWp.y) * uCauSize, uTime);
  float low = 1. - smoothstep(uFloor + 1.6, uFloor + 5.5, vWp.y), bright = smoothstep(.16, .55, c.g);
  c *= 1. + (cs - .10) * uGlow * low * bright * exp(-far * uFogK.g * (1. - uLive));
  if (uLive > .5) {
    c = pow(fogged(pow(c, vec3(2.2)), vWp), vec3(1. / 2.2));
    vec3 n = normalize(vec3(-g.x * .10, 1., -g.y * .10)), q = reflect(rd, n);
    float sky = smoothstep(.50, .62, sin(q.x * 5. + 1.) * .5 + sin(q.z * 4. - q.x * 3.) * .5);
    c += vec3(.80, .88, .84) * (.05 + .9 * pow(1. - max(dot(-rd, n), 0.), 5.) + .07 * sky);
  }
  gl_FragColor = vec4(c, 1.); }`,
  }));
  bg.renderOrder = -2; bg.frustumCulled = false;
  const z = m.front, fg = new Mesh(new PlaneGeometry(hw * 2 * z, hh * 2 * z, 1, 1), new ShaderMaterial({
    uniforms: { ...u, uMap: { value: front } }, transparent: true, premultipliedAlpha: true, depthTest: false, depthWrite: false,
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec2 vUv; uniform sampler2D uMap; uniform float uTime;
void main(){ float h = vUv.y * vUv.y; vec2 o = vec2(sin(uTime * .62 + vUv.x * 9. + vUv.y * 2.) * .0055 + sin(uTime * 1.07 + vUv.x * 23.) * .0018, 0.) * h; gl_FragColor = texture2D(uMap, vUv + o); }`,
  }));
  fg.position.set(0, 0, -z).applyQuaternion(q).add(cam); fg.quaternion.copy(q); fg.renderOrder = 8;
  return [bg, fg];
}

/** soft shadows on the bed */
function shadows(n, u) {
  const g = new PlaneGeometry(1, 1); g.rotateX(-Math.PI / 2);
  const a = new InstancedBufferAttribute(new Float32Array(n), 1).setUsage(DynamicDrawUsage); g.setAttribute('dark', a);
  const mesh = new InstancedMesh(g, new ShaderMaterial({
    uniforms: u, transparent: true, depthTest: false, depthWrite: false,
    vertexShader: 'attribute float dark; varying vec2 q; varying float k; uniform vec3 uFogK; void main(){ q = uv * 2. - 1.; vec4 w = instanceMatrix * vec4(position, 1.); k = dark * exp(-uFogK.g * distance(w.xyz, cameraPosition)); gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: 'varying vec2 q; varying float k; void main(){ float r = dot(q, q); gl_FragColor = vec4(.05, .06, .02, k * pow(max(0., 1. - r), 1.6)); }',
  }), n);
  mesh.frustumCulled = false; mesh.renderOrder = -1; mesh.instanceMatrix.setUsage(DynamicDrawUsage);
  const M = new Matrix4(), Q = new Quaternion(), P = new Vector3(), S = new Vector3(), Y = new Vector3(0, 1, 0), sun = u.uSun.value;
  return { mesh, set(i, x, y, z, heading, len, floor) { const h = Math.max(0, y - floor), soft = len * 0.10 + h * 0.10; M.compose(P.set(x - (sun.x / sun.y) * h, floor, z - (sun.z / sun.y) * h), Q.setFromAxisAngle(Y, heading), S.set(len * 0.42 + soft, 1, len * 1.15 + soft)); mesh.setMatrixAt(i, M); a.setX(i, 0.62 / (1 + (h * 0.55) / len)); }, commit() { mesh.instanceMatrix.needsUpdate = true; a.needsUpdate = true; } };
}

/** small fish: each one has its own momentum, tempo and place in the group */
function swimmers(d, set, rnd) {
  const list = [], pick = (b) => b.map(([a, c]) => a + (c - a) * rnd());
  for (let i = 0; i < d.n; i++) {
    const f = { size: d.size * (0.9 + 0.2 * rnd()), tempo: 0.86 + 0.28 * rnd(), phase: rnd() * 6.28, fin: rnd() * 6.28, power: 0.5, omega: 0, turn: 0, pitch: 0, roll: 0, v: d.speed, vy: 0, clock: rnd(), on: rnd() > 0.5 };
    if (d.shoal) { let a; do a = [rnd() * 2 - 1, rnd() * 2 - 1, rnd() * 2 - 1]; while (Math.hypot(...a) > 1); f.slot = a.map((s, k) => s * d.shoal.spread[k]); [f.x, f.y, f.z] = d.shoal.c.map((s, k) => s + f.slot[k]); f.x += d.shoal.r[0]; f.heading = Math.PI; } else { [f.x, f.y, f.z] = pick(d.box); f.to = pick(d.box); f.heading = Math.atan2(f.to[0] - f.x, (f.to[2] - f.z) * 0.5); }
    list.push(f);
  }
  let th = 0;
  const step = (dt, t, all) => {
    let lead, dir;
    if (d.shoal) {
      const { c, r } = d.shoal, e = Math.hypot(Math.sin(th) * r[0], Math.cos(th) * r[2]); th += (d.speed * 0.92 * dt) / e;
      lead = [c[0] + Math.cos(th) * r[0], c[1] + Math.sin(t * 0.21) * r[1], c[2] - Math.sin(th) * r[2]]; dir = Math.atan2(-Math.sin(th) * r[0], -Math.cos(th) * r[2]);
    }
    for (const f of list) {
      const go = f.food, keen = f.keen || 0; // see food.js
      let gx, gy, gz, base = d.speed;
      if (lead) {
        gx = lead[0] + f.slot[0] - f.x; gy = lead[1] + f.slot[1] + 0.12 * Math.sin(t * 0.5 + f.slot[0] * 5) - f.y; gz = lead[2] + f.slot[2] - f.z;
        const ahead = gx * Math.sin(dir) + gz * Math.cos(dir); base *= clamp(1 + ahead * 0.7, 0.45, 1.9);
        gx = gx * 0.9 + Math.sin(dir) * 1.3; gz = gz * 0.9 + Math.cos(dir) * 1.3;
      } else {
        gx = f.to[0] - f.x; gy = f.to[1] - f.y; gz = f.to[2] - f.z;
        if (Math.abs(gx) < f.size * 4) { const b = d.box[0], left = f.x < (b[0] + b[1]) / 2; f.to = pick(d.box); f.to[0] = left ? b[1] - (b[1] - b[0]) * 0.3 * rnd() : b[0] + (b[1] - b[0]) * 0.3 * rnd(); }
        gz *= 0.35; const l = Math.hypot(gx, gz) || 1; gx /= l; gz /= l; // mostly across the view, where a fish looks its best
      }
      if (!lead) base *= 0.72 + 0.34 * Math.sin(t * 0.31 * f.tempo + f.slot0 * 3); // dawdle, then move on
      let near = 1;
      if (go) {
        const x = go.x - f.x, z = go.z - f.z, l = Math.hypot(x, z) || 1, side = Math.abs(wrap(Math.atan2(x, z) - f.heading));
        const past = l < f.size * 1.3 && side > 1.2; // too close to turn on to it: swim on a little first
        gx += ((past ? Math.sin(f.heading) : x / l) * 1.6 - gx) * keen; gz += ((past ? Math.cos(f.heading) : z / l) * 1.6 - gz) * keen;
        gy += (go.y + 0.08 * f.size - f.y - gy) * keen; base += (d.speed * (d.rush || 1) * clamp(0.45 + go.d / (f.size * 2.6), 0.5, 3.6) * (1 - 0.45 * Math.min(1, side / 1.6)) - base) * keen; near = 1 - 0.62 * keen;
      }
      let py = 0;
      for (const { f: o } of all) { // keep a body length apart, and give way to bigger fish of any kind
        if (o === f) continue; const x = f.x - o.x, y = f.y - o.y, z = f.z - o.z, r = Math.hypot(x, y * 1.4, z), R = list.includes(o) ? f.size * (d.burst ? 4.6 : 9) * near : (f.size + o.size) * 4.4 * near;
        if (r < R) { const k = ((R - r) / R) * 1.5 / (r + 0.05); gx += x * k; gz += z * k; py += y * k * 0.3; }
      }
      if (d.burst) { f.clock -= dt; if (f.clock < 0) { f.on = !f.on; f.clock = f.on ? 0.25 + 0.4 * rnd() : 0.3 + 0.6 * rnd(); } } else f.on = Math.sin(t * 0.8 * f.tempo + f.slot0) > -0.2;
      const eager = clamp(Math.abs(f.omega) * 0.35, 0, 0.5);
      f.power += ((f.on ? 1 : d.burst ? 0.28 : 0.55) + eager + 0.45 * keen * Math.min(1, base / d.speed - 0.7) - f.power) * ease(d.burst || go ? 7 : 2, dt);
      f.v += (base * f.tempo * (0.72 + 0.4 * f.power) - f.v) * ease(3, dt);
      const max = (d.burst ? 2.6 : 1.5) * (1 + 1.6 * keen), want = clamp(wrap(Math.atan2(gx, gz) - f.heading) * 2.2, -max, max);
      f.omega += (want - f.omega) * ease(d.burst ? 5 : 2.6, dt); f.heading += f.omega * dt;
      const climb = d.speed * (1 + ((d.rush || 1) - 1) * keen) * (0.32 + 1.1 * keen); f.vy += (clamp(gy * (0.6 + 1.2 * keen) + py, -climb, climb) - f.vy) * ease(1.8 + 2 * keen, dt);
      f.x += Math.sin(f.heading) * f.v * dt; f.z += Math.cos(f.heading) * f.v * dt; f.y += f.vy * dt;
      const k = clamp(f.omega / Math.max(f.v, f.size * 2.4), -(d.burst ? 0.22 : 0.15) / f.size, (d.burst ? 0.22 : 0.15) / f.size); f.turn += (k - f.turn) * ease(d.burst ? 6 : 3, dt);
      f.pitch += (clamp(Math.atan2(f.vy, f.v), -0.26 - 0.4 * keen, 0.26 + 0.4 * keen) - f.pitch) * ease(3, dt); f.roll += (clamp(-f.omega * 0.1, -0.2, 0.2) - f.roll) * ease(4, dt);
      // tempo is added up step by step, so changing speed never makes the tail jump
      f.phase += dt * 6.283 * d.beat * f.tempo * (0.45 + 0.55 * f.power); f.fin += dt * 6.283 * (d.row || d.beat * 0.6) * f.tempo;
    }
  };
  list.forEach((f) => { f.slot0 = f.phase; });
  return { list, step, write() { list.forEach((f, i) => set.set(i, f)); set.commit(); } };
}

/** koi: the skinned model, following a slow loop */
function cruisers(d, kois) {
  const n = kois.length, { c, r } = d.ring, list = kois.map((koi, i) => {
    const a = (i / n) * 6.283 + 0.9, q = 0.82 + 0.18 * ((i * 0.618) % 1) * 2; koi.size = d.size * (1 - 0.07 * i); koi.root.scale.setScalar(koi.size);
    koi.reset(c[0] + Math.cos(a) * r[0] * q, -(c[2] - Math.sin(a) * r[2] * q), a + Math.PI / 2, 0); koi.t = i * 2.3; koi.phase = i * 1.7;
    return { x: koi.x, z: -koi.y, koi, q, y: c[1] + (i - (n - 1) / 2) * r[1] * 0.9, vy: 0, size: koi.size, pitch: 0, heading: koi.phi + Math.PI / 2 };
  });
  return { list, step(dt, t) {
    list.forEach((f, i) => {
      const k = f.koi, q = f.q * (1 + 0.2 * Math.sin(t * 0.11 + i * 2.4)), x = (k.x - c[0]) / (r[0] * q), y = (k.y + c[2]) / (r[2] * q), a = Math.atan2(y, x), rad = Math.hypot(x, y);
      const tx = -Math.sin(a) * r[0], ty = Math.cos(a) * r[2], pull = clamp((rad - 1) * 1.4, -0.8, 0.8), l = Math.hypot(tx, ty);
      const goal = c[1] + (i - (n - 1) / 2) * r[1] * 0.9 + Math.sin(t * 0.17 + i * 2.1) * r[1] * 0.5;
      let want = Math.atan2(ty / l - Math.sin(a) * pull, tx / l - Math.cos(a) * pull), pace = d.speed * (0.9 + 0.22 * Math.sin(t * 0.19 + i * 2.2)), rise = clamp((goal - f.y) * 0.4, -0.22, 0.22);
      const go = f.food, keen = f.keen || 0;
      if (go) {
        const X = go.x - k.x, Y = -go.z - k.y, L = Math.hypot(X, Y), side = Math.abs(wrap(Math.atan2(Y, X) - k.phi));
        let to = Math.atan2(Y, X); if (L < f.size * 2.6 && side > 0.9) to = k.phi; // too close to turn on to it: swim on a little first
        for (const o of list) if (o !== f) { const ox = k.x - o.x, oy = k.y + o.z, D = Math.hypot(ox, oy); if (D < f.size * 2.6 && Math.abs(f.y - o.y) < f.size) { to += clamp(wrap(Math.atan2(oy, ox) - to), -0.7, 0.7) * (1 - D / (f.size * 2.6)); rise += (f.y >= o.y ? 0.35 : -0.35); } }
        want = k.phi + wrap(want - k.phi) * (1 - keen) + wrap(to - k.phi) * keen; pace += (d.speed * clamp(0.65 + go.d / (f.size * 2.4), 0.7, 3.1) - pace) * keen;
        rise += (clamp((go.y + 0.08 * f.size - f.y) * 1.5, -1.3, 1.3) - rise) * keen;
      }
      f.vy += (rise - f.vy) * ease(1.2 + 2.2 * keen, dt); f.y += f.vy * dt; if (f.y > d.top) { f.y = d.top; f.vy = Math.min(0, f.vy); }
      f.pitch += (clamp(Math.atan2(f.vy, Math.max(pace, d.speed)), -0.5, 0.5) - f.pitch) * ease(keen > 0.05 ? 5 : 60, dt); k.pitch = f.pitch; k.root.position.y = f.y;
      k.step(dt, want, pace, 1 + 0.35 * keen, 1.7 - 0.3 * keen); k.jaw.value = f.gape || 0;
      f.x = k.x; f.z = -k.y; f.heading = k.phi + Math.PI / 2;
    });
  }, write() {} };
}

export function habitat({ scene, sun, uniforms, coarse }) {
  // phones get their own tall version of each place, with calm water behind the heading
  const phone = matchMedia('(max-width: 599px)'), key = (name) => (phone.matches ? `${name}-tall` : name);
  const cam = new PerspectiveCamera(40, 1, 1, 200), ready = {}, sets = {}; let cur = null, tag = null, pool = null, stocked = null;
  const load = (name, id = key(name)) => ready[id] ??= (async () => {
    const m = META[id], def = CAST[name], rnd = seeded(name.length * 77 + 5);
    const u = uniforms;
    const parts = await Promise.all([plate(id, name, m, u), ...def.fish.map(async (d) => (d.kind === 'koi'
      ? { d, kois: await Promise.all(d.of.map((v) => loadKoi(u, v))) }
      : { d, set: await loadSpecies(d.kind, coarse && d.n > 12 ? 16 : d.n, u) }))]);
    const s = { m, def, meshes: [...parts[0]], groups: [] };
    for (const p of parts.slice(1)) {
      p.d.top = (def.water ? def.water.surf : m.surf) - p.d.size * 0.62;
      const g = p.kois ? cruisers(p.d, p.kois) : swimmers({ ...p.d, n: p.set.count }, p.set, rnd);
      g.kind = p.d.kind; s.groups.push(g); s.meshes.push(...(p.kois ? p.kois.map((k) => k.root) : [p.set.group]));
    }
    s.all = s.groups.flatMap((g) => g.list.map((f) => ({ f, kind: g.kind })));
    s.fish = s.all.map(({ f }) => f);
    s.meal = meal({ ...def.food, surf: def.water ? def.water.surf : m.surf, floor: def.floor, above: !!def.water, onSplash: (p) => api.onSplash?.(p) });
    if (def.floor !== null) { s.sh = shadows(s.all.length, u); s.meshes.push(s.sh.mesh); }
    s.t = 0; s.step = (dt) => { s.t += dt; if (s.meal.list.length || s.hungry) { s.meal.step(dt, s.fish); s.hungry = s.fish.some((f) => f.keen > 0.002 || f.gape > 0.002 || f.chew); } for (const g of s.groups) { g.step(dt, s.t, s.all); g.write(); } if (s.sh) { s.all.forEach(({ f }, i) => s.sh.set(i, f.x, f.y, f.z, f.heading, f.size * 4, def.floor)); s.sh.commit(); } };
    for (let i = 0; i < (def.warm || 240); i++) s.step(1 / 30); // everyone already under way; the still image is this exact moment
    return (sets[id] = s);
  })().catch((e) => { delete ready[id]; throw e; });

  const look = { az: 0, want: 0, el: 0, wantEl: 0, push: 0 }, base = new Vector3(), pivot = new Vector3(), off = new Vector3(), q0 = new Quaternion(), X = new Vector3(1, 0, 0), Y = new Vector3(0, 1, 0), qa = new Quaternion(), right = new Vector3();
  const api = {
    cam, look, load, get name() { return cur; }, get set() { return sets[tag]; }, get stale() { return tag !== key(cur); },
    show(name) {
      if (tag) scene.remove(...sets[tag].meshes);
      const id = sets[key(name)] ? key(name) : Object.keys(sets).find((k) => k.startsWith(name)), s = sets[id], { m, def } = s, w = def.water; cur = name; tag = id; scene.add(...s.meshes);
      uniforms.uSun.value.set(m.sun[0], m.sun[2], -m.sun[1]).normalize(); sun.position.copy(uniforms.uSun.value).multiplyScalar(10);
      const F = w || m.fog; uniforms.uFogK.value.fromArray(F.k); uniforms.uFogA.value.fromArray(F.a); uniforms.uFogB.value.fromArray(F.b); uniforms.uFogY.value = w ? 0 : m.fog.y;
      uniforms.uSurf.value = w ? w.surf : 1e4; uniforms.uCauSize.value = def.cau;
      base.set(m.cam[0], m.cam[2], -m.cam[1]); q0.setFromAxisAngle(X, MathUtils.degToRad(m.pitch)); pivot.set(0, 0, -def.pivot).applyQuaternion(q0).add(base);
      look.az = look.want = look.el = look.wantEl = 0;
    },
    frame(w, h) {
      const m = META[tag], { W, H } = m, s = Math.max(w / W, h / H), fw = W * s, fh = H * s;
      cam.fov = MathUtils.radToDeg(2 * Math.atan(H / 2 / m.f)); cam.aspect = W / H; cam.setViewOffset(fw, fh, (fw - w) * 0.5, (fh - h) * (H > W ? 1 : 0.5), w, h); cam.updateProjectionMatrix();
    },
    tick(dt) { const s = sets[tag]; s.step(dt); if (pool) s.meal.write(pool); const k = ease(5, dt); look.az += (look.want - look.az) * k; look.el += (look.wantEl - look.el) * k; },
    place(drift = 0) {
      const az = MathUtils.degToRad(look.az + drift), el = MathUtils.degToRad(look.el);
      off.copy(base).sub(pivot); right.set(1, 0, 0); off.applyAxisAngle(right, -el).applyAxisAngle(Y, -az); off.multiplyScalar(1 - look.push);
      cam.position.copy(pivot).add(off); cam.quaternion.setFromAxisAngle(Y, -az).multiply(qa.setFromAxisAngle(X, -el)).multiply(q0); cam.updateMatrixWorld();
    },
    /** the pellets, fetched once the fish are already swimming */
    stock: () => (stocked ??= pellets(uniforms).then((p) => { pool = p; scene.add(p.group); }).catch(() => { stocked = null; })),
    /** a tap on the water drops a pinch of food there */
    feed(x, y, w, h) {
      const s = sets[tag], F = s.def.food; if (!pool) return false;
      const p = new Vector3((x / w) * 2 - 1, 1 - (y / h) * 2, 0.5).unproject(cam).sub(cam.position), c = cam.position, above = !!s.def.water, k = above ? (s.def.water.surf - c.y) / p.y : (F.at - c.z) / p.z;
      if (!(k > 0)) return false; p.multiplyScalar(k).add(c);
      s.meal.drop(p.x, above ? 0 : clamp(p.y, (s.def.floor ?? -1e4) + F.size * 20, s.m.surf - F.size * 4), p.z, F.count, F.spread); return true;
    },
    /** where a point in the scene is on the canvas */
    onCanvas(q, w, h) { const p = new Vector3(q.x, q.y, q.z).project(cam); return [((p.x + 1) / 2) * w, ((1 - p.y) / 2) * h]; },
    fogColor: (name) => { const F = CAST[name].water || META[name].fog; return `#${new Color(...F.a.map((v, i) => (v + F.b[i]) / 2)).getHexString()}`; },
  };
  return api;
}
