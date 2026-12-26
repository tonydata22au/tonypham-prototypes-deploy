import { expect, test, type Page } from '@playwright/test';
import { buriedMarkers, coveredNames, details, open, state, stepTo, still, words } from './helpers';

const LANGS = ['en', 'vi'] as const;

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });

  /** What hides the chosen checkpoint's name, looked up at five points along it. */
  const chosenNameHiddenBy = async (page: Page) => {
    await still(page);
    return page.evaluate(() => {
      const label = document.querySelector<HTMLElement>('.pin[aria-pressed="true"] .pin-label')!;
      const r = label.getBoundingClientRect();
      label.style.pointerEvents = 'auto'; // names let taps through; for this look-up they must not
      const tops = [0.04, 0.27, 0.5, 0.73, 0.96].map((f) => document.elementFromPoint(r.left + r.width * f, r.top + r.height / 2));
      label.style.pointerEvents = '';
      return tops.filter((e) => e !== label).map((e) => `${label.textContent} is under ${e ? (e.closest('[id]')?.id ?? e.tagName) : 'the edge of the window'}`);
    });
  };

  for (const lang of LANGS) {
    const say = words(lang);

    test(`the bars leave most of the screen to the scene (${lang})`, async ({ page }) => {
      await open(page, '/', { lang });
      const bars = await page.evaluate(() => document.getElementById('app-header')!.offsetHeight + document.getElementById('stage-bar')!.offsetHeight);
      expect(bars).toBeLessThanOrEqual(150); // of 844 px
    });

    test(`the name of the chosen checkpoint can be read, with a small and a full panel (${lang})`, async ({ page }) => {
      await open(page, '/', { lang });
      await page.locator('#menu-toggle').click();
      await page.locator('#dock-checkpoints').click();
      await page.locator('#list-milking-station').click();
      for (const full of [false, true]) {
        if (full) await details(page);
        for (let i = 0; i < 13; i++) {
          await page.getByRole('button', { name: say('Next checkpoint') }).click();
          expect(await chosenNameHiddenBy(page)).toEqual([]);
        }
      }
    });

    test(`with a sheet open, the map shows each stage’s number on its own site (${lang})`, async ({ page }) => {
      await open(page, '/', { lang });
      await expect(page.locator('.stage-name').first()).toBeVisible();
      await page.locator('#menu-toggle').click();
      await page.locator('#trace-toggle').click();
      await expect(page.getByTestId('trace-panel')).toBeVisible();
      await still(page);
      const stages = await page.locator('.stage-label').evaluateAll((labels) => {
        const spots = labels.map((l) => {
          const r = l.getBoundingClientRect();
          const [lx, ly] = ['--lx', '--ly'].map((k) => parseFloat((l as HTMLElement).style.getPropertyValue(k)));
          return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height, lx, ly };
        });
        // A label's own site is where its line would lead.
        const sites = spots.map((s) => ({ x: s.x + s.lx, y: s.y + s.ly }));
        return spots.map((s, i) => {
          const far = sites.map((q) => Math.hypot(q.x - s.x, q.y - s.y));
          return { shown: labels[i].checkVisibility({ visibilityProperty: true }), nearest: far.indexOf(Math.min(...far)) + 1, w: s.w, h: s.h };
        });
      });
      expect(stages.map((s) => s.nearest)).toEqual([1, 2, 3, 4, 5]);
      for (const s of stages) {
        expect(s.shown).toBe(true);
        expect(Math.min(s.w, s.h)).toBeGreaterThanOrEqual(24); // still big enough to tap
        expect(s.w).toBeLessThan(40); // a number, not a name
      }
      expect(await coveredNames(page)).toEqual([]);
      await expect(page.locator('[data-pin="stage-factory"]')).toHaveAccessibleName(new RegExp(say('Factory')));
    });

    test(`the outline of the chosen stage keeps clear of the names beside it (${lang})`, async ({ page }) => {
      await open(page, '/', { lang });
      for (const id of ['farm', 'factory', 'depot', 'store', 'consumer']) {
        await page.locator(`#stage-${id}`).click();
        const gap = await page.evaluate(() => {
          const on = document.querySelector('#stage-bar [aria-current="step"]')!;
          const a = on.getBoundingClientRect();
          const others = [...document.querySelectorAll('#stage-bar li button')].filter((b) => b !== on);
          return Math.min(
            ...others.map((b) => {
              const text = document.createRange();
              text.selectNodeContents(b.lastElementChild!);
              const r = text.getBoundingClientRect();
              return Math.max(r.left - a.right, a.left - r.right);
            }),
          );
        });
        expect(gap, id).toBeGreaterThanOrEqual(3);
      }
    });
  }
});

