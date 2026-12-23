// How the pond fish move: each has its own momentum, keeps its distance, and goes for food.
import { DynamicDrawUsage, InstancedBufferAttribute, InstancedMesh, Matrix4, PlaneGeometry, Quaternion, ShaderMaterial, Vector3 } from 'three';
import { clamp, wrap } from './shared.js';

export const seeded = (s) => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
export const ease = (rate, dt) => 1 - Math.exp(-rate * dt);

/** soft shadows on the bed */
export function shadows(n, u) {
  const g = new PlaneGeometry(1, 1); g.rotateX(-Math.PI / 2);
  const a = new InstancedBufferAttribute(new Float32Array(n), 1).setUsage(DynamicDrawUsage); g.setAttribute('dark', a);
  const mesh = new InstancedMesh(g, new ShaderMaterial({
    uniforms: u, transparent: true, depthWrite: false,
    vertexShader: 'attribute float dark; varying vec2 q; varying float k; uniform vec3 uFogK; uniform float uSurf; void main(){ q = uv * 2. - 1.; vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.); k = dark * exp(-uFogK.g * .05 * distance(w.xyz, cameraPosition) * clamp((uSurf - w.y) / (cameraPosition.y - w.y), 0., 1.)); gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: 'varying vec2 q; varying float k; void main(){ gl_FragColor = vec4(.008, .012, .005, k * (1. - smoothstep(.1, 1., length(q)))); }',
  }), n);
  mesh.frustumCulled = false; mesh.renderOrder = -1; mesh.instanceMatrix.setUsage(DynamicDrawUsage);
  const M = new Matrix4(), Q = new Quaternion(), P = new Vector3(), S = new Vector3(), Y = new Vector3(0, 1, 0), sun = u.uSun.value;
  return { mesh, set(i, x, y, z, heading, len, floor) { const h = Math.max(0, y - floor), soft = len * 0.08 + h * 0.07; M.compose(P.set(x - (sun.x / sun.y) * h, floor, z - (sun.z / sun.y) * h), Q.setFromAxisAngle(Y, heading), S.set(len * 0.44 + soft, 1, len * 1.25 + soft)); mesh.setMatrixAt(i, M); a.setX(i, 0.86 / (1 + (h * 0.15) / len)); }, commit() { mesh.instanceMatrix.needsUpdate = true; a.needsUpdate = true; } };
}

/** how near two bodies are, each taken as a straight rod from nose to tail root; `out` gets the way from b to a, and how far back along a it is (0 nose, 1 tail) */
const out = { x: 0, y: 0, z: 0, d: 0, s: 0 }, FRONT = 0.8, BACK = 2.9, A = [], C = [];
const rod = (f, r) => { const l = f.len ?? f.size, p = Math.sin(f.pitch || 0), h = f.heading - (f.turn || 0) * BACK * l * 0.5; r[0] = f.x + Math.sin(f.heading) * FRONT * l; r[1] = f.y + p * FRONT * l; r[2] = f.z + Math.cos(f.heading) * FRONT * l; r[3] = f.x - Math.sin(h) * BACK * l - r[0]; r[4] = f.y - p * BACK * l - r[1]; r[5] = f.z - Math.cos(h) * BACK * l - r[2]; };
const rods = (a, b) => {
  rod(a, A); rod(b, C); const rx = A[0] - C[0], rz = A[2] - C[2], aa = A[3] * A[3] + A[5] * A[5] + 1e-6, bb = C[3] * C[3] + C[5] * C[5] + 1e-6, k = A[3] * C[3] + A[5] * C[5], c = A[3] * rx + A[5] * rz, f = C[3] * rx + C[5] * rz, w = aa * bb - k * k;
  let s = w > 1e-3 * aa * bb ? clamp((k * f - c * bb) / w, 0, 1) : 0.5; const t = clamp((k * s + f) / bb, 0, 1); s = clamp((k * t - c) / aa, 0, 1);
  out.x = rx + A[3] * s - C[3] * t; out.z = rz + A[5] * s - C[5] * t; out.y = A[1] + A[4] * s - C[1] - C[4] * t; out.d = Math.hypot(out.x, out.z); out.s = s; return out;
};

/**
 * Fish of one kind, in small parties. Each party follows a point that wanders over the box d.roam ([x0, x1], [z0, z1]);
 * every fish keeps its own place, tempo and depth around it. d.floor(x, z) is the bed, d.shoal(x, z, need, to) the way back to deep enough water;
 * leads is shared by all kinds, so that the parties go to different parts of the pond; solids are things to swim around. d.big: heavy fish, slower in everything.
 */
