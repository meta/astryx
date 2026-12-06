// Copyright (c) Meta Platforms, Inc. and affiliates.
// @pr-a11y scope ^(packages/lab/src/TableInfinity/|apps/storybook/stories/InfinityTable\.stories\.tsx)

/**
 * @file TableInfinityTouch.a11y.chromium.spec.ts
 * @input The InfinityTable Archive story on a phone-size touch screen
 * @output Checks that a finger drag on the table viewport moves the rows and
 *   columns with the finger, and that the page itself does not move
 * @position Chromium touch spec for the Lab Table Infinity plugin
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

// Real touch input, so the browser applies touch-action as on a device.
async function swipe(
  page: Page,
  from: {x: number; y: number},
  by: {x: number; y: number},
) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Input.dispatchTouchEvent', {
    type: 'touchStart',
    touchPoints: [from],
  });
  for (let step = 1; step <= 10; step++) {
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: [
        {x: from.x + (by.x * step) / 10, y: from.y + (by.y * step) / 10},
      ],
    });
  }
  await cdp.send('Input.dispatchTouchEvent', {
    type: 'touchEnd',
    touchPoints: [],
  });
}

test('a finger drag moves the table, not the page', async ({browser}) => {
  const context = await browser.newContext({
    hasTouch: true,
    isMobile: true,
    viewport: {width: 390, height: 844},
  });
  const page = await context.newPage();
  try {
    await page.goto(
      `${server.origin}/iframe.html?id=lab-infinitytable--archive&viewMode=story`,
    );
    const viewport = page.getByRole('group', {name: 'Table viewport'});
    await expect(page.getByText('R1 C1', {exact: true})).toBeVisible();
    const box = await viewport.boundingBox();
    if (box == null) {
      throw new Error('The table viewport did not render');
    }
    const from = {x: box.x + 120, y: box.y + box.height / 2};
    const read = () =>
      page.evaluate(() => {
        const table = document.querySelector<HTMLTableElement>(
          '[role="group"][aria-label="Table viewport"] table',
        );
        return {
          inline: table?.style.translate ?? '',
          block: table?.tBodies[0]?.style.translate ?? '',
          pageX: window.scrollX,
          pageY: window.scrollY,
        };
      });

    await swipe(page, from, {x: 0, y: -120});
    await expect.poll(read).toMatchObject({block: '0px -120px', pageY: 0});

    await swipe(page, from, {x: -80, y: 0});
    await expect.poll(read).toMatchObject({inline: '-80px', pageX: 0});
  } finally {
    await context.close();
  }
});
