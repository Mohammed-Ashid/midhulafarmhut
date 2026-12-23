// Real photographs from Wikimedia Commons, free to use also for business. They show the kinds sold here; they were NOT taken at this farm.
// Every one was cropped a little and matched in tone. The names of the photographers must stay visible on the page.
const LIST = [
  { id: 'koi', name: 'Koi', alt: 'Koi in red, white and black, seen from above in dark water', w: 1600, h: 1067, author: 'Tony Webster', license: 'CC BY 2.0', licenseUrl: 'https://creativecommons.org/licenses/by/2.0/', page: 'https://commons.wikimedia.org/wiki/File:Koi_Pond_-_Portland_Japanese_Garden_(18206438211).jpg' },
  { id: 'comet', name: 'Comet goldfish', alt: 'Orange goldfish with a long, single, deeply forked tail, from the side', w: 1600, h: 1032, author: 'James St. John', license: 'CC BY 2.0', licenseUrl: 'https://creativecommons.org/licenses/by/2.0/', page: 'https://commons.wikimedia.org/wiki/File:Carassius_auratus_auratus_(goldfish)_1.jpg' },
  { id: 'oranda', name: 'Red cap oranda', alt: 'Two white orandas with red caps and long, thin fins', w: 1336, h: 668, author: 'Rodsan18', license: 'CC BY 2.5', licenseUrl: 'https://creativecommons.org/licenses/by/2.5/', page: 'https://commons.wikimedia.org/wiki/File:RedCapOrandasPairRodsan18a.jpg' },
  { id: 'betta', name: 'Halfmoon betta', alt: 'Orange male halfmoon betta with its tail spread wide', w: 1600, h: 1143, author: 'Daniella Vereeken', license: 'CC BY 2.0', licenseUrl: 'https://creativecommons.org/licenses/by/2.0/', page: 'https://commons.wikimedia.org/wiki/File:HM_Orange_M_Sarawut.jpg' },
  { id: 'guppy', name: 'Fancy guppy', alt: 'Male guppy with a blue and green patterned body and a lace tail, among water plants', w: 1555, h: 1036, author: '5snake5', license: 'CC0', licenseUrl: 'https://creativecommons.org/publicdomain/zero/1.0/', page: 'https://commons.wikimedia.org/wiki/File:Poecilia_reticulata_-_Guppy,_male,_cobra-green_morph.jpg' },
  { id: 'cardinal', name: 'Cardinal tetra', alt: 'Two cardinal tetras with a bright blue stripe over red', w: 1600, h: 1067, author: 'Henrique Pinto', license: 'CC BY 2.0', licenseUrl: 'https://creativecommons.org/licenses/by/2.0/', page: 'https://commons.wikimedia.org/wiki/File:Waking_up.jpg' },
  { id: 'plants', name: 'Bacopa', alt: 'Bacopa with thick green leaves and small white flowers', w: 1600, h: 1333, author: 'Forest & Kim Starr', license: 'CC BY 3.0', licenseUrl: 'https://creativecommons.org/licenses/by/3.0/', page: 'https://commons.wikimedia.org/wiki/File:Starr_070815-8055_Bacopa_monnieri.jpg' },
  { id: 'food', name: 'Koi at feeding time', alt: 'Red and white koi with its mouth open at the surface', w: 1597, h: 1278, author: 'Seattle Parks', license: 'CC BY 2.0', licenseUrl: 'https://creativecommons.org/licenses/by/2.0/', page: 'https://commons.wikimedia.org/wiki/File:2014_Seattle_Japanese_Garden_Maple_Viewing_Festival_(15527462806).jpg' },
];
export const CHANGED = 'cropped, tone adjusted';
/** id: the product it belongs to. src: 1600 px, small: 700 px; the same names end in .avif too. */
export const PHOTOS = LIST.map((f) => ({ ...f, src: `photos/${f.id}.webp`, small: `photos/${f.id}-s.webp` }));
export const photoOf = (id) => PHOTOS.find((f) => f.id === id);
/** A <picture> that loads the right size. sizes: how wide it is shown, as in the sizes attribute. */
export const picture = (f, sizes = '100vw', more = '') => {
  const k = Math.min(1, 700 / Math.max(f.w, f.h)), set = (e) => `photos/${f.id}-s.${e} ${Math.round(f.w * k)}w, photos/${f.id}.${e} ${f.w}w`;
  return `<picture><source type="image/avif" srcset="${set('avif')}" sizes="${sizes}"><img src="${f.small}" srcset="${set('webp')}" sizes="${sizes}" alt="${f.alt}" width="${f.w}" height="${f.h}" ${more}></picture>`;
};
