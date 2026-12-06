// Copyright (c) Meta Platforms, Inc. and affiliates.
// @pr-a11y scope ^(packages/core/src/Selector/|apps/storybook/stories/Selector\.stories)

/**
 * @file SelectorCallerTrigger.interaction.browser.spec.ts
 * @input The Selector "Caller Rendered Trigger" story in a built Storybook: a
 *   Notes field, then a filter-bar pill rendered through `renderTrigger`
 * @output Real-browser evidence for `component:Selector` FR11 and AR7: the
 *   list anchors to the pill's own box, the pill opens and closes from the
 *   keyboard with its own focus ring, and focus returns to the pill on every
 *   close, even after a press on the Notes field
 * @position Testing; the unit cases are Selector/Selector.test.tsx and
 *   Selector/Selector.fr10.test.tsx
 *
 * SYNC: When modified, update the FR11, AR7 Verification row in
 * Selector.spec.md.
 */

import {expect, test, type Page} from '@astryxdesign/a11y-spec/playwright';
import {
  DEFAULT_STORYBOOK_DIR,
  serveStorybook,
  type StaticServer,
} from '@astryxdesign/a11y-spec/storybook';

test.skip(
  ({browserName}) => browserName !== 'chromium',
  'Chromium evidence; the jsdom cases cover the wiring in every engine',
);

let storybook: StaticServer | undefined;
test.beforeAll(async () => {
  storybook = await serveStorybook(
    process.env.ASTRYX_STORYBOOK_DIR ?? DEFAULT_STORYBOOK_DIR,
  );
});
test.afterAll(async () => {
  await storybook?.close();
});

async function openStory(page: Page) {
  await page.setViewportSize({width: 800, height: 600});
  await page.goto(
    `${storybook?.origin ?? ''}/iframe.html?id=core-selector--caller-rendered-trigger&viewMode=story`,
  );
  const pill = page.getByRole('combobox', {name: 'Status'});
  await expect(pill).toBeVisible();
  await expect(pill).toHaveText('Status: Open');
  return pill;
}

test('the list anchors to the pill', async ({page}) => {
  const pill = await openStory(page);
  await pill.click();
  const listbox = page.getByRole('listbox', {name: 'Status'});
  await expect(listbox).toBeVisible();
  const pillBox = await pill.boundingBox();
  const listBox = await listbox.boundingBox();
  if (pillBox == null || listBox == null) {
    throw new Error('The pill or the list has no box');
  }
  // The list starts at the pill's start edge and sits on or just below it.
  expect(Math.abs(listBox.x - pillBox.x)).toBeLessThanOrEqual(8);
  expect(listBox.y).toBeLessThanOrEqual(pillBox.y + pillBox.height + 8);
  expect(listBox.y + listBox.height).toBeGreaterThan(pillBox.y);
});

test('the keyboard opens and closes the list from the pill, which keeps its own focus ring', async ({
  page,
}) => {
  const pill = await openStory(page);
  // The Notes field comes first, so one Tab from it reaches the pill.
  await page.getByRole('textbox', {name: 'Notes'}).focus();
  await page.keyboard.press('Tab');
  await expect(pill).toBeFocused();
  expect(await pill.evaluate(el => el.matches(':focus-visible'))).toBe(true);
  await page.keyboard.press('ArrowDown');
  await expect(pill).toHaveAttribute('aria-expanded', 'true');
  await page.keyboard.press('Escape');
  await expect(pill).toHaveAttribute('aria-expanded', 'false');
  await expect(pill).toBeFocused();
});

test('a press on another field closes the list and returns focus to the pill', async ({
  page,
}) => {
  const pill = await openStory(page);
  await pill.click();
  await expect(pill).toHaveAttribute('aria-expanded', 'true');
  await page.getByRole('textbox', {name: 'Notes'}).click();
  await expect(pill).toHaveAttribute('aria-expanded', 'false');
  await expect(pill).toBeFocused();
});
