// Copyright (c) Meta Platforms, Inc. and affiliates.
// @pr-a11y scope ^packages/core/src/(SelectableCard|Card)/ ^apps/storybook/stories/SelectableCard

/**
 * @file SelectableCardForcedColors.a11y.chromium.spec.ts
 * @input The built SelectableCard multi-select, color-variants and disabled
 *   stories in real Chromium, with forced colors emulated and without
 * @output Browser evidence that, in forced colors, a selected card draws a 2px
 *   border in the system Highlight color on its own edge, also when a
 *   fixed-height card scrolls or has zero padding, and an unselected card
 *   draws none; outside forced colors no card draws it
 * @position Regression proof for SelectableCard's forced-colors selection
 *   (Chromium only: Playwright's WebKit matches the forced-colors query but
 *   forces nothing)
 */

// @ts-expect-error -- pngjs ships no declarations; runtime support is pinned.
import {PNG} from 'pngjs';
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

type Ring = {
  label: string;
  selected: boolean;
  width: number;
  style: string;
  color: string;
};

/** Each card's own border, and the system Highlight color. */
async function readRings(
  page: Page,
  story: string,
  forcedColors: 'active' | 'none',
): Promise<{rings: Ring[]; highlight: string}> {
  await page.emulateMedia({forcedColors});
  await page.goto(`${storybook.origin}/iframe.html?id=${story}&viewMode=story`);
  await page.locator('.astryx-selectable-card').first().waitFor();
  return page.evaluate(() => {
    const probe = document.createElement('span');
    probe.style.color = 'Highlight';
    document.body.append(probe);
    const highlight = getComputedStyle(probe).color;
    probe.remove();
    const rings = [
      ...document.querySelectorAll<HTMLElement>('.astryx-selectable-card'),
    ].map(card => {
      const layer = getComputedStyle(card);
      const input = card.querySelector('input');
      return {
        label: input?.getAttribute('aria-label') ?? '',
        selected: card.getAttribute('data-selected') === 'true',
        width: parseFloat(layer.borderTopWidth),
        style: layer.borderTopStyle,
        color: layer.borderTopColor,
      };
    });
    return {rings, highlight};
  });
}

for (const story of [
  'core-selectablecard--multi-select',
  'core-selectablecard--color-variants',
  'core-selectablecard--disabled',
]) {
  test(`${story}: in forced colors a selected card rings in Highlight and an unselected card does not`, async ({
    page,
  }) => {
    const {rings, highlight} = await readRings(page, story, 'active');
    const selected = rings.filter(ring => ring.selected);
    const unselected = rings.filter(ring => !ring.selected);
    expect(selected.length).toBeGreaterThan(0);
    expect(unselected.length).toBeGreaterThan(0);
    for (const ring of selected) {
      expect(ring, ring.label).toMatchObject({
        width: 2,
        style: 'solid',
        color: highlight,
      });
    }
    for (const ring of unselected) {
      expect(
        ring.width === 2 && ring.color === highlight,
        `${ring.label}: ${ring.width}px ${ring.color}`,
      ).toBe(false);
    }
  });
}

test('in forced colors the selected card paints Highlight inside its edge', async ({
  page,
}) => {
  await readRings(page, 'core-selectablecard--multi-select', 'active');
  const pixel = async (
    clip: {x: number; y: number; width: number; height: number},
    x: number,
  ) => {
    const png = PNG.sync.read(await page.screenshot({clip}));
    const i = (Math.floor(png.height / 2) * png.width + x) * 4;
    return [png.data[i], png.data[i + 1], png.data[i + 2]];
  };
  // The system Highlight as it paints over the page: a swatch beside the cards.
  await page.evaluate(() => {
    const swatch = document.createElement('div');
    swatch.id = 'highlight-swatch';
    Object.assign(swatch.style, {
      position: 'fixed',
      right: '0',
      bottom: '0',
      width: '20px',
      height: '20px',
      backgroundColor: 'Highlight',
    });
    document.body.append(swatch);
  });
  const swatch = (await page.locator('#highlight-swatch').boundingBox())!;
  const highlight = await pixel(swatch, 10);
  const edge = async (selected: boolean) => {
    const card = page
      .locator(`.astryx-selectable-card[data-selected="${selected}"]`)
      .first();
    // The card's own 2px border, halfway down.
    return pixel((await card.boundingBox())!, 1);
  };
  expect(await edge(true)).toEqual(highlight);
  expect(await edge(false)).not.toEqual(highlight);
});

test('in forced colors a scrolled fixed-height card keeps the ring on its edge', async ({
  page,
}) => {
  await readRings(page, 'core-selectablecard--multi-select', 'active');
  await page.evaluate(() => {
    const swatch = document.createElement('div');
    swatch.id = 'highlight-swatch';
    Object.assign(swatch.style, {
      position: 'fixed',
      right: '0',
      bottom: '0',
      width: '20px',
      height: '20px',
      backgroundColor: 'Highlight',
    });
    document.body.append(swatch);
    // A selected card with a fixed height scrolls its content, as Card does
    // for a `height`. Fill it past that height and scroll to the end.
    const card = document.querySelector<HTMLElement>(
      '.astryx-selectable-card[data-selected="true"]',
    )!;
    card.style.height = '64px';
    card.style.overflow = 'auto';
    const filler = document.createElement('div');
    filler.style.height = '300px';
    filler.textContent = 'Long content';
    card.append(filler);
    card.scrollTop = card.scrollHeight;
  });
  const read = async (
    clip: {x: number; y: number; width: number; height: number},
    x: number,
    y: number,
  ) => {
    const png = PNG.sync.read(await page.screenshot({clip}));
    const i = (y * png.width + x) * 4;
    return [png.data[i], png.data[i + 1], png.data[i + 2]];
  };
  const swatch = (await page.locator('#highlight-swatch').boundingBox())!;
  const highlight = await read(swatch, 10, 10);
  const box = (await page
    .locator('.astryx-selectable-card[data-selected="true"]')
    .first()
    .boundingBox())!;
  const midX = Math.floor(box.width / 2);
  // The top and bottom edges carry the ring after the scroll.
  expect(await read(box, midX, 0)).toEqual(highlight);
  expect(await read(box, midX, Math.floor(box.height) - 1)).toEqual(highlight);
});

test('in forced colors a selected card with zero padding still rings in Highlight', async ({
  page,
}) => {
  const {highlight} = await readRings(
    page,
    'core-selectablecard--multi-select',
    'active',
  );
  const ring = await page.evaluate(() => {
    // `padding={0}` sets the container padding variables to zero.
    const card = document.querySelector<HTMLElement>(
      '.astryx-selectable-card[data-selected="true"]',
    )!;
    for (const side of [
      'inline-start',
      'inline-end',
      'block-start',
      'block-end',
    ]) {
      card.style.setProperty(`--container-padding-${side}`, '0px');
    }
    const style = getComputedStyle(card);
    return {
      width: parseFloat(style.borderTopWidth),
      style: style.borderTopStyle,
      color: style.borderTopColor,
      padding: parseFloat(style.paddingInlineStart),
    };
  });
  expect(ring).toMatchObject({width: 2, style: 'solid', color: highlight});
  expect(ring.padding).toBe(0);
});

test('outside forced colors no card draws the ring', async ({page}) => {
  for (const story of [
    'core-selectablecard--multi-select',
    'core-selectablecard--color-variants',
    'core-selectablecard--disabled',
  ]) {
    const {rings} = await readRings(page, story, 'none');
    for (const ring of rings) {
      expect(ring.width, `${story} ${ring.label}`).not.toBe(2);
    }
  }
});
