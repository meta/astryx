// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file SelectableCardReadOnlyNested.a11y.chromium.spec.ts
 * @input The built "Read-only controls inside" SelectableCard story
 * @output Real-pointer and real-keyboard evidence in Chromium that a press on
 *   a read-only checkbox or text field inside a card does not select the card
 * @position Browser proof of SelectableCard FR9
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

test('a press on a read-only checkbox or text field leaves the card unselected', async ({
  page,
}) => {
  await page.goto(
    `${storybook.origin}/iframe.html?id=core-selectablecard--read-only-nested-controls&viewMode=story`,
    {waitUntil: 'load'},
  );
  const card = page.getByRole('checkbox', {name: 'Workspace'});
  await card.waitFor({state: 'attached'});
  const pinned = page.getByRole('checkbox', {name: 'Pinned'});
  const presses: [string, () => Promise<void>][] = [
    ['click on the read-only checkbox', async () => pinned.click()],
    ['Space on the read-only checkbox', async () => pinned.press('Space')],
    [
      'click on the read-only text field',
      async () => page.getByRole('textbox', {name: 'Plan code'}).click(),
    ],
  ];
  for (const [name, press] of presses) {
    await press();
    await expect(card, name).not.toBeChecked();
  }
  await expect(pinned).toBeChecked();
});
