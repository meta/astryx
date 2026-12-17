// Copyright (c) Meta Platforms, Inc. and affiliates.
// @pr-a11y scope core/Calendar core/DateRangeInput ^apps/storybook/stories/NeutralDateSelection ^packages/(themes/neutral|cli/assets/templates/themes/neutral)/

/**
 * @file NeutralDateSelection.a11y.chromium.spec.ts
 * @input A Neutral Calendar range and stock date presets in both layouts
 * @output Rendered selection and hover cues, including preset layout stability
 * @position Browser proof for Neutral date range and preset design
 */

import {
  expect,
  test,
  type Locator,
  type Page,
} from '@astryxdesign/a11y-spec/playwright';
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

async function openStory(
  page: Page,
  story: string,
  mode: 'light' | 'dark',
  theme: 'neutral' | 'stone' = 'neutral',
) {
  await page.goto(
    `${storybook.origin}/iframe.html?id=core-neutraldateselection--${story}&viewMode=story&globals=colorMode:${mode};astryxTheme:${theme}`,
  );
  await expect(page.locator('html')).toHaveCSS('color-scheme', mode);
}

async function tokenColor(locator: Locator, token: string) {
  return locator.evaluate((node, name) => {
    const probe = document.createElement('span');
    probe.style.color = `var(${name})`;
    node.appendChild(probe);
    const color = getComputedStyle(probe).color;
    probe.remove();
    return color;
  }, token);
}

async function attach(name: string, subject: Locator) {
  await test.info().attach(name, {
    body: await subject.screenshot({animations: 'disabled'}),
    contentType: 'image/png',
  });
}

