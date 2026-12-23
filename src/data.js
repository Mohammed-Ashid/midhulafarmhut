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
export const PRICE_NOTE = PRICES_CONFIRMED
  ? 'Prices are for collection at the farm. Stock and sizes vary by batch.'
  : 'Guide prices. The farm confirms stock, size and price before you pay.';

// Everything that is not a fish stands on the shelves along the right wall.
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

// General keeping advice, shown when a name is tapped. sold: what you get for the price; litres: the smallest home that suits the fish; pond: true for pond fish.
export const CARE = {
  koi: { sold: 'One fish, 10 to 12 cm', litres: 4000, pond: true, home: 'A pond of 4,000 litres or more', grows: 'Up to 60 cm', water: '15 to 28 °C', eats: 'Floating pellets, twice a day', company: 'Other koi, comet goldfish', note: 'Koi outgrow every tank. Give them depth and shade; a metre of water stays cool through April and May.' },
  comet: { sold: 'One fish, 8 to 10 cm', litres: 700, pond: true, home: 'A pond, or a tank of 700 litres', grows: 'Up to 30 cm', water: '10 to 26 °C', eats: 'Floating pellets, twice a day', company: 'Koi, other single-tailed goldfish', note: 'Comets are quick and hardy, and need room to swim. They are the easiest fish for a first pond.' },
  oranda: { sold: 'One fish, 7 to 8 cm', litres: 100, home: 'A tank of 100 litres or more', grows: 'Up to 20 cm', water: '18 to 26 °C', eats: 'Sinking pellets, little and often', company: 'Other fancy goldfish', note: 'Orandas swim slowly and lose out to faster fish at feeding time. Keep the tank free of sharp stones.' },
  betta: { sold: 'One male', litres: 20, home: 'A covered tank of 20 litres', grows: 'About 6 cm', water: '24 to 28 °C', eats: 'Small floating granules', company: 'Lives alone', note: 'Two males will fight. Bettas breathe at the surface, so leave a gap of air under the lid.' },
  guppy: { sold: 'A pair, male and female', litres: 40, home: 'A tank of 40 litres or more', grows: '3 to 6 cm', water: '22 to 28 °C', eats: 'Crushed flakes', company: 'Tetras and other small, calm fish', note: 'A pair soon becomes a family. Floating plants give the young somewhere to hide.' },
  cardinal: { sold: 'A group of 10', litres: 60, home: 'A planted tank of 60 litres or more', grows: 'About 4 cm', water: '23 to 28 °C', eats: 'Fine flakes', company: 'Guppies and other small, calm fish', note: 'Keep ten or more together. They want soft water and a tank that has been running for some weeks.' },
};
// The same for the things on the shelf: any rows you like.
export const SHELF = {
  plants: { note: 'A stem plant that grows in most tanks, also without extra plant food. It gives small fish and their young some cover.', rows: [['Sold as', 'One bunch of stems'], ['Planting', 'Strip the lowest leaves and push the stems 3 cm into the gravel, a little apart'], ['Light', 'Medium. In low light it grows slowly and thin'], ['Water', '20 to 28 °C'], ['Trimming', 'Cut the tops when they reach the surface and plant them again'], ['Fish', 'Fine with small fish. Goldfish and koi nibble it']] },
  food: { note: 'Floating pellets for koi and comet goldfish. The fish come up to eat, so you can see that all of them are feeding.', rows: [['Sold as', 'A bag of 1 kg'], ['How much', 'What they finish in about three minutes, twice a day'], ['Cold, wet days', 'Feed less'], ['Not for', 'Bettas, guppies and tetras: the pellets are too big. Orandas do better on sinking food'], ['Keeping it', 'Closed, dry and out of the sun']] },
};
export const TANKS = [[0, 'Any size'], [20, '20 litres'], [40, '40 litres'], [60, '60 litres'], [100, '100 litres'], [200, '200 litres'], [1000, 'Small pond'], [5000, 'Large pond']];

// ---------------------------------------------------------------------------

export const inr = (n) => '₹' + n.toLocaleString('en-IN');

export function missing() {
  const m = Object.entries(CONTACT).filter(([, v]) => !v).map(([k]) => `CONTACT.${k}`);
  if (!PRICES_CONFIRMED) m.push('PRICES_CONFIRMED (prices are still samples)');
  return m;
}
