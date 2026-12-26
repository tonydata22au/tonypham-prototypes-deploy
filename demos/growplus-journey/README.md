# GrowPLUS+ batch journey: a 3D demo

This is an interactive 3D demo of one simulated batch of GrowPLUS+, a Nutifood milk drink. It follows batch **NTF-2026-889** from its ingredients to a shopper's phone. A viewer picks a machine or a vehicle, reads its recorded event, and follows the same carton to the phone. All batch data is simulated. To see it now, open https://demo-growplus-journey.tonypham-demos.pages.dev. To run it yourself, start with "How do I run it?".

The demo also shows Nutifood's NutiMilk fresh-milk farm, where AI could help at each step, and the steps most likely to fail. It ends with a way to apply the same method to your own product.

A mock product cloud saves the batch's events and serves them back. It is a small Cloudflare Pages Function, and it works fully only on your computer. The public copy has no storage for it, so that copy uses the built-in records. It changes only when someone publishes, so it can be older than this folder.

**Reader:** a presenter or developer who wants to run the demo, present it, or change its scene or data.

## How do I run it?

You need Node.js 22 or newer and Google Chrome (for the browser tests).

```sh
cd demos/growplus-journey   # from the top folder of the repo
npm install
npm run build
npm run preview        # open http://localhost:4321/
```

If the build says "Unable to resolve @typescript/…", run `npm install` again. npm sometimes skips that package without an error.

For live editing, run `npm run dev` and open <http://localhost:5173/>.

These two servers have no product cloud, so the demo uses its built-in records. The **Records saved** card then says **Built-in records**. To run it with the product cloud (the local Pages Function), use:

```sh
npm run build
npm run cloud          # wrangler pages dev: open http://localhost:8788/
```

The card then says **Cloud: saved**. Saved events stay in `.wrangler/state` between restarts, so a reload continues where the batch left off. Press **Replay journey** to play it again from the start; the cloud keeps one copy of each event. Delete `.wrangler/state` to empty the cloud.

## How do I present it?

The page opens on the stage where the batch is, seen from a low angle, and the camera moves on with the batch. On a fresh start, that is the factory. The 3D scene fills the window, and white panels float at its edges:

| Part | Where | What it does |
|---|---|---|
| Header | Top | Search, a list of the five stages (on wide windows), **Simulated batch data** with the story time, **EN** and **VI**, and **▶ Watch the journey** |
| Number cards | Top left | Records saved, checks passed, and where the batch is now. Click the third card to go there |
| Dock | Left edge | Seven icons, from top to bottom: **Overview**, **Checkpoints**, **Vehicles**, **Checks**, **Recall trace**, **AI ideas** and **Learn**. Point at an icon to see its name |
| Batch tracker | Bottom left | The five stages, then **Pause**, **1×**, **2×**, **Next event** and **↺** (Replay journey). The red dot marks the stage where the batch is now |
| Table | Bottom right | The vehicles at work now, and the records saved so far |
| Camera buttons | Right | **+**, the four shots (camera distances) by name, and **−** |
| Side panel | Right, when you pick something | The vehicle or checkpoint you picked. A checkpoint is one of 13 machines or places with a round marker. **More details** opens its whole panel |
| Mini-map | Above the tracker | The whole landscape. The dark outline is the part in view |

A phone or a small window has no room for all of this. There, a menu replaces the dock, search is an icon, and the side panel opens from the bottom. **AI ideas** in that menu also opens the list of checkpoints, so you can pick one.

Step 1 takes about four minutes. For a shorter demo, close the walkthrough with **✕** and start at step 2.

1. Open the page. On a first visit, a walkthrough with captions plays, like an explainer film. **▶ Watch the journey** plays it again.
   - **What happens:** the camera rides through six steps, from Nutifood's NutiMilk farm and the ingredients arriving to the shopper's scan. People and machines act out each step. A forklift unloads the powder truck and racks the batch's pallet. The truck backs into the depot dock, and the case rides a conveyor. A loader puts it in the van, and the store clerk scans it and stocks the shelf.
   - **What you read:** a caption explains each moment in short sentences. It names the technology at work, such as a sensor, the product cloud or an RFID tag (a label read by radio). On a tablet or computer, the caption sits in a bubble beside the part it explains, and a green line joins the two. On a phone, the caption stays a card at the bottom. When a record is saved, a blue line rises from the machine to a cloud.
   - **How you control it:** pause it, step one caption at a time with ‹ and ›, or jump to a step with its icon. **Escape** pauses it, and **✕** closes it. At the end, **Explore it yourself** closes it too, so you can move around the scene.
