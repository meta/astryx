// Copyright (c) Meta Platforms, Inc. and affiliates.
// @pr-a11y scope ^(packages/core/src/(Selector|MultiSelector|BottomSheet)/|packages/core/src/hooks/useHighlightedOption|apps/storybook/stories/Selector\.stories)

/**
 * @file SelectorSheetOpeningOption.a11y.chromium.spec.ts
 * @input The Bottom Sheet Selected Last story on a 390x844 touch screen, its
 *   sheet frame's chunk held until the test releases it
 * @output Browser proof that a sheet which opens while its frame loads shows
 *   its selected option: the list scrolls the option into view when it mounts
 * @position Chromium contract for the opening option of an on-demand sheet
 */

import {expect, test} from '@astryxdesign/a11y-spec/playwright';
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
test.afterAll(async () => storybook?.close());

test.use({viewport: {width: 390, height: 844}, hasTouch: true, isMobile: true});

test('a sheet that opens while its frame loads scrolls its selected option into view', async ({
  page,
}) => {
  let release: () => void = () => {};
  const released = new Promise<void>(resolve => {
    release = resolve;
  });
  let requested = false;
  await page.route('**/SelectorBottomSheetFrame-*.js', async route => {
    requested = true;
    await released;
    await route.continue();
  });
  await page.goto(
    `${storybook.origin}/iframe.html?id=core-selector--bottom-sheet-selected-last&viewMode=story`,
  );
  const trigger = page.getByRole('combobox').first();
  await expect(trigger).toBeVisible();

  await trigger.tap();
  await expect.poll(() => requested).toBe(true);
  release();

  const listbox = page.getByRole('listbox');
  await expect(listbox).toBeVisible();
  const selected = listbox.getByRole('option', {name: '0.75x'});
  await expect(selected).toHaveAttribute('aria-selected', 'true');
  await expect(trigger).toHaveAttribute(
    'aria-activedescendant',
    (await selected.getAttribute('id')) ?? '',
  );
  // The option starts below the rows the sheet shows, so the list must scroll.
  await expect
    .poll(async () => listbox.evaluate(node => node.scrollTop))
    .toBeGreaterThan(0);
  await expect
    .poll(async () => {
      const list = await listbox.boundingBox();
      const option = await selected.boundingBox();
      if (list === null || option === null) {
        return false;
      }
      return (
        option.y >= list.y - 1 &&
        option.y + option.height <= list.y + list.height + 1
      );
    })
    .toBe(true);
});
