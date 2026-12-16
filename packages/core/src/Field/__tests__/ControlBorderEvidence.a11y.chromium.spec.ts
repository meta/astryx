// Copyright (c) Meta Platforms, Inc. and affiliates.
// @pr-a11y scope core/Field core/TextInput core/CheckboxInput core/RadioList core/Indicator ^apps/storybook/stories/ControlBorderEvidence ^packages/(themes/neutral|cli/assets/templates/themes/neutral)/

/**
 * @file ControlBorderEvidence.a11y.chromium.spec.ts
 * @input The painted resting borders of real Neutral controls
 * @output Contrast evidence on the surrounding surface and control fill
 * @position Rendered checks for default edges, status edges, and border suppression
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
    `${storybook.origin}/iframe.html?id=core-controlborderevidence--${story}&viewMode=story&globals=colorMode:${mode};astryxTheme:neutral`,
  );
  await holdMotionStill(page);
  await expect(page.locator('html')).toHaveCSS('color-scheme', mode);
}

function fieldBorder(surface: Locator, name: string) {
  return surface.locator('.astryx-text-input').filter({
    has: surface.page().getByRole('textbox', {name, exact: true}),
  });
}

async function readBoundary(border: Locator) {
  await expect(border).toBeVisible();
  const paint = await border.evaluate(node => {
    const style = getComputedStyle(node);
    return {
      border: style.borderTopColor,
      width: Number.parseFloat(style.borderTopWidth),
      line: style.borderTopStyle,
      fill: style.backgroundColor,
    };
  });
  expect(paint.width).toBeGreaterThan(0);
  expect(paint.line).toBe('solid');
  return paint;
}

async function backgroundOf(surface: Locator) {
  return surface.evaluate(node => getComputedStyle(node).backgroundColor);
}

function boundaryContrast(
  {border, fill}: Awaited<ReturnType<typeof readBoundary>>,
  surface: string,
) {
  return Math.min(contrastRatio(border, surface), contrastRatio(border, fill));
}

for (const mode of ['light', 'dark'] as const) {
  for (const name of ['surface', 'body', 'card'] as const) {
    test(`resting control outlines are visible on ${name} in ${mode}`, async ({
      page,
    }) => {
      await openStory(page, 'resting', mode);
      const surface = page.getByTestId(`control-${name}`);
      const background = await backgroundOf(surface);
      const emptyField = surface.getByRole('textbox', {name: 'Empty field'});
      await expect(emptyField).toHaveValue('');
      await expect(emptyField).not.toHaveAttribute('placeholder', /\S/);
      const defaultPaint = await readBoundary(
        fieldBorder(surface, 'Empty field'),
      );
      expect
        .soft(boundaryContrast(defaultPaint, background), 'empty field')
        .toBeGreaterThanOrEqual(3);

      for (const status of ['error', 'warning', 'success'] as const) {
        const paint = await readBoundary(
          fieldBorder(surface, `${status} field`),
        );
        expect
          .soft(boundaryContrast(paint, background), `${status} border`)
          .toBeGreaterThanOrEqual(3);
      }

      await expect(surface.getByRole('checkbox')).not.toBeChecked();
      await expect(surface.getByRole('radio')).not.toBeChecked();
      for (const kind of ['checkbox', 'radio'] as const) {
        const paint = await readBoundary(
          surface.locator(`.astryx-${kind}-indicator`),
        );
        expect(
          boundaryContrast(paint, background),
          `unchecked ${kind}`,
        ).toBeGreaterThanOrEqual(3);
      }
    });
  }

  test(`the same subtle border does not replace a visible cue in ${mode}`, async ({
    page,
  }) => {
    await openStory(page, 'border-suppression', mode);
    const surface = page.getByTestId('control-surface');
    const background = await backgroundOf(surface);
    const empty = fieldBorder(surface, 'Empty email field');
    const populated = fieldBorder(surface, 'Populated email field');
    const emptyPaint = await readBoundary(empty);
    const populatedPaint = await readBoundary(populated);
    expect(emptyPaint.border).toBe(populatedPaint.border);
    expect(
      boundaryContrast(emptyPaint, background),
      'an empty field cannot rely on this weak outline',
    ).toBeLessThan(3);
    await expect(empty.getByRole('textbox')).toHaveValue('');
    await expect(empty.getByRole('textbox')).not.toHaveAttribute(
      'placeholder',
      /\S/,
    );

    for (const field of [empty, populated]) {
      await field.evaluate(node => {
        node.style.setProperty('border-color', 'transparent', 'important');
      });
      await expect(field).toHaveCSS('border-top-color', 'rgba(0, 0, 0, 0)');
    }
    const value = populated.getByRole('textbox');
    await expect(value).toBeVisible();
    await expect(value).toHaveValue('name@example.com');
    const color = await value.evaluate(node => getComputedStyle(node).color);
    expect(
      contrastRatio(color, populatedPaint.fill),
      'the entered text remains readable',
    ).toBeGreaterThanOrEqual(4.5);
    await test.info().attach('populated field with the outline hidden', {
      body: await surface.screenshot(),
      contentType: 'image/png',
    });
  });
}
