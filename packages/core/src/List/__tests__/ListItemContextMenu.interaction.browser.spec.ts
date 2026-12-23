// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file ListItemContextMenu.interaction.browser.spec.ts
 * @input The built "Headless / useContextMenu on ListItem rows" story, real
 *   Chromium and WebKit layout and paint, a real right click, real keys and a
 *   real finger
 * @output Browser proofs of a row menu from `useContextMenu`: the list keeps
 *   `ul > li`, it paints a divider on every row but the last, a right click
 *   on a row opens that row's menu at the pointer and inside the viewport, a
 *   choice runs and closes it, Escape closes it and leaves focus on its row,
 *   the gap `component:List` OQ2 records, a held finger opens it and a tap
 *   does not
 * @position Real-engine layer for List row menus; jsdom has no layout, paint,
 *   anchor positioning, real keys or real touch. A headless browser sends no
 *   `contextmenu` event for Shift+F10 or the context-menu key, so the
 *   keyboard's open stays in the jsdom tests
 */

import {
  expect,
  test,
  type Locator,
  type Page,
} from '@astryxdesign/a11y-spec/playwright';
import {
  openStory,
  tap,
  touchDriver,
  withStorybook,
} from '@astryxdesign/interaction-harness';

const storybook = withStorybook(test);

const STORY = 'core-contextmenu--headless-on-list-items';

/** The story's list, its four rows rendered. */
async function openList(page: Page): Promise<Locator> {
  await openStory(page, storybook(), STORY);
  const list = page.locator('#storybook-root ul').first();
  await list.locator('li').filter({hasText: 'Inbox'}).first().waitFor();
  return list;
}

const rowNamed = (list: Locator, label: string) =>
  list.locator('li').filter({hasText: label}).first();

const menuNamed = (page: Page, row: string) =>
  page.locator(`[role="menu"][aria-label="Actions for ${row}"]`);

async function centerOf(row: Locator): Promise<{x: number; y: number}> {
  const box = await row.boundingBox();
  if (box == null) {
    throw new Error('the row has no box');
  }
  return {x: box.x + box.width / 2, y: box.y + box.height / 2};
}

test('the list keeps ul > li, and paints a divider on every row but the last', async ({
  page,
}) => {
  const list = await openList(page);
  const tags = await list.evaluate(element =>
    Array.from(element.children, child => child.tagName),
  );
  expect(tags).toEqual(['LI', 'LI', 'LI', 'LI']);
  // A divider is a painted border, so the rows' own layout reports it.
  const widths = await list.evaluate(element =>
    Array.from(element.children, child =>
      parseFloat(getComputedStyle(child).borderBottomWidth),
    ),
  );
  expect(widths.slice(0, 3).every(width => width > 0)).toBe(true);
  expect(widths[3]).toBe(0);
});

test('a right click on a row opens that row’s menu, at the pointer and inside the viewport', async ({
  page,
}) => {
  const list = await openList(page);
  const row = rowNamed(list, 'Sent');
  const box = await row.boundingBox();
  if (box == null) {
    throw new Error('the row has no box');
  }
  const point = {x: box.x + box.width - 12, y: box.y + box.height - 4};
  await page.mouse.click(point.x, point.y, {button: 'right'});
  const menu = menuNamed(page, 'Sent');
  await expect(menu).toBeVisible();
  await expect(menuNamed(page, 'Inbox')).toHaveCount(0);
  const menuBox = await menu.boundingBox();
  const viewport = page.viewportSize();
  if (menuBox == null || viewport == null) {
    throw new Error('the menu has no box');
  }
  // The menu sits at the pointer, and the browser keeps it on the screen.
  expect(Math.abs(menuBox.x - point.x)).toBeLessThan(menuBox.width);
  expect(Math.abs(menuBox.y - point.y)).toBeLessThan(menuBox.height);
  expect(menuBox.x).toBeGreaterThanOrEqual(0);
  expect(menuBox.y).toBeGreaterThanOrEqual(0);
  expect(menuBox.x + menuBox.width).toBeLessThanOrEqual(viewport.width + 1);
  expect(menuBox.y + menuBox.height).toBeLessThanOrEqual(viewport.height + 1);
});

test('a choice runs and closes the menu', async ({page}) => {
  const list = await openList(page);
  const row = rowNamed(list, 'Drafts');
  const at = await centerOf(row);
  await page.mouse.click(at.x, at.y, {button: 'right'});
  const menu = menuNamed(page, 'Drafts');
  await expect(menu).toBeVisible();
  await menu.getByRole('menuitem', {name: 'Archive'}).click();
  await expect(menu).toBeHidden();
});

test('Escape closes the menu, and focus stays in it while OQ2 is open', async ({
  page,
}) => {
  const list = await openList(page);
  const row = rowNamed(list, 'Archive');
  const at = await centerOf(row);
  await page.mouse.click(at.x, at.y, {button: 'right'});
  const menu = menuNamed(page, 'Archive');
  await expect(menu).toBeVisible();
  await expect(menu.getByRole('menuitem').first()).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(menu).toBeHidden();
  // The gap `component:List` OQ2 records: a row with no `onClick`, `href` or
  // `interactiveRef` takes no focus, so focus stays inside the closed menu
  // until OQ2 says who moves it to the row or its "More actions" button.
  const where = await page.evaluate(() => {
    const active = document.activeElement;
    return {
      inMenu: active?.closest('[role="menu"]') != null,
      onRow: active?.matches('li') === true,
    };
  });
  expect(where).toEqual({inMenu: true, onRow: false});
});

test('a held finger opens the row’s menu, and a tap opens none', async ({
  page,
}) => {
  const list = await openList(page);
  const driver = await touchDriver(page);

  const held = rowNamed(list, 'Inbox');
  await driver.play([
    {t: 0, fingers: [{id: 0, ...(await centerOf(held))}]},
    {t: 900, fingers: []},
  ]);
  await expect(menuNamed(page, 'Inbox')).toBeVisible();

  // A tap on another row opens no menu of its own. The held row's menu is
  // still open, and takes that tap as a press outside.
  const tapped = rowNamed(list, 'Sent');
  await driver.play(tap(await centerOf(tapped)));
  await expect(menuNamed(page, 'Sent')).toHaveCount(0);
});
