// The fish in the six bowls on the shelf, and the one in the travel bag. The glass, the water and the plants are part of the
// picture from Blender; the fish are alive, and drawn into it.
import { Color, DirectionalLight, Group, HemisphereLight, Scene, Vector3 } from 'three';
import { loadKoi } from './koi.js';
import { loadSpecies } from './species.js';
import { pellets } from './food.js';
import { clamp } from './shared.js';
import { PHONE } from '../files.js';

const TAU = Math.PI * 2, soft = (v) => { const p = clamp(v, 0, 1); return p * p * p * (p * (p * 6 - 15) + 10); };
// the same numbers as in kerala.py: where the bowls stand, and how high the water is above their middle
export const COLS = [-0.86, 0, 0.86], SHELVES = [1.72, 0.93], DEPTH = -6.13, R = 0.235;
const FOOT = R * 0.86, LEVEL = R * 1.72 * 0.66 - FOOT;
// k: metres in one body unit; span: how far the head travels to each side, in body units; pace: seconds for one round
const SET = {
  koi: { k: 0.052, span: 1.05, pace: 9, beat: 0.95 }, comet: { k: 0.053, span: 1.05, pace: 7.5, beat: 1.15 }, oranda: { k: 0.050, span: 1.0, pace: 11, beat: 0.95 },
  betta: { k: 0.048, span: 0.9, pace: 14, beat: 0.8, row: 2.6 }, guppy: { k: 0.036, span: 1.9, pace: 8, beat: 2.1, n: 2 }, cardinal: { k: 0.0215, span: 3.9, pace: 7, beat: 3, n: 7 },
};
const ORDER = ['koi', 'comet', 'oranda', 'betta', 'guppy', 'cardinal'];

