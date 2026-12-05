// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file createContextMenu.interaction.browser.spec.ts
 * @input The built "Headless / createContextMenu on a list row",
 *   "Headless / useContextMenu on ListItem rows", "Headless / useContextMenu
 *   on a modal dialog" and "Headless / useContextMenu on a row inside a
 *   ContextMenu" ContextMenu stories, the engine's own finger, a mouse and
 *   the keyboard
 * @output Real-browser proof of the headless context menu: a held finger, a
 *   right click and Shift+F10 each open it once on a list row; the finger's
 *   release clicks nothing; Escape returns focus to the row, even from
 *   another row's focus; a key focuses the first row; a choice runs once and
 *   the row hears no click; the list keeps only its `li` rows; useContextMenu
 *   opens the same menu, and its `menuContent` rows act once under a mouse
 *   and close the menu; on a row inside a modal or transformed dialog the
 *   menu takes focus, opens at the pointer and acts. On ListItem rows, the
 *   list keeps `ul > li` and every divider, and a right click opens the
 *   row's menu. On an element that is itself a modal dialog, the menu takes
 *   focus and keys, and a choice acts; a right click or Shift+F10 inside
 *   the open menu leaves it where it is. A right click on a row with its
 *   own menu inside a ContextMenu opens only the row's menu.
 * @position Run with `pnpm test:interaction createContextMenu`
 */

import {expect, test, type Page} from '@astryxdesign/a11y-spec/playwright';
import {
  frames,
  openStory,
  tap,
  touchDriver,
  waitForRest,
  withStorybook,
} from '@astryxdesign/interaction-harness';

const storybook = withStorybook(test);
const STORY = 'core-contextmenu--headless-on-a-list-row';
const LIST_ITEMS_STORY = 'core-contextmenu--headless-on-list-items';
const DIALOG_STORY = 'core-contextmenu--headless-on-a-modal-dialog';
const NESTED_STORY = 'core-contextmenu--headless-row-inside-a-context-menu';

async function centerOf(page: Page, testId: string) {
  const box = await page.getByTestId(testId).boundingBox();
  if (box == null) {
    throw new Error(`no ${testId}`);
  }
  return {x: box.x + box.width / 2, y: box.y + box.height / 2};
}

const log = (page: Page) => page.getByTestId('headless-log');
/** The focused menu row's name. */
const focusedName = async (page: Page) =>
  page.evaluate(() =>
    document.activeElement?.getAttribute('role') === 'menuitem'
      ? (document.activeElement.textContent ?? '').trim()
      : null,
  );
const focusedRole = async (page: Page) =>
  page.evaluate(() => document.activeElement?.getAttribute('role') ?? null);

test('a finger held on a list row opens its menu once, and the finger\u2019s release clicks nothing (spec:AST-107 FR8)', async ({
  page,
}) => {
  await openStory(page, storybook(), STORY);
  const driver = await touchDriver(page);
  const at = await centerOf(page, 'headless-row');
  // Held past the long press, then lifted.
  await driver.play(tap(at, {holdMs: 1200, id: 1}));
  await expect(page.getByRole('menu', {name: 'Inbox actions'})).toBeVisible();
  await page.waitForTimeout(300);
  await expect(page.getByRole('menu', {name: 'Inbox actions'})).toBeVisible();
  await expect(log(page)).toHaveText('open');
});

test('with another row focused, a finger held on a list row opens its menu, and Escape returns focus to that row (spec:AST-107 FR8)', async ({
  page,
}) => {
  await openStory(page, storybook(), STORY);
  await page.getByText('Drafts', {exact: true}).focus();
  const driver = await touchDriver(page);
  const at = await centerOf(page, 'headless-row');
  await driver.play(tap(at, {holdMs: 1200, id: 1}));
  const menu = page.getByRole('menu', {name: 'Inbox actions'});
  await expect(menu).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(menu).toBeHidden();
  await expect
    .poll(async () =>
      page.evaluate(() => document.activeElement?.getAttribute('data-testid')),
    )
    .toBe('headless-row');
});

test('a right click and Shift+F10 open it with the first row focused, and Escape returns focus to the row (spec:AST-107 FR8)', async ({
  page,
}) => {
  await openStory(page, storybook(), STORY);
  const at = await centerOf(page, 'headless-row');
  await page.mouse.click(at.x, at.y, {button: 'right'});
  const menu = page.getByRole('menu', {name: 'Inbox actions'});
  await expect(menu).toBeVisible();
  await expect.poll(async () => focusedRole(page)).toBe('menuitem');
  await page.keyboard.press('Escape');
  await expect(menu).toBeHidden();
  await page.getByTestId('headless-row').focus();
  await page.keyboard.press('Shift+F10');
  await expect(menu).toBeVisible();
  await expect.poll(async () => focusedRole(page)).toBe('menuitem');
  await page.keyboard.press('Escape');
  await expect(menu).toBeHidden();
  await expect
    .poll(async () =>
      page.evaluate(() => document.activeElement?.getAttribute('data-testid')),
    )
    .toBe('headless-row');
  await expect(log(page)).toHaveText('open,close,open,close');
});

