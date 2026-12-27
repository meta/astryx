// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file docs-swatches.spec.ts
 * @input The production /docs/authoring page, whose Doc syntax table writes
 *   a light and a dark `{@swatch --color-text-primary …}` tag in one cell
 * @output Proof that a swatch tag draws a decorative swatch of the tag's
 *   mode, then its value as text, whatever mode the reader views the page in;
 *   that the value text, which carries the color, meets 4.5:1; and that the
 *   swatch is the /docs/color token table's rounded square on the table's
 *   backdrop for its mode, and the value text the table's value text, in its
 *   font, size, color, and gap
 * @position Docsite browser tests; the Vitest suite runs without StyleX and
 *   checks the tag's parse and the generated colors
 */

import {expect, test, type Locator, type Page} from '@playwright/test';

/**
 * Each tag's values, written by hand: the neutral theme's fill and outline,
 * and the backdrop the color token tables draw their swatches on.
 */
const EXPECTED = {
  light: {
    value: '#000000',
    fill: 'rgb(0, 0, 0)',
    backdrop: 'rgb(255, 255, 255)',
    outline: 'rgb(212, 212, 212)',
    outlineWidth: '1px',
  },
  dark: {
    value: '#FFFFFF',
    fill: 'rgb(255, 255, 255)',
    backdrop: 'rgb(28, 28, 30)',
    outline: 'rgb(38, 38, 38)',
    outlineWidth: '1px',
  },
} as const;

/**
 * The swatch and value a tag draws, found by its value text.
 * @param {Page} page
 * @param {string} value
 */
async function swatchFor(page: Page, value: string) {
  const tag = page
    .locator('#astryx-app-shell-main span', {hasText: new RegExp(`^${value}$`)})
    .filter({has: page.locator('> span[aria-hidden="true"]')})
    .first();
  await expect(tag).toBeVisible();
  const swatch = tag.locator('> span[aria-hidden="true"]');
  const colors = await swatch.evaluate(element => {
    const frame = getComputedStyle(element);
    const fill = getComputedStyle(element.firstElementChild as Element);
    return {
      fill: fill.backgroundColor,
      backdrop: frame.backgroundColor,
      outline: frame.borderTopColor,
      outlineWidth: frame.borderTopWidth,
    };
  });
  return {tag, swatch, colors};
}

/**
 * The contrast of a tag's value text against the first opaque background
 * behind it, by the WCAG 2.2 formula.
 * @param {Locator} tag
 */
