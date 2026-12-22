// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file ButtonTextSize.interaction.browser.spec.ts
 * @input The built Button stories: every Button-family member at each size,
 *   at several text sizes and page zoom levels, under a theme that changes the
 *   element-size tokens, with a caller's own height, and with labels enlarged
 *   past the element size
 * @output Real-browser evidence that a member whose label does not wrap is
 *   exactly its size token at every text size, zoom level and theme, that a
 *   caller's minHeight with height sets a smaller size while either alone
 *   stops at the token and a minHeight above the token makes it taller, and
 *   that a label line taller than the token is cut at its button's edges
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
  test(`a label line taller than the token holds the token and is cut: ${story}`, async ({
    page,
  }) => {
    await openStory(page, story);
    // Grows the labels' text, but not the root font size, the way iOS Dynamic
    // Type grows theme text at its accessibility sizes.
    await page.addStyleTag({
      content: '#storybook-root button { font-size: 40px; line-height: 60px; }',
    });
    const heights = await page.evaluate(() =>
      [...document.querySelectorAll<HTMLElement>('#storybook-root button')].map(
        button => {
          const probe = document.createElement('div');
          probe.style.height = `var(--size-element-${button.dataset.size})`;
          button.parentElement?.append(probe);
          const token = probe.getBoundingClientRect().height;
          probe.remove();
          const box = button.getBoundingClientRect();
          const label = [...button.querySelectorAll('span')].find(
            span => getComputedStyle(span).textOverflow === 'ellipsis',
          );
          const clip = label?.getBoundingClientRect();
          return {
            name: (button.textContent ?? '').trim(),
            height: box.height,
            token,
            isClippedInside:
              clip == null ||
              (clip.top >= box.top - 0.5 && clip.bottom <= box.bottom + 0.5),
          };
        },
      ),
    );
    expect(heights.length).toBeGreaterThan(0);
    for (const button of heights) {
      expect(button.token, button.name).toBeGreaterThan(0);
      expect(Math.abs(button.height - button.token), button.name).toBeLessThan(
        0.5,
      );
      expect(button.isClippedInside, button.name).toBe(true);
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

test("Core's own 20px controls keep 20px under the token floor", async ({
  page,
}) => {
  // A sortable Table header's Sort trigger sets a minimum height of its own.
  await page.goto(
    `${storybook.origin}/iframe.html?id=core-tablesortable--single-sort&viewMode=story`,
  );
  const sort = page.locator('#storybook-root th button').first();
  await sort.waitFor();
  expect((await sort.boundingBox())?.height).toBeCloseTo(20, 1);
});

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

// 32 and 48px are text at 200% and 300%.
for (const rootFontSizePx of [16, 32, 48]) {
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

for (const zoom of [2, 3]) {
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

// Butter and Chocolate draw borders and their own padding on some members.
for (const theme of ['butter', 'chocolate']) {
  test(`every family member is exactly its size token in a bordered theme: ${theme}`, async ({
    page,
  }) => {
    await openStory(page, 'family-heights', theme);
    expectTokenHeights(await familyHeights(page), `in ${theme}`);
    // A label line that fits keeps its whole line box: the border cuts no
    // stacked diacritic. A caller's own smaller size is the caller's choice.
    const cut = await page.evaluate(() =>
      [...document.querySelectorAll<HTMLElement>('#storybook-root button')]
        .filter(button => button.closest('[data-caller]') == null)
        .map(button =>
          [...button.querySelectorAll<HTMLElement>('span')].find(
            span => getComputedStyle(span).textOverflow === 'ellipsis',
          ),
        )
        .filter(label => label != null)
        .filter(
          label =>
            label.getBoundingClientRect().height + 0.5 <
            parseFloat(getComputedStyle(label).lineHeight),
        )
        .map(label => label.textContent),
    );
    expect(cut, `labels cut in ${theme}`).toEqual([]);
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

test("a caller's minHeight with height sets a smaller size; either alone stops at the token, and a minHeight above the token makes it taller", async ({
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
  expect(caller['Min height only']).toBeCloseTo(28, 1);
  expect(caller['Taller']).toBeCloseTo(40, 1);
  expect(caller['Block size only']).toBeCloseTo(28, 1);
  expect(caller['Block size pair']).toBeCloseTo(20, 1);
});

test("a caller's block padding keeps a label line that fits whole", async ({
  page,
}) => {
  await openFamily(page);
  const label = await page.evaluate(() => {
    const button = [
      ...document.querySelectorAll<HTMLElement>(
        '#storybook-root [data-caller] button',
      ),
    ].find(element => element.textContent?.trim() === 'Padded');
    const text = [
      ...(button?.querySelectorAll<HTMLElement>('span') ?? []),
    ].find(span => getComputedStyle(span).textOverflow === 'ellipsis');
    return text === undefined
      ? null
      : {
          box: text.getBoundingClientRect().height,
          line: parseFloat(getComputedStyle(text).lineHeight),
        };
  });
  expect(label).not.toBeNull();
  expect(label!.box).toBeGreaterThanOrEqual(label!.line - 0.5);
});

test("at a set text size a caller's smaller member cuts its label at its own edges", async ({
  page,
}) => {
  await openFamily(page);
  await page.addStyleTag({
    content:
      '#storybook-root [data-caller] button { font-size: 40px; line-height: 60px; }',
  });
  const tiny = await page.evaluate(() => {
    const button = [
      ...document.querySelectorAll<HTMLElement>(
        '#storybook-root [data-caller] button',
      ),
    ].find(element => element.textContent?.trim() === 'Tiny');
    const label = [
      ...(button?.querySelectorAll<HTMLElement>('span') ?? []),
    ].find(span => getComputedStyle(span).textOverflow === 'ellipsis');
    if (button === undefined || label === undefined) {
      return null;
    }
    const box = button.getBoundingClientRect();
    const clip = label.getBoundingClientRect();
    return {
      height: box.height,
      above: box.top - clip.top,
      below: clip.bottom - box.bottom,
    };
  });
  expect(tiny).not.toBeNull();
  expect(tiny!.height).toBeCloseTo(20, 1);
  expect(tiny!.above).toBeLessThanOrEqual(0.5);
  expect(tiny!.below).toBeLessThanOrEqual(0.5);
});

test("a label line just over the token is cut at a caller-shrunk member's edges", async ({
  page,
}) => {
  await openFamily(page);
  await page.addStyleTag({
    content: '#storybook-root [data-caller] button { line-height: 28.5px; }',
  });
  const tiny = await page.evaluate(() => {
    const button = [
      ...document.querySelectorAll<HTMLElement>(
        '#storybook-root [data-caller] button',
      ),
    ].find(element => element.textContent?.trim() === 'Tiny');
    const label = [
      ...(button?.querySelectorAll<HTMLElement>('span') ?? []),
    ].find(span => getComputedStyle(span).textOverflow === 'ellipsis');
    if (button === undefined || label === undefined) {
      return null;
    }
    const box = button.getBoundingClientRect();
    const clip = label.getBoundingClientRect();
    return {above: box.top - clip.top, below: clip.bottom - box.bottom};
  });
  expect(tiny).not.toBeNull();
  expect(tiny!.above).toBeLessThanOrEqual(0.5);
  expect(tiny!.below).toBeLessThanOrEqual(0.5);
});