export function swimmers(d, set, rnd, leads = [], solids = []) {
  const list = [], [[x0, x1], [z0, z1]] = d.roam, any = (a, b) => a + (b - a) * rnd(), IN = 4, big = !!d.big, BODY = 0.36; // IN: how far inside the box the parties keep; BODY: half the width of a fish of size 1
  const spot = (g) => { // somewhere else: a fair way off, not straight behind, not where another party is; and one party stays near the place where food falls
    const alone = d.haunt && !leads.some((o) => o !== g && !o.big && Math.hypot(o.to[0] - d.haunt[0], o.to[1] - d.haunt[1]) < 13);
    let best, most = -1e9;
    for (let i = 0; i < 9; i++) { const x = any(x0 + IN, x1 - IN), z = any(z0 + IN, z1 - IN), l = Math.hypot(x - g.x, z - g.z), side = Math.abs(wrap(Math.atan2(x - g.x, z - g.z) - g.h));
      let score = Math.min(l, 32) * 0.6 - side * (big ? 7 : 4) + rnd() * 9; if (alone && !big) score -= Math.hypot(x - d.haunt[0], z - d.haunt[1]) * 1.1; for (const o of leads) if (o !== g) score -= Math.max(0, 24 - Math.min(Math.hypot(x - o.x, z - o.z), Math.hypot(x - o.to[0], z - o.to[1]))) * 0.9; if (score > most) { most = score; best = [x, z]; } }
    return best;
  };
  const parties = d.parties.map(({ n, at: [x, z], h }) => { const g = { x, z, h, w: 0, v: d.speed, n, lag: 0, to: [x, z], seed: rnd() * 6.28, deep: d.deep[0], big }; leads.push(g); return g; }); for (const g of parties) g.to = spot(g);
  for (const g of parties) for (let i = 0; i < g.n; i++) {
    const a = g.seed + (i / g.n) * 6.283 + any(-0.4, 0.4), r = big ? 0.5 : any(4.6, 6.6), f = { g, a, r, big, own: big ? 0 : any(-0.7, 0.7), drift: any(0.025, 0.05) * (rnd() > 0.5 ? 1 : -1), size: d.size * any(big ? 0.96 : 0.9, big ? 1.04 : 1.1), tempo: any(0.92, 1.08), phase: rnd() * 6.28, fin: rnd() * 6.28, power: 0.6, omega: 0, turn: 0, pitch: 0, roll: 0, v: d.speed, vy: 0, heading: g.h, job: null, floor: -99 };
    f.x = g.x + Math.cos(a) * r; f.z = g.z + Math.sin(a) * r; f.y = (d.deep[0] + d.deep[1]) / 2 + f.own; f.slot0 = f.phase; list.push(f);
  }
  const RISE = d.speed * (big ? 1.0 : 1.9), TOP = big ? 0.62 : 0.66, NEAR = big ? 0.50 : 0.46, lazy = big ? 0.5 : 1, to = [0, 0]; // how far below the surface the middle of the body stays, in sizes: at rest, and at the food
  const step = (dt, t, all) => {
    for (const g of parties) {
      const far = Math.hypot(g.to[0] - g.x, g.to[1] - g.z); if (far < (big ? 10 : 7)) g.to = spot(g);
      const pace = d.speed * (0.92 + 0.22 * Math.sin(t * 0.19 + g.seed)) * clamp(1.15 - g.lag * 0.09, 0.12, 1); g.v += (pace - g.v) * ease(0.8, dt); // waits for the ones behind
      const most = big ? 0.17 : 0.24; g.w += (clamp(wrap(Math.atan2(g.to[0] - g.x, g.to[1] - g.z) - g.h) * 0.5, -most, most) - g.w) * ease(0.9, dt); g.h += g.w * dt; g.x += Math.sin(g.h) * g.v * dt; g.z += Math.cos(g.h) * g.v * dt;
      const up = 0.5 + 0.5 * Math.sin(t * (big ? 0.11 : 0.083) + g.seed * 3); g.deep = d.deep[0] + (d.deep[1] - d.deep[0]) * (big ? up * up * up : up); g.lag = 0; // the big ones stay low, and rise now and then
    }
    for (const f of list) {
      const { g, size: S } = f, go = f.food, keen = f.keen || 0, sx = Math.sin(g.h), cz = Math.cos(g.h), hx = Math.sin(f.heading), hz = Math.cos(f.heading); f.a += f.drift * dt; // keen: see food.js
      const px = clamp(g.x + Math.cos(f.a) * f.r, x0 + 2, x1 - 2) - f.x, pz = clamp(g.z + Math.sin(f.a) * f.r, z0 + 2, z1 - 2) - f.z, ahead = px * sx + pz * cz; if (keen < 0.3) g.lag += Math.max(0, Math.hypot(px, pz) - 3) / g.n;
      let gx = px * 0.12 + sx * 1.1, gz = pz * 0.12 + cz * 1.1; const pull = Math.max(1, Math.hypot(gx, gz) / 1.5); gx /= pull; gz /= pull;
      let base = d.speed * clamp(1 + ahead * 0.05, 0.6, 1.4) * (0.94 + 0.14 * Math.sin(t * 0.31 * f.tempo + f.slot0 * 3)), gy = g.deep + f.own + 0.5 * Math.sin(t * 0.23 + f.slot0), side = 0, near = 0;
      if (go) {
        const x = go.x - f.x, z = go.z - f.z, l = Math.hypot(x, z) || 1; side = Math.abs(wrap(Math.atan2(x, z) - f.heading));
        gx += ((x / l) * 1.8 - gx) * keen; gz += ((z / l) * 1.8 - gz) * keen;
        const mid = go.y - (Math.sin(f.pitch) - 0.08) * S, rise = Math.min(-NEAR * S, mid) - f.y, d1 = Math.max(0, l - S), T = Math.abs(rise) / (RISE * 0.8); // the rise takes this long: start in time, and do not get there before it is done
        near = clamp(1.6 - d1 / (T * d.speed * (0.7 + 0.6 * d.rush) + S), 0, 1); gy += (mid - gy) * keen * near;
        const hurry = d.speed * (d.rush * (clamp(d1 / (4 * S), 0, 1.35) + 0.4 * clamp((d1 - 9) / 7, 0, 1)) + 0.62 * clamp(d1 / S, 0, 1) + 0.24); base += (Math.min(hurry, d.speed * 0.3 + d1 / Math.max(0.2, T)) * (1 - 0.72 * clamp((side - 0.5) / 1.1, 0, 1)) - base) * keen; // hurries over, then slows right down to take it
      } else if (f.chew > 0.3) base *= 0.55; // a moment to swallow
      let py = 0, brake = 1, mx = 0, my = 0, mz = 0; const room = 8.5 * (1 - 0.75 * keen);
      for (const { f: o } of all) {
        if (o === f) continue; const x = f.x - o.x, y = f.y - o.y, z = f.z - o.z, r = Math.hypot(x, y, z);
        if (r < room && !big && !o.big) { const k = ((room - r) / room) * 2.4 / (r + 0.4); gx += x * k; gz += z * k; py += y * k * 0.5; } // heads a body length apart
        if (r > 7 * (S + o.size)) continue;
        const c = rods(f, o), wide = BODY * (S + o.size), tall = 1.25 * wide, gap = c.d - wide, reach = 1.1 + (o.big && !big ? 1.1 : 0.8) * Math.max(S, o.size), over = clamp(1.6 - Math.abs(c.y) / tall, 0, 1), seen = big !== !!o.big ? Math.max(over, 0.9) : over, light = o.big && !big ? 2.2 : big && !o.big ? 0.25 : 1; // bodies: nose, flank and tail; one well above the other may cross, but nobody lingers over a big one, which would look like one fish. Small ones make way
        if (gap < reach && seen > 0) {
          const q = 1 - Math.max(0, gap) / reach, k = 3.2 * q * q * seen * light * (1 - 0.7 * c.s), u = 1 / (c.d + 0.05); gx += c.x * u * k; gz += c.z * u * k; py += (c.y >= 0 ? 1 : -1) * q * over * 0.9 * light; if (c.s < 0.2 && (c.x * hx + c.z * hz) < 0) brake = Math.min(brake, 1 - 0.6 * q * over);
          if (gap < 0.4 && Math.abs(c.y) < tall * 1.15) { const m = Math.min(1, (0.4 - gap) * (o.big && !big ? 8 : 5) * dt) * (big && !o.big ? 0.12 : 1); mx += c.x * u * m; mz += c.z * u * m; my += (c.y >= 0 ? 1 : -1) * m * 0.5; } // the last resort: they slide past each other
        }
      }
      for (const o of solids) { const r = Math.hypot(f.x - o.x, f.z - o.z); if (r > o.r + 6 * S) continue; const c = rods(f, o), y = f.y - o.y, over = clamp(1.7 - Math.abs(y) / (o.h + BODY * 1.25 * S), 0, 1), seen = Math.max(over, 0.6), gap = c.d - o.r - BODY * S, reach = 1.5 + 1.2 * S;
        if (gap < reach) { const q = 1 - Math.max(0, gap) / reach, u = 1 / (c.d + 0.05), k = 4.5 * q * q * seen * (1 - 0.6 * c.s); gx += c.x * u * k; gz += c.z * u * k; py += (y >= 0 && f.y > -2 * S ? 0.5 : -1.2) * q * over; if (c.s < 0.2 && c.x * hx + c.z * hz < 0) brake = Math.min(brake, 1 - 0.6 * q * over);
          if (gap < 0.1 && over > 0.7) { const m = (0.1 - gap) * 5 * dt; mx += c.x * u * m; mz += c.z * u * m; my -= 0.6 * m; } } }
      const most = Math.min(1, (2.4 * dt) / (Math.hypot(mx, mz) + 1e-6)); f.x += mx * most; f.z += mz * most; f.y += my * most;
      const nx = f.x + hx * 4, nz = f.z + hz * 4, stay = 1 - keen; // looks ahead, and turns before the edge
      gx += (Math.max(0, x0 - nx) - Math.max(0, nx - x1)) * stay; gz += (Math.max(0, z0 - nz) - Math.max(0, nz - z1)) * stay;
      const need = 1.35 * S; if (d.shoal(f.x + hx * (1 + 1.6 * S), f.z + hz * (1 + 1.6 * S), need, to)) { gx += to[0] * 3; gz += to[1] * 3; } if (d.shoal(f.x + hx * S, f.z + hz * S, need * 0.92, to)) { f.x += to[0] * 0.8 * dt; f.z += to[1] * 0.8 * dt; brake = Math.min(brake, 0.5); }
      const lean = Math.sin(f.pitch) * S; f.floor = Math.max(d.floor(f.x + hx * S, f.z + hz * S) - lean, d.floor(f.x, f.z), d.floor(f.x - hx * 1.5 * S, f.z - hz * 1.5 * S) + 1.5 * lean, d.floor(f.x - hx * 3 * S, f.z - hz * 3 * S) + 3 * lean - 0.4 * S); const top = -(TOP + (NEAR - TOP) * keen * near) * S;
      gy = clamp(gy + py * 1.2, Math.min(top, f.floor + 0.75 * S), top) - f.y; // back under the surface, belly off the bed

      const slow = 0.5 + 0.5 * Math.sin(t * 0.8 * lazy * f.tempo + f.slot0), eager = clamp(Math.abs(f.omega) * 0.35, 0, 0.35), hurry = clamp(base / d.speed - 1, 0, 1.6);
      f.power += (0.55 + 0.4 * slow * slow * (3 - 2 * slow) + eager + 0.28 * hurry - f.power) * ease(2 * lazy, dt);
      f.v += (base * brake * f.tempo * (0.72 + 0.32 * Math.min(1, f.power)) - f.v) * ease(base < f.v ? 2.2 * lazy : (1.7 + 0.6 * keen) * lazy, dt);
      const max = (big ? 0.34 : 0.75) + (big ? 0.30 : 1.35) * keen; let want = clamp(wrap(Math.atan2(gx, gz) - f.heading) * (1.5 + 1.5 * keen) * lazy, -max, max);
      if (big) { const tight = Math.max(f.v, 0.5 * d.speed) / (1.35 * S); want = clamp(want, -tight, tight); } // a long body cannot turn on the spot
      f.omega += (want - f.omega) * ease((2.2 + 2.6 * keen) * lazy, dt); f.heading += f.omega * dt;
      const climb = d.speed * 0.28 + (RISE - d.speed * 0.28) * keen; f.vy += (clamp(gy * (0.4 + 1.3 * keen), -climb, climb) - f.vy) * ease(1.6 + keen, dt);
      f.x += Math.sin(f.heading) * f.v * dt; f.z += Math.cos(f.heading) * f.v * dt; f.y += f.vy * dt; const lid = -(NEAR - 0.04) * S; if (f.y > lid) f.y += (lid - f.y) * ease(9, dt);
      const k = clamp(f.omega / Math.max(f.v, S * (big ? 1.1 : 2.4)), -0.15 / S, 0.15 / S); f.turn += (k - f.turn) * ease(3 * lazy, dt);
      const lift = go && go.d < 3.2 * S ? 0.34 * keen * clamp(1.6 - go.d / (2 * S), 0, 1) : 0; f.pitch += (clamp(Math.atan2(f.vy, Math.max(f.v, 0.5 * S)) + lift, -0.26, 0.26 + 0.30 * keen) - f.pitch) * ease(3 * (big ? 0.7 : 1), dt); f.roll += (clamp(-f.omega * 0.1, -0.2, 0.2) - f.roll) * ease(4, dt);
      // tempo is added up step by step, so changing speed never makes the tail jump
      f.phase += dt * 6.283 * d.beat * f.tempo * (0.45 + 0.55 * f.power) * (1 + 0.45 * clamp(f.v / d.speed - 1, 0, 2)); f.fin += dt * 6.283 * d.beat * 0.6 * f.tempo * (1 + 0.5 * keen);
    }
  };
  return { list, step, write() { list.forEach((f, i) => set?.set(i, f)); set?.commit(); } };
}
