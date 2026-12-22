// The whole page as plain HTML, written at build time. No framework reaches the browser.
import { CONTACT, CREDITS, FEEDING_TIME, HOURS_ROWS, KINDS, PRICES_CONFIRMED, PRODUCTS, SCENES, inr } from './data.js';

const qty = (p) => `
<div class="qty" data-n="0">
  <button class="add" type="button" aria-label="Add ${p.name} to your list">Add</button>
  <div class="step" role="group" aria-label="${p.name}, quantity">
    <button type="button" data-d="-1" aria-label="One less">&minus;</button><output>0</output><button type="button" data-d="1" aria-label="One more">+</button>
  </div>
</div>`;
const label = (p) => `<h3>${p.name}</h3><p>${p.spec}</p><p class="price"><b>${inr(p.price)}</b> ${p.per}</p>`;
// fetched by main.js once the fish at the top are moving, or as soon as the visitor scrolls near
const later = (src, attrs) => `<img data-src="${src}" ${attrs} decoding="async"><noscript><img src="${src}" ${attrs}></noscript>`;
// a fish without a cut-out (public/img/swim-<id>.webp) can use a photo: give it photo: true in data.js
const fish = (p) => `
<li class="card" data-id="${p.id}">
  <div class="swim">${later(`img/${p.photo ? '' : 'swim-'}${p.id}.webp`, `alt="${p.alt}"`)}</div>
  <div class="tag"><div>${label(p)}</div>${qty(p)}</div>
</li>`;
const supply = (p) => `
<li class="card" data-id="${p.id}"><img src="img/${p.id}.webp" alt="${p.alt}" width="480" height="360" loading="lazy" decoding="async"><div>${label(p)}</div>${qty(p)}</li>`;

const priceNote = PRICES_CONFIRMED
  ? 'Prices are for collection at the farm. Stock and sizes vary by batch.'
  : 'Guide prices. The farm confirms stock, size and price before you pay.';

const contact = [
  CONTACT.address && `<div><dt>Farm</dt><dd>${CONTACT.address}</dd></div>`,
  CONTACT.phone && `<div><dt>Phone</dt><dd><a href="tel:${CONTACT.phone.replace(/[^+\d]/g, '')}">${CONTACT.phone}</a></dd></div>`,
  CONTACT.email && `<div><dt>Email</dt><dd><a href="mailto:${CONTACT.email}">${CONTACT.email}</a></dd></div>`,
].filter(Boolean).join('');

