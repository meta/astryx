// Copyright (c) Meta Platforms, Inc. and affiliates.
// @pr-a11y scope ^packages/themes/neutral/ ^packages/core/src/Field/ ^packages/core/src/Selector/ ^packages/core/src/MultiSelector/ ^packages/core/src/ComplexSelector/ ^packages/core/src/DateInput/ ^packages/core/src/DateRangeInput/ ^packages/core/src/DateTimeInput/ ^packages/core/src/TimeInput/ ^packages/core/src/TextInput/ ^packages/core/src/TextArea/

/**
 * @file NeutralFieldEdges.a11y.chromium.spec.ts
 * @input Built field stories in real Chromium, in the Neutral theme, light
 *   and dark, over each page background a field sits on (AppShell's surface,
 *   the body, a Card)
 * @output Evidence for each field's resting edge under
 *   `design:non-text-contrast` DR3, DR5 and DR6: a field with the softer
 *   edge shows its own indicator at 3:1 or more, and every other field shows
 *   an edge at 3:1 or more
 * @position Regression proof for Neutral's softer field edge; the shared
 *   `--color-border-control` fallback stays at 3:1 (theme-tokens INV13,
 *   checked by theme/contrast.test.ts)
 */

import {expect, test, type Page} from '@astryxdesign/a11y-spec/playwright';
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

const PAGES = [
  '--color-background-surface',
  '--color-background-body',
  '--color-background-card',
] as const;

/** Fields with the softer edge, each identified by its own indicator. */
const SOFT = [
  {target: 'selector', story: 'core-selector--default'},
  {target: 'multi-selector', story: 'core-multiselector--default'},
  {
    target: 'complex-selector',
    story: 'core-complexselector--secondary-variant',
  },
  {target: 'date-input', story: 'core-dateinput--default'},
  {target: 'date-range-input', story: 'core-daterangeinput--default'},
  {target: 'date-time-input', story: 'core-datetimeinput--default'},
  {target: 'time-input', story: 'core-timeinput--default'},
] as const;

/** Fields with no indicator of their own, which keep the 3:1 edge. */
const FULL = [
  {target: 'text-input', story: 'core-textinput--default'},
  {target: 'text-area', story: 'core-textarea--default'},
] as const;

type Rgb = [number, number, number];

function parseRgb(value: string): Rgb {
  const parts = value.match(/[\d.]+/g)?.map(Number) ?? [];
  return [parts[0] ?? 0, parts[1] ?? 0, parts[2] ?? 0];
}

/** `color` painted over the opaque `under`, for a translucent fill. */
function over(color: string, under: string): string {
  const parts = color.match(/[\d.]+/g)?.map(Number) ?? [];
  const alpha = parts[3] ?? 1;
  const base = parseRgb(under);
  const mixed = parseRgb(color).map((channel, i) =>
    Math.round(channel * alpha + base[i] * (1 - alpha)),
  );
  return `rgb(${mixed.join(', ')})`;
}

function luminance([r, g, b]: Rgb): number {
  const channel = (c: number) => {
    const s = c / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

function contrast(a: string, b: string): number {
  const x = luminance(parseRgb(a));
  const y = luminance(parseRgb(b));
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

async function measure(
  browserPage: Page,
  story: string,
  target: string,
  mode: 'light' | 'dark',
  background: string,
) {
  await browserPage.goto(
    `${storybook.origin}/iframe.html?id=${story}&viewMode=story&globals=colorMode:${mode};astryxTheme:neutral`,
  );
  const field = browserPage.locator(`.astryx-${target}`).first();
  await field.waitFor();
  // Paint the page background the field sits on, as AppShell or a Card
  // would, on every ancestor up to the root.
  await browserPage.addStyleTag({
    content: `html, body, #storybook-root, #storybook-root :has(.astryx-${target}) { background: var(${background}) !important; }`,
  });
  const read = await field.evaluate(element => {
    const style = getComputedStyle(element);
    let page: Element | null = element.parentElement;
    let pageColor = 'rgb(255, 255, 255)';
    while (page != null) {
      const color = getComputedStyle(page).backgroundColor;
      if (color !== 'rgba(0, 0, 0, 0)' && color !== 'transparent') {
        pageColor = color;
        break;
      }
      page = page.parentElement;
    }
    const fill = style.backgroundColor;
    const icon = element.querySelector('svg');
    return {
      edge: style.borderTopColor,
      fill,
      page: pageColor,
      icon: icon == null ? null : getComputedStyle(icon).color,
    };
  });
  if (process.env.ASTRYX_EVIDENCE_DIR) {
    await field.screenshot({
      path: `${process.env.ASTRYX_EVIDENCE_DIR}/neutral-${target}-${mode}-${background.replace('--color-background-', '')}.png`,
    });
  }
  return {...read, fill: over(read.fill, read.page)};
}

for (const mode of ['light', 'dark'] as const) {
  for (const background of PAGES) {
    for (const {target, story} of SOFT) {
      test(`${target} shows its own indicator at 3:1 in Neutral ${mode} over ${background}`, async ({
        page,
      }) => {
        const read = await measure(page, story, target, mode, background);
        const icon = read.icon ?? '';
        expect(icon, `${target} renders an indicator`).not.toBe('');
        expect(
          contrast(icon, read.fill),
          `${target} indicator ${read.icon} on ${read.fill}`,
        ).toBeGreaterThanOrEqual(3);
      });
    }
    for (const {target, story} of FULL) {
      test(`${target} shows a 3:1 edge in Neutral ${mode} over ${background}`, async ({
        page,
      }) => {
        const read = await measure(page, story, target, mode, background);
        expect(
          contrast(read.edge, read.page),
          `${target} edge ${read.edge} on ${read.page}`,
        ).toBeGreaterThanOrEqual(3);
      });
    }
  }
}
