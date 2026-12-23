// A photograph taken off the wall: a print with a white border in your hand, and the shop's own slip of paper beside it.
import { CARE, PRODUCTS, SHELF, inr } from './data.js';
import { qty } from './bits.js';
import { CHANGED, PHOTOS, photoOf, picture } from './photos.js';

const CSS = `
.hand { position: fixed; inset: 0; width: 100%; height: 100%; max-width: none; max-height: none; margin: 0; padding: 0; border: 0; background: none; color: var(--ink); overflow: hidden; overscroll-behavior: contain; outline: 0; }
.hand::backdrop { background: #120d08db; }
.hand[open]::backdrop { animation: hand-dim .35s both; } @keyframes hand-dim { from { opacity: 0; } }
.hand .table { box-sizing: border-box; height: 100%; display: grid; grid-template: minmax(0, 1fr) auto / minmax(0, 1fr) 390px; gap: 12px 40px; padding: 34px 48px 20px; max-width: 1560px; margin: auto; }
.hand .hold2 { grid-area: 1 / 1; position: relative; display: grid; place-items: center; min-width: 0; min-height: 0; container-type: size; touch-action: pan-y; }
.hand .print { --b: clamp(9px, 1.5cqmin, 16px); --cap: 54px; box-sizing: border-box; width: min(100cqw, (100cqh - var(--cap) - var(--b)) * var(--r) + 2 * var(--b)); padding: var(--b) var(--b) 0; margin: 0; background: #f6f3ea; box-shadow: 0 1px 0 #fff6 inset, 0 2px 3px #0006, 0 26px 60px -12px #000c; rotate: var(--turn); cursor: grab; user-select: none; -webkit-user-select: none; will-change: translate; }
.hand .print:active { cursor: grabbing; }
.hand .print picture { display: block; aspect-ratio: var(--r); background-size: cover; box-shadow: 0 0 0 1px #0002; } .hand .print img { width: 100%; height: 100%; object-fit: cover; pointer-events: none; -webkit-user-drag: none; }
.hand figcaption { height: var(--cap); display: flex; align-items: center; justify-content: space-between; gap: 14px; padding: 3px 3px 0; font-size: 13.5px; line-height: 1.3; color: #57564c; } .hand figcaption b { font-size: 17px; font-weight: 600; color: var(--ink); white-space: nowrap; } .hand figcaption span { text-align: right; }
.hand .slip { grid-area: 1 / 2 / 3; align-self: center; max-height: 100%; overflow-y: auto; overscroll-behavior: contain; background: var(--kasavu) left bottom / 100% 14px no-repeat, var(--cloth); padding: 26px 28px 36px; box-shadow: 0 18px 44px -14px #000b; }
.hand h2 { font-size: 31px; } .hand .slip > p { margin-top: 10px; line-height: 1.45; text-wrap: pretty; }
.hand dl { margin-top: 14px; } .hand dl div { display: grid; grid-template-columns: 96px 1fr; gap: 10px; padding: 8px 0 5px; border-top: 1px solid var(--line); font-size: 16.5px; line-height: 1.35; } .hand dt { color: var(--soft); } .hand dd { margin: 0; font-weight: 550; }
.hand .slip .small { font-size: 14px; }
.hand .turn { grid-area: 2 / 1; display: flex; justify-content: center; align-items: center; gap: 8px; color: #f3ecda; } .hand .turn button { width: 56px; height: 48px; display: grid; place-items: center; } .hand .turn svg { width: 26px; height: 26px; fill: none; stroke: currentColor; stroke-width: 1.8; } .hand .turn button:hover { background: #fff2; } .hand .turn p { min-width: 5.4em; text-align: center; font-variant-numeric: tabular-nums; padding-top: 3px; }
.hand .back { position: absolute; z-index: 3; top: 10px; right: 16px; min-height: 44px; padding: 3px 14px 0; background: var(--cloth); font-weight: 500; }
.hand :is(.turn button, .back):focus-visible { outline-color: #fff; }
@media (max-width: 700px), (max-aspect-ratio: 1/1) {
  .hand { overflow-y: auto; }
  .hand .table { display: block; height: auto; min-height: 100%; padding: 62px 16px calc(24px + env(safe-area-inset-bottom)); max-width: 640px; }
  .hand .hold2 { container-type: inline-size; } .hand .print { --cap: 66px; width: min(100cqw, 54svh * var(--r)); }
  .hand figcaption { flex-direction: column; align-items: flex-start; justify-content: center; gap: 1px; } .hand figcaption span { text-align: left; }
  .hand .turn { margin: 8px 0 10px; } .hand .slip { max-height: none; overflow: visible; padding: 20px 20px 34px; } .hand h2 { font-size: 27px; }
}
@media (max-height: 500px) and (min-aspect-ratio: 1/1) {
  .hand .table { grid-template-columns: minmax(0, 1fr) min(330px, 42vw); gap: 0 22px; padding: 12px max(16px, env(safe-area-inset-right)) 4px max(16px, env(safe-area-inset-left)); }
  .hand .slip { padding: 14px 18px 30px; } .hand h2 { font-size: 24px; padding-right: 74px; } .hand dl div { font-size: 15px; grid-template-columns: 78px 1fr; } .hand .back { top: 12px; right: max(16px, env(safe-area-inset-right)); } .hand .turn button { height: 40px; }
  .hand .print { --cap: 40px; } .hand figcaption { font-size: 11.5px; } .hand figcaption b { font-size: 15px; }
}
@media (prefers-reduced-motion: reduce) { .hand[open]::backdrop { animation: none; } }`;

