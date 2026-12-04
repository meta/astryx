// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file TableFilterTriggerTouch.a11y.chromium.spec.ts
 * @input The TableFiltering HeaderDensities story under a coarse pointer
 * @output Checks that a header's filter trigger takes taps 44 px tall at each
 *   density, and that the header row keeps its height under touch
 * @position Chromium spec for the filtering plugin's header trigger
 */

import {expect, test, type Page} from '@astryxdesign/a11y-spec/playwright';
import {
  DEFAULT_STORYBOOK_DIR,
  serveStorybook,
  type StaticServer,
} from '@astryxdesign/a11y-spec/storybook';

let server: StaticServer;

test.beforeAll(async () => {
  server = await serveStorybook(
    process.env.ASTRYX_STORYBOOK_DIR ?? DEFAULT_STORYBOOK_DIR,
  );
});

test.afterAll(async () => {
  await server?.close();
});

async function emulateCoarsePointer(page: Page) {
  // Playwright has no pointer media option; Chromium takes it over CDP.
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Emulation.setEmulatedMedia', {
    features: [
      {name: 'hover', value: 'none'},
      {name: 'any-hover', value: 'none'},
      {name: 'pointer', value: 'coarse'},
      {name: 'any-pointer', value: 'coarse'},
    ],
  });
}

test('the filter trigger takes taps 44 px tall without growing the header row', async ({
  browser,
}) => {
  const context = await browser.newContext({hasTouch: true});
  try {
    const page = await context.newPage();
    await page.setViewportSize({width: 390, height: 844});
    await emulateCoarsePointer(page);
    await page.goto(
      `${server.origin}/iframe.html?id=core-tablefiltering--header-densities&viewMode=story`,
    );
    const triggers = page.getByRole('button', {name: 'Filter Name'});
    await expect(triggers).toHaveCount(3);
    // The hit area settles in a frame after layout.
    await expect
      .poll(() =>
        page.evaluate(() => matchMedia('(pointer: coarse)').matches),
      )
      .toBe(true);

    const reach = async () =>
      page.evaluate(() =>
        Array.from(
          document.querySelectorAll<HTMLElement>(
            '#storybook-root button[aria-label="Filter Name"]',
          ),
        ).map(trigger => {
          const box = trigger.getBoundingClientRect();
          const x = box.left + box.width / 2;
          const y = box.top + box.height / 2;
          const takes = (dy: number) =>
            document.elementFromPoint(x, y + dy)?.closest('button') ===
            trigger;
          const row = trigger.closest('tr')!.getBoundingClientRect();
          return {
            above: takes(-21),
            below: takes(21),
            rowHeight: Math.round(row.height * 10) / 10,
          };
        }),
      );

    await expect.poll(reach).toEqual([
      {above: true, below: true, rowHeight: 28.5},
      {above: true, below: true, rowHeight: 36.5},
      {above: true, below: true, rowHeight: 44.5},
    ]);
  } finally {
    await context.close();
  }
});
