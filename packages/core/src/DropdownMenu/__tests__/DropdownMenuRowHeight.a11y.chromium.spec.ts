// Copyright (c) Meta Platforms, Inc. and affiliates.
// @pr-a11y scope core/DropdownMenu

/**
 * @file DropdownMenuRowHeight.a11y.chromium.spec.ts
 * @input The `Core/DropdownMenu` MixedRowSizes story in a built Storybook
 * @output Real-engine proof that action, checkbox, radio, and sub-menu rows
 *   render at the same height (28 / 32 / 36 px) across `sm`, `md`, and `lg`
 *   menus, and keep equal height with inline-end markers on coarse pointers.
 * @position Run with `pnpm test:a11y-contract`.
 */

import {expect, test, type Page} from '@astryxdesign/a11y-spec/playwright';
import {holdMotionStill} from '@astryxdesign/a11y-spec/chromium';
import {
  DEFAULT_STORYBOOK_DIR,
  serveStorybook,
  type StaticServer,
} from '@astryxdesign/a11y-spec/storybook';

const STORY_ID = 'core-dropdownmenu--mixed-row-sizes';

const EXPECTED_HEIGHTS = {
  sm: 28,
  md: 32,
  lg: 36,
} as const;

async function settle(page: Page) {
  await holdMotionStill(page);
  await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all(
      document
        .getAnimations()
        .filter(animation =>
          Number.isFinite(
            Number(animation.effect?.getComputedTiming().endTime),
          ),
        )
        .map(async animation => animation.finished.catch(() => undefined)),
    );
  });
}

let storybook: StaticServer;
test.beforeAll(async () => {
  storybook = await serveStorybook(
    process.env.ASTRYX_STORYBOOK_DIR ?? DEFAULT_STORYBOOK_DIR,
  );
});
test.afterAll(async () => {
  await storybook?.close();
});

for (const size of ['sm', 'md', 'lg'] as const) {
  test(`action, checkbox, radio, and sub-menu rows share height at ${size}`, async ({
    page,
  }) => {
    await page.goto(
      `${storybook.origin}/iframe.html?id=${STORY_ID}&viewMode=story`,
      {waitUntil: 'load'},
    );
    await page.getByRole('button', {name: `Menu ${size}`}).click();

    const menu = page.getByRole('menu', {name: `Menu ${size}`});
    await expect(menu).toBeVisible();
    await settle(page);

    const rows = [
      menu.getByRole('menuitem', {name: 'Rename'}),
      menu.getByRole('menuitemcheckbox', {name: 'Show archived'}),
      menu.getByRole('menuitemradio', {name: 'Newest'}),
      menu.getByRole('menuitemradio', {name: 'Oldest'}),
      menu.getByRole('menuitem', {name: 'More'}),
    ];

    const heights: number[] = [];
    for (const row of rows) {
      await expect(row).toBeVisible();
      const box = await row.boundingBox();
      expect(box).not.toBeNull();
      if (box) {
        heights.push(Math.round(box.height));
      }
    }

    expect(heights).toEqual(Array(rows.length).fill(EXPECTED_HEIGHTS[size]));
  });
}

test('coarse-pointer popover keeps equal row height and moves choice markers to inline end', async ({
  browser,
}) => {
  const context = await browser.newContext({
    viewport: {width: 402, height: 714},
    hasTouch: true,
    isMobile: true,
  });
  const page = await context.newPage();
  await page.goto(
    `${storybook.origin}/iframe.html?id=${STORY_ID}&viewMode=story`,
    {waitUntil: 'load'},
  );
  await page.getByRole('button', {name: 'Menu md'}).click();

  const menu = page.getByRole('menu', {name: 'Menu md'});
  await expect(menu).toBeVisible();
  await settle(page);

  const metrics = await menu.evaluate(el => {
    const action = el.querySelector<HTMLElement>('[role="menuitem"]');
    const checkbox = el.querySelector<HTMLElement>('[role="menuitemcheckbox"]');
    const radio = el.querySelector<HTMLElement>('[role="menuitemradio"]');
    const checkMarker = checkbox?.querySelector<HTMLElement>(
      '.astryx-checkbox-indicator',
    );
    const radioMarker = radio?.querySelector<HTMLElement>(
      '.astryx-dropdown-menu-radio',
    );
    return {
      actionHeight: action?.getBoundingClientRect().height ?? 0,
      checkboxHeight: checkbox?.getBoundingClientRect().height ?? 0,
      radioHeight: radio?.getBoundingClientRect().height ?? 0,
      checkAtEnd:
        checkbox && checkMarker
          ? checkMarker.getBoundingClientRect().left >
            checkbox.getBoundingClientRect().left +
              checkbox.getBoundingClientRect().width / 2
          : false,
      radioAtEnd:
        radio && radioMarker
          ? radioMarker.getBoundingClientRect().left >
            radio.getBoundingClientRect().left +
              radio.getBoundingClientRect().width / 2
          : false,
    };
  });

  expect(metrics.actionHeight).toBeGreaterThanOrEqual(32);
  expect(Math.round(metrics.checkboxHeight)).toBe(
    Math.round(metrics.actionHeight),
  );
  expect(Math.round(metrics.radioHeight)).toBe(
    Math.round(metrics.actionHeight),
  );
  expect(metrics.checkAtEnd).toBe(true);
  expect(metrics.radioAtEnd).toBe(true);

  await context.close();
});
