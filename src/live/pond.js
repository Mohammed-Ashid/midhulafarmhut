// The living part of the pond: goldfish, two grown koi, their food and their shadows. Drawn on their own, then laid under the water by scene.js.
import { Group, Scene, DirectionalLight, HemisphereLight, Color, Vector3, Vector4 } from 'three';
import { clamp } from './shared.js';
import { cut } from '../files.js';
import { loadSpecies } from './species.js';
import { turtle as makeTurtle } from './turtle.js';
import { life as makeLife } from './life.js';
import { loadKoi } from './koi.js';
import { meal, pellets } from './food.js';
import { seeded, shadows, swimmers } from './swim.js';

export const SUN = new Vector3(-0.52, 0.72, 0.62).normalize();
// metres; k: metres in one fish unit. The outline and the depth follow kerala.py
export const POND = { x: 0, y: -0.66, z: 12, rx: 8.6, rz: 5.9, k: 0.095 };
const TALL = cut() === 'tall', MID = { x: -0.4, z: TALL ? 9.7 : 10.5 };
// the open water the fish roam over, and where each little party starts: x, z, heading
const ROAM = TALL ? [[-2.0, 1.0], [8.0, 11.5]] : [[-3.6, 2.8], [8.2, 13.0]], START = TALL ? [[-1.2, 8.9, 0.6], [0.0, 10.4, -2.0], [-0.6, 9.5, 2.4]] : [[-2.5, 9.3, 0.9], [1.2, 9.8, -1.2], [0.5, 12.0, 2.6]];
const KOI = [[-1.6, 10.6, 1.2], [-0.4, 8.9, -1.4]];
const shore = (a) => 1 + 0.05 * Math.sin(2 * a + 0.6) + 0.045 * Math.sin(3 * a + 2) + 0.025 * Math.sin(5 * a + 1);
export const inPond = (x, z) => { const dx = (x - POND.x) / POND.rx, dy = (POND.z - z) / POND.rz; return Math.hypot(dx, dy) / shore(Math.atan2(dy, dx)); };
export const overWater = (x, z) => inPond(x, z) < 0.93 || (Math.abs(x) < 2.3 && z > 6.35 && z < 9);
const step = (a, b, t) => { const k = clamp((t - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
export const bed = (x, z) => { const s = Math.abs(x) < 2.35 && z < 7.6 ? Math.min(0, -0.28 - Math.floor((z - 5.55) / 0.4) * 0.185) : -9; return Math.max(-0.3 - 1.22 * (1 - step(0.74, 1.02, inPond(x, z))), s); };

export async function pond(warm = async () => {}) {
  const scene = new Scene(), N = 10, drops = Array.from({ length: N }, () => new Vector4(0, 0, -99, 0)), time = { value: 0 }; let nth = 0;
  const water = { uTime: time, uWater: { value: 1 }, uCauSize: { value: 2.2 }, uSun: { value: SUN }, uFogK: { value: new Vector3(3.0, 1.6, 2.4) }, uFogA: { value: new Vector3(0.05, 0.11, 0.045) }, uFogB: { value: new Vector3(0.05, 0.105, 0.045) }, uFogY: { value: 0 }, uSurf: { value: POND.y } };
  const sun = new DirectionalLight(new Color(1, 0.88, 0.7), 3.2); sun.position.copy(SUN); scene.add(sun, new HemisphereLight(new Color(0.86, 0.95, 1), new Color(0.22, 0.27, 0.12), 1.7));
  const swim = new Group(); swim.position.set(MID.x, POND.y, MID.z); swim.scale.setScalar(POND.k); scene.add(swim);
  const X = (x) => (x - MID.x) / POND.k, Z = (z) => (z - MID.z) / POND.k, wx = (x) => x * POND.k + MID.x, wz = (z) => z * POND.k + MID.z, floor = (x, z) => (bed(wx(x), wz(z)) - POND.y) / POND.k;
  // the way back to deep enough water, if there is less than `need` at x, z
  const shoal = (x, z, need, to) => { const a = wx(x), b = wz(z); if (-floor(x, z) >= need && inPond(a, b) < 0.93) return false; if (Math.abs(a) < 2.35 && b < 7.6) { to[0] = 0; to[1] = 1; } else { const p = POND.x - a, q = POND.z - b, l = Math.hypot(p, q) || 1; to[0] = p / l; to[1] = q / l; } return true; };
  const own = { rush: 2.0, haunt: [X(-0.65), Z(9.0)], shoal, roam: [ROAM[0].map(X), ROAM[1].map(Z)], deep: [-0.56 / POND.k, -0.26 / POND.k], floor }, party = (n, i) => ({ n, at: [X(START[i][0]), Z(START[i][1])], h: START[i][2] }), leads = [], shell = { x: 0, y: -99, z: 0, heading: 0, len: 0, r: 2.1, h: 0.85 }, solids = [shell];
  const cast = [
    { kind: 'comet', parties: [party(2, 0), party(2, 1)], size: 0.88, speed: 1.5, beat: 0.9, ...own },
    { kind: 'sarasa', parties: [party(3, 2)], size: 0.82, speed: 1.4, beat: 0.95, ...own },
  ];
  // two grown koi, about a metre long: slow, mostly deep, each on its own way
  const grown = ['kohaku', 'ogon'], big = { ...own, big: true, parties: KOI.map(([x, z, h]) => ({ n: 1, at: [X(x), Z(z)], h })), roam: [own.roam[0], [Z(ROAM[1][0] + 0.7), own.roam[1][1]]], size: 2.6, speed: 1.7, beat: 0.36, rush: 0.9, deep: [-0.80 / POND.k, -0.13 / POND.k] }, koi = [];
  const sets = await Promise.all(cast.map((d) => loadSpecies(d.kind, d.parties.reduce((a, g) => a + g.n, 0), water))), groups = cast.map((d, i) => { swim.add(sets[i].group); return swimmers(d, sets[i], seeded(23 + i), leads, solids); });
  groups.push(swimmers(big, { set: (i, f) => koi[i]?.follow(f), commit() {} }, seeded(41), leads, solids));
  const all = groups.flatMap((s) => s.list.map((f) => ({ f }))), fish = all.map(({ f }) => f), sh = shadows(all.length, water); swim.add(sh.mesh);
  let ft = 0, hungry = false, pool = null, landed = [], beat = 1; const W = { scene, drops, time, groups, fish, koi };
  W.drop = (x, z, power) => drops[nth++ % N].set(x, z, time.value, power);
  const dish = meal({ size: 0.16, sink: 0.5, surf: 0, ok: (x, z, f) => { const S = f.size, c = Math.hypot(x - shell.x, z - shell.z); return inPond(wx(x), wz(z)) < 0.90 && -floor(x, z) > 1.35 * S && (shell.y < -4.2 || c > shell.r + 0.7 * S); }, onSplash: (p) => landed.push([p.x, p.z, 0.05, 0.20]), onBite: (f, p) => landed.push([p.x, p.z, f.big ? 0.17 : 0.075, f.big ? 0.16 : 0.06]) }); W.meals = dish;
  let slow = null;
  const stepAll = (dt) => {
    ft += dt; if (slow) { const p = slow.body.position; shell.x = X(p.x); shell.y = (p.y - POND.y) / POND.k; shell.z = Z(p.z); } if (dish.list.length || hungry) { dish.step(dt, fish); hungry = fish.some((f) => f.job || f.keen > 0.002 || f.gape > 0.002 || f.chew); }
    for (const s of groups) s.step(dt, ft, all);
  };
  const write = () => { groups.forEach((s) => s.write()); all.forEach(({ f }, i) => { const x = f.x - Math.sin(f.heading) * 1.4 * f.size, z = f.z - Math.cos(f.heading) * 1.4 * f.size; sh.set(i, x, f.y, z, f.heading, f.size * 4 * (f.big ? koi[i - all.length + grown.length]?.shown || 1e-3 : 1), floor(x, z) + 0.3); }); sh.commit(); if (pool) dish.write(pool); };
  // a flapshell turtle, on its own slow round
  let above = null; makeLife({ water, sun: SUN, bed, drop: (x, z, p) => W.drop(x, z, p) }).then(async (l) => { await Promise.all([warm(l.scene), warm(l.shade, scene)]); above = l; scene.add(l.shade); W.life = l; }).catch((e) => { if (import.meta.env.DEV) console.error(e); });
  makeTurtle(water).then(async (t) => { await warm(t.group, scene); slow = t; scene.add(t.group); W.turtle = t; }).catch(() => {});
  for (let i = 0; i < 160; i++) stepAll(1 / 30); write();
  // the koi come once the first picture is up: they grow out of the dark water rather than appear
  W.bigger = () => Promise.all(grown.map((n) => loadKoi(water, n))).then(async (all) => { for (const k of all) { k.show(0); await warm(k.root, scene); swim.add(k.root); koi.push(k); } }).catch((e) => { if (import.meta.env.DEV) console.error(e); });
  W.stock = () => pellets(water).then(async (p) => { await warm(p.group, scene); pool = p; swim.add(p.group); }).catch(() => {}).then(W.bigger);
  /** a pinch of food on the water */
  W.feed = (x, z) => { if (pool) dish.drop(X(x), 0, Z(z), 8, 4.6); };
  /** a handful from the child's hand (metres), landing at x, z */
  W.fling = (hand, x, z) => { if (pool) dish.fling([X(hand[0]), (hand[1] - POND.y) / POND.k, Z(hand[2])], X(x), Z(z), 9, 5.0); };
  /** what stirs the surface this frame: push(x, z, radius in metres, power as in waves.js); called once per drawn frame */
  W.wakes = (push) => {
    for (const [x, z, r, k] of landed) push(wx(x), wz(z), r, k); landed.length = 0;
    for (const f of fish) { const near = 1 - step(0.10, f.big ? 0.45 : 0.32, -f.y * POND.k); if (near < 0.01) continue; const s = 3.4 * f.size; push(wx(f.x - Math.sin(f.heading) * s), wz(f.z - Math.cos(f.heading) * s), f.big ? 0.17 : 0.10, (f.big ? 0.026 : 0.016) * near * beat * Math.min(2, f.v / 1.5) * Math.sin(f.phase)); }
    if (slow) { const { position: p, rotation: r } = slow.body, near = 1 - step(0.12, 0.40, POND.y - p.y); if (near > 0.01) push(p.x + Math.sin(r.y) * 0.16, p.z + Math.cos(r.y) * 0.16, 0.16, 0.018 * near * beat * Math.sin(time.value * 3.2)); }
  };
  W.tick = (dt) => { beat = dt * 60; stepAll(dt); write(); for (const k of koi) if (k.shown < 1) k.show(Math.min(1, k.shown + dt / 3)); slow?.tick(dt, time.value, bed, W.drop); above?.tick(dt, time.value); };
  return W;
}
