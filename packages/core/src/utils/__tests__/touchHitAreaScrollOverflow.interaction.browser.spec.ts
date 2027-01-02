// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file touchHitAreaScrollOverflow.interaction.browser.spec.ts
 * @input The built "a11y/Touch band scroll overflow" story on a phone-sized
 *   touch context: ScrollableAreas whose content fits, with a Button, a
 *   CheckboxInput, a Switch or a sheet of rows at the end
 * @output Proves that a control's touch band adds no scrollable overflow, so
 *   a scroll area whose content fits does not scroll and is no tab stop, and
 *   that content past the last child's box or past a list row can still be
 *   scrolled to, and that
 *   the band still takes a tap (spec:AST-094 FR42)
 * @position Browser layer of the band's containment on small controls
 *   (touchHitAreaStyles.contained) and Switch's wrapper
 */

import {expect, test, type Page} from '@astryxdesign/a11y-spec/playwright';
import {
  openStory,
  tap,
  touchDriver,
  withStorybook,
} from '@astryxdesign/interaction-harness';

const storybook = withStorybook(test);
const STORY = 'a11y-touch-band-scroll-overflow--cases';

async function scroller(page: Page, id: string) {
  return page
    .locator(`[data-case="${id}"] [data-scroll-content]`)
    .evaluate(content => {
      const area = content.parentElement as HTMLElement;
      return {
        block: area.scrollHeight - area.clientHeight,
        inline: area.scrollWidth - area.clientWidth,
        overflowY: getComputedStyle(area).overflowY,
        tabIndex: area.tabIndex,
      };
    });
}

test.describe('a touch band adds no scrollable overflow (spec:AST-094 FR42)', () => {
  for (const id of ['fit-button', 'fit-checkbox', 'fit-switch']) {
    test(`a fitting area with ${id.replace('fit-', 'a ')} at its end does not scroll`, async ({
      page,
    }) => {
      await openStory(page, storybook(), STORY);
      const area = await scroller(page, id);
      expect(area.block).toBe(0);
      expect(area.overflowY).not.toBe('auto');
      expect(area.tabIndex).toBe(-1);
    });
  }

  for (const [id, what] of [
    ['overflow-last', 'the last child’s box'],
    ['row-offset', 'a list row at the end'],
  ] as const) {
    test(`content past ${what} can still be scrolled to`, async ({page}) => {
      await openStory(page, storybook(), STORY);
      const area = page
        .locator(`[data-case="${id}"] [data-scroll-content]`)
        .locator('..');
      await area.evaluate(element => {
        element.scrollTop = element.scrollHeight;
      });
      const reach = await page
        .locator(`[data-case="${id}"]`)
        .evaluate(caseElement => {
          const content = caseElement.querySelector('[data-scroll-content]');
          const scroller = content?.parentElement as HTMLElement;
          const overflow = caseElement.querySelector('[data-overflow]');
          if (overflow == null) {
            throw new Error('no overflowing content');
          }
          return (
            scroller.getBoundingClientRect().bottom -
            overflow.getBoundingClientRect().bottom
          );
        });
      expect(reach).toBeGreaterThanOrEqual(-0.5);
    });
  }

  test('a padded fitting area does not scroll', async ({page}) => {
    await openStory(page, storybook(), STORY);
    expect((await scroller(page, 'padded-button')).block).toBe(0);
  });

  test('an area that already scrolls keeps only its content’s extent', async ({
    page,
  }) => {
    await openStory(page, storybook(), STORY);
    const content = await page
      .locator('[data-case="scrolling-button"] [data-scroll-content]')
      .evaluate(element => element.getBoundingClientRect().height);
    const area = await scroller(page, 'scrolling-button');
    expect(area.block + 120).toBeCloseTo(content, 0);
  });

  for (const id of ['row-ltr', 'row-rtl']) {
    test(`a fitting inline area (${id}) with an IconButton at its end does not scroll`, async ({
      page,
    }) => {
      await openStory(page, storybook(), STORY);
      const area = await scroller(page, id);
      expect(area.inline).toBe(0);
      expect(area.block).toBe(0);
    });
  }

  test('a tap on the band above the Button still presses it', async ({
    page,
  }) => {
    await openStory(page, storybook(), STORY);
    const button = page.locator('[data-case="fit-button"] button');
    await button.evaluate(element => {
      element.addEventListener('click', () => {
        element.dataset.clicks = String(
          Number(element.dataset.clicks ?? 0) + 1,
        );
      });
    });
    const box = await button.boundingBox();
    if (box == null) {
      throw new Error('no Button box');
    }
    const driver = await touchDriver(page);
    const at = {x: Math.round(box.x + box.width / 2), y: Math.floor(box.y) - 3};
    if (driver.engine === 'webkit') {
      await driver.tap(at);
    } else {
      await driver.play(tap(at, {holdMs: 50}));
    }
    await expect(button).toHaveAttribute('data-clicks', '1');
  });
});
