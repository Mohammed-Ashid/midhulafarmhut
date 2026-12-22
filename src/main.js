import { first } from './files.js';
import { CONTACT, PRODUCTS, SCENES, inr, openStatus } from './data.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];

/* hours */
const now = openStatus();
$('[data-now]').textContent = now.text;
$$('.hours tr').forEach((tr) => tr.classList.toggle('today', tr.dataset.days.split(',').includes(String(now.day))));

/* the places at the top: works on the still images, and on the live scenes once they are running */
const shot = $('[data-slot=hero] img');
$$('[data-scene]').forEach((b) => b.addEventListener('click', () => {
  const s = SCENES.find((x) => x.id === b.dataset.scene);
  $$('[data-scene]').forEach((x) => x.setAttribute('aria-pressed', x === b));
  $$('[data-slot=hero] source').forEach((x) => x.remove());
  shot.alt = s.alt; if (!$('[data-slot=hero]').classList.contains('on')) shot.src = `live/view-${s.id}${matchMedia('(max-width: 599px)').matches ? '-tall' : ''}.webp`;
  dispatchEvent(new Event('scene'));
}));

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
  $('[data-empty]').hidden = n > 0;
  $('[data-bill]').hidden = !n; form.hidden = !n;
  $('[data-bill] tbody').innerHTML = l.map((p) => `<tr><td>${p.name}</td><td>${units(p)}</td><td>${inr(p.n * p.price)}</td></tr>`).join('')
    + asks.map((a, i) => `<tr><td colspan="2">${esc(a)} <button type="button" class="drop" data-drop="${i}" aria-label="Remove ${esc(a)}">Remove</button></td><td>Price to be confirmed</td></tr>`).join('');
  $('[data-total]').textContent = inr(total(l)); $('[data-bill] tfoot').hidden = !l.length;
  $('[data-count]').textContent = n ? `(${n})` : '';
  bar(n);
  draftMessage();
}
function set(id, v) {
  if (v <= 0) delete qty[id]; else qty[id] = Math.min(99, v);
  try { localStorage.setItem(KEY, JSON.stringify(qty)); } catch { /* private mode */ }
  draw();
  const p = PRODUCTS.find((x) => x.id === id), l = items();
  status.textContent = '';
  $('[data-said]').textContent = l.length ? `${p.name}: ${qty[id] || 0}. Total ${inr(total(l))}.` : 'Your list is empty.';
}
$('.shop-main').addEventListener('click', (e) => {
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
  if (asks.length < 12) asks.push(v);
  i.value = ''; saveAsks(); $('[data-said]').textContent = `${v} added to your list. Price to be confirmed.`; i.focus();
});
$('[data-bill]').addEventListener('click', (e) => { const b = e.target.closest('[data-drop]'); if (b) { asks.splice(+b.dataset.drop, 1); saveAsks(); $('#ask-name').focus({ preventScroll: true }); } });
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

/* the shop's pictures wait for the fish at the top, unless the visitor gets there first */
const pictures = () => $$('img[data-src]').forEach((i) => { i.src = i.dataset.src; i.removeAttribute('data-src'); });
const near = new IntersectionObserver(([e]) => { if (e.isIntersecting) { near.disconnect(); pictures(); } }, { rootMargin: '0px' });
near.observe($('.water'));
addEventListener('moving', pictures, { once: true });

/* live 3D: starts as soon as the first picture is in, and never when it would cost the visitor */
const net = navigator.connection || {};
const still = matchMedia('(prefers-reduced-motion: reduce)').matches || net.saveData || /2g/.test(net.effectiveType || '') || (navigator.deviceMemory || 8) <= 2;
const capture = import.meta.env.DEV && location.search.includes('capture');
if (!still || capture) {
  const go = () => { if (!capture) first(); import('./live/index.js').then((m) => m.start({ capture })).catch((e) => { if (import.meta.env.DEV) console.error(e); }); };
  const seen = shot.complete ? Promise.resolve() : new Promise((r) => { shot.addEventListener('load', r, { once: true }); shot.addEventListener('error', r, { once: true }); });
  seen.then(() => requestAnimationFrame(() => setTimeout(go))); // let it reach the screen first
} else {
  $$('.look .switch').forEach((s) => { s.hidden = true; });
}
