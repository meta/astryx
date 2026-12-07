// Copyright (c) Meta Platforms, Inc. and affiliates.
// @pr-a11y scope ^packages/core/src/Table/plugins/stickyColumns/ ^apps/storybook/stories/TableStickyColumns

/**
 * @file TableStickyLayoutReads.interaction.browser.spec.ts
 * @input The `Core/TableStickyColumns` Pinned Dividers Live story in a built
 *   Storybook, its Re-render control, which re-renders the component that
 *   calls the hooks and changes that component's layout outside the table
 * @output Proof that a commit of the hooks' owner lays out nothing inside the
 *   commit: no layout runs inside the click or the commit after it, and the
 *   edge shadows keep their values
 * @position Chromium trace check of `architecture:react-component-runtime`
 *   INV18 for the sticky-columns plugin; jsdom has no layout.
 */

import {expect, test} from '@astryxdesign/a11y-spec/playwright';
import {
  frames,
  openStory,
  traceRendering,
  withStorybook,
} from '@astryxdesign/interaction-harness';

const storybook = withStorybook(test);

const STORY = 'core-tablestickycolumns--pinned-dividers-live';

/**
 * Trace events that run page script. A Layout inside one is a forced one. The
 * click and React's commit after it run in these, outside any frame callback.
 */
const SCRIPT = new Set([
  'EventDispatch',
  'EvaluateScript',
  'FunctionCall',
  'RunMicrotasks',
  'TimerFire',
]);

test.skip(
  ({browserName}) => browserName !== 'chromium',
  'Only Chromium records a rendering trace',
);

test("a commit of the hooks' owner lays out nothing inside the commit", async ({
  page,
}) => {
  await openStory(page, storybook(), STORY);
  const wrapper = page.locator('.astryx-table-scroll-wrapper');
  await page.getByRole('button', {name: 'Add columns'}).click();
  const shadows = async () =>
    wrapper.evaluate(el => [
      (el as HTMLElement).style.getPropertyValue('--table-sticky-shadow-start'),
      (el as HTMLElement).style.getPropertyValue('--table-sticky-shadow-end'),
    ]);
  await expect.poll(shadows).toEqual(['0', '1']);
  await frames(page, 2);

  const trace = await traceRendering(
    page,
    async () => {
      for (let commit = 0; commit < 3; commit += 1) {
        // A click from script: no pointer read of Playwright's own lays out.
        await page.evaluate(() => {
          const button = [...document.querySelectorAll('button')].find(
            candidate => candidate.textContent === 'Re-render',
          );
          button?.click();
        });
        await frames(page, 2);
      }
    },
    {keepEvents: true},
  );
  const main = trace.mainThread ?? [];
  const within = (
    outer: {ts: number; dur?: number},
    inner: {ts: number},
  ): boolean => outer.ts <= inner.ts && inner.ts <= outer.ts + (outer.dur ?? 0);
  const scripts = main.filter(e => SCRIPT.has(e.name) && e.ph === 'X');
  // A frame callback is not the commit. The table's scroll area reads its
  // overflow in one, outside this plugin.
  const frameCallbacks = main.filter(
    e => e.name === 'FireAnimationFrame' && e.ph === 'X',
  );
  const layouts = main.filter(
    e =>
      e.name === 'Layout' && e.t >= trace.window.from && e.t <= trace.window.to,
  );
  const forced = layouts.filter(
    layout =>
      scripts.some(script => within(script, layout)) &&
      !frameCallbacks.some(callback => within(callback, layout)),
  );
  // Each commit still lays out once, in the browser's own frame.
  expect(layouts.length, 'layouts').toBeGreaterThanOrEqual(3);
  expect(forced, 'layouts inside the click or its commit').toHaveLength(0);
  await expect(page.locator('output')).toHaveText('3');
  expect(await shadows()).toEqual(['0', '1']);
});
