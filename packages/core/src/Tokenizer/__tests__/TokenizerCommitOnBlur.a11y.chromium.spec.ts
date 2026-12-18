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

for (const method of ['Tab', 'click'] as const) {
  test(`commits unmatched text once on ${method}`, async ({page}) => {
    await page.goto(
      `${storybook.origin}/iframe.html?id=core-tokenizer--commit-on-blur&viewMode=story`,
    );
    const input = page.getByRole('combobox', {name: 'Members'});
    await input.fill('New member');
    await expect(page.getByRole('option', {name: /New member/})).toBeVisible();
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

test('passing the mouse over a result does not choose it on focus exit', async ({
  page,
}) => {
  await page.goto(
    `${storybook.origin}/iframe.html?id=core-tokenizer--commit-on-blur&viewMode=story`,
  );
  const input = page.getByRole('combobox', {name: 'Members'});
  await input.fill('e');
  await expect(page.getByRole('option', {name: 'Create "e"'})).toBeVisible();
  const hovered = page.getByRole('option', {name: 'Grace Lee'});
  await hovered.hover();
  await expect(hovered).toHaveAttribute('data-highlighted', 'highlighted');
  await page.getByRole('button', {name: 'Review filters'}).click();
  await expect(
    page.getByRole('button', {name: 'Remove e', exact: true}),
  ).toHaveCount(1);
  await expect(
    page.getByRole('button', {name: 'Remove Grace Lee'}),
  ).toHaveCount(0);
});

test('Tab commits the highlighted result instead of creating the draft text', async ({
  page,
}) => {
  await page.goto(
    `${storybook.origin}/iframe.html?id=core-tokenizer--commit-on-blur&viewMode=story`,
  );
  const input = page.getByRole('combobox', {name: 'Members'});
  await input.fill('Ali');
  const option = page.getByRole('option', {name: 'Alice Johnson'});
  await expect(option).toBeVisible();
  const optionId = await option.getAttribute('id');
  if (optionId == null) {
    throw new Error('The highlighted option needs an ID');
  }
  await input.press('Home');
  await expect(input).toHaveAttribute('aria-activedescendant', optionId);
  await input.press('Tab');
  await expect(page.getByRole('button', {name: 'Apply filters'})).toBeFocused();
  await expect(
    page.getByRole('button', {name: 'Remove Alice Johnson'}),
  ).toHaveCount(1);
  await expect(
    page.getByRole('button', {name: 'Remove Ali', exact: true}),
  ).toHaveCount(0);
});

test('exiting through a token control closes the popup even if the value stays unchanged', async ({
  page,
}) => {
  await page.goto(
    `${storybook.origin}/iframe.html?id=core-tokenizer--commit-on-blur-from-token&viewMode=story`,
  );
  const input = page.getByRole('combobox', {name: 'Members'});
  await input.fill('New member');
  const listbox = page.getByRole('listbox');
  await expect(listbox).toBeVisible();
  const action = page.getByRole('button', {name: 'Member action'});
  await action.click();
  await expect(action).toBeFocused();
  await expect(input).toHaveValue('New member');
  await expect(listbox).toBeVisible();
  await action.press('Shift+Tab');
  await expect(
    page.getByRole('button', {name: 'Review filters'}),
  ).toBeFocused();
  await expect(input).toHaveValue('');
  await expect(listbox).not.toBeVisible();
});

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
