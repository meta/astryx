// Copyright (c) Meta Platforms, Inc. and affiliates.
// @pr-a11y scope ^packages/core/src/Tokenizer/ ^packages/core/src/Typeahead/BaseTypeahead ^apps/storybook/stories/Tokenizer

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

for (const width of [1440, 390]) {
  for (const method of ['Tab', 'click'] as const) {
    test(`commits unmatched text once on ${method}, ${width}px`, async ({
      page,
    }) => {
      await page.setViewportSize({width, height: 844});
      await page.goto(
        `${storybook.origin}/iframe.html?id=core-tokenizer--commit-on-blur&viewMode=story`,
      );
      const input = page.getByRole('combobox', {name: 'Members'});
      await input.fill('New member');
      await expect(
        page.getByRole('option', {name: /New member/}),
      ).toBeVisible();
      const next = page.getByRole('button', {
        name: method === 'Tab' ? 'Apply filters' : 'Review filters',
      });
      if (method === 'Tab') {
        await input.press('Tab');
      } else {
        await next.click();
      }
      await expect(next).toBeFocused();
      await expect(input).toHaveValue('');
      await expect(
        page.getByRole('button', {name: 'Remove New member'}),
      ).toHaveCount(1);
      await expect(page.getByRole('listbox')).not.toBeVisible();
    });
  }
}

test('clicking a suggestion commits that row, not the pending text', async ({
  page,
}) => {
  await page.goto(
    `${storybook.origin}/iframe.html?id=core-tokenizer--commit-on-blur&viewMode=story`,
  );
  const input = page.getByRole('combobox', {name: 'Members'});
  await input.fill('Ali');
  await page.getByRole('option', {name: 'Alice Johnson'}).click();
  await expect(
    page.getByRole('button', {name: 'Remove Alice Johnson'}),
  ).toHaveCount(1);
  await expect(
    page.getByRole('button', {name: 'Remove Ali', exact: true}),
  ).toHaveCount(0);
});
