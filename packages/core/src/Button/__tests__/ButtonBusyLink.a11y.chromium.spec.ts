// Copyright (c) Meta Platforms, Inc. and affiliates.
// @pr-a11y scope core/Button

/**
 * @file ButtonBusyLink.a11y.chromium.spec.ts
 * @input The `Core/Button` Busy Link story in a built Storybook, with real
 *   mouse and keyboard input.
 * @output Real-engine proof that a busy link Button blocks an ordinary click
 *   and Enter, and lets the platform's new-tab click (Command on Apple,
 *   Control elsewhere) open its destination in a new tab, and a Shift-click
 *   open it in a new window, without calling the caller's or an ancestor's
 *   handler; off Apple a Meta-click stays blocked.
 * @position Run with `pnpm test:a11y-contract`. jsdom opens no tab or
 *   window, so only a browser shows the modified click's default.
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

async function open(page: Page) {
  await page.goto(
    `${storybook.origin}/iframe.html?id=core-button--busy-link&viewMode=story`,
  );
  const link = page.locator('#storybook-root a[href="#report"]');
  await expect(link).toHaveAttribute('aria-busy', 'true');
  return link;
}

const untouched = 'Button clicks: 0. Ancestor clicks: 0.';

test("the platform's new-tab click on a busy link opens a new tab and calls no handler", async ({
  page,
  context,
}) => {
  const link = await open(page);
  const before = page.url();

  const [tab] = await Promise.all([
    context.waitForEvent('page'),
    link.click({modifiers: ['ControlOrMeta'], force: true}),
  ]);

  await expect.poll(() => tab.url()).toContain('#report');
  expect(page.url()).toBe(before);
  await expect(page.getByText(untouched)).toBeVisible();
  await tab.close();
});

test('a Shift-click on a busy link opens a new window and calls no handler', async ({
  page,
  context,
}) => {
  const link = await open(page);
  const before = page.url();

  const [win] = await Promise.all([
    context.waitForEvent('page'),
    link.click({modifiers: ['Shift'], force: true}),
  ]);

  await expect.poll(() => win.url()).toContain('#report');
  expect(page.url()).toBe(before);
  await expect(page.getByText(untouched)).toBeVisible();
  await win.close();
});

test('an ordinary click and Enter on a busy link stay blocked', async ({
  page,
  context,
}) => {
  const link = await open(page);
  const before = page.url();

  await link.click({force: true});
  await link.focus();
  await page.keyboard.press('Enter');
  // Two frames, so a navigation either input started would show.
  await page.evaluate(
    async () =>
      new Promise(resolve =>
        requestAnimationFrame(() => requestAnimationFrame(resolve)),
      ),
  );

  expect(page.url()).toBe(before);
  expect(context.pages()).toHaveLength(1);
  await expect(page.getByText(untouched)).toBeVisible();
});

test('off Apple, a Meta-click on a busy link stays blocked', async ({
  page,
  context,
}) => {
  const link = await open(page);
  test.skip(
    await page.evaluate(() => /Mac|iPhone|iPad|iPod/.test(navigator.platform)),
    'Meta is the new-tab key on Apple platforms',
  );
  const before = page.url();

  await link.click({modifiers: ['Meta'], force: true});
  // Two frames, so a navigation the click started would show.
  await page.evaluate(
    async () =>
      new Promise(resolve =>
        requestAnimationFrame(() => requestAnimationFrame(resolve)),
      ),
  );

  expect(page.url()).toBe(before);
  expect(context.pages()).toHaveLength(1);
  await expect(page.getByText(untouched)).toBeVisible();
});
