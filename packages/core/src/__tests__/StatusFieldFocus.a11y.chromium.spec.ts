// Copyright (c) Meta Platforms, Inc. and affiliates.
// @pr-a11y scope ^packages/core/src/(TextInput|TextArea|NumberInput|Typeahead|Tokenizer|PowerSearch|DateInput|DateRangeInput|DateTimeInput|TimeInput)/ ^packages/core/src/Field/inputStyles ^packages/core/src/privateAttributes/focusOwner ^apps/storybook/stories/StatusFieldFocusA11y

/**
 * @file StatusFieldFocus.a11y.chromium.spec.ts
 * @input The built "A11y/StatusFieldFocus" story: every Core field that
 *   applies the shared status focus styles, with an error status as a tooltip
 *   button and a clear button where it has one, in real Chromium, with and
 *   without forced colors
 * @output Browser evidence for `family:input-fields` FR8a: a status field
 *   draws its focus paint (the inset ring, or a Highlight border in forced
 *   colors) while its editor has focus, and never while its clear, calendar
 *   or status button has focus
 * @position Regression proof for fieldStatusFocusStyles in
 *   privateAttributes/focusOwner
 */

import {expect, test, type Page} from '@astryxdesign/a11y-spec/playwright';
import {
  DEFAULT_STORYBOOK_DIR,
  serveStorybook,
  type StaticServer,
} from '@astryxdesign/a11y-spec/storybook';

const FIELDS = [
  'TextInput',
  'TextArea',
  'NumberInput',
  'Typeahead',
  'Tokenizer',
  'Tokenizer sheet',
  'PowerSearch',
  'PowerSearch sheet',
  'DateInput',
  'DateInput sheet',
  'DateInput native',
  'DateRangeInput',
  'DateTimeInput',
  'DateTimeInput sheet',
  'DateTimeInput native',
  'TimeInput',
  'TimeInput sheet',
  'TimeInput native',
];

let storybook: StaticServer;
test.beforeAll(async () => {
  storybook = await serveStorybook(
    process.env.ASTRYX_STORYBOOK_DIR ?? DEFAULT_STORYBOOK_DIR,
  );
});
test.afterAll(async () => {
  await storybook?.close();
});

async function open(page: Page) {
  await page.setViewportSize({width: 1280, height: 900});
  await page.goto(
    `${storybook.origin}/iframe.html?id=a11y-statusfieldfocus--all-status-fields&viewMode=story`,
  );
  await page.locator('[data-testid^="status-field:"]').first().waitFor();
}

interface FocusPaint {
  readonly focused: string;
  readonly isEditor: boolean;
  /** Elements in the field painting an inset ring, above the rest count. */
  readonly rings: number;
  /** Elements in the field with a Highlight border, above the rest count. */
  readonly highlights: number;
}

/**
 * Focuses each tab stop of one field in turn: its editors first, then every
 * other control. Reports the field's focus paint at each, against the field
 * at rest.
 */
async function paintAtEachStop(
  page: Page,
  field: string,
): Promise<FocusPaint[]> {
  return page.evaluate(name => {
    const root = document.querySelector<HTMLElement>(
      `[data-testid="status-field:${name}"]`,
    );
    if (root == null) {
      throw new Error(`no fixture for ${name}`);
    }
    const editor = '[data-astryx-focus-owner="field-editor"]';
    const stops = [
      ...root.querySelectorAll<HTMLElement>(
        'input:not([type="hidden"]), textarea, button',
      ),
    ].filter(
      element => element.tabIndex >= 0 && element.getClientRects().length > 0,
    );
    const ordered = [
      ...stops.filter(element => element.matches(editor)),
      ...stops.filter(element => !element.matches(editor)),
    ];
    const probe = document.createElement('div');
    probe.style.color = 'Highlight';
    document.body.append(probe);
    const highlight = getComputedStyle(probe).color;
    probe.remove();
    const count = () => {
      let rings = 0;
      let highlights = 0;
      for (const element of [root, ...root.querySelectorAll('*')]) {
        const style = getComputedStyle(element);
        if (style.boxShadow.includes('inset')) {
          rings += 1;
        }
        if (
          style.borderTopStyle !== 'none' &&
          style.borderTopColor === highlight
        ) {
          highlights += 1;
        }
      }
      return {rings, highlights};
    };
    (document.activeElement as HTMLElement | null)?.blur();
    const rest = count();
    return ordered.map(stop => {
      stop.focus();
      const now = count();
      stop.blur();
      return {
        focused: `${stop.tagName.toLowerCase()} "${stop.getAttribute('aria-label') ?? (stop.textContent ?? '').trim().slice(0, 20)}"`,
        isEditor: stop.matches(editor),
        rings: now.rings - rest.rings,
        highlights: now.highlights - rest.highlights,
      };
    });
  }, field);
}

for (const field of FIELDS) {
  test(`${field}: only its editor draws the status field's focus ring`, async ({
    page,
  }) => {
    await open(page);
    const stops = await paintAtEachStop(page, field);
    const editors = stops.filter(stop => stop.isEditor);
    const others = stops.filter(stop => !stop.isEditor);

    expect(editors.length, 'editors in the field').toBeGreaterThan(0);
    expect(others.length, 'clear, calendar or status buttons').toBeGreaterThan(
      0,
    );
    for (const stop of editors) {
      expect(stop.rings, `ring while ${stop.focused} has focus`).toBe(1);
    }
    for (const stop of others) {
      expect(stop.rings, `ring while ${stop.focused} has focus`).toBe(0);
    }
  });

  test(`${field}: in forced colors, only its editor turns the border Highlight`, async ({
    page,
  }) => {
    await page.emulateMedia({forcedColors: 'active'});
    await open(page);
    const stops = await paintAtEachStop(page, field);

    for (const stop of stops.filter(each => each.isEditor)) {
      expect(
        stop.highlights,
        `Highlight border while ${stop.focused} has focus`,
      ).toBeGreaterThan(0);
    }
    for (const stop of stops.filter(each => !each.isEditor)) {
      expect(
        stop.highlights,
        `Highlight border while ${stop.focused} has focus`,
      ).toBe(0);
    }
  });
}
