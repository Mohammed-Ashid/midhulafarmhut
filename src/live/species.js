// Fish other than the hero koi. Each species is one instanced mesh; the bending happens in the vertex shader:
// a travelling wave, a body that follows its own turn, and fins that trail behind the beat.
import { BufferAttribute, BufferGeometry, DoubleSide, InstancedBufferAttribute, InstancedMesh, DynamicDrawUsage, Group, MeshStandardMaterial, Matrix4, Quaternion, Vector3, Euler } from 'three';
import { model, texture, water } from './shared.js';
import { skinFile } from '../files.js';

// wave: tail swing in body units; len: wavelength; stiff: how much of the front stays still
export const KIND = {
  comet: { wave: 0.40, len: 4.8, normal: true, rough: 0.34, metal: 0.18, scale: 1 },
  sarasa: { model: 'comet', wave: 0.40, len: 4.8, normal: true, rough: 0.34, metal: 0.05 },
  oranda: { wave: 0.30, len: 4.8, normal: true, rough: 0.36, metal: 0.04 },
  cardinal: { wave: 0.34, len: 5.2, rough: 0.3, metal: 0.1, iris: 1 },
  guppy: { wave: 0.52, len: 5.2, normal: true, rough: 0.4, metal: 0.05 },
  betta: { wave: 0.34, len: 5.6, normal: true, rough: 0.36, metal: 0.12, iris: 0.5 },
};

const flat = (a, m, dir) => { // undo the file's quantisation so every fish shares one simple space
  const n = a.count, k = a.itemSize, o = new Float32Array(n * k), v = new Vector3();
  for (let i = 0; i < n; i++) {
    if (m) { v.set(a.getX(i), a.getY(i), a.getZ(i)); dir ? v.transformDirection(m) : v.applyMatrix4(m); v.toArray(o, i * 3); } else for (let j = 0; j < k; j++) o[i * k + j] = a.getComponent(i, j);
  }
  return new BufferAttribute(o, k);
};

export async function loadSpecies(name, count, uniforms) {
  const K = KIND[name];
  const [g, map, nm] = await Promise.all([model(`${K.model || name}.glb`), texture(skinFile(name)), K.normal ? texture(skinFile(`${K.model || name}_n`), false) : null]);
  g.scene.updateMatrixWorld(true);
  if (nm) { nm.repeat.set(1, 2); }
  const swim = new InstancedBufferAttribute(new Float32Array(count * 4), 4).setUsage(DynamicDrawUsage); // phase, power, turn, fin phase
  const gape = new InstancedBufferAttribute(new Float32Array(count), 1).setUsage(DynamicDrawUsage); // how far each mouth is open
  const group = new Group(), meshes = [];
  g.scene.traverse((o) => {
    if (!o.isMesh) return;
    const a = o.geometry.attributes, fins = a.uv.getY(0) > 0.6, // fins live in the lower half of the atlas
       geo = new BufferGeometry();
    geo.setIndex(o.geometry.index); geo.setAttribute('position', flat(a.position, o.matrixWorld)); geo.setAttribute('normal', flat(a.normal, o.matrixWorld, true));
    geo.setAttribute('uv', flat(a.uv)); geo.setAttribute('fin', flat(a._fin)); geo.setAttribute('swim', swim); geo.setAttribute('gape', gape);
    const P = geo.attributes.position; let nose = 0; for (let i = 1; i < P.count; i++) if (P.getZ(i) > P.getZ(nose)) nose = i;
    const lip = P.getY(nose).toFixed(3);
    const mat = new MeshStandardMaterial({ map, roughness: fins ? 0.5 : K.rough, metalness: fins ? 0 : K.metal, ...(fins ? { transparent: true, side: DoubleSide, depthWrite: false, forceSinglePass: true } : {}), ...(nm && !fins ? { normalMap: nm } : {}) });
    water(mat, uniforms, { fins, vertex: { head: `attribute vec4 fin; attribute vec4 swim; attribute float gape;
vec3 bend(vec3 p, out float yaw){ float d = -p.z, tail = max(d, 0.) / 4.;
  float w = swim.y * (.05 * clamp((.4 - d) / 1.4, 0., 1.) + ${K.wave.toFixed(2)} * pow(tail, 1.7)), a = swim.x - 6.28318 * d / ${K.len.toFixed(2)};
  float k = swim.z, t = k * d, side = w * sin(a);
  yaw = t - clamp(w * cos(a) * 6.28318 / ${K.len.toFixed(2)}, -.9, .9);
  float s = abs(t) < .001 ? d : sin(t) / k, c = abs(t) < .001 ? t * d * .5 : (1. - cos(t)) / k;
  return vec3(p.x * cos(yaw) + side * cos(t) + c, p.y, -s + p.x * sin(yaw) + side * sin(t)); }`,
      normal: 'float yaw; bend(position, yaw); { float c = cos(yaw), s = sin(yaw); objectNormal = vec3(c * objectNormal.x - s * objectNormal.z, objectNormal.y, s * objectNormal.x + c * objectNormal.z); }',
      // glTF is y-up: Blender's (x, y, z) fin direction becomes (x, z, -y)
      position: 'float yy; vec3 q = position + vec3(fin.x, fin.z, -fin.y) * sin(swim.w - fin.w * 2.6) * (.6 + .6 * swim.y);' + (fins ? '' : ` q.y -= .17 * gape * smoothstep(.58, .96, q.z) * (1. - smoothstep(${lip} - .05, ${lip} + .01, q.y));`) + ' transformed = bend(q, yy);' },
      iris: K.iris || 0 });
    const m = new InstancedMesh(geo, mat, count); m.instanceMatrix.setUsage(DynamicDrawUsage); m.frustumCulled = false; m.renderOrder = fins ? 3 : 1;
    if (meshes.length) m.instanceMatrix = meshes[0].instanceMatrix;
    meshes.push(m); group.add(m);
  });
  const M = new Matrix4(), Q = new Quaternion(), P = new Vector3(), S = new Vector3(), E = new Euler(0, 0, 0, 'YXZ');
  return {
    name, group, count,
    /** x, y (up), z, heading, pitch, roll, size, and swim state */
    set(i, f) {
      E.set(-f.pitch, f.heading, f.roll); M.compose(P.set(f.x, f.y, f.z), Q.setFromEuler(E), S.setScalar(f.size)); meshes[0].setMatrixAt(i, M);
      swim.setXYZW(i, f.phase % 6283.18530718, f.power, f.turn * f.size, f.fin % 6283.18530718); gape.setX(i, f.gape || 0);
    },
    show(n) { meshes.forEach((m) => { m.count = n; }); },
    commit() { meshes[0].instanceMatrix.needsUpdate = true; swim.needsUpdate = true; gape.needsUpdate = true; },
  };
}
