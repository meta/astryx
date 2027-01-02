// Copyright (c) Meta Platforms, Inc. and affiliates.
// @pr-a11y scope ^(packages/lab/(src/TableColumnSettingsMenu/|blocks/TableColumnSettingsMenu)|apps/storybook/stories/TableColumnSettingsMenu\.stories\.tsx)

/**
 * @file TableColumnSettingsMenu.a11y.chromium.spec.ts
 * @input The Lab/TableColumnSettingsMenu stories in a built Storybook and real
 *   Chromium keyboard input
 * @output Browser evidence for the menu's keyboard path, accessible names,
 *   announcement, bounded height and focus return
 * @position Chromium proof for Lab's TableColumnSettingsMenu
 */

import {expect, test, type Page} from '@astryxdesign/a11y-spec/playwright';
import {openStory, withStorybook} from '@astryxdesign/interaction-harness';

const storybook = withStorybook(test);

const headers = (page: Page) =>
  page.locator('#storybook-root thead th').allInnerTexts();

async function openMenuFromKeyboard(page: Page) {
  const trigger = page.getByRole('button', {name: 'Columns'});
  await trigger.focus();
  await page.keyboard.press('Enter');
  const menu = page.getByRole('menu');
  await expect(menu).toBeVisible();
  return {trigger, menu};
}

test('hides a column from the keyboard and returns focus to the trigger', async ({
  page,
}) => {
  await openStory(page, storybook(), 'lab-tablecolumnsettingsmenu--compact');
  expect(await headers(page)).toEqual(['Name', 'Email', 'Role']);

  const {trigger, menu} = await openMenuFromKeyboard(page);
  await expect(trigger).toHaveAttribute('aria-expanded', 'true');
  const email = menu.getByRole('menuitemcheckbox', {name: 'Email'});
  await expect(email).toBeFocused();
  await expect(
    menu.getByRole('menuitemcheckbox', {name: /^Name\s*Always shown$/}),
  ).toHaveAttribute('aria-disabled', 'true');

  await page.keyboard.press('Space');
  await expect(email).toHaveAttribute('aria-checked', 'false');
  expect(await headers(page)).toEqual(['Name', 'Role']);
  await expect(email).toBeFocused();

  await page.keyboard.press('Space');
  expect(await headers(page)).toEqual(['Name', 'Email', 'Role']);

  await page.keyboard.press('Escape');
  await expect(menu).toBeHidden();
  await expect(trigger).toBeFocused();
  await expect(trigger).toHaveAttribute('aria-expanded', 'false');
});

test('a long column list scrolls inside its height cap and Show all announces the count', async ({
  page,
}) => {
  await openStory(
    page,
    storybook(),
    'lab-tablecolumnsettingsmenu--many-columns',
  );
  const {menu} = await openMenuFromKeyboard(page);

  const size = await menu.evaluate(node => {
    let element: HTMLElement | null = node as HTMLElement;
    while (element != null && element.scrollHeight <= element.clientHeight) {
      element = element.parentElement;
    }
    return element == null
      ? null
      : {client: element.clientHeight, scroll: element.scrollHeight};
  });
  if (size == null) {
    throw new Error('no element of the menu scrolls');
  }
  expect(size.client).toBeLessThanOrEqual(320);
  expect(size.scroll).toBeGreaterThan(size.client);

  await expect(menu.getByRole('group', {name: 'Employment'})).toBeAttached();
  await page.keyboard.press('End');
  const hideAll = menu.getByRole('menuitem', {name: 'Hide all'});
  await expect(hideAll).toBeFocused();
  await expect(hideAll).toBeInViewport();

  await page.keyboard.press('ArrowUp');
  const showAll = menu.getByRole('menuitem', {name: 'Show all'});
  await expect(showAll).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(menu).toBeVisible();
  await expect(showAll).toBeFocused();
  await expect(
    page.getByText('12 of 12 shown', {exact: true}).first(),
  ).toBeVisible();
  await expect(
    page.getByRole('status').filter({hasText: '12 of 12 shown'}),
  ).toHaveCount(1);
  expect(await headers(page)).toHaveLength(12);
});
