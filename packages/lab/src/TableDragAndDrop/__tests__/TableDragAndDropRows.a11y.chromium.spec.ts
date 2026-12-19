// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file TableDragAndDropRows.a11y.chromium.spec.ts
 * @input The Lab/TableDragAndDropRows stories in a built Storybook, driven by
 *   a real Chromium mouse, keyboard and touch input (CDP)
 * @output Browser evidence that a row drags by its handle with the reorder
 *   design (the source dims in place, a preview of the row follows the
 *   pointer with the row's own cell widths, and an insertion line marks the
 *   drop) and moves once, at the drop. A finger drags it after a hold.
 *   Reorder mode moves a row by keyboard, keeps the focus on its handle and
 *   announces each place. Beside an expanded row, the line marks the place
 *   past its details. Rows keep their selection and expanded details,
 *   the pinned handle column stays at the inline start, and a windowed table
 *   stays windowed and counts every row
 * @position Chromium proof for Lab's useTableDragAndDropRows, which runs on
 *   Core's reorder session (List/ListReorderScope.tsx)
 */

import {expect, test, type Page} from '@astryxdesign/a11y-spec/playwright';
import {
  DEFAULT_STORYBOOK_DIR,
  serveStorybook,
  type StaticServer,
} from '@astryxdesign/a11y-spec/storybook';

let storybook: StaticServer;
test.beforeAll(async () => {
  storybook = await serveStorybook(
    process.env.ASTRYX_STORYBOOK_DIR ?? DEFAULT_STORYBOOK_DIR,
  );
});
test.afterAll(async () => {
  await storybook?.close();
});

test.use({viewport: {width: 900, height: 700}});

const ROOT = '#storybook-root';

async function openStory(page: Page, id: string) {
  await page.goto(`${storybook.origin}/iframe.html?id=${id}&viewMode=story`);
  await expect(
    page.locator(`${ROOT} button[aria-label^="Reorder "]`).first(),
  ).toBeVisible();
}

const handleOf = (page: Page, name: string) =>
  page.locator(`${ROOT} button[aria-label="Reorder ${name}"]`);

/** Everything the page's live regions say right now. */
const announced = async (page: Page) =>
  page.evaluate(() =>
    Array.from(document.querySelectorAll('[aria-live], [role="status"]'))
      .map(region => region.textContent ?? '')
      .join(' | '),
  );

/** The rows' names, in order, from their handles. */
const order = async (page: Page) =>
  page.evaluate(
    root =>
      Array.from(
        document.querySelectorAll<HTMLElement>(
          `${root} tbody button[aria-label^="Reorder "]`,
        ),
      ).map(handle => (handle.getAttribute('aria-label') ?? '').slice(8)),
    ROOT,
  );

test('a mouse drags a row by its handle: the source dims, a preview with its cell widths follows, a line marks the drop, and the row moves once, at the drop', async ({
  page,
}) => {
  await openStory(page, 'lab-tabledraganddroprows--default');
  const handle = handleOf(page, 'Review the theme tokens');
  const box = await handle.boundingBox();
  const row = await page.locator(`${ROOT} tbody tr`).nth(1).boundingBox();
  if (box == null || row == null) {
    throw new Error('The handle and its row must render.');
  }
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x, y + 6, {steps: 2});
  await page.mouse.move(x, y + row.height * 2, {steps: 8});
  const during = await page.evaluate(root => {
    const table = document.querySelector(`${root} table`) as HTMLElement;
    const preview = table.querySelector('[data-astryx-reorder-preview]');
    const source = table.querySelector('[data-astryx-reorder-source]');
    const widths = (element: Element | null) =>
      Array.from(element?.children ?? [], cell =>
        Math.round(cell.getBoundingClientRect().width),
      );
    return {
      isLineShown: table.hasAttribute('data-astryx-reorder-line'),
      lineDisplay: getComputedStyle(table, '::after').display,
      previewWidths: widths(preview),
      sourceWidths: widths(source),
      sourceOpacity: source == null ? '' : getComputedStyle(source).opacity,
    };
  }, ROOT);
  expect(during.isLineShown).toBe(true);
  expect(during.lineDisplay).toBe('block');
  expect(during.sourceOpacity).toBe('0.6');
  expect(during.previewWidths.length).toBeGreaterThan(1);
  expect(during.previewWidths).toEqual(during.sourceWidths);
  // Nothing moves before the drop.
  await expect(page.getByTestId('order')).toHaveText('t1 t2 t3 t4 t5 t6');
  await page.mouse.up();
  await expect(page.getByTestId('order')).toHaveText('t1 t3 t4 t2 t5 t6');
  await expect
    .poll(async () => announced(page))
    .toContain('Dropped, position 4 of 6');
  await expect(
    page.locator(`${ROOT} [data-astryx-reorder-preview]`),
  ).toHaveCount(0);
});

