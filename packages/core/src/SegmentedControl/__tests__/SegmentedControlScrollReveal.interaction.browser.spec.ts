// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file SegmentedControlScrollReveal.interaction.browser.spec.ts
 * @input SegmentedControl's "Overflow: scroll" story on a left-to-right and a
 *   right-to-left page, real mouse clicks and arrow keys
 * @output Proves a revealed selected segment never sits under an edge fade,
 *   that the first and last segments take the track to that end, after
 *   opening, a click and keyboard focus, and that a reveal scrolls no ancestor
 * @position Interaction proof for SegmentedControl's scrolling track
 *   (SegmentedControl.tsx revealSegment)
 */

import {expect, test, type Page} from '@astryxdesign/a11y-spec/playwright';
import {withStorybook} from '@astryxdesign/interaction-harness';

const storybook = withStorybook(test);

const ROWS = ['scroll-first', 'scroll-last', 'scroll-middle', 'scroll-fill'];

/**
 * Where the selected segment sits against the track's edge fades. The fades
 * are read from the mask the browser applies: the first layer is the start
 * fade, which slides in as its position moves from -FADE (LTR) or 0 (RTL),
 * and the second is the end fade, which shows as its width shrinks from
 * 100% + FADE to 100%. FADE is the track's scroll padding minus its padding.
 */
async function readSelected(page: Page, row: string) {
  return page
    .locator(`[data-testid="${row}"] [role="radiogroup"]`)
    .evaluate(track => {
      const style = getComputedStyle(track);
      const fade =
        parseFloat(style.scrollPaddingLeft) - parseFloat(style.paddingLeft);
      const isRtl = style.direction === 'rtl';
      const px = (text: string) => {
        const match = /(-?[\d.]+)px/.exec(text);
        return match == null ? 0 : parseFloat(match[1]);
      };
      const [startPosition] = style.maskPosition.split(',');
      const [, endSize] = style.maskSize.split(/,(?![^(]*\))/);
      const x = px(startPosition.trim().split(/\s+/)[0]);
      const startFade = isRtl ? -x : fade + x;
      const endFade = fade - px(endSize ?? '');
      const max = track.scrollWidth - track.clientWidth;
      const fromStart = Math.abs(track.scrollLeft);
      const segments = [...track.querySelectorAll('[role="radio"]')];
      const selected = track.querySelector('[aria-checked="true"]');
      const index = selected == null ? -1 : segments.indexOf(selected);
      const box = track.getBoundingClientRect();
      const s = selected?.getBoundingClientRect();
      const left = box.left + (isRtl ? endFade : startFade);
      const right = box.right - (isRtl ? startFade : endFade);
      return {
        index,
        count: segments.length,
        // Scroll offsets round to whole pixels; the layout does not.
        atStart: fromStart < 1.5 && startFade < 1.5,
        atEnd: max - fromStart < 1.5 && endFade < 1.5,
        clear: s != null && s.left >= left - 0.5 && s.right <= right + 0.5,
      };
    });
}

async function expectRevealed(page: Page, row: string) {
  const state = await readSelected(page, row);
  expect(state.clear, `${row}: selected segment clear of the fades`).toBe(true);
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
  test(`a revealed segment is never under a fade, ${direction}`, async ({
    page,
  }) => {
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
      for (let i = count - 1; i > 0; i--) {
        await page.keyboard.press(
          direction === 'rtl' ? 'ArrowRight' : 'ArrowLeft',
        );
        await expect
          .poll(async () => (await readSelected(page, row)).index)
          .toBe(i - 1);
        await expectRevealed(page, row);
      }
    }
  });
}
