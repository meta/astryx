// Copyright (c) Meta Platforms, Inc. and affiliates.
// @pr-a11y scope ^packages/core/src/Layer/useLayer\.tsx$

/**
 * @file layerMarker.a11y.chromium.spec.ts
 * @input HoverCard's default story in a built Storybook, Chromium, with an app
 *   rule that displays every child of the trigger's row injected last
 * @output Real-engine proof that the layer's position marker takes no layout:
 *   under a normal and an important chip-style rule on every child, the app's
 *   display wins, the marker stays fixed and hidden, the item after the
 *   trigger sits one gap away, a press on its start reaches it, a clipping
 *   row leaves the page's width alone, and a scrolling row's own scroll width
 *   does not grow
 * @position Run with `pnpm test:a11y-contract`. jsdom applies no rule inside
 *   a cascade layer and lays nothing out, so only a real engine can show the
 *   marker taking no space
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

const GAP = 12;

/**
 * Marks the row that holds the first layer marker, appends a next item after
 * the marker, and injects an unlayered app rule last. Returns the marker's
 * computed display and the gap from the item before the marker to the next
 * item.
 */
async function rowAfterAppRule(
  page: Page,
  important: boolean,
): Promise<{
  display: string;
  position: string;
  visibility: string;
  gap: number;
  nextTakesPress: boolean;
}> {
  return page.evaluate(
    ({gap, important}) => {
      const marker = document.querySelector('#storybook-root template');
      const trigger = marker?.previousElementSibling;
      const row = marker?.parentElement;
      if (marker == null || trigger == null || row == null) {
        throw new Error('no layer marker after a trigger');
      }
      row.setAttribute('data-marker-row', '');
      const next = document.createElement('span');
      next.textContent = 'Next item';
      marker.after(next);
      const sheet = document.createElement('style');
      sheet.textContent = `[data-marker-row] > * { display: inline-flex${
        important ? ' !important' : ''
      }; margin-inline-start: ${gap}px; padding: 4px 8px; background: rgb(255, 0, 0); }`;
      document.head.append(sheet);
      const style = getComputedStyle(marker);
      const box = next.getBoundingClientRect();
      const hit = document.elementFromPoint(
        box.left + 2,
        box.top + box.height / 2,
      );
      return {
        display: style.display,
        position: style.position,
        visibility: style.visibility,
        gap: Math.round(box.left - trigger.getBoundingClientRect().right),
        nextTakesPress: hit != null && next.contains(hit),
      };
    },
    {gap: GAP, important},
  );
}

for (const important of [false, true]) {
  test(`the layer marker takes no layout under ${
    important ? 'an important' : 'a normal'
  } chip-style rule on every child`, async ({page}) => {
    await page.goto(
      `${storybook.origin}/iframe.html?id=core-hovercard--default&viewMode=story`,
      {waitUntil: 'load'},
    );
    await expect(
      page.locator('#storybook-root template').first(),
    ).toBeAttached();
    const {display, position, visibility, gap, nextTakesPress} =
      await rowAfterAppRule(page, important);
    // The app rule wins `display`; the marker stays out of flow, so the
    // engine blockifies `inline-flex` to `flex`.
    expect(display).toBe('flex');
    expect(position).toBe('fixed');
    expect(visibility).toBe('hidden');
    expect(gap).toBe(GAP);
    // The marker's padded box sits over the next chip's start; a press there
    // reaches the chip.
    expect(nextTakesPress).toBe(true);
  });
}

const HOVERCARD = '/iframe.html?id=core-hovercard--default&viewMode=story';

/**
 * Puts the marker's row in a 120 px frame with wide content and the chip
 * rule, and returns `measure()` read with and without the marker.
 */
async function withAndWithoutMarker(
  page: Page,
  overflow: string,
  measure: 'page' | 'row',
): Promise<{withMarker: number; withoutMarker: number}> {
  return page.evaluate(
    ({overflow, measure}) => {
      const marker = document.querySelector('#storybook-root template');
      const row = marker?.parentElement;
      if (marker == null || row == null) {
        throw new Error('no layer marker');
      }
      row.setAttribute('data-marker-row', '');
      row.style.overflow = overflow;
      row.style.width = '120px';
      row.style.whiteSpace = 'nowrap';
      const filler = document.createElement('span');
      filler.textContent = 'Wide content '.repeat(80);
      row.prepend(filler);
      const sheet = document.createElement('style');
      sheet.textContent =
        '[data-marker-row] > * { display: inline-flex; padding: 4px 8px; }';
      document.head.append(sheet);
      const read = () =>
        measure === 'row'
          ? row.scrollWidth
          : (document.scrollingElement ?? document.documentElement).scrollWidth;
      const withMarker = read();
      marker.remove();
      return {withMarker, withoutMarker: read()};
    },
    {overflow, measure},
  );
}

test('the layer marker adds no page overflow from a clipping row', async ({
  page,
}) => {
  await page.goto(`${storybook.origin}${HOVERCARD}`, {waitUntil: 'load'});
  await expect(page.locator('#storybook-root template').first()).toBeAttached();
  const {withMarker, withoutMarker} = await withAndWithoutMarker(
    page,
    'hidden',
    'page',
  );
  expect(withMarker).toBe(withoutMarker);
});

test('the layer marker adds nothing to a scrolling row’s own scroll width', async ({
  page,
}) => {
  await page.goto(`${storybook.origin}${HOVERCARD}`, {waitUntil: 'load'});
  await expect(page.locator('#storybook-root template').first()).toBeAttached();
  const {withMarker, withoutMarker} = await withAndWithoutMarker(
    page,
    'auto',
    'row',
  );
  expect(withMarker).toBe(withoutMarker);
});
