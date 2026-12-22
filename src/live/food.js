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
 * One meal in a scene. Fish carry x, y, z, heading, pitch and size; their mouth is one body unit ahead.
 * After step(), a fish with food to fetch has f.food = { x, y, z, d } and f.gape says how far its mouth is open.
 */
export function meal({ size, sink, surf, floor, above, onSplash }) {
  const list = []; let n = 0;
  const mouth = (f) => [f.x + Math.sin(f.heading) * f.size, f.y + (Math.sin(f.pitch || 0) - 0.08) * f.size, f.z + Math.cos(f.heading) * f.size];
  return {
    list,
    drop(x, y, z, count, spread) {
      const there = list.filter((p) => !p.crumb && !p.gone); there.slice(0, Math.max(0, there.length + count - 32)).forEach((p) => { p.gone = 1e-3; }); // never more than 32: the oldest go first
      for (let i = 0; i < count; i++) {
        const a = i * 2.4 + Math.random(), r = spread * Math.sqrt((i + 0.35) / count);
        list.push({ id: n++, x: x + Math.cos(a) * r, z: z + Math.sin(a) * r * (above ? 0.8 : 0.35), y: above ? surf + 2.4 + Math.random() : Math.min(surf - size, y + size * 9 + Math.random() * size * 6), vy: above ? -2 : -size * 26, wait: i * 0.07 + Math.random() * 0.05,
          t: 0, a: Math.random() * TAU, b: Math.random() * TAU, sa: 1 + Math.random() * 2, size: size * (0.82 + 0.36 * Math.random()), sink: sink * (0.8 + 0.4 * Math.random()), air: above, by: null, gone: 0 });
      }
    },
    step(dt, fish) {
      for (const p of list) {
        if ((p.wait -= dt) > 0) continue; p.t += dt;
        if (p.gone) { p.gone += dt; if (p.eater) { const m = mouth(p.eater), k = ease(26, dt); p.x += (m[0] - p.x) * k; p.y += (m[1] - p.y) * k; p.z += (m[2] - p.z) * k; } continue; }
        if (p.crumb) { p.x += p.vx * dt; p.z += p.vz * dt; p.y += p.vy * dt; const k = Math.exp(-3 * dt); p.vx *= k; p.vz *= k; p.vy += (-p.sink * 0.5 - p.vy) * ease(3, dt); p.a += dt * 2; if (p.t > p.life) p.gone = 1; continue; }
        if (p.air) { p.vy -= 15 * dt; p.y += p.vy * dt; p.a += dt * 7; if (p.y <= surf) { p.y = surf; p.air = false; p.t = 0; p.vy = 0; p.float = 0.35 + Math.random() * 0.5; onSplash?.(p); } continue; }
        if (p.float && p.t < p.float) { p.y = surf - 0.03 + 0.04 * Math.sin(p.t * 12) * Math.exp(-p.t * 4); continue; }
        // slow, slightly wandering fall
        p.vy += (-p.sink - p.vy) * ease(3.4, dt); p.y += p.vy * dt;
        const low = floor === null ? -1e4 : floor + p.size;
        if (p.y < low) { p.y = low; p.vy = 0; p.rest = (p.rest || 0) + dt; } else { p.x += Math.sin(p.t * 1.7 + p.b) * p.sink * 0.28 * dt; p.z += Math.cos(p.t * 1.3 + p.b) * p.sink * 0.2 * dt; p.a += p.sa * dt * 0.6; }
        if (p.rest > 7 || p.t > 22) p.gone = 1e-3;
      }
      for (let i = list.length - 1; i >= 0; i--) { const p = list[i]; if (p.gone > (p.eater ? 0.16 : 0.7)) { if (p.by) p.by.eat = null; list.splice(i, 1); } }

      const free = list.filter((p) => !p.crumb && !p.gone && !p.air && p.wait <= 0);
      for (const f of fish) {
        f.chew = Math.max(0, (f.chew || 0) - dt);
        if (f.eat && f.eat.gone) f.eat = null;
        if (!f.eat && !f.chew) { // the nearest pellet nobody else is after, noticed after a moment
          let best = null, far = 1e9; for (const p of free) { if (p.by) continue; const d = Math.hypot(p.x - f.x, (p.y - f.y) * 1.3, p.z - f.z); if (d < far) { far = d; best = p; } }
          if (best) { f.notice = (f.notice ?? 0.15 + Math.random() * 0.6) - dt; if (f.notice <= 0) { f.eat = best; best.by = f; } } else if (!free.length) f.notice = undefined;
        }
        const p = f.eat; let open = 0; f.food = null;
        if (p) {
          const m = mouth(f), dx = p.x - m[0], dy = p.y - m[1], dz = p.z - m[2], d = Math.hypot(dx, dy, dz), ahead = (dx * Math.sin(f.heading) + dz * Math.cos(f.heading)) / (d || 1);
          f.food = { x: p.x, y: p.y, z: p.z, d };
          const reach = f.size + p.size * 3.5; // small mouths get a little help
          if (d < reach * 1.45) open = 1;
          if (d < reach && ahead > -0.35) { const k = ease(8 * (1.25 - d / reach), dt); p.x -= dx * k; p.y -= dy * k; p.z -= dz * k; } // fish suck their food in
          if (d < f.size * 0.3 + p.size * 1.2) {
            p.gone = 1e-3; p.eater = f; f.eat = null; f.food = null; f.chew = 0.75 + Math.random() * 0.4; f.notice = 0;
            for (let i = 0; i < 3; i++) list.push({ id: n++, crumb: true, x: p.x, y: p.y, z: p.z, vx: (Math.random() - 0.5) * f.size * 1.6, vy: (Math.random() - 0.2) * f.size * 0.8, vz: (Math.random() - 0.5) * f.size * 1.6, wait: 0, t: 0, life: 0.8 + Math.random() * 0.7, a: 0, b: i, sink: p.sink, size: p.size * 0.32, gone: 0 });
          }
        }
        if (f.chew) open = clamp(f.chew * 1.6, 0, 1) * (0.5 - 0.5 * Math.cos(f.chew * 17)) * 0.8;
        f.gape = (f.gape || 0) + (open - (f.gape || 0)) * ease(15, dt);
        f.keen = (f.keen || 0) + ((f.food ? 1 : 0) - (f.keen || 0)) * ease(f.food ? 3.5 : 1.2, dt); // 0 = drifting along, 1 = after food
      }
    },
    write(pool) {
      pool.begin();
      for (const p of list) { if (p.wait > 0) continue; const k = p.gone ? (p.crumb ? 0 : 1 - p.gone / (p.eater ? 0.16 : 0.7)) : p.crumb ? 1 - p.t / p.life : 1; pool.put(p.id, p.x, p.y, p.z, p.size * clamp(k, 0, 1), p.a, p.b); }
      pool.end();
    },
  };
}
