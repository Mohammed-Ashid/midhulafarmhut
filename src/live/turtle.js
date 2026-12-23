// The flapshell turtle (made in Blender by turtle.py): shell, head and four webbed feet, rowed from here.
import { Group, MeshStandardMaterial } from 'three';
import { clamp, model, texture, water, wrap } from './shared.js';
import { POND } from './pond.js';
import { shadows } from './swim.js';

const SIZE = 0.40; // metres, along the shell
export async function turtle(uniforms) {
  const [g, map] = await Promise.all([model('turtle.glb'), texture('turtle.webp')]);
  const skin = water(new MeshStandardMaterial({ map, roughness: 0.42 }), uniforms), eye = water(new MeshStandardMaterial({ color: '#0b0906', roughness: 0.08 }), uniforms), part = {};
  g.scene.traverse((o) => { if (o.name) part[o.name] = o; if (o.isMesh) { o.material = /^eye/.test(o.name) ? eye : skin; o.frustumCulled = false; o.renderOrder = 1; } });
  const body = new Group(); body.add(g.scene); body.scale.setScalar(SIZE); body.rotation.order = 'YXZ'; const sh = shadows(1, uniforms), group = new Group(); group.add(sh.mesh, body);
  // round and round between the lilies, never the same way twice, and mostly clear of the place where the boy throws the food
  const GOAL = [[0.9, 8.9], [0.2, 10.4], [-1.5, 10.1], [-2.1, 9.2], [-1.2, 10.9], [0.3, 11.1], [0.9, 9.8], [-0.4, 10.3]];
  let n = 0, ox = 0, oz = 0, x = -1.6, z = 9.9, h = 2.2, w = 0, v = 0.12, ph = 0, last = 0;
  return {
    group, body,
    tick(dt, t, bed, drop) {
      if (Math.hypot(GOAL[n][0] + ox - x, GOAL[n][1] + oz - z) < 0.5) { n = (n + 1) % GOAL.length; ox = Math.random() * 0.7 - 0.35; oz = Math.random() * 0.6 - 0.3; } const gx = GOAL[n][0] + ox, gz = GOAL[n][1] + oz;
      const turn = clamp(wrap(Math.atan2(gx - x, gz - z) - h) * 0.8, -0.42, 0.42); w += (turn - w) * (1 - Math.exp(-dt * 1.2)); h += w * dt;
      const work = clamp(0.6 + 0.35 * Math.sin(t * 0.23) + 0.35 * Math.sin(t * 0.61 + 1), 0.12, 1); ph += dt * (1.2 + 2.6 * work); const push = Math.max(0, Math.sin(ph)); v += ((0.07 + 0.15 * work * (0.35 + push)) - v) * (1 - Math.exp(-dt * 2.5));
      x += Math.sin(h) * v * dt; z += Math.cos(h) * v * dt; const up = 0.5 + 0.5 * Math.sin(t * 0.17 - 1.2), y = POND.y - 0.09 - 0.30 * (1 - up ** 5);
      body.position.set(x, y, z); body.rotation.set(-0.05 + 0.10 * Math.cos(t * 0.17 - 1.2) * -0.6 + 0.015 * Math.sin(ph * 2), h, -w * 0.25 + 0.03 * Math.sin(ph));
      // opposite feet row together; the paddle turns flat on the way forward
      const row = (name, side, off, reach, rest) => { const f = part[name]; if (!f) return; const a = ph + off, s = Math.sin(a); f.rotation.set(0.75 * Math.max(0, Math.cos(a)) , side * (rest + reach * (0.45 + 0.55 * work) * s), side * (0.12 + 0.20 * Math.cos(a))); };
      row('footFL', 1, 0, 0.62, -0.30); row('footBR', -1, 0.3, 0.55, 0.65); row('footFR', -1, Math.PI, 0.62, -0.30); row('footBL', 1, Math.PI + 0.3, 0.55, 0.65);
      part.head.rotation.set(-0.10 - 0.10 * up, clamp(w * 0.9, -0.4, 0.4) + 0.10 * Math.sin(t * 0.5), 0); part.head.position.z = 0.44 - 0.035 * (0.5 + 0.5 * Math.sin(t * 0.31));
      sh.set(0, x, y, z, h, SIZE * 1.9, bed(x, z) + 0.03); sh.commit();
      if (up > 0.985 && t - last > 9) { last = t; drop(x + Math.sin(h) * 0.3, z + Math.cos(h) * 0.3, 0.35); } // comes up for air
    },
  };
}
