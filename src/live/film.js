// The walk was rendered in Blender Cycles (kerala.py, kerala_render.py): a large picture for each stop and the frames of the walk between
// them, each with a depth picture. This file fetches them in the order they will be walked, keeps the best few on the graphics card and says
// which two are nearest to the camera of the moment. warp.js makes one moving view of those two.
import { LinearFilter, MathUtils, MirroredRepeatWrapping, NoColorSpace, PerspectiveCamera, Quaternion, Texture, Vector3 } from 'three';
import PATH from './path.json';
import { AT } from '../stops.js';
import { PHONE, cut, ext, file, forget } from '../files.js';
import { clamp } from './shared.js';
import { lens, warper } from './warp.js';

const D = Math.PI / 180, AR = { wide: 1920 / 1116, tall: 864 / 1542 }, lerp = (a, b, k) => a + (b - a) * k;
const MAX = PHONE ? 10 : 14; // pictures on the graphics card
const FADE = 0.22;           // seconds in which a picture that arrives late takes over
const LONG = 6;              // seconds without the next picture before the page may jump ahead

export function film(renderer, uniforms) {
  const kind = cut(), { frames, stops, out = {}, boy = null, long = [] } = PATH[kind], ar = AR[kind], type = ext(), STOPS = stops.length, W = warper(renderer, { phone: PHONE, kind, layers: MAX + 1, uniforms, bones: boy?.[0]?.length || 0 });
  const net = navigator.connection, lean = !!net && (net.saveData || /2g/.test(net.effectiveType || ''));
  /* one long list: stop, frames, stop, frames ... Every entry knows its camera: x, y, z, yaw, pitch, fov, sideways shift */
  const list = [], stopAt = [], sparse = type !== 'avif'; let nb = 0;
  for (let i = 0; i < STOPS; i++) {
    const s = out[i] || 0; list.push(stopAt[i] = { u: i, stop: i, pose: [...stops[i].slice(0, 6), s ? 0 : stops[i][6] || 0], ar: ar + 2 * s, url: `film/${kind}/${i ? 'p' : 'b'}${i}.${type}`, deep: `film/${kind}/gp${i}.webp`, slide: s, bones: i < 2 ? boy?.[nb++] : null });
    if (!sparse) frames.forEach((f, n) => { if (Math.floor(f[0]) === i) { const id = String(n).padStart(3, '0'); list.push({ u: f[0], seg: i, n, pose: f.slice(1), ar, url: `film/${kind}/f${id}.${type}`, deep: `film/${kind}/g${id}.webp`, bones: i ? null : boy?.[nb++] }); } });
  }
  const last = list.length - 1;
  /* state: 0 not here, 1 on its way, 2 downloaded, 3 being unpacked, 4 on the card, 9 lost. fine: 0 every fourth picture, 1 every second, 2 the rest */
  list.forEach((e, i) => { e.i = i; e.state = 0; e.c = 0; e.tex = e.img = e.far = null; e.layer = -1; e.fails = e.again = 0; e.lens = lens(e.pose, e.ar); const k = e.stop !== undefined ? 0 : i - stopAt[e.seg].i; e.fine = k % 4 === 0 ? 0 : k % 2 === 0 ? 1 : 2; });

  /* ---- where the camera is: a smooth curve through all the places */
  const cam = new PerspectiveCamera(50, 1, 0.05, 80), to = new Vector3(), pose = [0, 0, 0, 0, 0, 0, 0]; let W0 = 1, H0 = 1;
  const edge = (e, after, c) => (c < 6 || !e.slide ? e.pose[c] : e.slide * (after ? 1 : -1)); // a shelf that slid past: arriving at one end, leaving from the other
  let at = 0;
  const find = (u) => { let a = clamp(at, 0, last - 1); while (a > 0 && list[a].u > u) a--; while (a < last - 1 && list[a + 1].u <= u) a++; return (at = a); };
  function slope(i, c, after) { const e = list[i], p = list[i - 1], n = list[i + 1]; if (e.stop !== undefined || !p || !n) return 0; const v = edge(e, after, c), h0 = e.u - p.u, h1 = n.u - e.u; return ((v - edge(p, true, c)) / h0 * h1 + (edge(n, false, c) - v) / h1 * h0) / (h0 + h1); }
  function where(u, p) {
    find(u); const a = list[at], b = list[at + 1], h = b.u - a.u, t = clamp((u - a.u) / h, 0, 1), q = t * t, r = q * t, bare = a.stop !== undefined && b.stop !== undefined;
    for (let c = 0; c < 7; c++) { const x = edge(a, true, c), y = edge(b, false, c); p[c] = bare ? lerp(x, y, q * (3 - 2 * t)) : (2 * r - 3 * q + 1) * x + (r - 2 * q + t) * h * slope(at, c, true) + (3 * q - 2 * r) * y + (r - q) * h * slope(at + 1, c, false); } return p;
  }
  const F = AT.fish, rise = MathUtils.smoothstep;
  /** stand at u; pan: how far through the section, -1..1; dx, dy: metres to the side and up, for the pointer */
  function place(u, pan, dx = 0, dy = 0) {
    where(u, pose); const near = stopAt[clamp(Math.round(u), 0, STOPS - 1)], end = u < near.stop ? -1 : 1, slid = end + (clamp(pan * 1.2, -1, 1) - end) * (1 - rise(Math.abs(u - near.stop), 0, 0.1)); // the slide along a shelf fades in and out with the walk
    if (near.slide) pose[6] += near.slide * (slid - end);
    // in a window too wide for the whole shelf, the view travels from the upper row of bowls to the lower one
    const h = Math.max(H0, W0 / ar), w = h * ar, yaw = pose[3] * D, pit = pose[4] * D; cam.fov = pose[5]; cam.position.set(pose[0] + Math.sin(yaw) * dx, pose[2] + dy, -pose[1] + Math.cos(yaw) * dx);
    to.set(Math.cos(yaw) * Math.cos(pit), Math.sin(pit), -Math.sin(yaw) * Math.cos(pit)).add(cam.position); cam.lookAt(to); cam.setViewOffset(w, h, (w - W0) / 2 + pose[6] * h, (h - H0) * (0.5 + 0.42 * (1 - rise(u, 0.02, 0.6)) + 0.42 * rise(u, F - 0.5, F - 0.05) * (1 - rise(u, F + 0.05, F + 0.7)) * clamp(near.stop === F ? slid : u < F ? -1 : 1, -1, 1)), W0, H0); cam.updateMatrixWorld();
  }

  /* ---- downloads: this stretch in the order it will be walked, every fourth picture first, then the ones between; the next stretch when there is time */
  let goalNow = 0, waited = 0, quiet = true, loading = 0, opening = 0, here = 0, dir = 1, stopped = false, was = 0, pos = 0, speed = 0, calm = 0, ms = 200; const ready = [], store = Array.from({ length: MAX + 1 }, (_, i) => i);
  function price(e) { // what to fetch first
    const cur = stopAt[Math.round(here)], d = (e.i - pos) * dir; if (e === cur) return 0; if (quiet) return Infinity; if (waited > 0.3 && e === stopAt[Math.round(goalNow)]) return 5; // the way there may be lost: then at least the place itself
    const s = dir > 0 ? Math.min(Math.floor(here), STOPS - 2) : Math.max(Math.ceil(here) - 1, 0);
    if (e.stop !== undefined) { const f = (e.stop - (dir > 0 ? s + 1 : s)) * dir; return f === 0 ? 14 : f === -1 ? 60 : f === 1 ? 190 : Infinity; }
    const far = (e.seg - s) * dir; if (lean && e.fine) return Infinity;
    if (far > 0 && !e.fine && (goalNow - e.u) * dir > -0.1) return 30 + d * 0.5; // the visitor is already on his way there
    if (far === 0) return d > -1 ? 10 + d + 45 * e.fine + (e.fine || e.i % 8 === 0 ? 0 : 9) : 40 - d * 2 + 60 * e.fine;
    return Math.abs(far) === 1 && e.fine < 2 ? (far > 0 ? 200 + d : -d < 10 ? 30 - 3 * d : 300 - d) + 60 * e.fine : e.i % 8 === 0 && !lean ? 600 + Math.abs(d) : Infinity; // in the end every eighth picture of the whole walk
  }
  function pull(now) {
    const most = Math.max(1, (speed > 1 ? 6 : 4) - (ms > 700 ? (speed > 1 ? 4 : 2) : 0));
    while (!stopped && loading < most) {
      let e = null, c = Infinity; for (const o of list) if (!o.state && o.again <= now) { const p = price(o); if (p < c) { c = p; e = o; } } if (!e) return; fetchOne(e, now);
    }
  }
  const gone = (x) => /: 4\d\d$/.test(x?.message);
  function fetchOne(e, t0) {
    e.state = 1; loading++;
    Promise.all([file(e.url), e.deep ? file(e.deep).catch((x) => { if (gone(x)) { e.deep = null; return null; } throw x; }) : null]).then(([b, g]) => { e.blob = b; e.depth = g; e.state = 2; ms = lerp(ms, performance.now() - t0, 0.3); }, (x) => { const on = navigator.onLine !== false; if (on) e.fails++; e.again = performance.now() + (on ? Math.min(600 * e.fails, 5000) : 1500); e.state = 0; if (gone(x) || e.fails > 8) e.state = 9; }) // a lost signal is not a lost picture
     .finally(() => { loading--; });
  }

  /* ---- unpacking: a picture is worth its place on the card by how soon it will be needed. The best MAX of them are there, never more. */
  function weigh() {
    const g = stopAt[Math.min(Math.floor(goalNow), STOPS - 2)].i, way = Math.abs(lerp(g, stopAt[Math.min(Math.floor(goalNow), STOPS - 2) + 1].i, goalNow - Math.min(Math.floor(goalNow), STOPS - 2)) - pos), pace = Math.max(speed, Math.min(45, way * 0.6)); // far behind: rather far than fine
    const ahead = clamp(pace * 0.8, 12, 2 * MAX), cur = stopAt[Math.round(here)], next = stopAt[clamp(dir > 0 ? Math.floor(here) + 1 : Math.ceil(here) - 1, 0, STOPS - 1)];
    for (const e of list) { const d = (e.i - pos) * dir; let c = d > -0.01 ? d : 1 - d * (speed > 14 ? 5 : 2.5); if (e.fine) c += e.fine * (pace > 40 ? 60 : pace > 16 ? 30 * (e.fine - 1) + 6 : 2); if (d > ahead || d < -8) c += 500;
      if (e === cur && Math.abs(e.u - here) < 0.35) c = -1; else if (e === next || e === cur || (waited > 0.3 && e === stopAt[Math.round(goalNow)])) c = Math.min(c, 9); e.c = c; }
    for (const s of slots) if (s.e && s.w > 0) s.e.c = -2;
  }
  /** would this one be among the best, counting those that are there or on their way? */
  const worth = (e) => { if (e.c >= 500) return false; let n = 0; for (const o of list) if (o !== e && (o.tex || o.state === 3) && o.c <= e.c) n++; return n < MAX; };
  function open() {
    while (!stopped && opening + ready.length < 4 && opening < 3) { let e = null; for (const o of list) if (o.state === 2 && (!e || o.c < e.c)) e = o; if (!e || !worth(e)) return; unpack(e); }
  }
  const shut = (e) => { e.img?.close?.(); e.far?.close?.(); e.img = e.far = null; }, exact = { premultiplyAlpha: 'none', colorSpaceConversion: 'none' };
  function unpack(e) {
    e.state = 3; opening++;
    Promise.all([createImageBitmap(e.blob), e.depth ? createImageBitmap(e.depth, exact).catch(() => null) : null]).then(([img, far]) => { e.img = img; e.far = far; if (stopped) shut(e); else ready.push(e); }, () => { e.blob = null; forget(e.url); e.state = 9; }).finally(() => { opening--; });
  }
  /* one picture at a time goes to the graphics card, a strip per frame, each strip as high as fits into STRIP ms; its depth comes the frame after */
  const gl = renderer.getContext(), STRIP = 2.5; let job = null, rows = 200;
  function settle() {
    if (job) { feed(); return; }
    for (let i = ready.length - 1; i >= 0; i--) { const e = ready[i]; if (!worth(e)) { shut(e); e.state = 2; ready.splice(i, 1); } }
    if (!ready.length) return; let b = 0; for (let i = 1; i < ready.length; i++) if (ready[i].c < ready[b].c) b = i; const e = ready[b], w = e.img.width, h = e.img.height; ready.splice(b, 1);
    let n = 0, far = null, t = null; for (const o of list) if (o.tex) { n++; if (!far || o.c > far.c) far = o; }
    if (n >= MAX) { t = far.tex; store.push(far.layer); far.tex = null; far.layer = -1; far.state = 2; if (t.image.width !== w || t.image.height !== h) { t.dispose(); t = null; } }
    if (!t) { t = new Texture({ width: w, height: h }); t.source.dataReady = false; t.colorSpace = NoColorSpace; t.flipY = false; t.generateMipmaps = false; t.minFilter = t.magFilter = LinearFilter; t.wrapS = t.wrapT = MirroredRepeatWrapping; t.needsUpdate = true; renderer.initTexture(t); }
    e.layer = store.pop(); job = { e, t, y: 0, h }; feed();
  }
  function feed() {
    const { e, t, h } = job; if (job.y >= h) { W.near(e.far, e.layer); e.tex = t; e.state = 4; shut(e); job = null; return; }
    const t0 = performance.now(), n = quiet ? h : Math.min(Math.round(rows), h - job.y); renderer.state.bindTexture(gl.TEXTURE_2D, renderer.properties.get(t).__webglTexture);
    renderer.state.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); renderer.state.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); renderer.state.pixelStorei(gl.UNPACK_ALIGNMENT, 4); renderer.state.pixelStorei(gl.UNPACK_SKIP_ROWS, job.y);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, job.y, e.img.width, n, gl.RGBA, gl.UNSIGNED_BYTE, e.img); renderer.state.pixelStorei(gl.UNPACK_SKIP_ROWS, 0);
    job.y += n; if (!quiet) rows = clamp(rows * clamp(STRIP / Math.max(0.2, performance.now() - t0), 0.5, 1.25), 96, h);
  }

  /* ---- how the walk follows the scroll. Nothing stands in its way; it slows, and in the end waits, before it would show what no picture has seen */
  const A0 = [0, 0, 0, 0, 0, 0, 0], change = (p, q) => Math.hypot(Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) / 0.45, Math.hypot(p[3] - q[3], p[4] - q[4]) / 7);
  /** how much of what is seen at u no picture has shown yet: below 1 nothing to speak of */
  const off = (e) => change(A0, e.pose) * (e.deep || e.stop === 0 ? 1 : 3); // a picture without depth cannot be walked into
  /** nothing that is still to come would help: the pictures of this stretch are lost */
  const hopeless = () => { const way = goalNow > here ? 1 : -1; let i = way > 0 ? at + 1 : at, n = 0; while (list[i]?.tex) i += way; for (; list[i] && !list[i].tex; i += way, n++) if (list[i].state !== 9) return false; return n > 0; };
  function lack(u) { where(u, A0); let a = at, b = at + 1; while (a >= 0 && !list[a].tex) a--; while (b <= last && !list[b].tex) b++; const x = a >= 0 ? off(list[a]) : 1e3, y = b <= last ? off(list[b]) : 1e3; return x < 1e3 && y < 1e3 ? (x * y) / (x + y + 1e-6) * 1.2 : Math.min(x, y) * 2.6; }
  /** the farthest place on the way to goal up to which there are pictures enough */
  const ENOUGH = 0.85;
  function edgeOf(u, goal) {
    let p = u, l = lack(u); const first = at, way = goal > u ? 1 : -1, early = l > ENOUGH; // early: already where little is known, then only on to where more is
    const past = (n) => { const m = lack(n); if (m > ENOUGH && !(early && m < l)) return early && l > ENOUGH ? u : p + (n - p) * clamp((ENOUGH - l) / (m - l), 0, 1); p = n; l = m; return null; };
    for (let i = way > 0 ? first + 1 : first; i >= 0 && i <= last; i += way) {
      const e = list[i].u, stop = (goal - e) * way <= 0, to = stop ? goal : e; if ((to - p) * way <= 0) { if (stop) return goal; continue; }
      const r = past((p + to) / 2) ?? past(to); if (r !== null) return r; if (stop) return goal;
    } return goal;
  }
  let vel = 0, mine = NaN;
  /** one step of the walk towards goal, like a weight on a soft spring that never swings past. Where pictures are still missing the spring pulls to the last good place instead,
      which moves on with every picture that comes: so the walk slows and gathers speed, and never jerks. firm: 1 / seconds */
  function travel(u, goal, dt, firm = 8) {
    goalNow = goal; if (u !== mine) vel = 0; mine = u; if (dt <= 0 || (u === goal && !vel)) return u;
    const to = edgeOf(u, goal), way = long[Math.min(Math.floor(goal > u ? u : Math.max(0, u - 1e-6)), STOPS - 2)] || 5, top = (8 / way + 3 * Math.abs(goal - u)) * Math.E / firm, x = clamp(u - to, -top, top), y = (vel + firm * x) * dt, ex = Math.exp(-firm * dt);
    let n = u - x + (x + y) * ex; vel = (vel - firm * y) * ex; if (to === goal && (goal - u) * (n - goal) > 0) { n = goal; vel = 0; }
    waited = to !== goal && Math.abs(to - u) < 0.004 && Math.abs(vel) < 0.03 ? waited + dt : 0;
    if (Math.abs(n - goal) < 5e-5 && Math.abs(vel) < 0.002) { n = goal; vel = 0; } return (mine = clamp(n, 0, STOPS - 1));
  }

  /* ---- what is on the screen: two pictures and their weights. A picture only comes or goes while its weight is nothing. */
  const slots = [0, 1].map(() => ({ e: null, w: 0 })), shot = { A: null, B: null, k: 0 }; let picked = false;
  /** bring the weights towards a (1 - k) and b (k), by no more than `most` */
  function mix(a, b, k, most) {
    const [s, o] = slots; if (!s.e || !s.e.tex) { s.e = k > 0.5 ? b : a; s.w = 1; o.w = 0; o.e = null; }
    for (let turn = 0; turn < 4; turn++) {
      const has = (e) => (s.e === e ? s : o.e === e ? o : null), main = k > 0.5 ? b : a, other = main === a ? b : a, m = has(main), n = has(other), share = a === b ? 1 : main === b ? k : 1 - k;
      if (m && (n || other === main)) { const other_ = m === s ? o : s, d = clamp(share - m.w, -most, most); m.w += d; other_.w = 1 - m.w; return; } // both are there
      const heavy = m || (n && n.w > 0.5 ? n : s.w >= o.w ? s : o), light = heavy === s ? o : s, d = Math.min(most, light.w); light.w -= d; heavy.w = 1 - light.w; most -= d; if (light.w > 1e-9) return; // first empty one place
      light.w = 0; heavy.w = 1; light.e = m ? other : main;
    }
  }
  function pick(u) {
    const now = performance.now(), dt = picked ? clamp((now - was) / 1000, 0, 0.1) : 0, moved = Math.abs(u - here); was = now;
    dir = u > here + 1e-5 ? 1 : u < here - 1e-5 ? -1 : calm > 1 && u < STOPS - 1 ? 1 : dir; here = u; find(u);
    const p = at + clamp((u - list[at].u) / (list[at + 1].u - list[at].u), 0, 1); if (dt) speed = lerp(speed, Math.min(200, Math.abs(p - pos) / dt), 1 - Math.exp(-dt * 8)); pos = p; calm = speed < 0.3 ? calm + dt : 0;
    weigh(); settle(); pull(now); open(); picked = true;
    find(u); let i = at, j = list[at].u === u ? at : at + 1; while (i >= 0 && !list[i].tex) i--; while (j <= last && !list[j].tex) j++; const a = list[i] || list[j], b = list[j] || a; if (!a) return null;
    const span = b.u - a.u, k = a === b ? 0 : clamp((u - a.u) / span, 0, 1), s = k * k * (3 - 2 * k); mix(a, b, s, dt / FADE + (a === b ? 0 : (2.2 * moved) / span));
    let [A, B] = slots; if (!B.e?.tex || (B.w === 0 && a === b)) B = A; else if (A.w === 0 && a === b) A = B; else if (B.e.i < A.e.i) [A, B] = [B, A];
    shot.A = A.e; shot.B = B.e; shot.k = A === B ? 0 : B.w; return shot;
  }

  /** the boy's bones at this moment, between the two nearest pictures */
  const qa = new Quaternion(), qb = new Quaternion(), now = boy ? boy[0].map(() => new Array(10).fill(0)) : null, boyNow = () => {
    if (!boy) return null; find(here); const a = list[at], b = list[at + 1], k = clamp((here - a.u) / (b.u - a.u), 0, 1); if (!a.bones || !b.bones) return a.bones;
    for (let i = 0; i < now.length; i++) { const p = a.bones[i], n = b.bones[i], o = now[i]; qa.set(p[7], p[8], p[9], p[6]).slerp(qb.set(n[7], n[8], n[9], n[6]), k); for (let c = 0; c < 6; c++) o[c] = lerp(p[c], n[c], k); o[6] = qa.w; o[7] = qa.x; o[8] = qa.y; o[9] = qa.z; } return now;
  };

  return {
    list, cam, pose, kind, ar, place, pick, travel, lack, sparse, warp: W, count: STOPS, plate0: stopAt[0], boy: !!boy, frame(w, h) { W0 = w; H0 = h; },
    /** draw the nets of what pick() chose, from the camera of the moment. set: uniforms that change with the time */
    see(s, set) { return W.draw(cam, s.A, s.B, set, boyNow()); },
    /** nothing came for a long time: then the page may go on to the next stop without it */
    go() { quiet = false; }, // the first picture is up: now the rest of the walk may come
    get lost() { return waited > (hopeless() ? 0.35 : LONG); },
    stopReady: (i) => !!stopAt[i]?.tex, stopLost: (i) => !stopAt[i] || stopAt[i].state === 9,
    end() { stopped = true; ready.forEach(shut); ready.length = 0; },
  };
}
