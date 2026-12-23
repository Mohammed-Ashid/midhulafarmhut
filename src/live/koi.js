// The koi: one skinned mesh from Blender, moved entirely by code.
// The spine follows the path the head has already swum, plus a travelling wave from the tail.
import { Color, DoubleSide, MeshStandardMaterial, Quaternion, Vector3, Vector4, Group } from 'three';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { clamp, model as load, texture, water, wrap } from './shared.js';
import { skinFile } from '../files.js';

const NS = 14, SEG = (5.05 - 1) / NS, STEP = 0.04, KEEP = 190;
const X = new Vector3(1, 0, 0), Z = new Vector3(0, 0, 1);
const qa = new Quaternion(), qb = new Quaternion();

const maps = {};
const skin = (n, full) => (maps[skinFile(n, full)] ??= texture(skinFile(n, full)));
const shared = {};

/** a koi of the given variety; the model and textures are fetched once and shared; full = full-size skins, even on a phone */
export async function loadKoi(uniforms, variety = 'kohaku', full) {
  const part = (n, srgb) => texture(skinFile(n, full), srgb);
  const base = (shared[skinFile('', full)] ??= Promise.all([load(skinFile('koi', full, 'glb')), part('normal', false), part('fin_orange'), part('fin_white')]));
  const [[g, normalMap, finO, finW], map] = await Promise.all([base, skin(variety, full)]);
  // the "Mouth Open" shape from Blender: the lower jaw swings down about its hinge, the upper lip pushes forward
  const jaw = { uGape: { value: 0 }, uFit: { value: new Vector4(0, 0, 0, 1) } };
  const body = water(new MeshStandardMaterial({ map, normalMap, roughness: 0.36, metalness: 0.04 }), { ...uniforms, ...jaw }, { vertex: { head: 'uniform float uGape; uniform vec4 uFit;', normal: '', position: `
if (uGape > .001) { vec3 b = position * uFit.w + uFit.xyz; float y = 1. - b.z, line = -.062 - .38 * y;
  float j = (1. - smoothstep(-.012, .004, b.y - line)) * (1. - smoothstep(.10, .42, y)), up = smoothstep(.0, .012, b.y - line) * (1. - smoothstep(.02, .2, y)), a = .42 * uGape * j;
  float ny = .30 + (y - .30) * cos(a) + (b.y + .17) * sin(a) - .03 * uGape * (j + up), nz = -.17 + (b.y + .17) * cos(a) + (y - .30) * sin(a);
  transformed += vec3(0., nz - b.y, y - ny) / uFit.w; }` } });
  body.normalScale.set(1.15, 1.15);
  const fin = (t) => water(new MeshStandardMaterial({ map: t, transparent: true, side: DoubleSide, depthWrite: false, forceSinglePass: true, roughness: 0.45 }), uniforms, { fins: true });
  const mats = {
    KoiBody: body, orange: finO, FinOrange: fin(finO), FinWhite: fin(finW),
    // iris and pupil drawn from the eye's own UVs
    KoiEye: water(new MeshStandardMaterial({ color: '#fff', roughness: 0.12 }), uniforms, { eyes: `
float e = min(1. - vUv.y, vUv.y);
vec3 k = mix(vec3(.003), vec3(.62,.36,.09), smoothstep(.185,.20,e));
k = mix(k, vec3(.25,.16,.08), smoothstep(.21,.32,e)); k = mix(k, vec3(.02,.014,.01), smoothstep(.34,.39,e));
diffuseColor.rgb = k;` }),
    KoiBarbel: water(new MeshStandardMaterial({ color: '#d9a27c', roughness: 0.4 }), uniforms),
  };
  mats.KoiEye.defines = { ...mats.KoiEye.defines, USE_UV: '' };

  const root = new Group(); const model = clone(g.scene); root.add(model);
  const bones = {};
  model.traverse((o) => {
    if (o.isBone) bones[o.name] = { o, rest: o.quaternion.clone(), pos: o.position.clone() };
    if (o.isMesh) {
      o.frustumCulled = false;
      const n = `${o.name} ${o.parent.name}`, isFin = /Fin_/.test(n);
      o.material = isFin ? (/Dorsal|Tail/.test(n) ? mats.FinOrange : mats.FinWhite) : /Eye/.test(n) ? mats.KoiEye : /Barbel/.test(n) ? mats.KoiBarbel : mats.KoiBody;
      o.renderOrder = isFin ? 2 : 1;
    }
  });
  // the file stores the body in its own units; measure how they relate to body units
  root.updateMatrixWorld(true);
  model.traverse((o) => {
    if (!o.isSkinnedMesh || o.material !== body) return; const p = o.geometry.attributes.position; let lo = 0, hi = 0;
    for (let i = 1; i < p.count; i++) { if (p.getZ(i) < p.getZ(lo)) lo = i; if (p.getZ(i) > p.getZ(hi)) hi = i; }
    const at = (i) => { const v = o.applyBoneTransform(i, new Vector3().fromBufferAttribute(p, i)); return o.localToWorld(v); }, a = at(lo), b = at(hi), k = (b.z - a.z) / (p.getZ(hi) - p.getZ(lo));
    jaw.uFit.value.set(b.x - p.getX(hi) * k, b.y - p.getY(hi) * k, b.z - p.getZ(hi) * k, k);
  });
  const koi = new Koi(root, bones, mats); koi.full = full; koi.jaw = jaw.uGape; 
  await koi.setVariety(variety);
  return koi;
}

