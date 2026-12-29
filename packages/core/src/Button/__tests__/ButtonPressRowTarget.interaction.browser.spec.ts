// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file ButtonPressRowTarget.interaction.browser.spec.ts
 * @input The built press feedback story of a Button whose `::after` covers
 *   its row, real touch and mouse input (Chromium CDP / WebKit's input
 *   command), and the interaction harness
 * @output Interaction proofs that a press leaves a caller's row-wide
 *   `::after` where the caller put it: a tap on the line under the Button
 *   activates it once, through the engine's own tap path (both engines). A
 *   held press there does too (Chromium, which also clicks from a raw touch
 *   sequence), and so does a mouse click (both engines)
 * @position Interaction evidence for privateAttributes/press.stylex.ts
 *   (`control`) as Button uses it
 */

import {expect, test, type Page} from '@astryxdesign/a11y-spec/playwright';
import {
  openStory,
  tap,
  touchDriver,
  withStorybook,
} from '@astryxdesign/interaction-harness';

const storybook = withStorybook(test);

const ROW_TARGET = 'core-press-feedback-touch--button-covering-its-row';
/** Long enough that the press is on before the lift. */
const HOLD_MS = 400;

interface Point {
  x: number;
  y: number;
}

async function openRow(page: Page) {
  const row = await findRow(page);
  return {...row, driver: await touchDriver(page)};
}

/** The row's Button, and two points on the row outside the Button's box. */
async function findRow(page: Page) {
  await openStory(page, storybook(), ROW_TARGET);
  const button = page.getByRole('button', {name: 'Open the conversation'});
  const line = page.getByText('Last message a minute ago', {exact: true});
  await expect(button).toBeVisible();
  const buttonBox = await button.boundingBox();
  const lineBox = await line.boundingBox();
  const rowBox = await button.evaluate(el => {
    const row = el.parentElement?.getBoundingClientRect();
    return row == null
      ? null
      : {x: row.x, y: row.y, width: row.width, height: row.height};
  });
  if (buttonBox == null || lineBox == null || rowBox == null) {
    throw new Error(
      `${ROW_TARGET}: the row, its Button or its line has no box`,
    );
  }
  // Two points on the row outside the Button's own box: the line under the
  // Button, and the row's far corner, inside its padding.
  const probes: Point[] = [
    {
      x: Math.round(lineBox.x + lineBox.width / 2),
      y: Math.round(lineBox.y + lineBox.height / 2),
    },
    {
      x: Math.round(rowBox.x + rowBox.width - 4),
      y: Math.round(rowBox.y + rowBox.height - 4),
    },
  ];
  for (const probe of probes) {
    const inside =
      probe.x >= buttonBox.x &&
      probe.x <= buttonBox.x + buttonBox.width &&
      probe.y >= buttonBox.y &&
      probe.y <= buttonBox.y + buttonBox.height;
    expect(inside, JSON.stringify({probe, buttonBox})).toBe(false);
  }
  return {button, probes};
}

const openedCount = (page: Page) => page.getByText(/^Opened: \d+$/);

test('a tap on the line under the Button activates the Button once', async ({
  page,
}) => {
  const {driver, button, probes} = await openRow(page);
  await expect(openedCount(page)).toHaveText('Opened: 0');
  await driver.tap(probes[0]);
  await expect
    .poll(async () => button.getAttribute('data-astryx-press'))
    .toBeNull();
  // Read once, after the press: a retried read could pass on its way to 2.
  expect(await openedCount(page).textContent()).toBe('Opened: 1');
});

test('a held press on the line under the Button, then the lift, activates the Button once', async ({
  page,
  browserName,
}) => {
  test.skip(
    browserName !== 'chromium',
    'WebKit synthesises a click only from its own tap path, not from a raw touch sequence',
  );
  const {driver, button, probes} = await openRow(page);
  await expect(openedCount(page)).toHaveText('Opened: 0');
  await driver.play(tap(probes[0], {holdMs: HOLD_MS}));
  await expect
    .poll(async () => button.getAttribute('data-astryx-press'))
    .toBeNull();
  expect(await openedCount(page).textContent()).toBe('Opened: 1');
});

test.describe('under a fine primary pointer', () => {
  test.use({isMobile: false, hasTouch: false});

  test('a click on the line under the Button activates the Button once', async ({
    page,
  }) => {
    const {probes} = await findRow(page);
    await expect(openedCount(page)).toHaveText('Opened: 0');
    await page.mouse.click(probes[0].x, probes[0].y);
    await expect(openedCount(page)).toHaveText('Opened: 1');
  });
});
