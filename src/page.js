// The whole page as plain HTML, written at build time. No framework reaches the browser.
import { CONTACT, KINDS, PRICE_NOTE, PRODUCTS, TANKS, inr } from './data.js';
import { credit, qty } from './bits.js';
import { AT, STOPS } from './stops.js';
import { CHANGED, PHOTOS, photoOf } from './photos.js';

// the photograph itself, for the page without the live shop; there it hangs in its frame
const wallShot = (id) => { const f = photoOf(id); return `<img class="framed" src="${f.small}" alt="${f.alt}" width="${f.w}" height="${f.h}" loading="lazy">`; };
// a price tag; in the live shop it hangs under its bowl or shelf (pin), otherwise the tags sit in a row
const tag = (p, pin, framed) => `
<li class="tag card" data-id="${p.id}" ${pin}>${framed ? wallShot(p.id) : ''}<h3><button type="button" ${framed ? 'data-photo' : 'data-more'}="${p.id}" aria-haspopup="dialog" aria-label="${p.name}, ${framed ? 'photo and details' : 'details'}">${p.name}</button></h3><p class="spec">${p.spec}</p><p class="price"><b>${inr(p.price)}</b> ${p.per}</p>${qty(p)}</li>`;
const fishes = PRODUCTS.filter((p) => !KINDS.some((g) => g.id === p.cat));
const PINS = { food: '4.04,1.492,-2.80', plants: '4.04,0.832,-4.64' }; // metres in the 3D shop: right, up, towards the pond
const still = (i, first) => { const set = first ? '' : 'data-', src = (k, t) => `<source ${k === 'tall' ? 'media="(max-aspect-ratio: 17/20)"' : ''} type="image/${t}" ${set}srcset="film/${k}/p${i}.${t}">`; return `<picture ${first ? 'class="show"' : ''}>${src('tall', 'avif')}${src('tall', 'webp')}${src('wide', 'avif')}${src('wide', 'webp')}<img ${first ? 'src="film/wide/p0.webp" fetchpriority="high"' : ''} alt="" width="2240" height="1302"></picture>`; };
const from = (...ids) => inr(Math.min(...PRODUCTS.filter((p) => ids.includes(p.id)).map((p) => p.price)));

const contact = [
  CONTACT.address && `<div><dt>Farm</dt><dd>${CONTACT.address}</dd></div>`,
  CONTACT.phone && `<div><dt>Phone</dt><dd><a href="tel:${CONTACT.phone.replace(/[^+\d]/g, '')}">${CONTACT.phone}</a></dd></div>`,
  CONTACT.email && `<div><dt>Email</dt><dd><a href="mailto:${CONTACT.email}">${CONTACT.email}</a></dd></div>`,
].filter(Boolean).join('');

