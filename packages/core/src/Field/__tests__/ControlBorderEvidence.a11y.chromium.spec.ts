// Copyright (c) Meta Platforms, Inc. and affiliates.
// @pr-a11y scope core/Field core/TextInput core/CheckboxInput core/RadioList core/Indicator ^apps/storybook/stories/(ControlBorderEvidence|TextInput) ^packages/(themes/neutral|cli/assets/templates/themes/neutral)/

/**
 * @file ControlBorderEvidence.a11y.chromium.spec.ts
 * @input Neutral controls with their visible labels, values, and other cues
 * @output Rendered contrast and evidence with only the border suppressed
 * @position Browser checks for control identification in context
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
    `${storybook.origin}/iframe.html?id=${story}&viewMode=story&globals=colorMode:${mode};astryxTheme:neutral`,
  );
  await holdMotionStill(page);
  await expect(page.locator('html')).toHaveCSS('color-scheme', mode);
}

function fieldBorder(root: Locator, name: string) {
  return root.locator('.astryx-text-input').filter({
    has: root.page().getByRole('textbox', {name, exact: true}),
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

const contextualFields = [
  {
    story: 'core-textinput--with-description',
    label: 'Email',
    value: '',
    placeholder: 'Enter your email',
  },
  {
    story: 'core-textinput--with-value',
    label: 'Greeting',
    value: 'Hello, world!',
    placeholder: null,
  },
] as const;

for (const mode of ['light', 'dark'] as const) {
  for (const name of ['surface', 'body', 'card'] as const) {
    test(`status and unchecked control outlines are visible on ${name} in ${mode}`, async ({
      page,
    }) => {
      await openStory(page, 'core-controlborderevidence--resting', mode);
      const surface = page.getByTestId(`control-${name}`);
      const background = await surface.evaluate(
        node => getComputedStyle(node).backgroundColor,
      );

      for (const status of ['error', 'warning', 'success'] as const) {
        const {border} = await readBoundary(
          fieldBorder(surface, `${status} field`),
        );
        expect
          .soft(contrastRatio(border, background), `${status} border`)
          .toBeGreaterThanOrEqual(3);
      }

      await expect(surface.getByRole('checkbox')).not.toBeChecked();
      await expect(surface.getByRole('radio')).not.toBeChecked();
      for (const kind of ['checkbox', 'radio'] as const) {
        const {border} = await readBoundary(
          surface.locator(`.astryx-${kind}-indicator`),
        );
        expect
          .soft(contrastRatio(border, background), `unchecked ${kind} outline`)
          .toBeGreaterThanOrEqual(3);
      }
    });
  }

  for (const {story, label, value, placeholder} of contextualFields) {
    test(`${label} retains its in-field cue with the border hidden in ${mode}`, async ({
      page,
    }) => {
      await openStory(page, story, mode);
      const root = page.locator('#storybook-root');
      const field = fieldBorder(root, label);
      const {fill} = await readBoundary(field);
      await field.evaluate(node => {
        node.style.setProperty('border-color', 'transparent', 'important');
      });

      await expect(field).toHaveCSS('border-top-color', 'rgba(0, 0, 0, 0)');
      await expect(field).toHaveCSS('background-color', fill);
      await expect(root.getByText(label, {exact: true})).toBeVisible();
      const input = field.getByRole('textbox', {name: label});
      await expect(input).toBeVisible();
      await expect(input).toHaveValue(value);
      if (placeholder != null) {
        await expect(input).toHaveAttribute('placeholder', placeholder);
        await expect(
          input.and(page.locator(':placeholder-shown')),
        ).toBeVisible();
      }
      const text = await input.evaluate((node, isPlaceholder) => {
        const style = getComputedStyle(
          node,
          isPlaceholder ? '::placeholder' : null,
        );
        return {color: style.color, opacity: style.opacity};
      }, placeholder != null);
      expect(text.opacity).toBe('1');
      expect(
        contrastRatio(text.color, fill),
        'the text inside the field remains readable',
      ).toBeGreaterThanOrEqual(4.5);

      await test.info().attach('field in context without its outline', {
        body: await root.screenshot(),
        contentType: 'image/png',
      });
    });
  }
}
