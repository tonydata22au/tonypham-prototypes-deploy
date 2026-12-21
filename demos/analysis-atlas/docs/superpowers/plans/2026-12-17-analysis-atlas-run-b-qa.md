# Analysis Atlas Run B: browser check and skills report

Date: 2026-12-18. Build checked: the local `out/` folder, served at `http://localhost:4190` and opened in Chrome through chrome-devtools.
The live link is checked later, in the Ship stage (Task 18).

## Result

All journeys work. The check found one real defect: the minimap was hidden behind the open side panel. It is now fixed and covered by a test.
The console shows no errors and no warnings.

## Defect found and fixed

**What was wrong.** On a desktop screen, the minimap sat in the bottom-right corner of the canvas. The 520 px side panel (a playbook or a technique) opens over that same corner, so the panel covered the minimap. You could not see the minimap light up together with the canvas.

**Fix.** When a panel is open on a screen 768 px or wider, the minimap moves left by the panel's width (`src/components/canvas/AtlasCanvas.tsx`, `src/app/globals.css`).

**Test.** `e2e/business.spec.ts` test 2 now also checks that the minimap is the top element at its centre while a playbook is open. It failed before the fix and passes after it.

## Journeys

| Journey | Result | Screenshot |
|---|---|---|
| Mode switch shows 8 business problem cards | Pass | `01-business-cards-desktop.png` |
| "Analyse a survey" lights its techniques on the canvas and the minimap | Pass, after the fix: 6 minimap nodes faded, the rest solid | `02-survey-plan-desktop.png`, `03-minimap-beside-panel.png` |
| Playbook tabs: Plan, What you have, Check data, Trade-offs | Pass: each tab shows exactly one panel | – |
| Data checks: "Not final" shows until both checks are answered | Pass: the line goes away after the answers | – |
| Check data with the made-up sample | Pass: 206 rows, the scale column found, 6 repeated rows flagged | – |
| Search "why did sales drop?" | Pass: "Diagnose a sales drop" is the first result | – |
| Search "analyze a survey" | Pass: "Analyse a survey" is the first result | – |
| Search "spearman", then Enter | Pass: opens Spearman's rank correlation | – |
| Technique panel tabs: Result, Try it, Use it, Evidence | Pass. Result shows why it fits, data it needs, assumptions, watch out for, runner-up and quick start | `04-method-panel-minimap.png` |
| Slider help | Pass: all 5 sliders say what they mean in business terms and how to read them from your data | – |
| Catalog | Pass: lists all 300 techniques | – |
| Phone width (390 px), light mode | Pass: the page does not scroll sideways, and the minimap is hidden by design | `05-phone-light-playbook.png` |

Screenshots are in `$BB_THREAD_STORAGE/analysis-atlas-run-b-qa/`.

**Console.** 0 errors and 0 warnings. Chrome showed one advisory: "A form field element should have an id or name attribute" (3 fields, on an earlier page). The pages checked last have no such fields.

**Notes, not defects.**
- On a phone, the last tab ("Trade-offs") ends right at the screen edge. The tab row scrolls sideways, and the label stays fully visible.
- The chrome-devtools typing tool inserts all the text at once and presses Enter in the same instant. Once, that picked the previous result. Real typing in Playwright, one key at a time, picks the right result, and so does typing followed by a short pause.

## Automated checks after the fix

- Unit tests: 1433 of 1433 pass (107 files).
- Build: passes. The published `public/` folder is untouched.
- Browser tests (Playwright, desktop and phone): 51 pass, 7 skipped. The skipped tests are the live-link tests (they need `BASE_URL`) and one phone-only test in the desktop run.
- Content, formula, Python and link checks pass (Task 5, rerun after the link-check retry fix).

## Skills (spec section 11)

- **agentmemory:** used. Decisions were saved during the build. Nothing new was installed.
- **graphify:** the project graph was refreshed during the build.
- **browse (skills.sh):** not installed. chrome-devtools covered the browser check.

## Live link (Task 18)

- Live link: https://demo-analysis-atlas.tonypham-demos.pages.dev (draft PR #25).
- The source under `demos/analysis-atlas/` is committed on the demo branch (6c1320f), as the owner chose. The built site was republished on top of it (087fa51).
- `BASE_URL=<live link> npx playwright test e2e/live.spec.ts`: 6 of 6 pass.
- In Chrome, the live "Analyse a survey" playbook shows the minimap beside the panel, with its techniques lit (`06-live-check.png`). The console shows no app errors. The only failed request is `favicon.ico` (404), because the demo has no favicon.

