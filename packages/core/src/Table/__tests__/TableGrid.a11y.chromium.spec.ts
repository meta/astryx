// Copyright (c) Meta Platforms, Inc. and affiliates.
// @pr-a11y scope ^(packages/core/src/Table/|apps/storybook/stories/TableGrid\.stories)

/**
 * @file TableGrid.a11y.chromium.spec.ts
 * @input Built TableGrid stories, the accessibility tree, computed styles and
 *   forced-colors emulation
 * @output Chromium evidence for the grid module's roles, the row focus ring
 *   (inset, over a pinned cell, under forced colors) and selection exposure
 * @position Grid module browser tests that need Chromium's accessibility tree
 *   and emulation; the keyboard walk is TableGridKeyboard.a11y.browser.spec.ts
 */

import {expect, test, type Page} from '@astryxdesign/a11y-spec/playwright';
import {focused, openStory, serveTableGridStories} from './tableGridStories';

serveTableGridStories();

test('a flat table becomes a named grid of rows and grid cells', async ({
  page,
}) => {
  await openStory(page, 'default');
  const grid = page.getByRole('grid', {name: 'Team members'});
  await expect(grid).toBeVisible();
  await expect(grid.getByRole('columnheader')).toHaveCount(4);
  await expect(grid.getByRole('row')).toHaveCount(6);
  await expect(grid.getByRole('gridcell')).toHaveCount(20);
  await expect(page.getByRole('table')).toHaveCount(0);
});

/** The focused row's ring: its own outline, and the inset shadows its cells draw. */
async function readRing(page: Page) {
  return page.evaluate(() => {
    const row = document.activeElement as HTMLElement;
    const cells = Array.from(row.querySelectorAll('td'));
    return {
      tag: row.tagName,
      isFocusVisible: row.matches(':focus-visible'),
      outlineStyle: getComputedStyle(row).outlineStyle,
      cellShadows: cells.map(cell => getComputedStyle(cell).boxShadow),
    };
  });
}

test('a keyboard move draws an inset ring, and a pointer press draws none', async ({
  page,
}) => {
  await openStory(page, 'default');
  await page.locator('#storybook-root tbody tr').first().focus();
  await page.keyboard.press('ArrowDown');
  const ring = await readRing(page);
  expect(ring.isFocusVisible).toBe(true);
  expect(ring.outlineStyle).toBe('none');
  expect(ring.cellShadows).toHaveLength(4);
  for (const shadow of ring.cellShadows) {
    expect(shadow).toContain('inset');
  }
  // The first and last cells add the row's two side edges.
  expect(ring.cellShadows[0].split('inset').length).toBe(4);
  expect(ring.cellShadows[3].split('inset').length).toBe(4);
  expect(ring.cellShadows[1].split('inset').length).toBe(3);

  await page.getByRole('gridcell', {name: 'Nairobi'}).click();
  const afterPointer = await readRing(page);
  expect(afterPointer.tag).toBe('TR');
  expect(afterPointer.isFocusVisible).toBe(false);
  expect(afterPointer.cellShadows.every(shadow => shadow === 'none')).toBe(
    true,
  );
  expect(await focused(page)).toBe('row:Diana Prince');
  await expect(page.locator('#storybook-root tbody tr').nth(3)).toHaveAttribute(
    'tabindex',
    '0',
  );
});

test('a pinned cell draws its part of the ring over the scrolled cells', async ({
  page,
}) => {
  await openStory(page, 'pinned-column');
  await page.locator('#storybook-root tbody tr').first().focus();
  await page.keyboard.press('ArrowDown');
  await page
    .locator('#storybook-root .astryx-table-scroll-wrapper')
    .evaluate(node => {
      node.scrollLeft = 80;
    });
  const pinned = await page.evaluate(() => {
    const cell = (document.activeElement as HTMLElement).querySelector('td');
    const style = getComputedStyle(cell as HTMLElement);
    return {position: style.position, shadow: style.boxShadow};
  });
  expect(pinned.position).toBe('sticky');
  expect(pinned.shadow).toContain('inset');
});

test('forced colors draw the ring as the row outline', async ({page}) => {
  await page.emulateMedia({forcedColors: 'active'});
  await openStory(page, 'default');
  await page.locator('#storybook-root tbody tr').first().focus();
  await page.keyboard.press('ArrowDown');
  const ring = await readRing(page);
  expect(ring.isFocusVisible).toBe(true);
  expect(ring.outlineStyle).toBe('solid');
});

test('with selection the grid is multiselectable, unselected rows read false, and Space on a row selects nothing', async ({
  page,
}) => {
  await openStory(page, 'with-selection');
  const rows = page.locator('#storybook-root tbody tr');
  await expect(page.getByRole('grid')).toHaveAttribute(
    'aria-multiselectable',
    'true',
  );
  await expect(rows.nth(1)).toHaveAttribute('aria-selected', 'false');
  await page.locator('#storybook-root tbody tr').nth(1).focus();
  await page.keyboard.press('Space');
  await expect(
    page.getByRole('checkbox', {name: 'Select Bob'}),
  ).not.toBeChecked();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('checkbox', {name: 'Select Bob'})).toBeFocused();
  await page.keyboard.press('Space');
  await expect(page.getByRole('checkbox', {name: 'Select Bob'})).toBeChecked();
  await expect(page.locator('#storybook-root tbody tr').nth(1)).toHaveAttribute(
    'aria-selected',
    'true',
  );
  await expect(rows.first()).toHaveAttribute('aria-selected', 'false');
});
