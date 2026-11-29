// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file TableDragAndDropColumns.a11y.chromium.spec.ts
 * @input The Lab/TableDragAndDropColumns stories in a built Storybook, driven
 *   by a real Chromium keyboard and mouse
 * @output Browser evidence that reorder mode moves a column by keyboard and
 *   by the hint's buttons, mirrored in right-to-left. It keeps the focus on
 *   the handle and the column in view, marks the edge it came in through
 *   with a line, and announces each place. Kept, pinned, revealed and
 *   windowed columns compose with it
 * @position Chromium proof for Lab's useTableDragAndDropColumns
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

test.use({viewport: {width: 1000, height: 700}});

const ROOT = '#storybook-root';

async function openStory(page: Page, id: string, globals = '') {
  await page.goto(
    `${storybook.origin}/iframe.html?id=${id}&viewMode=story${globals}`,
  );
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

/** The header cells' text and inline edges, in the DOM's order. */
const headers = async (page: Page) =>
  page.evaluate(
    root =>
      Array.from(document.querySelectorAll(`${root} thead th`)).map(cell => {
        const box = cell.getBoundingClientRect();
        return {
          text: cell.textContent?.trim() ?? '',
          left: Math.round(box.left),
          right: Math.round(box.right),
        };
      }),
    ROOT,
  );

/** The insertion line's inline position, or null while it is hidden. */
const lineAt = async (page: Page) =>
  page.evaluate(root => {
    const line = document.querySelector(`${root} table`)
      ?.previousElementSibling as HTMLElement | null;
    if (line == null || line.hidden) {
      return null;
    }
    const box = line.getBoundingClientRect();
    return {center: Math.round(box.left + box.width / 2), height: box.height};
  }, ROOT);

const scrollAreaOf = (page: Page) => page.locator(`${ROOT} [role="group"]`);

test('reorder mode moves a column by keyboard, keeps the focus on its handle, shows the hint and a line at the edge it came in through, and announces each place', async ({
  page,
}) => {
  await openStory(page, 'lab-tabledraganddropcolumns--default');
  const handle = handleOf(page, 'Owner');
  await handle.focus();
  await page.keyboard.press('Space');
  await expect(handle).toHaveAttribute('aria-pressed', 'true');
  for (const name of ['Move left', 'Move right', 'Done']) {
    await expect(page.getByRole('button', {name, exact: true})).toBeVisible();
  }
  await page.keyboard.press('ArrowRight');
  await expect(page.getByTestId('order')).toHaveText(
    'title status owner due points',
  );
  await expect(handle).toBeFocused();
  await expect
    .poll(() => announced(page))
    .toContain('Owner, position 3 of 5, after Status, before Due');
  const owner = (await headers(page))[2];
  expect((await lineAt(page))?.center).toBeLessThanOrEqual(owner.left + 2);
  // The hint's Move right does what the key does.
  await page.getByRole('button', {name: 'Move right', exact: true}).click();
  await expect(page.getByTestId('order')).toHaveText(
    'title status due owner points',
  );
  await expect(handle).toBeFocused();
  // A move toward the start moves the focused cell itself.
  await page.keyboard.press('ArrowLeft');
  await expect(page.getByTestId('order')).toHaveText(
    'title status owner due points',
  );
  await expect(handle).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Escape');
  await expect(handle).toHaveAttribute('aria-pressed', 'false');
  expect(await lineAt(page)).toBeNull();
  await expect
    .poll(() => announced(page))
    .toContain('Done, Owner at position 4 of 5');
});

test('in right-to-left, Left moves a column toward the end', async ({page}) => {
  await openStory(
    page,
    'lab-tabledraganddropcolumns--default',
    '&globals=direction:rtl',
  );
  const handle = handleOf(page, 'Owner');
  await handle.focus();
  await page.keyboard.press('Enter');
  await page.keyboard.press('ArrowLeft');
  await expect(page.getByTestId('order')).toHaveText(
    'title status owner due points',
  );
  // Owner sits to the left of Status, which is before it in the order.
  const cells = await headers(page);
  const status = cells.find(cell => cell.text === 'Status');
  const owner = cells.find(cell => cell.text === 'Owner');
  expect(owner?.right).toBeLessThanOrEqual((status?.left ?? 0) + 1);
});

test("in right-to-left, the hint's Move left sits left of Move right, and Done follows the reading order", async ({
  page,
}) => {
  await openStory(
    page,
    'lab-tabledraganddropcolumns--default',
    '&globals=direction:rtl',
  );
  await handleOf(page, 'Owner').focus();
  await page.keyboard.press('Enter');
  // A button that does not show has no box, and NaN fails each comparison.
  const boxOf = async (name: string) =>
    (await page.getByRole('button', {name, exact: true}).boundingBox()) ?? {
      x: NaN,
      width: NaN,
    };
  const left = await boxOf('Move left');
  const right = await boxOf('Move right');
  const done = await boxOf('Done');
  expect(left.x + left.width).toBeLessThanOrEqual(right.x + 1);
  // Done ends the hint in the reading direction: on its left.
  expect(done.x + done.width).toBeLessThanOrEqual(left.x + 1);
});

test('with column settings, a pinned column the reorderable keeps bounds the moves and stays pinned, and the selection column takes no part', async ({
  page,
}) => {
  await openStory(
    page,
    'lab-tabledraganddropcolumns--with-column-settings-selection-and-pinned-column',
  );
  await expect(
    page.locator(`${ROOT} button[aria-label="Reorder Task"]`),
  ).toHaveCount(0);
  const handle = handleOf(page, 'Status');
  await handle.focus();
  await page.keyboard.press('Enter');
  await page.keyboard.press('ArrowLeft');
  await expect.poll(() => announced(page)).toContain("Can't move past Task");
  await page.keyboard.press('ArrowRight');
  await expect(page.getByTestId('order')).toHaveText('title due status points');
  await expect
    .poll(() => announced(page))
    .toContain('Status, position 3 of 4, after Due, before Points');
  await page.keyboard.press('Escape');
  const task = page.locator(`${ROOT} thead th`, {hasText: 'Task'});
  const pinnedAt = (await task.boundingBox())?.x;
  await scrollAreaOf(page).evaluate(area => {
    area.scrollLeft = 200;
  });
  await expect
    .poll(() => scrollAreaOf(page).evaluate(area => area.scrollLeft))
    .toBeGreaterThan(0);
  expect((await task.boundingBox())?.x).toBe(pinnedAt);
});

test('a handle the reorderable reveals shows while its header cell is hovered or holds the focus', async ({
  page,
}) => {
  await openStory(
    page,
    'lab-tabledraganddropcolumns--with-column-settings-selection-and-pinned-column',
  );
  const handle = handleOf(page, 'Status');
  await page.mouse.move(0, 400);
  await expect(handle).toHaveCSS('opacity', '0');
  await page.locator(`${ROOT} thead th`, {hasText: 'Status'}).hover();
  await expect(handle).toHaveCSS('opacity', '1');
  await page.mouse.move(0, 400);
  await expect(handle).toHaveCSS('opacity', '0');
  await handle.focus();
  await expect(handle).toHaveCSS('opacity', '1');
});

test('windowed columns stay windowed; reorder mode keeps a moving column in view and names unmounted neighbours', async ({
  page,
}) => {
  await openStory(page, 'lab-tabledraganddropcolumns--windowed-columns');
  const mounted = () => page.locator(`${ROOT} thead th`).count();
  expect(await mounted()).toBeLessThan(20);
  const handle = handleOf(page, 'Metric 2');
  await handle.focus();
  await page.keyboard.press('Enter');
  for (let move = 0; move < 9; move++) {
    await page.keyboard.press('ArrowRight');
  }
  await expect
    .poll(() => announced(page))
    .toContain(
      'Metric 2, position 11 of 60, after Metric 11, before Metric 12',
    );
  await expect(handle).toBeFocused();
  await expect(handle).toBeInViewport();
  await page.keyboard.press('Escape');
  expect(await mounted()).toBeLessThan(20);
});
