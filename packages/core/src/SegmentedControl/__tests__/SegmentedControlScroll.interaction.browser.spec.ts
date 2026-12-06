// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file SegmentedControlScroll.interaction.browser.spec.ts
 * @input SegmentedControl's "Minimum target in a narrow container" story, on
 *   a left-to-right and a right-to-left page, with keyboard, mouse, trackpad
 *   and finger input
 * @output Proves that segments wider than the control's box scroll inside
 *   its track at full width, in the hug and the fill layout; that icon-only
 *   segments keep their size and scroll too; that the keys bring the
 *   focused segment into view; that a finger swipe and a trackpad scroll the
 *   track and select nothing, and a swipe after a tap scrolls on from where
 *   the track is, and a blur-cancelled mouse press still reveals its segment;
 *   and that a mouse press dragged off a scrolling
 *   track's edge selects the segment shown there, never a hidden one
 * @position Interaction proof for component:SegmentedControl FR16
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
  // Presses aim at the boxes the page shows, wherever the story lays the
  // control out.
  await group.scrollIntoViewIfNeeded();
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
      // The segments, gaps and padding fit the track's scroll range, so no
      // segment hangs outside the track in either direction.
      inTrack: (() => {
        const boxes = segments.map(segment => segment.getBoundingClientRect());
        const span =
          Math.max(...boxes.map(box => box.right)) -
          Math.min(...boxes.map(box => box.left));
        const style = getComputedStyle(track);
        const padding =
          parseFloat(style.paddingLeft) + parseFloat(style.paddingRight);
        return span + padding <= track.scrollWidth + 1;
      })(),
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
    // The track keeps its inline padding clear when it reveals a segment.
    const style = getComputedStyle(track);
    const outer = track.getBoundingClientRect();
    const start = outer.left + parseFloat(style.paddingLeft);
    const end = outer.right - parseFloat(style.paddingRight);
    const box = segment.getBoundingClientRect();
    if (box.width <= end - start) {
      return box.left >= start - 0.5 && box.right <= end + 0.5;
    }
    return style.direction === 'rtl'
      ? Math.abs(box.right - end) <= 1
      : Math.abs(box.left - start) <= 1;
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

// FR16 reveals a segment that takes focus or a press. A value the app sets
// is neither, so the track stays where it is.
test('a value the app sets scrolls the track nowhere', async ({page}) => {
  const group = await openStory(page, 'ltr', 'min-target-app-64');
  const before = await scrollOffset(group);
  await page
    .getByTestId('min-target-app-64')
    .getByRole('button', {name: 'Show monthly'})
    .click();
  await expect(
    group.getByRole('radio', {name: 'Monthly summary'}),
  ).toBeChecked();
  expect(await scrollOffset(group)).toBe(before);
});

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

