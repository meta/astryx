// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file ButtonTextSize.interaction.browser.spec.ts
 * @input The built Button stories: every Button-family member at each size,
 *   at several text sizes and page zoom levels, under a theme that changes the
 *   element-size tokens, with a caller's own height, and with labels enlarged
 *   past the element size
 * @output Real-browser evidence that a member whose label does not wrap is
 *   exactly its size token at every text size, zoom level and theme, that a
 *   caller's minHeight replaces the token and its height alone does not, and
 *   that a label line taller than the token stays inside its button
 * @position Browser proof of the Button family's control height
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

async function openStory(
  page: Page,
  story: string,
  theme = 'neutral',
): Promise<void> {
  await page.goto(
    `${storybook.origin}/iframe.html?id=core-button--${story}&viewMode=story&globals=astryxTheme:${theme}`,
  );
  await page.locator('#storybook-root button').first().waitFor();
}

/** Each labelled button's box against its label's line box. */
async function readButtons(page: Page) {
  return page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>('#storybook-root button')]
      .filter(button => (button.textContent ?? '').trim() !== '')
      .map(button => {
        const range = document.createRange();
        range.selectNodeContents(button);
        const label = range.getBoundingClientRect();
        const box = button.getBoundingClientRect();
        return {
          name: (button.textContent ?? '').trim(),
          height: box.height,
          above: box.top - label.top,
          below: label.bottom - box.bottom,
        };
      }),
  );
}

// Each theme's labelled buttons keep exactly their element heights at the
// default text size, block padding included.
for (const theme of ['neutral', 'butter']) {
  test(`at the default text size each size keeps its element height: ${theme}`, async ({
    page,
  }) => {
    await openStory(page, 'size-variants', theme);
    const fits = await page.evaluate(() =>
      [...document.querySelectorAll<HTMLElement>('#storybook-root button')].map(
        button => {
          const probe = document.createElement('div');
          probe.style.height = `var(--size-element-${button.dataset.size})`;
          button.parentElement?.append(probe);
          const expected = probe.getBoundingClientRect().height;
          probe.remove();
          return (
            expected > 0 &&
            Math.abs(button.getBoundingClientRect().height - expected) < 0.5
          );
        },
      ),
    );
    expect(fits).toEqual([true, true, true]);
  });
}

for (const story of ['primary', 'size-variants', 'icon-with-text']) {
  test(`a label larger than the element size grows its button: ${story}`, async ({
    page,
  }) => {
    await openStory(page, story);
    // Grows the labels' text, but not the element sizes, the way iOS Dynamic
    // Type grows theme text at its accessibility sizes.
    await page.addStyleTag({
      content: '#storybook-root button { font-size: 40px; line-height: 60px; }',
    });
    const buttons = await readButtons(page);
    expect(buttons.length).toBeGreaterThan(0);
    for (const button of buttons) {
      expect(button.above, button.name).toBeLessThanOrEqual(1);
      expect(button.below, button.name).toBeLessThanOrEqual(1);
    }
  });
}

/**
 * Each family member's height beside the height its own size token resolves
 * to. Buttons inside a `data-caller` row size themselves and are left out.
 */
async function familyHeights(page: Page) {
  return page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>('#storybook-root button')]
      .filter(button => button.closest('[data-caller]') == null)
      .map(button => {
        const probe = document.createElement('div');
        probe.style.height = `var(--size-element-${button.dataset.size})`;
        button.parentElement?.append(probe);
        const token = probe.getBoundingClientRect().height;
        probe.remove();
        return {
          name: button.getAttribute('aria-label') ?? button.textContent ?? '',
          size: button.dataset.size ?? '',
          height: button.getBoundingClientRect().height,
          token,
        };
      }),
  );
}

async function openFamily(page: Page): Promise<void> {
  await openStory(page, 'family-heights');
}

function expectTokenHeights(
  heights: Awaited<ReturnType<typeof familyHeights>>,
  where: string,
) {
  // Button, IconButton, ToggleButton, two ButtonGroup members and two
  // ToggleButtonGroup members, at each of three sizes.
  expect(heights.length, where).toBe(21);
  for (const button of heights) {
    expect(button.token, `${button.name} ${where}`).toBeGreaterThan(0);
    expect(
      Math.abs(button.height - button.token),
      `${button.name} (${button.size}) ${where}`,
    ).toBeLessThan(0.5);
  }
}

// 24, 32 and 48px are text at 150%, 200% and 300%.
for (const rootFontSizePx of [16, 24, 32, 48]) {
  test(`every family member is exactly its size token at a ${rootFontSizePx}px root`, async ({
    page,
  }) => {
    await openFamily(page);
    await page.evaluate(size => {
      document.documentElement.style.fontSize = `${size}px`;
    }, rootFontSizePx);
    const heights = await familyHeights(page);
    expectTokenHeights(heights, `at ${rootFontSizePx}px`);
    // The token follows the root font size.
    const md = heights.find(button => button.size === 'md');
    expect(md?.token).toBeCloseTo((32 * rootFontSizePx) / 16, 1);
  });
}

for (const zoom of [1.5, 2, 3]) {
  test(`every family member is exactly its size token at ${zoom * 100}% zoom`, async ({
    page,
  }) => {
    await openFamily(page);
    await page.evaluate(level => {
      document.documentElement.style.zoom = String(level);
    }, zoom);
    expectTokenHeights(await familyHeights(page), `at ${zoom * 100}% zoom`);
  });
}

test('a theme that changes the element-size tokens moves every family member', async ({
  page,
}) => {
  await openFamily(page);
  await page.addStyleTag({
    content:
      '#storybook-root { --size-element-sm: 1.875rem; --size-element-md: 2.75rem; --size-element-lg: 3.5rem; }',
  });
  const heights = await familyHeights(page);
  expectTokenHeights(heights, 'under a custom theme');
  const expected: Record<string, number> = {sm: 30, md: 44, lg: 56};
  for (const button of heights) {
    expect(button.token, button.name).toBeCloseTo(expected[button.size], 1);
  }
});

test("a caller's minHeight replaces the size token, and its height alone does not", async ({
  page,
}) => {
  await openFamily(page);
  const caller = await page.evaluate(() =>
    Object.fromEntries(
      [
        ...document.querySelectorAll<HTMLElement>(
          '#storybook-root [data-caller] button',
        ),
      ].map(button => [
        button.textContent?.trim() ?? '',
        button.getBoundingClientRect().height,
      ]),
    ),
  );
  expect(caller['Tiny']).toBeCloseTo(20, 1);
  expect(caller['Height only']).toBeCloseTo(28, 1);
});
