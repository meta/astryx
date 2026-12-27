// Copyright (c) Meta Platforms, Inc. and affiliates.
// @pr-a11y scope ^(packages/core/src/Tokenizer/Tokenizer\.tsx|packages/core/src/Field/inputDisabledFocus\.ts|apps/storybook/stories/Tokenizer\.stories)

/**
 * @file TokenizerSheetDisabledFocus.a11y.chromium.spec.ts
 * @input The `Core/Tokenizer` bottom-sheet states story (its first field is
 *   disabled)
 * @output Real-browser evidence that a keyboard-focused disabled Tokenizer in
 *   its sheet presentation shows a focus indicator, in normal and forced
 *   colors, and keeps its disabled border at rest under forced colors
 * @position Browser lane for `spec:AST-085` FR6 on the Tokenizer sheet field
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

test.afterAll(async () => storybook?.close());

const STORY = 'core-tokenizer--sheet-presentation-states';

type Ring = {border: string; shadow: string};

/** The first disabled sheet field's trigger button. */
const trigger = (page: Page) =>
  page
    .locator('#storybook-root .astryx-tokenizer > button[aria-disabled="true"]')
    .first();

/** The border color and box shadow of the sheet field's box. */
async function fieldRing(page: Page): Promise<Ring> {
  return trigger(page).evaluate(el => {
    const style = getComputedStyle(el.parentElement as HTMLElement);
    return {border: style.borderTopColor, shadow: style.boxShadow};
  });
}

async function openAndFocus(page: Page): Promise<{atRest: Ring}> {
  await page.goto(`${storybook.origin}/iframe.html?id=${STORY}&viewMode=story`);
  await expect(trigger(page)).toBeVisible();
  const atRest = await fieldRing(page);
  for (let i = 0; i < 6; i++) {
    await page.keyboard.press('Tab');
    if (await trigger(page).evaluate(el => el === document.activeElement)) {
      break;
    }
  }
  await expect(trigger(page)).toBeFocused();
  return {atRest};
}

test('a keyboard-focused disabled sheet field shows the focus ring', async ({
  page,
}) => {
  await page.emulateMedia({reducedMotion: 'reduce'});
  const {atRest} = await openAndFocus(page);
  const focused = await fieldRing(page);
  expect(focused.border).not.toBe(atRest.border);
  expect(focused.shadow).not.toBe('none');
});

test('under forced colors, the disabled sheet field is GrayText at rest and changes on keyboard focus', async ({
  page,
}) => {
  await page.emulateMedia({forcedColors: 'active', reducedMotion: 'reduce'});
  const {atRest} = await openAndFocus(page);
  const grayText = await page.evaluate(() => {
    const probe = document.createElement('span');
    probe.style.color = 'GrayText';
    document.body.append(probe);
    const color = getComputedStyle(probe).color;
    probe.remove();
    return color;
  });
  expect(atRest.border).toBe(grayText);
  expect((await fieldRing(page)).border).not.toBe(atRest.border);
});
