// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file ContextMenuLongPressLink.a11y.chromium.spec.ts
 * @input The `Core/ContextMenu` Inline trigger story in a built Storybook
 *   (a native link inside each trigger) and CDP touch input.
 * @output Real-engine proof that the lift of the long press that opens a
 *   context menu sends no click to a native link under the finger: no new
 *   page opens and the menu stays open. Touch emulation is on from the first
 *   paint, so the primary pointer is coarse, and the finger lands once the
 *   touch layer has loaded.
 * @position Run with `pnpm test:a11y-contract`; jsdom cannot produce the
 *   compatibility mouse events and the click a real browser sends after a
 *   touch.
 */

import {
  expect,
  test,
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

const STORY = 'core-contextmenu--inline-trigger';

/** The touch layer's own chunk, which loads after the page's first paint. */
const TOUCH_LAYER_CHUNK = /\/ContextMenuTouchLayer-[\w-]+\.js(?:\?.*)?$/;

async function touchCdp(page: Page): Promise<CDPSession> {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Emulation.setTouchEmulationEnabled', {
    enabled: true,
    maxTouchPoints: 1,
  });
  return cdp;
}

/**
 * Resolves once the browser has handled the lift: the touch's `pointerup`,
 * then any compatibility mouse events and `click` it sends, then two frames.
 * Each `click` is recorded with the link it reached.
 */
async function armLift(page: Page): Promise<void> {
  await page.evaluate(() => {
    const w = window as unknown as {
      __lift?: Promise<void>;
      __clicks?: string[];
    };
    w.__clicks = [];
    document.addEventListener(
      'click',
      event => {
        const target = event.target as Element | null;
        w.__clicks?.push(target?.closest('a')?.getAttribute('href') ?? '');
      },
      {capture: true},
    );
    w.__lift = new Promise(resolve => {
      document.addEventListener(
        'pointerup',
        () =>
          setTimeout(
            () =>
              requestAnimationFrame(() =>
                requestAnimationFrame(() => resolve()),
              ),
            100,
          ),
        {once: true, capture: true},
      );
    });
  });
}

/**
 * Waits for the touch layer: its chunk's response, the module itself, then two
 * frames for the layer to mount. A finger that lands sooner starts its hold
 * only at that mount, so the menu opens a full hold after the load.
 */
async function waitForTouchLayer(
  page: Page,
  chunk: ReturnType<Page['waitForResponse']>,
): Promise<void> {
  const url = (await chunk).url();
  await page.evaluate(async layerUrl => {
    await import(layerUrl);
    await new Promise<void>(resolve => {
      requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
    });
  }, url);
}

async function liftHandled(page: Page): Promise<string[]> {
  return page.evaluate(async () => {
    const w = window as unknown as {
      __lift?: Promise<void>;
      __clicks?: string[];
    };
    await w.__lift;
    return w.__clicks ?? [];
  });
}

test('the lift of the long press that opens the menu does not follow a native link under the finger', async ({
  page,
}) => {
  // Touch emulation makes the primary pointer coarse from the first paint.
  const cdp = await touchCdp(page);
  const touchLayer = page.waitForResponse(response =>
    TOUCH_LAYER_CHUNK.test(response.url()),
  );
  await page.goto(`${storybook.origin}/iframe.html?id=${STORY}&viewMode=story`);
  await waitForTouchLayer(page, touchLayer);
  const link = page.getByRole('link', {name: 'T123'});
  // A link that opens a new page: a click from the lift would open one.
  await link.evaluate(a => a.setAttribute('target', '_blank'));
  const box = await link.boundingBox();
  if (box == null) {
    throw new Error('the link has no rendered bounds');
  }
  await cdp.send('Input.dispatchTouchEvent', {
    type: 'touchStart',
    touchPoints: [{x: box.x + box.width / 2, y: box.y + box.height / 2, id: 1}],
  });
  const menu = page.getByRole('menu');
  await expect(menu).toBeVisible({timeout: 2000});
  await armLift(page);
  const newPage = page
    .context()
    .waitForEvent('page', {timeout: 2000})
    .catch(() => null);
  await cdp.send('Input.dispatchTouchEvent', {
    type: 'touchEnd',
    touchPoints: [],
  });
  expect(await liftHandled(page)).toEqual([]);
  expect(await newPage).toBeNull();
  await expect(menu).toBeVisible();
});
