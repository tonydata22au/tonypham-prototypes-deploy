import { expect, test, type Page } from '@playwright/test';
import { BATCH_ID, EVENTS, OTHER_BATCH_ID } from '../src/data/fixture';

// These tests share one KV store and run in order: each builds on the batch state the last one left.
test.describe.configure({ mode: 'serial' });

const SHOTS = process.env.SHOTS_DIR ?? 'docs/screenshots';
type State = { released: string[]; simSec: number; source: string; cloud: { state: string } };
const state = (page: Page) => page.evaluate(() => (window as unknown as { __growplusState: () => State }).__growplusState());
const api = (batch: string) => `/api/twin/${batch}`;

async function open(page: Page) {
  await page.addInitScript(() => localStorage.setItem('growplus-tour-done', '1'));
  await page.goto('/');
  await expect(page.getByTestId('cloud-status')).toHaveAttribute('data-state', 'ok');
  await page.getByRole('button', { name: 'Pause', exact: true }).click();
}
async function next(page: Page, times: number) {
  for (let i = 0; i < times; i++) await page.getByRole('button', { name: 'Next event' }).click();
}
async function stored(page: Page) {
  const r = await page.request.get(api(BATCH_ID));
  const ids = ((await r.json()).events as Array<{ eventId: string }>).map((e) => e.eventId);
  expect(new Set(ids).size).toBe(ids.length); // never two copies of one event
  return ids;
}

test('API: GET, POST, retry, conflict, unknown batch and malformed events', async ({ request }) => {
  const sample = { ...EVENTS.find((e) => e.type === 'uht_treated')!, batchId: OTHER_BATCH_ID, eventId: 'evt-887-uht-01' };
  expect(await (await request.get(api(OTHER_BATCH_ID))).json()).toMatchObject({ count: 0, events: [] });

  const created = await request.post(api(OTHER_BATCH_ID), { data: sample });
  expect(created.status()).toBe(201);
  const retry = await request.post(api(OTHER_BATCH_ID), { data: sample });
  expect(retry.status()).toBe(200);
  expect((await retry.json()).status).toBe('duplicate');
  expect((await (await request.get(api(OTHER_BATCH_ID))).json()).count).toBe(1);

  const conflict = await request.post(api(OTHER_BATCH_ID), { data: { ...sample, source: 'Another device' } });
  expect(conflict.status()).toBe(409);
  expect(await conflict.json()).toMatchObject({ error: 'conflict', eventId: 'evt-887-uht-01' });

  for (const r of [await request.get(api('NTF-0000-000')), await request.post(api('NTF-0000-000'), { data: sample })]) {
    expect(r.status()).toBe(404);
    expect(await r.json()).toMatchObject({ error: 'unknown_batch', batchId: 'NTF-0000-000' });
  }
  const badJson = await request.post(api(OTHER_BATCH_ID), { data: Buffer.from('{not json'), headers: { 'content-type': 'application/json' } });
  expect([badJson.status(), (await badJson.json()).error]).toEqual([400, 'invalid_json']);
  const badEvent = await request.post(api(OTHER_BATCH_ID), { data: { eventId: 'evt-x-01' } });
  expect(badEvent.status()).toBe(400);
  expect((await badEvent.json()).issues.length).toBeGreaterThanOrEqual(5);
  expect((await request.delete(api(OTHER_BATCH_ID))).status()).toBe(405);
  expect((await (await request.get(api(BATCH_ID))).json()).count).toBe(0); // the demo batch is untouched
});

test('the page saves each event to the cloud; the drawer and phone read the saved records', async ({ page }) => {
  await open(page);
  await next(page, 4); // intake, lab, blend, UHT
  await expect.poll(async () => (await state(page)).released.includes('evt-fac-uht-01')).toBe(true);
  expect(await stored(page)).toEqual(['evt-fac-intake-01', 'evt-fac-lab-01', 'evt-fac-blend-01', 'evt-fac-uht-01']);
  await expect(page.getByTestId('event-count')).toHaveText('4 of 15 batch events recorded');
  await page.locator('#pin-uht-unit').click();
  await page.getByRole('tab', { name: 'Data record' }).click();
  await expect(page.getByTestId('measurement')).toContainText('137 °C');
  await page.getByRole('tab', { name: 'Phone view' }).click();
  await expect(page.getByTestId('phone-journey').locator('li')).toHaveCount(4);
});

