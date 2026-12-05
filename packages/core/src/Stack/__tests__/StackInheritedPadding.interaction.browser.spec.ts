// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file StackInheritedPadding.interaction.browser.spec.ts
 * @input The built Storybook's `Core/Stack` Full-bleed child in a padded Stack
 *   story: a full-bleed Divider in a padded Stack in a Card
 * @output Real-browser evidence for `architecture:container-padding` INV8: a
 *   padded Stack ends the container padding it inherits, so the Divider spans
 *   the Stack's content box
 * @position Run by `pnpm test:interaction`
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

test.use({
  isMobile: false,
  hasTouch: false,
  viewport: {width: 1280, height: 800},
});

test('a full-bleed Divider in a padded Stack spans the Stack content box, not the Card edge', async ({
  page,
}) => {
  await page.goto(
    `${storybook.origin}/iframe.html?id=core-stack--full-bleed-in-padded-stack&viewMode=story`,
  );
  const divider = page.getByTestId('divider');
  await divider.waitFor();
  const geometry = await page.getByTestId('stack').evaluate(stack => {
    const style = getComputedStyle(stack);
    const box = stack.getBoundingClientRect();
    const rule = stack
      .querySelector('[data-testid="divider"]')
      ?.getBoundingClientRect();
    if (rule == null) {
      throw new Error('the story has no divider');
    }
    return {
      start: Math.round(
        rule.left - (box.left + Number.parseFloat(style.paddingLeft)),
      ),
      end: Math.round(
        box.right - Number.parseFloat(style.paddingRight) - rule.right,
      ),
    };
  });
  expect(geometry).toEqual({start: 0, end: 0});
});
