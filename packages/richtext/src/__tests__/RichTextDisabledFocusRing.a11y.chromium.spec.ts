// Copyright (c) Meta Platforms, Inc. and affiliates.
// @pr-a11y scope richtext/* ^(apps/storybook/stories/RichTextEditor\.stories|packages/richtext/src/__tests__/RichTextDisabledFocusRing) ^packages/richtext/src/

/**
 * @file RichTextDisabledFocusRing.a11y.chromium.spec.ts
 * @input The built Storybook's "Disabled" RichTextEditor story.
 * @output Real-browser proof that a disabled editor, which stays a tab stop,
 *   shows the field's focus ring while its editing surface has keyboard
 *   focus, and shows none at rest or while a toolbar button has focus.
 *
 * Run after building Storybook:
 *   pnpm storybook:build
 *   pnpm exec playwright test packages/richtext --project chromium
 */

import {expect, test} from '@astryxdesign/a11y-spec/playwright';
import {
  DEFAULT_STORYBOOK_DIR,
  serveStorybook,
  type StaticServer,
} from '@astryxdesign/a11y-spec/storybook';

const STORYBOOK_DIR = process.env.ASTRYX_STORYBOOK_DIR ?? DEFAULT_STORYBOOK_DIR;
const STORY = 'richtext-richtexteditor--disabled';

let storybook: StaticServer;

test.beforeAll(async () => {
  storybook = await serveStorybook(STORYBOOK_DIR);
});

test.afterAll(async () => {
  await storybook?.close();
});

test('a disabled editor shows the focus ring under keyboard focus, and only then', async ({
  page,
}) => {
  // The field fades its border and ring in. Reduced motion makes the
  // change take effect at once, so each read sees the settled ring.
  await page.emulateMedia({reducedMotion: 'reduce'});
  const url = `${storybook.origin}/iframe.html?id=${STORY}&viewMode=story&globals=astryxTheme:neutral;colorMode:light`;
  await page.goto(url, {waitUntil: 'load'});
  const editor = page.getByRole('textbox', {name: 'Notes'});
  await expect(editor).toHaveAttribute('aria-disabled', 'true');

  // The field box draws the ring: its border and its inset shadow.
  type Ring = {borderColor: string; boxShadow: string};
  const ring = (): Promise<Ring> =>
    editor.evaluate(element => {
      const box = element.closest('.astryx-rich-text-editor');
      const style = box == null ? null : getComputedStyle(box);
      return {
        borderColor: style?.borderTopColor ?? '',
        boxShadow: style?.boxShadow ?? '',
      };
    });
  const rest = await ring();
  expect(rest.boxShadow).toBe('none');

  // Tab until the editing surface has focus, and read the ring at each stop.
  let atEditor: Ring | null = null;
  const others: Ring[] = [];
  for (let step = 0; step < 12; step++) {
    await page.keyboard.press('Tab');
    const isEditor = await editor.evaluate(
      element => document.activeElement === element,
    );
    const now = await ring();
    if (isEditor) {
      atEditor = now;
      break;
    }
    others.push(now);
  }
  expect(atEditor, 'Tab reaches the disabled editor').not.toBeNull();
  expect(atEditor?.boxShadow).toContain('inset');
  expect(atEditor?.borderColor).not.toBe(rest.borderColor);

  // A focused toolbar button keeps only its own outline.
  for (const other of others) {
    expect(other.boxShadow).toBe('none');
    expect(other.borderColor).toBe(rest.borderColor);
  }
});