## Full button-and-view check with Playwright MCP (2026-12-18)

Run against the local build. Every control and view was driven in a real browser.

**Covered.** Header buttons (Catalog, Search, theme, About), the mode switch (clicks and arrow keys), the 3 example chips, the 8 business cards, and every answer, tab and technique button in all 8 playbooks (80 techniques open and return). Also: the Trade-offs tab, Check data with each playbook's sample, and CSV uploads (good, semicolon, empty, non-CSV, ragged, header only). Map zoom in and out, fit view, drag, minimap drag, and 12 question nodes. Search by keyboard, catalog filters, bad links, and widths 390, 768, 1024 and 1440.
All 300 techniques: the panel title matches the technique, 4 tabs each with one panel, no clipped content, no KaTeX errors, every slider named with help text, and every sandbox reacts when its sliders move (1,200 tabs, 1,353 sliders). Console: 0 app errors.

**Defects found and fixed (test first).**
1. Phone catalog: the "What you want" filter ran 44 px past the screen edge, so the dialog scrolled sideways. Fixed in `CatalogDialog.tsx`; new browser test in `e2e/business.spec.ts`.
2. Check data: after a file failed to load, the earlier file's results (rows, "Fits" verdicts) stayed on screen under the new file's name and error. A failed load now clears them and keeps hand-set answers. Fixed in `PlaybookTabs.tsx`; new test in `tests/ui/playbook-tabs.test.tsx`.
3. Every page load logged a `favicon.ico` 404. Added `src/app/icon.svg`.

**Left as is (design choices, for the owner to decide).**
- A technique link, or a reload on one, plays a path animation of about 1.8 s before the panel opens. With reduced motion it opens in 26 ms.
- Opening a technique replaces the history entry on purpose, so the browser Back button leaves the page instead of closing the panel. Esc, the close button and the "←" link do close it.
- The trail links under the map are 19 px tall. They sit inside a sentence, which WCAG allows, but they are small to tap on a phone.

Re-run after the fixes: 1434 of 1434 unit tests, 53 browser tests pass, build passes.
Not yet republished: the live site still has the earlier build.

## Business start screen: map cut off (owner report, 2026-12-18)

**Decision from the owner:** keep the three design choices listed above as they are (path animation, history replace, small trail links).

**Problem.** In "By business problem", the 8 cards took about 445 px of a one-screen layout and the map got the leftover strip, 355 px on a 900 px screen and 175 px on a 720 px laptop. The map was never refitted to that strip, so 6 to 9 of its 13 nodes were cut off at the top and bottom. On a phone the map got 0 px of height.

**Fix.**
- 1024 px and wider: cards on the left, map on the right, each with the full height (`globals.css`, `is-business-start` class set in `page.tsx`).
- Under 1024 px: cards on top, map below at least 420 px tall, and the page scrolls.
- Phones (under 640 px): the map is hidden on this screen, because the cards are the start. It returns when a problem is picked.
- The map now refits whenever its space changes (`AtlasCanvas.tsx`, a `ResizeObserver`).

**Check.** At 1666, 1440, 1280, 1024 and 768 px wide: 0 of 13 nodes cut off, no sideways scroll. At 390 px: the cards scroll and no map. New browser test: "business start: the cards and the whole map fit on screen, no node is cut off". One older test (8b) now checks the cards instead of the map's root node on phones.
Screenshots: `08-business-start-before.png`, `09-business-start-after-1666.png`.

Re-run: 1434 of 1434 unit tests, 55 browser tests pass, build passes. Not yet republished.

## Republished with the four fixes (2026-12-18)

- Source commit 5d9f784 (9 files, all under `demos/analysis-atlas/`), then the built site republished as 0a0c8cf on draft PR #25. CI deploy passed.
- Live link: https://demo-analysis-atlas.tonypham-demos.pages.dev
- `e2e/live.spec.ts` against the live link: 6 of 6 pass.
- Live, in a browser: the business start screen shows 8 cards and 0 of 13 map nodes cut off at 1666, 1280 and 768 px wide; the phone catalog does not scroll sideways; no failed requests.
