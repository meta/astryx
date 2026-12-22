// Copyright (c) Meta Platforms, Inc. and affiliates.
// @pr-a11y scope ^packages/core/src/(TextInput|TextArea|NumberInput|Typeahead|Tokenizer|PowerSearch|DateInput|DateRangeInput|DateTimeInput|TimeInput)/ ^packages/core/src/Field/inputStyles ^packages/core/src/privateAttributes/focusOwner ^apps/storybook/stories/StatusFieldFocusA11y

/**
 * @file StatusFieldFocus.a11y.chromium.spec.ts
 * @input The built "A11y/StatusFieldFocus" story: every Core field that
 *   applies the shared status focus styles, with an error status as a tooltip
 *   button and a clear button where it has one, in real Chromium, with and
 *   without forced colors
 * @output Browser evidence for `family:input-fields` FR8a: a status field's
 *   own wrapper changes its paint (the inset ring, or in forced colors its
 *   edge) while its editor has focus, and never while its clear, calendar or
 *   status button, or a token inside it, has focus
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
  /** Whether a field wrapper's box shadow differs from the field at rest. */
  readonly shadowChanged: boolean;
  /** Whether a field wrapper's border or outline differs from the field at rest. */
  readonly edgeChanged: boolean;
}

/**
 * Focuses each tab stop of one field in turn: its editors first, then every
 * other control. Reports whether the field's own wrappers (the bordered
 * ancestor of each editor) paint differently from the field at rest.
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
    const visible = (element: HTMLElement) =>
      element.getClientRects().length > 0;
    const wrappers = new Set<HTMLElement>();
    for (const element of root.querySelectorAll<HTMLElement>(editor)) {
      let node: HTMLElement | null = element.parentElement;
      while (node != null && node !== root) {
        const style = getComputedStyle(node);
        if (
          style.borderTopStyle === 'solid' &&
          Number.parseFloat(style.borderTopWidth) > 0
        ) {
          wrappers.add(node);
          break;
        }
        node = node.parentElement;
      }
    }
    const paint = () =>
      [...wrappers].map(wrapper => {
        const style = getComputedStyle(wrapper);
        return {
          shadow: style.boxShadow,
          edge: `${style.borderTopColor} ${style.outlineStyle} ${style.outlineColor}`,
        };
      });
    const stops = [
      ...root.querySelectorAll<HTMLElement>(
        'input:not([type="hidden"]), textarea, button',
      ),
    ].filter(element => element.tabIndex >= 0 && visible(element));
    const ordered = [
      ...stops.filter(element => element.matches(editor)),
      ...stops.filter(element => !element.matches(editor)),
    ];
    (document.activeElement as HTMLElement | null)?.blur();
    const rest = paint();
    return ordered.map(stop => {
      stop.focus();
      const now = paint();
      stop.blur();
      return {
        focused: `${stop.tagName.toLowerCase()} "${stop.getAttribute('aria-label') ?? (stop.textContent ?? '').trim().slice(0, 20)}"`,
        isEditor: stop.matches(editor),
        shadowChanged: now.some((each, i) => each.shadow !== rest[i].shadow),
        edgeChanged: now.some((each, i) => each.edge !== rest[i].edge),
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
      expect(stop.shadowChanged, `ring while ${stop.focused} has focus`).toBe(
        true,
      );
    }
    for (const stop of others) {
      expect(stop.shadowChanged, `ring while ${stop.focused} has focus`).toBe(
        false,
      );
    }
  });

  test(`${field}: in forced colors, only its editor changes the field's edge`, async ({
    page,
  }) => {
    await page.emulateMedia({forcedColors: 'active'});
    await open(page);
    const stops = await paintAtEachStop(page, field);

    for (const stop of stops.filter(each => each.isEditor)) {
      expect(stop.edgeChanged, `edge while ${stop.focused} has focus`).toBe(
        true,
      );
    }
    for (const stop of stops.filter(each => !each.isEditor)) {
      expect(stop.edgeChanged, `edge while ${stop.focused} has focus`).toBe(
        false,
      );
    }
  });
}