test('reorder mode moves a row by keyboard, keeps the focus on its handle and announces each place and the end', async ({
  page,
}) => {
  await openStory(page, 'lab-tabledraganddroprows--default');
  const handle = handleOf(page, 'Draft the release notes');
  await handle.focus();
  await page.keyboard.press('Space');
  await expect(handle).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('button', {name: 'Done'})).toBeVisible();
  await page.keyboard.press('ArrowDown');
  await expect(page.getByTestId('order')).toHaveText('t2 t1 t3 t4 t5 t6');
  await expect(handle).toBeFocused();
  await expect
    .poll(async () => announced(page))
    .toContain(
      'Draft the release notes, position 2 of 6, after Review the theme tokens, before Check the empty states',
    );
  await page.keyboard.press('Escape');
  await expect(handle).toHaveAttribute('aria-pressed', 'false');
  await expect
    .poll(async () => announced(page))
    .toContain('Done, Draft the release notes at position 2 of 6');
});

/** Where the insertion line's centre is, in the viewport, or null. */
const lineCenterOf = async (page: Page) =>
  page.evaluate(root => {
    const table = document.querySelector(`${root} table`) as HTMLElement;
    const y = table.style.getPropertyValue('--astryx-reorder-line-y');
    return table.hasAttribute('data-astryx-reorder-line') && y !== ''
      ? table.getBoundingClientRect().top + parseFloat(y) + 1
      : null;
  }, ROOT);

test('beside an expanded row, the line marks the place past its details, in a drag and in reorder mode', async ({
  page,
}) => {
  await openStory(
    page,
    'lab-tabledraganddroprows--with-selection-expansion-and-pinned-columns',
  );
  const rows = page.locator(`${ROOT} tbody tr`);
  // Draft the release notes, Review the theme tokens, its details, then
  // Check the empty states.
  const review = await rows.nth(1).boundingBox();
  const next = await rows.nth(3).boundingBox();
  const handle = handleOf(page, 'Draft the release notes');
  await rows.nth(0).hover();
  const box = await handle.boundingBox();
  if (review == null || next == null || box == null) {
    throw new Error('The rows and the handle must render.');
  }
  const band = next.y - review.y;
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x, y + 6, {steps: 2});
  await page.mouse.move(x, y + band, {steps: 8});
  const dragLine = await lineCenterOf(page);
  expect(dragLine).not.toBeNull();
  expect(Math.abs((dragLine ?? 0) - next.y)).toBeLessThanOrEqual(2);
  await page.mouse.up();
  await expect
    .poll(async () => (await order(page)).slice(0, 2))
    .toEqual(['Review the theme tokens', 'Draft the release notes']);
  // Reorder mode's line above Check the empty states, under Draft's row.
  const check = handleOf(page, 'Check the empty states');
  await check.focus();
  await page.keyboard.press('Enter');
  const checkRow = await rows.nth(3).boundingBox();
  const modeLine = await lineCenterOf(page);
  await page.keyboard.press('Escape');
  expect(checkRow).not.toBeNull();
  expect(modeLine).not.toBeNull();
  expect(Math.abs((modeLine ?? 0) - (checkRow?.y ?? 0))).toBeLessThanOrEqual(2);
});

test('rows keep their selection and their details as they move, and the handle column stays pinned', async ({
  page,
}) => {
  await openStory(
    page,
    'lab-tabledraganddroprows--with-selection-expansion-and-pinned-columns',
  );
  await page
    .getByRole('checkbox', {name: 'Select Check the empty states'})
    .check();
  const handle = handleOf(page, 'Check the empty states');
  await handle.focus();
  await page.keyboard.press('Enter');
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('Escape');
  expect(await order(page)).toEqual([
    'Check the empty states',
    'Draft the release notes',
    'Review the theme tokens',
    'Record the demo',
    'Update the changelog',
    'Plan the next sprint',
  ]);
  await expect(
    page.getByRole('checkbox', {name: 'Select Check the empty states'}),
  ).toBeChecked();
  // The expanded details follow their row.
  const detailsFollow = await page.evaluate(root => {
    const rows = Array.from(document.querySelectorAll(`${root} tbody tr`));
    const owner = rows.findIndex(row =>
      row.querySelector('button[aria-label="Reorder Review the theme tokens"]'),
    );
    return rows[owner + 1]?.textContent?.includes(
      'Notes for Review the theme tokens',
    );
  }, ROOT);
  expect(detailsFollow).toBe(true);
  // The table scrolls inline; the pinned handle column keeps its place.
  const before = await handle.boundingBox();
  const task = page.getByRole('columnheader', {name: 'Owner'});
  const ownerBefore = await task.boundingBox();
  const scrolled = await page.evaluate(root => {
    let scroller = document.querySelector(`${root} table`)?.parentElement;
    while (
      scroller != null &&
      !(
        ['auto', 'scroll'].includes(getComputedStyle(scroller).overflowX) &&
        scroller.scrollWidth > scroller.clientWidth
      )
    ) {
      scroller = scroller.parentElement;
    }
    if (scroller == null) {
      return 0;
    }
    scroller.scrollLeft = 200;
    return scroller.scrollLeft;
  }, ROOT);
  expect(scrolled).toBeGreaterThan(0);
  await expect
    .poll(async () => Math.round((await task.boundingBox())?.x ?? 0))
    .toBeLessThan(Math.round(ownerBefore?.x ?? 0));
  const after = await handle.boundingBox();
  expect(Math.round(after?.x ?? -1)).toBe(Math.round(before?.x ?? -2));
});