test('a choice runs once and closes the menu, the row hears no click, and the list keeps only its rows (spec:AST-107 FR8)', async ({
  page,
}) => {
  await openStory(page, storybook(), STORY);
  const at = await centerOf(page, 'headless-row');
  await page.mouse.click(at.x, at.y, {button: 'right'});
  await expect(page.getByRole('menu', {name: 'Inbox actions'})).toBeVisible();
  expect(
    await page
      .getByTestId('headless-list')
      .evaluate(list => Array.from(list.children, child => child.localName)),
  ).toEqual(['li', 'li', 'li', 'li']);
  await page.getByRole('menuitem', {name: 'Archive'}).click();
  await expect(page.getByRole('menu', {name: 'Inbox actions'})).toBeHidden();
  await expect(log(page)).toHaveText('open,archive,close');
});

test('useContextMenu opens the same menu from a component (spec:AST-107 FR8)', async ({
  page,
}) => {
  await openStory(page, storybook(), STORY);
  const at = await centerOf(page, 'hook-row');
  await page.mouse.click(at.x, at.y, {button: 'right'});
  await expect(page.getByRole('menu', {name: 'Sent actions'})).toBeVisible();
  await page.getByRole('menuitem', {name: 'Forward'}).click();
  await expect(log(page)).toHaveText('forward');
});

test("useContextMenu's menuContent rows act once under a mouse, and choosing one closes the menu (spec:AST-107 FR8)", async ({
  page,
}) => {
  await openStory(page, storybook(), STORY);
  const at = await centerOf(page, 'hook-content-row');
  await page.mouse.click(at.x, at.y, {button: 'right'});
  const menu = page.getByRole('menu', {name: 'Archive actions'});
  await expect(menu).toBeVisible();
  await expect.poll(async () => focusedRole(page)).toBe('menuitem');
  // A press and a release on the row: the release acts, and the browser's
  // own click after it acts on nothing.
  await page.getByRole('menuitem', {name: 'Restore'}).click();
  await expect(menu).toBeHidden();
  await page.waitForTimeout(300);
  await expect(log(page)).toHaveText('restore');
});

test('on a row inside a transformed dialog, as a Drawer is, the menu opens at the pointer (spec:AST-107 FR8)', async ({
  page,
}) => {
  await openStory(page, storybook(), STORY);
  // The row moves into a modal dialog on the right that keeps a transform,
  // as a Drawer's does: the dialog is then the containing block of every
  // fixed box inside it.
  await page.evaluate(() => {
    const row = document.querySelector('[data-testid="headless-row"]');
    if (row == null) {
      throw new Error('no row');
    }
    const dialog = document.createElement('dialog');
    dialog.style.transform = 'translateX(0)';
    dialog.style.margin = '80px 0 0 auto';
    dialog.style.width = '360px';
    const list = document.createElement('ul');
    list.append(row);
    dialog.append(list);
    document.body.append(dialog);
    dialog.showModal();
  });
  const at = await centerOf(page, 'headless-row');
  await page.mouse.click(at.x, at.y, {button: 'right'});
  const menu = page.getByRole('menu', {name: 'Inbox actions'});
  await expect(menu).toBeVisible();
  const box = await menu.boundingBox();
  if (box == null) {
    throw new Error('no menu box');
  }
  // The pointer sits at one of the menu's corners, whichever way it opens.
  const nearestX = Math.min(
    Math.abs(box.x - at.x),
    Math.abs(box.x + box.width - at.x),
  );
  const nearestY = Math.min(
    Math.abs(box.y - at.y),
    Math.abs(box.y + box.height - at.y),
  );
  expect(nearestX).toBeLessThan(12);
  expect(nearestY).toBeLessThan(12);
});

test('on a row inside a modal dialog, the menu takes focus and a choice acts (spec:AST-107 FR8)', async ({
  page,
}) => {
  await openStory(page, storybook(), STORY);
  // The row moves into a modal dialog, which leaves everything outside it
  // inert.
  await page.evaluate(() => {
    const row = document.querySelector('[data-testid="headless-row"]');
    if (row == null) {
      throw new Error('no row');
    }
    const dialog = document.createElement('dialog');
    const list = document.createElement('ul');
    list.append(row);
    dialog.append(list);
    document.body.append(dialog);
    dialog.showModal();
  });
  const at = await centerOf(page, 'headless-row');
  await page.mouse.click(at.x, at.y, {button: 'right'});
  const menu = page.getByRole('menu', {name: 'Inbox actions'});
  await expect(menu).toBeVisible();
  await expect.poll(async () => focusedRole(page)).toBe('menuitem');
  await page.getByRole('menuitem', {name: 'Archive'}).click();
  await expect(menu).toBeHidden();
  await expect(log(page)).toHaveText('open,archive,close');
});

