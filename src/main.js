import { first } from './files.js';
import { credit, qty as qtyHtml } from './bits.js';
import { CARE, CONTACT, PRICE_NOTE, PRODUCTS, SHELF, inr } from './data.js';
import { photoOf, picture } from './photos.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];

/* still pictures of every stop: shown until the live shop is ready, and instead of it where it cannot run */
const shot = $('.stage img'), stills = $$('.stage picture'), stops = $$('[data-stop]');
const fetchStill = (p) => { if (!p || p.dataset.got) return; p.dataset.got = 1; $$('[data-srcset]', p).forEach((s) => { s.srcset = s.dataset.srcset; }); };
const show = (i) => { fetchStill(stills[i]); stills.forEach((p, k) => p.classList.toggle('show', k === i)); };
stills[0].dataset.got = 1;
const nowAt = () => { let k = 0; stops.forEach((s, i) => { if (s.getBoundingClientRect().top < innerHeight * 0.5) k = i; }); return k; };
let queued = false, coming = false; // coming: the live shop is on its way, so the next still would only slow it down
const follow = () => { queued = false; const c = document.documentElement.classList; if (c.contains('live') && (c.contains('shop-in') || nowAt() === 0)) return; const k = nowAt(); show(k); if (!coming || scrollY > 0) fetchStill(stills[k + 1]); };
addEventListener('scroll', () => { if (!queued) { queued = true; requestAnimationFrame(follow); } }, { passive: true });

