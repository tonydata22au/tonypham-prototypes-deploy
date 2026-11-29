import { expect, test, type Page } from '@playwright/test';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const SHOTS = process.env.SHOTS_DIR ?? 'docs/screenshots';
mkdirSync(SHOTS, { recursive: true });

const ORDER = [
  'evt-farm-collect-01', 'evt-farm-chill-01', 'evt-fac-intake-01', 'evt-fac-lab-01', 'evt-fac-blend-01', 'evt-fac-uht-01',
  'evt-fac-fill-01', 'evt-fac-case-01', 'evt-fac-store-01', 'evt-fac-release-01', 'evt-dc-dock-01', 'evt-dc-van-depart-01', 'evt-van-arrive-01',
  'evt-store-receive-01', 'evt-store-shelf-01', 'evt-consumer-scan-01', 'evt-consumer-view-01',
];

const HOTSPOTS: Array<[id: string, name: string, stage: string, stageId: string]> = [
  ['milking-station', 'Automated milking station', '1 · Farm', 'farm'],
  ['raw-milk-silo', 'Raw milk chilling silo', '1 · Farm', 'farm'],
  ['ingredient-warehouse', 'Ingredient warehouse', '2 · Factory', 'factory'],
  ['mixing-station', 'Mixing station', '2 · Factory', 'factory'],
  ['uht-unit', 'UHT treatment unit', '2 · Factory', 'factory'],
  ['aseptic-filler', 'Aseptic filling line', '2 · Factory', 'factory'],
  ['fg-warehouse', 'Finished-goods warehouse', '2 · Factory', 'factory'],
  ['rfid-dock-gate', 'RFID dock gate', '3 · Depot', 'depot'],
  ['delivery-van', 'Delivery van', '3 · Depot', 'depot'],
  ['receiving-scanner', 'Store receiving scanner', '4 · Store', 'store'],
  ['smart-shelf', 'Smart shelf', '4 · Store', 'store'],
  ['carton-qr', 'Carton QR', '5 · Shopper', 'consumer'],
  ['shopper-phone', 'Shopper’s phone', '5 · Shopper', 'consumer'],
];

type State = { released: string[]; simSec: number; speed: number; selected: string | null; drawerOpen: boolean; reducedMotion: boolean; webgl: string };
const state = (page: Page) => page.evaluate(() => (window as unknown as { __growplusState: () => State }).__growplusState());
const view = (page: Page) => page.evaluate(() => (window as unknown as { __growplus: { view: () => { x: number; y: number; zoom: number }; fitZoom: () => number } }).__growplus.view());
const fitZoom = (page: Page) => page.evaluate(() => (window as unknown as { __growplus: { fitZoom: () => number } }).__growplus.fitZoom());

async function open(page: Page, url = '/', { tour = false } = {}) {
  // The first-visit coach is tested on its own; other tests start as a returning viewer.
  if (!tour) await page.addInitScript(() => localStorage.setItem('growplus-tour-done', '1'));
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  await page.goto(url);
  await expect(page.getByTestId(tour ? 'walkthrough' : 'simulated-badge')).toBeVisible(); // a first visit opens on the walkthrough
  return errors;
}

async function pause(page: Page) {
  await page.getByRole('button', { name: 'Pause', exact: true }).click();
}

async function stepTo(page: Page, eventId: string) {
  await pause(page);
  for (let i = 0; i < 20 && !(await state(page)).released.includes(eventId); i++) await page.getByRole('button', { name: 'Next event' }).click();
}

/** Click the hotspot's pin when it is on screen; otherwise use the synchronised checkpoint list, as a viewer would. */
async function inspect(page: Page, id: string) {
  await page.waitForTimeout(1000); // let any camera move settle so on-screen pins are where they will stay
  const pin = page.locator(`#pin-${id}`);
  if (await pin.isVisible()) return pin.click();
  if (!(await page.locator('#checkpoint-list').isVisible())) await page.locator('[aria-controls="checkpoint-list"]').click();
  await page.locator(`#list-${id}`).click();
}

