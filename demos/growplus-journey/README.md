# GrowPLUS+ batch journey (Phase 2: local product cloud)

This is an interactive 3D demo of one simulated Nutifood GrowPLUS+ batch, **NTF-2026-889**, from its ingredients to a shopper's phone. It also shows Nutifood's NutiMilk fresh-milk farm, where AI could help at each step, the weakest links in the chain, and how to apply the same method to your own product. A viewer picks a machine, reads its recorded event, and follows the same carton to the phone in about a minute. All batch data is simulated. Phase 2 adds a mock product cloud: a small Cloudflare Pages Function that saves the batch's events and serves them back. It also adds a recall trace and a mini-map. A public copy of the page runs at https://demo-growplus-journey.tonypham-demos.pages.dev. It is the static build only, so it uses the built-in records; the mock product cloud still runs only on your computer.

**Reader:** a presenter or developer who wants to run the demo, present it, or change its scene or data.

## How do I run it?

You need Node.js 22 or newer and Google Chrome (for the browser tests).

```sh
cd demos/growplus-journey
npm install
npm run build
npm run preview        # open http://localhost:4321/
```

For live editing, run `npm run dev` and open <http://localhost:5173/>.

These two servers have no product cloud, so the demo uses its built-in records. The chip next to **Simulated batch data** says **Built-in records**. To run it with the product cloud (the local Pages Function), use:

```sh
npm run build
npm run cloud          # wrangler pages dev: open http://localhost:8788/
```

The chip then says **Product cloud: saved**. Saved events stay in `.wrangler/state` between restarts, so a reload continues where the batch left off. Press **Replay journey** to play it again from the start; the cloud keeps one copy of each event. Delete `.wrangler/state` to empty the cloud.

## How do I present it in one minute?

The layout follows a product explorer:
- **Top bar:** **Recall trace**, **✦ AI ideas**, **Learn**, **EN | VI** and the **▶ Watch the journey** button.
- **Status chip:** a small chip under the bar always shows **Simulated batch data**, the batch, the product-cloud status, the story time and the record count.
- **Bottom bar:** **Explore →** (the checkpoint list), the five stages, then **Pause**, **1×**, **2×**, **Next event** and **↺ Replay journey**.
- **Lower right:** the cloud (how the connected chain works), play (the walkthrough), zoom and **Reset view**.

1. Open the page. On a first visit, a narrated walkthrough plays, like an explainer film. The camera rides through six steps, from Nutifood's NutiMilk farm and the ingredients arriving to the shopper's scan. A caption explains each beat in short sentences and names the technology at work, such as an RFID tag, a sensor or the product cloud. On a tablet or computer, the caption sits in a bubble beside the part it explains, and a yellow line joins the two, so you never look away from the action. On a phone, the caption stays a card at the bottom. When a record is saved, a blue line rises from the machine to a cloud. Pause it, step one caption at a time with ‹ and ›, or jump to a step with its icon. **Escape** pauses it; press **Escape** again or ✕ to close it. At the end, **Explore it yourself** hands you the scene. **▶ Watch the journey** plays it again. It takes about four minutes. People and machines act out each step: a forklift unloads the powder truck and racks the batch's pallet, the truck backs into the depot dock and the case rides a conveyor, a loader puts it in the van, and the store clerk scans it and stocks the shelf.
2. Click the green marker on the farm silo. It is there from the start, because the farm records exist before the journey begins. The inspector opens as a panel on the left, the scene dims around a framed window, and the camera moves to a **Medium wide** shot of the silo. The panel shows the raw milk at 4 °C.
3. Press **+** for the **Close-up**: labels name the cooling jacket, the sensor, the outlet valve and the tanker hose. Press **−** for the **Wide** shot of the whole farm, and again for **All**.
4. Click **Pause**, then click **Next event** until it greys out. Each click records one event: factory, depot, store, then the shopper's scan.
5. Click **Explore** and pick **Shopper’s phone**, then the **Phone view** tab. It shows the same carton, its journey and the scan result. If you open it before the journey reaches the store, it shows the steps still to come instead.
6. Click **Recall trace**. A yellow line shows the path the batch took, and the checkpoints that hold its records light up. The panel lists each link from ingredient lots to the scanned carton, and which cases to stop. Click **Exit trace** (or press **Escape**) to return to where you were.