async function valueTextContrast(tag: Locator) {
  return tag.evaluate(element => {
    const channels = (color: string) =>
      (color.match(/[\d.]+/g) ?? []).map(Number);
    let node: Element | null = element;
    let background = [255, 255, 255];
    while (node) {
      const [r, g, b, a = 1] = channels(getComputedStyle(node).backgroundColor);
      if (a > 0) {
        background = [r, g, b];
        break;
      }
      node = node.parentElement;
    }
    const luminance = ([r, g, b]: number[]) => {
      const [lr, lg, lb] = [r, g, b].map(value => {
        const c = value / 255;
        return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * lr + 0.7152 * lg + 0.0722 * lb;
    };
    const [high, low] = [
      luminance(channels(getComputedStyle(element).color)),
      luminance(background),
    ].sort((a, b) => b - a);
    return (high + 0.05) / (low + 0.05);
  });
}

/** Each tag's swatch matches its own mode. */
async function expectBothModes(page: Page) {
  for (const {value, ...colors} of Object.values(EXPECTED)) {
    const found = await swatchFor(page, value);
    expect(found.colors, value).toEqual(colors);
    // The swatch is decorative: the value text carries the color.
    await expect(found.swatch).toHaveAttribute('aria-hidden', 'true');
    await expect(found.tag).toHaveText(value);
    // The swatch is below 3:1 by design; the text is the cue that must read.
    expect(
      await valueTextContrast(found.tag.locator('> .astryx-text')),
      value,
    ).toBeGreaterThanOrEqual(4.5);
  }
}

/**
 * A swatch's box, as the browser draws it.
 * @param {Element} element
 */
function measure(element: Element) {
  const box = element.getBoundingClientRect();
  const style = getComputedStyle(element);
  return {
    width: box.width,
    height: box.height,
    radius: style.borderTopLeftRadius,
    border: style.borderTopWidth,
  };
}

test('a swatch tag is the color token table’s rounded square', async ({
  page,
}) => {
  await page.goto('/docs/color', {waitUntil: 'domcontentloaded'});
  // The token table's mode swatches set their color scheme inline.
  const tableSwatch = page
    .locator('#astryx-app-shell-main span[style*="color-scheme"]')
    .first();
  await expect(tableSwatch).toBeVisible();
  const table = await tableSwatch.evaluate(measure);
  await page.goto('/docs/authoring', {waitUntil: 'domcontentloaded'});
  const tag = await (
    await swatchFor(page, EXPECTED.light.value)
  ).swatch.evaluate(measure);
  expect(tag).toEqual(table);
  // A square with rounded corners, not a circle.
  expect(tag.width).toBe(tag.height);
  expect(parseFloat(tag.radius)).toBeGreaterThan(0);
  expect(parseFloat(tag.radius)).toBeLessThan(tag.width / 2);
});

for (const mode of ['light', 'dark'] as const) {
  test(`a ${mode} swatch tag sits on the color token table's ${mode} backdrop`, async ({
    page,
  }) => {
    await page.goto('/docs/color', {waitUntil: 'domcontentloaded'});
    // The token table's mode swatches set their color scheme inline.
    const tableSwatches = page.locator(
      '#astryx-app-shell-main span[style*="color-scheme"]',
    );
    await expect(tableSwatches.first()).toBeVisible();
    const backdrops = await tableSwatches.evaluateAll(
      (elements, wanted) =>
        elements
          .filter(element => getComputedStyle(element).colorScheme === wanted)
          .map(element => getComputedStyle(element).backgroundColor),
      mode,
    );
    expect(backdrops.length, `${mode} table swatches`).toBeGreaterThan(0);
    // Every table swatch of this mode draws one backdrop.
    expect(new Set(backdrops).size).toBe(1);
    const table = backdrops[0];
    await page.goto('/docs/authoring', {waitUntil: 'domcontentloaded'});
    const tag = await swatchFor(page, EXPECTED[mode].value);
    // A translucent fill shows over this backdrop, so the tag and the table
    // show a translucent token the same way only when the two match.
    expect(tag.colors.backdrop).toBe(table);
    expect(table).toBe(EXPECTED[mode].backdrop);
  });
}

/**
 * A value text's style, and the gap between it and the swatch before it.
 * @param {Element} element
 */
function valueTextStyle(element: Element) {
  const style = getComputedStyle(element);
  const swatch = element.previousElementSibling as Element;
  return {
    fontFamily: style.fontFamily,
    fontSize: style.fontSize,
    lineHeight: style.lineHeight,
    fontWeight: style.fontWeight,
    letterSpacing: style.letterSpacing,
    color: style.color,
    gap:
      element.getBoundingClientRect().left -
      swatch.getBoundingClientRect().right,
  };
}

for (const colorScheme of ['light', 'dark'] as const) {
  test(`a swatch tag's value text is the color token table's on a ${colorScheme} page`, async ({
    page,
  }) => {
    await page.emulateMedia({colorScheme});
    await page.goto('/docs/authoring', {waitUntil: 'domcontentloaded'});
    const inline: ReturnType<typeof valueTextStyle>[] = [];
    for (const {value} of Object.values(EXPECTED)) {
      const text = (await swatchFor(page, value)).tag.locator('> .astryx-text');
      await expect(text).toHaveText(value);
      inline.push(await text.evaluate(valueTextStyle));
    }
    expect(inline[1]).toEqual(inline[0]);
    await page.goto('/docs/color', {waitUntil: 'domcontentloaded'});
    const tableText = page
      .locator('#astryx-app-shell-main span[style*="color-scheme"]')
      .first()
      .locator('xpath=..')
      .locator('> .astryx-text');
    await expect(tableText).toBeVisible();
    // The table takes the reader's mode once the page hydrates.
    await expect
      .poll(() => tableText.evaluate(valueTextStyle))
      .toEqual(inline[0]);
  });
}

for (const colorScheme of ['light', 'dark'] as const) {
  test(`swatch tags keep their own mode on a ${colorScheme} page`, async ({
    page,
  }) => {
    await page.emulateMedia({colorScheme});
    await page.goto('/docs/authoring', {waitUntil: 'domcontentloaded'});
    await expectBothModes(page);
  });
}

test('swatch tags keep their own mode when the reader picks dark', async ({
  page,
}) => {
  await page.emulateMedia({colorScheme: 'light'});
  await page.goto('/docs/authoring', {waitUntil: 'domcontentloaded'});
  const toggle = page.getByRole('button', {name: 'Switch to dark mode'});
  await toggle.click();
  await expect(
    page.getByRole('button', {name: 'Switch to light mode'}),
  ).toBeVisible();
  await expectBothModes(page);
});

test('the value text stays in forced colors', async ({page}) => {
  await page.emulateMedia({forcedColors: 'active'});
  await page.goto('/docs/authoring', {waitUntil: 'domcontentloaded'});
  for (const {value} of Object.values(EXPECTED)) {
    await expect((await swatchFor(page, value)).tag).toHaveText(value);
  }
});
