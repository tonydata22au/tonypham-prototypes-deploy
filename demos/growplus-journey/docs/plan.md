# GrowPLUS+ batch journey: Phase 1 plan

**Goal:** a local, runnable 3D mockup in which a viewer picks a physical object, reads its recorded event, and follows that record to the carton on a shopper's phone in about a minute.

**Spec:** the attached brief `growplus-researched-demo-prompt.md`. Phase 1 was approved on 2026-11-28; Phase 2 (Pages Function, recall trace, mini-map) is built locally (see the end of this file).

**Architecture:** one typed fixture holds the product, lots and events. Pure functions turn "which events are released" into the digital twin. One simulation clock in a Zustand store releases events by presentation offset. A Three.js world, seen through one orthographic camera, reads the store each frame. HTML pins are projected through that same camera. React renders the header, stage bar, list and inspector.

**Tech stack:** React 19, TypeScript, Vite, Three.js, Zustand, Tailwind CSS 4, Vitest, Playwright (system Chrome).

## Global constraints

- Product: Nutifood GrowPLUS+ Red original, 180 mL ready-to-drink carton. Active batch: `NTF-2026-889`.
- "Simulated batch data" is visible with the drawer closed.
- Verified facts only from Nutifood pages: 162 kcal, 5.9 g protein per 180 mL carton; shelf life 8 months from manufacture. Everything else is labelled illustrative or simulated.
- 4 °C belongs to raw milk; 137 °C belongs to UHT.
- Times are fixed fixture timestamps, shown in Asia/Ho_Chi_Minh.
- No network or third-party media at runtime. No Cloudflare work in Phase 1.

## Files

| File | Owns |
|---|---|
| `src/data/types.ts` | Event, lot, hotspot and stage types |
| `src/data/fixture.ts` | Product, lots, stages, hotspots, events, schedule (presentation offsets kept apart from records) |
| `src/data/twin.ts` | `buildTwin`, `traceCarton`, KPIs, consumer timeline |
| `src/data/research.ts` | Deterministic fouling and forecast proposals |
| `src/data/format.ts` | Time and number formatting (Asia/Ho_Chi_Minh) |
| `src/sim/clock.ts` | `advanceClock`, `dueEvents`, `nextStep`, `scenarioNow`, frame-gap cap |
| `src/store.ts` | Zustand store: clock, released events, selection, camera commands |
| `src/scene/camera.ts` | Pure view math: fit, focus, zoom at cursor, pan, clamp, easing |
| `src/scene/layout.ts` | World coordinates of stages, anchors, routes, bounds |
| `src/scene/models.ts` | Reusable geometry: carton, cow, tree, tank, vehicle, shelf |
| `src/scene/world.ts` | Builds the landscape and animates it from the clock |
| `src/scene/Viewer.tsx` | Renderer, camera control, picking, projected pins |
| `src/ui/*` | Header, stage bar, controls, checkpoint list, fallback map, inspector, phone |

## Slices (each ends runnable)

1. **Composition.** Five sites, roads, camera fit with header and stage-bar insets. Check: screenshot at 1440 × 900 and 1024 × 768 shows all five stages.
2. **One inspection.** Silo pin opens the inspector with the 4 °C event in summary and JSON. Check: the pin stays on the silo while panning (Playwright drag test).
3. **Connected journey.** All ten hotspots, sixteen events, carton → case → shipment → receipt → scan. Check: Vitest trace and ordering tests; the parameterised Playwright check of all ten hotspots.
4. **Motion and interaction.** Vehicles, belt, packing arm, pulses, Pause / 1× / 2×, Next event, keyboard, tablet sheet, reduced motion, WebGL fallback. Check: the Playwright browser checks from the brief.
5. **Review build.** Production build, four screenshots, frame-time samples, two visual review passes.

## Tests that pin the risky parts

- Event order, one release per event, no duplicates on replay of decorative loops.
- Pause freezes; 2× doubles; a long frame gap (tab return) is capped.
- Next event advances exactly one event.
- Manual scan works only after shelf stocking and resolves to the same event ID as the automatic scan.
- The trace reaches exactly the batch's cases (a case from batch NTF-2026-887 in the same shipment is excluded).
- Pending events never appear in the consumer timeline.
- Camera fit keeps every bound inside the usable rectangle; zoom at cursor keeps the cursor point fixed.


## Phase 2 (approved 2026-11-28, local only)

