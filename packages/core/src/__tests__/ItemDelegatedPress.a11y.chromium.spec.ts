// Copyright (c) Meta Platforms, Inc. and affiliates.
// @pr-a11y scope ^packages/core/src/(Item/Item|Link/Link|hooks/useClickableContainer|utils/pressFeedback|utils/interactionOverlay|privateAttributes/press)|^apps/storybook/stories/NestedControlPress\.stories

/**
 * @file ItemDelegatedPress.a11y.chromium.spec.ts
 * @input The Nested Control Press story's Item row that delegates to a Link,
 *   in a built Storybook, a real mouse and a finger through CDP
 * @output Real-engine proof that a press on the control a row delegates to
 *   paints the row once: under a mouse the row paints its press and the Link
 *   paints none of its own, and under a finger the press controller paints
 *   the row, not the Link
 * @position Run with `pnpm test:a11y-contract`. Browser layer of
 *   delegatePressToRow (hooks/useClickableContainer.ts); the jsdom layer is
 *   Item/Item.nestedPress.test.tsx.
 */

import {
  expect,
  test,
  type Browser,
  type CDPSession,
  type Page,
} from '@astryxdesign/a11y-spec/playwright';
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

const STORY = 'core-nested-control-press--containers';

/** A phone: touch screen, primary pointer coarse. */
const PHONE = {
  viewport: {width: 402, height: 900},
  deviceScaleFactor: 1,
  isMobile: true,
  hasTouch: true,
} as const;

/** A mouse and a fine pointer: the `:active` path. */
const DESKTOP = {
  viewport: {width: 800, height: 900},
  deviceScaleFactor: 1,
  isMobile: false,
  hasTouch: false,
} as const;

interface Opened {
  page: Page;
  cdp: CDPSession;
  close: () => Promise<void>;
  /** The middle of the delegated Link. */
  link: {x: number; y: number};
}

async function open(
  browser: Browser,
  device: typeof PHONE | typeof DESKTOP,
): Promise<Opened> {
  const context = await browser.newContext(device);
  const page = await context.newPage();
  await page.route(
    url => url.origin !== storybook.origin,
    async route => route.abort(),
  );
  await page.goto(`${storybook.origin}/iframe.html?id=${STORY}&viewMode=story`);
  const scope = page.getByTestId('item-delegate');
  const link = scope.getByRole('link', {name: 'Change 1'});
  await link.waitFor();
  // The press is the subject, not the navigation.
  await page.evaluate(() => {
    document.addEventListener('click', event => event.preventDefault(), true);
  });
  const box = await link.boundingBox();
  if (box == null) {
    throw new Error('the delegated Link rendered no box');
  }
  await page.mouse.move(1, 1);
  return {
    page,
    cdp: await context.newCDPSession(page),
    close: async () => context.close(),
    link: {x: box.x + box.width / 2, y: box.y + box.height / 2},
  };
}

/** The pressed state and background paint of the row and of its Link. */
async function paints(page: Page) {
  return page.evaluate(() => {
    const scope = document.querySelector('[data-testid="item-delegate"]');
    const link = scope?.querySelector('a');
    const row = scope?.querySelector('.astryx-item');
    if (link == null || row == null) {
      throw new Error('no delegating row');
    }
    const paint = (element: Element) => {
      const style = getComputedStyle(element);
      return {
        background: style.backgroundColor,
        image: style.backgroundImage,
        press: element.getAttribute('data-astryx-press'),
      };
    };
    return {row: paint(row), link: paint(link)};
  });
}

/** Whether a computed paint shows nothing: no colour and no image. */
function isClear(paint: {background: string; image: string}): boolean {
  return (
    (paint.background === 'rgba(0, 0, 0, 0)' ||
      paint.background === 'transparent') &&
    paint.image === 'none'
  );
}

test('a mouse press on the delegated Link paints the row, and the Link paints no press of its own', async ({
  browser,
}) => {
  const opened = await open(browser, DESKTOP);
  try {
    const {page} = opened;
    await page.mouse.move(opened.link.x, opened.link.y);
    const rest = await paints(page);
    await page.mouse.down();
    await page.waitForTimeout(150);
    const pressed = await paints(page);
    expect(isClear(pressed.link), JSON.stringify(pressed.link)).toBe(true);
    expect(
      pressed.row.background !== rest.row.background ||
        pressed.row.image !== rest.row.image,
      `${JSON.stringify(rest.row)} vs ${JSON.stringify(pressed.row)}`,
    ).toBe(true);
    await page.mouse.up();
  } finally {
    await opened.close();
  }
});

test('a finger press on the delegated Link paints the row, not the Link', async ({
  browser,
}) => {
  const opened = await open(browser, PHONE);
  try {
    await opened.cdp.send('Input.dispatchTouchEvent', {
      type: 'touchStart',
      touchPoints: [{x: opened.link.x, y: opened.link.y, id: 1}],
    });
    await opened.page.waitForTimeout(250);
    const pressed = await paints(opened.page);
    expect(pressed.row.press).not.toBeNull();
    expect(pressed.link.press).toBeNull();
    await opened.cdp.send('Input.dispatchTouchEvent', {
      type: 'touchEnd',
      touchPoints: [],
    });
  } finally {
    await opened.close();
  }
});