test('ListItem rows with a menu keep ul > li and every divider: each row but the last draws its border (component:List FR13)', async ({
  page,
}) => {
  await openStory(page, storybook(), LIST_ITEMS_STORY);
  const list = page.getByTestId('menu-list');
  expect(
    await list.evaluate(element =>
      Array.from(element.children, child => child.localName),
    ),
  ).toEqual(['li', 'li', 'li', 'li']);
  const borders = await list.evaluate(element =>
    Array.from(element.children, child =>
      Number.parseFloat(getComputedStyle(child).borderBlockEndWidth),
    ),
  );
  expect(borders.slice(0, -1).every(width => width > 0)).toBe(true);
  expect(borders.at(-1)).toBe(0);
});

test('a right click on a ListItem row opens the menu named for that row (component:List FR13)', async ({
  page,
}) => {
  await openStory(page, storybook(), LIST_ITEMS_STORY);
  const row = page.getByTestId('menu-list').locator(':scope > li').nth(1);
  await row.click({button: 'right'});
  const menu = page.getByRole('menu', {name: 'Actions for Sent'});
  await expect(menu).toBeVisible();
  await expect.poll(async () => focusedRole(page)).toBe('menuitem');
  await page.keyboard.press('Escape');
  await expect(menu).toBeHidden();
});

test('on an element that is itself a modal dialog, the menu takes focus and keys, and a choice acts (spec:AST-107 FR8)', async ({
  page,
}) => {
  await openStory(page, storybook(), DIALOG_STORY);
  await page.getByRole('button', {name: 'Open message'}).click();
  const dialog = page.getByTestId('menu-dialog');
  await expect(dialog).toBeVisible();
  await page.getByText('Right click here').click({button: 'right'});
  const menu = page.getByRole('menu', {name: 'Message actions'});
  await expect(menu).toBeVisible();
  await expect.poll(async () => focusedName(page)).toBe('Archive');
  await page.keyboard.press('ArrowDown');
  await expect.poll(async () => focusedName(page)).toBe('Delete');
  await page.keyboard.press('ArrowUp');
  await page.getByRole('menuitem', {name: 'Archive'}).click();
  await expect(menu).toBeHidden();
  await expect(dialog).toBeVisible();
  await expect(page.getByTestId('dialog-log')).toHaveText('open,archive,close');
});

test('on an element that is itself a modal dialog, a right click or Shift+F10 inside its open menu leaves the menu where it is (spec:AST-107 FR8)', async ({
  page,
}) => {
  await openStory(page, storybook(), DIALOG_STORY);
  await page.getByRole('button', {name: 'Open message'}).click();
  await page.getByText('Right click here').click({button: 'right'});
  const menu = page.getByRole('menu', {name: 'Message actions'});
  await expect(menu).toBeVisible();
  await expect.poll(async () => focusedName(page)).toBe('Archive');
  // The menu's layer plays its entrance: read its box only once it rests.
  const layer = menu.locator('xpath=ancestor::*[@popover][1]');
  await waitForRest(layer);
  const before = await menu.boundingBox();
  const row = await page.getByRole('menuitem', {name: 'Delete'}).boundingBox();
  if (before == null || row == null) {
    throw new Error('the menu has no box');
  }
  await page.mouse.click(row.x + 5, row.y + row.height / 2, {button: 'right'});
  await page.keyboard.press('Shift+F10');
  await frames(page, 2);
  await waitForRest(layer);
  const after = await menu.boundingBox();
  expect(after, 'the menu stays shown').not.toBeNull();
  expect(Math.abs((after?.x ?? 0) - before.x)).toBeLessThan(4);
  expect(Math.abs((after?.y ?? 0) - before.y)).toBeLessThan(4);
  await expect(page.getByTestId('dialog-log')).toHaveText('open');
});

test("a right click on a row with its own menu inside a ContextMenu opens only the row's menu (spec:AST-107 FR8)", async ({
  page,
}) => {
  await openStory(page, storybook(), NESTED_STORY);
  await page.getByTestId('nested-row').click({button: 'right'});
  await expect(page.getByRole('menu', {name: 'Row menu'})).toBeVisible();
  await expect(page.getByRole('menu', {name: 'Region menu'})).toBeHidden();
});
