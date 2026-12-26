import { expect, test, type Page } from '@playwright/test';
import { details, open, state, stepTo, still, words } from './helpers';

const title = (page: Page) => page.locator('#inspector-title');
/** What lies on top at the middle of an element: itself or something inside it, unless a panel covers it. */
const onTop = (page: Page, css: string) =>
  page.locator(css).evaluate((e) => {
    const r = e.getBoundingClientRect();
    const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return e.contains(top) ? 'itself' : (top?.closest('[id]')?.id ?? 'nothing');
  });

for (const reducedMotion of ['reduce', 'no-preference'] as const)
  test(`opening something always moves the focus to the panel’s title (motion: ${reducedMotion})`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion });
    await open(page);
    await stepTo(page, 'evt-fac-lab-01');
    // The van and its checkpoint share one name.
    await page.locator('#dock-vehicles').click();
    const show = page.getByTestId('vehicle-delivery-van').getByRole('button', { name: 'Show in the scene' });
    await show.press('Enter');
    await expect(title(page)).toBeFocused();
    await page.locator('#dock-vehicles').click();
    await show.press('Enter'); // the same van again
    await expect(title(page)).toBeFocused();
    await page.getByRole('button', { name: 'Next event' }).click(); // away from the panel
    await stepTo(page, 'evt-dc-van-depart-01');
    await page.getByRole('button', { name: 'Open its record' }).press('Enter');
    await expect(page.locator('#tab-payload')).toHaveAttribute('aria-selected', 'true');
    await expect(title(page)).toBeFocused();
    // Two records of one checkpoint.
    await page.getByRole('button', { name: 'Fewer details' }).click();
    await page.locator('#side-table').getByRole('button', { name: /^Records/ }).click();
    await page.locator('#row-evt-fac-intake-01').press('Enter');
    await expect(title(page)).toBeFocused();
    await page.getByRole('button', { name: 'Fewer details' }).click();
    await page.locator('#row-evt-fac-lab-01').press('Enter');
    await expect(title(page)).toBeFocused();
    // The ‹ › buttons keep the focus, so they can be pressed again.
    await page.getByRole('button', { name: 'Next checkpoint' }).press('Enter');
    await expect(page.getByRole('button', { name: 'Next checkpoint' })).toBeFocused();
  });

test.describe('closing', () => {
  test.use({ reducedMotion: 'reduce' });

  test('a button closes a full page and gives back the panel and the shot behind it', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 }); // a phone has no Escape key
    await open(page);
    await page.locator('#menu-toggle').click();
    await page.locator('#dock-checkpoints').click();
    await page.locator('#list-raw-milk-silo').click();
    await page.locator('#menu-toggle').click();
    await page.locator('#dock-checks').click();
    await expect(page.locator('#page-title')).toHaveText('Checks');
    await page.locator('#page').getByRole('button', { name: 'Close', exact: true }).click();
    await expect(page.locator('#page')).toHaveCount(0);
    expect(await state(page)).toMatchObject({ selected: 'raw-milk-silo', drawerOpen: true, shot: 'medium' });
    await expect(page.locator('#menu-toggle')).toBeFocused();
  });

  test('the buttons that close the recall trace and the list hand the focus back', async ({ page }) => {
    await open(page);
    await page.locator('#trace-toggle').press('Enter');
    await page.getByTestId('trace-exit').press('Enter');
    await expect(page.locator('#trace-toggle')).toBeFocused();
    await page.locator('#dock-checkpoints').press('Enter');
    await page.getByRole('button', { name: 'Close list' }).press('Enter');
    await expect(page.locator('#dock-checkpoints')).toBeFocused();
  });

  test('Escape closes the list on top before the panel under it', async ({ page }) => {
    await open(page);
    await page.locator('#row-farm-tanker').click();
    await page.locator('#dock-checkpoints').click();
    await page.keyboard.press('Escape');
    expect(await state(page)).toMatchObject({ listOpen: false, vehicle: 'farm-tanker', drawerOpen: true });
    await page.keyboard.press('Escape');
    expect(await state(page)).toMatchObject({ vehicle: null, drawerOpen: false });
  });

  test('closing a checkpoint opened from Learn opens no list, and closing a record leaves no row marked', async ({ page }) => {
    await open(page);
    await page.locator('#dock-learn').click();
    await page.getByRole('tab', { name: /risks/i }).click();
    await page.getByRole('dialog').getByRole('button', { name: /Ingredient warehouse/ }).first().click();
    await expect(title(page)).toHaveText('Ingredient warehouse');
    await page.keyboard.press('Escape');
    expect(await state(page)).toMatchObject({ drawerOpen: false, listOpen: false });
    await expect(page.locator('#pin-ingredient-warehouse')).toBeFocused();

    await stepTo(page, 'evt-fac-intake-01');
    await page.locator('#side-table').getByRole('button', { name: /^Records/ }).click();
    const row = page.locator('#row-evt-fac-intake-01');
    await row.click();
    await page.getByRole('button', { name: 'Fewer details' }).click();
    await expect(row).toHaveAttribute('aria-current', 'true');
    await page.getByTestId('inspector-close').click();
    await expect(row).not.toHaveAttribute('aria-current', 'true');
  });
});