const arrow = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
const slip = (f) => {
  const p = PRODUCTS.find((x) => x.id === f.id); if (!p) return `<h2 id="hand-h">${f.name}</h2>`;
  const c = CARE[p.id], s = SHELF?.[p.id], rows = c ? [['Sold as', c.sold], ['Grows to', c.grows], ['Home', c.home], ['Water', c.water], ['Food', c.eats], ['Company', c.company]] : s?.rows || [];
  return `<h2 id="hand-h">${p.name}</h2><p>${(c || s)?.note || p.spec}</p><dl>${rows.filter(([, v]) => v).map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl><div class="buy"><p class="price"><b>${inr(p.price)}</b> ${p.per}</p>${qty(p, 'Add to list')}</div>`;
};
const credit = (f) => `<span>Photo: ${f.author}, <a href="${f.page}" target="_blank" rel="noopener">Wikimedia Commons</a>, <a href="${f.licenseUrl}" target="_blank" rel="noopener">${f.license.replace(/ /g, '&nbsp;')}</a>, ${CHANGED}</span>`;

/**
 * const g = gallery({ paint, boxOf }); g.open('koi');
 * paint(): called whenever a new slip has been written, so that the page can fill in the quantities (.card[data-id] .qty, as everywhere else).
 * boxOf(id): where that frame is on the screen now, { x, y, width, height } or null. The print comes off the wall there and goes back to it.
 */
