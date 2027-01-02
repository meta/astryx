// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file SegmentedControlScrollReveal.interaction.browser.spec.ts
 * @input SegmentedControl's "Overflow: scroll" story on a left-to-right and a
 *   right-to-left page, real mouse clicks and arrow keys
 * @output Proves a revealed selected segment shows whole inside the track,
 *   that the first and last segments take the track to that end, after
 *   opening, a click and keyboard focus, and that a reveal scrolls no ancestor
 * @position Interaction proof for SegmentedControl's scrolling track
 *   (SegmentedControl.tsx, revealInScrollport)
 */

import {expect, test, type Page} from '@astryxdesign/a11y-spec/playwright';
import {withStorybook} from '@astryxdesign/interaction-harness';

const storybook = withStorybook(test);

const ROWS = ['scroll-first', 'scroll-last', 'scroll-middle', 'scroll-fill'];

/**
 * Where the selected segment sits in the track's visible box, inside its
 * padding, and whether the track is at either end.
 */
async function readSelected(page: Page, row: string) {
  return page
    .locator(`[data-testid="${row}"] [role="radiogroup"]`)
    .evaluate(track => {
      const style = getComputedStyle(track);
      const inset = parseFloat(style.paddingLeft);
      const max = track.scrollWidth - track.clientWidth;
      const fromStart = Math.abs(track.scrollLeft);
      const segments = [...track.querySelectorAll('[role="radio"]')];
      const selected = track.querySelector('[aria-checked="true"]');
      const index = selected == null ? -1 : segments.indexOf(selected);
      const box = track.getBoundingClientRect();
      const s = selected?.getBoundingClientRect();
      return {
        index,
        count: segments.length,
        // Scroll offsets round to whole pixels, and an end can stop 1 px
        // short; the layout does not round.
        atStart: fromStart < 2.5,
        atEnd: max - fromStart < 2.5,
        clear:
          s != null &&
          s.left >= box.left + inset - 1.5 &&
          s.right <= box.right - inset + 1.5,
      };
    });
}

async function expectRevealed(page: Page, row: string) {
  const state = await readSelected(page, row);
  expect(state.clear, `${row}: selected segment shows whole`).toBe(true);
  if (state.index === 0) {
    expect(state.atStart, `${row}: first segment at the start`).toBe(true);
  }
  if (state.index === state.count - 1) {
    expect(state.atEnd, `${row}: last segment at the end`).toBe(true);
  }
}

test('opening a scrolling control below the fold leaves the page where it is', async ({
  page,
}) => {
  await page.setViewportSize({width: 390, height: 120});
  await page.goto(
    `${storybook()}/iframe.html?id=core-segmentedcontrol--overflow-scroll&viewMode=story`,
  );
  await expect(page.locator('[role="radiogroup"]').first()).toBeVisible();
  await page.evaluate(async () => document.fonts.ready);
  // The last row opens below the fold. Its track reveals its selected
  // segment, and no ancestor scrolls.
  const last = ROWS[ROWS.length - 1];
  const isBelowFold = await page
    .locator(`[data-testid="${last}"]`)
    .evaluate(row => row.getBoundingClientRect().top > window.innerHeight);
  expect(isBelowFold).toBe(true);
  await expect
    .poll(async () => (await readSelected(page, last)).clear)
    .toBe(true);
  expect(await page.evaluate(() => [window.scrollX, window.scrollY])).toEqual([
    0, 0,
  ]);
});