test.describe('a full page', () => {
  test.use({ reducedMotion: 'reduce' });

  test('Recall trace and AI ideas come back from under a page instead of switching off', async ({ page }) => {
    await open(page);
    for (const id of ['trace-toggle', 'dock-ai']) {
      const button = page.locator(`#${id}`);
      await button.click();
      await expect(button).toHaveAttribute('aria-pressed', 'true');
      await page.locator('#dock-vehicles').click();
      await expect(button).toHaveAttribute('aria-pressed', 'false'); // the page is what shows now
      await button.click();
      await expect(page.locator('#page')).toHaveCount(0);
      await expect(button).toHaveAttribute('aria-pressed', 'true');
      await button.click();
      await expect(button).toHaveAttribute('aria-pressed', 'false');
    }
  });

  for (const [width, height] of [[1440, 900], [390, 844]])
    test(`the "not saved" notice covers no title or filter at ${width}×${height}`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await page.route('**/api/twin/**', (r) => (r.request().method() === 'GET' ? r.fulfill({ json: { events: [] } }) : r.fulfill({ status: 500, json: { error: 'down' } })));
      await open(page);
      await page.getByRole('button', { name: 'Next event' }).click();
      await expect(page.getByTestId('cloud-error')).toBeVisible();
      if (width < 768) await page.locator('#menu-toggle').click();
      await page.locator('#dock-vehicles').click();
      await expect(page.getByTestId('cloud-error')).toBeVisible();
      expect(await onTop(page, '#page-title')).toBe('itself');
      expect(await onTop(page, '#page [role="group"] button >> nth=0')).toBe('itself');
    });
});

