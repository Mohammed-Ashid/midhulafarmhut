// Fish food: the pellets made in Blender (food.py), how they fall and sink, and which fish goes for which one.
import { DynamicDrawUsage, Euler, Group, InstancedMesh, Matrix4, MeshStandardMaterial, Quaternion, Vector3 } from 'three';
import { model, texture, water } from './shared.js';

const TAU = Math.PI * 2, ease = (rate, dt) => 1 - Math.exp(-rate * dt), clamp = (v, a, b) => Math.min(b, Math.max(a, v));

/** draws any number of pellets: begin(), put() each one, end() */
export async function pellets(uniforms, cap = 24) {
  const [g, map, normalMap] = await Promise.all([model('food.glb'), texture('food.webp'), texture('food_n.webp', false)]);
  g.scene.updateMatrixWorld(true);
  const mat = water(new MeshStandardMaterial({ map, normalMap, roughness: 0.75 }), uniforms), group = new Group(), kinds = [];
  g.scene.traverse((o) => { if (o.isMesh) { const m = new InstancedMesh(o.geometry, mat, cap); m.fix = o.matrixWorld.clone(); m.count = 0; m.frustumCulled = false; m.renderOrder = 1; m.instanceMatrix.setUsage(DynamicDrawUsage); kinds.push(m); group.add(m); } });
  const M = new Matrix4(), P = new Vector3(), Q = new Quaternion(), S = new Vector3(), E = new Euler();
  return {
    group,
    begin() { for (const m of kinds) m.count = 0; },
    put(i, x, y, z, size, a = 0, b = 0) {
      const m = kinds[i % kinds.length]; if (m.count >= cap || size <= 0) return;
      m.setMatrixAt(m.count++, M.compose(P.set(x, y, z), Q.setFromEuler(E.set(a, b, a * 0.6)), S.setScalar(size)).multiply(m.fix));
    },
    end() { for (const m of kinds) m.instanceMatrix.needsUpdate = true; },
  };
}

/**
 * Food on a pond seen from above, and the fish that come for it. Fish carry x, y, z, heading, pitch and size; their mouth is one body unit ahead.
 * Every throw calls two to four fish (`busy` is the most that can be out for food at one time): one after the other they notice, take a pellet or two or three, and lose interest. The rest swim on.
 * Now and then a big one (f.big) comes too, last. ok(x, z, f): where that fish can get at it; onSplash(p), onBite(f, p): what the surface shows.
 * After step(), a fish with food to fetch has f.food = { x, y, z, d }, f.gape says how far its mouth is open and f.keen how much it is after food.
 */
