// Copyright (c) Meta Platforms, Inc. and affiliates.
// @pr-a11y scope ^packages/core/src/Layer/useLayer\.tsx$

/**
 * @file layerMarker.a11y.chromium.spec.ts
 * @input HoverCard's default story in a built Storybook, Chromium, with an app
 *   rule that displays every child of the trigger's row injected last
 * @output Real-engine proof that the layer's position marker takes no layout:
 *   under a normal and an important `display` rule the app's display wins,
 *   the marker stays absolutely positioned, and the item after the trigger
 *   sits one gap away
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
): Promise<{display: string; position: string; gap: number}> {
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
      }; margin-inline-start: ${gap}px; }`;
      document.head.append(sheet);
      const style = getComputedStyle(marker);
      return {
        display: style.display,
        position: style.position,
        gap: Math.round(
          next.getBoundingClientRect().left -
            trigger.getBoundingClientRect().right,
        ),
      };
    },
    {gap: GAP, important},
  );
}

for (const important of [false, true]) {
  test(`the layer marker takes no layout under ${
    important ? 'an important' : 'a normal'
  } display-every-child rule`, async ({page}) => {
    await page.goto(
      `${storybook.origin}/iframe.html?id=core-hovercard--default&viewMode=story`,
      {waitUntil: 'load'},
    );
    await expect(
      page.locator('#storybook-root template').first(),
    ).toBeAttached();
    const {display, position, gap} = await rowAfterAppRule(page, important);
    // The app rule wins `display`; the marker stays out of flow, so the
    // engine blockifies `inline-flex` to `flex`.
    expect(display).toBe('flex');
    expect(position).toBe('absolute');
    expect(gap).toBe(GAP);
  });
}