export const render = () => `
<a class="skip" href="#shop">Skip to fish and prices</a>
<header class="top">
  <a class="mark" href="#top">Midhula Farm Hut</a>
  <nav aria-label="Main">
    <a class="wide" href="#shop">Fish and prices</a>
    <a class="wide" href="#koi">Choosing a koi</a>
    <a class="wide" href="#visit">Visit</a>
    <a href="#list">Your list <span data-count></span></a>
  </nav>
</header>

<main>
<section class="hero" id="top">
  <div class="plate" data-slot="hero">
    <picture>
      <source media="(max-width: 599px)" type="image/avif" srcset="live/hero-tall-720.avif 720w, live/hero-tall.avif 1080w" sizes="100vw">
      <source media="(max-width: 599px)" type="image/webp" srcset="live/hero-tall.webp">
      <source type="image/avif" srcset="live/hero-wide-1600.avif 1600w, live/hero-wide.avif 2400w" sizes="100vw">
      <img src="live/hero-wide.webp" width="2400" height="1300" alt="${SCENES[0].alt}" fetchpriority="high">
    </picture>
    <div class="murk" data-murk></div>
  </div>
  <div class="hero-text">
    <h1>Freshwater fish, straight from the farm.</h1>
    <p>Koi, goldfish, guppies, tetras, bettas and more, with plants and food. Choose from the list, or ask us for a fish that isn’t on it.</p>
    <p class="hero-act"><a class="btn" href="#shop">See fish and prices</a> <a class="lnk" href="#visit">Plan a visit</a></p>
    <p class="now" data-now></p>
  </div>
  <div class="places">
    <div class="switch" role="group" aria-label="See the fish">${SCENES.map((s, i) => `<button type="button" data-scene="${s.id}" aria-pressed="${!i}">${s.label}</button>`).join('')}</div>
  </div>
</section>

<section class="shop" id="shop">
  <div class="shop-main">
    <h2>Fish and prices</h2>
    <div class="water" data-slot="shop">
      ${later('live/shop-water.webp', 'class="bed" alt=""')}
      <ul>${PRODUCTS.filter((p) => !KINDS.some((g) => g.id === p.cat)).map(fish).join('')}</ul>
    </div>
    <form class="ask" data-ask>
      <label for="ask-name"><b>Looking for another fish?</b> We keep more than this. Tell us the name and how many.</label>
      <div><input id="ask-name" name="fish" maxlength="80" autocomplete="off" placeholder="Angelfish, 4"><button class="add" type="submit">Add to my list</button></div>
    </form>
    <p class="note">${priceNote}</p>
    <div class="others">
      ${KINDS.map((g) => `<section aria-labelledby="k-${g.id}"><h2 id="k-${g.id}">${g.label}</h2><ul>${PRODUCTS.filter((p) => p.cat === g.id).map(supply).join('')}</ul></section>`).join('')}
    </div>
  </div>

  <aside class="bill" id="list" aria-labelledby="bill-h">
    <h2 id="bill-h">Your list</h2>
    <p class="bill-empty" data-empty>Nothing here yet. Add fish, then send us the list and we’ll confirm what’s in stock.</p>
    <table data-bill hidden>
      <thead><tr><th scope="col">Item</th><th scope="col">Qty</th><th scope="col">Amount</th></tr></thead>
      <tbody></tbody>
      <tfoot><tr><th scope="row" colspan="2">Total</th><td data-total></td></tr></tfoot>
    </table>
    <form data-form novalidate hidden>
      <label>Your name<input name="name" autocomplete="name"></label>
      <label>Anything we should know?<textarea name="note" rows="3" placeholder="Pond or tank size, what you keep now"></textarea></label>
      <details><summary>Read the message first</summary><pre data-msg></pre></details>
      ${CONTACT.whatsapp
        ? '<a class="btn" data-send target="_blank" rel="noopener" href="#list">Send on WhatsApp</a>'
        : '<div class="btns"><button class="btn" type="button" data-copy>Copy my list</button><button class="lnk" type="button" data-share hidden>Share it</button></div><p class="small">WhatsApp ordering isn’t open yet. Copy your list and bring it to the farm.</p>'}
      <p class="small" role="status" data-status></p>
      <p class="sr" role="status" data-said></p>
    </form>
  </aside>
</section>

<section class="look" id="koi">
  <div class="look-stage" data-slot="look"><img src="live/look.webp" alt="3D model of a koi seen from above" width="1400" height="800" loading="lazy" decoding="async"></div>
  <div class="look-text">
    <h2>Look at it from above.</h2>
    <p data-view-text aria-live="polite">Koi are bred to be seen from above, so start there. The body should be even on both sides, thick behind the head, and taper cleanly to the tail.</p>
    <div class="switch" role="group" aria-label="View">
      <button type="button" data-view="above" aria-pressed="true">From above</button>
      <button type="button" data-view="side" aria-pressed="false">Side</button>
      <button type="button" data-view="head" aria-pressed="false">Head</button>
    </div>
    <div class="switch" role="group" aria-label="Variety">
      <button type="button" data-var="kohaku" aria-pressed="true">Kohaku</button>
      <button type="button" data-var="showa" aria-pressed="false">Showa</button>
      <button type="button" data-var="ogon" aria-pressed="false">Ogon</button>
    </div>
    <p class="var" data-var-text>Kohaku is white with red markings. Look for one even depth of red, with clean edges.</p>
    <p class="small">3D model, not a fish in stock. Drag to turn it.</p>
  </div>
</section>

<section class="home" id="care">
  <div class="home-top">
    <div><h2>The first hour at home</h2>
    <p class="lead">The journey rarely hurts a fish. A sudden change of water does.</p></div>
    <picture><source type="image/avif" srcset="live/bag-800.avif 800w, live/bag.avif 1600w" sizes="(max-width: 860px) 100vw, 56vw"><img src="live/bag.webp" alt="A koi in a tied, water-filled travel bag, floating in a blue bowl" width="1600" height="1000" loading="lazy" decoding="async"></picture>
  </div>
  <ol>
    <li ><b>15 minutes</b><h3>Float the bag</h3><p>Turn the lights off. Leave the bag sealed and floating until both temperatures match.</p></li>
    <li ><b>20 minutes</b><h3>Mix the water slowly</h3><p>Open the bag and add a cup of your own water every five minutes, four times.</p></li>
    <li ><b>1 minute</b><h3>Net the fish across</h3><p>Use a soft net. Don’t pour the bag water into your tank.</p></li>
  </ol>
  <p class="after">Don’t feed on the first day. From the next day, feed a little, twice a day.</p>
</section>

<section class="visit" id="visit">
  <div>
    <h2>Come and pick your own</h2>
    <p class="lead">Walk along the ponds and choose your fish from the water. The koi are fed at ${FEEDING_TIME}.</p>
  </div>
  <div>
    <table class="hours"><caption>Opening hours</caption><tbody>
      ${HOURS_ROWS.map((h) => `<tr data-days="${h.days.join()}"><th scope="row">${h.label}</th><td>${h.text}</td></tr>`).join('')}
    </tbody></table>
    ${contact ? `<dl>${contact}</dl>` : ''}
    ${CONTACT.maps ? `<a class="btn" href="${CONTACT.maps}" target="_blank" rel="noopener">Get directions</a>` : ''}
  </div>
</section>
</main>

<footer>
  <p class="mark">Midhula Farm Hut</p>
  <nav aria-label="Footer"><a href="#shop">Fish and prices</a><a href="#koi">Choosing a koi</a><a href="#care">Bringing fish home</a><a href="#visit">Visit</a></nav>
  <p class="credits">Photographs from Wikimedia Commons, cropped and colour corrected. ${CREDITS.map(([w, a, l, u]) => `${w}: ${a}, <a href="${u}" rel="license noopener">${l}</a>`).join('. ')}. The underwater scenes, all the fish in them, the travel bag and the pellets are 3D renders.</p>
</footer>
<a class="bar" href="#list" data-bar hidden></a>
`;
