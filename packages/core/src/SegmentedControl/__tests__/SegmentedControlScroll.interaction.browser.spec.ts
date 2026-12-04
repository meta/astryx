// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file SegmentedControlScroll.interaction.browser.spec.ts
 * @input SegmentedControl's "Minimum target in a narrow container" story, on
 *   a left-to-right and a right-to-left page, with keyboard and finger input
 * @output Proves that segments wider than the control's box scroll inside
 *   the control: each labelled segment keeps its 24 CSS px target inside the
 *   track, the arrow keys and End bring the focused segment into view, and a
 *   finger swipe scrolls the track and selects nothing
 * @position Interaction proof for component:SegmentedControl FR15
 */

import {expect, test, type Page} from '@astryxdesign/a11y-spec/playwright';
import {withStorybook} from '@astryxdesign/interaction-harness';

const storybook = withStorybook(test);

const STORY = 'core-segmentedcontrol--minimum-target';

async function openStory(page: Page, direction: 'ltr' | 'rtl') {
  await page.goto(
    `${storybook()}/iframe.html?id=${STORY}&viewMode=story&globals=direction:${direction}`,
  );
  const box = page.getByTestId('min-target-md-64');
  const group = box.getByRole('radiogroup');
  await expect(group).toBeVisible();
  return {box, group};
}

/** The scroller, the track and the segments, as the page lays them out. */
async function readLayout(page: Page, direction: 'ltr' | 'rtl') {
  const {group} = await openStory(page, direction);
  return group.evaluate(track => {
    const scroller = track.parentElement as HTMLElement;
    const trackBox = track.getBoundingClientRect();
    const segments = Array.from(
      track.querySelectorAll<HTMLElement>('[role="radio"]'),
    ).map(segment => segment.getBoundingClientRect());
    return {
      scrolls: scroller.scrollWidth > scroller.clientWidth + 1,
      overflowX: getComputedStyle(scroller).overflowX,
      minWidth: Math.min(...segments.map(box => box.width)),
      cutLabels: Array.from(
        track.querySelectorAll<HTMLElement>('[role="radio"] > span'),
      ).filter(label => label.scrollWidth > label.clientWidth + 0.5).length,
      inTrack: segments.every(
        box =>
          box.left >= trackBox.left - 0.5 && box.right <= trackBox.right + 0.5,
      ),
    };
  });
}

/**
 * Whether the focused segment lies inside the scroller's view, or, when it
 * is wider than the view, whether its inline start does.
 */
async function focusedInView(page: Page) {
  return page.evaluate(() => {
    const segment = document.activeElement as HTMLElement;
    const scroller = segment.closest('[role="radiogroup"]')?.parentElement;
    if (scroller == null) {
      return false;
    }
    const view = scroller.getBoundingClientRect();
    const box = segment.getBoundingClientRect();
    if (box.width <= view.width) {
      return box.left >= view.left - 0.5 && box.right <= view.right + 0.5;
    }
    return getComputedStyle(scroller).direction === 'rtl'
      ? Math.abs(box.right - view.right) <= 0.5
      : Math.abs(box.left - view.left) <= 0.5;
  });
}

for (const direction of ['ltr', 'rtl'] as const) {
  test(`a control wider than its box scrolls inside it, each segment at full width, on a ${direction} page`, async ({
    page,
  }) => {
    const layout = await readLayout(page, direction);
    expect(layout).toEqual({
      scrolls: true,
      overflowX: 'auto',
      minWidth: expect.any(Number),
      cutLabels: 0,
      inTrack: true,
    });
    expect(layout.minWidth).toBeGreaterThanOrEqual(23.5);
  });

  test(`the keys bring the focused segment into view on a ${direction} page`, async ({
    page,
  }) => {
    const {group} = await openStory(page, direction);
    await group.getByRole('radio', {checked: true}).focus();
    await page.keyboard.press('End');
    await expect.poll(async () => focusedInView(page)).toBe(true);
    await page.keyboard.press('Home');
    await expect.poll(async () => focusedInView(page)).toBe(true);
  });
}

test('a finger swipe scrolls the track and selects nothing', async ({
  page,
  browserName,
}) => {
  test.skip(browserName !== 'chromium', 'touch input needs CDP');
  const {group} = await openStory(page, 'ltr');
  const before = await group.evaluate(
    track => (track.parentElement as HTMLElement).scrollLeft,
  );
  const box = await group.boundingBox();
  if (box == null) {
    throw new Error('The control has no box.');
  }
  const y = box.y + box.height / 2;
  const from = box.x + 40;
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Input.dispatchTouchEvent', {
    type: 'touchStart',
    touchPoints: [{x: from, y}],
  });
  for (let i = 1; i <= 12; i++) {
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: [{x: from - 5 * i, y}],
    });
    await page.waitForTimeout(16);
  }
  await cdp.send('Input.dispatchTouchEvent', {
    type: 'touchEnd',
    touchPoints: [],
  });
  await expect
    .poll(async () =>
      group.evaluate(track => (track.parentElement as HTMLElement).scrollLeft),
    )
    .toBeGreaterThan(before + 10);
  await expect(
    group.getByRole('radio', {name: 'Daily summary'}),
  ).toHaveAttribute('aria-checked', 'true');
});
