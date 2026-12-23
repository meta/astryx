// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file TabMenuReducedMotion.a11y.chromium.spec.ts
 * @input The built TabList Menu With Selected Child story in real Chromium,
 *   with reduced motion on a fine and a touch pointer, and without it
 * @output Browser evidence that a TabMenu's label color, hover fill and option
 *   fill change at once under reduced motion, that its selection line really
 *   cross-fades in 200 ms or less when the selection leaves the menu, and that
 *   all keep their fade without it
 * @position Real-engine proof for design:reduced-motion DR2 and DR3 on
 *   TabMenu; jsdom does not evaluate media queries
 */

import {
  expect,
  test,
  type BrowserContextOptions,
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

const STORY = 'core-tablist--menu-with-selected-child';

const motions: Record<
  string,
  {
    contextOptions: BrowserContextOptions;
    hasTouch?: boolean;
    isMobile?: boolean;
  }
> = {
  'reduced motion, fine pointer': {contextOptions: {reducedMotion: 'reduce'}},
  'reduced motion, touch pointer': {
    contextOptions: {reducedMotion: 'reduce'},
    hasTouch: true,
    isMobile: true,
  },
};

/** The transition durations of the trigger's parts and of an option. */
async function durations(page: Page) {
  await page.setViewportSize({width: 720, height: 360});
  await page.goto(
    `${storybook.origin}/iframe.html?id=${STORY}&viewMode=story&globals=astryxTheme:neutral`,
  );
  const trigger = page.locator('.astryx-tab-menu');
  await expect(trigger).toBeVisible();
  const parts = await trigger.evaluate(element => {
    const hoverFill = Array.from(element.children).find(
      child =>
        child.getAttribute('aria-hidden') === 'true' &&
        getComputedStyle(child).position === 'absolute',
    );
    const indicator = element.querySelector('.astryx-tab-indicator');
    return {
      label: getComputedStyle(element).transitionDuration,
      hoverFill:
        hoverFill == null
          ? null
          : getComputedStyle(hoverFill).transitionDuration,
      indicator:
        indicator == null
          ? null
          : getComputedStyle(indicator).transitionDuration,
    };
  });
  await trigger.click();
  const item = page.locator('.astryx-tab-menu-item').first();
  await expect(item).toBeVisible();
  const option = await item.evaluate(
    element => getComputedStyle(element).transitionDuration,
  );
  return {...parts, option};
}

/**
 * Moves the selection from the menu's option to a plain tab and reports the
 * opacity transition that runs on the menu trigger's selection line.
 */
async function lineFadeOnDeselect(page: Page) {
  await page.setViewportSize({width: 720, height: 360});
  await page.goto(
    `${storybook.origin}/iframe.html?id=${STORY}&viewMode=story&globals=astryxTheme:neutral`,
  );
  const trigger = page.locator('.astryx-tab-menu');
  await expect(trigger).toBeVisible();
  await trigger.evaluate(element => {
    const line = element.querySelector('.astryx-tab-indicator');
    const seen: {property: string; duration: number}[] = [];
    (window as unknown as {__lineFade: typeof seen}).__lineFade = seen;
    line?.addEventListener('transitionrun', event => {
      const animation = line
        .getAnimations()
        .find(
          item =>
            (item as CSSTransition).transitionProperty ===
            (event as TransitionEvent).propertyName,
        );
      seen.push({
        property: (event as TransitionEvent).propertyName,
        duration: Number(animation?.effect?.getTiming().duration ?? 0),
      });
    });
  });
  await page.locator('[data-tab-value="home"]').click();
  await page.waitForTimeout(400);
  return page.evaluate(
    () =>
      (
        window as unknown as {
          __lineFade: {property: string; duration: number}[];
        }
      ).__lineFade,
  );
}

for (const [name, options] of Object.entries(motions)) {
  test.describe(name, () => {
    test.use(options);
    test("moving the selection off the menu cross-fades the trigger's line in 200 ms or less", async ({
      page,
    }) => {
      const fades = (await lineFadeOnDeselect(page)).filter(
        fade => fade.property === 'opacity',
      );
      expect(fades, 'an opacity transition runs on the line').toHaveLength(1);
      expect(fades[0].duration).toBeGreaterThan(0);
      expect(fades[0].duration).toBeLessThanOrEqual(200);
    });
    test("the trigger's colors and fills and an option's fill change at once, and the indicator cross-fades", async ({
      page,
    }) => {
      const {indicator, ...colors} = await durations(page);
      expect(colors).toEqual({label: '0s', hoverFill: '0s', option: '0s'});
      const indicatorMs =
        indicator == null
          ? Number.NaN
          : parseFloat(indicator) * (indicator.endsWith('ms') ? 1 : 1000);
      expect(indicatorMs, `indicator ${indicator}`).toBeGreaterThan(0);
      expect(indicatorMs, `indicator ${indicator}`).toBeLessThanOrEqual(200);
    });
  });
}

test.describe('without reduced motion', () => {
  test.use({contextOptions: {reducedMotion: 'no-preference'}});
  test('the trigger and an option keep their fade', async ({page}) => {
    for (const [part, duration] of Object.entries(await durations(page))) {
      expect(duration, part).not.toBeNull();
      expect(duration, part).not.toBe('0s');
    }
  });
});