test('reload continues from the records saved in the cloud', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('growplus-tour-done', '1'));
  await page.goto('/');
  await expect(page.getByTestId('cloud-status')).toHaveAttribute('data-state', 'ok');
  await expect(page.getByTestId('event-count')).toHaveText('4 of 15 batch events recorded');
  const s = await state(page);
  expect(s.simSec).toBeGreaterThanOrEqual(24);
  expect(s.released).toContain('evt-fac-uht-01');
});

test('a failed request keeps the loaded records on screen; a retry saves each event once', async ({ page }) => {
  await open(page);
  await page.route('**/api/twin/**', (route) => (route.request().method() === 'POST' ? route.abort('failed') : route.continue()));
  await next(page, 2); // filling and case packing happen while the cloud is unreachable
  const banner = page.getByTestId('cloud-error');
  await expect(banner).toBeVisible();
  await expect(banner).toContainText('2 new records are waiting');
  await expect(page.getByTestId('cloud-status')).toHaveAttribute('data-state', 'error');
  await expect(page.getByTestId('event-count')).toHaveText('4 of 15 batch events recorded'); // nothing loaded is lost
  await page.locator('#pin-uht-unit').click();
  await page.getByRole('tab', { name: 'Data record' }).click();
  await expect(page.getByTestId('measurement')).toContainText('137 °C');
  await page.screenshot({ path: `${SHOTS}/cloud-failure.png` });

  await page.unroute('**/api/twin/**');
  await banner.getByRole('button', { name: 'Try again now' }).click();
  await expect(banner).toHaveCount(0);
  await expect(page.getByTestId('event-count')).toHaveText('6 of 15 batch events recorded');
  expect(await stored(page)).toHaveLength(6);
});

test('a failed read on page load is shown, and the retry button reads again', async ({ page }) => {
  let fail = true;
  await page.route('**/api/twin/**', (route) =>
    fail && route.request().method() === 'GET'
      ? route.fulfill({ status: 500, contentType: 'application/json', body: JSON.stringify({ error: 'outage', message: 'Simulated outage.' }) })
      : route.continue(),
  );
  await page.addInitScript(() => localStorage.setItem('growplus-tour-done', '1'));
  await page.goto('/');
  await expect(page.getByTestId('cloud-error')).toContainText('Simulated outage.');
  fail = false;
  await page.getByTestId('cloud-error').getByRole('button', { name: 'Try again now' }).click();
  await expect(page.getByTestId('cloud-status')).toHaveAttribute('data-state', 'ok');
  await expect(page.getByTestId('event-count')).toHaveText('6 of 15 batch events recorded');
});

test('replay sends the same events again and the cloud keeps one copy of each', async ({ page }) => {
  await open(page);
  await page.getByRole('button', { name: 'Replay journey' }).click();
  await page.getByRole('button', { name: 'Pause', exact: true }).click();
  const duplicates: number[] = [];
  page.on('response', (r) => r.request().method() === 'POST' && duplicates.push(r.status()));
  await next(page, 6);
  await expect(page.getByTestId('event-count')).toHaveText('6 of 15 batch events recorded');
  expect(duplicates.length).toBe(6);
  expect(duplicates.every((s) => s === 200)).toBe(true); // 200 = already saved; 201 would be a new copy
  expect(await stored(page)).toHaveLength(6);
});

test('recall trace on cloud records highlights the whole route and restores the view on exit', async ({ page }) => {
  await open(page);
  await next(page, 9); // the 9 batch events after case packing
  await expect(page.getByRole('button', { name: 'Next event' })).toBeDisabled();
  await expect.poll(async () => (await stored(page)).length).toBe(15);
  await page.getByTestId('trace-toggle').click();
  const panel = page.getByTestId('trace-panel');
  await expect(panel).toContainText('15 batch records from the product cloud');
  await expect(panel.locator('[data-testid="trace-links"] [data-status="linked"]')).toHaveCount(8);
  await expect(page.getByTestId('minimap-trace')).toHaveCount(10);
  await page.keyboard.press('Escape');
  await expect(panel).toHaveCount(0);
  await expect(page.getByTestId('trace-toggle')).toBeFocused();
});
