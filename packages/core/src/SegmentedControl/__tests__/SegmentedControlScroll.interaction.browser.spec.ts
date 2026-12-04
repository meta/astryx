// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file SegmentedControlScroll.interaction.browser.spec.ts
 * @input SegmentedControl's "Minimum target in a narrow container" story, on
 *   a left-to-right and a right-to-left page, with keyboard, mouse, trackpad
 *   and finger input
 * @output Proves that segments wider than the control's box scroll inside
 *   its track at full width, in the hug and the fill layout; that icon-only
 *   segments keep their size and do not scroll; that the keys bring the
 *   focused segment into view; that a finger swipe and a trackpad scroll the
 *   track and select nothing; and that a mouse press dragged off a scrolling
 *   track selects nothing
 * @position Interaction proof for component:SegmentedControl FR15
 */

import {
  expect,
  test,
  type Locator,
  type Page,
} from '@astryxdesign/a11y-spec/playwright';
import {withStorybook} from '@astryxdesign/interaction-harness';

const storybook = withStorybook(test);

const STORY = 'core-segmentedcontrol--minimum-target';

async function openStory(
  page: Page,
  direction: 'ltr' | 'rtl',
  testId = 'min-target-md-64',
): Promise<Locator> {
  await page.goto(
    `${storybook()}/iframe.html?id=${STORY}&viewMode=story&globals=direction:${direction}`,
  );
  const group = page.getByTestId(testId).getByRole('radiogroup');
  await expect(group).toBeVisible();
  return group;
}

/** The track and its segments, as the page lays them out. */
async function readLayout(group: Locator) {
  return group.evaluate(track => {
    const segments = Array.from(
      track.querySelectorAll<HTMLElement>('[role="radio"]'),
    );
    return {
      scrolls: track.scrollWidth > track.clientWidth + 1,
      overflowX: getComputedStyle(track).overflowX,
      minWidth: Math.min(...segments.map(segment => segment.offsetWidth)),
      cutLabels: Array.from(
        track.querySelectorAll<HTMLElement>('[role="radio"] > span'),
      ).filter(label => label.scrollWidth > label.clientWidth + 0.5).length,
      inTrack: segments.every(
        segment =>
          segment.offsetLeft >= 0 &&
          segment.offsetLeft + segment.offsetWidth <= track.scrollWidth + 0.5,
      ),
    };
  });
}

/**
 * Whether the focused segment lies inside the track's view, or, when it is
 * wider than the view, whether its inline start does.
 */
async function focusedInView(page: Page) {
  return page.evaluate(() => {
    const segment = document.activeElement as HTMLElement;
    const track = segment.closest<HTMLElement>('[role="radiogroup"]');
    if (track == null) {
      return false;
    }
    const view = track.getBoundingClientRect();
    const box = segment.getBoundingClientRect();
    if (box.width <= view.width) {
      return box.left >= view.left - 0.5 && box.right <= view.right + 0.5;
    }
    return getComputedStyle(track).direction === 'rtl'
      ? Math.abs(box.right - view.right) <= 3
      : Math.abs(box.left - view.left) <= 3;
  });
}

async function scrollOffset(group: Locator) {
  return group.evaluate(track => Math.abs(track.scrollLeft));
}

for (const direction of ['ltr', 'rtl'] as const) {
  test(`a control wider than its box scrolls inside its track, each segment at full width, on a ${direction} page`, async ({
    page,
  }) => {
    const layout = await readLayout(await openStory(page, direction));
    expect(layout).toEqual({
      scrolls: true,
      overflowX: 'auto',
      minWidth: expect.any(Number),
      cutLabels: 0,
      inTrack: true,
    });
    expect(layout.minWidth).toBeGreaterThanOrEqual(24);
  });

  test(`the keys bring the focused segment into view on a ${direction} page`, async ({
    page,
  }) => {
    const group = await openStory(page, direction);
    await group.getByRole('radio', {checked: true}).focus();
    await page.keyboard.press('End');
    await expect.poll(async () => focusedInView(page)).toBe(true);
    await page.keyboard.press('Home');
    await expect.poll(async () => focusedInView(page)).toBe(true);
  });
}

test('a fill control wider than its box scrolls with every label whole', async ({
  page,
}) => {
  const layout = await readLayout(
    await openStory(page, 'ltr', 'min-target-fill-64'),
  );
  expect(layout.scrolls).toBe(true);
  expect(layout.cutLabels).toBe(0);
  expect(layout.minWidth).toBeGreaterThan(24);
});

test('icon-only segments keep their size and do not scroll', async ({page}) => {
  const group = await openStory(page, 'ltr', 'min-target-icons-48');
  const read = await group.evaluate(track => ({
    overflowX: getComputedStyle(track).overflowX,
    shown: Array.from(
      track.querySelectorAll<HTMLElement>('[role="radio"]'),
    ).every(segment => segment.offsetWidth >= 24),
  }));
  expect(read).toEqual({overflowX: 'visible', shown: true});
});

test('a finger swipe scrolls the track and selects nothing', async ({
  page,
  browserName,
}) => {
  test.skip(browserName !== 'chromium', 'touch input needs CDP');
  const group = await openStory(page, 'ltr');
  const before = await scrollOffset(group);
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
    .poll(async () => scrollOffset(group))
    .toBeGreaterThan(before + 10);
  await expect(
    group.getByRole('radio', {name: 'Daily summary'}),
  ).toHaveAttribute('aria-checked', 'true');
});

test('a trackpad scroll moves the track and selects nothing', async ({
  page,
}) => {
  const group = await openStory(page, 'ltr');
  const box = await group.boundingBox();
  if (box == null) {
    throw new Error('The control has no box.');
  }
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  const before = await scrollOffset(group);
  await page.mouse.wheel(80, 0);
  await expect
    .poll(async () => scrollOffset(group))
    .toBeGreaterThan(before + 10);
  await expect(
    group.getByRole('radio', {name: 'Daily summary'}),
  ).toHaveAttribute('aria-checked', 'true');
});

test('a mouse press dragged off a scrolling track selects nothing', async ({
  page,
}) => {
  const group = await openStory(page, 'ltr');
  // Show Weekly, so Monthly lies hidden past the track's end.
  const weekly = group.getByRole('radio', {name: 'Weekly summary'});
  await group.evaluate(track => {
    const segment = track.querySelectorAll<HTMLElement>('[role="radio"]')[1];
    track.scrollLeft = segment.offsetLeft;
  });
  const box = await weekly.boundingBox();
  const trackBox = await group.boundingBox();
  if (box == null || trackBox == null) {
    throw new Error('The control has no box.');
  }
  const y = box.y + box.height / 2;
  await page.mouse.move(Math.max(box.x + 8, trackBox.x + 8), y);
  await page.mouse.down();
  await page.mouse.move(trackBox.x + trackBox.width + 300, y, {steps: 8});
  await page.mouse.up();
  await expect(
    group.getByRole('radio', {name: 'Daily summary'}),
  ).toHaveAttribute('aria-checked', 'true');
  await expect(
    group.getByRole('radio', {name: 'Monthly summary'}),
  ).toHaveAttribute('aria-checked', 'false');
});
