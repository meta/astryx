// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file StackInheritedPadding.interaction.browser.spec.ts
 * @input The built Storybook's `Core/Stack` Full-bleed child in a padded Stack
 *   story: a full-bleed Divider in a padded Stack, and one in a padded Center,
 *   each in a Card
 * @output Real-browser evidence for `architecture:container-padding` INV8: a
 *   padded Stack or Center ends the container padding it inherits, so each
 *   Divider spans its container's content box
 * @position Run by `pnpm test:interaction`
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

test.use({
  isMobile: false,
  hasTouch: false,
  viewport: {width: 1280, height: 800},
});

async function bleedOffsets(
  page: Page,
  containerId: string,
  dividerId: string,
): Promise<{start: number; end: number}> {
  return page.getByTestId(containerId).evaluate((container, id) => {
    const style = getComputedStyle(container);
    const box = container.getBoundingClientRect();
    const rule = container
      .querySelector(`[data-testid="${id}"]`)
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
  }, dividerId);
}

test.beforeEach(async ({page}) => {
  await page.goto(
    `${storybook.origin}/iframe.html?id=core-stack--full-bleed-in-padded-stack&viewMode=story`,
  );
  await page.getByTestId('divider').waitFor();
});

test('a full-bleed Divider in a padded Stack spans the Stack content box, not the Card edge', async ({
  page,
}) => {
  expect(await bleedOffsets(page, 'stack', 'divider')).toEqual({
    start: 0,
    end: 0,
  });
});

test('a full-bleed Divider in a padded Center spans the Center content box, not the Card edge', async ({
  page,
}) => {
  expect(await bleedOffsets(page, 'center', 'center-divider')).toEqual({
    start: 0,
    end: 0,
  });
});