/* list */
const KEY = 'midhula-list';
let qty = {};
try { qty = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { /* private mode */ }
let asks = [];
try { asks = JSON.parse(localStorage.getItem(`${KEY}-asks`)) || []; } catch { /* private mode */ }
const esc = (s) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const form = $('[data-form]');
const status = $('[data-status]');
const items = () => PRODUCTS.filter((p) => qty[p.id] > 0).map((p) => ({ ...p, n: Math.min(99, qty[p.id] | 0) }));
const units = (p) => `${p.n} ${p.n === 1 ? p.one : p.many}`;
const total = (l) => l.reduce((a, p) => a + p.n * p.price, 0);

function message() {
  const l = items(), name = form.name.value.trim(), note = form.note.value.trim();
  return [
    `Hello Midhula Farm Hut${name ? `, this is ${name}` : ''}.`,
    l.length && `My list:\n${l.map((p) => `${p.name}: ${units(p)}, ${inr(p.n * p.price)}`).join('\n')}\nTotal: about ${inr(total(l))}`,
    asks.length && `Also looking for:\n${asks.join('\n')}`,
    note,
    l.length || asks.length ? 'Please confirm stock, size and price.' : '',
  ].filter(Boolean).join('\n\n');
}
function draftMessage() {
  const m = message();
  $('[data-msg]').textContent = m;
  const send = $('[data-send]');
  if (send) send.href = `https://wa.me/${CONTACT.whatsapp.replace(/\D/g, '')}?text=${encodeURIComponent(m)}`;
}
function draw() {
  const l = items(), n = l.length + asks.length;
  $$('.card').forEach((r) => {
    const v = qty[r.dataset.id] || 0;
    $('.qty', r).dataset.n = v;
    $('output', r).textContent = v;
  });
  $$('[data-empty]').forEach((e) => { e.hidden = n > 0; });
  $('[data-bill]').hidden = !n; form.hidden = !n;
  $('[data-bill] tbody').innerHTML = l.map((p) => `<tr><td>${p.name}</td><td>${units(p)}</td><td>${inr(p.n * p.price)}</td></tr>`).join('')
    + asks.map((a, i) => `<tr><td colspan="2">${esc(a)} <button type="button" class="drop" data-drop="${i}" aria-label="Remove ${esc(a)}">Remove</button></td><td>Price to be confirmed</td></tr>`).join('');
  $('[data-total]').textContent = inr(total(l)); $('[data-bill] tfoot').hidden = !l.length;
  $$('[data-count]').forEach((e) => { e.textContent = n ? (e.matches('.count') ? n : `(${n})`) : ''; });
  bar(n);
  draftMessage();
}
const say = (t) => { ($('dialog[open] [role=status]') || $('[data-said]')).textContent = t; }; // while a sheet or a photo is open, only that is read out
function set(id, v) {
  if (v <= 0) delete qty[id]; else qty[id] = Math.min(99, v);
  try { localStorage.setItem(KEY, JSON.stringify(qty)); } catch { /* private mode */ }
  draw();
  const p = PRODUCTS.find((x) => x.id === id), l = items();
  status.textContent = '';
  say(l.length ? `${p.name}: ${qty[id] || 0}. Total ${inr(total(l))}.` : 'Your list is empty.');
}
document.addEventListener('click', (e) => {
  const b = e.target.closest('.qty button');
  if (!b) return;
  const r = b.closest('.card'), id = r.dataset.id;
  set(id, (qty[id] || 0) + (b.dataset.d ? +b.dataset.d : 1));
  // the pressed button may have been swapped out, so keep keyboard focus in the same control
  if (!b.offsetParent) $(qty[id] ? '[data-d="1"]' : '.add', r).focus();
});
const saveAsks = () => { try { localStorage.setItem(`${KEY}-asks`, JSON.stringify(asks)); } catch { /* private mode */ } draw(); };
$('[data-ask]').addEventListener('submit', (e) => {
  e.preventDefault(); const i = e.target.fish, v = i.value.trim().replace(/\s+/g, ' ');
  if (!v) { i.focus(); return; }
  if (asks.length >= 12) { $('[data-said]').textContent = 'That is 12 requests already. Please write the rest in the note.'; return; }
  asks.push(v); i.value = ''; saveAsks(); $('[data-said]').textContent = `${v} added to your list. Price to be confirmed.`; i.focus();
});
$('[data-bill]').addEventListener('click', (e) => { const b = e.target.closest('[data-drop]'); if (b) { const k = +b.dataset.drop; asks.splice(k, 1); saveAsks(); const h = $(`[data-drop="${Math.min(k, asks.length - 1)}"]`) || $('#list h2'); if (h.tagName === 'H2') h.tabIndex = -1; h.focus({ preventScroll: true }); } });
form.addEventListener('input', () => { form.name.removeAttribute('aria-invalid'); draftMessage(); });
form.addEventListener('submit', (e) => e.preventDefault());
const ready = () => {
  if (!items().length && !asks.length && !form.note.value.trim()) { status.textContent = 'Add something to your list first, or write what you’re looking for.'; return false; }
  if (!form.name.value.trim()) { form.name.setAttribute('aria-invalid', 'true'); form.name.focus(); status.textContent = 'Please add your name.'; return false; }
  return true;
};
$('[data-send]')?.addEventListener('click', (e) => { if (!ready()) e.preventDefault(); else status.textContent = 'Press send in WhatsApp to finish.'; });
$('[data-copy]')?.addEventListener('click', async () => {
  if (!ready()) return;
  try { await navigator.clipboard.writeText(message()); status.textContent = 'Copied.'; } catch {
    form.querySelector('details').open = true;
    getSelection().selectAllChildren($('[data-msg]'));
    status.textContent = 'Press and hold the message to copy it.';
  }
});
const share = $('[data-share]');
if (share && navigator.share) {
  share.hidden = false;
  share.addEventListener('click', () => { if (ready()) navigator.share({ text: message() }).catch(() => {}); });
}

/* bottom bar on small screens, out of the way while the list itself is on screen */
const barEl = $('[data-bar]');
let listSeen = false;
function bar(n) {
  barEl.hidden = !n || listSeen;
  if (n) barEl.innerHTML = `${n} ${n === 1 ? 'item' : 'items'}${items().length ? `, ${inr(total(items()))}` : ''} <span>Your list</span>`;
}
new IntersectionObserver(([e]) => { listSeen = e.isIntersecting; bar(items().length + asks.length); }).observe($('#list'));
draw();

/* the phone was turned and the page came back in its other shape: same place, same words */
try {
  const t = JSON.parse(sessionStorage.getItem('midhula-turn')); sessionStorage.removeItem('midhula-turn');
  if (t) { form.name.value = t.name; form.note.value = t.note; draftMessage(); scrollTo({ top: stops[t.stop].getBoundingClientRect().top + scrollY + 1, behavior: 'instant' }); history.scrollRestoration = 'auto'; }
} catch { /* private mode */ }

/* pictures only: without the walk between them the stops stand closer together, and you stay at the one you were reading */
function flat() {
  coming = false; const s = stops[nowAt()], y = s.getBoundingClientRect().top;
  document.documentElement.classList.add('flat'); stills.forEach((p) => { p.style.visibility = ''; });
  if (scrollY) scrollTo({ top: s.getBoundingClientRect().top + scrollY - Math.max(0, y), behavior: 'instant' }); follow();
}

/* live 3D: starts as soon as the first picture is in, and never when it would cost the visitor */
const net = navigator.connection || {};
const still = matchMedia('(prefers-reduced-motion: reduce)').matches || net.saveData || /2g/.test(net.effectiveType || '') || (navigator.deviceMemory || 8) <= 2;
const capture = import.meta.env.DEV && location.search.includes('capture');
if (still && !capture) flat();
if (!still || capture) {
  coming = true;
  const given = () => { if (coming && !document.documentElement.classList.contains('live')) flat(); }; // no 3D here
  const go = () => { const code = import('./live/index.js'); if (!capture) first(); code.then((m) => m.start({ capture })).then(() => setTimeout(given, 1000)).catch((e) => { flat(); if (import.meta.env.DEV) console.error(e); }); };
  const seen = shot.complete ? Promise.resolve() : new Promise((r) => { shot.addEventListener('load', r, { once: true }); shot.addEventListener('error', r, { once: true }); });
  seen.then(() => requestAnimationFrame(() => setTimeout(go))); // let it reach the screen first
}
addEventListener('leap', (e) => { stills.forEach((p) => { p.style.visibility = ''; }); show(e.detail); });
follow(); addEventListener('still', flat);
// once the live picture has faded in over it, the still underneath only costs memory
addEventListener('moving', () => setTimeout(() => { if (document.documentElement.classList.contains('live')) stills.forEach((p) => { p.style.visibility = 'hidden'; }); }, 700));

// tabbing into a section walks there: its signs hang in the scene, so the browser cannot scroll to them by itself
document.addEventListener('focusin', (e) => { const s = e.target.closest?.('[data-stop]'); if (!s || !e.target.matches(':focus-visible')) return; const r = s.getBoundingClientRect(); if (r.top > 2 || r.bottom < innerHeight * 0.9) scrollTo(0, scrollY + r.top + 1); });

/* everything about one fish, or one thing on the shelf */
const sheet = $('[data-sheet]');
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-more]'); if (!b) return;
  const p = PRODUCTS.find((x) => x.id === b.dataset.more), c = CARE[p.id], f = photoOf(p.id);
  const rows = c ? [['Sold as', c.sold], ['Grows to', c.grows], ['Home', c.home], ['Water', c.water], ['Food', c.eats], ['Company', c.company]] : SHELF[p.id].rows;
  sheet.innerHTML = `<button class="lnk shut" type="button" data-shut>Close</button><div class="in card${f ? ' pic' : ''}" data-id="${p.id}">
${f ? `<figure style="--r:${Math.max(4 / 3, f.w / f.h).toFixed(3)}">${picture(f, '(max-width: 700px) 100vw, 480px')}<figcaption>${credit(f)}</figcaption></figure>` : ''}
<div class="facts"><h2 id="sheet-h">${p.name}</h2><p class="note">${(c || SHELF[p.id]).note}</p><dl>${rows.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>
<div class="buy"><p class="price"><b>${inr(p.price)}</b> ${p.per}</p>${qtyHtml(p, 'Add to list')}</div>
<p class="small">${PRICE_NOTE} <a href="#list" data-shut>See your list</a></p><p class="sr" role="status"></p></div></div>`;
  draw(); sheet.showModal(); sheet.scrollTop = 0;
});
sheet.addEventListener('click', (e) => { if (e.target === sheet || e.target.closest('[data-shut]')) sheet.close(); });
sheet.addEventListener('wheel', (e) => { if (e.target === sheet) e.preventDefault(); }, { passive: false }); // the walk behind it stays where it is

