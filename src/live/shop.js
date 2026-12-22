// The fish in the shop: alive in their places, and each one can swim a full loop.
import { DirectionalLight, Group, OrthographicCamera, Color, Scene } from 'three';
import { loadKoi } from './koi.js';
import { loadSpecies } from './species.js';

const TAU = Math.PI * 2, REST = -Math.PI / 2 + 0.24; // facing left, turned slightly towards us
// width: how many body units fit the picture box; x: middle of the fish, tail included; el: seen from this far above
const SET = {
  koi: { width: 6.6, x: 1.75, el: 16, beat: 0.9 }, comet: { width: 7.2, x: 2.1, el: 7, beat: 1.1 }, oranda: { width: 7, x: 2.1, el: 6, beat: 1 },
  betta: { width: 7.2, x: 2.1, el: 4, beat: 0.8, row: 2.6 }, guppy: { width: 6.8, x: 2, el: 5, beat: 2 }, cardinal: { width: 12.4, x: 1, el: 4, beat: 3.2, n: 10 },
};
const SPOTS = [[-4.3, 0.9], [-2.9, 2.2], [-2.2, -0.5], [-0.9, 1], [0.1, 2.5], [0.5, -1.6], [1.5, 0.4], [2.6, 1.8], [3.1, -1], [4.6, 0.7]];
const LOOP = 2.5; // seconds

export function shop({ el, sun, uniforms, coarse }) {
  const scene = new Scene(); scene.environmentIntensity = 0.7;
  const d = new DirectionalLight(new Color(1, 0.955, 0.86), 2.9); d.position.copy(sun).multiplyScalar(10); scene.add(d);
  const cam = new OrthographicCamera(0, 1, 0, -1, -2000, 2000), list = [];
  let made = null, t = 0, idle = 0, boxW = 0;

  const make = () => (made ??= Promise.all([...el.querySelectorAll('.card')].filter((c) => SET[c.dataset.id]).map(async (card, i) => {
    const kind = card.dataset.id, s = SET[kind], holder = new Group(), n = s.n || 1;
    const koi = kind === 'koi' ? await loadKoi(uniforms, 'kohaku') : null, set = koi ? null : await loadSpecies(kind, n, uniforms);
    holder.rotation.x = (s.el * Math.PI) / 180; holder.add(koi ? koi.root : set.group); scene.add(holder);
    const f = { card, kind, s, holder, koi, set, start: -99, phase: Array.from({ length: n }, (_, k) => 1.1 + k * 1.7), fin: i * 1.3, last: 0 };
    list[i] = f; card.classList.add('alive');
  })).then(() => layout()));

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
    swirl(card) { const f = list.find((x) => x?.card === card); if (f && t - f.start > LOOP + (f.set?.count > 1 ? 0.6 : 0)) f.start = t; },
    tick(dt) {
      t += dt;
      // on a phone nothing can hover, so now and then a fish on screen swims a loop by itself
      if (coarse && (idle += dt) > 3.6) { idle = 0; const on = list.filter((f) => { const r = f.card.getBoundingClientRect(); return r.top > 0 && r.top < innerHeight - 160 && t - f.last > 7; }); const f = on[(Math.random() * on.length) | 0]; if (f) { f.last = t; api.swirl(f.card); } }
      list.forEach((f, i) => {
        if (!f) return; const { s } = f, n = f.phase.length, small = n > 1 ? 0.52 : 1;
        f.holder.position.set(f.cx - s.x * f.k + Math.sin(t * 0.5 + i * 2) * 4, -f.cy + Math.sin(t * 0.7 + i * 1.7) * 4, 0);
        f.fin += dt * TAU * (s.row || s.beat * 0.6);
        for (let j = 0; j < n; j++) {
          const at = loop(t - f.start - j * 0.055), r = at ? at.rate : 0, R = 1.75 * small;
          const rest = (n > 1 ? -Math.PI / 2 + 0.12 * Math.sin(j * 2.1) : REST) + 0.05 * Math.sin(t * 0.6 + i + j), a = at ? at.a : 0, h = rest - a;
          // swim along a circle, shifted so the middle of the fish, not its head, stays over its own place
          const mid = 1.7 * small, x = R * (Math.cos(h) - Math.cos(rest)) + mid * (Math.sin(h) - Math.sin(rest)), z = R * (Math.sin(rest) - Math.sin(h)) + mid * (Math.cos(h) - Math.cos(rest));
          f.phase[j] += dt * TAU * s.beat * (0.9 + 0.2 * Math.sin(j * 5)) * (0.75 + 1.5 * r);
          const px = (n > 1 ? SPOTS[j][0] : 0) + x + (n > 1 ? 0.12 * Math.sin(t * 0.8 + j * 2) : 0), py = (n > 1 ? SPOTS[j][1] * 0.95 : 0) + (at ? at.rise * 0.45 * small : 0) + (n > 1 ? 0.08 * Math.sin(t + j) : 0), pz = z + (n > 1 ? ((j * 7) % 5) * 0.3 : 0);
          const power = (n > 1 ? 0.6 : 0.62) + 0.5 * r, roll = 0.32 * r;
          if (f.koi) { const k = f.koi; k.x = px; k.y = -pz; k.phi = h - Math.PI / 2; k.t += dt; k.phase = f.phase[j]; k.power = power; k.rate = -r * 0.9; k.curl(-0.30 * r); k.root.position.y = py; k.pose(); k.root.rotation.z = roll; }
          else f.set.set(j, { x: px, y: py, z: pz, heading: h, pitch: at ? 0.22 * Math.cos(at.a) * r : 0.02, roll, size: small, phase: f.phase[j], power, turn: (-0.27 * r) / small, fin: f.fin + j });
        }
        f.set?.commit();
      });
    },
  };
  el.querySelectorAll('.swim img').forEach((i) => i.addEventListener('load', layout)); // sizes come from the still pictures
  const card = (e) => e.target.closest?.('.card');
  el.addEventListener('pointerover', (e) => { const c = card(e); if (c && e.pointerType === 'mouse' && !c.contains(e.relatedTarget)) api.swirl(c); });
  el.addEventListener('click', (e) => { const c = card(e); if (c) api.swirl(c); });
  // each fish greets you once as it comes into view
  const met = new IntersectionObserver((es) => es.forEach((e) => { if (!e.isIntersecting) return; met.unobserve(e.target); const go = (n = 0) => { if (list.some((f) => f?.card === e.target)) setTimeout(() => api.swirl(e.target), 250 + Math.random() * 900); else if (n < 40) setTimeout(go, 250, n + 1); }; go(); }), { threshold: 0.75 });
  el.querySelectorAll('.card').forEach((c) => met.observe(c));
  return api;
}
