# UI redesign prompt for the GrowPLUS+ journey demo

**Reader:** a developer or AI coding agent who will redesign this demo's screen and has never seen it. The last section is for the demo's owner, who knows the original prompt.

This prompt asks for a new screen for the GrowPLUS+ journey demo. The farm-to-phone story stays, and the layout follows a video of a logistics app called Stowbay. To use it, paste everything from "What is the job?" to "What is out of scope?". The last section lists what changed from the original prompt, which described a warehouse dashboard for another project (Atlas Logistics), and why.

**Status:** this screen was built on 25 December 2026, and this text was then corrected to match it. Later that day the view changed too. The page now opens on one stage, seen from a low angle, and only the **All** shot looks from above. Where this text says the scene has one angle, read "one low angle, and one from above". Item 12 of [plan.md](plan.md) describes the change.

## What is the job?

You are a senior frontend and 3D engineer. Redesign the screen of `demos/growplus-journey` so it has the layout of the [Stowbay "Advanced Dashboard V2" reel by Code XR](https://www.facebook.com/reel/1165096289603496). The reel shows a 3D yard that fills the screen, on a light ground, with white panels floating at the edges.

Start from commit `150e978`, the version before the redesign. In this prompt, "today" means that version.

Keep the story. The demo follows one simulated batch of a Nutifood milk drink, `NTF-2026-889`, from the farm to a shopper's phone. Every panel answers a question about that batch: where is it now, which vehicle carries it, and which record proves it?

This prompt uses four words in a fixed way:

| Word | Meaning |
|---|---|
| Record | An event the demo has saved, such as "heat-treated at 137 °C for 4 seconds" |
| Checkpoint | One of 13 machines or places with a round marker, called a pin. The delivery van is one of them |
| Stage | One of five sites: Farm, Factory, Depot, Store, Shopper |
| Shot | One of four camera distances: All, Wide, Medium wide, Close-up |

## What should I know before I edit?

The demo uses React 19, TypeScript 7, Vite 8, plain Three.js 0.187, Zustand 5, Tailwind CSS 4, Vitest 5 and Playwright 1.65. Add no new dependency.

Read `README.md` first, then these files:

| To learn about | Read |
|---|---|
| State and actions | `src/store.ts` |
| Panels and the Escape key | `src/App.tsx`, `src/ui/` |
| Camera, clicks and pins | `src/scene/Viewer.tsx` |
| Buildings, vehicles and their motion | `src/scene/world.ts`, `src/scene/exterior.ts`, `src/scene/story.ts`, `src/scene/models.ts` |
| The batch's records | `src/data/fixture.ts`, `src/data/twin.ts` |

The code already follows four rules. Keep them:

1. **A label reads the same clock as the motion it describes.** `simSec` is the story time in seconds, and the batch's vehicles follow it. `ambientSec` drives the background loops and the depot forklift, and never stops at the end of the story.
2. **Nothing shows before its record is saved.** An ID or a reading appears only when its event is in `released`. What a vehicle is doing may come from the clock.
3. **The screen always says that the data is simulated.** Never write "Live".
4. **Every sentence exists in English and Vietnamese.** `t()` looks up the English text in `src/i18n/vi.json`. A unit test fails when a translation is missing.

One trap: `public/` holds the published copy of the demo, and Vite copies that folder into each new build. Set `publicDir: false` in `vite.config.ts` before you build.

## How should it look?

- **Ground:** light cool grey, from `#F4F6FB` to `#E8EDF5`. Change the scene background, the ground, the pavements and the warm lights together, so nothing still looks beige.
- **Main colour:** Nutifood green `#086D46` for the main button, the active stage, the pins and the selected item. Keep GrowPLUS+ red `#E31837` for the product and blue `#005BAC` for recorded data.
- **Panels:** white at 85% opacity with the scene blurred behind, large rounded corners, a thin border and a soft shadow. Use solid white if the blur slows the frames, or if the viewer's system asks for less transparency.
- **Status labels:** dark text on a pale tint. Use pale blue for driving, amber for loading, unloading and reversing, green for passed, and grey for waiting, parked or gone. Always write the status as a word too.
- **Numbers:** use `tabular-nums`, so digits do not jump when they change.

## What goes where on a computer screen?

Sizes are for a window of 1440 × 900 pixels (px).

| Part | Place | Content |
|---|---|---|
| Header | Top, 64 px high | Brand, search box, a list of the five stages (in windows 1280 px wide or more), "Simulated batch data" with the story time, EN and VI, and one filled button: **Watch the journey** |
| Number cards | Top left | Records saved out of 15 with the state of the product cloud, checks passed out of 13, and where the batch is now |
| Icon dock | Left edge | Overview, Checkpoints, Vehicles, Checks, Recall trace, AI ideas, Learn. Each icon has a tooltip and a name for screen readers. **Checkpoints** opens a list beside the dock |
| Side panel | Right, about 360 px wide | The selected checkpoint or vehicle, or the recall trace. At full height it covers the table |
| Camera pill | Right edge, or beside the open side panel | Zoom in, the four shots by name, zoom out. **Overview** in the dock returns to the All shot |
| Batch tracker | Bottom left | The batch number, the five stages with the time of their last record, then Pause, 1×, 2×, Next event and Replay |
| Table | Bottom right, as high as the tracker | Two tabs: **Vehicles at work** and **Records** (newest first) |
| Mini-map | Left, above the tracker | The whole landscape, and a box around the part the camera shows. Hide it in windows under 700 px high, and while the checkpoint list or a bottom sheet (the side panel in a narrow window) is open |

Follow these rules:

- **Keep the scene clear.** Remove the dimming around the selected machine (`src/ui/Spotlight.tsx`). The camera fits the landscape into the space between the panels. In the All shot, no pin or stage name sits under a panel.
- **Never show half a name.** Hide a name when a panel would cover part of it. Hide a pin when a panel or the window's edge hides it, so the Tab key stops only at pins that people can see.
- **Open the side panel small.** First show the name, the status, up to six facts and two actions. For a checkpoint, the actions are **See it up close** and **More details**. For a vehicle, they are **Follow** and **Open its record**.
- **More details is for checkpoints.** It opens the full height with the four existing tabs: Overview, Data record, Phone view and AI ideas. Keep that size for the next checkpoint. A vehicle's panel stays small, because its facts fit.
- **Opening a record** selects its checkpoint, opens the full height at the Data record tab and shows that record.
- **Keep the message for a failed save.** When the product cloud does not save a record, a message with **Try again now** shows over the scene, as it does today.
- **Select from anywhere.** The scene, the table, the search box and the full pages all select the same item, and the camera moves to it.
- **Fit short windows.** Below 800 px of height, shorten the number cards and the tracker.

## What should each vehicle show?

The story uses seven vehicles that are already in the scene. Write down what each one does, and when, in one new file: `src/data/vehicles.ts`. Take the times from `src/scene/story.ts`, and let `story.ts` read the trip times from the new file. Then a label never says "Driving" while the truck stands still.

| Vehicle | Carries this batch? | Record that proves it |
|---|---|---|
| Powder truck | Yes, the four ingredient lots | Ingredients received |
| Intake forklift | Yes, the same lots | Ingredients received |
| NutiMilk tanker | No, its fresh milk is for other products | None for this batch |
| Finished-goods forklift | Yes, the pallet with this batch's case | Pallet stored |
| Factory-to-depot truck | Yes, the same pallet | **None.** Say so, and say that the next record comes from the depot gate |
| Depot forklift | No | None |
| Delivery van | Yes, this batch's case | Van departed, van arrived. The depot gate's record ties the case to their shipment |

When someone selects a vehicle:

1. The camera moves to it at the Medium wide shot and follows it while it drives. When the viewer drags the map, following stops, and **Follow** starts it again. The Wide and Close-up shots show the same vehicle from further away and from closer, and they follow it too.
2. A label above it gives its name and status, and corner brackets frame it.
3. The sides of the factory-to-depot truck and the van turn see-through, so the load inside shows.
4. The side panel says what it carries, where it goes and which record proves it.
5. The stage list and the batch tracker mark the stage where the vehicle is now. The truck counts as at the factory until it leaves, and the van as at the store once it arrives. While the All shot shows, they mark no stage.

The delivery van is both a checkpoint and a vehicle. Its pin opens the checkpoint. The van itself, its table row and its ID open the vehicle. Search shows both and says which is which.

The tanker leaves the map after about 12 seconds. From then on, say "Left the map" and show its stage instead.

Use plain names. Only the van has an ID, `VAN-51D-1206`, and it shows after the departure record. Never invent IDs, speeds, battery levels or drivers.

## How should search work?

- `/` or a click moves the cursor into the box. The arrow keys choose a result, Enter opens it and Escape closes the list.
- People can find a stage, a checkpoint or a vehicle by its English or Vietnamese name, with or without accents.
- People can find the ID of the batch, or of a lot, pallet, case, carton, shipment, van or shelf, once its record is saved. This includes the farm's fresh-milk lot, and the case of another batch in the same shipment. The ID opens the newest record that holds it, and the van's ID opens the van. Before that, the box says that an ID can be found once its record is saved.

## What do the two full pages show?

The dock opens **Vehicles** and **Checks** over the scene. The header and the dock stay. A **Close** button and Escape return to the scene.

- **Vehicles** has one card for each vehicle: its status, its load, its record and a **Show in the scene** button. The filter offers All, In this batch and Not in this batch.
- **Checks** lists the 13 batch checks and the one farm check in journey order, with the rule, the measured value and the result. The filter offers All, Passed and Waiting.
- On both pages, a right column adds up the counts. The Checks page counts the 13 batch checks and leaves the farm check out, so it agrees with the number card. The Vehicles page also names the truck trip that has no record.

## What changes on a phone?

On a 390 × 844 px phone, the header and the batch tracker cover about 250 px today, or 30% of the screen. Bring them to 150 px or less.

Use the phone layout below 768 px of width, and below 580 px of height. Use it also when a window is under 960 px wide and under 860 px high, because the side panel has too little room there. In the phone layout:

- Move the dock's items into one menu, and turn search into an icon. **AI ideas** also opens the checkpoint list, because the All shot has no pins to pick here.
- Hide the number cards, the table and the mini-map.
- Open the side panel as a sheet at the bottom: 42% of the screen height at first, and 56% after **More details**.
- Keep only **+** and **−** in the camera pill.
- In the All shot, show the stage names but no pins: 13 pins do not fit. While a sheet is open, show only the stage numbers.
- Keep the word "Simulated" in view.

## What must not change?

- The walkthrough's captions, timing and camera shots. Only restyle its dark bubbles as white cards.
- The notice that the farm's milk is not in this carton.
- Keyboard use. Escape closes the top item and returns focus to where it came from.
- Reduced motion, the 2D map for browsers without 3D, and the product cloud (`src/cloud.ts`, `src/api/`, `functions/`).
- Element IDs and test IDs, unless you remove the part they belong to.

## In what order should I build it?

1. The light ground and the panel layout.
2. Vehicles: the file of times, then clicks, labels, see-through sides and the side panel.
3. Search.
4. The two full pages.
5. The phone layout.
6. The walkthrough's colours, the browser tests, `README.md` and `docs/plan.md`.

Write the unit test first for the vehicle times and for search.

## When is it done?

1. `npm run typecheck`, `npm test`, `npm run build`, `npm run e2e` and `npm run e2e:cloud` pass, and `npm run i18n` lists no missing text.
2. At 1440 × 900 and 1024 × 768 px, the All shot shows all 13 pins and five stage names, with no panel over them. Check it at the start and at the end of the story, with the side panel closed.
3. At 390 × 844 px, the header and the batch tracker take 150 px or less.
4. At 1440 × 900 px in the All shot, on a 60 Hz screen, 95% of frames take 17 milliseconds or less. That is about 60 frames a second, the same as today (16.8 milliseconds on an M4 Pro Mac).
5. Once the van has left the depot, you can find it, read its record and close the panel with the keyboard alone. The focus then returns to where it was.
6. Search finds no ID before its record is saved.
7. The browser console shows no errors.

## What is out of scope?

- Files outside `demos/growplus-journey/`. The repo's checks reject them on a demo branch.
- The folder `public/`. It is the live copy, so leave it until the user asks to deploy.
- New sites, new records, live data feeds and sign-in.
- Turning the camera, and a flat 2D view. The scene keeps one angle so that names and pins stay readable.

## What changed from the original prompt, and why?

The demo's owner chose the first three rows on 24 December 2026.

| The original asked for | This prompt asks for | Why |
|---|---|---|
| A fleet control tower for many trucks and docks | The story of one batch and the vehicles that carry it | The owner chose this. The demo has the records of one batch, not of a fleet |
| Royal blue as the main colour | Nutifood green | The owner chose this. Blue already means "recorded data" in this demo |
| Clickable vehicles, search, collapsible panels and hub pages | All four, plus a lighter phone layout | The owner chose this |
| Work in `packages/warehouse-ops`, `dashboard`, `ui` and `frontend` | Work in `demos/growplus-journey` | Those packages are not in this repo |
| React Three Fiber, drei and OrbitControls | The plain Three.js scene and camera the demo has | The scene already works and has tests. A new library would mean a rewrite |
| Camera rotation, a layers switch and a 2D/3D switch | Zoom and four named shots | The scene has one fixed angle, so names and pins stay readable |
| A "Live" pulse fed by a server | "Simulated batch data" with the story time | The data is simulated, and the screen must say so |
| Stock on hand, trucks on site, on-time delivery | Records saved, checks passed, where the batch is now | The demo holds no stock or delivery history, so those numbers would be invented |
| Battery, speed and operator, with Stop and Reassign buttons | Load, route and record, with Follow and Open record buttons | The demo has no data for the first set, so its buttons would do nothing |
| Bell, profile menu, reports, alerts and settings | Left out | The demo has no data or features for them |
| No checks for when the work is finished | Seven checks with numbers and commands | A builder and a reviewer can agree on "done" |
