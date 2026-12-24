// Copyright (c) Meta Platforms, Inc. and affiliates.
// @pr-a11y scope ^(packages/core/src/Table/|apps/storybook/stories/TableColumnResize\.stories)

/**
 * @file TableColumnResizeLocked.a11y.chromium.spec.ts
 * @input Storybook stories core-tablecolumnresize--with-locked-column and
 *   --saved-views-with-locked-column: an all-pixel Table, stretched by its
 *   box, with a `resizable: false` column
 * @output Proof that a resize moves only the space of the resizable columns,
 *   and that another saved view ends the locked column's held width
 * @position Real-browser geometry check; jsdom lays nothing out.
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

async function openStory(
  page: Page,
  story = 'with-locked-column',
): Promise<void> {
  await page.goto(
    `${storybook.origin}/iframe.html?id=core-tablecolumnresize--${story}&viewMode=story`,
    {waitUntil: 'load'},
  );
  await expect(page.getByRole('separator').first()).toBeAttached();
}

/** Rendered widths of the table and of each column, in whole pixels. */
async function renderedWidths(page: Page) {
  return page.getByRole('table').evaluate(table => {
    const width = (element: Element | null) =>
      Math.round(element?.getBoundingClientRect().width ?? 0);
    const column = (key: string) =>
      width(table.querySelector(`th[data-column-key="${key}"]`));
    return {
      table: width(table),
      name: column('name'),
      email: column('email'),
      role: column('role'),
      locked: column('isLocked'),
    };
  });
}

test('resize keys keep the table and a locked column at their widths', async ({
  page,
}) => {
  await openStory(page);
  const before = await renderedWidths(page);
  // The box stretches the columns past their declared widths.
  expect(before.locked).toBeGreaterThan(80);

  await page.getByRole('separator', {name: /Name/}).focus();
  await page.keyboard.press('ArrowRight');
  await expect
    .poll(async () => renderedWidths(page))
    .toEqual({...before, name: before.name + 10, role: before.role - 10});

  await page.keyboard.press('ArrowLeft');
  await expect.poll(async () => renderedWidths(page)).toEqual(before);
});

/** The Name column's resize edge. */
async function nameEdge(page: Page) {
  const header = await page
    .getByRole('columnheader', {name: /Name/})
    .boundingBox();
  if (header == null) {
    throw new Error('no Name header');
  }
  return {x: header.x + header.width - 2, y: header.y + header.height / 2};
}

test('a drag keeps the table and a locked column at their widths', async ({
  page,
}) => {
  await openStory(page);
  const before = await renderedWidths(page);
  const {x, y} = await nameEdge(page);
  const dragged = {...before, name: before.name + 20, role: before.role - 20};

  await page.mouse.move(x, y);
  await page.mouse.down();
  expect(await renderedWidths(page)).toEqual(before);
  await page.mouse.move(x + 20, y, {steps: 4});
  expect(await renderedWidths(page)).toEqual(dragged);
  await page.mouse.up();
  await expect.poll(async () => renderedWidths(page)).toEqual(dragged);
});

for (const by of ['keyboard', 'pointer'] as const) {
  test(`after a ${by} resize, saved views A, B, A render as they did before it`, async ({
    page,
  }) => {
    await openStory(page, 'saved-views-with-locked-column');
    const viewA = page.getByRole('button', {name: 'View A'});
    const viewB = page.getByRole('button', {name: 'View B'});
    const lockedHeader = page.locator('th[data-column-key="isLocked"]');

    const widthsA = await renderedWidths(page);
    await viewB.click();
    await expect.poll(async () => renderedWidths(page)).not.toEqual(widthsA);
    const widthsB = await renderedWidths(page);
    await viewA.click();
    await expect.poll(async () => renderedWidths(page)).toEqual(widthsA);

    if (by === 'keyboard') {
      await page.getByRole('separator', {name: /Name/}).focus();
      await page.keyboard.press('ArrowRight');
    } else {
      const {x, y} = await nameEdge(page);
      await page.mouse.move(x, y);
      await page.mouse.down();
      await page.mouse.move(x + 20, y, {steps: 4});
      await page.mouse.up();
    }
    // The resize, once saved, holds the locked column past its declared 80px.
    await expect
      .poll(async () =>
        lockedHeader.evaluate(th => Number.parseFloat(th.style.width)),
      )
      .toBeGreaterThan(80);

    await viewB.click();
    await expect.poll(async () => renderedWidths(page)).toEqual(widthsB);
    await viewA.click();
    await expect.poll(async () => renderedWidths(page)).toEqual(widthsA);
  });
}