Press **EN** or **VI** in the top bar to switch between English and Vietnamese. English is the default. The page remembers your choice, and `?lang=vi` in the address opens it in Vietnamese. The 3D signs and the phone screen switch too. Raw data records (IDs and the JSON view) stay as recorded.

The mini-map in the top-right corner shows the whole landscape. Its yellow box is the part the camera shows, and it moves as you drag, zoom or jump to a stage.

Zoom always snaps between four shots: **All**, **Wide** (one stage), **Medium wide** (one machine and its surroundings) and **Close-up** (its named parts). Scrolling and pinching step one shot at a time. **Replay journey** restarts the batch, and **Reset view** returns to **All** and closes the inspector. **Escape** closes the inspector and returns focus to what opened it. To see the 2D fallback that appears when a browser cannot draw 3D (WebGL), add `?webgl=fail` to the address.

## What can I learn from it?

- **AI ideas:** press **✦ AI ideas**. Every checkpoint gets a spark badge and an **AI ideas** tab: what AI does there, the data it needs, the numbers to track, how proven it is, and a first step.
- **Apply it to your product:** every checkpoint's Overview ends with three questions: what to record, which ID links the records, and which check to run.
- **Learn:** press **Learn** for a printable checklist for your own product, the three most vulnerable links with their evidence, and how an Avery Dennison demand and material planning data analyst role fits this chain.

## What is real and what is simulated?