test.describe('without 3D', () => {
  test.use({ reducedMotion: 'reduce' });

  test('the checkpoint list gives way to a full page and comes back after it', async ({ page }) => {
    await open(page, '/?webgl=fail');
    await expect(page.locator('#checkpoint-list')).toBeVisible();
    await page.locator('#dock-checks').click();
    for (const css of ['#page-title', '#page [role="group"] button >> nth=0', '[data-testid="check-list"] > li >> nth=0']) expect(await onTop(page, css)).toBe('itself');
    await page.keyboard.press('Escape');
    await expect(page.locator('#checkpoint-list')).toBeVisible();
  });

  test('no button asks for a camera that is not there', async ({ page }) => {
    await open(page, '/?webgl=fail');
    await page.locator('#list-uht-unit').click();
    await expect(page.getByRole('button', { name: 'More details' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'See it up close' })).toHaveCount(0);
    await page.locator('#row-farm-tanker').click();
    await expect(title(page)).toHaveText('NutiMilk tanker');
    await expect(page.getByRole('button', { name: 'Follow' })).toHaveCount(0);
  });

  for (const width of [1440, 800])
    test(`a first visit can read the walkthrough and reach its buttons at ${width} px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await open(page, '/?webgl=fail', { tour: true });
      await expect(page.getByTestId('walk-title')).toBeVisible();
      for (const id of ['walk-close', 'walk-next']) expect(await onTop(page, `[data-testid="${id}"]`)).toBe('itself');
    });
});

test.describe('room for the words', () => {
  test.use({ reducedMotion: 'reduce' });

  for (const lang of ['en', 'vi'] as const)
    for (const [width, height] of [[1440, 900], [1024, 768]])
      test(`the card that says where the batch is never cuts its answer at ${width}×${height} (${lang})`, async ({ page }) => {
        await page.setViewportSize({ width, height });
        await open(page, '/', { lang });
        const next = page.getByRole('button', { name: words(lang)('Next event') });
        for (let i = 0; i < 16; i++) {
          const cut = await page.locator('#kpi-now').evaluate((card) =>
            [...card.querySelectorAll('span:not(.sr-only)')].filter((e) => e.clientWidth && (e.scrollWidth > e.clientWidth || e.scrollHeight > e.clientHeight)).map((e) => e.textContent),
          );
          expect.soft(cut).toEqual([]);
          if (await next.isEnabled()) await next.click();
        }
      });

  for (const width of [1024, 1050, 1100])
    test(`the whole walkthrough bar fits at ${width} px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 768 });
      await open(page, '/', { tour: true });
      for (const id of ['walk-close', 'walk-next']) {
        const [button, bar] = [(await page.getByTestId(id).boundingBox())!, (await page.locator('#walk-controls').boundingBox())!];
        expect(button.x).toBeGreaterThanOrEqual(bar.x);
        expect(button.x + button.width).toBeLessThanOrEqual(bar.x + bar.width);
      }
    });

  for (const [width, height] of [[768, 730], [900, 700], [800, 600], [820, 860]])
    test(`a vehicle’s panel shows its load and route at ${width}×${height}, clear of the zoom buttons`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await open(page);
      await page.locator('#search-toggle, #search-input').first().click();
      await page.locator('#search-input').fill('delivery van');
      await page.locator('#hit-vehicle-delivery-van').click();
      const rows = page.getByTestId('inspector-panel').locator('dl > div');
      for (const i of [0, 1]) await expect(rows.nth(i)).toBeInViewport({ ratio: 0.95 });
      for (const name of ['Zoom in', 'Zoom out']) {
        const box = (await page.getByRole('button', { name }).boundingBox())!;
        const hit = await page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.closest('button')?.getAttribute('aria-label') ?? null, [box.x + box.width / 2, box.y + box.height / 2]);
        expect(hit).toMatch(new RegExp(name));
      }
    });

  test('on a phone, AI ideas answers with the list of checkpoints, because the whole map shows no markers', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await open(page);
    await page.getByRole('button', { name: 'Zoom out one shot' }).click();
    await page.locator('#menu-toggle').click();
    await page.locator('#dock-ai').click();
    await expect(page.locator('#checkpoint-list')).toContainText('AI idea');
    await page.locator('#list-uht-unit').click();
    await expect(page.locator('#tab-ai')).toHaveAttribute('aria-selected', 'true');
    await page.locator('#menu-toggle').click();
    await page.locator('#dock-ai').click(); // off again: nothing to list
    await expect(page.locator('#checkpoint-list')).toHaveCount(0);
  });

  for (const lang of ['en', 'vi'] as const)
    test(`on a phone, the silo’s small sheet shows the whole temperature and says the milk is not in the carton (${lang})`, async ({ page }) => {
      await page.setViewportSize({ width: 390, height: 844 });
      await open(page, '/', { lang });
      await page.locator('#menu-toggle').click();
      await page.locator('#dock-checkpoints').click();
      await page.locator('#list-raw-milk-silo').click();
      await still(page);
      const panel = (await page.getByTestId('inspector-panel').boundingBox())!;
      for (const x of [page.getByTestId('farm-banner'), page.getByTestId('kpi-value').first()]) {
        const box = (await x.boundingBox())!;
        expect(box.y).toBeGreaterThanOrEqual(panel.y);
        expect(box.y + box.height).toBeLessThanOrEqual(panel.y + panel.height);
      }
    });

  test('every link in the full panel is tall enough to press', async ({ page }) => {
    await open(page);
    await stepTo(page, 'evt-fac-uht-01');
    await page.locator('#pin-uht-unit').click();
    await details(page);
    for (const tab of ['overview', 'payload', 'ai']) {
      await page.locator(`#tab-${tab}`).click();
      const low = await page.getByTestId('inspector-panel').evaluate((p) =>
        [...p.querySelectorAll('button, summary')].map((e) => [e.textContent!.trim().slice(0, 40), Math.round(e.getBoundingClientRect().height)] as const).filter(([, h]) => h < 24),
      );
      expect.soft(low, tab).toEqual([]);
    }
  });

  test('once every event has happened, Replay says so in words', async ({ page }) => {
    await open(page);
    const replay = page.getByRole('button', { name: 'Replay journey' });
    await expect(replay).not.toContainText('Replay');
    await stepTo(page, 'evt-consumer-view-01');
    await expect(replay).toContainText('Replay journey');
    for (const width of [1440, 1024]) {
      await page.setViewportSize({ width, height: 768 });
      expect(await page.locator('#stage-bar').evaluate((e) => e.scrollWidth <= e.clientWidth)).toBe(true);
    }
  });
});
