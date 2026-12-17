// Copyright (c) Meta Platforms, Inc. and affiliates.
// @pr-a11y scope core/Field core/TextInput core/TextArea core/DateInput ^packages/core/src/privateAttributes/focusOwner ^apps/storybook/stories/(TextInput|TextArea|DateInput)\.stories ^packages/(themes/neutral|cli/assets/templates/themes/neutral)/

/**
 * @file StatusFieldFocus.a11y.chromium.spec.ts
 * @input Adjacent ordinary and status fields in the Neutral theme
 * @output Matching painted keyboard focus edges with visible status cues
 * @position Browser regression for focus paint and ownership
 */

// @ts-expect-error -- pngjs ships no declarations; runtime support is pinned.
import {PNG} from 'pngjs';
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

const pairs = [
  {name: 'error', icon: true, message: true},
  {name: 'warning', icon: true, message: true},
  {name: 'success', icon: true, message: true},
  {name: 'detached', icon: false, message: true},
  {name: 'tooltip', icon: true, message: false},
  {name: 'notes', icon: true, message: false},
  {name: 'date', icon: true, message: true},
] as const;

type Pair = (typeof pairs)[number];
type Mode = 'light' | 'dark';

let storybook: StaticServer;
test.beforeAll(async () => {
  storybook = await serveStorybook(
    process.env.ASTRYX_STORYBOOK_DIR ?? DEFAULT_STORYBOOK_DIR,
  );
});
test.afterAll(async () => storybook?.close());

async function open(
  page: Page,
  story: string,
  mode: Mode,
  component = 'textinput',
) {
  await page.goto(
    `${storybook.origin}/iframe.html?id=core-${component}--${story}&viewMode=story&globals=colorMode:${mode};astryxTheme:neutral`,
  );
  await holdMotionStill(page);
  await expect(page.locator('html')).toHaveCSS('color-scheme', mode);
}

async function tabTo(page: Page, input: Locator) {
  await expect(input).toBeVisible();
  for (let count = 0; count < 24; count++) {
    await page.keyboard.press('Tab');
    if (await input.evaluate(node => node.matches(':focus-visible'))) {
      return;
    }
  }
  await expect(input.and(page.locator(':focus-visible'))).toBeFocused();
}

async function stroke(shell: Locator) {
  return shell.evaluate(node => {
    const css = getComputedStyle(node);
    return {
      color: css.borderTopColor,
      width: css.borderTopWidth,
      style: css.borderTopStyle,
      shadow: css.boxShadow,
      outline: css.outlineStyle,
    };
  });
}

async function topEdge(shell: Locator) {
  const png = PNG.sync.read(await shell.screenshot({scale: 'css'}));
  const center = Math.floor(png.width / 2);
  // Sample across the border and inner paint, away from corners and text.
  return Array.from({length: 6}, (_, row) => {
    const i = (row * png.width + center) * 4;
    return Array.from(png.data.subarray(i, i + 3));
  });
}

async function verifyPair(page: Page, pair: Pair) {
  const role = pair.name === 'date' ? 'combobox' : 'textbox';
  const shellClass =
    pair.name === 'date'
      ? '.astryx-date-input'
      : pair.name === 'notes'
        ? '.astryx-text-area'
        : '.astryx-text-input';
  const ordinary = page.getByRole(role, {
    name: `Ordinary ${pair.name}`,
    exact: true,
  });
  const status = page.getByRole(role, {
    name: `Status ${pair.name}`,
    exact: true,
  });
  const ordinaryShell = page.locator(shellClass).filter({has: ordinary});
  const statusShell = page.locator(shellClass).filter({has: status});
  const icon = statusShell.locator('.astryx-input-status-icon');
  const message = page
    .locator('.astryx-field')
    .filter({has: status})
    .locator('.astryx-field-status');
  async function expectCues() {
    if (pair.icon) {
      await expect(icon).toBeVisible();
    } else {
      await expect(icon).toHaveCount(0);
    }
    if (pair.message) {
      await expect(message).toHaveText('Check this value');
    } else {
      await expect(message).toHaveCount(0);
    }
    if (pair.message) {
      await expect(message).toBeVisible();
    }
  }
  await expect(status).toBeVisible();
  await expectCues();
  const rest = (await stroke(statusShell)).color;

  await tabTo(page, ordinary);
  const ordinaryStroke = await stroke(ordinaryShell);
  const ordinaryPixels = await topEdge(ordinaryShell);
  await tabTo(page, status);
  expect(await stroke(statusShell)).toEqual(ordinaryStroke);
  expect(ordinaryStroke.outline).toBe('none');
  const statusPixels = await topEdge(statusShell);
  expect(statusPixels).toEqual(ordinaryPixels);
  await expectCues();

  await page.keyboard.press('Tab');
  await expect(status).not.toBeFocused();
  await expect(statusShell).toHaveCSS('border-top-color', rest);
  return statusPixels[0];
}