/** Free area of the scene: below the header, above the stage bar, right of the inspector. */
async function freeArea(page: Page) {
  return page.evaluate(() => {
    const h = document.getElementById('app-header')!.getBoundingClientRect();
    const b = document.getElementById('stage-bar')!.getBoundingClientRect();
    const d = document.getElementById('inspector')?.getBoundingClientRect();
    const left = d && d.width < window.innerWidth * 0.9 ? d.right : 0; // the inspector is a left-hand panel
    const bottom = d && d.width >= window.innerWidth * 0.9 ? d.top : b.top;
    return { left, top: h.bottom, right: window.innerWidth, bottom };
  });
}

for (const vp of [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'tablet', width: 1024, height: 768 },
]) {
  test(`opens on the whole landscape at ${vp.name} ${vp.width}×${vp.height}`, async ({ page }) => {
    await page.setViewportSize(vp);
    const errors = await open(page);
    await page.waitForTimeout(1500);
    expect((await state(page)).webgl).toBe('ok');
    const area = await freeArea(page);
    for (const id of ['farm', 'factory', 'depot', 'store', 'consumer']) {
      const box = (await page.locator(`[data-pin="stage-${id}"]`).boundingBox())!;
      expect(box.x, `${id} label left`).toBeGreaterThanOrEqual(area.left);
      expect(box.x + box.width, `${id} label right`).toBeLessThanOrEqual(area.right);
      expect(box.y, `${id} label top`).toBeGreaterThanOrEqual(area.top);
      expect(box.y + box.height, `${id} label bottom`).toBeLessThanOrEqual(area.bottom);
    }
    // No marker covers a stage name (the Shopper name sits among four markers).
    const covered = await page.evaluate(() => {
      const dots = [...document.querySelectorAll('.pin')].filter((p) => getComputedStyle(p).visibility !== 'hidden').map((p) => p.querySelector('.pin-dot')!.getBoundingClientRect());
      return [...document.querySelectorAll('[data-pin^="stage-"]')]
        .filter((l) => {
          const a = l.getBoundingClientRect();
          return dots.some((d) => d.left < a.right && a.left < d.right && d.top < a.bottom && a.top < d.bottom);
        })
        .map((l) => l.getAttribute('data-pin'));
    });
    expect(covered, 'stage names under a marker').toEqual([]);
    await expect(page.getByTestId('batch-chip')).toHaveText('Batch NTF-2026-889');
    await page.screenshot({ path: `${SHOTS}/${vp.name}-overview.png` });
    expect(errors).toEqual([]);
  });
}

test.describe('every hotspot opens its own record in all three tabs', () => {
  for (const [id, name, stage, stageId] of HOTSPOTS) {
    test(`${name}`, async ({ page }) => {
      await open(page);
      await stepTo(page, 'evt-consumer-view-01');
      await page.locator(`#pin-${id}`).click();
      const inspector = page.getByTestId('inspector');
      await expect(inspector.locator('#inspector-title')).toHaveText(name);
      await expect(page.getByTestId('inspector-stage')).toHaveText(stage);
      const lot = stageId === 'farm' ? 'NUTIMILK-261021' : 'NTF-2026-889'; // farm records belong to NutiMilk, not this carton
      await expect(page.getByTestId('inspector-batch')).toHaveText(lot);
      await expect(page.getByTestId('kpis')).toBeVisible();
      await page.getByRole('tab', { name: 'Data record' }).click();
      const json = JSON.parse((await page.getByTestId('event-json').textContent())!);
      expect(json.hotspotId).toBe(id);
      expect(json.stageId).toBe(stageId);
      expect(json.batchId).toBe(lot);
      await page.getByRole('tab', { name: 'Phone view' }).click();
      await expect(page.getByTestId('phone-batch')).toHaveText('Batch NTF-2026-889');
      await expect(page.getByTestId('phone-carton')).toHaveText('Carton CTN-889-004217');
    });
  }
});

