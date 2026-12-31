// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file BottomSheetCallerTransition.interaction.browser.spec.ts
 * @input The built "Caller Transition Timing" BottomSheet story fixture and
 *   real touch input in Chromium and WebKit
 * @output A proof that a sheet keeps the transition timing its caller sets
 *   with longhands through a touch drag and its settle
 * @position An interaction proof beside
 *   BottomSheetDragRestyle.interaction.browser.spec.ts, on the same harness.
 */

import {expect, test} from '@astryxdesign/a11y-spec/playwright';
import {
  drag,
  openStory,
  touchDriver,
  waitForRest,
  withStorybook,
} from '@astryxdesign/interaction-harness';

const storybook = withStorybook(test);

test("a sheet keeps its caller's transition timing through a touch drag and its settle", async ({
  page,
}) => {
  await openStory(
    page,
    storybook(),
    'core-bottomsheet--caller-transition-timing',
  );
  const driver = await touchDriver(page);
  const trigger = page.getByRole('button', {name: 'Open nearby places'});
  const box = await trigger.boundingBox();
  if (box == null) {
    throw new Error('no trigger');
  }
  await driver.tap({x: box.x + box.width / 2, y: box.y + box.height / 2});
  const sheet = page
    .getByRole('dialog', {name: 'Nearby places'})
    .locator('.astryx-bottom-sheet')
    .first();
  await expect(sheet).toBeVisible();
  await waitForRest(sheet);
  // The longhands the caller set, as the sheet's own inline style holds them.
  const callerTiming = async () =>
    sheet.evaluate(element => {
      const {style} = element as HTMLElement;
      return {
        duration: style.transitionDuration,
        timingFunction: style.transitionTimingFunction,
      };
    });
  const expected = {duration: '410ms', timingFunction: 'linear'};
  expect(await callerTiming()).toEqual(expected);

  const rect = await sheet.boundingBox();
  if (rect == null) {
    throw new Error('no sheet');
  }
  const handle = {x: rect.x + rect.width / 2, y: rect.y + 12};
  // A Tall sheet with no snap points springs back from a short drag.
  await driver.play(
    drag(
      handle,
      {x: handle.x, y: handle.y + 120},
      {durationMs: 400, hz: 60, restMs: 150},
    ),
  );
  await waitForRest(sheet);

  expect(await callerTiming()).toEqual(expected);
});