test.describe('on a computer or a tablet', () => {
  test.use({ reducedMotion: 'reduce' });

  for (const [width, height] of [[1440, 900], [1280, 720], [1024, 768], [768, 1024]])
    for (const lang of LANGS)
      test(`names and markers in the scene stay clear of the panels at ${width}×${height} (${lang})`, async ({ page }) => {
        const say = words(lang);
        await page.setViewportSize({ width, height });
        await open(page, '/', { lang });
        const check = async (where: string, chosen = '') => {
          await still(page);
          const names = (await coveredNames(page)).filter((x) => !chosen || !x.startsWith(`${chosen}: on the marker`)); // the chosen name may lie on a neighbour's marker
          expect.soft(names, where).toEqual([]);
          expect.soft(await buriedMarkers(page), where).toEqual([]);
        };
        await check('the whole map');
        await page.locator('#dock-checkpoints').click();
        await check('the whole map beside the list');
        await page.locator('#dock-checkpoints').click();
        for (let i = 0; i < 15; i++) await page.getByRole('button', { name: say('Next event') }).click();
        await page.locator('#trace-toggle').click();
        await check('the recall trace');
        await page.locator('#trace-toggle').click();
        for (const id of ['farm', 'factory', 'depot', 'store', 'consumer']) {
          await page.locator(`#stage-${id}`).click();
          await check(`stage ${id}`);
        }
        await page.locator('#dock-vehicles').click();
        await page.getByTestId('vehicle-delivery-van').getByRole('button').click();
        await page.mouse.move(1, 1); // off the scene, so it points at no marker
        await check('the van');
        await expect.soft(page.getByTestId('vehicle-label')).toBeVisible();
        await page.locator('#dock-checkpoints').click();
        await check('the checkpoint list');
        await page.locator('#list-shopper-phone').click();
        for (let i = 0; i < 26; i++) {
          if (i === 13) await details(page); // and once more round with the full panel
          await page.getByRole('button', { name: say('Next checkpoint') }).click();
          const name = (await page.locator('#inspector-title').textContent())!;
          await check(name, name);
          await page.getByRole('button', { name: say('See it up close') }).click();
          await check(`${name}, close up`, name);
        }
      });

  test('a marker you point at shows its whole name', async ({ page }) => {
    await page.setViewportSize({ width: 1024, height: 768 });
    await open(page);
    await stepTo(page, 'evt-consumer-scan-01'); // the carton and the phone have now reached the shopper
    for (const where of ['the whole map', 'farm', 'factory', 'depot', 'store', 'consumer']) {
      if (where !== 'the whole map') await page.locator(`#stage-${where}`).click();
      await still(page);
      const markers = await page.evaluate(() =>
        [...document.querySelectorAll('.pin')]
          .filter((e) => e.checkVisibility({ visibilityProperty: true }))
          .map((e) => [e.id, e.getBoundingClientRect()] as const)
          .map(([id, r]) => ({ id, x: r.left + r.width / 2, y: r.top + r.height / 2 })),
      );
      expect(markers.length).toBeGreaterThan(0);
      for (const { id, x, y } of markers) {
        await page.mouse.move(x, y);
        await still(page);
        await expect.soft(page.locator(`#${id} .pin-label`), where).toBeVisible();
        expect.soft((await coveredNames(page)).filter((n) => /: (under|past)/.test(n)), where).toEqual([]);
      }
    }
  });

  test('Escape closes only the search list; the arrow keys and Enter then open the vehicle', async ({ page }) => {
    await open(page);
    const title = page.locator('#inspector-title');
    await page.locator('#row-farm-tanker').click();
    await expect(title).toHaveText('NutiMilk tanker');
    await page.keyboard.press('/');
    await page.keyboard.type('van');
    await expect(page.locator('#search-results li')).toHaveCount(2); // the checkpoint and the vehicle
    await page.keyboard.press('Escape');
    await expect(page.locator('#search-results')).toHaveCount(0);
    await expect(title).toHaveText('NutiMilk tanker'); // the panel behind it stays
    await expect(page.locator('#search-input')).toBeFocused();
    await page.keyboard.press('ArrowDown'); // the list again
    await page.keyboard.press('ArrowDown'); // its second line
    await expect(page.locator('#search-input')).toHaveAttribute('aria-activedescendant', 'hit-vehicle-delivery-van');
    await page.keyboard.press('Enter');
    await expect(title).toHaveText('Delivery van');
    await expect(title).toBeFocused();
    await expect(page.getByTestId('vehicle-status')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('inspector')).toHaveCount(0);
    await expect(page.locator('#search-input')).toBeFocused();
  });

  test('search finds an ID only after its record is saved, and opens that record', async ({ page }) => {
    await open(page);
    await page.locator('#search-input').fill('case-889-0175');
    await expect(page.getByTestId('search-hint')).toContainText('Nothing matches');
    await stepTo(page, 'evt-fac-case-01');
    await page.locator('#search-input').click(); // the text is still there
    await page.locator('#hit-id-CASE-889-0175').click();
    await expect(page.locator('#tab-payload')).toHaveAttribute('aria-selected', 'true');
    expect(JSON.parse((await page.getByTestId('event-json').textContent())!).eventId).toBe('evt-fac-case-01');
  });

  test('a click on a vehicle names and frames it and opens its panel; once it has left the map, name and frame go', async ({ page }) => {
    await open(page);
    const frame = page.getByTestId('vehicle-frame');
    const label = page.getByTestId('vehicle-label');
    await page.locator('#row-farm-tanker').click(); // the row takes the camera to the tanker
    await still(page);
    const y = await frame.evaluate((e) => (e.getBoundingClientRect().top + e.getBoundingClientRect().bottom) / 2);
    await page.getByTestId('inspector-close').click();
    await expect(frame).toBeHidden();
    await still(page);
    // The tanker now stands in the middle, between the dock and the camera buttons.
    const x = await page.evaluate(() => (document.getElementById('icon-dock')!.getBoundingClientRect().right + document.getElementById('camera-controls')!.getBoundingClientRect().left) / 2);
    await page.mouse.click(x, y);
    await expect(page.locator('#inspector-title')).toHaveText('NutiMilk tanker');
    await expect(label).toContainText('NutiMilk tanker');
    await expect(frame).toBeVisible();
    await still(page);
    const [name, marks] = [(await label.boundingBox())!, (await frame.boundingBox())!];
    expect(name.y + name.height).toBeLessThanOrEqual(marks.y + 1); // the name points down at it
    expect(Math.abs(name.x + name.width / 2 - marks.x - marks.width / 2)).toBeLessThan(2);

    await stepTo(page, 'evt-fac-intake-01');
    await expect(page.getByTestId('vehicle-status')).toHaveText('Left the map');
    await expect(label).toBeHidden();
    await expect(frame).toBeHidden();
    await expect(page.getByRole('button', { name: 'Follow' })).toBeDisabled();
    await expect(page.locator('#row-farm-tanker')).toHaveCount(0);
  });

  test('Replay takes back what the van’s panel had learned from the records', async ({ page }) => {
    await open(page);
    await stepTo(page, 'evt-store-receive-01');
    await page.locator('#dock-vehicles').click();
    await page.getByTestId('vehicle-delivery-van').getByRole('button', { name: 'Show in the scene' }).click();
    const panel = page.getByTestId('inspector');
    for (const id of ['VAN-51D-1206', 'SHP-261025-031']) await expect(panel).toContainText(id);
    await page.getByRole('button', { name: 'Replay journey' }).click();
    await expect(panel.locator('#inspector-title')).toHaveText('Delivery van');
    for (const id of ['VAN-51D-1206', 'SHP-261025-031']) await expect(panel).not.toContainText(id);
    await expect(panel).toContainText('Not saved yet');
  });

  test('the Vehicles page lists every vehicle once, and Escape returns to its dock button', async ({ page }) => {
    await open(page);
    await stepTo(page, 'evt-fac-intake-01');
    await page.locator('#dock-vehicles').click();
    await expect(page.locator('#page-title')).toBeFocused();
    const tiles = page.getByTestId('vehicle-list').locator('> li');
    await expect(tiles).toHaveCount(7);
    const counts = await page.getByTestId('page-counts').locator('dd').allTextContents();
    expect(counts.reduce((sum, n) => sum + Number(n), 0)).toBe(7);
    await expect(page.getByTestId('no-record')).toContainText('One trip has no record');
    await page.getByRole('button', { name: /^Not in this batch/ }).click();
    await expect(tiles).toHaveCount(2);
    for (const id of ['#stage-bar', '#kpi-strip', '#camera-controls']) await expect(page.locator(id)).toBeHidden(); // and so out of the Tab key's way
    await page.keyboard.press('Escape');
    await expect(page.locator('#page')).toHaveCount(0);
    await expect(page.locator('#dock-vehicles')).toBeFocused();
  });

  test('the Checks page agrees with the number card and shows a value only for saved records', async ({ page }) => {
    await open(page);
    await stepTo(page, 'evt-fac-uht-01');
    const card = await page.getByTestId('check-count').textContent();
    await page.locator('#dock-checks').click();
    const rows = page.getByTestId('check-list').locator('> li');
    const [passed, failed, waiting] = (await page.getByTestId('page-counts').locator('dd').allTextContents()).map(Number);
    expect(card).toBe(`${passed} of ${passed + failed + waiting}`);
    await expect(rows).toHaveCount(passed + failed + waiting + 1); // and the farm's own check
    await page.getByRole('button', { name: /^Waiting/ }).click();
    await expect(rows).toHaveCount(waiting);
    for (const row of await rows.all()) await expect(row).toContainText('No value yet');
    await rows.first().getByRole('button').click();
    await expect(page.locator('#page')).toHaveCount(0);
    await expect(page.locator('#inspector-title')).toBeVisible();
  });

  test('the site list and the Records tab go where they say', async ({ page }) => {
    await open(page);
    await stepTo(page, 'evt-fac-uht-01');
    const sites = page.getByRole('combobox', { name: 'Go to a site' });
    await sites.selectOption('depot');
    expect((await state(page)).shot).toBe('wide');
    await expect(page.locator('#stage-depot')).toHaveAttribute('aria-current', 'step');
    await sites.selectOption({ label: 'Whole journey' });
    expect((await state(page)).shot).toBe('all');

    await page.locator('#side-table').getByRole('button', { name: /^Records/ }).click();
    const rows = page.getByTestId('table-records').locator('button');
    await expect(rows).toHaveCount(4); // intake, lab, blend and UHT, the newest first
    await rows.first().click();
    expect(JSON.parse((await page.getByTestId('event-json').textContent())!).eventId).toBe('evt-fac-uht-01');
  });

  test('a full panel turns into a sheet when the window shrinks to a phone, with its close button in view', async ({ page }) => {
    await open(page);
    await stepTo(page, 'evt-fac-uht-01');
    await page.locator('#pin-uht-unit').click();
    await details(page);
    await page.setViewportSize({ width: 390, height: 844 });
    const close = page.getByTestId('inspector-close');
    for (const x of [close, page.locator('#stage-bar'), page.locator('#tab-overview')]) await expect(x).toBeInViewport({ ratio: 1 });
    expect((await page.getByTestId('inspector').boundingBox())!.y).toBeGreaterThan(844 * 0.3); // the scene keeps the top third
    await close.click();
    await expect(page.getByTestId('inspector')).toHaveCount(0);
  });
});
