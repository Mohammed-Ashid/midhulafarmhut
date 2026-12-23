// Downloads for the live scene. Asking for a file twice gives the same download.
// What the first moment needs goes ahead: everything else waits for it, and the pictures of the walk give way to the rest.
const got = {}; let gate = null;
const get = (n) => fetch(new URL(n.includes('/') ? n : `live/${n}`, document.baseURI), { priority: /\/f\d+\./.test(n) ? 'low' : 'auto' });
export const file = (n) => (got[n] ??= (gate ? gate.then(() => get(n)) : get(n))
  .then((r) => { if (!r.ok) throw new Error(`${n}: ${r.status}`); return r.blob(); })
  .catch((e) => { got[n] = undefined; throw e; }));
export const forget = (n) => { got[n] = undefined; };

export const PHONE = matchMedia('(max-width: 699px)').matches || matchMedia('(pointer: coarse)').matches;
export const skinFile = (n, full, type = 'webp') => `${n}${full ? '' : '-s'}.${type}`;
/** the film was rendered twice: once for wide windows, once for upright phones (keep in step with page.js and styles.css) */
export const TALL = '(max-aspect-ratio: 17/20)';
export const cut = () => (matchMedia(TALL).matches ? 'tall' : 'wide');
/** AVIF where the browser has just shown that it reads it, WebP otherwise */
export const ext = () => (/\.webp/.test(document.querySelector('.stage img')?.currentSrc) ? 'webp' : 'avif');

const FISH = ['comet.glb', ...['comet', 'comet_n', 'sarasa'].map((n) => skinFile(n))];
export function first() { gate = Promise.all([...['d0.webp', 'gp0.webp', 'under0.webp', 'sky0.webp', 'kid0.webp', 'lut.webp', `b0.${ext()}`].map((n) => `film/${cut()}/${n}`), ...FISH].map((n) => file(n).catch(() => {}))).then(() => { gate = null; }); }