1. **API rules** in `src/api/twinApi.ts`, tested with an in-memory store: GET a batch, POST an event, an identical retry keeps one copy (canonical JSON compare), different content under one ID is a 409, an unknown batch is a 404, malformed events are a 400 with reasons.
2. **Pages Function** `src/functions/twin.ts` (built into `functions/api/twin/[batchId].js`) connects the rules to KV (`TWIN`, `wrangler.toml`). Local data persists in `.wrangler/state`.
3. **One data source:** the store keeps `emitted` (what happened in the scene) apart from `released` (what the data source saved). With a cloud, a record shows only after the cloud saves it; `src/cloud.ts` sends events in order, retries failures and continues from the cloud's records on reload. Without a cloud, the built-in records behave as in Phase 1.
4. **Recall trace:** header button, trace panel from `traceCarton()`, yellow route legs (`TRACE_LEGS`) drawn once their end event is saved, highlighted pins. Exiting restores the selection, tab and framing.
5. **Mini-map:** a fixed SVG map in screen orientation. The Viewer writes the camera's ground footprint (`groundRect`) into it every frame.
6. **Checks:** Vitest, `npm run e2e` (built-in records) and `npm run e2e:cloud` (wrangler pages dev, empty storage each run).
7. **English/Vietnamese switch** (2026-11-28): `t(english)` looks text up in `src/i18n/vi.json`, keyed by the exact English sentence, with English as the fallback. `msg()` marks lists defined outside components. `npm run i18n` and the Vitest check list any sentence without Vietnamese. The 3D signs and the phone screen redraw on change; raw records and IDs stay as recorded.
8. **Narrated walkthrough and product-explorer layout** (2026-11-29): the walkthrough became an explainer film: each of the six steps has caption beats (linear writing, one idea per sentence, at most three sentences), technology chips, a pointer label on the part being explained and a blue uplink to a cloud when a record is saved. Pacing follows reading time per caption. The interface follows the Avery Dennison food explorer: a thin brand bar with text links and one pill action, a status chip under it, a flush left inspector with a dimmed spotlight on the scene, round floating controls at the lower right, and an Explore + stage-tab bottom bar. Nutifood green stays the brand colour.
9. **Captions at the part** (2026-11-29): viewers watch the link alone, so the caption must be read without looking away. On tablets and computers, the caption is a bubble beside the part it explains, joined by a yellow line. It moves with the camera and switches side only when it must. Phones keep the caption card at the bottom. The same round fixed three small faults: a marker could hide the "5 Shopper" name, two forklifts and one worker ran through objects, and "Simulate scan" sat below the fold.
10. **People and machines act out the story, then published** (2026-11-29): workers walk, carry, reach and press; forklifts unload the powder truck, rack the batch's pallet and load the linehaul truck; the truck backs into the depot dock and the case rides a conveyor; a loader puts it in the van through its side door; the store clerk scans and shelves it; the shopper picks the carton and scans it. Story actions follow batch time (`src/scene/story.ts`), so seeking and 2× stay in step. An independent Sonnet 5.5 review scored content, UI and UX over five rounds (86/85/86 → 100/99/100); the last UI point was fixed before publishing. The static build is live at https://demo-growplus-journey.tonypham-demos.pages.dev (draft PR #21 in the demo site repo).
11. **New screen** (2026-12-25): white panels float over a full-window scene on a light, cool grey ground, after the Stowbay logistics reel. The story is the same. The screen gains number cards, an icon dock, a table of vehicles and records, search, clickable vehicles, two full pages (Vehicles and Checks) and a lighter phone layout. One file, `src/data/vehicles.ts`, says what each vehicle does at any second, and the panels, labels, search and pages all read it. It replaces the layout and the dimmed spotlight of item 8. The full specification, and what changed from the original request, is in [ui-redesign-prompt.md](ui-redesign-prompt.md).
12. **Low view of one site** (2026-12-25): the page opens on the factory from a low angle with real perspective, after a logistics-yard picture the user chose. The view from above stays as the **All** shot. The camera moves on with the batch. The factory and its warehouse gain ribbed green and white outsides that open while the batch is inside (`src/scene/exterior.ts`). Trucks, forklifts and people have rounder shapes and more detail. All models stay Three.js code: no model files and no new packages. The user then approved this look, so the depot and store got the same kind of walls and roofs, which open the same way. The farm got a ribbed red barn and green roofs, and kept its grass. In `src/scene/camera.ts`, `footprint` replaces the `groundRect` of item 5.