test('a windowed table stays windowed, and reorder mode moves a row through it with places counted among every row', async ({
  page,
}) => {
  await openStory(page, 'lab-tabledraganddroprows--windowed');
  const mounted = () => page.locator(`${ROOT} tbody tr[aria-rowindex]`).count();
  expect(await mounted()).toBeLessThan(100);
  const handle = handleOf(page, 'Task 1');
  await handle.focus();
  await page.keyboard.press('Space');
  for (let step = 0; step < 12; step++) {
    await page.keyboard.press('ArrowDown');
  }
  await expect(handle).toBeFocused();
  await expect
    .poll(async () => announced(page))
    .toContain('Task 1, position 13 of 1,000, after Task 13, before Task 14');
  await page.keyboard.press('Escape');
  expect(await mounted()).toBeLessThan(100);
  const names = await order(page);
  expect(names.indexOf('Task 1')).toBe(names.indexOf('Task 13') + 1);
  // The moved row is in view.
  const box = await handle.boundingBox();
  expect(box).not.toBeNull();
  expect((box?.y ?? -1) >= 0 && (box?.y ?? 701) <= 700).toBe(true);
});

test('a row in reorder mode that a scroll leaves outside the window still moves one place', async ({
  page,
}) => {
  await openStory(page, 'lab-tabledraganddroprows--windowed');
  const handle = handleOf(page, 'Task 3');
  await handle.focus();
  await page.keyboard.press('Space');
  // The window moves far down; the focused row stays mounted on its own.
  await page.locator(`${ROOT} [role="group"]`).evaluate(area => {
    area.scrollTop = 20_000;
  });
  await expect(handleOf(page, 'Task 420')).toBeAttached();
  await expect(handle).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect
    .poll(async () => announced(page))
    .toMatch(
      /Task 3, position 4 of 1,000, after (Task 4|Item 3), before (Task 5|Item 5)/,
    );
});

test("a handle the reorderable reveals shows while its row is hovered or holds the focus, and keeps its column's width", async ({
  page,
}) => {
  await openStory(
    page,
    'lab-tabledraganddroprows--with-selection-expansion-and-pinned-columns',
  );
  const handle = handleOf(page, 'Check the empty states');
  const reveal = handle.locator('xpath=..');
  const cell = handle.locator('xpath=ancestor::td[1]');
  const width = (await cell.boundingBox())?.width;
  await page.mouse.move(0, 0);
  await expect(reveal).toHaveCSS('opacity', '0');
  await page
    .locator(`${ROOT} tbody tr`, {hasText: 'Check the empty states'})
    .hover();
  await expect(reveal).toHaveCSS('opacity', '1');
  await page.mouse.move(0, 0);
  await expect(reveal).toHaveCSS('opacity', '0');
  await handle.focus();
  await expect(reveal).toHaveCSS('opacity', '1');
  expect((await cell.boundingBox())?.width).toBe(width);
});

test.describe('on a touch screen', () => {
  test.use({
    hasTouch: true,
    isMobile: true,
    viewport: {width: 390, height: 844},
    deviceScaleFactor: 3,
  });

  test('a finger held on a handle picks the row up and drops it where it lifts', async ({
    context,
    page,
  }) => {
    await openStory(page, 'lab-tabledraganddroprows--default');
    const handle = handleOf(page, 'Review the theme tokens');
    // The handle column ends each row, past a narrow screen's edge.
    await handle.scrollIntoViewIfNeeded();
    const box = await handle.boundingBox();
    const row = await page.locator(`${ROOT} tbody tr`).nth(1).boundingBox();
    if (box == null || row == null) {
      throw new Error('The handle and its row must render.');
    }
    const cdp = await context.newCDPSession(page);
    const x = box.x + box.width / 2;
    const y = box.y + box.height / 2;
    const touch = (
      type: 'touchStart' | 'touchMove' | 'touchEnd',
      points: Array<{x: number; y: number}>,
    ) =>
      cdp.send('Input.dispatchTouchEvent', {
        type,
        touchPoints: points.map(point => ({...point, id: 1})),
      });
    await touch('touchStart', [{x, y}]);
    // The hold that picks a row up.
    await page.waitForTimeout(700);
    for (let step = 1; step <= 10; step++) {
      await touch('touchMove', [{x, y: y + (row.height * 2 * step) / 10}]);
    }
    await expect(
      page.locator(`${ROOT} [data-astryx-reorder-preview]`),
    ).toHaveCount(1);
    await expect(page.getByTestId('order')).toHaveText('t1 t2 t3 t4 t5 t6');
    await touch('touchEnd', []);
    await expect(page.getByTestId('order')).toHaveText('t1 t3 t4 t2 t5 t6');
  });
});