for (const mode of ['light', 'dark'] as const) {
  for (const pair of pairs) {
    test(`${pair.name} status matches the ordinary focus edge in ${mode}`, async ({
      page,
    }) => {
      await open(page, 'status-focus-comparison', mode);
      await verifyPair(page, pair);
    });
  }

  test(`detached status without a message retains the outer fallback in ${mode}`, async ({
    page,
  }) => {
    await open(page, 'detached-status-without-message', mode);
    const input = page.getByRole('textbox', {name: 'Field', exact: true});
    const shell = page.locator('.astryx-text-input').filter({has: input});
    const field = page.locator('.astryx-field').filter({has: input});
    await expect(input).toBeVisible();
    await expect(shell.locator('.astryx-input-status-icon')).toHaveCount(0);
    await expect(field.locator('.astryx-field-status')).toHaveCount(0);
    const rest = (await stroke(shell)).color;
    await expect(shell).toHaveCSS('outline-style', 'none');
    await tabTo(page, input);
    await expect(shell).toHaveCSS('outline-style', 'solid');
    await expect(shell).toHaveCSS('border-top-color', rest);
    await expect(shell).toHaveCSS('box-shadow', 'none');
    expect(
      await shell.evaluate(node =>
        parseFloat(getComputedStyle(node).outlineOffset),
      ),
    ).toBeGreaterThan(0);
  });

  test(`Clear keeps focus without lighting its TextInput in ${mode}`, async ({
    page,
  }) => {
    await open(page, 'clearable-with-status', mode);
    const input = page.getByRole('textbox', {name: 'Email', exact: true});
    const shell = page.locator('.astryx-text-input').filter({has: input});
    const button = shell.getByRole('button', {name: 'Clear Email'});
    await expect(input).toBeVisible();
    const rest = (await stroke(shell)).color;
    await tabTo(page, input);
    await page.keyboard.press('Tab');
    await expectOnlyButtonFocus(shell, button, rest);
  });

  test(`the calendar button does not light the pointer DateInput in ${mode}`, async ({
    page,
  }) => {
    await open(page, 'with-error-status', mode, 'dateinput');
    const input = page.getByRole('combobox', {name: 'Event date'});
    const shell = page.locator('.astryx-date-input').filter({has: input});
    const button = shell.getByRole('button', {name: 'Open calendar'});
    await expect(button).toBeVisible();
    const rest = (await stroke(shell)).color;
    await page.keyboard.press('Tab');
    await expectOnlyButtonFocus(shell, button, rest);
  });

  test(`the status tooltip button keeps its own indicator in ${mode}`, async ({
    page,
  }) => {
    await open(page, 'status-variant-comparison', mode);
    const input = page.getByRole('textbox', {name: /^Tooltip/});
    const shell = page.locator('.astryx-text-input').filter({has: input});
    const button = shell.getByRole('button');
    await expect(button).toBeVisible();
    const rest = (await stroke(shell)).color;
    await tabTo(page, input);
    await page.keyboard.press('Tab');
    await expectOnlyButtonFocus(shell, button, rest);
  });
}

async function expectOnlyButtonFocus(
  shell: Locator,
  button: Locator,
  rest: string,
) {
  await expect(button).toBeFocused();
  await expect(button).toHaveCSS('outline-style', 'solid');
  await expect(shell).toHaveCSS('outline-style', 'none');
  await expect(shell).toHaveCSS('box-shadow', 'none');
  await expect(shell).toHaveCSS('border-top-color', rest);
}

test('a status focus edge matches the ordinary edge and paints system Highlight in forced colors', async ({
  page,
}) => {
  await page.emulateMedia({forcedColors: 'active'});
  await open(page, 'status-focus-comparison', 'light');
  expect(
    await page.evaluate(() => matchMedia('(forced-colors: active)').matches),
  ).toBe(true);
  await page.evaluate(() => {
    const swatch = document.createElement('div');
    swatch.id = 'system-highlight';
    Object.assign(swatch.style, {
      position: 'fixed',
      right: '0',
      bottom: '0',
      width: '12px',
      height: '12px',
      backgroundColor: 'Highlight',
    });
    document.body.append(swatch);
  });
  const highlight = (await topEdge(page.locator('#system-highlight')))[0];
  expect(await verifyPair(page, pairs[0])).toEqual(highlight);
});