export function gallery({ paint = () => {}, boxOf = () => null } = {}) {
  const calm = matchMedia('(prefers-reduced-motion: reduce)'), css = document.createElement('style'); css.textContent = CSS; document.head.append(css);
  const d = document.createElement('dialog'); d.className = 'hand'; d.tabIndex = -1; d.setAttribute('aria-labelledby', 'hand-h');
  d.innerHTML = `<button class="back" type="button">Close</button><div class="table"><div class="hold2"></div><div class="turn"><button type="button" data-by="-1" aria-label="Previous photo">${arrow('M15 5l-7 7 7 7')}</button><p></p><button type="button" data-by="1" aria-label="Next photo">${arrow('M9 5l7 7-7 7')}</button></div><div class="slip card"></div></div><p class="sr" role="status"></p>`;
  document.body.append(d); const $ = (s) => d.querySelector(s), place = $('.hold2'), paper = $('.slip'), said = $('[role=status]'); let i = 0, busy = false, grab = null, pulled = false;
  const print = () => $('.print');
  const show = (k) => {
    i = (k + PHOTOS.length) % PHOTOS.length; const f = PHOTOS[i];
    place.innerHTML = `<figure class="print" style="--r:${f.w / f.h};--turn:${[-0.5, 0.35, -0.25, 0.6, -0.4][i % 5]}deg">${picture(f, '(max-width: 700px) 92vw, 62vw', 'draggable="false"').replace('<picture>', `<picture style="background-image:url(${f.small})">`)}<figcaption><b>${f.name}</b>${credit(f)}</figcaption></figure>`;
    paper.dataset.id = f.id; paper.innerHTML = slip(f); paper.scrollTop = 0; if (!paper.querySelector('.qty')) paper.classList.remove('card'); else paper.classList.add('card');
    $('.turn p').textContent = `${i + 1} of ${PHOTOS.length}`; paint();
    const near = PHOTOS[(i + 1) % PHOTOS.length]; new Image().src = near.small;
  };
  const wall = () => { const b = boxOf(PHOTOS[i].id), r = print().querySelector('picture').getBoundingClientRect(); if (!b || !r.width) return null; return { translate: `${b.x + b.width / 2 - r.x - r.width / 2}px ${b.y + b.height / 2 - r.y - r.height / 2}px`, scale: `${b.width / r.width}`, rotate: '0deg' }; };
  const move = (el, frames, ms, ease = 'cubic-bezier(.22,.8,.24,1)') => (calm.matches ? Promise.resolve() : el.animate(frames, { duration: ms, easing: ease, fill: 'backwards' }).finished.catch(() => {}));
  const step = async (by) => {
    if (busy) return; busy = true; const w = innerWidth, from = grab?.x || 0, old = print(); grab = null;
    if (!calm.matches) { await move(old, [{ translate: `${from}px 0` }, { translate: `${-by * w}px 10px` }], 190, 'cubic-bezier(.5,0,.9,.6)'); }
    show(i + by); if (!d.contains(document.activeElement)) d.focus(); said.textContent = `${PHOTOS[i].name}, photo ${i + 1} of ${PHOTOS.length}`; busy = false; await move(print(), [{ translate: `${by * w * 0.6}px 6px` }, { translate: '0 0' }], 340);
  };
  const close = async () => {
    if (!d.open || busy) return; busy = true; const to = wall(); d.classList.add('leaving');
    if (!calm.matches) { move(paper, [{ opacity: 1 }, { opacity: 0 }], 160); paper.style.opacity = 0; await move(print(), [{}, to || { translate: '0 24px', scale: '.94', opacity: 0 }], to ? 360 : 180, 'cubic-bezier(.4,0,.2,1)'); }
    paper.style.opacity = ''; busy = false; d.classList.remove('leaving'); d.close();
  };
  const open = (id) => {
    const k = PHOTOS.indexOf(photoOf(id)); if (k < 0) return; if (d.open) { show(k); return; }
    show(k); said.textContent = ''; d.showModal(); d.scrollTop = 0; const from = wall();
    move(print(), [from || { translate: '0 26px', scale: '.94', opacity: 0 }, {}], from ? 520 : 300); move(paper, [{ translate: '0 18px', opacity: 0 }, { offset: 0.45, translate: '0 18px', opacity: 0 }, {}], 560);
  };

  d.addEventListener('cancel', (e) => { e.preventDefault(); close(); });
  d.addEventListener('click', (e) => { const b = e.target.closest('[data-by]'); if (b) step(+b.dataset.by); else if (e.target.closest('.back') || !pulled && e.target.matches('.hand, .table, .hold2')) close(); });
  d.addEventListener('keydown', (e) => { if (e.altKey || e.ctrlKey || e.metaKey) return; const by = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (by) { e.preventDefault(); step(by); } });
  d.addEventListener('wheel', (e) => { const s = e.target.closest('.slip'); if (!(s && s.scrollHeight > s.clientHeight) && d.scrollHeight <= d.clientHeight) e.preventDefault(); }, { passive: false }); // the walk behind it stays where it is
  /* swipe: the print follows the finger */
  d.addEventListener('pointerdown', () => { pulled = false; }, true);
  place.addEventListener('pointerdown', (e) => { if (e.button || busy || e.target.closest('a') || !e.target.closest('.print')) return; grab = { id: e.pointerId, x0: e.clientX, t0: e.timeStamp, x: 0 }; });
  place.addEventListener('pointermove', (e) => { if (!grab || e.pointerId !== grab.id) return; grab.x = e.clientX - grab.x0; if (Math.abs(grab.x) > 6) pulled = true; if (pulled && !place.hasPointerCapture(e.pointerId)) place.setPointerCapture(e.pointerId); print().style.translate = `${grab.x}px 0`; });
  const drop = (e) => {
    if (!grab || e.pointerId !== grab.id) return; const { x, t0 } = grab, fast = Math.abs(x) / Math.max(1, e.timeStamp - t0) > 0.45;
    if (e.type === 'pointerup' && (Math.abs(x) > 90 || (fast && Math.abs(x) > 24))) { step(x < 0 ? 1 : -1); return; }
    grab = null; print().style.translate = ''; if (x) move(print(), [{ translate: `${x}px 0` }, { translate: '0 0' }], 260);
  };
  place.addEventListener('pointerup', drop); place.addEventListener('pointercancel', drop);
  return { open, close, dialog: d };
}