export function meal({ size, sink, surf, busy = 4, rare = 0.34, onSplash, onBite, ok = () => true }) {
  const list = [], calls = []; let n = 0, last = -99, clock = 0;
  const rnd = Math.random, mouth = (f) => [f.x + Math.sin(f.heading) * f.size, f.y + (Math.sin(f.pitch || 0) - 0.08) * f.size, f.z + Math.cos(f.heading) * f.size];
  const call = (x, z, count) => { // never more than 32 pellets: the oldest go first
    const there = list.filter((p) => !p.gone); there.slice(0, Math.max(0, there.length + count - 32)).forEach((p) => { p.gone = 1e-3; });
    const c = { x, z, t: -1, want: 2 + (rnd() < 0.7) + (rnd() < 0.35), next: 0.05 + rnd() * 0.15, big: rnd() < rare && clock - last > 22 ? 2.2 + rnd() * 1.6 : 0 }; calls.push(c); return c;
  };
  const pellet = (c, i, count, spread) => { const a = i * 2.4 + rnd(), r = spread * Math.sqrt((i + 0.35) / count); return { id: n++, c, tx: c.x + Math.cos(a) * r, tz: c.z + Math.sin(a) * r * 0.85, wait: 0, t: 0, a: rnd() * TAU, b: rnd() * TAU, sa: 1 + rnd() * 2, size: size * (0.82 + 0.36 * rnd()), sink: sink * (0.8 + 0.4 * rnd()), air: true, float: 6 + rnd() * 6, by: null, gone: 0 }; };
  /** who comes: the near ones first, but not always the same */
  const hire = (c, fish, big) => {
    let best = null, least = 1e9; for (const f of fish) { if (f.job || !!f.big !== big || !ok(c.x, c.z, f)) continue; const x = c.x - f.x, z = c.z - f.z, d = Math.hypot(x, z), s = d - 3 * (x * Math.sin(f.heading) + z * Math.cos(f.heading)) / (d + 1) + (f.full || 0) * 2.5 + rnd() * 3.5; if (s < least) { least = s; best = f; } }
    if (!best || (big && (Math.hypot(c.x - best.x, c.z - best.z) > 26 || (c.x - best.x) * Math.sin(best.heading) + (c.z - best.z) * Math.cos(best.heading) < 5)) /* a big one does not turn back for it */) return false;
    best.job = { c, wait: 0.08 + rnd() * 0.4, left: big ? 1 + (rnd() < 0.4) : 1 + (rnd() < 0.65) + (rnd() < 0.25), t: 0, miss: 0 }; return true;
  };
  const choose = (f, free, fish) => { // the nearest pellet nobody else is after, with room to get at it
    const m = mouth(f), sx = Math.sin(f.heading), cz = Math.cos(f.heading); let best = null, least = 1e9;
    for (const p of free) {
      if (p.by || p.gone || p.y < f.floor + f.size || !ok(p.x, p.z, f)) continue; const x = p.x - m[0], z = p.z - m[2], d = Math.hypot(x, z, (p.y - m[1]) * 0.5); let s = d - 0.8 * p.y + (d > 0.4 ? (f.big ? 4 : 2.2) * f.size * (1 - (x * sx + z * cz) / d) : 0);
      for (const o of fish) if (o !== f) { const e = o.eat; if (e) s += Math.max(0, 3.4 * Math.max(f.size, o.size) - Math.hypot(e.x - p.x, e.z - p.z)) * 2.2; s += Math.max(0, (o.big ? 4 : 2.6) * o.size - Math.hypot(o.x - p.x, o.z - p.z)) * 1.4; }
      if (s < least) { least = s; best = p; }
    }
    return best;
  };
  const quit = (f) => { const j = f.job; if (j && !j.ate && !f.big) j.c.want++; f.job = null; }; // it went away with nothing: somebody else may come
  return {
    list, calls,
    /** a pinch from above */
    drop(x, y, z, count, spread) { const c = call(x, z, count); for (let i = 0; i < count; i++) { const p = pellet(c, i, count, spread); list.push(Object.assign(p, { x: p.tx, z: p.tz, y: surf + 2.4 + rnd(), vx: 0, vz: 0, vy: -2, g: 15, wait: i * 0.06 + rnd() * 0.05 })); } },
    /** a handful thrown from a hand: it flies in an arc and lands around x, z */
    fling(from, x, z, count, spread) { const c = call(x, z, count), g = 40; for (let i = 0; i < count; i++) { const p = pellet(c, i, count, spread), T = 0.82 + rnd() * 0.2; list.push(Object.assign(p, { x: from[0], y: from[1], z: from[2], vx: (p.tx - from[0]) / T, vz: (p.tz - from[2]) / T, vy: (surf - from[1]) / T + (g * T) / 2, g, wait: rnd() * 0.22 })); } },
    step(dt, fish) {
      clock += dt;
      for (const p of list) {
        if ((p.wait -= dt) > 0) continue; p.t += dt;
        if (p.gone) { p.gone += dt; if (p.eater) { const m = mouth(p.eater), k = ease(26, dt); p.x += (m[0] - p.x) * k; p.y += (m[1] - p.y) * k; p.z += (m[2] - p.z) * k; } continue; }
        if (p.air) { p.vy -= p.g * dt; p.y += p.vy * dt; p.x += p.vx * dt; p.z += p.vz * dt; p.a += dt * 4; if (p.y <= surf) { p.y = surf; p.air = false; p.t = 0; const k = rnd() * TAU, v = 0.5 + rnd() * 0.5; p.vx = Math.cos(k) * v; p.vz = Math.sin(k) * v; p.vy = 0; if (p.c.t < 0) p.c.t = 0; onSplash?.(p); } continue; }
        // it bobs, drifts apart a little, and only then goes down, slowly and not quite straight
        const k = Math.exp(-1.1 * dt); p.vx *= k; p.vz *= k; p.x += p.vx * dt; p.z += p.vz * dt; p.a += p.sa * dt * 0.3;
        if (p.t < p.float) { if (!p.by || p.y > surf - 0.1) p.y = surf - 0.03 + 0.05 * Math.sin(p.t * 12) * Math.exp(-p.t * 3) + 0.012 * Math.sin(p.t * 2.1 + p.b); continue; }
        p.vy += (-p.sink - p.vy) * ease(2, dt); p.y += p.vy * dt; p.x += Math.sin(p.t * 1.7 + p.b) * p.sink * 0.28 * dt; p.z += Math.cos(p.t * 1.3 + p.b) * p.sink * 0.2 * dt;
        if (p.t > p.float + 9) p.gone = 1e-3;
      }
      for (let i = list.length - 1; i >= 0; i--) { const p = list[i]; if (p.gone > (p.eater ? 0.16 : 1.6)) { if (p.by?.eat === p) p.by.eat = null; list.splice(i, 1); } }

      const free = list.filter((p) => !p.gone && !p.air && p.wait <= 0); let out = 0; for (const f of fish) if (f.job && !f.big) out++;
      for (let i = calls.length - 1; i >= 0; i--) {
        const c = calls[i]; if (c.t < 0) continue; c.t += dt; if (!list.some((p) => p.c === c && !p.gone)) { calls.splice(i, 1); continue; }
        if (c.want > 0 && out < busy && (c.next -= dt) <= 0) { if (hire(c, fish, false)) { c.want--; out++; } c.next = 0.08 + rnd() * (c.want > 1 ? 0.25 : 0.9); }
        if (c.big && c.t > c.big) { if (hire(c, fish, true)) last = clock; c.big = 0; }
      }
      for (const f of fish) {
        f.chew = Math.max(0, (f.chew || 0) - dt); f.full = Math.max(0, (f.full || 0) - dt * 0.06); if (f.eat?.gone) f.eat = null; if (f.eat && !ok(f.eat.x, f.eat.z, f)) { f.eat.by = null; f.eat = null; }
        const j = f.job; let open = 0; f.food = null;
        if (j) {
          j.t += dt; j.wait -= dt; if (j.wait <= 0 && !f.eat && f.chew < 0.35) { f.eat = choose(f, free, fish); if (f.eat) { f.eat.by = f; j.miss = 0; } else if ((j.miss += dt) > 0.6) quit(f); }
          if (j.t > (f.big ? 20 : 14) && !f.eat) quit(f);
        }
        const p = f.eat;
        if (p) {
          const m = mouth(f), dx = p.x - m[0], dy = p.y - m[1], dz = p.z - m[2], d = Math.hypot(dx, dy, dz), flat = Math.hypot(dx, dz), ahead = (dx * Math.sin(f.heading) + dz * Math.cos(f.heading)) / (flat || 1);
          if (d > 0.7 * f.size && d < 2.6 * f.size && ahead < -0.1 && (j.look = (j.look || 0) + dt) > 0.35) { j.look = 0; p.by = null; f.eat = choose(f, free, fish); if (f.eat) f.eat.by = f; } // swum past it: is there one further on?
          f.food = { x: p.x, y: p.y, z: p.z, d }; f.chase = (f.chase || 0) + dt;
          const reach = 0.55 + 0.42 * f.size; // how near the mouth has to be before the water it draws in takes the pellet along
          if (d < reach * 1.8 && ahead > -0.2) open = clamp(1.5 - d / (reach * 1.8), 0, 1);
          if (d < reach && (ahead > -0.2 || flat < 0.3 * f.size)) { const k = ease(1.5 + 9 * (1 - d / reach), dt); p.x -= dx * k; p.y -= dy * k; p.z -= dz * k; }
          if (d < f.size * 0.16 + p.size * 0.8 && f.eat === p) {
            const take = (q) => { q.gone = 1e-3; q.eater = f; q.by = f; }; take(p); if (f.big) for (const q of free) if (!q.gone && !q.by && Math.hypot(q.x - m[0], q.y - m[1], q.z - m[2]) < 1.5) take(q); // a big mouth takes whatever is next to it
            onBite?.(f, p); f.eat = null; f.food = null; f.chase = 0; f.chew = (f.big ? 1.5 : 0.7) + rnd() * 0.4; f.full = Math.min(4, f.full + 1); if (j) j.ate = true; if (j && --j.left <= 0) f.job = null;
          } else if (f.chase > (f.big ? 14 : 8)) { p.by = null; f.eat = null; f.chase = 0; quit(f); } // cannot get at it
        } else f.chase = 0;
        if (f.chew) open = clamp(f.chew * 1.6, 0, 1) * (0.5 - 0.5 * Math.cos(f.chew * (f.big ? 9 : 15))) * 0.6;
        f.gape = (f.gape || 0) + (open - (f.gape || 0)) * ease(f.big ? 9 : 14, dt);
        f.keen = (f.keen || 0) + ((f.food ? 1 : 0) - (f.keen || 0)) * ease(f.food ? (f.big ? 1.6 : 3) : 1, dt); // 0 = drifting along, 1 = after food
      }
    },
    write(pool) {
      pool.begin();
      for (const p of list) { if (p.wait > 0) continue; const k = p.gone ? 1 - p.gone / (p.eater ? 0.16 : 1.6) : 1; pool.put(p.id, p.x, p.y, p.z, p.size * clamp(k, 0, 1), p.a, p.b); }
      pool.end();
    },
  };
}
