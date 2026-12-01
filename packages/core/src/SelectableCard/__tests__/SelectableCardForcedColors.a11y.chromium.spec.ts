// Copyright (c) Meta Platforms, Inc. and affiliates.
// @pr-a11y scope ^packages/core/src/(SelectableCard|Card)/ ^apps/storybook/stories/SelectableCard

/**
 * @file SelectableCardForcedColors.a11y.chromium.spec.ts
 * @input The built SelectableCard multi-select, color-variants and disabled
 *   stories in real Chromium, with forced colors emulated and without
 * @output Browser evidence that, in forced colors, a selected card paints a
 *   2px ring in the system Highlight color inside its edge, also with zero
 *   padding and under a theme that sets the card's border color, that a
 *   toggle moves no card, and that an unselected card paints none; outside
 *   forced colors the layer paints no ring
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

async function open(
  page: Page,
  story: string,
  forcedColors: 'active' | 'none',
  theme?: string,
): Promise<void> {
  await page.emulateMedia({forcedColors});
  const globals = theme ? `&globals=astryxTheme:${theme}` : '';
  await page.goto(
    `${storybook.origin}/iframe.html?id=${story}&viewMode=story${globals}`,
  );
  await page.locator('.astryx-selectable-card').first().waitFor();
}

/** Each card's `::after` border, and the system Highlight color. */
async function readRings(
  page: Page,
): Promise<{rings: Ring[]; highlight: string}> {
  return page.evaluate(() => {
    const probe = document.createElement('span');
    probe.style.color = 'Highlight';
    document.body.append(probe);
    const highlight = getComputedStyle(probe).color;
    probe.remove();
    const rings = [
      ...document.querySelectorAll<HTMLElement>('.astryx-selectable-card'),
    ].map(card => {
      const layer = getComputedStyle(card, '::after');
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

function expectRings({rings, highlight}: {rings: Ring[]; highlight: string}) {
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
    expect(ring.width, ring.label).toBe(0);
  }
}

for (const story of [
  'core-selectablecard--multi-select',
  'core-selectablecard--color-variants',
  'core-selectablecard--disabled',
]) {
  test(`${story}: in forced colors a selected card rings in Highlight and an unselected card does not`, async ({
    page,
  }) => {
    await open(page, story, 'active');
    expectRings(await readRings(page));
  });
}

test('in forced colors the ring keeps Highlight under a theme that sets the card border color', async ({
  page,
}) => {
  // The probe theme sets `borderColor` on the `selectable-card` target.
  await open(page, 'core-selectablecard--multi-select', 'active', 'probe');
  expectRings(await readRings(page));
});

test('in forced colors the selected card paints Highlight inside its edge', async ({
  page,
}) => {
  await open(page, 'core-selectablecard--multi-select', 'active');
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
    // One pixel inside the card's own 1px edge, halfway down: on the ring.
    return pixel((await card.boundingBox())!, 2);
  };
  expect(await edge(true)).toEqual(highlight);
  expect(await edge(false)).not.toEqual(highlight);
});

test('in forced colors a toggle moves no card', async ({page}) => {
  await open(page, 'core-selectablecard--multi-select', 'active');
  const boxes = async () =>
    page.evaluate(() =>
      [
        ...document.querySelectorAll<HTMLElement>('.astryx-selectable-card'),
      ].map(card => {
        const {x, y, width, height} = card.getBoundingClientRect();
        return {x, y, width, height};
      }),
    );
  const before = await boxes();
  // The story selects only its first card. Turning it off leaves no
  // selected card, so a ring that took space would change the row's height.
  const card = page.locator('.astryx-selectable-card').first();
  await expect(card).toHaveAttribute('data-selected', 'true');
  await card.click();
  await expect(card).toHaveAttribute('data-selected', 'false');
  expect(await boxes()).toEqual(before);
});

test('in forced colors a selected card with zero padding still rings in Highlight', async ({
  page,
}) => {
  await open(page, 'core-selectablecard--multi-select', 'active');
  const {highlight} = await readRings(page);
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
    const layer = getComputedStyle(card, '::after');
    return {
      width: parseFloat(layer.borderTopWidth),
      style: layer.borderTopStyle,
      color: layer.borderTopColor,
      padding: parseFloat(getComputedStyle(card).paddingInlineStart),
    };
  });
  expect(ring).toMatchObject({width: 2, style: 'solid', color: highlight});
  expect(ring.padding).toBe(0);
});

test('outside forced colors the layer paints no ring', async ({page}) => {
  for (const story of [
    'core-selectablecard--multi-select',
    'core-selectablecard--color-variants',
    'core-selectablecard--disabled',
  ]) {
    await open(page, story, 'none');
    const {rings} = await readRings(page);
    for (const ring of rings) {
      expect(ring.width, `${story} ${ring.label}`).toBe(0);
    }
  }
});
