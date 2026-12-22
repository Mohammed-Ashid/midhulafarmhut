// The fish in the shop: alive in their places, and each one can swim a full loop.
import { DirectionalLight, Group, OrthographicCamera, Color, Scene, Vector3 } from 'three';
import { loadKoi } from './koi.js';
import { loadSpecies } from './species.js';
import { pellets } from './food.js';

const TAU = Math.PI * 2, REST = -Math.PI / 2 + 0.24; // facing left, turned slightly towards us
// width: how many body units fit the picture box; x: middle of the fish, tail included; el: seen from this far above
const SET = {
  koi: { width: 6.6, x: 1.75, el: 16, beat: 0.9 }, comet: { width: 7.2, x: 2.1, el: 7, beat: 1.1 }, oranda: { width: 7, x: 2.1, el: 6, beat: 1 },
  betta: { width: 7.2, x: 2.1, el: 4, beat: 0.8, row: 2.6 }, guppy: { width: 6.8, x: 2, el: 5, beat: 2 }, cardinal: { width: 12.4, x: 1, el: 4, beat: 3.2, n: 10 },
};
const SPOTS = [[-4.3, 0.9], [-2.9, 2.2], [-2.2, -0.5], [-0.9, 1], [0.1, 2.5], [0.5, -1.6], [1.5, 0.4], [2.6, 1.8], [3.1, -1], [4.6, 0.7]];
const LOOP = 2.5; // seconds
const RISE = 0.95; // seconds from noticing the food to taking it
const soft = (v) => { const p = Math.min(1, Math.max(0, v)); return p * p * p * (p * (p * 6 - 15) + 10); };