test('icon-only segments keep their size and scroll inside the track', async ({
  page,
}) => {
  const group = await openStory(page, 'ltr', 'min-target-icons-48');
  const box = await page.getByTestId('min-target-icons-48').boundingBox();
  if (box == null) {
    throw new Error('The control has no container.');
  }
  const read = await group.evaluate(track => ({
    scrolls: track.scrollWidth > track.clientWidth + 1,
    overflowX: getComputedStyle(track).overflowX,
    width: track.getBoundingClientRect().width,
    sized: Array.from(
      track.querySelectorAll<HTMLElement>('[role="radio"]'),
    ).every(segment => segment.offsetWidth >= 24),
  }));
  expect(read).toEqual({
    scrolls: true,
    overflowX: 'auto',
    width: expect.any(Number),
    sized: true,
  });
  // The control stays inside its container.
  expect(read.width).toBeLessThanOrEqual(box.width + 0.5);
  // Every icon is reachable: End brings the last one into view.
  await group.getByRole('radio', {checked: true}).focus();
  await page.keyboard.press('End');
  await expect.poll(async () => focusedInView(page)).toBe(true);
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

test('a swipe after a tap scrolls on from where the track is, every time', async ({
  page,
  browserName,
}) => {
  test.skip(browserName !== 'chromium', 'touch input needs CDP');
  const group = await openStory(page, 'ltr');
  const box = await group.boundingBox();
  if (box == null) {
    throw new Error('The control has no box.');
  }
  const y = box.y + box.height / 2;
  const cdp = await page.context().newCDPSession(page);
  const touch = async (
    type: 'touchStart' | 'touchMove' | 'touchEnd' | 'touchCancel',
    x?: number,
  ) =>
    cdp.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: x == null ? [] : [{x, y}],
    });
  const swipe = async () => {
    const from = box.x + box.width - 8;
    await touch('touchStart', from);
    for (let i = 1; i <= 8; i++) {
      await touch('touchMove', from - 5 * i);
      await page.waitForTimeout(16);
    }
    await touch('touchEnd');
    await page.waitForTimeout(300);
    return scrollOffset(group);
  };
  // A tap focuses and selects the segment under it.
  await touch('touchStart', box.x + 12);
  await touch('touchEnd');
  await page.waitForTimeout(300);
  const tapped = await scrollOffset(group);
  const first = await swipe();
  expect(first).toBeGreaterThan(tapped + 10);
  // The next swipe starts where the first left the track: no jump back to
  // the focused segment.
  const second = await swipe();
  expect(second).toBeGreaterThan(first + 10);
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

test('a mouse press on a cut-off segment that a window blur cancels still brings it into view', async ({
  page,
}) => {
  const group = await openStory(page, 'ltr');
  const monthly = group.getByRole('radio', {name: 'Monthly summary'});
  // Only a sliver of Monthly shows at the track's end.
  await group.evaluate(track => {
    const segment = track.querySelectorAll<HTMLElement>('[role="radio"]')[2];
    track.scrollLeft = segment.offsetLeft - track.clientWidth + 10;
  });
  const trackBox = await group.boundingBox();
  if (trackBox == null) {
    throw new Error('The control has no box.');
  }
  const x = trackBox.x + trackBox.width - 6;
  const y = trackBox.y + trackBox.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await expect(monthly).toBeFocused();
  await page.evaluate(() => window.dispatchEvent(new Event('blur')));
  await page.mouse.up();
  await expect.poll(async () => focusedInView(page)).toBe(true);
});

test('a mouse drag that commits another segment of a scrolling track moves focus to it, in view', async ({
  page,
}) => {
  const group = await openStory(page, 'ltr');
  const weekly = group.getByRole('radio', {name: 'Weekly summary'});
  // Daily shows a sliver at the start; Weekly fills the rest of the track.
  await group.evaluate(track => {
    const segments = track.querySelectorAll<HTMLElement>('[role="radio"]');
    track.scrollLeft = segments[0].offsetWidth - 12;
  });
  const trackBox = await group.boundingBox();
  if (trackBox == null) {
    throw new Error('The control has no box.');
  }
  const y = trackBox.y + trackBox.height / 2;
  await page.mouse.move(trackBox.x + 6, y);
  await page.mouse.down();
  await expect(group.getByRole('radio', {name: 'Daily summary'})).toBeFocused();
  await page.mouse.move(trackBox.x + trackBox.width - 6, y, {steps: 8});
  await page.mouse.up();
  await expect(weekly).toHaveAttribute('aria-checked', 'true');
  // Weekly's reveal scrolls Daily out of view, so focus goes with the commit.
  await expect(weekly).toBeFocused();
  await expect.poll(async () => focusedInView(page)).toBe(true);
});

test('a lift on a disabled segment brings the pressed segment into view', async ({
  page,
}) => {
  const group = await openStory(page, 'ltr', 'min-target-week-disabled-64');
  const monthly = group.getByRole('radio', {name: 'Monthly summary'});
  // Only a sliver of Monthly shows at the track's end, past disabled Weekly.
  await group.evaluate(track => {
    const segment = track.querySelectorAll<HTMLElement>('[role="radio"]')[2];
    track.scrollLeft = segment.offsetLeft - track.clientWidth + 10;
  });
  const trackBox = await group.boundingBox();
  const weekly = await group
    .getByRole('radio', {name: 'Weekly summary'})
    .boundingBox();
  if (trackBox == null || weekly == null) {
    throw new Error('The control has no box.');
  }
  const y = trackBox.y + trackBox.height / 2;
  await page.mouse.move(trackBox.x + trackBox.width - 6, y);
  await page.mouse.down();
  await expect(monthly).toBeFocused();
  await page.mouse.move(
    Math.max(weekly.x + weekly.width / 2, trackBox.x + 8),
    y,
    {steps: 8},
  );
  await page.mouse.up();
  await expect(monthly).toHaveAttribute('aria-checked', 'false');
  await expect.poll(async () => focusedInView(page)).toBe(true);
});

test('in a disabled control, a held press scrolls nothing until its release', async ({
  page,
}) => {
  const group = await openStory(page, 'ltr', 'min-target-disabled-64');
  const daily = group.getByRole('radio', {name: 'Daily summary'});
  // Focus Daily, then leave only a sliver of it at the track's start.
  await daily.focus();
  await group.evaluate(track => {
    const segment = track.querySelectorAll<HTMLElement>('[role="radio"]')[0];
    track.scrollLeft = segment.offsetWidth - 12;
  });
  const before = await scrollOffset(group);
  const trackBox = await group.boundingBox();
  if (trackBox == null) {
    throw new Error('The control has no box.');
  }
  await page.mouse.move(trackBox.x + 6, trackBox.y + trackBox.height / 2);
  await page.mouse.down();
  // Two frames: a reveal at the press would have scrolled by now.
  await page.evaluate(
    async () =>
      new Promise(resolve =>
        requestAnimationFrame(() => requestAnimationFrame(resolve)),
      ),
  );
  expect(await scrollOffset(group)).toBe(before);
  await page.mouse.up();
  await expect(daily).toBeFocused();
  await expect.poll(async () => focusedInView(page)).toBe(true);
});

test('in a disabled control, each finger swipe scrolls on, with no jump back to the focused segment', async ({
  page,
  browserName,
}) => {
  test.skip(browserName !== 'chromium', 'touch input needs CDP');
  const group = await openStory(page, 'ltr', 'min-target-disabled-64');
  await group.getByRole('radio', {name: 'Daily summary'}).focus();
  const box = await group.boundingBox();
  if (box == null) {
    throw new Error('The control has no box.');
  }
  const y = box.y + box.height / 2;
  const cdp = await page.context().newCDPSession(page);
  const touch = async (
    type: 'touchStart' | 'touchMove' | 'touchEnd' | 'touchCancel',
    x?: number,
  ) =>
    cdp.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: x == null ? [] : [{x, y}],
    });
  const swipe = async () => {
    const from = box.x + box.width - 8;
    await touch('touchStart', from);
    for (let i = 1; i <= 8; i++) {
      await touch('touchMove', from - 5 * i);
      await page.waitForTimeout(16);
    }
    await touch('touchEnd');
    await page.waitForTimeout(300);
    return scrollOffset(group);
  };
  const first = await swipe();
  expect(first).toBeGreaterThan(10);
  const second = await swipe();
  expect(second).toBeGreaterThan(first + 10);
});

