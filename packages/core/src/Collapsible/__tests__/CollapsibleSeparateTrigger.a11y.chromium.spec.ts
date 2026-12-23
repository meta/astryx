// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file CollapsibleSeparateTrigger.a11y.chromium.spec.ts
 * @input The built Storybook's `Core/Collapsible` "Separate Trigger" story:
 *   one button that opens an inline area and one that opens a Drawer, both
 *   through useCollapsible with no caller aria-*
 * @output Real-Chromium proof of `component:Collapsible` FR11–FR12 and
 *   `component:Drawer` FR22: each button is announced as a collapsed button,
 *   its aria-controls names the area it opens, and it is expanded while that
 *   area is open. The inline button is reachable expanded; the Drawer button
 *   is inert while its modal Drawer is open, so its state is read from the DOM
 * @position Testing; the unit cases are in useCollapsible.test.tsx and
 *   Drawer.test.tsx
 *
 * SYNC: When modified, update the FR11–FR12 Verification row in
 * Collapsible.spec.md and the FR22 row in Drawer.spec.md.
 */

import {expect, test, type Page} from '@astryxdesign/a11y-spec/playwright';
import {
  DEFAULT_STORYBOOK_DIR,
  serveStorybook,
  type StaticServer,
} from '@astryxdesign/a11y-spec/storybook';

let storybook: StaticServer;

test.beforeAll(async () => {
  storybook = await serveStorybook(DEFAULT_STORYBOOK_DIR);
});

test.afterAll(async () => {
  await storybook?.close();
});

async function openStory(page: Page): Promise<void> {
  await page.goto(
    `${storybook.origin}/iframe.html?id=core-collapsible--separate-trigger&viewMode=story`,
  );
  await page.getByRole('button', {name: 'Details'}).waitFor();
}

test('a separate button that opens an inline area is announced collapsed, then expanded, and points at the area', async ({
  page,
}) => {
  await openStory(page);
  const collapsed = page.getByRole('button', {
    name: 'Details',
    expanded: false,
  });
  await expect(collapsed).toBeVisible();
  const controls = await collapsed.getAttribute('aria-controls');
  expect(controls).toBeTruthy();
  await expect(page.locator(`[id="${controls}"]`)).toBeHidden();

  await collapsed.click();

  await expect(
    page.getByRole('button', {name: 'Details', expanded: true}),
  ).toBeVisible();
  const region = page.locator(`[id="${controls}"]`);
  await expect(region).toBeVisible();
  await expect(region).toContainText('Ships in two days.');
});

test('a separate button that opens a Drawer points at the open dialog', async ({
  page,
}) => {
  await openStory(page);
  const collapsed = page.getByRole('button', {
    name: 'Filters',
    expanded: false,
  });
  await expect(collapsed).toBeVisible();
  const controls = await collapsed.getAttribute('aria-controls');
  expect(controls).toBeTruthy();

  await collapsed.click();

  const dialog = page.getByRole('dialog', {name: 'Filters'});
  await expect(dialog).toBeVisible();
  await expect(dialog).toHaveAttribute('id', controls ?? '');
  // The Drawer is modal, so read the trigger's state through the DOM.
  await expect(
    page.locator(`button[aria-controls="${controls}"]`),
  ).toHaveAttribute('aria-expanded', 'true');
});