/* the photographs: a name under them, or the frame itself (index.js sends `photo`), takes one off the wall */
let hand = null;
const boxOf = (id) => window.__frameBox?.(id) || null; // set by index.js: where that frame is on the screen now
const photo = (id) => { hand ??= import('./gallery.js').then((m) => m.gallery({ paint: draw, boxOf })); hand.then((g) => g.open(id)).catch(() => { hand = null; }); };
document.addEventListener('click', (e) => { const b = e.target.closest('[data-photo]'); if (b) photo(b.dataset.photo); });
addEventListener('photo', (e) => photo(e.detail));

/* which fish suit the visitor's tank */
$('[data-tank]').addEventListener('change', (e) => {
  const v = +e.target.value, fit = []; $$('#fish .tag').forEach((t) => { const id = t.dataset.id, ok = !v || CARE[id].litres <= v; if (ok) fit.push(PRODUCTS.find((p) => p.id === id).name); t.classList.toggle('no', !ok); $('.spec', t).textContent = ok ? PRODUCTS.find((p) => p.id === id).spec : `Needs ${CARE[id].litres.toLocaleString('en-IN')} litres`; });
  $('[data-fits]').textContent = v ? `Right for you: ${fit.join(', ')}.` : 'Tap a name for the photo, size and care.';
});

/* rain and sound, only when asked for */
const rainB = $('[data-rain]'), soundB = $('[data-sound]'); let soundP = null, sound = null;
const flip = (b) => { const on = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', on); return on; };
rainB.addEventListener('click', () => { const on = flip(rainB); document.documentElement.classList.toggle('rain', on); sound?.rain(on); });
soundB.addEventListener('click', async () => { flip(soundB); soundP ??= import('./sound.js').then((m) => m.pond()); sound = await soundP; sound.rain(rainB.getAttribute('aria-pressed') === 'true'); sound.on(soundB.getAttribute('aria-pressed') === 'true'); });

/* phones: the places are under a menu button. It closes with a choice, a tap beside it, Escape or a scroll */
const burger = $('[data-menu]'), menuOpen = () => burger.getAttribute('aria-expanded') === 'true'; let menuY = 0;
const menu = (open) => { burger.setAttribute('aria-expanded', open); burger.setAttribute('aria-label', open ? 'Close menu' : 'Menu'); };
burger.addEventListener('click', () => { menu(!menuOpen()); menuY = scrollY; });
document.addEventListener('click', (e) => { if (menuOpen() && !e.target.closest('[data-menu]') && (e.target.closest('#menu a') || !e.target.closest('#menu'))) menu(false); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && menuOpen()) { menu(false); burger.focus(); } });
document.addEventListener('focusin', (e) => { if (menuOpen() && !e.target.closest('.top')) menu(false); });
addEventListener('scroll', () => { if (menuOpen() && Math.abs(scrollY - menuY) > 24) menu(false); }, { passive: true });