export async function bowls({ time }) {
  const scene = new Scene(), list = [], uniforms = { uTime: time, uWater: { value: 0 }, uCauSize: { value: 1 }, uSun: { value: new Vector3(0, 1, 0.2).normalize() }, uFogK: { value: new Vector3() }, uFogA: { value: new Vector3() }, uFogB: { value: new Vector3() }, uFogY: { value: 0 }, uSurf: { value: 1e4 } };
  const key = new DirectionalLight(new Color(1, 0.88, 0.72), 3.0), side = new DirectionalLight(new Color(1, 0.94, 0.86), 1.3); key.position.set(0.2, 3, 1.2); side.position.set(-1.5, 0.6, 3); scene.add(key, side, new HemisphereLight(new Color(1, 0.94, 0.85), new Color(0.62, 0.42, 0.28), 1.9));
  const make = (at, k) => { const g = new Group(); g.position.copy(at); scene.add(g); const swim = new Group(); swim.scale.setScalar(k); g.add(swim); return { g, swim, k }; };
  await Promise.all(ORDER.map(async (kind, i) => {
    const s = SET[kind], at = new Vector3(COLS[i % 3], SHELVES[(i / 3) | 0] + FOOT, DEPTH), b = make(at, s.k), n = s.n || 1;
    const koi = kind === 'koi' ? await loadKoi(uniforms, 'kohaku') : null, set = koi ? null : await loadSpecies(kind, n, uniforms); b.swim.add(koi ? koi.root : set.group); if (koi) koi.root.position.set(0, 0, 0);
    list[i] = Object.assign(b, { kind, s, n, koi, set, i, at, phase: Array.from({ length: n }, (_, j) => j * 1.7 + i), turn: Array(n).fill(0), last: Array(n).fill(null), way: Array.from({ length: n }, (_, j) => (j / n) * (n > 2 ? 1.1 : 3.1) + i * 1.3), start: -99, meal: null, fin: i });
  }));
  /* the travel bag in the bronze uruli */
  const bag = make(new Vector3(-4.06, 1.095, -1.72), 0.0125); bag.set = await loadSpecies('comet', 1, uniforms); bag.swim.add(bag.set.group);
  let pool = null, t = 0, idle = 0; pellets(uniforms, 40).then((p) => { pool = p; scene.add(p.group); }).catch(() => {});

  const ahead = (f, j) => { // where fish j is on its round, and which way it points: a flat loop, wide across the view
    const a = f.way[j], n = f.n, w = f.s.span, dy = n > 1 ? (((j * 5) % n) / (n - 1) - 0.5) * (n > 2 ? 4.6 : 2.0) : 0, z = n > 1 ? 0.62 : 0.42, q = n > 2 ? 0.72 + 0.28 * (((j * 3) % n) / n) : 1;
    return [Math.cos(a) * w * q, 0.35 * Math.sin(a * 0.7 + f.i) + dy - (n > 1 ? 0 : 0.1), Math.sin(a) * w * z * q, Math.atan2(-Math.sin(a) * w, Math.cos(a) * w * z)];
  };
  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), P = new Vector3();
  return {
    scene, list, bag,
    swirl(i) { const f = list[i]; if (f && t - f.start > 1.4) f.start = t; },
    feed(i) { const f = list[i]; if (!f || (f.meal && t < f.meal.eat + 0.6)) return; f.meal = { from: t, eat: t + 1.7 }; },
    tick(dt, { fish, pack }) {
      list.forEach((f) => { f.g.visible = fish; }); bag.g.visible = pack;
      t += dt; if (PHONE && fish && (idle += dt) > 4) { idle = 0; this.swirl((Math.random() * 6) | 0); }
      if (fish) {
        pool?.begin();
        for (const f of list) {
          const { s } = f, rush = t - f.start < 1.4 ? Math.sin(((t - f.start) / 1.4) * Math.PI) ** 2 : 0, m = f.meal; if (m && t > m.eat + 2.2) f.meal = null; f.fin += dt * TAU * (s.row || s.beat * 0.6);
          for (let j = 0; j < f.n; j++) {
            const bite = m ? m.eat + j * 0.07 : 0, up = !m ? 0 : t < bite ? soft((t - bite + 1) / 1) : 1 - soft((t - bite) / 1.7), near = m ? t - bite : 9, dash = m && near < 0 && near > -1 ? Math.sin(-near * Math.PI) : 0;
            const was = ahead(f, j), rate = (TAU / s.pace) * (0.85 + 0.25 * Math.sin(t * 0.4 + f.i + j)) * (1 + 3.4 * rush) * (1 - 0.8 * up); f.way[j] += rate * dt; const [x, y, z, h] = ahead(f, j);
            const last = f.last[j] ?? h, bend = dt > 0 ? clamp(wrap(h - last) / dt / Math.max(1.6, rate * s.span * 1.3), -0.22, 0.22) : 0; f.last[j] = h; f.turn[j] += (bend - f.turn[j]) * (1 - Math.exp(-dt * 5));
            const mid = f.n > 1 ? 0.9 : 1.55, lvl = LEVEL / f.k, X = x + Math.sin(h) * mid, Z = z + Math.cos(h) * mid, spot = f.n > 1 ? (j - (f.n - 1) / 2) * 0.9 : 0, tilt = 0.55 * (near < 0 ? up : up * Math.max(0, 1 - near * 1.4));
            const gx = X + (spot + Math.sin(h) * 0.4 - X) * up, gz = Z + (Math.cos(h) * 0.4 - Z) * up, gy = y + (lvl - 1.25 - y) * up;
            const gape = near > -0.35 && near < 0.12 ? 1 - Math.max(0, near / 0.12) : near > 0 && near < 1.2 ? (1.2 - near) * (0.5 - 0.5 * Math.cos(near * 19)) * 0.6 : 0, power = 0.5 + 0.5 * rush + 0.4 * dash;
            f.phase[j] += dt * TAU * s.beat * (0.8 + 1.5 * rush + 1.2 * dash) * (0.9 + 0.2 * Math.sin(j * 5));
            if (f.koi) { const k = f.koi; k.x = gx; k.y = -gz; k.phi = h - Math.PI / 2; k.t += dt; k.phase = f.phase[j]; k.power = power; k.rate = f.turn[j] * 1.4; k.curl(f.turn[j]); k.root.position.y = gy; k.pitch = tilt; k.jaw.value = gape; k.pose(); } else f.set.set(j, { x: gx, y: gy, z: gz, heading: h, pitch: tilt, roll: -f.turn[j] * 0.8, size: 1, phase: f.phase[j], power, turn: f.turn[j], fin: f.fin + j, gape });
            if (m && pool && near < 0) { const q = clamp((t - m.from - j * 0.05) / (bite - m.from), 0, 1), fall = q < 0.45 ? (1 - q / 0.45) ** 2 * -1 + 1 : 1, my = lvl - 0.9 + (near > -0.12 ? (near + 0.12) * -2 : 0), pull = soft((near + 0.14) / 0.14);
              P.set(spot + Math.sin(h) * 1.35, my + 6 * (1 - fall) - 0.25 * Math.max(0, q - 0.45), Math.cos(h) * 1.35); P.x += (gx + Math.sin(h) - P.x) * pull; P.z += (gz + Math.cos(h) - P.z) * pull; P.multiplyScalar(f.k).add(f.at); pool.put(j + f.i, P.x, P.y, P.z, (f.n > 1 ? 0.0042 : 0.0062) * (1 - 0.5 * pull), t * 2 + j); }
          }
          f.set?.commit();
        }
        pool?.end();
      }
      if (pack) { const a = t * 0.35, h = -Math.PI / 2 + 0.9 * Math.sin(a); bag.set.set(0, { x: Math.sin(h) * 1.6, y: 0.3 * Math.sin(t * 0.6), z: Math.cos(h) * 1.6, heading: h, pitch: 0, roll: 0, size: 1, phase: t * 6.5, power: 0.5, turn: 0.13 * Math.cos(a), fin: t * 4 }); bag.set.commit(); }
    },
  };
}
