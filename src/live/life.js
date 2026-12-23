// Above the water: frogs on the lily leaves and dragonflies over the pond (both made in Blender by pond_life.py).
import { BufferAttribute, BufferGeometry, DirectionalLight, DoubleSide, Color, Group, HemisphereLight, Mesh, MeshStandardMaterial, PlaneGeometry, Scene, ShaderMaterial, Vector3 } from 'three';
import { clamp, model, texture, wrap } from './shared.js';
import { shadows } from './swim.js';
import { leafMotion } from './wind.js';
import { cut } from '../files.js';

const TOP = -0.648, WATER = -0.66, FROG = 0.21, FLY = 0.24; // metres
const TALLCUT = cut() === 'tall';
// the broad leaves of kerala.py: x, z, radius, and their number there, which gives the way the slit points. A frog sits a little clear of the slit
const leafAt = (x, z, r, i) => ({ x: x - Math.cos(i * 1.9) * r * 0.25, z: z + Math.sin(i * 1.9) * r * 0.25 });
const HOMES = [[leafAt(-2.75, 8.05, 0.33, 0), leafAt(-3.55, 8.75, 0.31, 1), leafAt(-2.45, 9.15, 0.28, 2)], [leafAt(2.9, 8.2, 0.33, 3), leafAt(3.5, 9.05, 0.30, 4)], [leafAt(-1.35, 12.3, 0.32, 5), leafAt(-0.55, 12.9, 0.28, 6)]];
// where a dragonfly can rest: two flowers, and the rims of leaves
const PERCH = [[-3.0, -0.485, 9.33], [-0.9, -0.485, 12.42], [-3.37, TOP + 0.042, 8.91], [-2.31, TOP + 0.042, 9.33], [2.72, TOP + 0.042, 8.02]];
const soft = (a, b, t) => { const k = clamp((t - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); }, any = (a, b) => a + Math.random() * (b - a), ease = (k, dt) => 1 - Math.exp(-dt * k);
const still = { dx: 0, dy: 0, dz: 0, turn: 0, tipX: 0, tipZ: 0 }, one = { ...still }, two = { ...still };
/** what the leaf under x, z does just now; places in here are those of a pond without wind, and this is added when drawing */
const ride = (x, z, out) => leafMotion(x, z, out) || Object.assign(out, still);

/** a beating wing is a blur, not a flicker: seven thin copies spread over the stroke, folding into one when it rests */
const STROKE = 7;
const fan = (g) => {
  const n = g.attributes.position.count, k = g.index.count, out = new BufferGeometry(), ghost = new Float32Array(n * STROKE), index = new Uint16Array(k * STROKE);
  for (const name of ['position', 'normal', 'uv']) { const a = g.attributes[name], s = a.itemSize, v = new Float32Array(n * STROKE * s); for (let i = 0; i < n * STROKE; i++) for (let c = 0; c < s; c++) v[i * s + c] = a.getComponent(i % n, c); out.setAttribute(name, new BufferAttribute(v, s)); }
  for (let j = 0; j < STROKE; j++) { ghost.fill(j === STROKE >> 1 ? 0 : Math.sin((j / (STROKE - 1) - 0.5) * Math.PI), j * n, (j + 1) * n); for (let i = 0; i < k; i++) index[j * k + i] = g.index.getX(i) + j * n; }
  out.setAttribute('ghost', new BufferAttribute(ghost, 1)); out.setIndex(new BufferAttribute(index, 1)); return out;
};
const wingcoat = (map) => {
  const m = new MeshStandardMaterial({ map, transparent: true, side: DoubleSide, depthWrite: false, forceSinglePass: true, roughness: 0.5 }); m.userData.beat = { value: 1 };
  m.onBeforeCompile = (s) => {
    s.uniforms.uBeat = m.userData.beat;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float ghost; uniform float uBeat; varying float vThin;').replace('#include <begin_vertex>', '#include <begin_vertex>\nfloat q = ghost * uBeat * .50 * sign(position.x), qc = cos(q), qs = sin(q); transformed.xy = vec2(qc * transformed.x - qs * transformed.y, qs * transformed.x + qc * transformed.y); vThin = mix(abs(ghost) < .01 ? 1.35 : 0., .36, uBeat);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vThin;').replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.a *= vThin;');
  };
  m.customProgramCacheKey = () => 'wing'; return m;
};

export async function life({ water, sun, drop, bed }) {
  const [frogs, flies, wing] = await Promise.all([model('frog.glb'), model('dragonfly.glb'), texture('wing.webp')]);
  const scene = new Scene(), light = new DirectionalLight(new Color(1, 0.88, 0.7), 3.2); light.position.copy(sun); scene.add(light, new HemisphereLight(new Color(0.86, 0.95, 1), new Color(0.22, 0.27, 0.12), 1.5));
  let eye = null; scene.onBeforeRender = (r, s, c) => { eye = c; }; const at = new Vector3(), seen = (x, y, z, edge = 0.9) => !eye || Math.abs(at.set(x, y, z).project(eye).x) < edge;
  const parts = (g) => { const p = {}; g.traverse((o) => { p[o.name] = o; o.frustumCulled = false; }); return p; };
  // a soft patch of shade under a sitting animal
  const patch = new PlaneGeometry(1, 1).rotateX(-Math.PI / 2), shade = () => { const m = new Mesh(patch, new ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { k: { value: 0.6 } }, vertexShader: 'varying vec2 q; void main(){ q = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec2 q; uniform float k; void main(){ float r = dot(q, q); gl_FragColor = vec4(.01, .015, .005, 1.) * k * pow(max(0., 1. - r), 1.3); }', premultipliedAlpha: true })); m.renderOrder = -1; scene.add(m); return m; };

  /* ---- frogs: they sit and breathe, shuffle round a little, and now and then leap to another leaf */
  const damp = new MeshStandardMaterial({ vertexColors: true, roughness: 0.34 }), PUSH = 0.34; // seconds spent gathering
  const F = HOMES.map((all, i) => {
    const home = i === 0 && TALLCUT ? [all[2], all[0]] : all, h = [1.9, -1.2, 0.4][i];
    const g = frogs.scene.clone(true), p = parts(g), root = new Group(); g.traverse((o) => { if (o.isMesh) o.material = damp; }); root.add(g); root.scale.setScalar(FROG * [1, 1.08, 1.05][i]); root.rotation.order = 'YXZ'; scene.add(root);
    // jump: seconds into a leap, -1 when sitting; step: how far through one shuffle, 1 when still
    return { home, at: 0, p, root, shade: shade(), x: home[0].x, z: home[0].z, x0: 0, z0: 0, x1: 0, z1: 0, far: 0, T: 0.5, h, turn: h, h0: h, dh: 0, step: 1, pause: 0, wait: any(7, 13) + i * 9, look: any(4, 9), jump: -1, going: false, off: false, landed: false, sag: 0, seed: i * 2.1 };
  });
  /** make for another leaf; from a fright, the one furthest from (x, z) */
  const leap = (f, x, z) => {
    if (f.jump >= 0 || f.going) return; const n = f.home.length; let to = (f.at + 1 + Math.floor(Math.random() * (n - 1))) % n;
    if (x !== undefined) f.home.forEach((q, i) => { if (i !== f.at && Math.hypot(q.x - x, q.z - z) > Math.hypot(f.home[to].x - x, f.home[to].z - z)) to = i; });
    f.at = to; f.x0 = f.x; f.z0 = f.z; f.x1 = f.home[to].x + any(-0.03, 0.03); f.z1 = f.home[to].z + any(-0.03, 0.03); f.far = Math.hypot(f.x1 - f.x, f.z1 - f.z); f.T = Math.sqrt(0.29 * f.far) + 0.06; f.turn = f.h + wrap(Math.atan2(f.x1 - f.x, f.z1 - f.z) - f.h); f.going = true; f.pause = 0;
  };
  const legs = (p, k) => {
    p.thighL.rotation.y = -2.32 + 2.02 * k; p.shankL.rotation.y = 2.88 - 2.66 * k; p.footL.rotation.y = -2.64 + 2.54 * k;
    p.thighR.rotation.y = 2.32 - 2.02 * k; p.shankR.rotation.y = -2.88 + 2.66 * k; p.footR.rotation.y = 2.64 - 2.54 * k;
  };
  const frog = (f, dt, t) => {
    let out = 0, up = 0, tilt = 0, crouch = 0, dry = 1; const m = one;
    if (f.jump >= 0) { // gather, push off, fly, land
      f.jump += dt; const a = clamp((f.jump - PUSH) / f.T, 0, 1), end = PUSH + f.T, high = 0.2 * f.far, steep = Math.atan(0.8) * 0.8; f.x = f.x0 + (f.x1 - f.x0) * a; f.z = f.z0 + (f.z1 - f.z0) * a; up = 4 * a * (1 - a) * high;
      ride(f.x0, f.z0, one); ride(f.x1, f.z1, two); for (const n in one) one[n] += (two[n] - one[n]) * a; // off one moving leaf, on to another
      crouch = soft(0, 0.2, f.jump) * (1 - soft(PUSH - 0.08, PUSH + 0.04, f.jump)); out = soft(PUSH - 0.06, PUSH + 0.10, f.jump) * (1 - soft(PUSH + f.T * 0.5, end + 0.05, f.jump)); tilt = -steep * soft(PUSH - 0.16, PUSH, f.jump) * (1 - 1.45 * a) * (1 - soft(end, end + 0.2, f.jump));
      dry = 1 - 0.8 * soft(0.16, 0.34, Math.min(a, 1 - a) * f.far);
      if (a > 0 && !f.off) { f.off = true; drop(f.x0, f.z0, 0.3); } if (a >= 1 && !f.landed) { f.landed = true; f.sag = 1; drop(f.x, f.z, 0.5); for (const d of D) if (d.sit && Math.hypot(d.x - f.x, d.z - f.z) < 0.6) dart(d, f.x, f.z); }
      if (f.jump > end + 0.25) { f.jump = -1; f.off = f.landed = false; f.turn = f.h; f.wait = seen(f.x, TOP, f.z, 0.96) ? any(22, 50) : any(8, 14); f.look = any(3, 7); }
    } else {
      ride(f.x, f.z, m); if ((f.wait -= dt) < 0) leap(f); if (!f.going && (f.look -= dt) < 0) { f.look = any(5, 15); f.turn = f.h + any(-0.6, 0.6); }
      // it turns the way frogs do: in short shuffles, lifting its feet, with a rest between
      if (f.step < 1) { f.step = Math.min(1, f.step + dt / 0.24); f.h = f.h0 + f.dh * soft(0.1, 0.9, f.step); const s = Math.sin(f.step * Math.PI); out = 0.07 * s; up = 0.010 * s; if (f.step === 1) f.pause = f.going ? any(0.05, 0.16) : any(0.3, 0.9); }
      else if ((f.pause -= dt) < 0) { const left = wrap(f.turn - f.h); if (Math.abs(left) > 0.05) { f.step = 0; f.h0 = f.h; f.dh = clamp(left, -0.75, 0.75); } else if (f.going) { f.going = false; f.jump = 0; } }
    }
    f.sag *= Math.exp(-dt * 9); const calm = 0.35 + 0.65 * soft(-0.5, 0.3, Math.sin(t * 0.45 + f.seed)), breath = Math.sin(t * 7 + f.seed) * calm, s = f.root.scale.x, h = up + 0.03, x = f.x + m.dx, z = f.z + m.dz, y = TOP + m.dy, H = f.h + m.turn, c = Math.cos(H), n = Math.sin(H);
    legs(f.p, out); f.root.position.set(x, y + up + 0.004, z); f.root.rotation.set(tilt - m.tipX * n - m.tipZ * c, H, m.tipX * c - m.tipZ * n); f.p.body.scale.set(1 + 0.008 * breath, 1 + 0.022 * breath - 0.13 * crouch - 0.12 * f.sag, 1);
    f.shade.position.set(x - (sun.x / sun.y) * h, y + 0.002, z - (sun.z / sun.y) * h); f.shade.rotation.y = H; f.shade.scale.set(s * (1 + up), 1, s * (1.25 + up)); f.shade.material.uniforms.k.value = (0.62 / (1 + up * 5)) * dry;
  };

  /* ---- dragonflies: hang in the air, dart, hang again; often they rest a while, sometimes one taps the water with its tail */
  const casts = TALLCUT ? [{ body: '#b3200f', home: [-1.2, 8.6], r: [1.0, 0.7] }, { body: '#2f5f8f', home: [-0.2, 8.5], r: [0.9, 0.6] }] // below the words
    : [{ body: '#b3200f', home: [-1.7, 9.4], r: [1.5, 1.3] }, { body: '#2f5f8f', home: [0.7, 8.2], r: [1.2, 0.6] }, { body: '#b8421a', home: [-1.9, 11.6], r: [1.4, 1.2] }];
  const high = TALLCUT ? 0.15 : 0.5, sheets = {};
  const D = casts.map((d, i) => {
    const g = flies.scene.clone(true), p = parts(g), root = new Group(), coat = new MeshStandardMaterial({ vertexColors: true, color: d.body, roughness: 0.3 }), film = wingcoat(wing);
    g.traverse((o) => { if (!o.isMesh) return; const w = /^(fore|hind)/.test(o.name); o.material = w ? film : coat; if (w) { o.geometry = sheets[o.name] ??= fan(o.geometry); o.renderOrder = 2; } }); root.add(g); root.scale.setScalar(FLY * [1, 0.94, 0.9][i]); root.rotation.order = 'YXZ'; scene.add(root);
    const [x, z] = d.home; return { ...d, p, root, film, x, y: 0, z, x0: x, y0: 0, z0: z, x1: x, y1: 0, z1: z, far: 0, arc: 0, t: 0, T: 0.01, hang: any(0.5, 3), glance: 1, h: i * 2, turn: i * 2, lean: 0, roll: 0, beat: 1, seed: i * 3.3, sit: false, dip: false, taps: 0, spot: null };
  });
  const sh = shadows(D.length, water);
  const goal = (d) => { // mostly a short hop, now and then right across its stretch of water
    const short = Math.random() < 0.6; for (let i = 0; i < 5; i++) { const x = short ? d.x + any(-0.6, 0.6) : d.home[0] + any(-1, 1) * d.r[0], z = short ? d.z + any(-0.45, 0.45) : d.home[1] + any(-1, 1) * d.r[1]; d.x1 = clamp(x, d.home[0] - d.r[0], d.home[0] + d.r[0]); d.z1 = clamp(z, d.home[1] - d.r[1], d.home[1] + d.r[1]); d.y1 = clamp(short ? d.y + any(-0.15, 0.2) : any(-0.35, high), -0.4, high); if (seen(d.x1, d.y1, d.z1)) break; }
  };
  const dart = (d, x, z) => { // away from (x, z) when something startled it
    const scared = x !== undefined, n = Math.random(), was = d.sit; d.x0 = d.x; d.y0 = d.y; d.z0 = d.z; d.dip = d.sit = false; d.spot = null; d.arc = was ? 0.08 : 0; d.glance = any(0.8, 2);
    if (!scared && !was && n < 0.42) { const s = PERCH[Math.floor(Math.random() * PERCH.length)]; if (Math.hypot(s[0] - d.x, s[2] - d.z) < 2.6 && seen(...s) && !D.some((o) => o.spot === s) && !F.some((f) => Math.hypot(f.x - s[0], f.z - s[2]) < 0.2)) { d.spot = s; d.sit = true; d.x1 = s[0]; d.y1 = s[1]; d.z1 = s[2]; d.arc = 0.12; } }
    if (!d.sit) { goal(d); if (scared) { const a = Math.atan2(d.x - x, d.z - z) + any(-0.5, 0.5), q = any(0.8, 1.2); d.x1 = clamp(d.x + Math.sin(a) * q, d.home[0] - d.r[0] - 0.3, d.home[0] + d.r[0] + 0.3); d.z1 = clamp(d.z + Math.cos(a) * q, d.home[1] - d.r[1] - 0.3, d.home[1] + d.r[1] + 0.3); d.y1 = clamp(d.y + any(0.2, 0.4), -0.1, 0.5); } else if (n > 0.9 && !was) { d.x1 = d.home[0] + any(-0.6, 0.6); d.z1 = d.home[1] + any(-0.4, 0.4); d.y1 = WATER + 0.10; d.dip = true; d.taps = 0; } }
    d.far = Math.hypot(d.x1 - d.x, d.y1 - d.y, d.z1 - d.z); d.T = scared ? 0.3 + d.far * 0.3 : d.sit ? 0.7 + d.far * 0.5 : 0.4 + d.far * 0.42; d.t = scared ? 0 : -0.13; d.hang = d.sit ? any(7, 18) : d.dip ? 0.95 : any(1.2, 4); if (Math.hypot(d.x1 - d.x, d.z1 - d.z) > 0.12) d.turn = Math.atan2(d.x1 - d.x, d.z1 - d.z);
  };
  const fly = (d, i, dt, t) => {
    d.t += dt; const a = clamp(d.t / d.T, 0, 1), k = a * a * a * (a * (a * 6 - 15) + 10), pull = (60 * a * (1 - a) * (1 - 2 * a) * d.far) / (d.T * d.T), still = d.sit && a >= 1, m = ride(d.x1, d.z1, two), on = d.sit ? k : (d.rode ?? 0) * (1 - k); let tap = 0; if (d.sit) d.rode = k; else if (a >= 1) d.rode = 0; // it comes down on the leaf where the wind has put it, and leaves from there
    d.x = d.x0 + (d.x1 - d.x0) * k; d.y = d.y0 + (d.y1 - d.y0) * k + d.arc * 4 * k * (1 - k); d.z = d.z0 + (d.z1 - d.z0) * k;
    if (a >= 1) {
      if (d.dip) { tap = Math.exp(-(((d.hang - 0.65) / 0.08) ** 2)) + Math.exp(-(((d.hang - 0.25) / 0.08) ** 2)); if (d.hang < (d.taps ? 0.25 : 0.65) && d.taps < 2) { d.taps++; drop(d.x - Math.sin(d.h) * 0.10, d.z - Math.cos(d.h) * 0.10, 0.24); } }
      else if (!still && (d.glance -= dt) < 0) { d.glance = any(0.9, 2.5); d.turn = d.h + any(-0.8, 0.8); }
      if ((d.hang -= dt) < 0) dart(d);
    }
    d.beat += ((still ? 0 : 1) - d.beat) * ease(still ? 7 : 16, dt); const b = d.beat, yaw = clamp(wrap(d.turn - d.h) * ease(9, dt), -11 * dt, 11 * dt); d.h += yaw; d.lean += (clamp(pull * 0.035, -0.3, 0.4) - d.lean) * ease(10, dt); d.roll += (clamp((-yaw / dt) * 0.07, -0.45, 0.45) - d.roll) * ease(10, dt);
    if (d.sit) { d.mx = m.dx; d.my = m.dy; d.mz = m.dz; } const px = d.x + (d.mx ?? 0) * on, py = d.y + (d.my ?? 0) * on, pz = d.z + (d.mz ?? 0) * on;
    d.root.position.set(px + b * 0.022 * Math.sin(t * 2.3 + d.seed), py + b * (1 - tap) * 0.024 * Math.sin(t * 3.1 + d.seed * 2) - 0.034 * tap, pz + b * 0.020 * Math.sin(t * 1.9 + d.seed * 3)); d.root.rotation.set((d.lean - 0.05) * b + 0.10 * (1 - b) - 0.52 * tap, d.h, d.roll + 0.04 * Math.sin(t * 1.7 + d.seed) * b);
    // at rest the wings are held forward and a little down
    const down = 0.12 * b + (1 - b) * (-0.13 + 0.035 * Math.sin(t * 0.9 + d.seed)), ahead = (1 - b) * 0.22; d.film.userData.beat.value = b; d.p.foreL.rotation.set(0, -ahead, down); d.p.foreR.rotation.set(0, ahead, -down); d.p.hindL.rotation.set(0, -ahead * 0.35, down); d.p.hindR.rotation.set(0, ahead * 0.35, -down);
    sh.set(i, d.x, d.y, d.z, d.h, FLY * 0.9, bed(d.x, d.z) + 0.03);
  };
  return {
    scene, shade: sh.mesh, frogs: F, flies: D,
    tick(dt, t) { for (const f of F) frog(f, dt, t); for (let i = 0; i < D.length; i++) fly(D[i], i, dt, t); sh.commit(); },
    /** someone touched the water here: whoever is close moves off. A dragonfly in the air counts where it is seen, not where it is */
    startle(x, z) {
      for (const f of F) if (Math.hypot(f.x - x, f.z - z) < 0.75) leap(f, x, z);
      for (const d of D) { const s = eye ? (eye.position.y - WATER) / (eye.position.y - d.y) : 1, px = eye ? eye.position.x + (d.x - eye.position.x) * s : d.x, pz = eye ? eye.position.z + (d.z - eye.position.z) * s : d.z; if (Math.hypot(px - x, pz - z) < 0.8 && d.t > d.T * 0.6) dart(d, x, z); }
    },
  };
}
