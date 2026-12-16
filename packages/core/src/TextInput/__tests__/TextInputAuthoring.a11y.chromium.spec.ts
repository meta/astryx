// Copyright (c) Meta Platforms, Inc. and affiliates.
// @pr-a11y scope core/TextInput core/Table ^apps/storybook/stories/TextInput ^packages/(themes/neutral|cli/assets/templates/themes/neutral)/

/**
 * @file TextInputAuthoring.a11y.chromium.spec.ts
 * @input TextInput stories with a visible label, search context, or table headers
 * @output Rendered contrast measurements and screenshots with only border paint hidden
 * @position TextInput authoring checks for resting light and dark Neutral
 */

import {
  expect,
  test,
  type Locator,
  type Page,
} from '@astryxdesign/a11y-spec/playwright';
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

async function openStory(page: Page, story: string, mode: 'light' | 'dark') {
  await page.goto(
    `${storybook.origin}/iframe.html?id=core-textinput--${story}&viewMode=story&globals=colorMode:${mode};astryxTheme:neutral`,
  );
  await holdMotionStill(page);
  await expect(page.locator('html')).toHaveAttribute(
    'data-astryx-theme',
    'neutral',
  );
  await expect(page.locator('html')).toHaveCSS('color-scheme', mode);
  return page.locator('#storybook-root');
}

async function capture(root: Locator, name: string) {
  await test
    .info()
    .attach(name, {body: await root.screenshot(), contentType: 'image/png'});
}

async function suppressBorder(field: Locator) {
  const original = await field.evaluate(node => {
    const style = getComputedStyle(node);
    return {width: style.borderTopWidth, fill: style.backgroundColor};
  });
  expect(parseFloat(original.width)).toBeGreaterThan(0);
  await field.evaluate(node =>
    node.style.setProperty('border-color', 'transparent', 'important'),
  );
  await expect(field).toHaveCSS('border-top-color', 'rgba(0, 0, 0, 0)');
  await expect(field).toHaveCSS('border-top-width', original.width);
  await expect(field).toHaveCSS('background-color', original.fill);
}

async function expectContrast(
  cue: Locator,
  name: string,
  minimum: number,
  placeholder = false,
) {
  await expect(cue).toBeVisible();
  const colors = await cue.evaluate((node, isPlaceholder) => {
    const paint = getComputedStyle(
      node,
      isPlaceholder ? '::placeholder' : null,
    );
    for (
      let ancestor: Element | null = node;
      ancestor;
      ancestor = ancestor.parentElement
    ) {
      const background = getComputedStyle(ancestor).backgroundColor;
      if (background !== 'rgba(0, 0, 0, 0)') {
        return {foreground: paint.color, background, opacity: paint.opacity};
      }
    }
    throw new Error('Expected a painted background for the cue');
  }, placeholder);
  expect(colors.opacity).toBe('1');
  const ratio = contrastRatio(colors.foreground, colors.background);
  await test.info().attach(name, {
    body: JSON.stringify({...colors, ratio, minimum}),
    contentType: 'application/json',
  });
  expect(ratio, name).toBeGreaterThanOrEqual(minimum);
}

for (const mode of ['light', 'dark'] as const) {
  test(`label-only comparison records readability, not editor recognition, in ${mode}`, async ({
    page,
  }) => {
    const root = await openStory(page, 'visible-label-only', mode);
    const input = root.getByRole('textbox', {name: 'Full name'});
    await expect(input).toHaveValue('');
    expect(await input.getAttribute('placeholder')).toBeNull();
    await capture(root, 'Original field and label');
    await suppressBorder(root.locator('.astryx-text-input'));
    await expectContrast(
      root.getByText('Full name', {exact: true}),
      'Label text',
      4.5,
    );
    await capture(root, 'Same field and label without border paint');
  });

  test(`search keeps visible context and an accessible name after typing in ${mode}`, async ({
    page,
  }) => {
    const root = await openStory(page, 'hidden-label-with-placeholder', mode);
    const input = root.getByRole('searchbox', {name: 'Search', exact: true});
    const field = root.locator('.astryx-text-input');
    const placeholder = input.and(page.locator(':placeholder-shown'));
    const glyph = field.locator('svg.astryx-icon');
    await expect(input).toHaveValue('');
    await expect(input).toHaveAttribute('placeholder', 'Search by keyword');
    await capture(root, 'Original search field with placeholder');
    await suppressBorder(field);
    await expectContrast(placeholder, 'Empty search placeholder', 4.5, true);
    await expect(glyph).toHaveAttribute('stroke', 'currentColor');
    await expectContrast(glyph, 'Empty search icon', 3);
    await capture(root, 'Empty search field without border paint');

    await input.fill('Express');
    await input.blur();
    await expect(input).toHaveValue('Express');
    await expect(placeholder).toHaveCount(0);
    await expectContrast(input, 'Entered search text', 4.5);
    await expectContrast(glyph, 'Filled search icon', 3);
    await capture(root, 'Filled search field without border paint');
  });

  test(`table headers name the edit and each cell has a separate cue in ${mode}`, async ({
    page,
  }) => {
    const root = await openStory(page, 'editable-table-column', mode);
    const table = root.getByRole('table', {name: 'Delivery routes'});
    const header = table.getByRole('columnheader', {name: 'Delivery note'});
    await expect(header).toHaveAttribute('scope', 'col');
    await capture(root, 'Original table and editors');
    for (const route of ['North', 'South']) {
      const rowHeader = table.getByRole('rowheader', {name: route});
      const row = table
        .getByRole('row')
        .filter({has: page.getByRole('rowheader', {name: route})});
      const field = row.locator('.astryx-text-input');
      const input = field.getByRole('textbox', {
        name: `Edit Delivery note ${route}`,
      });
      await expect(rowHeader).toHaveAttribute('scope', 'row');
      await expect(input).toHaveValue('');
      expect(await input.getAttribute('placeholder')).toBeNull();
      await suppressBorder(field);
      await expectContrast(rowHeader, `${route} row header`, 4.5);
      const glyph = field.locator('svg.astryx-icon');
      await expect(glyph).toHaveAttribute('stroke', 'currentColor');
      await expectContrast(glyph, `${route} edit icon`, 3);
    }
    await expectContrast(header, 'Delivery note column header', 4.5);
    await capture(
      root,
      'Same headers, rows and edit affordances without editor borders',
    );
    const north = table
      .getByRole('row')
      .filter({has: page.getByRole('rowheader', {name: 'North'})});
    const input = north.getByRole('textbox', {
      name: 'Edit Delivery note North',
    });
    const editIcon = north.locator('svg.astryx-icon');
    await editIcon.click();
    await expect(input).toBeFocused();
    await page.keyboard.type('Leave at the front desk');
    await input.blur();
    await page.mouse.move(0, 0);
    await expect(input).toHaveValue('Leave at the front desk');
    await expect(
      table.getByRole('textbox', {name: 'Edit Delivery note South'}),
    ).toHaveValue('');
    await expectContrast(editIcon, 'North edit icon after entry', 3);
    await capture(root, 'Table after editing without editor borders');
  });
}
