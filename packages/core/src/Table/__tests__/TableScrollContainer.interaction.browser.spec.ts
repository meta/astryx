// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file TableScrollContainer.interaction.browser.spec.ts
 * @input The Table "ScrollContainer" In Scrollable Area story in a built
 *   Storybook
 * @output Proof, in Chromium and WebKit, that with `scrollContainer="page"`
 *   inside an app's own scrolling pane the header sticks to the pane's top
 *   from the first pixel the pane scrolls past it
 * @position Engine-sensitive check of `component:Table` FR38 and FR39 (sticky
 *   placement differs between engines); the accessibility file beside it holds
 *   the other scroll container cases. Run with
 *   `pnpm test:interaction TableScrollContainer`.
 */

import {expect, test} from '@astryxdesign/a11y-spec/playwright';
import {withStorybook} from '@astryxdesign/interaction-harness';

const storybook = withStorybook(test);

// A desktop window: the interaction projects default to a phone.
test.use({isMobile: false, hasTouch: false, deviceScaleFactor: 1});

test('with "page" inside a scrolling pane, the header sticks to the pane', async ({
  page,
}) => {
  await page.setViewportSize({width: 1024, height: 600});
  await page.goto(
    `${storybook()}/iframe.html?id=core-tablescrollcontainer--in-scrollable-area&viewMode=story`,
  );
  const table = page.getByRole('table', {name: 'Services in a pane'});
  await expect(table).toBeVisible();
  const pane = page.getByRole('group', {name: 'Services pane'});
  // The header's distance below the pane's top before the pane scrolls.
  const start = await pane.evaluate(element => {
    const head = element.querySelector('thead');
    if (head == null) {
      throw new Error('No header');
    }
    return (
      head.getBoundingClientRect().top - element.getBoundingClientRect().top
    );
  });
  expect(start).toBeGreaterThan(0);
  // One pixel short, the header is still below the top; from there on it
  // stays at the pane's top while the rows scroll under it.
  for (const offset of [start - 1, start + 1, start + 300]) {
    const headerOffset = await pane.evaluate(async (element, scrollTop) => {
      element.scrollTop = scrollTop;
      await new Promise(resolve =>
        requestAnimationFrame(() => requestAnimationFrame(resolve)),
      );
      const head = element.querySelector('thead');
      return head == null
        ? NaN
        : head.getBoundingClientRect().top -
            element.getBoundingClientRect().top;
    }, offset);
    expect(headerOffset).toBeCloseTo(Math.max(0, start - offset), 0);
  }
});
