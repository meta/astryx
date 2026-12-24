// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file LayerFlipGate.interaction.browser.spec.ts
 * @input The Core/DropdownMenu default story, opened
 * @output Proves the engines CI runs keep the flip tactics: the old-Chromium
 *   check in layerViewportFallbacks.stylex.ts does not match, and the open
 *   menu's computed fallback list starts with the flips
 * @position Regression proof for the Chrome 133 flip gate, in Chromium and
 *   WebKit
 */

import {expect, test} from '@astryxdesign/a11y-spec/playwright';
import {openStory, withStorybook} from '@astryxdesign/interaction-harness';

const storybook = withStorybook(test);

// The same condition as layerFlipTactics. It must match only Chromium before
// 135; a current engine that matched it would lose every flip.
const OLD_CHROMIUM = '(app-region: drag) and (not (appearance: base-select))';

test('a current engine keeps the flip tactics in a layer fallback list', async ({
  page,
}) => {
  await openStory(page, storybook(), 'core-dropdownmenu--default');
  expect(await page.evaluate(gate => CSS.supports(gate), OLD_CHROMIUM)).toBe(
    false,
  );
  await page.getByRole('button', {name: 'Actions'}).click();
  const layer = page.locator('[popover]:popover-open');
  await expect(layer).toHaveCount(1);
  const fallbacks = await layer.evaluate(element =>
    getComputedStyle(element).getPropertyValue('position-try-fallbacks'),
  );
  expect(fallbacks.trim()).toMatch(
    /^flip-block, flip-inline, flip-block flip-inline, --astryx-layer-slide-below-same, --astryx-layer-slide-below-opposite/,
  );
});