| Item | Status |
|---|---|
| Product name, 180 mL format, 162 kcal, 5.9 g protein, 7.0 g fat, 13.5 g sugars, 205 mg calcium, 8-month shelf life | From [Nutifood’s product page](https://nutifood.com.vn/gia-sua-growplus-do-pha-san-397) |
| Brand revenue ranking (brand family, periods up to Dec 2023, excluding MM Mega Market) | From [Nutifood’s announcement](https://nutifood.com.vn/nutifood-growplus-tu-hao-la-nhan-hieu-dung-dau-doanh-thu-sua-bot-tre-em-58) |
| NutiMilk 6S farm facts (over 7,000 cows, about 25 L per cow per day, 40 daily nutrition measures), Nutifood's six Vietnamese factories, GrowPLUS+ being made from milk powder | From [Nutifood's farm-to-product page](https://nutifood.com.vn/goodness-from-farm-to-glass) and the product page |
| Risks: about 60% of powdered-milk raw material imported; raw-material prices up 60–70% in early 2022 | Press sources linked inside the Learn panel |
| Factory site, depot, store, line layout, lots, sensor values, IDs, dates, routes | Simulated scenario data |
| Fouling estimate (milk deposits building up in the heat exchanger) and demand forecast | Research-inspired proposals with fixed example numbers; neither has been tested |

## What colours does it use?

Everything you click uses Nutifood's brand green (#086D46) with a yellow accent (#FFCE02), as on nutifood.com.vn. The GrowPLUS+ carton, the batch tag and product details keep GrowPLUS+ red (#E31837). Recorded data is blue (#005BAC).

## Where do I change things?

| To change | Edit |
|---|---|
| Events, lots, IDs, times, shopper sentences | `src/data/fixture.ts` |
| Fouling and forecast panels | `src/data/research.ts` |
| Where each site sits (move the farm here), vehicle routes, where each pin sits, how wide each shot is, close-up part names | `src/scene/layout.ts` |
| Buildings, machines and vehicles, placed relative to their site, and their motion | `src/scene/world.ts`, `src/scene/models.ts` |
| Camera fit, zoom limits, picking, pins | `src/scene/Viewer.tsx`, `src/scene/camera.ts` |
| Inspector tabs, and the shopper’s phone view | `src/ui/Drawer.tsx`, `src/ui/Phone.tsx` |
| The walkthrough: its six steps, captions, technology tags, timing and camera shots | `src/scene/walkthrough.ts` (captions and shot list), `src/ui/Walkthrough.tsx` (caption bubble or card, and step strip), `src/scene/callout.ts` (where the bubble sits) |
| The people, forklifts and trucks acting out each step | `src/scene/story.ts` (who does what, and when, in batch time), `src/scene/motion.ts` (walking and keyframe helpers), `src/scene/models.ts` (rigged people, forklift, vehicle doors) |
| Clock, pause, speed, Next event, scan rules | `src/sim/clock.ts`, `src/store.ts` |
| Product cloud rules: what counts as a valid event, retries, conflicts | `src/api/twinApi.ts` (the Pages Function source `src/functions/twin.ts`, built into `functions/api/twin/[batchId].js` by `npm run build:functions`, only connects it to storage) |
| How the page talks to the cloud, and what it does when a request fails | `src/cloud.ts` |
| Vietnamese text: one entry per English sentence, keyed by the exact English text | `src/i18n/vi.json` (run `npm run i18n` to list sentences with no translation yet) |
| Recall trace panel, its yellow route, and the mini-map | `src/ui/TracePanel.tsx`, `TRACE_LEGS` in `src/scene/layout.ts`, `src/ui/MiniMap.tsx` |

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
| `POST` a malformed event | `400` with `invalid_json`, or `invalid_event` and one reason per problem. Bodies over 64 KB get `413`. |
| Any other method | `405` |

Each scene event goes to the cloud once, in order. A record appears on screen only after the cloud saves it, so the inspector, the phone view and the recall trace all read the cloud's copy. If a request fails, the chip turns to **Product cloud: not saved**. A banner says how many new records are waiting, and the records already saved stay on screen. The page retries on its own, and **Try again now** retries at once. The farm's fresh-milk lot is not part of this batch, so its two records stay local.

### Where are events stored?

Locally, in Cloudflare KV under the binding `TWIN` (`wrangler.toml`). `wrangler pages dev` keeps the data in `.wrangler/state`. Each event is one key: `event:<batchId>:<eventId>`.

To host it with KV:

1. Create the namespace: `npx wrangler kv namespace create TWIN`.
2. Put the returned id in `wrangler.toml`, and bind `TWIN` to it in the Pages project (**Settings → Bindings**).
3. Without the binding, the function answers `503 storage_unavailable` and the page falls back to its built-in records.
4. Before anyone else can reach it, add a check on who may POST. As built, any visitor could write an event first under a scheduled ID, and every later save of that ID would get a 409 conflict. A shared secret header or Cloudflare Access in front of `/api/` would close this.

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

Then create it with `npx wrangler d1 create growplus-twin`, add a `[[d1_databases]]` binding, and run `npx wrangler d1 migrations apply growplus-twin`. Use `INSERT … ON CONFLICT DO NOTHING` and compare the stored `body` to tell a retry from a conflict. Only the storage adapter in `src/functions/twin.ts` changes (rebuild with `npm run build:functions`); the rules in `src/api/twinApi.ts` stay the same.

## How is it tested?

```sh
npm run typecheck      # TypeScript
npm test               # unit tests (Vitest): ordering, links, units, time zone, clock, camera math
npm run e2e            # browser tests (Playwright) in your installed Chrome; screenshots go to docs/screenshots/
npm run e2e:cloud      # browser and API tests against wrangler pages dev, starting from empty storage
```

The browser suite checks:

- the first frame at 1440 × 900 and 1024 × 768
- all 13 hotspots in all four tabs
- a camera move interrupted by a new selection
- the consumer view before the carton reaches the store
- 2× playback, keyboard-only use with reduced motion, and resizing
- zoom snapping between the four shots, close-up part labels and the first-visit guide
- the WebGL fallback and frame times
- the recall trace (route, checkpoints, restoring the view) and the mini-map box during dragging and stage jumps

`npm run e2e` runs on the Vite preview server, so it uses the built-in records. `npm run e2e:cloud` runs on `wrangler pages dev` with the real function. It covers GET, POST, a retry, a conflict, an unknown batch, malformed events, reload, a failed save, a failed read, replay without duplicates and the recall trace on cloud records.

## What comes next?

The public link serves the static page only. Hosting the product cloud too needs a KV namespace or D1 database bound first, and a check on who may POST (see above). The plan is in [docs/plan.md](docs/plan.md).
