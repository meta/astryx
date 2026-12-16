// Copyright (c) Meta Platforms, Inc. and affiliates.
// @pr-a11y scope core/TextInput core/Table ^apps/storybook/stories/TextInput ^packages/(themes/neutral|cli/assets/templates/themes/neutral)/

/**
 * @file TextInputAuthoring.a11y.chromium.spec.ts
 * @input Empty TextInput stories using visible labels, placeholders, or table headers
 * @output Browser evidence with the context intact and only border paint hidden
 * @position Scope-limited TextInput authoring checks for light and dark Neutral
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

async function expectReadable(cue: Locator, placeholder = false) {
  await expect(cue).toBeVisible();
  const colors = await cue.evaluate((node, isPlaceholder) => {
    const text = getComputedStyle(node, isPlaceholder ? '::placeholder' : null);
    for (
      let ancestor: Element | null = node;
      ancestor;
      ancestor = ancestor.parentElement
    ) {
      const background = getComputedStyle(ancestor).backgroundColor;
      if (background !== 'rgba(0, 0, 0, 0)') {
        return {foreground: text.color, background, opacity: text.opacity};
      }
    }
    throw new Error('Expected a painted background for the text');
  }, placeholder);
  expect(colors.opacity).toBe('1');
  expect(
    contrastRatio(colors.foreground, colors.background),
  ).toBeGreaterThanOrEqual(4.5);
}

for (const mode of ['light', 'dark'] as const) {
  test(`visible label without placeholder stays readable in ${mode}`, async ({
    page,
  }) => {
    const root = await openStory(page, 'visible-label-only', mode);
    const input = root.getByRole('textbox', {name: 'Full name'});
    await expect(input).toHaveValue('');
    expect(await input.getAttribute('placeholder')).toBeNull();
    await capture(root, 'Original field and label');
    await suppressBorder(root.locator('.astryx-text-input'));
    await expectReadable(root.getByText('Full name', {exact: true}));
    // A readable label tells the user what to enter. The image lets a reviewer
    // separately judge whether the remaining layout identifies where to type.
    await capture(root, 'Same field and label without border paint');
  });

  test(`placeholder and accessible label remain separate in ${mode}`, async ({
    page,
  }) => {
    const root = await openStory(page, 'hidden-label-with-placeholder', mode);
    const input = root.getByRole('textbox', {name: 'Email address'});
    await expect(input).toHaveValue('');
    await expect(input).toHaveAttribute(
      'placeholder',
      'Enter your email address',
    );
    await capture(root, 'Original field and placeholder');
    await suppressBorder(root.locator('.astryx-text-input'));
    await expectReadable(input.and(page.locator(':placeholder-shown')), true);
    await capture(root, 'Same field and placeholder without border paint');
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
      await expectReadable(rowHeader);
      const glyph = field.locator('svg.astryx-icon');
      await expect(glyph).toBeVisible();
      await expect(glyph).toHaveAttribute('stroke', 'currentColor');
      const pencil = await glyph.evaluate(node => getComputedStyle(node).color);
      const fill = await field.evaluate(
        node => getComputedStyle(node).backgroundColor,
      );
      expect(
        contrastRatio(pencil, fill),
        `${route}: pencil on editor fill`,
      ).toBeGreaterThanOrEqual(3);
    }
    await expectReadable(header);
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
    await north.locator('svg.astryx-icon').click();
    await expect(input).toBeFocused();
    await page.keyboard.type('Leave at the front desk');
    await expect(input).toHaveValue('Leave at the front desk');
    await expect(
      table.getByRole('textbox', {name: 'Edit Delivery note South'}),
    ).toHaveValue('');
  });
}
