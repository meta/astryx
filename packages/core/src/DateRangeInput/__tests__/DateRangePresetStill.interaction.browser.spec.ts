// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file DateRangePresetStill.interaction.browser.spec.ts
 * @input The built DateRangeInput story with presets and a value, in the
 *   Neutral theme
 * @output Real-browser evidence that a preset chip's cues move nothing: on a
 *   touch phone no hover cue shows and every chip keeps its box and its
 *   label's box after another chip is selected; with a mouse on a desktop page
 *   the hover cue shows and nothing moves. A control case injects a bolder
 *   label weight and shows the same reading catches it.
 * @position Browser proof of the Neutral theme's `date-range-input-preset`
 *   cues; jsdom has no layout
 */

import {expect, test, type Page} from '@astryxdesign/a11y-spec/playwright';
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

test.use({viewport: {width: 1280, height: 900}});

const PRESETS = {name: /preset/i};

async function openPresets(page: Page) {
  await page.goto(
    `${storybook.origin}/iframe.html?id=core-daterangeinput--with-presets-and-value&viewMode=story&globals=astryxTheme:neutral`,
  );
  const trigger = page.locator('#storybook-root [aria-haspopup]').first();
  await trigger.waitFor();
  await trigger.click();
  const presets = page.getByRole('group', PRESETS);
  await presets.waitFor();
  return presets;
}

/**
 * Waits until the page's fonts have loaded and every finite animation and
 * transition on the page has finished, such as the popover's entrance and a
 * chip's hover cue, then for one more frame.
 */
async function settle(page: Page) {
  await page.evaluate(async () => {
    await document.fonts.ready;
    const finite = document
      .getAnimations()
      .filter(
        animation =>
          animation.effect?.getComputedTiming().iterations !== Infinity,
      );
    await Promise.all(
      finite.map(async animation => {
        await animation.finished.catch(() => {});
      }),
    );
    await new Promise(resolve =>
      requestAnimationFrame(() => requestAnimationFrame(resolve)),
    );
  });
}

/** Each chip's box and its label's box, in reading order, once settled. */
async function readChips(page: Page) {
  await settle(page);
  return page
    .getByRole('group', PRESETS)
    .getByRole('button')
    .evaluateAll(chips =>
      chips.map(chip => {
        const box = chip.getBoundingClientRect();
        const range = document.createRange();
        range.selectNodeContents(chip);
        const label = range.getBoundingClientRect();
        return {
          name: (chip.textContent ?? '').trim(),
          left: box.left,
          top: box.top,
          width: box.width,
          height: box.height,
          labelLeft: label.left,
          labelWidth: label.width,
        };
      }),
    );
}

/** The chip's painted hover cue: its computed text shadow. */
async function hoverCue(page: Page, name: string) {
  return page
    .getByRole('group', PRESETS)
    .getByRole('button', {name})
    .evaluate(chip => getComputedStyle(chip).textShadow);
}

// The project emulates a touch phone, where the primary input cannot hover.
test('on a touch phone a preset chip shows no hover cue and moves nothing when selected (Neutral)', async ({
  page,
}) => {
  const presets = await openPresets(page);
  expect(await page.evaluate(() => matchMedia('(hover: hover)').matches)).toBe(
    false,
  );
  await page.mouse.move(0, 0);
  const chip = presets.getByRole('button', {name: 'Last 3 days'});
  await expect(chip).not.toHaveAttribute('aria-current', 'true');
  const atRest = await readChips(page);
  expect(atRest.length).toBeGreaterThan(2);
  const restingCue = await hoverCue(page, 'Last 3 days');

  // A pointer over the chip paints no theme hover style here.
  await chip.hover();
  await settle(page);
  expect(await hoverCue(page, 'Last 3 days')).toBe(restingCue);
  expect(await readChips(page)).toEqual(atRest);

  await chip.click();
  // A choice may close the sheet; open it again to read the chips.
  if (!(await presets.isVisible())) {
    await openPresets(page);
  }
  await page.mouse.move(0, 0);
  await expect(
    page.getByRole('group', PRESETS).getByRole('button', {name: 'Last 3 days'}),
  ).toHaveAttribute('aria-current', 'true');
  expect(await readChips(page)).toEqual(atRest);
});

test.describe('with a mouse on a desktop page', () => {
  test.use({hasTouch: false, isMobile: false});

  test('a hovered preset chip shows its cue and moves nothing (Neutral)', async ({
    page,
  }) => {
    const presets = await openPresets(page);
    expect(
      await page.evaluate(() => matchMedia('(hover: hover)').matches),
    ).toBe(true);
    await page.mouse.move(0, 0);
    const atRest = await readChips(page);
    expect(atRest.length).toBeGreaterThan(2);
    const restingCue = await hoverCue(page, 'Last 3 days');

    await presets.getByRole('button', {name: 'Last 3 days'}).hover();
    await settle(page);
    // The cue is painted, so the reading below sees a real hover.
    expect(await hoverCue(page, 'Last 3 days')).not.toBe(restingCue);
    expect(await readChips(page)).toEqual(atRest);
  });
});

// Not product behavior: this case proves the reading above can fail. It makes
// a hovered chip's label bolder, the cue the Neutral theme avoids, and expects
// the same reading to see the chips or their labels move.
test('control, not product behavior: a bolder hovered label is caught by the same reading', async ({
  page,
}) => {
  const presets = await openPresets(page);
  await page.addStyleTag({
    content:
      '[role="group"][aria-label] > button:hover { font-weight: 800 !important; }',
  });
  await page.mouse.move(0, 0);
  const atRest = await readChips(page);
  await presets.getByRole('button', {name: 'Last 3 days'}).hover();
  const hovered = await readChips(page);
  const index = atRest.findIndex(chip => chip.name === 'Last 3 days');
  expect(index).toBeGreaterThanOrEqual(0);
  const restChip = atRest[index];
  const hoverChip = hovered[index];
  // The hovered chip grows: its box or its label is wider.
  expect(
    hoverChip.width !== restChip.width ||
      hoverChip.labelWidth !== restChip.labelWidth,
  ).toBe(true);
  // A later chip in the same row moves along.
  const later = index + 1;
  expect(atRest[later].top).toBe(restChip.top);
  expect(hovered[later].left).not.toBe(atRest[later].left);
});
