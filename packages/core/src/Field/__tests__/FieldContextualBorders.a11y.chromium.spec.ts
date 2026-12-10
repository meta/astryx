// Copyright (c) Meta Platforms, Inc. and affiliates.
// @pr-a11y scope ^(packages/core/src/Field/|packages/themes/neutral/src/|apps/storybook/stories/Field\.stories)

/**
 * @file FieldContextualBorders.a11y.chromium.spec.ts
 * @input The checked-in Contextual Borders story and compiled Neutral theme
 * @output Browser border-painter evidence for label gating, local scope and states
 * @position Chromium contract for Field's contextual resting edge
 */

import {expect, test, type Locator} from '@astryxdesign/a11y-spec/playwright';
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
test.afterAll(async () => storybook?.close());

// Read the first painted border around the semantic control, not Field's
// private variables or its unbordered layout box.
async function border(control: Locator) {
  await expect(control).toBeVisible();
  return control.evaluate(element => {
    let painter: Element | null = element;
    while (painter && painter.id !== 'storybook-root') {
      const style = getComputedStyle(painter);
      if (
        style.borderTopStyle === 'solid' &&
        parseFloat(style.borderTopWidth) > 0
      ) {
        const rect = painter.getBoundingClientRect();
        return {
          colors: [
            style.borderTopColor,
            style.borderRightColor,
            style.borderBottomColor,
            style.borderLeftColor,
          ],
          width: rect.width,
          height: rect.height,
          shadow: style.boxShadow,
        };
      }
      painter = painter.parentElement;
    }
    throw new Error('No painted border around the control');
  });
}

async function expectBorder(control: Locator, color: string) {
  await expect
    .poll(async () => (await border(control)).colors)
    .toEqual([color, color, color, color]);
  const paint = await border(control);
  expect(paint.width).toBeGreaterThan(0);
  expect(paint.height).toBeGreaterThan(0);
}

for (const mode of ['light', 'dark'] as const) {
  const contextual =
    mode === 'light' ? 'rgb(212, 212, 212)' : 'rgb(82, 82, 82)';
  const fallback =
    mode === 'light' ? 'rgb(132, 132, 132)' : 'rgb(119, 119, 119)';
  const accent = mode === 'light' ? 'rgb(27, 27, 27)' : 'rgb(241, 241, 241)';

  test.describe(mode, () => {
    test.beforeEach(async ({page}) => {
      await page.emulateMedia({reducedMotion: 'reduce'});
      await page.goto(
        `${storybook.origin}/iframe.html?id=core-field--contextual-borders&viewMode=story&globals=astryxTheme:neutral;colorMode:${mode}`,
      );
      await expect(page.locator('#visible')).toBeVisible();
      await page.mouse.move(0, 0);
    });

    test('only nonblank single-control labels supply the local resting edge', async ({
      page,
    }, testInfo) => {
      for (const id of ['visible', 'horizontal', 'outer', 'nested-visible']) {
        await expectBorder(page.locator(`#${id}`), contextual);
      }
      for (const id of [
        'hidden',
        'empty',
        'whitespace',
        'group',
        'horizontal-hidden',
        'nested-hidden',
        'nested-theme',
      ]) {
        await expectBorder(page.locator(`#${id}`), fallback);
      }
      await expectBorder(
        page.locator('#control-fallback'),
        mode === 'light' ? 'rgb(18, 52, 86)' : 'rgb(101, 67, 33)',
      );
      await expect(
        page
          .locator('#horizontal')
          .locator('xpath=ancestor::*[contains(@class,"astryx-field")][1]'),
      ).toHaveCSS('display', 'contents');
      await page.screenshot({
        path: testInfo.outputPath(`field-borders-${mode}.png`),
        fullPage: true,
      });
    });

    test('real controls consume the edge, update labels and keep state treatments', async ({
      page,
    }) => {
      const text = page.locator('#text');
      for (const control of [
        text,
        page.getByRole('combobox', {name: 'Visible selector', exact: true}),
        page.getByRole('combobox', {name: 'Visible tokenizer', exact: true}),
      ]) {
        await expectBorder(control, contextual);
      }
      for (const control of [
        page.locator('#text-hidden'),
        page.getByRole('combobox', {name: 'Hidden selector', exact: true}),
        page.getByRole('combobox', {name: 'Hidden tokenizer', exact: true}),
      ]) {
        await expectBorder(control, fallback);
      }
      const toggle = page.getByRole('button', {
        name: 'Toggle label visibility',
      });
      await toggle.click();
      await expect(text).toHaveAccessibleName('Text input');
      await expectBorder(text, fallback);
      await expectBorder(page.locator('#disabled'), fallback);
      await text.focus();
      await expectBorder(text, accent);
      await toggle.click();
      await expectBorder(text, contextual);
      await text.focus();
      await expect(text).toBeFocused();
      await expectBorder(text, accent);
      expect((await border(text)).shadow).not.toBe('none');
      await text.evaluate(element => (element as HTMLElement).blur());
      await expectBorder(text, contextual);
      await expectBorder(page.locator('#disabled'), contextual);
      await expect(page.locator('#disabled')).toHaveAttribute(
        'aria-disabled',
        'true',
      );
      const error = page.locator('#error');
      const restingError = await border(error);
      expect(restingError.colors[0]).not.toBe(contextual);
      expect(restingError.colors[0]).not.toBe(fallback);
      await error.focus();
      await expect(error).toBeFocused();
      expect((await border(error)).colors).toEqual(restingError.colors);
      await expect
        .poll(async () => (await border(error)).shadow)
        .not.toBe(restingError.shadow);
    });
  });
}
