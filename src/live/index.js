// One canvas behind the page: the rendered walk, with everything that lives drawn into it.
// Fish, food, rings, wind in the leaves and rain are worked out here; the place itself comes from film.js.
import { DataTexture, HalfFloatType, LinearFilter, LinearMipmapLinearFilter, LinearSRGBColorSpace, Mesh, NoColorSpace, NoToneMapping, OrthographicCamera, PerspectiveCamera, PlaneGeometry, Scene, ShaderMaterial, Texture, Vector2, Vector3, Vector4, WebGLRenderer, WebGLRenderTarget } from 'three';
import { bowls as makeBowls, COLS, SHELVES, DEPTH } from './bowls.js';
import { film as makeFilm } from './film.js';
import { clamp } from './shared.js';
import { POND, overWater, pond as makePond } from './pond.js';
import { EXTRA, WALK } from './shader.js';
import { wind } from './wind.js';
import { waves } from './waves.js';
import PATH from './path.json';
import { PHONE, file, cut, TALL } from '../files.js';
import { AT } from '../stops.js';

const $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)];
const smooth = (a, b, t) => { const k = clamp((t - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };

/** which photograph the ray meets. frames: [{ id, at: [4 corners in Blender metres, one after the other round the edge] }] */
const pickFrame = (frames, eye, ray) => {
  const a = new Vector3(), b = new Vector3(), n = new Vector3(), q = new Vector3(), put = (o, p) => o.set(p[0], p[2], -p[1]);
  for (const f of frames) { const o = put(new Vector3(), f.at[0]); put(a, f.at[1]).sub(o); put(b, f.at[3]).sub(o); n.crossVectors(a, b); const k = n.dot(q.copy(o).sub(eye)) / n.dot(ray); if (!(k > 0)) continue; q.copy(eye).addScaledVector(ray, k).sub(o); const x = q.dot(a) / a.lengthSq(), y = q.dot(b) / b.lengthSq(); if (x > 0 && x < 1 && y > 0 && y < 1) return f.id; }
  return null;
};

export async function start({ capture = false } = {}) {
  let renderer; const holder = $('[data-stage]'), root = document.documentElement;
  try { renderer = new WebGLRenderer({ antialias: false, powerPreference: 'high-performance', failIfMajorPerformanceCaveat: !capture, preserveDrawingBuffer: capture }); } catch { return; }
  renderer.toneMapping = NoToneMapping; renderer.outputColorSpace = LinearSRGBColorSpace; /* every colour is written as it is; one program then serves the canvas and a picture */ renderer.debug.checkShaderErrors = capture; renderer.autoClear = false; const canvas = renderer.domElement; canvas.setAttribute('aria-hidden', 'true');
  const time = { value: 0 }, film = makeFilm(renderer, { ...EXTRA, uTime: time }), LAST_STOP = film.count - 1, cam = film.cam, sections = $$('[data-stop]'), dir = film.kind;
  const flat = async (n) => { const t = new Texture(await createImageBitmap(await file(n), { premultiplyAlpha: 'premultiply', colorSpaceConversion: 'none' })); t.colorSpace = NoColorSpace; t.flipY = false; t.generateMipmaps = /under0/.test(n); t.minFilter = t.generateMipmaps ? LinearMipmapLinearFilter : LinearFilter; t.magFilter = LinearFilter; t.needsUpdate = true; return t; };

  /* how far along the page is, as a number of stops: each stop rests while its section is read, then the walk goes on */
  let marks = [], u = 0, want = 0, pan = 0, wantPan = 0, W0 = 1, H0 = 1;
  const measure = () => { W0 = holder.clientWidth; H0 = holder.clientHeight; const y0 = scrollY; marks = sections.map((s) => { const r = s.getBoundingClientRect(), top = r.top + y0, bottom = r.bottom + y0; return { from: top, to: Math.max(top, bottom - innerHeight) }; }); };
  const read = () => {
    const y = scrollY; let k = marks.length - 1; for (let i = 0; i < marks.length - 1; i++) if (y < marks[i + 1].from) { k = i; break; }
    k = Math.min(k, LAST_STOP); const m = marks[k], n = k < LAST_STOP ? marks[k + 1] : null; want = !n || y <= m.to ? k : k + clamp((y - m.to) / Math.max(1, n.from - m.to), 0, 1); wantPan = m.to > m.from ? clamp(((y - m.from) / (m.to - m.from)) * 2 - 1, -1, 1) : 0; if (y < m.from) wantPan = -1;
  };
  measure(); read(); film.frame(W0, H0); u = want; film.place(u, wantPan); film.pick(u);

  const aside = new WebGLRenderTarget(4, 4, { type: HalfFloatType }), warm = (s, scene, c = cam) => { renderer.setRenderTarget(aside); const p = renderer.compileAsync(s, c, scene).catch(() => {}); renderer.setRenderTarget(null); return p; }; // compiled for a picture on its own, which is how they are drawn
  const P = await makePond(warm), sea = waves(renderer, { phone: PHONE }), mark = P.drop; P.drop = (x, z, w) => { mark(x, z, w); sea.push(x, z, 0.07 + 0.05 * w, w); }; let B = null;
  const blank = new DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1); blank.needsUpdate = true; const pic = { value: dir === 'wide' ? new Vector2(1 / 1920, 1 / 1116) : new Vector2(1 / 864, 1 / 1542) }, home = film.plate0.lens;
  const U = { ...EXTRA, ...film.warp.out, tA: { value: blank }, tB: { value: blank }, uK: { value: 0 }, m0: { value: home.m }, s0: { value: home.s }, uFrom: { value: home.e }, uTexel: pic, uSharp: { value: PHONE ? 0.3 : 0.5 }, tData: { value: blank }, tFish: { value: blank }, uFish: { value: 0 }, uTime: time, uRain: { value: 0 }, uWind: { value: 1 }, uLevel: { value: POND.y }, uGlass: { value: 1 }, uFront: { value: 99 }, uEye: { value: cam.position }, uDrops: { value: P.drops }, uLook: { value: new Vector2() },
    tAir: { value: blank }, uAir: { value: 0 }, tWave: { value: blank }, uWave: { value: sea.box }, tUnder: { value: blank }, tSky: { value: blank }, tLut: { value: blank }, tKid: { value: blank }, uPond: { value: 0 }, uKidOn: { value: 1 }, uKidMix: { value: 0 }, uKidN: { value: 1 }, uKidZ: { value: 5 }, uRange: { value: new Vector2(...PATH[dir].range) }, uKidA: { value: new Vector2() }, uKidB: { value: new Vector2() }, uKidBox: { value: new Vector4(...PATH[dir].kid.box) } };
  const corners = Array.from({ length: 3 }, () => new Vector3()), sheet = new PlaneGeometry(2, 2), quad = new Mesh(sheet, new ShaderMaterial({ uniforms: { ...U, cX: { value: corners[0] }, cY: { value: corners[1] }, cO: { value: corners[2] } }, depthTest: false, depthWrite: false, toneMapped: false,
    vertexShader: 'varying vec3 dir; varying vec2 scr; uniform vec3 cX, cY, cO; void main(){ scr = uv; dir = cO + cX * position.x + cY * position.y; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: WALK }));
  quad.frustumCulled = false; const stage = new Scene(), flatCam = new OrthographicCamera(-1, 1, 1, -1, 0, 1); stage.add(quad);
  const pool = new WebGLRenderTarget(4, 4, { type: HalfFloatType, samples: PHONE ? 2 : 4, generateMipmaps: false }); pool.texture.minFilter = pool.texture.magFilter = LinearFilter; U.tFish.value = pool.texture; const air = pool.clone(); air.samples = 2; U.tAir.value = air.texture;
  const first = [flat(`film/${dir}/d0.webp`).then((t) => { U.tData.value = t; }),
    ...[['tUnder', 'under0'], ['tSky', 'sky0'], ['tKid', 'kid0']].map(([k, n]) => flat(`film/${dir}/${n}.webp`).then((t) => { U[k].value = t; })), flat(`film/${dir}/lut.webp`).then((t) => { U.tLut.value = t; })];

  let lastY = scrollY, rested = 0;

  /* pointer */
  const look = { x: 0, y: 0 }, aim = { x: 0, y: 0 }, ray = new Vector3(), v = new Vector3();
  const free = (e) => !e.target.closest?.('a, button, input, textarea, select, summary, details, dialog, .sign, .tag, header, footer, .rest');
  const cast = (e) => { const x = (e.clientX / W0) * 2 - 1, y = 1 - (e.clientY / H0) * 2; return ray.copy(corners[2]).addScaledVector(corners[0], x).addScaledVector(corners[1], y).normalize(); };
  const onWater = (e) => { cast(e); if (ray.y > -0.02) return null; const k = (POND.y - cam.position.y) / ray.y, x = cam.position.x + ray.x * k, z = cam.position.z + ray.z * k; return overWater(x, z) ? [x, z] : null; };
  const onBowl = (e) => { if (!B) return -1; cast(e); let best = -1; B.list.forEach((f, i) => { v.copy(f.at).sub(cam.position); const k = v.dot(ray); if (k > 0 && v.addScaledVector(ray, -k).length() < 0.25) best = i; }); return best; };
  const at = (n) => Math.abs(u - n) < 0.3; let tapped = null, down = null, over = -1, lastRing = null, paused = false;
  // food: one click with a mouse, two quick taps in the same place with a finger (a drag or a scroll never counts)
  const wantsFood = (e) => { if (e.pointerType === 'mouse') return true; const twice = tapped && e.timeStamp - tapped.t < 380 && Math.hypot(e.clientX - tapped.x, e.clientY - tapped.y) < 44; tapped = twice ? null : { t: e.timeStamp, x: e.clientX, y: e.clientY }; return twice; };
  addEventListener('pointerdown', (e) => { if (e.button || !free(e) || paused) return; down = { x: e.clientX, y: e.clientY }; if (u < 0.6) { const p = onWater(e); if (p) { P.drop(...p, 1); P.life?.startle(...p); lastRing = down; } } });
  addEventListener('pointerup', (e) => { if (!down || paused) return; const far = Math.hypot(e.clientX - down.x, e.clientY - down.y); down = null; if (far >= 12) { tapped = null; return; }
    if (at(0)) { if (wantsFood(e)) { const p = onWater(e); if (p) { P.feed(...p); root.classList.add('fed'); } } } else if (at(AT.fish)) { const i = onBowl(e); if (i >= 0) B.feed(i); } else if (at(AT.wall)) { const id = W.pick(e); if (id) dispatchEvent(new CustomEvent('photo', { detail: id })); } });
  addEventListener('pointercancel', () => { down = null; tapped = null; });
  addEventListener('pointermove', (e) => { if (e.pointerType !== 'mouse' || paused) return; aim.x = (e.clientX / W0) * 2 - 1; aim.y = 1 - (e.clientY / H0) * 2;
    if (at(0) && free(e) && (!lastRing || Math.hypot(e.clientX - lastRing.x, e.clientY - lastRing.y) > (down ? 60 : 150))) { const p = onWater(e); if (p) P.drop(...p, down ? 0.5 : 0.16); lastRing = { x: e.clientX, y: e.clientY }; }
    const i = at(AT.fish) && free(e) ? onBowl(e) : at(AT.wall) && free(e) ? W.pick(e) || -1 : -1; if (i !== over) { over = i; if (i >= 0) B.swirl(i); root.style.cursor = i !== -1 ? 'pointer' : ''; } }, { passive: true });

  /* the child: every few seconds a pinch from the dish, thrown on the water. 61 pictures, from Blender; the food leaves the hand at the 32nd */
  const kid = { t: -2.6, sent: false, sheet: false }, LAST = 60, RATE = 19, cellOf = (i, o) => o.set(i % 8, Math.floor(i / 8));
  const child = (dt) => {
    if (!kid.sheet) return; if (u > 0.002) kid.t = kid.t <= 0 ? -2 : kid.t + 3 * dt; else kid.t += dt; const f = clamp(kid.t * RATE, 0, LAST), i = Math.min(LAST - 1, Math.floor(f)); cellOf(i, U.uKidA.value); cellOf(i + 1, U.uKidB.value); U.uKidMix.value = f - i;
    if (f >= 31 && !kid.sent) { kid.sent = true; P.fling(PATH[dir].kid.toss, -1.15 + Math.random() * 1.0, 8.5 + Math.random() * 0.8); }
    if (kid.t > LAST / RATE + 0.1) { kid.t = -(7 + Math.random() * 4); kid.sent = false; }
  };

  /* the photographs on the wall */
  const box = new Vector3(), W = { frames: Object.values(import.meta.glob('./frames.js', { eager: true }))[0]?.FRAMES || [], pick(e) { cast(e); return pickFrame(W.frames, cam.position, ray); } };
  // where a photograph hangs on the screen now, so that it can open from there
  window.__frameBox = (id) => { const f = W.frames.find((x) => x.id === id); if (!f || paused || Math.abs(u - AT.wall) > 0.3) return null; let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const p of f.at) { box.set(p[0], p[2], -p[1]).project(cam); const x = ((box.x + 1) / 2) * W0, y = ((1 - box.y) / 2) * H0; a = Math.min(a, x); b = Math.min(b, y); c = Math.max(c, x); d = Math.max(d, y); } return { x: a, y: b, width: c - a, height: d - b }; };

  /* rain, switched on by the visitor */
  let rain = 0; const rainy = () => root.classList.contains('rain');

  /* the price tags hang under their bowls and shelves */
  const tags = $$('[data-pin]').map((el) => ({ el, stop: +el.closest('[data-stop]').dataset.stop, at: el.dataset.pin === 'bowl' ? new Vector3(COLS[el.dataset.i % 3], SHELVES[(el.dataset.i / 3) | 0] - 0.062, DEPTH + 0.27) : new Vector3(...el.dataset.pin.split(',').map(Number)) }));
  const pins = () => { for (const t of tags) { const k = film.stopReady(t.stop) || film.stopLost(t.stop) ? clamp(1 - Math.abs(u - t.stop) * 9, 0, 1) : 0; if (!k) { if (t.on !== 0) { t.on = 0; t.el.style.opacity = 0; t.el.style.pointerEvents = 'none'; } continue; }
    v.copy(t.at).project(cam); const x = ((v.x + 1) / 2) * W0, y = ((1 - v.y) / 2) * H0; if (t.on !== 1) { t.on = 1; t.el.style.pointerEvents = ''; } t.el.style.opacity = k; t.el.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0) translate(-50%,0)`; } };

  // a slip under a frame is as wide as the frame
  const slips = $('[data-stop="' + AT.wall + '"] .tags'); let wideSlip = 0;
  const slipWidth = () => { if (Math.abs(u - AT.wall) > 0.12) return; const y = -6.36; v.set(2.492, 1.8, y).project(cam); const a = v.x; v.set(3.028, 1.8, y).project(cam); const w = Math.round(((v.x - a) / 2) * W0); if (w !== wideSlip) { wideSlip = w; slips.style.setProperty('--slip', `${w}px`); slips.classList.toggle('tight', w < 178); } };

  /* the words belong to the stops: they clear the view while you walk */
  const holds = sections.map((s) => s.querySelector('.hold')), shown = holds.map(() => null);
  const panels = () => holds.forEach((h, i) => { const d = Math.abs(u - i), on = d < (shown[i] ? 0.09 : 0.035); if (on === shown[i]) return; shown[i] = on; h.classList.toggle('away', !on); });

  /* let go half way between two stops, and the walk finishes by itself */
  let glide = null, leap = null, held = false, heading = 1; const drop = () => { glide = null; };
  addEventListener('wheel', drop, { passive: true }); addEventListener('keydown', drop); addEventListener('touchstart', () => { held = true; drop(); }, { passive: true }); for (const n of ['touchend', 'touchcancel']) addEventListener(n, () => { held = false; }, { passive: true });
  addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse') { held = true; drop(); } }); for (const n of ['pointerup', 'pointercancel', 'dragend', 'blur']) addEventListener(n, () => { held = false; }); for (const n of ['popstate', 'hashchange']) addEventListener(n, drop);
  const carry = (dt) => {
    if (glide && Math.abs(scrollY - glide.y) > 2) glide = null; // someone else moved the page
    if (glide) { glide.t += dt; const k = clamp(glide.t / glide.T, 0, 1); scrollTo({ top: glide.from + (glide.to - glide.from) * k * k * k * (k * (6 * k - 15) + 10), behavior: 'instant' }); glide.y = scrollY; if (k >= 1) glide = null; return; }
    const f = want - Math.floor(want); if (held || rested < 0.35 || f < 0.004 || f > 0.996) return; const i = Math.floor(want), on = heading > 0 ? f > 0.03 : f > 0.97, to = on ? marks[i + 1].from + 1 : marks[i].to - 1;
    glide = { from: scrollY, y: scrollY, to, t: 0, T: Math.min(4.5, 0.9 + Math.abs(to - scrollY) / innerHeight) };
  };

  /* loop */
  let raf = 0, last = 0, slow = 0, minGap = PHONE ? 1000 / 63 : 0, near = -1, CW = 1, CH = 1;
  const MOST = PHONE ? 1.3e6 : 2.6e6, LEAST = 0.5; // pixels
  const size = () => {
    const fit = (most) => Math.min(devicePixelRatio || 1, 2, Math.sqrt(most / (W0 * H0))), r = fit(MOST), k = fit(MOST * 0.45); renderer.setPixelRatio(r); renderer.setSize(W0, H0, false); film.frame(W0, H0); CW = canvas.width; CH = canvas.height;
    for (const t of [pool, air]) t.setSize(Math.round(W0 * k), Math.round(H0 * k)); film.warp.size(CW, CH); part.setSize(CW, CH);
  };
  /* When the graphics card is busy fewer pixels are worked out and then spread over the same canvas: nothing is resized, so nothing flashes. */
  const part = new WebGLRenderTarget(4, 4, { depthBuffer: false }), spread = new Mesh(sheet, new ShaderMaterial({ uniforms: { t: { value: part.texture }, s: { value: new Vector2(1, 1) }, e: { value: new Vector2() }, h: { value: 0 } }, depthTest: false, depthWrite: false, toneMapped: false,
    vertexShader: 'varying vec2 q; void main(){ q = uv; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: 'precision highp float; varying vec2 q; uniform sampler2D t; uniform vec2 s, e; uniform float h; vec3 at(vec2 u){ return texture2D(t, clamp(u, e * .5, s - e * .5)).rgb; } void main(){ vec2 u = q * s; vec3 c = at(u), b = (at(u + vec2(e.x, 0.)) + at(u - vec2(e.x, 0.)) + at(u + vec2(0., e.y)) + at(u - vec2(0., e.y))) * .25; gl_FragColor = vec4(clamp(c + clamp((c - b) * h, -.12, .12), 0., 1.), 1.); }' })), sheetOf = new Scene(); spread.frustumCulled = false; sheetOf.add(spread); part.texture.minFilter = part.texture.magFilter = LinearFilter; part.texture.generateMipmaps = false;
  let share = 1; const paint = () => {
    if (share > 0.985) { renderer.render(stage, flatCam); return; }
    const w = Math.round(CW * share), h = Math.round(CH * share), m = spread.material.uniforms; part.viewport.set(0, 0, w, h); part.scissor.set(0, 0, w, h); part.scissorTest = true; renderer.setRenderTarget(part); renderer.render(stage, flatCam); renderer.setRenderTarget(null);
    m.s.value.set(w / CW, h / CH); m.e.value.set(1 / CW, 1 / CH); m.h.value = 1.1 * (1 - share) + 0.15; renderer.render(sheetOf, flatCam);
  };
  /* how long the graphics card takes, where it tells, and how many pictures came late: twice a second the share of pixels follows */
  const gl = renderer.getContext(), clock = gl.getExtension('EXT_disjoint_timer_query_webgl2'), asked = [], idle = []; let gpu = 0, seen = 0, late = 0, since = 0, calm = 0, patience = 2;
  const ask = () => { if (!clock || asked.length > 3) return null; const q = idle.pop() || gl.createQuery(); gl.beginQuery(clock.TIME_ELAPSED_EXT, q); return q; };
  const told = () => { while (asked.length && gl.getQueryParameter(asked[0], gl.QUERY_RESULT_AVAILABLE)) { const q = asked.shift(); if (!gl.getParameter(clock.GPU_DISJOINT_EXT)) { const ms = gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6; gpu += (ms - gpu) * 0.15; } idle.push(q); } };
  const adapt = (gap) => {
    if (gap > 300) return; seen++; since += gap; if (gap > 23 && minGap < 20) late++; if (since < 450) return; const n = late / seen; since = seen = late = 0;
    if (n > 0.12 || gpu > 11) { if (calm < 3 && calm > 0) patience = Math.min(patience * 2, 30); calm = 0; share = Math.max(LEAST, share * (n > 0.3 || gpu > 16 ? 0.78 : 0.88)); } else if ((calm += 0.45) > patience && share < 1 && gpu < 8) { share = Math.min(1, share * 1.06); calm = 0.01; }
    if (share < 0.7) U.uFine.value = 0;
  };
  /* the three vectors that give every pixel its direction */
  const aimAt = (o) => {
    const pr = cam.projectionMatrix.elements, m = cam.matrixWorld.elements; o[0].set(m[0], m[1], m[2]).multiplyScalar(1 / pr[0]); o[1].set(m[4], m[5], m[6]).multiplyScalar(1 / pr[5]);
    o[2].set(-m[8], -m[9], -m[10]).addScaledVector(v.set(m[0], m[1], m[2]), pr[8] / pr[0]).addScaledVector(v.set(m[4], m[5], m[6]), pr[9] / pr[5]);
  };
  const boyAt = new Vector3(-1.02, -0.1, 6.14), shore = Array.from({ length: 13 }, (_, i) => new Vector3(POND.x + (i ? POND.rx * 0.85 * Math.cos(i * 0.5236) : 0), POND.y, POND.z + (i ? POND.rz * 0.85 * Math.sin(i * 0.5236) : 0))), F = AT.fish, C = AT.care;
  const nearWater = () => (u < AT.front || u > C + 0.3) && shore.some((p) => { v.copy(p).project(cam); return v.z < 1 && Math.abs(v.x) < 1.15 && Math.abs(v.y) < 1.15; });
  const onto = (t, scene) => { renderer.setRenderTarget(t); renderer.setClearColor(0, 0); renderer.clear(); renderer.render(scene, cam); renderer.setRenderTarget(null); };
  const draw = (dt) => {
    const side = 0.035 * smooth(0.4, 1, u); film.place(u, pan, look.x * side, look.y * side * 0.5); const s = film.pick(u); if (!s) return false; aimAt(corners);
    rain += ((rainy() ? 1 : 0) - rain) * (1 - Math.exp(-dt * 1.6)); if (rain < 0.002) rain = 0; time.value += dt; P.time.value = time.value;
    const open = 1 - smooth(-2.8, -1.0, film.pose[1]), swim = nearWater(), shelf = !!B && u > AT.front + 0.05 && u < C - 0.6 && B.list.some((b) => { v.copy(b.at).project(cam); return v.z < 1 && Math.abs(v.x) < 1.2 && Math.abs(v.y) < 1.3; }), pack = !!B && u > C - 0.55 && u < C + 0.3, breeze = 0.15 + 0.85 * open; // indoors only a breath of the wind is left
    wind.tick(dt, rain, swim); if (swim) { P.tick(dt); P.wakes?.(sea.push); sea.step(dt); U.tWave.value = sea.texture; } if (shelf || pack) B.tick(dt, { fish: shelf, pack }); if (u < 0.5) child(dt); else { kid.t = -2; kid.sent = false; }
    U.uPond.value = 1 - smooth(0.01, 0.42, u); film.see(s, (N) => { N.uWind.value = breeze * (1 + 0.5 * rain); N.uPads.value = 1; });
    U.tA.value = s.A.tex; U.tB.value = s.B.tex; U.uK.value = s.k; const m = cam.matrixWorld.elements; U.uKidZ.value = -v.copy(boyAt).sub(cam.position).dot(ray.set(m[8], m[9], m[10])); U.uRain.value = rain * open; U.uWind.value = breeze; U.uLook.value.set(look.x * 0.008, -look.y * 0.005).multiplyScalar(U.uPond.value);
    const living = swim ? 1 - smooth(C + 0.45, C + 0.75, u) : pack ? smooth(C - 0.55, C - 0.25, u) * (1 - smooth(C + 0.1, C + 0.25, u)) : shelf ? smooth(AT.front + 0.05, AT.front + 0.3, u) : 0; U.uFront.value = shelf ? DEPTH + 0.33 : 99; U.uFish.value = living; U.uGlass.value = swim ? 1 : 0;
    if (living > 0) onto(pool, swim ? P.scene : B.scene); const fly = swim && P.life ? 1 - smooth(0.25, 0.55, u) : 0; U.uAir.value = fly; if (fly) onto(air, P.life.scene);
    paint(); slipWidth(); pins(); panels(); if (Math.round(u) !== near) { near = Math.round(u); holder.dataset.at = near; root.dataset.at = near; } return true;
  };
  let hop = false, before = 0; // hop: sent far away at once, by a link, not by scrolling there
  const step = (dt) => {
    carry(dt); read(); if (Math.abs(want - before) > 1) hop = true; else if (Math.abs(want - u) < 1) hop = false; before = want; const e = 1 - Math.exp(-dt * 7.5); if (scrollY === lastY) rested += dt; else { heading = scrollY > lastY ? 1 : -1; rested = 0; lastY = scrollY; }
    if (!leap && !glide && (Math.abs(want - u) > (hop ? 2.2 : 4.5) || (film.sparse && Math.abs(want - u) > 0.5) || (film.lost && (film.stopReady(Math.round(want)) || film.stopLost(Math.round(want))) && Math.abs(want - u) > 0.05))) { leap = { t: 0, to: -1, there: false }; canvas.style.opacity = 0; } // far away (a menu link): one short fade, not a race through the whole shop
    if (leap) {
      const to = Math.round(want); leap.t += dt; if (to !== leap.to) { leap.to = to; leap.there = false; dispatchEvent(new CustomEvent('leap', { detail: to })); }
      if (leap.t > 0.4 && rested > 0.08) { u = film.sparse ? to : want; leap.there = true; } if (leap.there && (film.stopReady(to) || film.stopLost(to))) { leap = null; canvas.style.opacity = ''; dispatchEvent(new Event('moving')); }
    } else if (!film.sparse) u = film.travel(u, want, dt, glide ? 14 : PHONE ? 13 : 8); const off = u - Math.round(u); if (Math.abs(off) > 0.1) pan = off > 0 ? 1 : -1; else pan += ((Math.abs(off) > 1e-3 ? Math.sign(off) : wantPan) - pan) * e; look.x += (aim.x - look.x) * (1 - Math.exp(-dt * 3)); look.y += (aim.y - look.y) * (1 - Math.exp(-dt * 3));
  };
  /* back to the still pictures, with every word and price in its place */
  const quit = () => {
    if (paused) return; paused = true; cancelAnimationFrame(raf); raf = 0; glide = null; film.end(); canvas.remove(); root.classList.remove('live', 'shop-in');
    holds.forEach((h) => { h.style.opacity = ''; h.classList.remove('away'); }); tags.forEach((t) => { t.el.style.cssText = ''; }); dispatchEvent(new Event('still'));
  };
  const loop = (now) => {
    raf = 0; if (paused || document.hidden) return; const gap = now - last;
    if (gap >= minGap) {
      last = now; const dt = Math.min(gap / 1000, 0.05); step(dt); if (clock) told(); const q = ask(); draw(dt); if (q) { gl.endQuery(clock.TIME_ELAPSED_EXT); asked.push(q); }
      adapt(gap); // and stop on the ones that cannot hold it even so
      if (gap < 400) slow = gap > 45 ? slow + 1 : share <= LEAST && gap > 23 && PHONE && minGap < 20 ? slow + 0.5 : Math.max(0, slow - 0.5); if (slow > 60) { slow = 0; if (minGap < 20) minGap = 1000 / 34; else { quit(); return; } }
    }
    raf = requestAnimationFrame(loop);
  };
  const wake = () => { if (!raf && !paused && !document.hidden) { last = performance.now(); raf = requestAnimationFrame(loop); } };

  await Promise.all(first); size(); pan = wantPan;
  await Promise.all([warm(P.scene), renderer.compileAsync(stage, flatCam), renderer.compileAsync(sheetOf, flatCam), warm(film.warp.stage, undefined, film.warp.cam)]).catch(() => {});
  while (!film.stopReady(Math.round(u))) { if (film.stopLost(Math.round(u))) throw new Error('no picture'); film.pick(u); await new Promise((r) => setTimeout(r, 16)); }
  holder.append(canvas); share = 0.9; draw(0.001); share = 1; draw(0.001); // both ways of drawing once, unseen
  if (capture || import.meta.env.DEV) window.__hut = { P, kid, U, W, wind, get want() { return want; }, step, get B() { return B; }, cam, film, get u() { return u; }, renderer, canvas, corners, quad, flatCam, get share() { return share; }, set share(v) { share = v; patience = 1e9; }, get gpu() { return gpu; }, tags, holds, set(n, p = 0) { u = want = n; pan = p; }, draw };
  requestAnimationFrame(() => { root.classList.add('live'); film.go(); wake(); dispatchEvent(new Event('moving')); P.stock(); });
  // draw each bowl once, out of sight and one per moment, so that none of them costs a frame when the shelf comes into view
  const rehearse = async (b) => {
    const spare = new WebGLRenderTarget(8, 8, { type: HalfFloatType, samples: PHONE ? 2 : 4 }), eye = new PerspectiveCamera(60, 1, 0.05, 20), sets = [...b.list, b.bag];
    b.tick(0.001, { fish: true, pack: true });
    for (const one of sets) { sets.forEach((o) => { o.g.visible = o === one; }); eye.position.copy(one.g.position); eye.position.z += 1; eye.updateMatrixWorld(); renderer.setRenderTarget(spare); renderer.render(b.scene, eye); renderer.setRenderTarget(null); await new Promise((r) => setTimeout(r, 90)); }
    spare.dispose();
  };
  const strips = async (n, k = 8) => { // a large sheet goes to the graphics card one strip per frame, so that it never holds up the water
    const all = await flat(n), img = all.image, w = img.width, h = Math.ceil(img.height / k), t = new DataTexture(null, w, img.height); t.minFilter = t.magFilter = LinearFilter; t.source.dataReady = false; t.needsUpdate = true; renderer.initTexture(t);
    for (let y = 0; y < img.height; y += h) { await new Promise((r) => requestAnimationFrame(r)); const s = new Texture(await createImageBitmap(img, 0, y, w, Math.min(h, img.height - y), { premultiplyAlpha: 'premultiply', colorSpaceConversion: 'none' })); s.flipY = false; s.generateMipmaps = false; s.minFilter = s.magFilter = LinearFilter; s.needsUpdate = true; renderer.copyTextureToTexture(s, t, null, new Vector2(0, y)); s.dispose(); s.image.close(); }
    img.close(); return t;
  };
  const later = async () => { strips(`film/${dir}/kid.webp`).then((t) => { U.tKid.value = t; U.uKidN.value = 8; kid.sheet = true; }).catch(() => {}); const b = await makeBowls({ time }); await warm(b.scene); if (u < F - 0.9) await rehearse(b); B = b; root.classList.add('shop-in'); };
  root.classList.add('shop-in'); setTimeout(() => later().catch((e) => { if (import.meta.env.DEV) console.error(e); }), u > 0.5 ? 0 : 1200);
  canvas.addEventListener('webglcontextlost', quit);
  document.addEventListener('visibilitychange', wake);
  const again = () => { // the same place in the new layout
    const w = want, p = wantPan, inside = scrollY <= marks[marks.length - 1].to + 1; measure(); if (!inside) return; const i = Math.floor(w), m = marks[i], f = w - i, y = f < 1e-6 ? m.from + ((m.to - m.from) * (p + 1)) / 2 : m.to + (marks[i + 1].from - m.to) * f; if (Math.abs(y - scrollY) > 2) scrollTo({ top: y, behavior: 'instant' }); lastY = scrollY;
  };
  new ResizeObserver(() => { again(); size(); if (!paused) draw(0.001); }).observe(holder); new ResizeObserver(measure).observe(document.body);
  // turned round: the other cut of the film. Never while someone is typing, and what they wrote comes along (main.js puts it back)
  const turned = () => {
    if (cut() === dir) return; if (document.activeElement?.matches('input, textarea, select')) { document.activeElement.addEventListener('blur', () => setTimeout(turned, 300), { once: true }); return; }
    const f = $('[data-form]'); try { sessionStorage.setItem('midhula-turn', JSON.stringify({ stop: Math.round(want), name: f.name.value, note: f.note.value })); history.scrollRestoration = 'manual'; } catch { /* private mode */ } location.reload();
  };
  matchMedia(TALL).addEventListener('change', turned);
}
