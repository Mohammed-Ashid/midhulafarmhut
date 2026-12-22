// One renderer, two places: the freshwater scenes in the hero and the koi turntable further down.
import {
  FramebufferTexture, NoBlending, OrthographicCamera as FlatCamera, Vector4, BackSide, BoxGeometry, Color, DirectionalLight, MathUtils, Matrix4, Mesh, MeshBasicMaterial, NeutralToneMapping, OrthographicCamera, PerspectiveCamera, PlaneGeometry,
  PMREMGenerator, Scene, ShaderMaterial, SRGBColorSpace, Vector3, WebGLRenderer, WebGLRenderTarget,
} from 'three';
import { loadKoi } from './koi.js';
import { habitat } from './habitat.js';
import { shop } from './shop.js';

const $ = (s) => document.querySelector(s);
const SUN = new Vector3(0.45, 0.8, 0.4).normalize();
const FLOOR = -2.1;

export async function start({ capture = false } = {}) {
  let renderer;
  try { renderer = new WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance', failIfMajorPerformanceCaveat: !capture, preserveDrawingBuffer: capture }); } catch { return; }
  renderer.toneMapping = NeutralToneMapping;
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.setClearColor(0, 0);
  const canvas = renderer.domElement;
  canvas.setAttribute('aria-hidden', 'true');
  const phone = matchMedia('(pointer: coarse)').matches;
  const water = (on, sun) => ({ uTime: { value: 0 }, uWater: { value: on }, uCauSize: { value: 1 }, uSun: { value: sun }, uFogK: { value: new Vector3() }, uFogA: { value: new Vector3() }, uFogB: { value: new Vector3() }, uFogY: { value: 0 }, uSurf: { value: 1e4 } });

  /* light */
  const room = (sky, side, bed, lamp) => {
    const s = new Scene();
    const wall = (c, x, y, z, w, h, d, back) => { const m = new Mesh(new BoxGeometry(w, h, d), new MeshBasicMaterial(back ? { color: c, side: BackSide } : { color: c })); m.position.set(x, y, z); s.add(m); };
    wall(new Color(...side), 0, 0, 0, 40, 40, 40, true); wall(new Color(...sky), 0, 19, 0, 38, 1, 38); wall(new Color(...lamp), -9, 17, -7, 9, 1, 5); wall(new Color(...bed), 0, -16, 0, 38, 1, 38);
    const pm = new PMREMGenerator(renderer), t = pm.fromScene(s, 0.03).texture; pm.dispose(); return t;
  };
  const lit = (env, amount, sun, power) => {
    const s = new Scene(); s.environment = env; s.environmentIntensity = amount;
    const d = new DirectionalLight(new Color(1, 0.955, 0.86), power); d.position.copy(sun).multiplyScalar(10); s.add(d); s.sun = d; return s;
  };

  /* the koi seen from the sun, used as its shadow */
  const sh = new WebGLRenderTarget(256, 256, { depthBuffer: false });
  const shCam = new OrthographicCamera(-6.6, 6.6, 6.6, -6.6, 0.1, 40);
  shCam.position.copy(SUN).multiplyScalar(18); shCam.position.y += FLOOR; shCam.lookAt(0, FLOOR, 0); shCam.updateMatrixWorld();
  const shMat = new Matrix4().multiplyMatrices(shCam.projectionMatrix, shCam.matrixWorldInverse);
  const black = new MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
  const shadowScene = new Scene();
  const drawShadow = () => {
    const koi = look.koi; shadowScene.add(koi.root); shadowScene.overrideMaterial = black;
    renderer.setRenderTarget(sh); renderer.clear(); renderer.render(shadowScene, shCam); renderer.setRenderTarget(null);
    look.scene.add(koi.root);
  };
  const SHADOW = `
uniform sampler2D uSh; uniform mat4 uShM;
float shade(vec3 w, float r){ vec2 u = (uShM * vec4(w, 1.)).xy * .5 + .5; float s = 0.;
  for (int i = 0; i < 20; i++) { float a = float(i) * 2.4; s += texture2D(uSh, u + vec2(cos(a), sin(a)) * r * sqrt(float(i) + .5)).r; } return s / 20.; }`;
  const shU = { uSh: { value: sh.texture }, uShM: { value: shMat } };

  /* ---------------------------------------------------------------- hero */
  const heroU = water(1, new Vector3(0, 1, 0));
  const hero = { el: $('[data-slot=hero]'), scene: lit(room([1.05, 1.08, 0.88], [0.40, 0.47, 0.28], [0.24, 0.23, 0.12], [3.2, 3.2, 2.7]), 0.8, new Vector3(0, 1, 0), 3.4), t: 0 };
  const hab = habitat({ scene: hero.scene, sun: hero.scene.sun, uniforms: heroU, coarse: phone });
  hero.cam = hab.cam;
  const murk = $('[data-murk]'), pick = () => document.querySelector('[data-scene][aria-pressed=true]').dataset.scene;
  hero.enter = async () => { const n = pick(); await hab.load(n); hab.show(pick() === n ? n : hab.name || n); heroU.uTime.value = hero.t; Object.assign(canvas.style, { left: 0, top: 0, width: '100%', height: '100%', cursor: 'grab' }); };
  hero.leave = () => {};
  hero.tick = (dt) => { hero.t += dt; heroU.uTime.value = hero.t; hab.tick(dt); };
  hero.place = () => hab.place(1.1 * Math.sin(hero.t * 0.13));
  // moving to another place: swim forward until the water closes in, and come out somewhere else
  let going = 0;
  const wait = (ms) => new Promise((r) => { setTimeout(r, ms); });
  const push = (from, to, ms) => new Promise((done) => { const t0 = performance.now(); const f = (n) => { const k = Math.min(1, (n - t0) / ms), e = to > from ? k * k : 1 - (1 - k) ** 3; hab.look.push = from + (to - from) * e; if (active === hero) { wake(); if (paused) draw(); } k < 1 ? requestAnimationFrame(f) : done(); }; requestAnimationFrame(f); });
  const travel = async () => {
    const n = pick(), my = ++going; if (n === hab.name && !hab.stale && !murk.classList.contains('on')) return;
    murk.style.background = hab.fogColor(n); murk.classList.add('on');
    const got = hab.load(n).then(() => true, () => false);
    await Promise.all([push(hab.look.push, 0.16, 480), wait(480)]); const fine = await got;
    if (my !== going) return;
    if (fine && active === hero) { hab.show(n); await renderer.compileAsync(hero.scene, hab.cam).catch(() => {}); if (my !== going) return; size(); hab.look.push = -0.10; draw(); }
    murk.classList.remove('on'); push(-0.10, 0, 900);
  };
  addEventListener('scene', travel);
  matchMedia('(max-width: 599px)').addEventListener('change', () => { if (hab.name) travel(); });
  /* touch the water: rings spread from the finger and bend everything seen through them */
  const LIFE = 3, drops = Array.from({ length: 8 }, () => new Vector4(0, 0, -99, 0)); let nth = 0, shot = null;
  const ringU = { uShot: { value: null }, uDrops: { value: drops }, uNow: { value: 0 }, uSize: { value: new Vector3() } };
  const rings = new Scene(), flat = new FlatCamera(-1, 1, 1, -1, 0, 1);
  rings.add(new Mesh(new PlaneGeometry(2, 2), new ShaderMaterial({
    uniforms: ringU, depthTest: false, depthWrite: false, blending: NoBlending,
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: `varying vec2 vUv; uniform sampler2D uShot; uniform vec4 uDrops[8]; uniform float uNow; uniform vec3 uSize;
void main(){ vec2 p = vec2(vUv.x, 1. - vUv.y) * uSize.xy, g = vec2(0.);
  for (int i = 0; i < 8; i++) { float a = uNow - uDrops[i].z; if (a <= 0. || a > ${LIFE.toFixed(1)}) continue;
    vec2 d = p - uDrops[i].xy; d.y /= uSize.z; float r = length(d) + .01, R = a * 150.;
    float env = exp(-pow((r - R * .72) / (20. + R * .22), 2.)) * exp(-a * .8) * smoothstep(0., .12, a) * smoothstep(${LIFE.toFixed(1)}, ${(LIFE - 0.8).toFixed(1)}, a);
    g += d / r * sin(r * .135 - a * 15.) * env * uDrops[i].w; }
  vec3 c = texture2D(uShot, vUv + vec2(g.x, -g.y) * 15. / uSize.xy).rgb;
  float s = dot(g, vec2(-.55, -.83)); c += c * s * .42 + vec3(.9, .95, .9) * pow(max(s, 0.), 2.) * .34;
  gl_FragColor = vec4(c, 1.); }`,
  })));
  const ripple = () => {
    if (!drops.some((d) => hero.t - d.z < LIFE)) return;
    const w = canvas.width, h = canvas.height; if (!shot || shot.image.width !== w || shot.image.height !== h) { shot?.dispose(); shot = new FramebufferTexture(w, h); ringU.uShot.value = shot; }
    renderer.copyFramebufferToTexture(shot); ringU.uNow.value = hero.t; ringU.uSize.value.set(canvas.clientWidth, canvas.clientHeight, hab.name === 'bank' ? 0.74 : 1);
    renderer.autoClear = false; renderer.render(rings, flat); renderer.autoClear = true;
  };
  const ring = (x, y, power) => drops[nth++ % 8].set(x, y, hero.t, power);
  hab.onSplash = (p) => { if (active === hero) ring(...hab.onCanvas(p, canvas.clientWidth, canvas.clientHeight), 0.3); };
  const inside = (e) => { const b = canvas.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top; return x < 0 || y < 0 || x > b.width || y > b.height ? null : [x, y, b.width, b.height]; };
  const touch = (e, power) => {
    const at = !paused && inside(e); if (at) ring(at[0], at[1], power);
  };
  let grip = null, tapped = null;
  hero.el.addEventListener('pointerdown', (e) => { if (active !== hero || e.target.closest('a, button')) return; touch(e, 1); grip = { px: e.clientX, py: e.clientY, x: e.clientX, y: e.clientY, az: hab.look.want, el: hab.look.wantEl, far: 0 }; });
  addEventListener('pointermove', (e) => {
    if (!grip) return; const x = e.clientX - grip.x, y = e.clientY - grip.y; grip.far = Math.max(grip.far, Math.hypot(x, y)); if (grip.far < 5) return;
    if (Math.hypot(e.clientX - grip.px, e.clientY - grip.py) > 90) { grip.px = e.clientX; grip.py = e.clientY; touch(e, 0.4); }
    canvas.style.cursor = 'grabbing'; const u = 9 / Math.min(700, hero.el.clientWidth);
    hab.look.want = MathUtils.clamp(grip.az - x * u, -5.5, 5.5); if (e.pointerType === 'mouse') hab.look.wantEl = MathUtils.clamp(grip.el - y * u * 0.5, -1.6, 1.6);
    if (paused) { hab.look.az = hab.look.want; hab.look.el = hab.look.wantEl; draw(); }
  });
  // food: one click with a mouse, two quick taps in the same place with a finger (a drag or a scroll never counts)
  const wantsFood = (e) => {
    if (e.pointerType === 'mouse') return true;
    const twice = tapped && e.timeStamp - tapped.t < 380 && Math.hypot(e.clientX - tapped.x, e.clientY - tapped.y) < 44;
    tapped = twice ? null : { t: e.timeStamp, x: e.clientX, y: e.clientY }; return twice;
  };
  addEventListener('pointerup', (e) => { if (grip && active === hero && !paused) { if (grip.far >= 12) tapped = null; else if (wantsFood(e)) { const at = inside(e); if (at) hab.feed(...at); } } grip = null; if (active === hero) canvas.style.cursor = 'grab'; });
  addEventListener('pointercancel', () => { grip = null; });

  /* ----------------------------------------------------------- turntable */
  const look = { el: $('[data-slot=look]'), scene: lit(null, 0.72, SUN, 2.7), cam: new PerspectiveCamera(24, 1, 0.5, 80) };
  let dayRoom; const day = () => (dayRoom ??= room([0.95, 1.05, 1.15], [0.42, 0.52, 0.62], [0.03, 0.2, 0.5], [5, 5, 5])); // made when first needed, so it never holds up the hero
  const ground = new Mesh(new PlaneGeometry(26, 26), new ShaderMaterial({
    uniforms: shU, transparent: true, depthWrite: false, premultipliedAlpha: true,
    vertexShader: 'varying vec3 w; void main(){ vec4 p = modelMatrix * vec4(position, 1.); w = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }',
    fragmentShader: `varying vec3 w; ${SHADOW} void main(){ gl_FragColor = vec4(vec3(.0), shade(w, .008) * .30); }`,
  }));
  ground.rotation.x = -Math.PI / 2; ground.position.y = FLOOR; look.scene.add(ground);
  const VIEWS = {
    above: { az: 0, el: 86, d: 11.4, x: 0.8, text: 'Koi are bred to be seen from above, so start there. The body should be even on both sides, thick behind the head, and taper cleanly to the tail.' },
    side: { az: 0, el: 6, d: 11.4, x: 0.8, text: 'From the side, the back should run in one smooth line from head to tail. Scales should lie flat and even, with none raised or missing.' },
    head: { az: -52, el: 17, d: 7, x: -0.9, text: 'Up close, the eyes should be clear and level. Both gill covers should close fully and move at the same easy pace.' },
  };
  const VARS = {
    kohaku: 'Kohaku is white with red markings. Look for one even depth of red, with clean edges.',
    showa: 'Showa is black with red and white. Look for deep, solid black that wraps the body.',
    ogon: 'Ogon is a single metallic colour. Look for the same shine from nose to tail, with no marks.',
  };
  const eye = { az: 0, el: 86, d: 11.4, x: 0.8 }, aim = { ...eye };
  let variety = 'kohaku';
  const press = (sel, key, v) => document.querySelectorAll(sel).forEach((b) => b.setAttribute('aria-pressed', b.dataset[key] === v));
  document.querySelectorAll('[data-view]').forEach((b) => b.addEventListener('click', () => {
    const v = VIEWS[b.dataset.view]; Object.assign(aim, { az: v.az, el: v.el, d: v.d, x: v.x }); press('[data-view]', 'view', b.dataset.view); $('[data-view-text]').textContent = v.text; wake();
  }));
  document.querySelectorAll('[data-var]').forEach((b) => b.addEventListener('click', async () => {
    variety = b.dataset.var; press('[data-var]', 'var', variety); $('[data-var-text]').textContent = VARS[variety];
    if (active === look && koi) { await koi.setVariety(variety); wake(); }
  }));
  let koi;
  look.enter = async () => {
    look.scene.environment = day(); koi ??= await loadKoi(water(0, SUN), variety, true); Object.assign(canvas.style, { left: 0, top: 0, width: '100%', height: '100%', cursor: '' });
    await koi.setVariety(variety);
    look.koi = koi; look.scene.add(koi.root); koi.root.scale.set(1, 1, 1); koi.root.position.y = 0; koi.reset(0, 0, Math.PI, 0); koi.pose();
  };
  look.leave = () => {};
  look.tick = (dt) => {
    koi.step(dt, Math.PI, 0, 0.8);
    const k = 1 - Math.exp(-dt * 4.5); for (const p in eye) eye[p] += (aim[p] - eye[p]) * k;
  };
  look.place = () => {
    const az = MathUtils.degToRad(eye.az), el = MathUtils.degToRad(eye.el), c = look.cam, d = eye.d * Math.max(1, 1.62 / c.aspect);
    c.position.set(eye.x + Math.sin(az) * Math.cos(el) * d, Math.sin(el) * d, Math.cos(az) * Math.cos(el) * d);
    c.up.set(0, 1, 0); c.lookAt(eye.x, 0, 0);
  };
  let held = null;
  look.el.addEventListener('pointerdown', (e) => { if (active === look) held = { x: e.clientX, y: e.clientY }; });
  addEventListener('pointermove', (e) => {
    if (!held) return;
    aim.az -= (e.clientX - held.x) * 0.45; if (e.pointerType === 'mouse') aim.el = MathUtils.clamp(aim.el + (e.clientY - held.y) * 0.35, -12, 86);
    else if (aim.el > 40) aim.el = 28;
    eye.az = aim.az; if (aim.d < 11) { aim.d = 11.4; aim.x = 0.8; }
    held = { x: e.clientX, y: e.clientY }; press('[data-view]', 'view', ''); wake();
  });
  for (const n of ['pointerup', 'pointercancel']) addEventListener(n, () => { held = null; });

  /* ---------------------------------------------------------------- shop */
  const tankU = water(1, SUN); tankU.uCauSize.value = 1 / 40;
  const tank = { el: $('[data-slot=shop]'), t: 0 };
  const fishShop = shop({ el: tank.el, sun: SUN, uniforms: tankU, coarse: phone });
  Object.assign(tank, { scene: fishShop.scene, cam: fishShop.cam, leave() {}, place() {}, tick(dt) { tank.t += dt; tankU.uTime.value = tank.t; fishShop.tick(dt); },
    async enter() { fishShop.scene.environment = day(); await fishShop.enter(); Object.assign(canvas.style, { left: 0, top: 0, width: '100%', height: '100%', cursor: '' }); } });

  /* ---------------------------------------------------------------- loop */
  let active = null, raf = 0, last = 0, paused = false, ratio = Math.min(devicePixelRatio || 1, phone ? 1.75 : 1.5), slow = 0;
  let minGap = phone ? 1000 / 63 : 0; // phones: 60 frames a second, or an even 30 if they cannot hold that
  const size = () => {
    if (!active) return;
    const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return;
    renderer.setPixelRatio(ratio); renderer.setSize(w, h, false);
    if (active === hero) hab.frame(w, h); else if (active === tank) fishShop.layout(); else { look.cam.aspect = w / h; look.cam.updateProjectionMatrix(); }
  };
  const draw = () => { active.place(); if (active === look) drawShadow(); renderer.render(active.scene, active.cam); if (active === hero) ripple(); };
  const loop = (now) => {
    raf = 0; if (!active || document.hidden) return;
    const gap = now - last;
    if (gap >= minGap) {
      last = now; const dt = Math.min(gap / 1000, 0.05);
      if (!paused) active.tick(dt); else if (active === look) look.tick(0.0001 + dt * 0);
      if (paused && active === look) { for (const p in eye) eye[p] += (aim[p] - eye[p]) * 0.14; }
      draw();
      // step quality down on phones that cannot hold it, and stop on the ones that still cannot
      const full = phone && minGap < 20;
      if (gap < 400) slow = gap > (full ? 22 : 48) ? slow + 1 : Math.max(0, slow - 0.5);
      if (slow > 45) { slow = 0; if (full) minGap = 1000 / 34; else if (ratio > 1) { ratio = Math.max(1, ratio - 0.3); size(); } else { stop(); return; } }
    }
    if (!paused || active === look) raf = requestAnimationFrame(loop);
  };
  const wake = () => { if (!raf && active && !document.hidden) { last = performance.now(); raf = requestAnimationFrame(loop); } };
  const label = () => document.documentElement.classList.toggle('live', !paused);
  const stop = () => { paused = true; label(); }; // a phone that cannot keep up gets a still scene

  const seen = new Map();
  let turn = 0;
  const choose = async () => {
    const next = [hero, tank, look].sort((a, b) => (seen.get(b.el) || 0) - (seen.get(a.el) || 0))[0];
    const want = (seen.get(next.el) || 0) > 0 ? next : null;
    if (want === active) { wake(); return; }
    const my = ++turn;
    if (active) { active.leave(); active.el.classList.remove('on'); cancelAnimationFrame(raf); raf = 0; }
    active = null; if (!want) return;
    try { await want.enter(); } catch { return; } if (my !== turn) return; // offline: the still image stays
    want.el.append(canvas); active = want; size(); draw();
    requestAnimationFrame(() => { want.el.classList.add('on'); wake(); dispatchEvent(new Event('moving')); if (want === hero) hab.stock(); });
  };

  if (capture) { window.__live = { hero, look, tank, fishShop, hab, renderer, canvas, draw, set: async (s) => { await s.enter(); active = s; s.el.append(canvas); s.el.classList.add('on'); size(); draw(); }, active: () => active }; return; }

  if (import.meta.env.DEV) window.__fish = { hab, fishShop, hero };
  await hab.load(pick()); hab.show(pick()); label(); hab.frame(1200, 650); await renderer.compileAsync(hero.scene, hab.cam).catch(() => {});
  canvas.addEventListener('webglcontextlost', () => { active?.el.classList.remove('on'); active = null; cancelAnimationFrame(raf); });
  document.addEventListener('visibilitychange', wake);
  new ResizeObserver(() => { size(); if (active) draw(); }).observe(document.documentElement);
  const io = new IntersectionObserver((es) => { es.forEach((e) => seen.set(e.target, e.intersectionRatio)); choose(); }, { threshold: [0, 0.05, 0.3, 0.6] });
  io.observe(hero.el); io.observe(tank.el); io.observe(look.el);
  // on a computer, fetch the other places quietly so they open at once
  if (!phone) setTimeout(async () => { for (const n of ['planted', 'pond', 'betta']) await hab.load(n).catch(() => {}); }, 3500);
}
