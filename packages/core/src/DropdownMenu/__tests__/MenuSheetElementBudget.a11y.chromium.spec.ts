// Copyright (c) Meta Platforms, Inc. and affiliates.
// @pr-a11y scope ^packages/core/src/(DropdownMenu|MoreMenu|ContextMenu|BottomSheet)/ ^apps/storybook/stories/(DropdownMenu|MoreMenu|ContextMenu)\.stories\.tsx$

/**
 * @file MenuSheetElementBudget.a11y.chromium.spec.ts
 * @input Built adaptive DropdownMenu, MoreMenu and ContextMenu stories, a fine
 *   pointer at 1280 px and a coarse touch pointer at 390 px in real Chromium
 * @output Browser evidence that each adaptive menu renders no more elements
 *   under touch than under a fine pointer at rest, and at most 5 more while
 *   its sheet is open
 * @position Story element counts for architecture:component-style-authoring
 *   INV7 and spec:AST-017 FR60 on the menu sheet
 */

import {
  expect,
  test,
  type Browser,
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

/** FR60: an open layer may render up to this many more elements under touch. */
const OPEN_LAYER_ALLOWANCE = 5;

type Pointer = 'fine' | 'coarse';

interface Counts {
  readonly rest: number;
  readonly open: number;
  /** The open layer's own element: `dialog` for a sheet, else the popover. */
  readonly layer: string;
}

const countElements = async (page: Page) =>
  page.evaluate(() => document.body.querySelectorAll('*').length);

const openLayerTag = async (page: Page) =>
  page.evaluate(() => {
    const open = document.querySelector('dialog[open], :popover-open');
    return open?.tagName.toLowerCase() ?? 'none';
  });

async function newPage(browser: Browser, pointer: Pointer) {
  const context = await browser.newContext(
    pointer === 'fine'
      ? {viewport: {width: 1280, height: 800}, reducedMotion: 'reduce'}
      : {
          viewport: {width: 390, height: 844},
          hasTouch: true,
          isMobile: true,
          reducedMotion: 'reduce',
        },
  );
  return {context, page: await context.newPage()};
}

async function mount(page: Page, story: string) {
  await page.goto(`${storybook.origin}/iframe.html?id=${story}&viewMode=story`);
  await expect(page.locator('#storybook-root > *').first()).toBeVisible();
}

/** Waits until the element count holds still for two frames. */
async function settledCount(page: Page): Promise<number> {
  let last = -1;
  for (let attempt = 0; attempt < 20; attempt++) {
    const next = await countElements(page);
    if (next === last) {
      return next;
    }
    last = next;
    await page.waitForTimeout(150);
  }
  return last;
}

async function longPress(page: Page, x: number, y: number) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Input.dispatchTouchEvent', {
    type: 'touchStart',
    touchPoints: [{x, y, id: 1}],
  });
  await page.waitForTimeout(900);
  await cdp.send('Input.dispatchTouchEvent', {
    type: 'touchEnd',
    touchPoints: [],
  });
}

const CASES: ReadonlyArray<{
  readonly name: string;
  readonly measure: (page: Page, pointer: Pointer) => Promise<Counts>;
}> = [
  {
    name: 'MoreMenu adaptive',
    async measure(page, pointer) {
      await mount(page, 'core-moremenu--adaptive-presentation');
      const rest = await settledCount(page);
      const trigger = page.locator('#storybook-root button').first();
      await (pointer === 'fine' ? trigger.click() : trigger.tap());
      await expect.poll(async () => openLayerTag(page)).not.toBe('none');
      return {
        rest,
        open: await settledCount(page),
        layer: await openLayerTag(page),
      };
    },
  },
  {
    name: 'ContextMenu adaptive',
    async measure(page, pointer) {
      await mount(page, 'core-contextmenu--adaptive-presentation');
      const rest = await settledCount(page);
      const area = page.getByText(
        'Long-press or right-click for document actions',
      );
      const box = await area.boundingBox();
      if (box == null) {
        throw new Error('the context menu area has no rendered bounds');
      }
      const x = box.x + box.width / 2;
      const y = box.y + box.height / 2;
      if (pointer === 'fine') {
        await page.mouse.click(x, y, {button: 'right'});
      } else {
        await longPress(page, x, y);
      }
      await expect.poll(async () => openLayerTag(page)).not.toBe('none');
      return {
        rest,
        open: await settledCount(page),
        layer: await openLayerTag(page),
      };
    },
  },
  {
    name: 'DropdownMenu adaptive action menu',
    async measure(page) {
      // The story's play function opens the menu as it loads.
      await mount(page, 'core-dropdownmenu--adaptive-action-presentation');
      await expect.poll(async () => openLayerTag(page)).not.toBe('none');
      const open = await settledCount(page);
      const layer = await openLayerTag(page);
      await page.keyboard.press('Escape');
      await expect.poll(async () => openLayerTag(page)).toBe('none');
      return {rest: await settledCount(page), open, layer};
    },
  },
];

for (const {name, measure} of CASES) {
  test(`${name}: coarse renders no more elements at rest, and at most ${OPEN_LAYER_ALLOWANCE} more open`, async ({
    browser,
  }) => {
    const fine = await newPage(browser, 'fine');
    const fineCounts = await measure(fine.page, 'fine');
    await fine.context.close();
    const coarse = await newPage(browser, 'coarse');
    const coarseCounts = await measure(coarse.page, 'coarse');
    await coarse.context.close();
    test.info().annotations.push({
      type: 'element counts',
      description: JSON.stringify({fine: fineCounts, coarse: coarseCounts}),
    });
    // Each presentation is the one the adaptive policy picks.
    expect(fineCounts.layer).not.toBe('dialog');
    expect(coarseCounts.layer).toBe('dialog');
    expect(coarseCounts.rest).toBeLessThanOrEqual(fineCounts.rest);
    expect(coarseCounts.open).toBeLessThanOrEqual(
      fineCounts.open + OPEN_LAYER_ALLOWANCE,
    );
  });
}
