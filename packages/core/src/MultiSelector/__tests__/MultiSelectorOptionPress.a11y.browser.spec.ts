// Copyright (c) Meta Platforms, Inc. and affiliates.
// @pr-a11y scope ^(packages/core/src/MultiSelector/|apps/storybook/stories/MultiSelector\.stories)

/**
 * @file MultiSelectorOptionPress.a11y.browser.spec.ts
 * @input The MultiSelector "Default" and "Searchable" stories in a built
 *   Storybook, driven by the keyboard and a real mouse
 * @output Browser proof, in Chromium and WebKit, that a mouse press on an option or
 *   on Select all keeps DOM focus in the field: the trigger, or the search
 *   input. Arrow keys then still move the highlight, and typing still
 *   filters
 * @position Cross-browser proof for the MultiSelector field focus after a
 *   row press; only a real engine moves focus on a mouse press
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

async function openStory(page: Page, story: string) {
  await page.goto(
    `${storybook.origin}/iframe.html?id=core-multiselector--${story}&viewMode=story`,
  );
}

const focusedTag = async (page: Page): Promise<string> =>
  page.evaluate(() => document.activeElement?.tagName ?? '');

test('a mouse press on an option keeps focus on the trigger, so ArrowDown still moves the highlight', async ({
  page,
}) => {
  await openStory(page, 'default');
  const combobox = page.getByRole('combobox', {name: 'Columns'});
  await combobox.focus();
  await page.keyboard.press('ArrowDown');
  const listbox = page.getByRole('listbox');
  await expect(listbox).toBeVisible();
  const email = listbox.getByRole('option', {name: 'Email'});
  await email.click();
  await expect(email).toHaveAttribute('aria-selected', 'true');
  await expect(combobox).toBeFocused();
  const before = await combobox.getAttribute('aria-activedescendant');
  await page.keyboard.press('ArrowDown');
  await expect(combobox).not.toHaveAttribute(
    'aria-activedescendant',
    before ?? '',
  );
  await expect(listbox).toBeVisible();
});

test('a mouse press on an option or Select all keeps focus in the search input, so typing still filters', async ({
  page,
}) => {
  await openStory(page, 'searchable');
  // With hasSearch the trigger is a button, and the search input is the
  // combobox.
  await page.getByRole('button', {name: 'Countries'}).click();
  const listbox = page.getByRole('listbox');
  await expect(listbox).toBeVisible();
  expect(await focusedTag(page)).toBe('INPUT');
  // With the list open, the search input is the only combobox.
  const search = page.getByRole('combobox');
  await expect(search).toBeFocused();
  const canada = listbox.getByRole('option', {name: 'Canada'});
  await canada.click();
  await expect(canada).toHaveAttribute('aria-selected', 'true');
  await expect(search).toBeFocused();
  await listbox.getByRole('option', {name: /Select all/}).click();
  await expect(search).toBeFocused();
  await page.keyboard.type('Ger');
  await expect(listbox.getByRole('option', {name: 'Germany'})).toBeVisible();
  await expect(listbox.getByRole('option', {name: 'Canada'})).toHaveCount(0);
});
