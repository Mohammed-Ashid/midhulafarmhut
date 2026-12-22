// ---------------------------------------------------------------------------
// Everything the farm may want to edit lives here.
// Anything set to null is left off the page until you fill it in.
// `npm run build` prints a list of what is still missing.
// ---------------------------------------------------------------------------

export const CONTACT = {
  whatsapp: null, // country code + number, digits only, e.g. '919800000000'
  phone: null, // e.g. '+91 98000 00000'
  email: null, // e.g. 'hello@midhulafarmhut.com'
  address: null, // e.g. 'Road, Town, PIN'
  maps: null, // Google Maps link to the farm gate
};

// Set to true once the prices below are the real ones.
export const PRICES_CONFIRMED = false;

// [open, close] in minutes after midnight, by weekday (0 = Sunday). null = closed.
export const HOURS = { 0: [450, 1140], 1: null, 2: [480, 1110], 3: [480, 1110], 4: [480, 1110], 5: [480, 1110], 6: [450, 1140] };
export const HOURS_ROWS = [
  { label: 'Monday', days: [1], text: 'Closed' },
  { label: 'Tuesday to Friday', days: [2, 3, 4, 5], text: '8:00 am to 6:30 pm' },
  { label: 'Saturday and Sunday', days: [6, 0], text: '7:30 am to 7:00 pm' },
];
export const FEEDING_TIME = '4:30 pm';

// The places shown at the top of the page. The first one is the opening view.
export const SCENES = [
  { id: 'bank', label: 'From the bank', alt: 'Koi, goldfish and guppies seen from the bank, looking down through clear water' },
  { id: 'planted', label: 'Among plants', alt: 'Goldfish, guppies and a few cardinal tetras among water plants and a sunken root' },
  { id: 'pond', label: 'In the pond', alt: 'Koi and comet goldfish swimming in an open pond, seen from under the water' },
  { id: 'betta', label: 'Betta', alt: 'A blue and red halfmoon betta on its own beside water plants' },
];

// Everything that is not a fish gets its own section below the fish.
export const KINDS = [
  { id: 'food', label: 'Fish food' },
  { id: 'plants', label: 'Water plants' },
];

// cat: 'pond' or 'aquarium' for fish, or one of the KINDS above.
// per: what one unit is, shown after the price. one / many: used in the order list.
export const PRODUCTS = [
  { id: 'koi', cat: 'pond', name: 'Koi, mixed', spec: 'Pond fish, 10 to 12 cm', price: 650, per: 'each', one: 'fish', many: 'fish', alt: 'Koi of several colours in a pond, seen from above' },
  { id: 'comet', cat: 'pond', name: 'Comet goldfish', spec: 'Pond fish, 8 to 10 cm', price: 120, per: 'each', one: 'fish', many: 'fish', alt: 'Orange comet goldfish, side view' },
  { id: 'oranda', cat: 'aquarium', name: 'Red cap oranda', spec: 'Aquarium fish, 7 to 8 cm', price: 450, per: 'each', one: 'fish', many: 'fish', alt: 'White oranda goldfish with a red cap' },
  { id: 'betta', cat: 'aquarium', name: 'Halfmoon betta', spec: 'Male, one to a tank', price: 350, per: 'each', one: 'fish', many: 'fish', alt: 'Blue and red halfmoon betta with fins spread' },
  { id: 'guppy', cat: 'aquarium', name: 'Fancy guppy', spec: 'Male and female', price: 150, per: 'a pair', one: 'pair', many: 'pairs', alt: 'Two fancy guppies' },
  { id: 'cardinal', cat: 'aquarium', name: 'Cardinal tetra', spec: 'Needs soft water', price: 600, per: 'for 10', one: 'group of 10', many: 'groups of 10', alt: 'Cardinal tetra with a blue and red stripe' },
  { id: 'plants', cat: 'plants', name: 'Bacopa', spec: 'Easy to grow', price: 120, per: 'a bunch', one: 'bunch', many: 'bunches', alt: 'Green bacopa leaves' },
  { id: 'food', cat: 'food', name: 'Koi and goldfish pellets', spec: 'Floating', price: 380, per: 'for 1 kg', one: 'bag (1 kg)', many: 'bags (1 kg each)', alt: 'Brown floating pellets in a steel bowl' },
];

export const CREDITS = [
  ['Bacopa', 'Izabela1958', 'CC BY-SA 4.0', 'https://creativecommons.org/licenses/by-sa/4.0/'],
];

// ---------------------------------------------------------------------------

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const clock = (m) => {
  const h = Math.floor(m / 60), mm = m % 60;
  return `${((h + 11) % 12) + 1}${mm ? ':' + String(mm).padStart(2, '0') : ''} ${h < 12 ? 'am' : 'pm'}`;
};

/** Open or closed right now, on the farm's clock (India), wherever the visitor is. */
export function openStatus(now = new Date()) {
  const ist = new Date(now.getTime() + 330 * 60000);
  const day = ist.getUTCDay();
  const mins = ist.getUTCHours() * 60 + ist.getUTCMinutes();
  const today = HOURS[day];
  if (today && mins >= today[0] && mins < today[1]) return { day, text: `Open today until ${clock(today[1])}.` };
  if (today && mins < today[0]) return { day, text: `Open today from ${clock(today[0])}.` };
  let d = (day + 1) % 7, n = 1;
  while (!HOURS[d] && n < 7) { d = (d + 1) % 7; n++; }
  return { day, text: `Closed now. Open ${n === 1 ? 'tomorrow' : 'on ' + DAYS[d]} from ${clock(HOURS[d][0])}.` };
}

export const inr = (n) => '₹' + n.toLocaleString('en-IN');

export function missing() {
  const m = Object.entries(CONTACT).filter(([, v]) => !v).map(([k]) => `CONTACT.${k}`);
  if (!PRICES_CONFIRMED) m.push('PRICES_CONFIRMED (prices are still samples)');
  return m;
}