test('selecting the UHT unit mid-transition settles on the factory and shows 137 °C after its event', async ({ page }) => {
  await open(page);
  await pause(page);
  await page.locator('[aria-controls="checkpoint-list"]').click();
  await page.locator('#stage-store').click();
  await page.waitForTimeout(200); // camera is still travelling toward the store
  await page.locator('#list-uht-unit').click();
  await page.waitForTimeout(1200);
  const pin = (await page.locator('#pin-uht-unit').boundingBox())!;
  const area = await freeArea(page);
  const cx = pin.x + pin.width / 2;
  const cy = pin.y + pin.height / 2;
  expect(cx).toBeGreaterThan(area.left + (area.right - area.left) * 0.25);
  expect(cx).toBeLessThan(area.left + (area.right - area.left) * 0.75);
  expect(cy).toBeGreaterThan(area.top);
  expect(cy).toBeLessThan(area.bottom);
  await expect(page.getByTestId('kpis')).toContainText('Awaiting arrival');
  await stepTo(page, 'evt-fac-lab-01');
  await expect(page.getByTestId('kpis')).toContainText('Awaiting arrival');
  await stepTo(page, 'evt-fac-uht-01');
  await expect(page.getByTestId('kpis')).toContainText('UHT treatment at 137 °C for 4 s');
  await page.getByRole('tab', { name: 'Data record' }).click();
  await expect(page.getByTestId('measurement')).toContainText('137 °C');
  await expect(page.getByTestId('measurement')).toContainText('blended product');
  await page.screenshot({ path: `${SHOTS}/factory-uht-telemetry.png` });
});

test('consumer preview before retail shows pending steps and leaks nothing; farm history stays intact', async ({ page }) => {
  await open(page);
  await stepTo(page, 'evt-fac-intake-01');
  await page.locator('#pin-carton-qr').click();
  await page.getByRole('tab', { name: 'Phone view' }).click();
  await expect(page.getByTestId('phone-journey').locator('li')).toHaveCount(1); // the farm lot is not part of this carton
  await expect(page.getByTestId('phone')).not.toContainText('distribution centre');
  await expect(page.getByTestId('phone')).not.toContainText('CASE-889');
  await expect(page.getByTestId('phone-upcoming')).toBeVisible();
  await expect(page.getByTestId('phone-best-before')).toHaveText('Shown once the carton is filled.');
  await expect(page.getByTestId('scan-result')).toContainText('Not scanned yet');
  await page.getByRole('tab', { name: 'Overview' }).click();
  await expect(page.getByRole('button', { name: 'Simulate scan' })).toBeDisabled();
  await page.setViewportSize({ width: 1024, height: 768 });
  await expect(page.getByRole('button', { name: 'Simulate scan' })).toBeInViewport(); // the carton's main action, without scrolling
  await inspect(page, 'raw-milk-silo');
  await page.getByRole('tab', { name: 'Data record' }).click();
  await expect(page.getByTestId('measurement')).toContainText('4 °C');
  expect((await state(page)).released).toEqual(ORDER.slice(0, 3));
});

test('pause and stage browsing change only the view; 2× completes the journey once, in order, with matching cases', async ({ page }) => {
  await open(page);
  await pause(page);
  const before = (await state(page)).released;
  await page.locator('#stage-depot').click();
  await page.locator('#stage-store').click();
  await page.waitForTimeout(1200);
  expect((await state(page)).released).toEqual(before);
  await page.getByRole('button', { name: 'Play at double speed' }).click();
  await expect.poll(async () => (await state(page)).released.length, { timeout: 45_000 }).toBe(17);
  expect((await state(page)).released).toEqual(ORDER);
  await page.waitForTimeout(3000); // decorative loops keep running and must not add records
  expect((await state(page)).released).toEqual(ORDER);
  await inspect(page, 'receiving-scanner');
  await page.getByRole('tab', { name: 'Data record' }).click();
  const trace = page.getByTestId('trace');
  await expect(trace).toContainText('CTN-889-004217 → CASE-889-0175');
  await expect(trace).toContainText('CASE-889-0175 → SHP-261025-031');
  await expect(trace).toContainText('SHP-261025-031 received with CASE-889-0175');
  // The only gap is the truck leg from the factory to the DC: the fixture has no record of it, so none is invented.
  await expect(trace.getByText('Gap')).toHaveCount(1);
  await expect(trace).toContainText('No event records the truck leg in this demo');
  await expect(page.getByTestId('payload')).toContainText('Cases of NTF-2026-889 in shipment SHP-261025-031: CASE-889-0175, CASE-889-0176');
  await inspect(page, 'shopper-phone');
  await page.getByRole('tab', { name: 'Phone view' }).click();
  await expect(page.getByTestId('scan-result')).toContainText('Record found');
  await expect(page.getByTestId('phone-best-before')).toContainText('22 Jun 2027');
  await page.waitForTimeout(1000); // camera settles on the shopper before the handover screenshot
  await page.screenshot({ path: `${SHOTS}/consumer-preview-complete.png` });
});

