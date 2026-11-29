// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file TokenTabOrder.a11y.chromium.spec.ts
 * @input The `Core/Token` Rejected Destination story in a built Storybook,
 *   enabled and disabled, tabbed through with real keyboard input.
 * @output Real-engine proof that disabling a link token whose `href` is a
 *   rejected destination adds no tab stop, for the link and link-and-remove
 *   structures, in both Tab directions (spec:AST-085 FR1).
 * @position Run with `pnpm test:a11y-contract`. The unit test walks the order
 *   as jsdom computes it; only a browser's own focus navigation shows it.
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

const STORY = 'core-token--rejected-destination';
const REMOVE = 'Remove Removable script link';
/** The row's tab stops, enabled or disabled: no anchor is one of them. */
const STOPS = ['Before', REMOVE, 'After'];

async function open(page: Page, isDisabled: boolean) {
  await page.goto(
    `${storybook.origin}/iframe.html?id=${STORY}&viewMode=story&args=isDisabled:!${isDisabled}`,
  );
  const root = page.locator('#storybook-root');
  // Both tokens render an anchor with no destination, disabled as asked.
  await expect(root.locator('a')).toHaveCount(2);
  await expect(root.locator('a[href]')).toHaveCount(0);
  await expect(root.locator('a[aria-disabled="true"]')).toHaveCount(
    isDisabled ? 2 : 0,
  );
}

/** Tabs from one end button and names each stop up to the other. */
async function tabStops(page: Page, key: 'Tab' | 'Shift+Tab') {
  const [from, to] = key === 'Tab' ? ['Before', 'After'] : ['After', 'Before'];
  await page.getByRole('button', {name: from, exact: true}).focus();
  const stops = [from];
  // One press more than the row needs, so an added stop shows up in the list.
  for (let press = 0; press < STOPS.length + 1; press += 1) {
    await page.keyboard.press(key);
    const stop = await page.evaluate(() => {
      const element = document.activeElement;
      return (
        element?.getAttribute('aria-label') ?? element?.textContent ?? 'nothing'
      );
    });
    stops.push(stop);
    if (stop === to) {
      break;
    }
  }
  return stops;
}

for (const isDisabled of [false, true]) {
  test(`${isDisabled ? 'disabled' : 'enabled'} link tokens with a rejected destination add no tab stop`, async ({
    page,
  }) => {
    await open(page, isDisabled);
    expect(await tabStops(page, 'Tab')).toEqual(STOPS);
    expect(await tabStops(page, 'Shift+Tab')).toEqual([...STOPS].reverse());
  });
}
