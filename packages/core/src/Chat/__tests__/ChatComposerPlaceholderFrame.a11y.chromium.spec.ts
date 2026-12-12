// Copyright (c) Meta Platforms, Inc. and affiliates.
// @pr-a11y scope ^(packages/core/src/Chat/ChatComposerInput|apps/storybook/stories/ChatComposerInput)

/**
 * @file ChatComposerPlaceholderFrame.a11y.chromium.spec.ts
 * @input The `Core/ChatComposerInput` ValueSetFromOutside story in a built
 *   Storybook, in Chromium.
 * @output Real-browser proof of component:ChatComposerInput's states: text
 *   shows without the placeholder. Each frame after a click that sets the
 *   value shows the placeholder or the text, never both.
 * @position Runs in pr-a11y when the composer input or its stories change.
 *   jsdom does not paint, so only a browser shows each frame.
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

const PLACEHOLDER = 'Type a message...';
const FRAME_COUNT = 10;
const BUTTON = 'Load a draft';

interface Frame {
  text: string;
  hasPlaceholder: boolean;
}

test('text the page sets never paints over the placeholder', async ({page}) => {
  await page.goto(
    `${storybook.origin}/iframe.html?id=core-chatcomposerinput--value-set-from-outside&viewMode=story`,
  );
  await expect(page.getByRole('textbox')).toBeVisible();
  await expect(page.getByText(PLACEHOLDER)).toBeVisible();

  // From the click on, record each frame before it paints: the editor's
  // text, and whether the placeholder is in the page.
  await page.evaluate(
    ({placeholder, frameCount, buttonLabel}) => {
      const frames: Frame[] = [];
      (window as unknown as {frames_: Frame[]}).frames_ = frames;
      const editable = document.querySelector('[contenteditable]');
      // Storybook's frame holds buttons of its own, so find the story's.
      const button = Array.from(document.querySelectorAll('button')).find(
        node => node.textContent === buttonLabel,
      );
      const record = () => {
        frames.push({
          text: editable?.textContent ?? '',
          hasPlaceholder: Array.from(
            document.querySelectorAll('[aria-hidden="true"]'),
          ).some(node => node.textContent === placeholder),
        });
        if (frames.length < frameCount) {
          requestAnimationFrame(record);
        }
      };
      button?.addEventListener('click', () => requestAnimationFrame(record), {
        once: true,
      });
    },
    {placeholder: PLACEHOLDER, frameCount: FRAME_COUNT, buttonLabel: BUTTON},
  );
  await page.getByRole('button', {name: BUTTON}).click();

  const readFrames = async () =>
    page.evaluate(() => (window as unknown as {frames_: Frame[]}).frames_);
  await expect.poll(async () => (await readFrames()).length).toBe(FRAME_COUNT);
  const frames = await readFrames();
  expect(frames.at(-1)).toEqual({
    text: 'Loaded draft text',
    hasPlaceholder: false,
  });
  expect(
    frames.filter(frame => frame.text !== '' && frame.hasPlaceholder),
  ).toEqual([]);
});