test.describe('reduced motion and keyboard only', () => {
  test.use({ reducedMotion: 'reduce' });

  test('starts still, moves the camera instantly, steps to the scan and restores focus on Escape', async ({ page }) => {
    await open(page);
    expect((await state(page)).speed).toBe(0);
    // Instant camera: the stage view is final straight away.
    await page.locator('#stage-factory').click();
    await page.waitForTimeout(60);
    const v1 = await view(page);
    await page.waitForTimeout(600);
    expect(await view(page)).toEqual(v1);
    // Keyboard: reach Next event and step through every checkpoint.
    await page.locator('body').click({ position: { x: 5, y: 5 } });
    let found = false;
    for (let i = 0; i < 40 && !found; i++) {
      await page.keyboard.press('Tab');
      found = (await page.evaluate(() => document.activeElement?.textContent)) === 'Next event';
    }
    expect(found).toBe(true);
    const outline = await page.evaluate(() => getComputedStyle(document.activeElement!).outlineStyle);
    expect(outline).not.toBe('none');
    for (let i = 0; i < 15; i++) await page.keyboard.press('Enter');
    expect((await state(page)).released).toEqual(ORDER);
    // Open the shopper's phone from the checkpoint list by keyboard.
    await page.locator('[aria-controls="checkpoint-list"]').focus();
    await page.keyboard.press('Enter');
    await page.locator('#list-shopper-phone').focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('#inspector-title')).toBeFocused();
    await page.locator('#tab-overview').focus();
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('ArrowRight');
    await expect(page.locator('#tab-consumer')).toBeFocused();
    await expect(page.getByTestId('scan-result')).toContainText('Record found');
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('inspector')).toHaveCount(0);
    await expect(page.locator('#list-shopper-phone')).toBeFocused();
  });
});

test('resizing with the drawer open keeps the selection and controls reachable', async ({ page }) => {
  await open(page);
  await stepTo(page, 'evt-store-shelf-01');
  await page.locator('#pin-smart-shelf').click();
  await page.waitForTimeout(1000);
  await page.setViewportSize({ width: 1024, height: 768 });
  await page.waitForTimeout(400);
  const pin = (await page.locator('#pin-smart-shelf').boundingBox())!;
  const area = await freeArea(page);
  expect(pin.x).toBeGreaterThan(area.left);
  expect(pin.x + pin.width).toBeLessThan(area.right);
  expect(pin.y).toBeGreaterThan(area.top);
  expect(pin.y + pin.height).toBeLessThan(area.bottom);
  await page.getByRole('tab', { name: 'Data record' }).click();
  const scrollable = await page.getByTestId('inspector-panel').evaluate((el) => el.scrollHeight > el.clientHeight && getComputedStyle(el).overflowY === 'auto');
  expect(scrollable).toBe(true);
  for (const loc of [page.getByTestId('inspector-close'), page.locator('#stage-bar'), page.getByRole('button', { name: 'Zoom in' }), page.getByRole('button', { name: 'Fit all' })]) await expect(loc).toBeInViewport();
  await page.screenshot({ path: `${SHOTS}/tablet-drawer-open.png` });
});