class Koi {
  constructor(root, bones, mats) {
    Object.assign(this, { root, bones, mats, size: 1, pitch: 0 }); root.rotation.order = 'YXZ';
    this.reset(0, 0, 0, 0);
  }

  /** place the fish; turn = curvature of the water it has just swum through */
  reset(x, y, phi, turn) {
    this.x = x; this.y = y; this.phi = phi; this.rate = 0; this.phase = 0; this.t = 0; this.power = 0.6;
    this.trail = []; this.left = 0;
    for (let i = 0; i < KEEP; i++) this.trail.push(phi - turn * i * STEP);
  }

  /** bend the whole body along one curve, for turns that are set by hand */
  curl(turn) { this.left = 0; for (let i = 0; i < KEEP; i++) this.trail[i] = this.phi - turn * i * STEP; }

  back(d) { // heading the body had d body-units ago
    d *= this.size;
    // trail[0] was laid down `left` units ago, so older headings sit further along by that much
    if (d < this.left) return this.phi + ((this.trail[0] - this.phi) * d) / this.left;
    const f = clamp((d - this.left) / (STEP * this.size), 0, KEEP - 2), i = f | 0;
    return this.trail[i] + (this.trail[i + 1] - this.trail[i]) * (f - i);
  }

  /** 0 = not there, 1 = there; for a fish that is to come up out of dark water */
  show(k) { this.shown = k; for (const n of ['KoiBody', 'KoiEye', 'KoiBarbel', 'FinOrange', 'FinWhite']) { this.mats[n].transparent = true; this.mats[n].opacity = k; } }

  bent(a) { const k = this.most; return k ? k * Math.tanh(a / k) : a; } // in a tight turn the tail slides out rather than fold up

  /** swim for dt seconds towards heading `want`, at `speed` units a second (0 = hold position) */
  step(dt, want, speed, effort = 1, room = 1.7) { // room = tightest turn, in body units
    this.t += dt;
    const kick = 0.5 + 0.5 * Math.sin(this.t * 0.9 + 1.1);
    this.power += ((0.45 + 0.55 * kick) * effort - this.power) * Math.min(1, dt * 2);
    const v = speed * (0.7 + 0.5 * this.power);
    if (v > 0) {
      const w = clamp(wrap(want - this.phi) * 1.6, -v / (room * this.size), v / (room * this.size));
      this.rate += (w - this.rate) * Math.min(1, dt * 2.6);
      const was = this.phi; this.phi += this.rate * dt;
      this.x += Math.cos(this.phi) * v * dt; this.y += Math.sin(this.phi) * v * dt;
      this.left += v * dt;
      // note the heading at the exact moment each mark was passed, so the tail stays smooth at any frame rate
      while (this.left >= STEP * this.size) { this.left -= STEP * this.size; this.trail.unshift(this.phi - (this.phi - was) * clamp(this.left / (v * dt), 0, 1)); this.trail.pop(); }
    }
    this.phase += dt * (2.6 + 3.4 * this.power);
    this.pose();
  }

