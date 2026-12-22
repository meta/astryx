// Copyright (c) Meta Platforms, Inc. and affiliates.
// @pr-a11y release-only

/**
 * @file SizeRootFontSize.a11y.chromium.spec.ts
 * @input The checked-in Stack story, and Chromium at several root font sizes
 * @output Browser evidence that element sizes and radius steps follow the
 *   root font size, and that hairlines, focus rings and radius sentinels keep
 *   their px values
 * @position Theme token proof (WCAG 2.2 SC 1.4.4 Resize Text). A reader who
 *   raises the browser's font size gets larger text; the controls that hold
 *   that text grow with it, and stay exactly as they were at a 16px root.
 */

import {expect, test, type Page} from '@astryxdesign/a11y-spec/playwright';
import {
  DEFAULT_STORYBOOK_DIR,
  serveStorybook,
  type StaticServer,
} from '@astryxdesign/a11y-spec/storybook';

/** Tokens that follow the root font size. */
const SCALED_TOKENS = [
  '--size-element-sm',
  '--size-element-md',
  '--size-element-lg',
  '--radius-inner',
  '--radius-element',
  '--radius-container',
  '--radius-page',
  '--radius-chat',
] as const;

/** Tokens that keep their px value at every root font size. */
const FIXED_TOKENS = [
  '--border-width',
  '--focus-outline-width',
  '--focus-outline-offset',
  '--radius-none',
  '--radius-full',
] as const;

let storybook: StaticServer;

test.beforeAll(async () => {
  storybook = await serveStorybook(
    process.env.ASTRYX_STORYBOOK_DIR ?? DEFAULT_STORYBOOK_DIR,
  );
});

test.afterAll(async () => {
  await storybook?.close();
});

async function openStory(page: Page, rootFontSizePx: number) {
  await page.goto(
    `${storybook.origin}/iframe.html?id=core-stack--vertical&viewMode=story`,
    {waitUntil: 'load'},
  );
  await page.locator('#storybook-root > *').first().waitFor();
  // The browser's font-size setting changes the root font size; setting it
  // on the root element is the same input, without restarting the browser.
  await page.evaluate(size => {
    document.documentElement.style.fontSize = `${size}px`;
  }, rootFontSizePx);
}

/** Each token's used length in px, read off a probe's width. */
async function lengths(
  page: Page,
  names: ReadonlyArray<string>,
): Promise<Record<string, number>> {
  return page.evaluate(tokenNames => {
    const probe = document.createElement('div');
    probe.style.position = 'absolute';
    document.body.append(probe);
    const used: Record<string, number> = {};
    for (const name of tokenNames) {
      probe.style.width = `var(${name})`;
      used[name] = Number.parseFloat(getComputedStyle(probe).width);
    }
    probe.remove();
    return used;
  }, names);
}

// The story's theme sets the values at a 16px root; 24px and 32px are text at
// 150% and 200%.
test('element sizes and radius steps scale with the root, and hairlines, focus rings and radius sentinels keep px', async ({
  page,
}) => {
  await openStory(page, 16);
  const atDefault = await lengths(page, [...SCALED_TOKENS, ...FIXED_TOKENS]);
  expect(atDefault['--size-element-md']).toBeCloseTo(32, 3);
  for (const rootFontSizePx of [24, 32]) {
    const scale = rootFontSizePx / 16;
    await openStory(page, rootFontSizePx);
    const used = await lengths(page, [...SCALED_TOKENS, ...FIXED_TOKENS]);
    for (const name of SCALED_TOKENS) {
      expect(used[name], `${name} at ${rootFontSizePx}px`).toBeCloseTo(
        atDefault[name] * scale,
        3,
      );
    }
    for (const name of FIXED_TOKENS) {
      expect(used[name], `${name} at ${rootFontSizePx}px`).toBeCloseTo(
        atDefault[name],
        3,
      );
    }
  }
});