test('zoom snaps between All, Wide, Medium wide and Close-up, and the close-up names the parts', async ({ page }) => {
  await open(page);
  await pause(page);
  const shot = async () => (await page.evaluate(() => (window as unknown as { __growplusState: () => { shot?: string } }).__growplusState())).shot;
  const pressed = page.locator('[aria-label^="Close-up shot"], [aria-label^="Medium wide shot"], [aria-label^="Wide shot"], [aria-label^="Fit all"]').and(page.locator('[aria-pressed="true"]'));
  await expect(pressed).toHaveText('All');
  await page.locator('#pin-raw-milk-silo').click();
  await page.waitForTimeout(1000);
  await expect(pressed).toHaveText('Medium wide');
  const medium = (await view(page)).zoom;
  await page.getByRole('button', { name: 'Zoom in one shot' }).click();
  await page.waitForTimeout(1000);
  await expect(pressed).toHaveText('Close-up');
  expect((await view(page)).zoom).toBeGreaterThan(medium * 2);
  for (const name of ['Cooling jacket', 'Temperature sensor S-01', 'Outlet valve', 'Hose to the tanker']) await expect(page.getByTestId('part-label').filter({ hasText: name })).toBeVisible();
  await page.screenshot({ path: `${SHOTS}/silo-close-up.png` });
  const close = (await view(page)).zoom;
  await page.getByRole('button', { name: 'Zoom in one shot' }).click(); // already the closest shot
  await page.waitForTimeout(500);
  expect((await view(page)).zoom).toBeCloseTo(close, 3);
  await page.getByRole('button', { name: 'Zoom out one shot' }).click();
  await page.getByRole('button', { name: 'Zoom out one shot' }).click();
  await page.waitForTimeout(1000);
  await expect(pressed).toHaveText('Wide');
  expect((await view(page)).zoom).toBeLessThan(medium);
  await expect(page.locator('[data-pin="stage-farm"]')).toBeInViewport();
  await expect(page.getByTestId('part-label').first()).toBeHidden();
  await page.getByRole('button', { name: 'Zoom out one shot' }).click();
  await page.waitForTimeout(1000);
  await expect(pressed).toHaveText('All');
  // With the inspector open, All fits the landscape into the space beside it.
  expect((await view(page)).zoom).toBeLessThanOrEqual((await fitZoom(page)) + 0.01);
  const area = await freeArea(page);
  for (const id of ['farm', 'factory', 'depot', 'store', 'consumer']) {
    const box = (await page.locator(`[data-pin="stage-${id}"]`).boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(area.left);
    expect(box.x + box.width).toBeLessThanOrEqual(area.right);
  }
  expect(await shot()).toBe('all');
});

test('first visit plays the narrated walkthrough: six steps ride with the batch from the farm to the scan', async ({ page }) => {
  await open(page, '/', { tour: true });
  const walk = page.getByTestId('walkthrough');
  await expect(walk).toBeVisible();
  await expect(page.locator('#app-header')).toBeHidden(); // pictures only: the usual controls step aside
  const caption = page.getByTestId('walk-caption'); // an explainer: each beat has a caption, like a narrated film
  await expect(caption).toContainText('Follow one carton'); // it opens by naming the carton and batch it follows
  await expect(caption).toContainText('NTF-2026-889');
  await expect(walk).toContainText('Simulated batch data');
  const start = (await state(page)).simSec;
  expect(start).toBeLessThan(0); // it opens at the NutiMilk farm, before the trucks leave at 2 s
  await page.waitForTimeout(1500);
  expect((await view(page)).zoom).toBeGreaterThan(await fitZoom(page)); // close shots, not the overview
  // The caption sits beside what it describes: its line ends on the milking station's marker, close by, never on top.
  const centre = (b: { x: number; y: number; width: number; height: number }) => ({ x: b.x + b.width / 2, y: b.y + b.height / 2 });
  const dot = centre((await page.locator('.walk-anchor').boundingBox())!);
  const pin = centre((await page.locator('#pin-milking-station .pin-dot').boundingBox())!);
  expect(Math.hypot(dot.x - pin.x, dot.y - pin.y)).toBeLessThan(8);
  const card = (await caption.boundingBox())!;
  const gapX = Math.max(card.x - dot.x, 0, dot.x - card.x - card.width);
  const gapY = Math.max(card.y - dot.y, 0, dot.y - card.y - card.height);
  expect(gapX + gapY).toBeGreaterThan(0);
  expect(Math.hypot(gapX, gapY)).toBeLessThan(120);
  const moved = (await state(page)).simSec - start; // the first caption plays slowly, so it can be read
  expect(moved).toBeGreaterThan(0.05);
  expect(moved).toBeLessThan(1);

  await page.getByTestId('walk-step-6').click();
  await expect(page.getByTestId('walk-step-6')).toHaveAttribute('aria-current', 'step');
  await expect.poll(async () => (await state(page)).released.includes('evt-consumer-scan-01'), { timeout: 60_000 }).toBe(true);
  await expect(page.getByTestId('walk-title')).toHaveText('Scan the QR code');
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `${SHOTS}/walkthrough-scan.png` });

  await page.getByTestId('walk-step-2').click(); // going back restarts the batch at mixing
  await expect.poll(async () => (await state(page)).released.includes('evt-consumer-scan-01')).toBe(false);
  await page.keyboard.press('Escape'); // Escape only pauses, so a stray key never ends the tour
  await expect(walk).toBeVisible();
  await expect(page.getByTestId('walk-play')).toHaveAttribute('aria-label', 'Play the walkthrough');
  await page.keyboard.press('Escape'); // paused: Escape moves focus to ✕, and Enter closes
  await expect(page.getByTestId('walk-close')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(walk).toHaveCount(0);
  await expect(page.locator('#app-header')).toBeVisible();
  expect((await state(page)).speed).toBe(1);
  await page.getByRole('button', { name: /Watch the journey/ }).first().click();
  await expect(walk).toBeVisible();
});

