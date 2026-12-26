import { expect, test, type Page } from '@playwright/test';
import { groundAt, toPixel } from '../src/scene/camera';
import { freeArea, open, outline, pause, state, stepTo, still, view, words } from './helpers';

const site = (page: Page) => page.getByLabel('Go to a site');
const zoom = (page: Page, way: 'in' | 'out') => page.getByRole('button', { name: `Zoom ${way} one shot` });
const openVehicle = async (page: Page, id: string) => {
  await page.locator('#dock-vehicles').click();
  await page.getByTestId(`vehicle-${id}`).getByRole('button', { name: 'Show in the scene' }).click();
};
/** The middle of an element lies where no bar or panel covers the scene. */
const inView = async (page: Page, css: string) => {
  await expect(page.locator(css)).toBeVisible();
  const free = await freeArea(page);
  const box = (await page.locator(css).boundingBox())!;
  const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
  expect(x).toBeGreaterThan(free.left);
  expect(x).toBeLessThan(free.right);
  expect(y).toBeGreaterThan(free.top);
  expect(y).toBeLessThan(free.bottom);
};
const VEHICLE = '[data-testid="vehicle-frame"]';

test.describe('one answer to "which site is this?"', () => {
  test.use({ reducedMotion: 'reduce' });

  test('the same site can be picked again after a look at the whole map', async ({ page }) => {
    await open(page);
    await site(page).selectOption('depot');
    expect((await state(page)).shot).toBe('wide');
    await page.getByRole('button', { name: 'Fit all: the whole landscape' }).click();
    await expect(site(page)).toHaveValue(''); // the whole journey is what shows
    await site(page).selectOption('depot');
    expect((await state(page)).shot).toBe('wide');
  });

  test('a vehicle’s site is where it is: panel, site list and tracker agree before and after a trip', async ({ page }) => {
    await open(page);
    await pause(page);
    const at = async (id: string, name: string) => {
      await expect(page.getByTestId('inspector-stage')).toContainText(name);
      await expect(site(page)).toHaveValue(id);
      await expect(page.locator('#stage-bar [aria-current="step"]')).toHaveAttribute('id', `stage-${id}`);
    };
    await openVehicle(page, 'depot-truck');
    await at('factory', 'Factory');
    await stepTo(page, 'evt-dc-dock-01');
    await at('depot', 'Depot');
    await openVehicle(page, 'delivery-van');
    await at('depot', 'Depot');
    await stepTo(page, 'evt-van-arrive-01');
    await at('store', 'Store');
    await expect(page.locator('#stage-store')).toContainText('The batch is here');
  });
});

test.describe('the camera stays with what was chosen', () => {
  test.use({ reducedMotion: 'reduce' });

  test('one shot further out still shows the vehicle, wherever it is by then', async ({ page }) => {
    await open(page);
    await pause(page);
    await openVehicle(page, 'depot-truck'); // it is still at the factory
    await zoom(page, 'out').click();
    expect((await state(page)).shot).toBe('wide');
    await still(page);
    await inView(page, VEHICLE);
    await stepTo(page, 'evt-dc-dock-01'); // and now at the depot
    await still(page);
    await inView(page, VEHICLE);
    await stepTo(page, 'evt-consumer-view-01');
    await openVehicle(page, 'delivery-van'); // parked at the store
    await zoom(page, 'out').click();
    await still(page);
    await inView(page, VEHICLE);
    await page.locator('#dock-checkpoints').click();
    await page.locator('#list-delivery-van').click(); // its checkpoint rides along with it
    await zoom(page, 'out').click();
    await still(page);
    await inView(page, '#pin-delivery-van');
  });

  test('a tanker that drives off the map leaves the farm in view, and Replay brings it back', async ({ page }) => {
    await open(page);
    await pause(page);
    await page.locator('#row-farm-tanker').click();
    await still(page);
    await inView(page, VEHICLE);
    await stepTo(page, 'evt-fac-intake-01');
    await expect(page.locator(VEHICLE)).toBeHidden();
    await still(page);
    expect((await state(page)).shot).toBe('wide');
    await inView(page, '#pin-raw-milk-silo');
    await zoom(page, 'in').click(); // the buttons still work
    await still(page);
    await inView(page, '#pin-raw-milk-silo');
    expect((await state(page)).shot).toBe('medium');
    await page.getByRole('button', { name: 'Medium wide shot' }).click();
    await zoom(page, 'out').click();
    await page.getByRole('button', { name: 'Replay journey' }).click();
    await still(page);
    await inView(page, VEHICLE);
  });

  for (const id of ['carton-qr', 'shopper-phone'])
    test(`the ${id} checkpoint stays in the picture as the story moves on`, async ({ page }) => {
      await open(page);
      await stepTo(page, 'evt-store-shelf-01');
      await page.locator('#dock-checkpoints').click();
      await page.locator(`#list-${id}`).click();
      for (const event of ['evt-consumer-scan-01', 'evt-consumer-view-01']) {
        await stepTo(page, event);
        await still(page);
        await inView(page, `#pin-${id}`);
      }
    });

  test('a view you dragged to stays when the side panel closes', async ({ page }) => {
    await open(page);
    await pause(page);
    await page.locator('#dock-checkpoints').click();
    await page.locator('#list-uht-unit').click();
    await still(page);
    await page.mouse.move(700, 500);
    await page.mouse.down();
    await page.mouse.move(560, 430, { steps: 6 });
    await page.mouse.up();
    const dragged = await view(page);
    await page.getByTestId('inspector-close').click();
    await still(page);
    expect(await view(page)).toEqual(dragged);
  });

  test('only a left click opens what it lands on', async ({ page }) => {
    await open(page);
    await pause(page);
    await site(page).selectOption({ label: 'Whole journey' });
    await still(page);
    await page.locator('#row-farm-tanker').click();
    await still(page);
    const box = (await page.locator(VEHICLE).boundingBox())!;
    const before = await view(page);
    await page.getByTestId('inspector-close').click();
    await still(page);
    const after = await view(page);
    // The same spot on the tanker, now that the camera has moved over.
    const size = { width: 1440, height: 900 };
    const { x, y } = toPixel(after, size, groundAt(before, size, box.x + box.width / 2, box.y + box.height / 2));
    for (const button of ['right', 'middle'] as const) {
      await page.mouse.click(x, y, { button });
      expect(await state(page), button).toMatchObject({ drawerOpen: false, vehicle: null, selected: null });
    }
    await page.mouse.click(x, y);
    expect(await state(page)).toMatchObject({ drawerOpen: true, vehicle: 'farm-tanker' });
  });
});

