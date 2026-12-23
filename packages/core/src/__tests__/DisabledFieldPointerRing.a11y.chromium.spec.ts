// Copyright (c) Meta Platforms, Inc. and affiliates.
// @pr-a11y scope ^packages/core/src/(Field|privateAttributes|TextInput|TextArea|NumberInput|Typeahead|Tokenizer|DateInput|DateRangeInput|DateTimeInput|TimeInput)/

/**
 * @file DisabledFieldPointerRing.a11y.chromium.spec.ts
 * @input The built TextInput Disabled story in real Chromium, with a mouse
 *   press and the Tab key
 * @output A click that focuses a disabled field draws no focus ring; Tab
 *   draws it, also after a press on the field's padding that focused nothing
 * @position Real-browser check: jsdom computes no :focus-visible or :has().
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

const BOX = '#storybook-root [data-astryx-focus-owner~="field-box"]';
const INPUT = '#storybook-root input[aria-disabled="true"]';

async function open(page: Page): Promise<void> {
  await page.goto(
    `${storybook.origin}/iframe.html?id=core-textinput--disabled&viewMode=story`,
    {waitUntil: 'load'},
  );
  await page.locator(INPUT).first().waitFor();
}

/** The field box's ring paint: its border colour and box shadow. */
async function ring(page: Page): Promise<string> {
  return page
    .locator(BOX)
    .first()
    .evaluate(box => {
      const style = getComputedStyle(box);
      return `${style.borderTopColor} ${style.boxShadow}`;
    });
}

async function tabInto(page: Page): Promise<void> {
  for (let step = 0; step < 6; step++) {
    await page.keyboard.press('Tab');
    const isFocused = await page
      .locator(INPUT)
      .first()
      .evaluate(input => input === document.activeElement);
    if (isFocused) {
      return;
    }
  }
  throw new Error('Tab never reached the disabled field');
}

test('a click that focuses a disabled field draws no focus ring', async ({
  page,
}) => {
  await open(page);
  const rest = await ring(page);
  await page.locator(INPUT).first().click();
  await expect(page.locator(INPUT).first()).toBeFocused();
  expect(await ring(page)).toBe(rest);
});

test('Tab into a disabled field draws its focus ring', async ({page}) => {
  await open(page);
  const rest = await ring(page);
  await tabInto(page);
  expect(await ring(page)).not.toBe(rest);
});

test('Tab after a press on the field padding draws the focus ring', async ({
  page,
}) => {
  await open(page);
  const rest = await ring(page);
  const box = await page.locator(BOX).first().boundingBox();
  if (box == null) {
    throw new Error('The field box has no box');
  }
  // The box's own inline-end padding, clear of the input.
  await page.mouse.click(box.x + box.width - 2, box.y + box.height / 2);
  await page.mouse.click(1, 1);
  await tabInto(page);
  expect(await ring(page)).not.toBe(rest);
});