export function shop({ el, sun, uniforms, coarse }) {
  const scene = new Scene(); scene.environmentIntensity = 0.7;
  const d = new DirectionalLight(new Color(1, 0.955, 0.86), 2.9); d.position.copy(sun).multiplyScalar(10); scene.add(d);
  const cam = new OrthographicCamera(0, 1, 0, -1, -2000, 2000), list = [];
  let made = null, t = 0, idle = 0, boxW = 0, pool = null; const spot = new Vector3();

  const make = () => (made ??= Promise.all([...el.querySelectorAll('.card')].filter((c) => SET[c.dataset.id]).map(async (card, i) => {
    const kind = card.dataset.id, s = SET[kind], holder = new Group(), n = s.n || 1;
    const koi = kind === 'koi' ? await loadKoi(uniforms, 'kohaku') : null, set = koi ? null : await loadSpecies(kind, n, uniforms);
    holder.rotation.x = (s.el * Math.PI) / 180; holder.add(koi ? koi.root : set.group); scene.add(holder);
    const f = { card, kind, s, holder, koi, set, start: -99, phase: Array.from({ length: n }, (_, k) => 1.1 + k * 1.7), fin: i * 1.3, last: 0 };
    list[i] = f; card.classList.add('alive');
  })).then(() => { layout(); pellets(uniforms, 40).then((p) => { pool = p; scene.add(p.group); }).catch(() => {}); }));

  function layout() {
    const b = el.getBoundingClientRect(); if (!b.width) return; boxW = b.width;
    cam.right = b.width; cam.bottom = -b.height; cam.updateProjectionMatrix();
    for (const f of list) {
      if (!f) continue; const img = f.card.querySelector('.swim img'), q = f.card.querySelector('.swim').getBoundingClientRect(), w = img.clientWidth, ratio = img.naturalWidth ? img.naturalHeight / img.naturalWidth : 0.5;
      const k = Math.min(w, q.height / ratio) / f.s.width; // the same size as the still picture
      f.holder.scale.setScalar(k); f.k = k; f.cx = q.left - b.left + q.width / 2; f.cy = q.top - b.top + q.height / 2;
    }
  }

  // where a fish is on its loop: out along a circle that goes away from us and comes back, easing in and out
  const loop = (age) => {
    if (age <= 0 || age >= LOOP) return null; const p = age / LOOP, e = p * p * p * (p * (p * 6 - 15) + 10), rate = 30 * p * p * (1 - p) * (1 - p) / 1.875;
    return { a: e * TAU, rate, rise: Math.sin(e * TAU) };
  };
  const api = {
    scene, cam, layout,
    enter: async () => { await make(); layout(); },
    /** food falls in; the fish comes up for it and swims a loop on the way home */
    feed(card) {
      const f = list.find((x) => x?.card === card); if (!f || (f.meal && t < f.meal.eat + 0.5)) return; if (!pool) { api.swirl(card); return; }
      const busy = f.start + LOOP + (f.set?.count > 1 ? 0.6 : 0) - t, many = f.phase.length > 1; f.meal = { from: t, eat: t + Math.max(1.25, busy > 0 ? busy + RISE : 0), n: many ? 6 : 1, crumbs: [] }; f.start = f.meal.eat;
    },
    swirl(card) { const f = list.find((x) => x?.card === card); if (f && !(f.meal && t < f.meal.eat) && t - f.start > LOOP + (f.set?.count > 1 ? 0.6 : 0)) f.start = t; },
    tick(dt) {
      t += dt;
      // on a phone nothing can hover, so now and then a fish on screen swims a loop by itself
      if (coarse && (idle += dt) > 3.6) { idle = 0; const on = list.filter((f) => { const r = f.card.getBoundingClientRect(); return r.top > 0 && r.top < innerHeight - 160 && t - f.last > 7; }); const f = on[(Math.random() * on.length) | 0]; if (f) { f.last = t; api.swirl(f.card); } }
      pool?.begin();
      list.forEach((f, i) => {
        if (!f) return; const { s } = f, n = f.phase.length, small = n > 1 ? 0.52 : 1;
        f.holder.position.set(f.cx - s.x * f.k + Math.sin(t * 0.5 + i * 2) * 4, -f.cy + Math.sin(t * 0.7 + i * 1.7) * 4, 0);
        f.fin += dt * TAU * (s.row || s.beat * 0.6);
        for (let j = 0; j < n; j++) {
          const at = loop(t - f.start - j * 0.055), r = at ? at.rate : 0, R = 1.75 * small;
          const rest = (n > 1 ? -Math.PI / 2 + 0.12 * Math.sin(j * 2.1) : REST) + 0.05 * Math.sin(t * 0.6 + i + j), a = at ? at.a : 0, h = rest - a;
          // swim along a circle, shifted so the middle of the fish, not its head, stays over its own place
          const mid = 1.7 * small, x = R * (Math.cos(h) - Math.cos(rest)) + mid * (Math.sin(h) - Math.sin(rest)), z = R * (Math.sin(rest) - Math.sin(h)) + mid * (Math.cos(h) - Math.cos(rest));
          // food: up to the pellet, a gulp, and the loop brings it back down
          const m = f.meal, bite = m ? m.eat + j * 0.055 : 0, up = !m ? 0 : t < bite ? soft((t - bite + RISE) / RISE) : 1 - soft((t - bite) / LOOP), dash = m && t < bite && t > bite - RISE ? Math.sin(((bite - t) / RISE) * Math.PI) : 0, near = m ? t - bite : 9;
          const gape = near > -0.3 && near < 0.12 ? 1 - Math.max(0, near / 0.12) : near > 0 && near < 1 ? (1 - near) * (0.5 - 0.5 * Math.cos(near * 19)) * 0.7 : 0;
          const out = 0.35 * small * up, lift = 1.15 * small * up, tilt = 0.42 * (near < 0 ? up : up * Math.max(0, 1 - near * 1.6));
          f.phase[j] += dt * TAU * s.beat * (0.9 + 0.2 * Math.sin(j * 5)) * (0.75 + 1.5 * r + 1.3 * dash);
          const px = (n > 1 ? SPOTS[j][0] : 0) + x + out * Math.sin(rest) + (n > 1 ? 0.12 * Math.sin(t * 0.8 + j * 2) : 0), py = (n > 1 ? SPOTS[j][1] * 0.95 : 0) + lift + (at ? at.rise * 0.45 * small : 0) + (n > 1 ? 0.08 * Math.sin(t + j) : 0), pz = z + out * Math.cos(rest) + (n > 1 ? ((j * 7) % 5) * 0.3 : 0);
          const power = (n > 1 ? 0.6 : 0.62) + 0.5 * r + 0.4 * dash, roll = 0.32 * r;
          if (f.koi) { const k = f.koi; k.x = px; k.y = -pz; k.phi = h - Math.PI / 2; k.t += dt; k.phase = f.phase[j]; k.power = power; k.rate = -r * 0.9; k.curl(-0.30 * r); k.root.position.y = py; k.pitch = tilt; k.jaw.value = gape; k.pose(); k.root.rotation.z = roll; }
          else f.set.set(j, { x: px, y: py, z: pz, heading: h, gape, pitch: tilt + (at ? 0.22 * Math.cos(at.a) * r : 0.02), roll, size: small, phase: f.phase[j], power, turn: (-0.27 * r) / small, fin: f.fin + j });
          if (m && pool && j < m.n && t < bite + 1.4) {
            // the pellet falls in, slows, and drifts down to exactly where the mouth will be
            const size = n > 1 ? 0.1 : 0.17, end = [(n > 1 ? SPOTS[j][0] : 0) + (0.35 + 1.04) * small * Math.sin(REST), (n > 1 ? SPOTS[j][1] * 0.95 : 0) + (1.15 + 0.36) * small, (0.35 + 1.04) * small * Math.cos(REST)];
            f.holder.updateMatrix(); const put = (k, x, y, z, q, a) => { spot.set(x, y, z).applyMatrix4(f.holder.matrix); pool.put(k, spot.x, spot.y, spot.z, q * f.k, a, k); };
            if (t < bite) { const q = Math.max(0, (t - m.from - j * 0.05) / (bite - m.from - j * 0.05)), fall = Math.pow(1 - q, 2.6), pull = soft((near + 0.16) / 0.16); put(i + j, end[0] + 0.14 * Math.sin(q * 9 + j) * (1 - q) + (px + 0.95 * small * Math.sin(h) - end[0]) * pull, end[1] + 2.4 * fall + (py + (f.koi ? 0.2 : 0.3) * small - end[1]) * pull, end[2], size * Math.min(1, q * 8) * (1 - 0.5 * pull), t * 2.2 + j); }
            else for (let c = 0; c < 3; c++) { const a = c * 2.3 + i, w = 1 - Math.exp(-near * 2.4); put(c, end[0] - (0.3 + 0.3 * Math.abs(Math.cos(a))) * small * w - 0.06 * small, end[1] + Math.sin(a) * 0.35 * small * w - near * 0.35 * small, end[2] + 0.2, size * 0.34 * (1 - near / 1.4), near * 3 + c); }
          }
        }
        f.set?.commit();
      });
      pool?.end();
    },
  };
  el.querySelectorAll('.swim img').forEach((i) => i.addEventListener('load', layout)); // sizes come from the still pictures
  const card = (e) => e.target.closest?.('.card');
  el.addEventListener('pointerover', (e) => { const c = card(e); if (c && e.pointerType === 'mouse' && !c.contains(e.relatedTarget)) api.swirl(c); });
  el.addEventListener('click', (e) => { const c = card(e); if (c) (e.target.closest('.swim') ? api.feed : api.swirl)(c); });
  // each fish greets you once as it comes into view
  const met = new IntersectionObserver((es) => es.forEach((e) => { if (!e.isIntersecting) return; met.unobserve(e.target); const go = (n = 0) => { if (list.some((f) => f?.card === e.target)) setTimeout(() => api.swirl(e.target), 250 + Math.random() * 900); else if (n < 40) setTimeout(go, 250, n + 1); }; go(); }), { threshold: 0.75 });
  el.querySelectorAll('.card').forEach((c) => met.observe(c));
  return api;
}
