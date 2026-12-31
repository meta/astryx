// Copyright (c) Meta Platforms, Inc. and affiliates.
// @pr-a11y scope ^(packages/core/src/RadioList/|apps/storybook/stories/RadioGroupA11y\.stories)

/**
 * @file RadioListDisabledArrow.a11y.chromium.spec.ts
 * @input Storybook story a11y-radio-group-pattern--radio-list-option-disabled:
 *   a RadioList whose "Express" option is disabled on its own
 * @output Proof that an arrow key moves focus onto an individually disabled
 *   radio and does not check it
 * @position Real-browser keyboard check; jsdom has no native arrow movement
 *   between radios.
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

test.afterAll(async () => {
  await storybook?.close();
});

test('an individually disabled radio stays arrow-reachable without selecting', async ({
  page,
}) => {
  await page.goto(
    `${storybook.origin}/iframe.html?id=a11y-radio-group-pattern--radio-list-option-disabled&viewMode=story`,
    {waitUntil: 'load'},
  );
  const root = page.locator('#storybook-root');
  const standard = root.getByRole('radio', {name: 'Standard'});
  const express = root.getByRole('radio', {name: 'Express'});
  await expect(express).toBeVisible();
  await standard.focus();
  await page.keyboard.press('ArrowDown');

  await expect(express).toBeFocused();
  await expect(express).not.toBeChecked();
});