test('a context click on a cut-off segment brings it into view at the release', async ({
  page,
}) => {
  const group = await openStory(page, 'ltr');
  const monthly = group.getByRole('radio', {name: 'Monthly summary'});
  await group.evaluate(track => {
    const segment = track.querySelectorAll<HTMLElement>('[role="radio"]')[2];
    track.scrollLeft = segment.offsetLeft - track.clientWidth + 10;
  });
  const trackBox = await group.boundingBox();
  if (trackBox == null) {
    throw new Error('The control has no box.');
  }
  await page.mouse.move(
    trackBox.x + trackBox.width - 6,
    trackBox.y + trackBox.height / 2,
  );
  await page.mouse.down({button: 'right'});
  await page.mouse.up({button: 'right'});
  await expect(monthly).toBeFocused();
  await expect.poll(async () => focusedInView(page)).toBe(true);
});

test('a macOS Control-click on a cut-off segment brings it into view at the release', async ({
  page,
}) => {
  // The page reports macOS, where a Control-click is the context click: it
  // fires no click, so nothing selects the segment and reveals it that way.
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'platform', {get: () => 'MacIntel'});
    Object.defineProperty(navigator, 'userAgentData', {
      get: () => ({platform: 'macOS'}),
    });
    document.addEventListener(
      'click',
      event => {
        if (event.ctrlKey) {
          event.preventDefault();
          event.stopImmediatePropagation();
        }
      },
      true,
    );
  });
  const group = await openStory(page, 'ltr');
  const monthly = group.getByRole('radio', {name: 'Monthly summary'});
  await group.evaluate(track => {
    const segment = track.querySelectorAll<HTMLElement>('[role="radio"]')[2];
    track.scrollLeft = segment.offsetLeft - track.clientWidth + 10;
  });
  const trackBox = await group.boundingBox();
  if (trackBox == null) {
    throw new Error('The control has no box.');
  }
  await page.mouse.move(
    trackBox.x + trackBox.width - 6,
    trackBox.y + trackBox.height / 2,
  );
  await page.keyboard.down('Control');
  await page.mouse.down();
  await page.mouse.up();
  await page.keyboard.up('Control');
  await expect(monthly).toBeFocused();
  await expect(monthly).toHaveAttribute('aria-checked', 'false');
  await expect.poll(async () => focusedInView(page)).toBe(true);
});

test('a mouse press dragged past a scrolling track’s edge selects the shown segment there, never the hidden one', async ({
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
  const hidden = await group
    .getByRole('radio', {name: 'Monthly summary'})
    .boundingBox();
  if (box == null || trackBox == null || hidden == null) {
    throw new Error('The control has no box.');
  }
  const y = box.y + box.height / 2;
  await page.mouse.move(Math.max(box.x + 8, trackBox.x + 8), y);
  await page.mouse.down();
  // The lift lands where the hidden Monthly segment lies, off the track.
  await page.mouse.move(hidden.x + hidden.width / 2, y, {steps: 8});
  await page.mouse.up();
  await expect(weekly).toHaveAttribute('aria-checked', 'true');
  await expect(
    group.getByRole('radio', {name: 'Monthly summary'}),
  ).toHaveAttribute('aria-checked', 'false');
});