  /** take the place of a fish that swims by swim.js: x, z across the water, y up; the body follows the way the head has gone */
  follow(f) {
    const was = this.phi, d = this.at ? Math.min(2, Math.hypot(f.x - this.x, f.z + this.y)) : 0; this.phi = f.heading - Math.PI / 2;
    if (!this.at) { this.at = true; this.most = 1.15; this.size = f.size; this.root.scale.setScalar(f.size); this.curl(0); }
    else { const turn = wrap(this.phi - was); this.phi = was + turn; this.left += d; while (this.left >= STEP * this.size) { this.left -= STEP * this.size; this.trail.unshift(this.phi - turn * clamp(this.left / (d || 1), 0, 1)); this.trail.pop(); } }
    this.x = f.x; this.y = -f.z; this.phase = f.phase % 6283.18530718; this.t = f.fin / 3.1; this.power = f.power * 0.62; this.rate = f.omega; this.pitch = f.pitch; this.jaw.value = f.gape || 0; this.pose(); this.root.position.y = f.y; this.root.rotation.z = f.roll;
  }

  pose() {
    const { t, phase, power, phi, bones } = this;
    const wave = (y) => power * (0.03 + 0.04 * clamp((1.2 - y) / 1.2, 0, 1) + 0.42 * clamp((y - 1) / 4, 0, 1) ** 1.8) * Math.sin(phase - (2 * Math.PI * (y - 1)) / 4.6);
    const slope = (a, b) => -Math.atan2(wave(b) - wave(a), b - a);
    const turn = (n, x, z) => { const b = bones[n]; if (b) b.o.quaternion.copy(b.rest).multiply(qa.setFromAxisAngle(Z, z)).multiply(qb.setFromAxisAngle(X, x)); };
    turn('Head', 0, slope(0.3, 1) + clamp(this.rate * 0.22, -0.3, 0.3));
    let prev = 0;
    for (let i = 0; i < NS; i++) {
      const a = 1 + i * SEG, yaw = slope(a, a + SEG) + this.bent(this.back(a + SEG / 2 - 1) - phi);
      turn(`Spine${String(i + 1).padStart(2, '0')}`, 0, yaw - prev); prev = yaw;
    }
    const glide = 1.15 - power;
    for (const [tag, sd] of [['L', 1], ['R', -1]]) {
      const p = t * 3.1 + (sd > 0 ? 0.5 : 0), k = 0.1 + 0.26 * glide;
      turn(`Pectoral1${tag}`, k * Math.sin(p) + 0.1, sd * (0.32 * power - 0.1));
      turn(`Pectoral2${tag}`, k * 1.1 * Math.sin(p - 1.1), 0);
      turn(`Pelvic1${tag}`, 0.12 * Math.sin(p - 1.8) - 0.05, sd * 0.15 * power);
      turn(`Pelvic2${tag}`, 0.16 * Math.sin(p - 2.8), 0);
    }
    this.root.position.x = this.x; this.root.position.z = -this.y;
    this.root.rotation.set(-this.pitch, phi + Math.PI / 2, 0);
  }

  async setVariety(name) {
    this.want = name;
    const map = await skin(name, this.full);
    if (this.want !== name) return;
    this.variety = name;
    const b = this.mats.KoiBody, gold = name === 'ogon';
    b.map = map; b.metalness = gold ? 0.55 : 0.04; b.roughness = gold ? 0.3 : 0.36;
    this.mats.FinOrange.map = gold ? this.mats.FinWhite.map : this.mats.orange;
    this.mats.FinOrange.color = new Color(gold ? '#ffe9b0' : '#ffffff');
    this.mats.FinWhite.color = new Color(gold ? '#ffd98a' : '#ffffff');
  }
}