for (const mode of ['light', 'dark'] as const) {
  test(`Calendar dates keep range and hover distinct in ${mode}`, async ({
    page,
  }) => {
    await openStory(page, 'range', mode);
    await page.mouse.move(0, 0);
    const calendar = page.locator('.astryx-calendar');
    const day = (date: number) =>
      calendar.locator(`button[data-date="2026-01-${date}"]`);
    const interior = day(15);
    const rest = day(21);
    const disabledInterior = day(16);
    const disabled = day(22);
    const primary = await tokenColor(rest, '--color-text-primary');
    const secondary = await tokenColor(rest, '--color-text-secondary');
    const onAccent = await tokenColor(rest, '--color-on-accent');
    const accent = await tokenColor(rest, '--color-accent');
    const muted = await tokenColor(rest, '--color-accent-muted');
    await expect(interior).toHaveCSS('font-weight', '600');
    await expect(interior).toHaveCSS('color', primary);
    for (const endpoint of [day(10), day(20)]) {
      await expect(endpoint).toHaveCSS('font-weight', '600');
      await expect(endpoint).toHaveCSS('color', onAccent);
      await expect(endpoint).toHaveCSS('background-color', accent);
    }
    await expect(rest).toHaveCSS('font-weight', '400');
    await expect(rest).toHaveCSS('color', secondary);
    const bands = calendar.locator('.astryx-calendar-range');
    await expect(bands.first()).toHaveCSS('background-color', muted);
    await attach('Committed range at rest', calendar);
    await rest.hover();
    await expect(rest).toHaveCSS('font-weight', '600');
    await expect(rest).toHaveCSS('color', primary);
    await expect(rest.locator('..')).not.toHaveAttribute(
      'aria-selected',
      'true',
    );
    await interior.hover();
    await expect(interior).toHaveCSS('font-weight', '600');
    await expect(interior).toHaveCSS('color', primary);
    await day(20).hover();
    await expect(day(20)).toHaveCSS('font-weight', '600');
    await expect(day(20)).toHaveCSS('color', onAccent);
    await expect(day(20)).toHaveCSS('background-color', accent);
    await expect(disabledInterior).toHaveAttribute('data-in-range', 'in-range');
    for (const unavailable of [disabled, disabledInterior]) {
      await expect(unavailable).toHaveAttribute('aria-disabled', 'true');
      await unavailable.hover();
      await expect(unavailable).toHaveCSS('font-weight', '400');
      await expect(unavailable).toHaveCSS('color', primary);
    }
    await page.mouse.move(0, 0);
    await page.addStyleTag({
      content:
        '.astryx-calendar-range { background-color: transparent !important; }',
    });
    await expect(interior).toHaveCSS('font-weight', '600');
    await expect(rest).toHaveCSS('font-weight', '400');
    await attach('Range with only the band fill hidden', calendar);
  });

  for (const layout of ['row', 'sidebar'] as const) {
    test(`Date preset ${layout} stays stable on hover and selection in ${mode}`, async ({
      page,
    }) => {
      await openStory(page, `preset-${layout}`, mode);
      await page.mouse.move(0, 0);
      const group = page.getByRole('group', {name: 'Preset date ranges'});
      const initial = group.getByRole('button', {
        name: 'Last 7 days',
        exact: true,
      });
      const rest = group.getByRole('button', {
        name: 'Last 14 days through the reporting date',
        exact: true,
      });
      const disabled = group.getByRole('button', {
        name: 'Last 30 days',
        exact: true,
      });
      await expect(group.getByRole('button')).toHaveText([
        'Last 7 days',
        'Last 14 days through the reporting date',
        'Last 30 days',
      ]);
      await page.evaluate(async () => {
        await document.fonts.ready;
      });
      const boxes = async () =>
        group.getByRole('button').evaluateAll(buttons =>
          buttons.map(button => {
            const {x, y, width, height} = button.getBoundingClientRect();
            return {x, y, width, height};
          }),
        );
      await expect(initial).toHaveAttribute('aria-current', 'true');
      await expect(initial).toHaveCSS('font-weight', '600');
      await expect(rest).toHaveCSS('font-weight', '400');
      const primary = await tokenColor(rest, '--color-text-primary');
      const disabledColor = await tokenColor(disabled, '--color-text-disabled');
      const before = await boxes();
      await initial.hover();
      await expect(initial).toHaveCSS('color', primary);
      expect.soft(await boxes()).toEqual(before);
      await rest.hover();
      await expect(rest).toHaveCSS('font-weight', '600');
      await expect(rest).toHaveCSS('color', primary);
      await expect(rest).not.toHaveAttribute('aria-current', 'true');
      expect.soft(await boxes()).toEqual(before);
      await attach('Date preset hovered', group);
      await disabled.hover();
      await expect(disabled).toHaveAttribute('aria-disabled', 'true');
      await expect(disabled).toHaveCSS('font-weight', '400');
      await expect(disabled).toHaveCSS('color', disabledColor);
      await rest.click();
      await page.mouse.move(0, 0);
      await expect(rest).toHaveAttribute('aria-current', 'true');
      await expect(rest).toHaveCSS('font-weight', '600');
      await expect(initial).toHaveCSS('font-weight', '400');
      expect.soft(await boxes()).toEqual(before);
      await attach('Date preset selected', group);
      if (layout === 'row') {
        await page.getByRole('button', {name: 'Disable presets'}).click();
        await expect(rest).toHaveAttribute('aria-current', 'true');
        await expect(rest).toHaveAttribute('aria-disabled', 'true');
        await expect(rest).toHaveCSS('color', disabledColor);
        const disabledBoxes = await boxes();
        await rest.hover();
        await expect(rest).toHaveCSS('font-weight', '400');
        await expect(rest).toHaveCSS('color', disabledColor);
        expect(await boxes()).toEqual(disabledBoxes);
      }
    });
  }
}

test('Stone chips keep their intrinsic widths', async ({page}) => {
  await openStory(page, 'preset-row', 'light', 'stone');
  const buttons = page
    .getByRole('group', {name: 'Preset date ranges'})
    .getByRole('button');
  await expect(buttons).toHaveCount(3);
  await page.evaluate(async () => {
    await document.fonts.ready;
  });
  const sizes = await buttons.evaluateAll(nodes =>
    nodes.map(node => {
      const label = document.createRange();
      label.selectNodeContents(node);
      const css = getComputedStyle(node);
      const inset =
        Number.parseFloat(css.paddingInlineStart) +
        Number.parseFloat(css.paddingInlineEnd) +
        Number.parseFloat(css.borderInlineStartWidth) +
        Number.parseFloat(css.borderInlineEndWidth);
      return {
        width: node.getBoundingClientRect().width,
        intrinsic: label.getBoundingClientRect().width + inset,
      };
    }),
  );
  for (const {width, intrinsic} of sizes) {
    expect(width).toBeCloseTo(intrinsic, 0);
  }
});