test('at double speed the camera keeps up with the van', async ({ page }) => {
  await open(page);
  await stepTo(page, 'evt-dc-van-depart-01');
  await openVehicle(page, 'delivery-van');
  await still(page);
  await page.getByRole('button', { name: 'Play at double speed' }).click();
  const xs = await page.evaluate(async (css) => {
    const out: number[] = [];
    for (const start = performance.now(); performance.now() - start < 3500; ) {
      await new Promise(requestAnimationFrame);
      const r = document.querySelector(css)!.getBoundingClientRect();
      out.push(Math.hypot(r.x + r.width / 2, 0), r.y + r.height / 2);
    }
    return out;
  }, VEHICLE);
  const spread = (from: number) => {
    const line = xs.filter((_, i) => i % 2 === from);
    return Math.max(...line.map((v) => Math.abs(v - line[0])));
  };
  expect(spread(0)).toBeLessThan(40); // the old follow step drifted 58 px and 78 px
  expect(spread(1)).toBeLessThan(40);
});

test.describe('the mini-map’s outline', () => {
  test.use({ reducedMotion: 'reduce' });
  const width = async (page: Page) => (await outline(page)).w;

  test('comes back after the checkpoint list was open', async ({ page }) => {
    await open(page);
    await expect.poll(() => width(page)).toBeGreaterThan(0);
    await page.locator('#dock-checkpoints').click();
    await expect(page.getByTestId('minimap')).toHaveCount(0);
    await page.getByRole('button', { name: words('en')('Close list') }).click();
    await expect.poll(() => width(page)).toBeGreaterThan(0);
  });

  test('shows in the walkthrough on a short window, where the mini-map was not there at first', async ({ page }) => {
    await page.setViewportSize({ width: 1366, height: 650 });
    await open(page);
    await expect(page.getByTestId('minimap')).toHaveCount(0);
    await page.locator('#watch-journey').click();
    await expect.poll(() => width(page)).toBeGreaterThan(0);
  });
});

test.describe('the low view of one site', () => {
  test.use({ reducedMotion: 'reduce' });
  const now = (page: Page) => page.locator('#stage-bar [aria-current="step"]');

  test('is where the page opens, and All is the view from above', async ({ page }) => {
    await open(page);
    await pause(page);
    await still(page);
    expect((await state(page)).shot).toBe('wide');
    await expect(now(page)).toHaveAttribute('id', 'stage-factory'); // where the batch is
    expect((await view(page)).low).toBe(1);
    await page.getByRole('button', { name: /^Fit all/ }).click();
    await still(page);
    expect((await view(page)).low).toBe(0);
  });

  test('moves on with the batch from site to site', async ({ page }) => {
    await open(page);
    await stepTo(page, 'evt-dc-van-depart-01');
    await expect(now(page)).toHaveAttribute('id', 'stage-depot');
    await still(page);
    const depot = await view(page);
    await stepTo(page, 'evt-consumer-view-01');
    await expect(now(page)).toHaveAttribute('id', 'stage-consumer');
    await still(page);
    expect((await view(page)).x).toBeGreaterThan(depot.x + 10);
  });

  test('stays on a site the viewer picked', async ({ page }) => {
    await open(page);
    await pause(page);
    await page.locator('#stage-farm').click();
    await still(page);
    const farm = await view(page);
    await stepTo(page, 'evt-dc-van-depart-01');
    await still(page);
    await expect(now(page)).toHaveAttribute('id', 'stage-farm');
    expect(await view(page)).toEqual(farm);
  });
});
