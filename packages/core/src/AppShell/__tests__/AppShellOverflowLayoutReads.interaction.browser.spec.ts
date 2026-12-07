// Copyright (c) Meta Platforms, Inc. and affiliates.
// @pr-a11y scope ^packages/core/src/AppShell/ ^apps/storybook/stories/AppShell

/**
 * @file AppShellOverflowLayoutReads.interaction.browser.spec.ts
 * @input The `Core/AppShell` Long Content story in a built Storybook, whose
 *   main region overflows, and text changes inside main made from script
 * @output Proof that measuring whether main overflows lays out nothing
 *   before the browser does: no layout runs inside a script task or a frame
 *   callback after a change, and main stays a keyboard stop
 * @position Chromium trace check of `architecture:react-component-runtime`
 *   INV18 for AppShell's overflow observer; jsdom has no layout.
 */

import {expect, test} from '@astryxdesign/a11y-spec/playwright';
import {
  frames,
  openStory,
  traceRendering,
  withStorybook,
} from '@astryxdesign/interaction-harness';

const storybook = withStorybook(test);

const STORY = 'core-appshell--long-content';

/** Trace events that run page script. A Layout inside one is a forced one. */
const SCRIPT = new Set([
  'EventDispatch',
  'EvaluateScript',
  'FireAnimationFrame',
  'FunctionCall',
  'RunMicrotasks',
  'TimerFire',
]);

test.skip(
  ({browserName}) => browserName !== 'chromium',
  'Only Chromium records a rendering trace',
);

test('a change inside main is measured without laying out before the browser', async ({
  page,
}) => {
  await openStory(page, storybook(), STORY);
  const main = page.getByRole('main');
  await expect(main).toHaveAttribute('tabindex', '0');
  await frames(page, 2);

  const trace = await traceRendering(
    page,
    async () => {
      for (let change = 0; change < 3; change += 1) {
        await page.evaluate(count => {
          // The story's heading, the first text in main.
          const text = document.querySelector('[role="main"] > span');
          if (text != null) {
            text.textContent = `Changed ${count} `.repeat(40);
          }
        }, change);
        await frames(page, 2);
        // The measurement runs in a task after the frame paints.
        await page.evaluate(
          async () =>
            new Promise<void>(resolve => {
              setTimeout(resolve, 20);
            }),
        );
      }
    },
    {keepEvents: true},
  );
  const events = trace.mainThread ?? [];
  const scripts = events.filter(e => SCRIPT.has(e.name) && e.ph === 'X');
  const layouts = events.filter(
    e =>
      e.name === 'Layout' && e.t >= trace.window.from && e.t <= trace.window.to,
  );
  const forced = layouts.filter(layout =>
    scripts.some(
      script =>
        script.ts <= layout.ts && layout.ts <= script.ts + (script.dur ?? 0),
    ),
  );
  expect(layouts.length, 'layouts').toBeGreaterThanOrEqual(3);
  expect(
    forced,
    'layouts inside a script task or a frame callback',
  ).toHaveLength(0);
  await expect(main).toHaveAttribute('tabindex', '0');
});