2. Click **Farm** in the batch tracker, then the green marker on the milk silo. The marker is there from the start, because the farm records exist before the journey begins. The side panel opens, and the camera moves to a **Medium wide** shot of the silo. The panel shows the milk temperature, 4 °C.
3. Click **+** in the camera buttons for the **Close-up**: labels name the cooling jacket, the sensor, the outlet valve and the tanker hose. Click **−** to step back, shot by shot, to the whole journey.
4. Click **↺** to start the batch again, then **Pause**. Click **Next event** ten times, until the third number card says **Delivery van**. Each click records one event.
5. Press **/**, type "delivery van" and pick the result marked **Vehicle**. Corner marks frame the van, and its sides turn see-through, so the case inside shows. The panel says what the van carries, where it goes and which record proves the trip.
6. Click **Next event** until it greys out: the store receives the case, and the shopper scans the carton. Click **Checkpoints** in the dock and pick **Shopper’s phone**. Click **More details** and open the **Phone view** tab. It shows the same carton, its journey and the scan result.
7. Click **Recall trace** in the dock. A yellow line shows the path the batch took, and the checkpoints that hold its records light up. The panel lists each link from ingredient lots to the scanned carton. One link, Factory → Depot, says **Gap** on purpose: no event records that truck trip. Scroll down for the cases to stop. Click **Exit trace** (or press **Escape**) to return to where you were.

**Search** finds a stage, a checkpoint or a vehicle by its English or Vietnamese name, with or without accents. It finds an ID, such as `CASE-889-0175`, once the record that holds it is saved.

**Vehicles** and **Checks** in the dock open full pages. The first lists the seven vehicles and says which ones carry this batch. The second lists every check, with its rule, its measured value and its result. **Close** or **Escape** takes you back to the scene.

Press **EN** or **VI** to switch between English and Vietnamese. English is the default. The page remembers your choice, and `?lang=vi` in the address opens it in Vietnamese. The 3D signs and the phone screen switch too. Raw data records (IDs and the JSON view) stay as recorded.

The camera always stops at one of four shots: **All** (the whole journey, seen from above), **Wide** (one stage), **Medium wide** (one machine and its surroundings) and **Close-up** (its named parts). The last three look from a low angle. With a vehicle picked, those three shots show it from far, nearer and close, and the camera follows it while it drives.

In the **Wide** shot, the camera follows the batch from stage to stage. Once you pick another stage or drag the scene, the camera stays where you put it. Click the third number card to see the batch again.

The factory, its warehouse, the depot and the store are closed buildings. Each one opens while the batch is inside. It also opens at any other time if you pick a machine or forklift in it.

| To | Do this |
|---|---|
| Zoom one shot at a time | Scroll, pinch, or click **+** and **−** |
| Return to the whole journey and close the side panel | Click **Overview** in the dock |
| Start the batch again | Click **↺** |
| Close the top item and return the keyboard to where it was | Press **Escape** |
| See the 2D map that replaces the scene when a browser cannot draw 3D | Add `?webgl=fail` to the address |

## What can I learn from it?

- **AI ideas:** press **AI ideas** in the dock. Every checkpoint gets a spark badge and an **AI ideas** tab: what AI does there, the data it needs, the numbers to track, how proven it is, and a first step.
- **Apply it to your product:** every checkpoint's Overview ends with three questions: what to record, which ID links the records, and which check to run.
- **Learn:** press **Learn** in the dock. It has a printable checklist for your own product, and the three most vulnerable links with their evidence. It also shows how one job fits this chain: a data analyst who plans demand and materials at Avery Dennison.

## What is real and what is simulated?

| Item | Status |
|---|---|
| Product name, 180 mL format, 8-month shelf life; per 180 mL carton: 162 kcal, 5.9 g protein, 7.0 g fat, 13.5 g sugars, 205 mg calcium | From [Nutifood’s product page](https://nutifood.com.vn/gia-sua-growplus-do-pha-san-397) |
| Brand revenue ranking (brand family, periods up to Dec 2023, excluding MM Mega Market) | From [Nutifood’s announcement](https://nutifood.com.vn/nutifood-growplus-tu-hao-la-nhan-hieu-dung-dau-doanh-thu-sua-bot-tre-em-58) |
| NutiMilk farm facts (over 7,000 cows, about 25 L per cow per day, 40 daily nutrition measures), Nutifood's six Vietnamese factories, GrowPLUS+ being made from milk powder | From [Nutifood's farm-to-product page](https://nutifood.com.vn/goodness-from-farm-to-glass) and the product page |
| Risks: about 60% of powdered-milk raw material imported; raw-material prices up 60–70% in early 2022 | Press sources linked inside the Learn panel |
| Factory site, depot, store, line layout, lots, sensor values, IDs, dates, routes | Simulated scenario data |
| Fouling estimate (milk deposits building up in the heat exchanger) and demand forecast | Research-inspired proposals with fixed example numbers; neither has been tested |

## What colours does it use?

- **Green and yellow:** everything you click uses Nutifood's brand green (#086D46) with a yellow accent (#FFCE02), as on nutifood.com.vn.
- **Red:** the GrowPLUS+ carton, the batch tag and product details keep GrowPLUS+ red (#E31837).
- **Blue:** recorded data is blue (#005BAC).
- **Light, cool grey:** the ground, so the coloured parts stand out.

A status always has its word beside its colour.

## Where do I change things?

| To change | Edit |
|---|---|
| Events, lots, IDs, times, shopper sentences | `src/data/fixture.ts` |
| Fouling and forecast panels | `src/data/research.ts` |
| Where each site sits (move the farm here), vehicle routes, where each marker sits, how wide each shot is, close-up part names | `src/scene/layout.ts` |
| Buildings, machines and vehicles, placed relative to their site, and their motion | `src/scene/world.ts`, `src/scene/models.ts` |
| What each vehicle carries, when it drives, and which record proves it | `src/data/vehicles.ts` (keep its times in step with `src/scene/story.ts` and `src/scene/world.ts`) |
| The factory, warehouse, depot and store outsides, when they open, the factory yard, and the walls and roofs the farm shares | `src/scene/exterior.ts` |
| Camera angles and fit, the four shots, clicks, and the markers and names in the scene | `src/scene/Viewer.tsx`, `src/scene/camera.ts` |
| Panel sizes, and which parts show in which window | `src/ui/sizes.ts` |
| Header, number cards, dock, batch tracker, table and camera buttons | `src/ui/Header.tsx`, `KpiStrip.tsx`, `IconDock.tsx`, `StageBar.tsx`, `SideTable.tsx`, `CameraControls.tsx` |
| What search finds, and its box | `src/data/search.ts` (the rules; the names come from `fixture.ts`, `vehicles.ts` and `vi.json`), `src/ui/SearchBox.tsx` (the box and its list) |
| The side panel: checkpoint tabs, the shopper’s phone view, vehicles | `src/ui/Drawer.tsx`, `src/ui/Phone.tsx`, `src/ui/VehicleCard.tsx` |
| The Vehicles and Checks pages | `src/ui/Pages.tsx` |
| The walkthrough: its six steps, captions, technology tags, timing and camera shots | `src/scene/walkthrough.ts` (captions and shot list), `src/ui/Walkthrough.tsx` (caption bubble or card, and step strip), `src/scene/callout.ts` (where the bubble sits) |
| The people, forklifts and trucks acting out each step | `src/scene/story.ts` (who does what, and when, in story time), `src/scene/motion.ts` (walking and keyframe helpers), `src/scene/models.ts` (rigged people, forklift, vehicle doors) |
| Clock, pause, speed, Next event, scan rules | `src/sim/clock.ts`, `src/store.ts` |
| Product cloud rules: what counts as a valid event, retries, conflicts | `src/api/twinApi.ts`. `src/functions/twin.ts` only connects these rules to storage; `npm run build:functions` builds it into `functions/api/twin/[batchId].js` |
| How the page talks to the cloud, and what it does when a request fails | `src/cloud.ts` |
| Vietnamese text: one entry per English sentence, keyed by the exact English text | `src/i18n/vi.json` (run `npm run i18n` to list sentences with no translation yet) |
| Recall trace panel, its yellow route, and the mini-map | `src/ui/TracePanel.tsx`, `TRACE_LEGS` in `src/scene/layout.ts`, `src/ui/MiniMap.tsx` |

When you change an English sentence, change its entry in `src/i18n/vi.json` too. Otherwise `npm test` fails, and the Vietnamese page shows English.

Presentation timing (the `SCHEDULE` list in `fixture.ts`) is kept separate from the event records, so slowing the animation never changes a recorded value.

## How does the product cloud work?

The page and the cloud agree on one address per batch: `/api/twin/<batchId>`.

| Request | Answer |
|---|---|
| `GET /api/twin/NTF-2026-889` | `200` with the saved events in recorded order: `{ batchId, product, simulated, count, events }` |
| `GET` or `POST` for a batch the cloud does not know | `404` with `{ "error": "unknown_batch", "batchId": … }`. The cloud knows NTF-2026-889 and NTF-2026-887. |
| `POST` a new valid event | `201` with `{ "status": "created", event }` |
| `POST` the same event again (a retry) | `200` with `{ "status": "duplicate", event }`. The cloud still holds one copy. |
| `POST` different content under an existing event ID | `409` with `{ "error": "conflict", … }`. The first record stays. |
| `POST` an invalid event | `400` with `invalid_json`, or `invalid_event` and one reason per problem. Bodies over 64 KB get `413`. |
| Any other method | `405` |

Each scene event goes to the cloud once, in order. A record appears on screen only after the cloud saves it, so the side panel, the phone view and the recall trace all read the cloud's copy. The farm's fresh-milk lot is not part of this batch, so its two records stay local.

If a request fails, the **Records saved** card says **Cloud: not saved**. A banner says how many new records are waiting, and the records already saved stay on screen. The page retries on its own, and **Try again now** retries at once.

### Where are events stored, and how do I host them?

Locally, in Cloudflare KV, a store of keys and values. The code reaches it by the name `TWIN`, its binding in `wrangler.toml`. `wrangler pages dev` keeps the data in `.wrangler/state`. Each event is one key: `event:<batchId>:<eventId>`.

To host it with KV:

1. Create the namespace: `npx wrangler kv namespace create TWIN`.
2. Put the returned id in `wrangler.toml`, and bind `TWIN` to it in the Pages project (**Settings → Bindings**). Without the binding, the function answers `503 storage_unavailable` and the page falls back to its built-in records.
3. Before anyone else can reach it, add a check on who may POST. As built, any visitor could write an event first under a scheduled ID, and every later save of that ID would get a 409 conflict. A shared secret header or Cloudflare Access in front of `/api/` would close this.
4. Publish the demo as [the repo's README](../../README.md) describes.

KV lists can lag up to a minute after a write when hosted, and KV cannot reject a conflicting write in one step. For a hosted demo that many people use at once, D1 (Cloudflare's SQL database) fits better:

```sql
-- migrations/0001_events.sql
CREATE TABLE events (
  batch_id    TEXT NOT NULL,
  event_id    TEXT NOT NULL,
  body        TEXT NOT NULL,   -- the canonical JSON the API compares on retry
  recorded_at TEXT NOT NULL,
  PRIMARY KEY (batch_id, event_id)
);
```

1. Create the database: `npx wrangler d1 create growplus-twin`.
2. Add a `[[d1_databases]]` binding to `wrangler.toml`.
3. Create the table: `npx wrangler d1 migrations apply growplus-twin`.

Use `INSERT … ON CONFLICT DO NOTHING` and compare the stored `body` to tell a retry from a conflict. Only the storage adapter in `src/functions/twin.ts` changes (rebuild with `npm run build:functions`); the rules in `src/api/twinApi.ts` stay the same.

## How is it tested?

```sh
npm run typecheck      # TypeScript
npm test               # unit tests (Vitest): ordering, links, units, time zone, clock, camera math, vehicle times, search
npm run e2e            # browser tests (Playwright) in your installed Chrome; screenshots go to docs/screenshots/
npm run e2e:cloud      # browser and API tests against wrangler pages dev, starting from empty storage
```

The browser suite checks:

- the first frame and the whole journey, at 1440 × 900 and 1024 × 768 pixels
- all 13 checkpoints in all four tabs
- a camera move interrupted by a new selection
- the phone view before the carton reaches the store
- 2× playback, keyboard-only use with reduced motion, and resizing
- zoom snapping between the four shots, close-up part labels and the first-visit walkthrough
- the 2D map for browsers without 3D, and frame times
- the recall trace (route, checkpoints, restoring the view) and the mini-map box during dragging and stage jumps
- names and markers in the scene: no panel cuts them off, at four window sizes and in both languages
- search, clicking a vehicle, the Vehicles and Checks pages, and the phone layout
- opening and closing each panel, and where the keyboard returns to
- the camera while a vehicle drives, at normal and double speed, and as the batch moves from stage to stage

`npm run e2e` runs on the Vite preview server, so it uses the built-in records. `npm run e2e:cloud` runs on `wrangler pages dev` with the real function. It covers GET, POST, a retry, a conflict, an unknown batch, invalid events, reload, a failed save, a failed read, replay without duplicates and the recall trace on cloud records.

## What comes next?

The public copy uses the built-in records. To give it a working product cloud, first add storage (KV or D1) and a check on who may POST (see above). The plan is in [docs/plan.md](docs/plan.md), and the prompt behind the current screen is in [docs/ui-redesign-prompt.md](docs/ui-redesign-prompt.md).
