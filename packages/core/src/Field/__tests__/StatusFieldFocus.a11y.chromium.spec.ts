// Copyright (c) Meta Platforms, Inc. and affiliates.
// @pr-a11y scope core/Field core/TextInput ^apps/storybook/stories/TextInput\.stories ^packages/(themes/neutral|cli/assets/templates/themes/neutral)/

/**
 * @file StatusFieldFocus.a11y.chromium.spec.ts
 * @input Neutral text fields with their status borders and a blended-in muted accent
 * @output A visible exterior keyboard outline with the status edge preserved
 * @position Regression evidence for field focus, independent of selection colors
 */

import {expect, test} from '@astryxdesign/a11y-spec/playwright';
import {holdMotionStill} from '@astryxdesign/a11y-spec/chromium';
import {
  DEFAULT_STORYBOOK_DIR,
  serveStorybook,
  type StaticServer,
} from '@astryxdesign/a11y-spec/storybook';
import {contrastRatio} from '../../theme/contrast';

const statuses = [
  {story: 'error-status', label: 'Email'},
  {story: 'warning-status', label: 'Username'},
  {story: 'success-status', label: 'Username'},
] as const;

let storybook: StaticServer;
test.beforeAll(async () => {
  storybook = await serveStorybook(
    process.env.ASTRYX_STORYBOOK_DIR ?? DEFAULT_STORYBOOK_DIR,
  );
});
test.afterAll(async () => storybook?.close());

for (const mode of ['light', 'dark'] as const) {
  for (const {story, label} of statuses) {
    test(`${story} keeps a visible keyboard outline without its accent fill in ${mode}`, async ({
      page,
    }) => {
      await page.goto(
        `${storybook.origin}/iframe.html?id=core-textinput--${story}&viewMode=story&globals=colorMode:${mode};astryxTheme:neutral`,
      );
      await holdMotionStill(page);
      await expect(page.locator('html')).toHaveCSS('color-scheme', mode);
      const input = page.getByRole('textbox', {name: label, exact: true});
      const shell = page.locator('.astryx-text-input').filter({has: input});
      await expect(input).toBeVisible();

      const border = await shell.evaluate(node => {
        const style = getComputedStyle(node);
        node.style.setProperty(
          '--color-accent-muted',
          style.backgroundColor,
          'important',
        );
        return style.borderTopColor;
      });
      await expect(shell).toHaveCSS('outline-style', 'none');
      await page.keyboard.press('Tab');
      await expect(input).toBeFocused();
      await expect(shell).toHaveCSS('border-top-color', border);
      await expect(shell).toHaveCSS('outline-style', 'solid');
      await expect(shell).toHaveCSS('box-shadow', 'none');
      const paint = await shell.evaluate(node => {
        const style = getComputedStyle(node);
        let background = 'rgba(0, 0, 0, 0)';
        let ancestor = node.parentElement;
        while (ancestor != null && background === 'rgba(0, 0, 0, 0)') {
          background = getComputedStyle(ancestor).backgroundColor;
          ancestor = ancestor.parentElement;
        }
        return {
          color: style.outlineColor,
          offset: Number.parseFloat(style.outlineOffset),
          width: Number.parseFloat(style.outlineWidth),
          background,
        };
      });
      expect(paint.offset).toBeGreaterThan(0);
      expect(paint.width).toBeGreaterThan(0);
      expect(
        contrastRatio(paint.color, paint.background),
      ).toBeGreaterThanOrEqual(3);
      await test.info().attach(`${story} keyboard focus in ${mode}`, {
        body: await page.locator('#storybook-root').screenshot(),
        contentType: 'image/png',
      });
    });
  }
}
