// Copyright (c) Meta Platforms, Inc. and affiliates.
// @pr-a11y scope core/Item core/List core/TreeList core/CommandPalette core/CheckboxList core/RadioList ^apps/storybook/stories/NeutralSelectedLabels ^packages/(themes/neutral|cli/assets/templates/themes/neutral)/

/**
 * @file NeutralSelectedLabels.a11y.chromium.spec.ts
 * @input Selected and checkable Neutral rows with stock text
 * @output Selection label weight and contrast, and checked choice label weight
 * @position Regression evidence for the theme-owned selection cues
 */

import {expect, test, type Page} from '@astryxdesign/a11y-spec/playwright';
import {holdMotionStill} from '@astryxdesign/a11y-spec/chromium';
import {
  DEFAULT_STORYBOOK_DIR,
  serveStorybook,
  type StaticServer,
} from '@astryxdesign/a11y-spec/storybook';
import {compositeOver, contrastRatio} from '../../theme/contrast';
import {parseColor} from '../../utils/color';

let storybook: StaticServer;
test.beforeAll(async () => {
  storybook = await serveStorybook(
    process.env.ASTRYX_STORYBOOK_DIR ?? DEFAULT_STORYBOOK_DIR,
  );
});
test.afterAll(async () => storybook?.close());

async function openRows(page: Page, mode: 'light' | 'dark') {
  await page.goto(
    `${storybook.origin}/iframe.html?id=core-neutralselectedlabels--rows&viewMode=story&globals=colorMode:${mode};astryxTheme:neutral`,
  );
  await holdMotionStill(page);
  await expect(page.locator('html')).toHaveCSS('color-scheme', mode);
  return page.getByTestId('selected-label-surface');
}

for (const mode of ['light', 'dark'] as const) {
  test(`Neutral selected rows retain semibold labels without their fill in ${mode}`, async ({
    page,
  }) => {
    const surface = await openRows(page, mode);
    const background = await surface.evaluate(
      node => getComputedStyle(node).backgroundColor,
    );
    const backdrop = parseColor(background);
    if (!backdrop || backdrop.a !== 1) {
      throw new Error(`Expected an opaque fixture surface, got ${background}`);
    }
    for (const [pair, className] of [
      ['item', 'item'],
      ['list', 'list-item'],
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
      const fillColor = await current.evaluate(
        node => getComputedStyle(node).backgroundColor,
      );
      const fill = parseColor(fillColor);
      if (!fill || fill.a <= 0) {
        throw new Error(
          `Expected a nontransparent ${pair} fill, got ${fillColor}`,
        );
      }
      expect(
        contrastRatio(
          await selected.evaluate(node => getComputedStyle(node).color),
          compositeOver(fill, backdrop),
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
        expect(contrastRatio(color, backdrop)).toBeGreaterThanOrEqual(4.5);
      }
    }
    await test.info().attach('Neutral rows with selected fills hidden', {
      body: await surface.screenshot(),
      contentType: 'image/png',
    });
  });
}

test('Neutral choice labels stay regular after checking a row', async ({
  page,
}) => {
  const surface = await openRows(page, 'light');
  for (const [pair, role, rowClass] of [
    ['checkbox-list', 'checkbox', 'list-item'],
    ['standalone-checkbox', 'checkbox', 'list-item'],
    ['radio-list', 'radio', 'radio-list-item'],
  ] as const) {
    const group = surface.getByTestId(`${pair}-pair`);
    const control = group.getByRole(role, {name: 'Activity'});
    const label = group.locator('span:text-is("Activity")');
    const row = group
      .locator(`.astryx-${rowClass}`)
      .filter({hasText: 'Activity'});
    await expect(control).toBeEnabled();
    await expect(control).not.toBeChecked();
    await expect(label).toHaveCSS('font-weight', '400');
    await label.click();
    await expect(control).toBeChecked();
    await expect(row).toHaveAttribute('data-selected', 'selected');
    await expect(label).toHaveCSS('font-weight', '400');
  }
});