test('the walkthrough steps caption by caption and ends with a way to explore', async ({ page }) => {
  await open(page, '/', { tour: true });
  await page.getByTestId('walk-play').click(); // pause, then step by hand
  await page.getByTestId('walk-next').click();
  await expect(page.getByTestId('walk-title')).toHaveText('Where milk comes from');
  await page.getByTestId('walk-prev').click();
  await expect(page.getByTestId('walk-title')).toHaveText('Follow one carton');
  await page.getByTestId('walk-step-6').click();
  await expect(page.getByTestId('walk-end')).toBeVisible({ timeout: 60_000 });
  await page.getByRole('button', { name: 'Explore it yourself' }).click();
  await expect(page.getByTestId('walkthrough')).toHaveCount(0);
  await expect(page.locator('#app-header')).toBeVisible();
});

test('on a phone the walkthrough caption stays a card above the controls', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page, '/', { tour: true });
  const caption = page.getByTestId('walk-caption');
  await expect(caption).toHaveAttribute('data-float', '0');
  await expect(caption).toContainText('Simulated batch data');
  const card = (await caption.boundingBox())!;
  const controls = (await page.locator('#walk-controls').boundingBox())!;
  expect(card.y + card.height).toBeLessThanOrEqual(controls.y + 1);
  expect(card.width).toBeGreaterThan(390 * 0.85);
});

test('when WebGL fails, the fallback explains why and exposes the same shelf evidence', async ({ page }) => {
  await open(page, '/?webgl=fail');
  await expect(page.getByTestId('webgl-fallback')).toContainText('could not start');
  await expect(page.getByTestId('webgl-fallback')).toContainText('?webgl=fail');
  await stepTo(page, 'evt-store-shelf-01');
  await page.locator('#list-smart-shelf').click();
  await expect(page.locator('#inspector-title')).toHaveText('Smart shelf');
  await expect(page.getByTestId('kpis')).toContainText('22 cartons');
  await expect(page.getByTestId('kpis')).toContainText('22 Jun 2027');
  await page.getByRole('tab', { name: 'Data record' }).click();
  expect(JSON.parse((await page.getByTestId('event-json').textContent())!).eventId).toBe('evt-store-shelf-01');
  await page.screenshot({ path: `${SHOTS}/webgl-fallback-shelf.png` });
});

test('frame times: steady overview and a stage transition', async ({ page }) => {
  await open(page);
  await page.waitForTimeout(1000);
  const sample = (ms: number) =>
    page.evaluate(
      (dur) =>
        new Promise<number[]>((resolve) => {
          const t: number[] = [];
          let last = performance.now();
          const end = last + dur;
          const f = (now: number) => {
            t.push(now - last);
            last = now;
            if (now < end) requestAnimationFrame(f);
            else resolve(t.slice(1));
          };
          requestAnimationFrame(f);
        }),
      ms,
    );
  const steady = await sample(3000);
  const transition = page.locator('#stage-factory').click().then(() => undefined);
  const moving = await sample(1000);
  await transition;
  const stats = (a: number[]) => {
    const s = [...a].sort((x, y) => x - y);
    return { frames: a.length, meanMs: +(a.reduce((p, c) => p + c, 0) / a.length).toFixed(2), p95Ms: +s[Math.floor(s.length * 0.95)].toFixed(2), maxMs: +s[s.length - 1].toFixed(2) };
  };
  const renderer = await page.evaluate(() => (window as unknown as { __growplus: { renderer: string } }).__growplus.renderer);
  const result = { viewport: '1440×900', renderer, steadyOverview3s: stats(steady), stageTransition1s: stats(moving) };
  writeFileSync(`${SHOTS}/perf.json`, JSON.stringify(result, null, 2));
  expect(result.steadyOverview3s.frames).toBeGreaterThan(30);
});

