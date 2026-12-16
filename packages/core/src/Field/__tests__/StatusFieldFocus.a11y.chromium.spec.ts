// Copyright (c) Meta Platforms, Inc. and affiliates.
// @pr-a11y scope core/Field core/TextInput ^apps/storybook/stories/TextInput\.stories ^packages/(themes/neutral|cli/assets/templates/themes/neutral)/

/**
 * @file StatusFieldFocus.a11y.chromium.spec.ts
 * @input Neutral text fields with and without visible status cues
 * @output A visible keyboard focus edge that does not erase the status cue
 * @position Regression evidence for field focus, independent of selection colors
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

const statuses = [
  {
    story: 'error-status',
    label: 'Email',
    message: 'Please enter a valid email address',
  },
  {
    story: 'warning-status',
    label: 'Username',
    message: 'This username is already taken',
  },
  {
    story: 'success-status',
    label: 'Username',
    message: 'Username is available',
  },
] as const;

let storybook: StaticServer;
test.beforeAll(async () => {
  storybook = await serveStorybook(
    process.env.ASTRYX_STORYBOOK_DIR ?? DEFAULT_STORYBOOK_DIR,
  );
});
test.afterAll(async () => storybook?.close());

async function open(page: Page, story: string, mode: string, args = '') {
  await page.goto(
    `${storybook.origin}/iframe.html?id=core-textinput--${story}&viewMode=story&globals=colorMode:${mode};astryxTheme:neutral${args}`,
  );
  await holdMotionStill(page);
  await expect(page.locator('html')).toHaveCSS('color-scheme', mode);
}

async function focusWithBlendedFill(
  page: Page,
  input: Locator,
  shell: Locator,
) {
  await expect(input).toBeVisible();
  const rest = await shell.evaluate(node => {
    const style = getComputedStyle(node);
    node.style.setProperty(
      '--color-accent-muted',
      style.backgroundColor,
      'important',
    );
    return style.borderTopColor;
  });
  await expect(shell).toHaveCSS('outline-style', 'none');
  await page.keyboard.press('Tab');
  await expect(input).toBeFocused();
  await expect(shell).toHaveCSS('outline-style', 'solid');
  await expect(shell).toHaveCSS('box-shadow', 'none');
  return rest;
}

async function focusPaint(shell: Locator) {
  return shell.evaluate(node => {
    const style = getComputedStyle(node);
    let outside = 'rgba(0, 0, 0, 0)';
    for (
      let ancestor = node.parentElement;
      ancestor != null && outside === 'rgba(0, 0, 0, 0)';
      ancestor = ancestor.parentElement
    ) {
      outside = getComputedStyle(ancestor).backgroundColor;
    }
    return {
      border: style.borderTopColor,
      color: style.outlineColor,
      offset: Number.parseFloat(style.outlineOffset),
      width: Number.parseFloat(style.outlineWidth),
      inside: style.backgroundColor,
      outside,
    };
  });
}

async function attachFocus(page: Page) {
  await test.info().attach('Focused field in context', {
    body: await page.locator('#storybook-root').screenshot(),
    contentType: 'image/png',
  });
}

for (const mode of ['light', 'dark'] as const) {
  for (const {story, label, message} of statuses) {
    test(`${story} changes to one focus edge and keeps its status cue in ${mode}`, async ({
      page,
    }) => {
      await open(page, story, mode);
      const input = page.getByRole('textbox', {name: label, exact: true});
      const shell = page.locator('.astryx-text-input').filter({has: input});
      const icon = shell.locator('.astryx-input-status-icon');
      const statusMessage = page.getByText(message, {exact: true});
      await expect(icon).toBeVisible();
      await expect(statusMessage).toBeVisible();
      const rest = await focusWithBlendedFill(page, input, shell);
      const paint = await focusPaint(shell);
      expect(paint.border).not.toBe(rest);
      expect(paint.border).toBe(paint.color);
      expect(paint.width).toBeGreaterThan(0);
      expect(paint.offset).toBe(-paint.width);
      expect(contrastRatio(paint.color, paint.inside)).toBeGreaterThanOrEqual(
        3,
      );
      await expect(icon).toBeVisible();
      await expect(statusMessage).toBeVisible();
      await attachFocus(page);
      await page.keyboard.press('Tab');
      await expect(input).not.toBeFocused();
      await expect(shell).toHaveCSS('border-top-color', rest);
    });
  }

  test(`detached status without a message keeps its border and outer focus outline in ${mode}`, async ({
    page,
  }) => {
    await open(
      page,
      'status-without-message',
      mode,
      '&args=statusVariant:detached',
    );
    const input = page.getByRole('textbox', {name: 'Field', exact: true});
    const shell = page.locator('.astryx-text-input').filter({has: input});
    await expect(shell.locator('.astryx-input-status-icon')).toHaveCount(0);
    await expect(page.locator('.astryx-field-status')).toHaveCount(0);
    const rest = await focusWithBlendedFill(page, input, shell);
    const paint = await focusPaint(shell);
    expect(paint.border).toBe(rest);
    expect(paint.offset).toBeGreaterThan(0);
    expect(contrastRatio(paint.color, paint.outside)).toBeGreaterThanOrEqual(3);
    await attachFocus(page);
  });
}
