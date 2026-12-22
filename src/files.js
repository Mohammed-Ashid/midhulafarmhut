// Downloads for the live 3D. Asking for a file twice gives the same download,
// so main.js can start them all at once while the 3D code itself is still on its way.
const got = {};
export const file = (n) => (got[n] ??= fetch(new URL(`live/${n}`, document.baseURI))
  .then((r) => { if (!r.ok) throw new Error(`${n}: ${r.status}`); return r.blob(); })
  .catch((e) => { got[n] = undefined; throw e; }));

export const PHONE = matchMedia('(max-width: 599px)').matches;
/** the lighter models and skins (-s) are plenty at the size the fish are drawn, except on very large screens */
const LARGE = innerWidth * Math.min(devicePixelRatio || 1, 1.5) > 2600;
export const skinFile = (n, full = LARGE, type = 'webp') => `${n}${full ? '' : '-s'}.${type}`;

/** the pond pictures come as AVIF where the browser has just shown that it reads it, WebP otherwise */
export const backFile = (place) => `${place}-back.${/\.avif/.test(document.querySelector('[data-slot=hero] img')?.currentSrc) ? 'avif' : 'webp'}`;

/** everything the opening view needs; keep in step with CAST.bank in live/habitat.js */
export function first() {
  const place = PHONE ? 'bank-tall' : 'bank';
  const files = [skinFile('koi', undefined, 'glb'), 'comet.glb', 'guppy.glb', backFile(place), `${place}-front.webp`, `${place}-depth.webp`,
    ...['kohaku', 'ogon', 'normal', 'fin_orange', 'fin_white', 'comet', 'comet_n', 'sarasa', 'guppy', 'guppy_n'].map((n) => skinFile(n))];
  files.forEach((n) => file(n).catch(() => {}));
}