test('AI ideas, the farm label and the Learn panel teach how to apply the chain', async ({ page }) => {
  await open(page);
  await stepTo(page, 'evt-consumer-view-01');
  await page.locator('#pin-milking-station').click();
  await expect(page.getByTestId('farm-banner')).toContainText('Not in this carton');
  await expect(page.getByTestId('facts')).toContainText('7,000 dairy cows');
  await expect(page.getByTestId('apply')).toContainText('Record:');
  await page.getByRole('button', { name: '✦ AI ideas' }).click();
  await expect(page.locator('.pin-layer')).toHaveAttribute('data-ai', '1');
  await expect(page.getByTestId('ai-tab')).toContainText('Spot sick cows early');
  await inspect(page, 'ingredient-warehouse');
  await expect(page.getByTestId('ai-tab')).toContainText('Test the riskiest lots first');
  await page.getByRole('tab', { name: 'Overview' }).click();
  await expect(page.getByTestId('risk')).toContainText('Imported milk powder');
  await expect(page.getByTestId('role-card')).toContainText('Daily review to release PR/PO.');
  await page.getByRole('tab', { name: 'Data record' }).click();
  const intake = JSON.parse((await page.getByTestId('event-json').textContent())!);
  expect(intake.links.lotIds).toHaveLength(4);
  await page.getByRole('button', { name: 'Learn', exact: true }).click();
  const learn = page.getByTestId('learn');
  await expect(learn.getByTestId('checklist').locator('li li')).toHaveCount(13);
  await learn.getByRole('tab', { name: 'Risks' }).click();
  await expect(learn.getByTestId('risks').locator('> li')).toHaveCount(3);
  await expect(learn.getByTestId('risks').locator('> li').first()).toContainText('Imported milk powder');
  await page.screenshot({ path: `${SHOTS}/learn-risks.png` });
  await learn.getByRole('tab', { name: 'Planner role' }).click();
  await expect(learn.getByTestId('role')).toContainText('Monitor reorder points');
  await page.keyboard.press('Escape');
  await expect(learn).toHaveCount(0);
});

// ---------- Phase 2 against the built-in records (no product cloud on the Vite preview server) ----------

type Rect = { x: number; y: number; w: number; h: number };
const miniRect = (page: Page): Promise<Rect> =>
  page.evaluate(() => {
    const r = document.getElementById('minimap-view')!;
    const [x, y, w, h] = ['x', 'y', 'width', 'height'].map((k) => Number(r.getAttribute(k)));
    return { x, y, w, h };
  });
const siteDot = (page: Page, id: string) =>
  page.evaluate((id) => {
    const c = document.querySelector(`[data-testid="minimap"] [data-site="${id}"] circle`)!;
    return { u: Number(c.getAttribute('cx')), w: Number(c.getAttribute('cy')) };
  }, id);
const contains = (r: Rect, p: { u: number; w: number }) => p.u >= r.x && p.u <= r.x + r.w && p.w >= r.y && p.w <= r.y + r.h;

test('recall trace highlights the batch path and checkpoints; exiting restores the selection and framing', async ({ page }) => {
  await open(page);
  await expect(page.getByTestId('cloud-status')).toHaveAttribute('data-state', 'local');
  await stepTo(page, 'evt-fac-fill-01');
  await inspect(page, 'uht-unit');
  await expect(page.locator('#inspector-title')).toHaveText('UHT treatment unit');
  await page.waitForTimeout(1000);
  const before = await view(page);

  await page.getByTestId('trace-toggle').click();
  const panel = page.getByTestId('trace-panel');
  await expect(panel).toBeVisible();
  await expect(page.getByTestId('inspector')).toHaveCount(0);
  await expect(panel.getByTestId('trace-not-retail')).toBeVisible(); // earlier checkpoints stay visible before retail
  await expect(page.locator('.pin-layer')).toHaveAttribute('data-trace', '1');
  await expect(page.locator('.pin[data-in-trace="1"]')).toHaveCount(4); // warehouse, mixing, UHT, filler
  await expect(page.locator('#pin-raw-milk-silo')).not.toHaveAttribute('data-in-trace', '1'); // the farm is not in this batch
  await expect(page.getByTestId('minimap-trace')).toHaveCount(4);

  await stepTo(page, 'evt-consumer-view-01');
  await expect(panel.getByTestId('trace-not-retail')).toHaveCount(0);
  await expect(panel.locator('[data-testid="trace-links"] [data-status="linked"]')).toHaveCount(8);
  await expect(panel.getByTestId('trace-act')).toContainText('CASE-889-0175, CASE-889-0176');
  await expect(panel.getByTestId('trace-act')).toContainText('CASE-889-0174');
  await expect(panel.getByTestId('trace-act')).toContainText('Leave case CASE-887-0412 alone');
  await expect(page.locator('.pin[data-in-trace="1"]')).toHaveCount(11);
  await expect(page.getByTestId('minimap-trace')).toHaveCount(10);
  await page.waitForTimeout(1000);
  await page.screenshot({ path: `${SHOTS}/recall-trace.png` });

  await panel.getByTestId('trace-exit').click();
  await expect(panel).toHaveCount(0);
  await expect(page.locator('#inspector-title')).toHaveText('UHT treatment unit');
  await page.waitForTimeout(1100);
  const after = await view(page);
  expect(after.zoom / before.zoom).toBeCloseTo(1, 2);
  expect(Math.abs(after.x - before.x)).toBeLessThan(0.5);
  expect(Math.abs(after.y - before.y)).toBeLessThan(0.5);
});

