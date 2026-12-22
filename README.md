# Midhula Farm Hut

Website for a freshwater fish farm and shop. Static HTML built with Vite, with live 3D fish and habitats made in Blender. Deployed to GitHub Pages.

    npm install
    npm run dev       # local server
    npm run build     # writes dist/, and lists the details still missing
    npm run preview   # serve the build

Pushing to `main` runs `.github/workflows/deploy.yml` and publishes `dist/`.
First time only: GitHub, Settings, Pages, Source: GitHub Actions.

## Before launch

Everything is in `src/data.js`:

- WhatsApp number, phone, email, address, map link. Anything left as `null` stays off the page. Once the WhatsApp number is set, "Copy my list" becomes "Send on WhatsApp".
- Real prices, then `PRICES_CONFIRMED = true`.
- Opening hours and feeding time.
- The full range of fish: add a line to `PRODUCTS`, and either a photo `public/img/<id>.webp` with `photo: true` on that line, or a cut-out `public/img/swim-<id>.webp`.

## Where things are

- `src/page.js`: the page, turned into plain HTML at build time
- `src/styles.css`: styles, inlined into the page at build time
- `src/main.js`: order list, opening hours
- `src/live/`: the live 3D (three.js), loaded only after the page has finished
  - `habitat.js`: the four places in the hero, who swims in each, and how
  - `../files.js`: starts the 3D downloads early; phones get the lighter `-s` skins and koi from `public/live`
  - `food.js`: the food a click or double tap drops, and the fish going for it (pellets made in Blender by `food.py`)
  - `shop.js`: the live fish in the shop and their swirl
  - `species.js`, `koi.js`: the fish themselves
- `public/live/`: Blender renders, fish models and skins. `hero-*` and `view-*` are stills of the live scenes, so remake them if a scene changes. Names ending in `-tall` are the phone versions

Visitors with reduced motion, data saver, 2G or very little memory get the still pictures and never download the 3D.

Photographs are from Wikimedia Commons; credits are in the footer and must stay there. The typeface is Anek Latin (SIL Open Font License).
