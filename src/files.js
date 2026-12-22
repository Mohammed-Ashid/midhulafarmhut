// Downloads for the live 3D. Asking for a file twice gives the same download,
// so main.js can start them all at once while the 3D code itself is still on its way.
const got = {};
export const file = (n) => (got[n] ??= fetch(new URL(`live/${n}`, document.baseURI))
  .then((r) => { if (!r.ok) throw new Error(`${n}: ${r.status}`); return r.blob(); })
  .catch((e) => { got[n] = undefined; throw e; }));

/** phones draw the fish small, so they use the lighter models and skins (-s) */
export const PHONE = matchMedia('(max-width: 599px)').matches;
export const skinFile = (n, full = !PHONE, type = 'webp') => `${n}${full ? '' : '-s'}.${type}`;

/** everything the opening view needs; keep in step with CAST.bank in live/habitat.js */
export function first() {
  const place = PHONE ? 'bank-tall' : 'bank';
  const files = [skinFile('koi', undefined, 'glb'), 'comet.glb', 'guppy.glb', ...['back', 'front', 'depth'].map((p) => `${place}-${p}.webp`),
    ...['kohaku', 'ogon', 'normal', 'fin_orange', 'fin_white', 'comet', 'comet_n', 'sarasa', 'guppy', 'guppy_n'].map((n) => skinFile(n))];
  files.forEach((n) => file(n).catch(() => {}));
}
