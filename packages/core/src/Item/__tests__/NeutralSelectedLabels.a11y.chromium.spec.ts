// Copyright (c) Meta Platforms, Inc. and affiliates.
// @pr-a11y scope core/Item core/TreeList core/CommandPalette ^apps/storybook/stories/NeutralSelectedLabels ^packages/(themes/neutral|cli/assets/templates/themes/neutral)/

/**
 * @file NeutralSelectedLabels.a11y.chromium.spec.ts
 * @input Selected and unselected Neutral rows with stock text
 * @output The label weight and text contrast after suppressing the selected fill
 * @position Regression evidence for the theme-owned selection cue
 */

import {expect, test} from '@astryxdesign/a11y-spec/playwright';
import {holdMotionStill} from '@astryxdesign/a11y-spec/chromium';
import {
  DEFAULT_STORYBOOK_DIR,
  serveStorybook,
  type StaticServer,
} from '@astryxdesign/a11y-spec/storybook';
import {contrastRatio} from '../../theme/contrast';

let storybook: StaticServer;
test.beforeAll(async () => {
  storybook = await serveStorybook(
    process.env.ASTRYX_STORYBOOK_DIR ?? DEFAULT_STORYBOOK_DIR,
  );
});
test.afterAll(async () => storybook?.close());

for (const mode of ['light', 'dark'] as const) {
  test(`Neutral selected rows retain semibold labels without their fill in ${mode}`, async ({
    page,
  }) => {
    await page.goto(
      `${storybook.origin}/iframe.html?id=core-neutralselectedlabels--rows&viewMode=story&globals=colorMode:${mode};astryxTheme:neutral`,
    );
    await holdMotionStill(page);
    await expect(page.locator('html')).toHaveCSS('color-scheme', mode);
    const surface = page.getByTestId('selected-label-surface');
    const background = await surface.evaluate(
      node => getComputedStyle(node).backgroundColor,
    );
    for (const [pair, className] of [
      ['item', 'item'],
      ['tree-list', 'tree-list-item'],
      ['command-palette', 'command-palette-item'],
    ] as const) {
      const group = surface.getByTestId(`${pair}-pair`);
      const current = group
        .locator(`.astryx-${className}`)
        .filter({hasText: 'Activity'});
      const selected = group.getByText('Activity', {exact: true});
      const unselected = group.getByText('Overview', {exact: true});
      await expect(selected).toBeVisible();
      await expect(unselected).toBeVisible();
      const fill = await current.evaluate(
        node => getComputedStyle(node).backgroundColor,
      );
      expect(fill).not.toBe('rgba(0, 0, 0, 0)');
      expect(
        contrastRatio(
          await selected.evaluate(node => getComputedStyle(node).color),
          fill,
        ),
      ).toBeGreaterThanOrEqual(4.5);
      await current.evaluate(node => {
        node.style.setProperty('background-color', 'transparent', 'important');
      });
      await expect(current).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
      await expect(selected).toHaveCSS('font-weight', '600');
      await expect(unselected).toHaveCSS('font-weight', '400');
      for (const label of [selected, unselected]) {
        const color = await label.evaluate(
          node => getComputedStyle(node).color,
        );
        expect(contrastRatio(color, background)).toBeGreaterThanOrEqual(4.5);
      }
    }
    await test.info().attach('Neutral rows with selected fills hidden', {
      body: await surface.screenshot(),
      contentType: 'image/png',
    });
  });
}
