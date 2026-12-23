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
- The other fish on the shelf: `PRODUCTS` (price, size) and `CARE` (tank size, water, food). The shelf holds six bowls; anything else goes through "Looking for another fish?".

## How it works

The page is a walk with nine stops (`src/stops.js`): the pond, the farm, the shop front, the fish shelf, the photo wall, food and plants, the counter (your list), the packing bench, and the shop at dusk. The place was modelled and rendered in Blender. Every rendered picture comes with a small depth picture, and the page uses the two nearest ones to work out the exact view of the moment, so the camera really moves as you scroll. Fish, food, ripples, wind and rain are drawn live on top.

- `src/page.js`: the page, turned into plain HTML at build time
- `src/styles.css`: styles, inlined into the page at build time
- `src/main.js`: list, tank matching, fish-care panel, rain and sound buttons
- `src/sound.js`: the pond sound, made in the browser, off until asked for
- `src/live/`: the live layer (three.js), loaded after the first picture
  - `film.js`: which picture belongs to which place, downloads, the camera
  - `warp.js`: the view between two pictures, from their depth
  - `index.js`: scrolling, pointer, water, wind and rain
  - `pond.js`, `bowls.js`, `food.js`: the fish in the pond and in the bowls, and feeding (a click, or a double tap on phones)
  - `species.js`, `koi.js`, `swim.js`: the fish themselves
  - `path.json`: the camera path, written by Blender
- `src/gallery.js`, `src/photos.js`, `public/photos`: the photo wall (photos with prices), with the credit and licence of every photo
- `public/film/wide`, `public/film/tall`: the pictures, for wide windows and for upright phones. `p0`-`p8` are the stops, `f000`-`f309` the walk, `gp0`-`gp8` and `g000`-`g309` their depth

Visitors with reduced motion, data saver, 2G or very little memory get the nine still pictures and never download the live layer.

The Blender files are not in this repository. The place is built by `kerala.py`, the camera by `kerala_path.py`, the pictures by `kerala_render.py`. If the camera path changes, every picture has to be rendered again.

Models and textures of plants, stones and baskets are from Poly Haven (CC0). The typeface is Anek Latin (SIL Open Font License).
