// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file ProgressBarTouch.a11y.chromium.spec.ts
 * @input Built ProgressBar stories in real Chromium, once with a fine pointer
 *   and once with a coarse (touch) pointer
 * @output Browser evidence that a finger sees the same bar as a mouse: the
 *   same drawn fill at 0%, 3% and 50%, and the same transition when the value
 *   changes
 * @position Chromium proof that ProgressBar has one look and one motion on
 *   every device
 *
 * SYNC: Keep in step with ProgressBar.tsx (`styles.fill`).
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

const STORY = 'core-progressbar--default';

/** A page with a coarse (touch) or a fine pointer. */
async function pageWith(browser: Browser, coarse: boolean): Promise<Page> {
  const context = await browser.newContext({
    viewport: {width: 402, height: 200},
    hasTouch: coarse,
    isMobile: coarse,
  });
  const page = await context.newPage();
  await page.goto(`${storybook.origin}/iframe.html?id=${STORY}&viewMode=story`);
  await page.getByRole('progressbar').waitFor();
  expect(
    await page.evaluate(() => matchMedia('(pointer: coarse)').matches),
  ).toBe(coarse);
  return page;
}

/** Re-renders the story with a new value and resolves once it rendered. */
async function setValue(page: Page, value: number) {
  await page.evaluate(
    async ({storyId, updatedArgs}) =>
      new Promise<void>(resolve => {
        const channel = (
          window as unknown as {
            __STORYBOOK_ADDONS_CHANNEL__: {
              emit: (event: string, payload: unknown) => void;
              once: (event: string, handler: () => void) => void;
            };
          }
        ).__STORYBOOK_ADDONS_CHANNEL__;
        channel.once('storyRendered', () => resolve());
        channel.emit('updateStoryArgs', {storyId, updatedArgs});
        setTimeout(resolve, 1500);
      }),
    {storyId: STORY, updatedArgs: {value}},
  );
}

/** The fill's drawn length inside the track, and its opacity, at rest. */
async function drawnFill(page: Page) {
  await page.evaluate(async () => {
    const fill = document.querySelector('[role="progressbar"]')
      ?.firstElementChild;
    await Promise.all(
      fill?.getAnimations().map(async animation => animation.finished) ?? [],
    );
  });
  return page.evaluate(() => {
    const track = document.querySelector('[role="progressbar"]');
    const fill = track?.firstElementChild;
    if (track == null || fill == null) {
      throw new Error('no progress bar');
    }
    const t = track.getBoundingClientRect();
    const f = fill.getBoundingClientRect();
    return {
      length: Math.round(
        Math.max(0, Math.min(f.right, t.right) - Math.max(f.left, t.left)),
      ),
      opacity: getComputedStyle(fill).opacity,
    };
  });
}

/** The transition a value change starts on the fill. */
async function transitionOf(page: Page, value: number) {
  await setValue(page, value);
  return page.evaluate(() => {
    const fill = document.querySelector('[role="progressbar"]')
      ?.firstElementChild;
    if (fill == null) {
      throw new Error('no progress bar');
    }
    const style = getComputedStyle(fill);
    return {
      duration: style.transitionDuration,
      easing: style.transitionTimingFunction,
    };
  });
}

test('a finger sees the same fill as a mouse at 0%, 3% and 50%', async ({
  browser,
}) => {
  const fine = await pageWith(browser, false);
  const coarse = await pageWith(browser, true);
  for (const value of [0, 3, 50]) {
    await setValue(fine, value);
    await setValue(coarse, value);
    expect(await drawnFill(coarse), `${value}%`).toEqual(
      await drawnFill(fine),
    );
  }
  // On the 370 px track, 3% draws its true 11 px under both pointers.
  await setValue(coarse, 3);
  expect((await drawnFill(coarse)).length).toBe(11);
});

test('a value change moves the fill on the same timing under both pointers', async ({
  browser,
}) => {
  const fine = await pageWith(browser, false);
  const coarse = await pageWith(browser, true);
  await setValue(fine, 10);
  await setValue(coarse, 10);
  expect(await transitionOf(coarse, 90)).toEqual(await transitionOf(fine, 90));
});
