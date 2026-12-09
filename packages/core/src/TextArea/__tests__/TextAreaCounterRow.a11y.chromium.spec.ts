// Copyright (c) Meta Platforms, Inc. and affiliates.
// @pr-a11y scope ^(packages/core/src/TextArea/|apps/storybook/stories/TextArea)

/**
 * @file TextAreaCounterRow.a11y.chromium.spec.ts
 * @input The `Core/TextArea` MaxLengthLongValue story in a built Storybook, in
 *   Chromium at a phone width, at 100% and 200% root text size
 * @output Real-browser proof of component:TextArea FR7 for the counter: with
 *   a value longer than `rows`, scrolled to the top or to the end, the counter
 *   sits below the textarea's box, so no line of text runs under it
 * @position Runs in pr-a11y when TextArea or its stories change. jsdom does no
 *   layout, so only a browser shows where the counter paints.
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

test.use({viewport: {width: 412, height: 915}});

const STORY = 'core-textarea--max-length-long-value';

/** The textarea's box and the counter's box, after scrolling the textarea. */
async function boxes(page: Page, scrollTo: 'top' | 'end') {
  return page.evaluate(where => {
    const textarea = document.querySelector('textarea');
    const counter = document.querySelector('.astryx-text-area-counter');
    if (textarea == null || counter == null) {
      throw new Error('The story has no textarea or no counter');
    }
    textarea.scrollTop = where === 'top' ? 0 : textarea.scrollHeight;
    const area = textarea.getBoundingClientRect();
    const count = counter.getBoundingClientRect();
    return {
      overflows: textarea.scrollHeight > textarea.clientHeight,
      textareaBottom: area.bottom,
      counterTop: count.top,
    };
  }, scrollTo);
}

for (const rootSize of ['100%', '200%'] as const) {
  for (const scrollTo of ['top', 'end'] as const) {
    test(`at ${rootSize} text, scrolled to the ${scrollTo}, no line runs under the counter`, async ({
      page,
    }) => {
      await page.goto(
        `${storybook.origin}/iframe.html?id=${STORY}&viewMode=story`,
        {waitUntil: 'load'},
      );
      await page.addStyleTag({content: `html { font-size: ${rootSize}; }`});
      await page.locator('.astryx-text-area-counter').waitFor();
      const measured = await boxes(page, scrollTo);
      expect(measured.overflows, 'the value is longer than rows').toBe(true);
      // The textarea's box holds every line it paints, so a counter below
      // that box is under no text.
      expect(measured.counterTop).toBeGreaterThanOrEqual(
        measured.textareaBottom - 0.5,
      );
    });
  }
}