test('the mini-map box shows the camera footprint during manual and guided navigation', async ({ page }) => {
  await open(page);
  await pause(page);
  await page.waitForTimeout(800);
  const all = await miniRect(page);
  for (const id of ['farm', 'factory', 'depot', 'store', 'consumer']) expect(contains(all, await siteDot(page, id))).toBe(true);

  // Guided: a stage button flies the camera; the box shrinks onto that stage.
  await page.locator('#stage-store').click();
  await page.waitForTimeout(1100);
  const store = await miniRect(page);
  expect(store.w).toBeLessThan(all.w / 2);
  expect(contains(store, await siteDot(page, 'store'))).toBe(true);
  expect(contains(store, await siteDot(page, 'farm'))).toBe(false);
  await page.screenshot({ path: `${SHOTS}/minimap-store.png` });

  // Manual: dragging the scene moves the box the other way, inside the map's bounds.
  const canvas = page.locator('canvas');
  const box = (await canvas.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + 220, box.y + box.height / 2, { steps: 8 });
  await page.mouse.up();
  await page.waitForTimeout(200);
  const dragged = await miniRect(page);
  expect(dragged.x).toBeLessThan(store.x - 1);
  expect(dragged.w).toBeCloseTo(store.w, 3);
  const vb = (await page.getByTestId('minimap').getAttribute('viewBox'))!.split(' ').map(Number);
  expect(dragged.x + dragged.w).toBeGreaterThan(vb[0]); // the box always overlaps the map
  expect(dragged.x).toBeLessThan(vb[0] + vb[2]);
});

test('the EN/VI switch translates the page, starts in English and remembers the choice', async ({ page }) => {
  const vi = JSON.parse(readFileSync('src/i18n/vi.json', 'utf8')) as Record<string, string>;
  const errors = await open(page);
  const sw = page.getByTestId('lang-switch');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(sw.getByRole('button', { name: 'English' })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByTestId('simulated-badge')).toHaveText('Simulated batch data');
  await stepTo(page, 'evt-fac-uht-01'); // in English, so the step helpers find their buttons

  await sw.getByRole('button', { name: 'Tiếng Việt' }).click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'vi');
  await expect(page.getByTestId('simulated-badge')).toHaveText(vi['Simulated batch data']);
  await expect(page.getByRole('button', { name: vi['Next event'] })).toBeVisible();
  await expect(page.locator('#stage-factory')).toContainText(vi['Factory']);
  await page.locator('#pin-uht-unit').click();
  await expect(page.locator('#inspector-title')).toHaveText(vi['UHT treatment unit']);
  await page.waitForTimeout(1000);
  await page.screenshot({ path: `${SHOTS}/vietnamese.png` });

  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('lang', 'vi'); // remembered
  await expect(page.getByTestId('simulated-badge')).toHaveText(vi['Simulated batch data']);
  await page.getByTestId('lang-switch').getByRole('button', { name: 'English' }).click();
  await expect(page.getByTestId('simulated-badge')).toHaveText('Simulated batch data');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  expect(errors).toEqual([]);
});
