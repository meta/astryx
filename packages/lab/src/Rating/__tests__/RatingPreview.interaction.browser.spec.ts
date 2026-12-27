// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file RatingPreview.interaction.browser.spec.ts
 * @input The built Lab Rating "Interactive" story on a mouse page, and the
 *   "Read Only Average" story left to right and right to left
 * @output Proofs of what the stars paint: a choice key (an arrow, Space or
 *   Enter) pauses the hover preview until the pointer moves, and a read-only
 *   average fills its last star from the inline start in either direction
 * @position Real-engine layer of Rating; jsdom resolves neither hover nor
 *   the clip of a partly filled star
 */

import {
  expect,
  test,
  type Browser,
  type Page,
} from '@astryxdesign/a11y-spec/playwright';
import {openStory, withStorybook} from '@astryxdesign/interaction-harness';

const storybook = withStorybook(test);

/** A page under a mouse, so CSS reads a hover-capable pointer. */
async function newMousePage(browser: Browser) {
  const context = await browser.newContext({
    hasTouch: false,
    isMobile: false,
    viewport: {width: 1280, height: 800},
  });
  return {context, page: await context.newPage()};
}

/** How many stars of the group paint filled, read from each star's path. */
async function filledStars(page: Page): Promise<number> {
  return page
    .getByRole('radiogroup', {name: 'Rate this recipe'})
    .evaluate(
      group =>
        [...group.querySelectorAll('[role="radio"] path')].filter(
          path => getComputedStyle(path).fill !== 'none',
        ).length,
    );
}

test('a choice key pauses the hover preview until the pointer moves', async ({
  browser,
}) => {
  const {context, page} = await newMousePage(browser);
  try {
    await openStory(page, storybook(), 'lab-rating--interactive');
    const star = (n: number) =>
      page.getByRole('radio', {name: `${String(n)} of 5 stars`});

    await star(2).click();
    await expect(star(2)).toBeChecked();
    await star(4).hover();
    await expect.poll(() => filledStars(page)).toBe(4);

    // An arrow chooses star 3: the stars show the value, not the preview.
    await page.keyboard.press('ArrowRight');
    await expect(star(3)).toBeChecked();
    await expect.poll(() => filledStars(page)).toBe(3);

    // The pointer moving over star 4 brings the preview back.
    const box = await star(4).boundingBox();
    if (box == null) {
      throw new Error('star 4 has no box');
    }
    await page.mouse.move(box.x + box.width / 2 + 2, box.y + box.height / 2);
    await expect.poll(() => filledStars(page)).toBe(4);

    // Space and Enter on the checked star pause it too, and change nothing.
    for (const key of ['Space', 'Enter']) {
      await page.keyboard.press(key);
      await expect.poll(() => filledStars(page)).toBe(3);
      await expect(star(3)).toBeChecked();
      await page.mouse.move(box.x + box.width / 2 - 2, box.y + box.height / 2);
      await expect.poll(() => filledStars(page)).toBe(4);
    }
  } finally {
    await context.close();
  }
});

/** The clip of the partly filled path of star `index` of an average. */
async function partialClip(page: Page, index: number): Promise<string> {
  return page.getByRole('img', {name: /4\.3/}).evaluate((image, n) => {
    const paths = image.querySelectorAll('svg')[n - 1].querySelectorAll('path');
    if (paths.length !== 2) {
      throw new Error(`star ${String(n)} has ${String(paths.length)} paths`);
    }
    return getComputedStyle(paths[1]).clipPath;
  }, index);
}

test('an average of 4.3 fills its fifth star 30% from the inline start, in either direction', async ({
  page,
}) => {
  await openStory(page, storybook(), 'lab-rating--read-only-average');
  expect(
    await page
      .getByRole('img', {name: /4\.3/})
      .evaluate(image =>
        [...image.querySelectorAll('svg')].map(
          svg => svg.querySelectorAll('path').length,
        ),
      ),
  ).toEqual([1, 1, 1, 1, 2]);
  // Left to right, the fill keeps the left 30%: the right 70% is clipped.
  expect(await partialClip(page, 5)).toBe('inset(0px 70% 0px 0px)');
  // The story frame sets dir="ltr" on its own wrapper, so the rating's
  // parent takes the right-to-left direction.
  await page
    .getByRole('img', {name: /4\.3/})
    .evaluate(image => image.parentElement?.setAttribute('dir', 'rtl'));
  // Right to left, the fill keeps the right 30%.
  expect(await partialClip(page, 5)).toBe('inset(0px 0px 0px 70%)');
});