for (const direction of ['ltr', 'rtl'] as const) {
  test(`a revealed segment shows whole, ${direction}`, async ({page}) => {
    await page.setViewportSize({width: 390, height: 600});
    await page.goto(
      `${storybook()}/iframe.html?id=core-segmentedcontrol--overflow-scroll&viewMode=story&globals=direction:${direction}`,
    );
    await expect(page.locator('[role="radiogroup"]').first()).toBeVisible();
    await page.evaluate(async () => document.fonts.ready);

    for (const row of ROWS) {
      const track = page.locator(`[data-testid="${row}"] [role="radiogroup"]`);
      // Opening.
      await expect
        .poll(async () => (await readSelected(page, row)).clear)
        .toBe(true);
      await expectRevealed(page, row);

      // A click on each segment the track shows, a clipped one included.
      const count = await track.locator('[role="radio"]').count();
      for (let i = 0; i < count; i++) {
        const segment = track.locator('[role="radio"]').nth(i);
        const box = await segment.boundingBox();
        const trackBox = await track.boundingBox();
        if (box == null || trackBox == null) {
          continue;
        }
        // Click the part of the segment the track shows. A segment scrolled
        // fully out of view is reached by the keyboard below.
        const shownLeft = Math.max(box.x, trackBox.x + 4);
        const shownRight = Math.min(
          box.x + box.width,
          trackBox.x + trackBox.width - 4,
        );
        if (shownRight - shownLeft < 8) {
          continue;
        }
        const x = (shownLeft + shownRight) / 2;
        await page.mouse.click(x, box.y + box.height / 2);
        await expect
          .poll(async () => (await readSelected(page, row)).index)
          .toBe(i);
        await expect
          .poll(async () => (await readSelected(page, row)).clear)
          .toBe(true);
        await expectRevealed(page, row);
      }

      // The keyboard, from the last segment back to the first.
      await page.keyboard.press('End');
      await expect
        .poll(async () => (await readSelected(page, row)).index)
        .toBe(count - 1);
      await expect
        .poll(async () => (await readSelected(page, row)).clear)
        .toBe(true);
      await expectRevealed(page, row);
      for (let i = count - 1; i > 0; i--) {
        await page.keyboard.press(
          direction === 'rtl' ? 'ArrowRight' : 'ArrowLeft',
        );
        await expect
          .poll(async () => (await readSelected(page, row)).index)
          .toBe(i - 1);
        // The reveal runs at the commit that shows the selection.
        await expect
          .poll(async () => (await readSelected(page, row)).clear)
          .toBe(true);
        await expectRevealed(page, row);
      }
    }
  });
}

test('a mouse press on a scrolling control is tracked: Escape takes it back', async ({
  page,
}) => {
  await page.setViewportSize({width: 390, height: 600});
  await page.goto(
    `${storybook()}/iframe.html?id=core-segmentedcontrol--overflow-scroll&viewMode=story`,
  );
  await expect(page.locator('[role="radiogroup"]').first()).toBeVisible();
  await page.evaluate(async () => document.fonts.ready);
  const row = 'scroll-first';
  const track = page.locator(`[data-testid="${row}"] [role="radiogroup"]`);
  const before = (await readSelected(page, row)).index;
  const box = await track.locator('[role="radio"]').nth(1).boundingBox();
  if (box == null) {
    throw new Error('second segment has no box');
  }
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.keyboard.press('Escape');
  await page.mouse.up();
  expect((await readSelected(page, row)).index).toBe(before);
});

test('a mouse press that drifts from the selected segment highlights its target, and the lift selects it', async ({
  page,
}) => {
  await page.setViewportSize({width: 390, height: 600});
  await page.goto(
    `${storybook()}/iframe.html?id=core-segmentedcontrol--overflow-scroll&viewMode=story`,
  );
  await expect(page.locator('[role="radiogroup"]').first()).toBeVisible();
  await page.evaluate(async () => document.fonts.ready);
  const row = 'scroll-first';
  const track = page.locator(`[data-testid="${row}"] [role="radiogroup"]`);
  const segments = track.locator('[role="radio"]');
  const from = await segments.nth(0).boundingBox();
  const to = await segments.nth(1).boundingBox();
  if (from == null || to == null) {
    throw new Error('segments have no box');
  }
  const y = from.y + from.height / 2;
  await page.mouse.move(from.x + from.width / 2, y);
  await page.mouse.down();
  await page.mouse.move(to.x + to.width / 2, y, {steps: 8});
  await expect
    .poll(async () => segments.nth(1).getAttribute('data-astryx-press'))
    .toBe('on');
  await page.mouse.up();
  await expect.poll(async () => (await readSelected(page, row)).index).toBe(1);
});
