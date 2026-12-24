// Copyright (c) Meta Platforms, Inc. and affiliates.
// @pr-a11y scope ^(packages/lab/(src/TableInfinity/|blocks/InfinityTableShowcase)|apps/storybook/stories/InfinityTable\.stories\.tsx)

/**
 * @file TableInfinityTouch.a11y.chromium.spec.ts
 * @input The InfinityTable Archive story on a phone-size touch screen
 * @output Checks that, once a finger drag on the table viewport begins, the
 *   rows and columns follow the finger one to one and the page does not move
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
async function startTouch(page: Page, at: {x: number; y: number}) {
  const cdp = await page.context().newCDPSession(page);
  let point = at;
  await cdp.send('Input.dispatchTouchEvent', {
    type: 'touchStart',
    touchPoints: [point],
  });
  return {
    async moveBy(by: {x: number; y: number}) {
      for (let step = 1; step <= 10; step++) {
        await cdp.send('Input.dispatchTouchEvent', {
          type: 'touchMove',
          touchPoints: [
            {x: point.x + (by.x * step) / 10, y: point.y + (by.y * step) / 10},
          ],
        });
      }
      point = {x: point.x + by.x, y: point.y + by.y};
    },
    async lift() {
      await cdp.send('Input.dispatchTouchEvent', {
        type: 'touchEnd',
        touchPoints: [],
      });
    },
  };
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
          // The visual viewport moves when a touch pans the page, even where
          // the window's own scroll position stays 0.
          pageX: window.visualViewport?.pageLeft ?? window.scrollX,
          pageY: window.visualViewport?.pageTop ?? window.scrollY,
        };
      });

    const px = (value: string, index: number) =>
      parseFloat(value.split(' ')[index] ?? '0') || 0;

    // The pan begins past a small threshold, as a native scroller does; from
    // then on the content follows the finger one to one.
    const vertical = await startTouch(page, from);
    await vertical.moveBy({x: 0, y: -20});
    const begun = await read();
    await vertical.moveBy({x: 0, y: -100});
    await expect
      .poll(async () => px((await read()).block, 1) - px(begun.block, 1))
      .toBe(-100);
    await vertical.lift();

    const horizontal = await startTouch(page, from);
    await horizontal.moveBy({x: -20, y: 0});
    const started = await read();
    await horizontal.moveBy({x: -80, y: 0});
    await expect
      .poll(async () => px((await read()).inline, 0) - px(started.inline, 0))
      .toBe(-80);
    await horizontal.lift();
    expect(await read()).toMatchObject({pageX: 0, pageY: 0});
  } finally {
    await context.close();
  }
});

test('under a coarse pointer the drawn scrollbar takes no touches and shows only with keyboard focus', async ({
  browser,
}) => {
  const context = await browser.newContext({
    hasTouch: true,
    isMobile: true,
    viewport: {width: 390, height: 844},
  });
  const page = await context.newPage();
  try {
    const cdp = await context.newCDPSession(page);
    await cdp.send('Emulation.setEmulatedMedia', {
      features: [
        {name: 'pointer', value: 'coarse'},
        {name: 'any-pointer', value: 'coarse'},
      ],
    });
    await page.goto(
      `${server.origin}/iframe.html?id=lab-infinitytable--archive&viewMode=story`,
    );
    const thumb = page.getByRole('scrollbar', {name: 'Scroll rows'});
    await expect(thumb).toBeAttached();
    const read = () =>
      thumb.evaluate(node => ({
        opacity: getComputedStyle(node).opacity,
        trackPointerEvents: node.parentElement
          ? getComputedStyle(node.parentElement).pointerEvents
          : null,
      }));
    expect(await read()).toEqual({opacity: '0', trackPointerEvents: 'none'});
    await page.keyboard.press('Tab');
    await thumb.focus();
    await expect.poll(async () => (await read()).opacity).toBe('1');
  } finally {
    await context.close();
  }
});