export const render = () => `
<a class="skip" href="#fish">Skip to fish and prices</a>
<header class="top">
  <a class="mark" href="#top">Midhula Farm Hut</a>
  <button class="burger" type="button" data-menu aria-expanded="false" aria-controls="menu" aria-label="Menu"><span class="lines" aria-hidden="true"><i></i><i></i><i></i></span><span class="count" data-count></span></button>
  <nav id="menu" aria-label="Main">
    <a class="wide" href="#fish" data-for="${AT.fish}">Fish</a>
    <a class="wide" href="#photos" data-for="${AT.wall}">Photos</a>
    <a class="wide" href="#food" data-for="${AT.food}">Food and plants</a>
    <a class="wide" href="#care" data-for="${AT.care}">Care</a>
    <a class="wide" href="#visit" data-for="${AT.visit}">Visit</a>
    <a class="mine" href="#list" data-for="${AT.list}">Your list <span data-count></span></a>
  </nav>
</header>
<div class="stage" data-stage role="img" aria-label="A boy feeds the fish in the pond outside the Midhula Farm Hut shop. Scrolling walks from the pond along the path, through the shop and out again at dusk.">${Array.from({ length: STOPS }, (_, i) => still(i, !i)).join('')}</div>

<main>
<section class="stop" data-stop="${AT.pond}" id="top"><div class="hold">
  <div class="open">
    <h1>Freshwater fish, straight from the farm.</h1>
    <p class="sub">Koi and goldfish for ponds, guppies, bettas and tetras for tanks, and the plants and food they need.</p>
    <p class="btns"><a class="btn" href="#fish">See the fish</a><a class="btn pale" href="#visit">Plan a visit</a></p>
    <p class="any">Shop here any time, day or night.</p>
  </div>
  <p class="tap" aria-hidden="true">Tap anywhere</p>
  <div class="play">
    <p class="hint"><span class="mouse">Click the water to feed the fish.</span><span class="finger">Double tap the water to feed the fish.</span></p>
    <button type="button" data-rain aria-pressed="false">Rain</button><button type="button" data-sound aria-pressed="false">Sound</button>
  </div>
</div></section>

<section class="stop" data-stop="${AT.farm}" id="about"><div class="hold">
  <div class="farm sign">
    <h2>Midhula Farm Hut</h2>
    <p>We are a freshwater fish farm in Kerala, with a shop at the gate. We raise koi and goldfish for ponds, and guppies, bettas, tetras and other fish for home tanks.</p>
    <p>You will find the plants and food they need here too. Not sure which fish suits your pond or tank? Ask us, and we will help you choose.</p>
  </div>
</div></section>

<section class="stop" data-stop="${AT.front}" id="shop"><div class="hold">
  <div class="front sign">
    <h2>Come in, have a look</h2>
    <p>Fish, fish food and water plants, all with prices.</p>
    <ul class="ways">
      <li><a href="#fish">Pond fish</a> <span>from ${from('koi', 'comet')}</span></li>
      <li><a href="#fish">Aquarium fish</a> <span>from ${from('oranda', 'betta', 'guppy', 'cardinal')}</span></li>
      <li><a href="#food">Food and plants</a> <span>from ${from('food', 'plants')}</span></li>
    </ul>
  </div>
</div></section>

<section class="stop" data-stop="${AT.fish}" id="fish"><div class="hold">
  <h2 class="sr">Fish</h2>
  <ul class="tags">${fishes.map((p, i) => tag(p, `data-pin="bowl" data-i="${i}"`)).join('')}</ul>
  <div class="sign low">
    <label class="tank">My tank or pond<select data-tank>${TANKS.map(([v, t]) => `<option value="${v}">${t}</option>`).join('')}</select></label>
    <p class="fits" role="status" data-fits>Tap a name for the photo, size and care.</p>
    <form class="ask" data-ask>
      <label for="ask-name">Looking for another fish?</label>
      <div><input id="ask-name" name="fish" maxlength="80" autocomplete="off" placeholder="Angelfish, 4"><button class="add" type="submit">Add</button></div>
    </form>
  </div>
</div></section>

<section class="stop" data-stop="${AT.wall}" id="photos" aria-labelledby="photos-h"><div class="hold">
  <h2 class="sr" id="photos-h">Photos, with prices</h2>
  <ul class="tags">${PRODUCTS.map((p, i) => tag(p, `data-pin="${(2.76 + (i % 4 - 1.5) * 0.62).toFixed(2)},${(1.945 - 0.69 * ((i / 4) | 0)).toFixed(3)},-6.36"`, true)).join('')}</ul>
</div></section>

<section class="stop" data-stop="${AT.food}" id="food"><div class="hold">
  <ul class="tags">${PRODUCTS.filter((p) => PINS[p.id]).map((p) => tag(p, `data-pin="${PINS[p.id]}"`)).join('')}</ul>
  <div class="sign low"><h2>Food and plants</h2><p>${PRICE_NOTE}</p></div>
</div></section>

<section class="stop flow" data-stop="${AT.list}" id="list" aria-labelledby="bill-h"><div class="hold">
  <div class="sign bill">
    <h2 id="bill-h">Your list</h2>
    <p class="bill-empty" data-empty>Nothing here yet. Add fish, then ${CONTACT.whatsapp ? 'send us the list' : 'bring the list to the farm'} and we’ll confirm what’s in stock.</p>
    <p class="btns" data-empty><a class="btn" href="#fish">See the fish</a></p>
    <table data-bill hidden>
      <thead><tr><th scope="col">Item</th><th scope="col">Qty</th><th scope="col">Amount</th></tr></thead>
      <tbody></tbody>
      <tfoot><tr><th scope="row" colspan="2">Total</th><td data-total></td></tr></tfoot>
    </table>
    <form data-form novalidate hidden>
      <label>Your name<input name="name" autocomplete="name"></label>
      <label>Anything we should know?<textarea name="note" rows="2" placeholder="Pond or tank size, what you keep now"></textarea></label>
      <details><summary>Read the message first</summary><pre data-msg></pre></details>
      ${CONTACT.whatsapp
        ? '<a class="btn" data-send target="_blank" rel="noopener" href="#list">Send on WhatsApp</a>'
        : '<div class="btns"><button class="btn" type="button" data-copy>Copy my list</button><button class="lnk" type="button" data-share hidden>Share it</button></div><p class="small">You can’t send the list from this page yet. Copy it and bring it to the farm.</p>'}
      <p class="small" role="status" data-status></p>
    </form>
  </div>
</div></section>

<section class="stop" data-stop="${AT.care}" id="care"><div class="hold">
  <div class="sign care">
    <h2>The first hour at home</h2>
    <ol>
      <li><b>15 min</b><div><h3>Float the bag</h3><p>Lights off, bag sealed, until both temperatures match.</p></div></li>
      <li><b>20 min</b><div><h3>Mix the water slowly</h3><p>Open the bag and add a cup of your own water every five minutes, four times.</p></div></li>
      <li><b>1 min</b><div><h3>Net the fish across</h3><p>Use a soft net. Don’t pour the bag water into your tank.</p></div></li>
    </ol>
    <p class="small">Don’t feed on the first day. From the next day, feed a little, twice a day.</p>
  </div>
</div></section>

<section class="stop" data-stop="${AT.visit}" id="visit"><div class="hold">
  <div class="sign visit">
    <h2>Come and pick your own</h2>
    <p>Choose your fish from the water.</p>
    <dl>
      <div><dt>Shopping</dt><dd>Here, any time, day or night</dd></div>
      <div><dt>Paying</dt><dd>After the farm has confirmed stock, size and price</dd></div>
      <div><dt>Collecting</dt><dd>At the farm${contact ? '. Please contact us before you come' : ''}</dd></div>
      ${contact}
    </dl>
    ${CONTACT.maps ? `<a class="btn" href="${CONTACT.maps}" target="_blank" rel="noopener">Get directions</a>` : '<a class="btn" href="#fish">See the fish</a>'}
  </div>
</div></section>

<section class="rest" id="good-to-know" aria-labelledby="gk"><div>
  <h2 id="gk">Before you buy</h2>
  <div class="qa">
    <details open><summary>How many fish should I start with?</summary><p>Fewer than you want. A new tank takes four to six weeks to settle, so begin with two or three small fish and add more once the water stays clear.</p></details>
    <details><summary>Can I use tap water?</summary><p>Yes, after a day in an open bucket or with a water conditioner. Municipal water carries chlorine, which burns gills. Well water has none, but can be acidic, so test it once.</p></details>
    <details><summary>Can koi and goldfish share a pond?</summary><p>Koi and comets can. Orandas and other round goldfish are too slow and do better in a tank of their own.</p></details>
    <details><summary>What changes in the monsoon?</summary><p>Heavy rain cools the pond and can flood it. Give the overflow a mesh, feed less on cold wet days, and keep roof water out of the pond.</p></details>
    <details><summary>How often do I change the water?</summary><p>A quarter of the tank every week. Never all of it at once: the bacteria that keep the water safe live in the filter and the gravel.</p></details>
  </div>
</div></section>
</main>
<p class="sr" role="status" data-said></p>
<dialog class="sheet" data-sheet aria-labelledby="sheet-h"></dialog>

<footer>
  <p class="mark">Midhula Farm Hut</p>
  <nav aria-label="Footer"><a href="#fish">Fish</a><a href="#photos">Photos</a><a href="#food">Food and plants</a><a href="#care">Bringing fish home</a><a href="#visit">Visit</a></nav>
  <div class="credits">
    <p>The pond, the shop and the fish you walk past are 3D models. The framed photographs are real. They come from Wikimedia Commons and were not taken at this farm.</p>
    <details><summary>Photo credits</summary><p>All photographs: ${CHANGED}.</p><ul>${PHOTOS.map((f) => credit(f, '')).map((c) => `<li>${c}</li>`).join('')}</ul></details>
  </div>
</footer>
<a class="bar" href="#list" data-bar hidden></a>
`;
