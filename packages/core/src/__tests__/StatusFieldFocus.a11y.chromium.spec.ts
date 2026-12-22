// Copyright (c) Meta Platforms, Inc. and affiliates.
// @pr-a11y scope ^packages/core/src/(TextInput|TextArea|NumberInput|Typeahead|Selector|MultiSelector|Tokenizer|PowerSearch|DateInput|DateRangeInput|DateTimeInput|TimeInput)/ ^packages/core/src/Field/inputStyles ^packages/core/src/privateAttributes/focusOwner ^apps/storybook/stories/StatusFieldFocusA11y

/**
 * @file StatusFieldFocus.a11y.chromium.spec.ts
 * @input The built "A11y/StatusFieldFocus" story: every Core field that
 *   applies the shared status focus styles, with an error status as a tooltip
 *   button and a clear button where it has one, in real Chromium, with and
 *   without forced colors
 * @output Browser evidence for `family:input-fields` FR8a: a status field's
 *   own wrapper changes its paint (the inset ring, or in forced colors its
 *   edge) while its editor has focus, and never while its clear, calendar or
 *   status button, or a token inside it, has focus; and every one of those
 *   controls keeps a visible indicator of its own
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
  'Typeahead with value',
  'Selector',
  'Selector empty',
  'MultiSelector',
  'MultiSelector empty',
  'Tokenizer empty',
  'Tokenizer collapsed',
  'Tokenizer',
  'Tokenizer sheet',
  'PowerSearch',
  'PowerSearch with filter',
  'PowerSearch collapsed',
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
  // The field's border and shadow transition; reduced motion makes the
  // focused paint readable at once.
  await page.emulateMedia({reducedMotion: 'reduce'});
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
  /** Whether focus stayed on the stop. */
  readonly kept: boolean;
  /** Whether the stop, or a wrapper that rings for it, shows an indicator. */
  readonly indicated: boolean;
}

/**
 * Focuses each tab stop of one field in turn, as the keyboard reaches it.
 * Reports whether the field's own wrappers (the bordered ancestor of each
 * editor) paint differently from the field at rest, and whether the stop
 * shows its own indicator.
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
    // A tab stop the person can reach: laid out, not hidden, and not in an
    // inert copy, such as the measuring copy of a collapsed Tokenizer's
    // tokens.
    const visible = (element: HTMLElement) =>
      element.getClientRects().length > 0 &&
      getComputedStyle(element).visibility !== 'hidden' &&
      element.closest('[inert]') == null;
    const wrappers = new Set<HTMLElement>();
    const isControl = (element: HTMLElement) =>
      element.matches('input, textarea, button');
    for (const element of root.querySelectorAll<HTMLElement>(editor)) {
      // A marked box that is its own tab stop, such as a collapsed
      // Tokenizer, is its own wrapper.
      let node: HTMLElement | null =
        !isControl(element) && element.tabIndex >= 0
          ? element
          : element.parentElement;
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
        'input:not([type="hidden"]), textarea, button, [tabindex]',
      ),
    ].filter(element => element.tabIndex >= 0 && visible(element));
    // A stop is an editor when it carries the mark, or sits inside a marked
    // element that is not a tab stop itself, as a Typeahead token's button
    // does. A Remove button inside a collapsed Tokenizer is not one.
    const isEditorStop = (element: HTMLElement) => {
      if (element.matches(editor)) {
        return true;
      }
      const marked = element.parentElement?.closest<HTMLElement>(editor);
      return marked != null && marked.tabIndex < 0;
    };
    const editorStops = new Set(stops.filter(isEditorStop));
    const firstEditor = stops.find(element => editorStops.has(element));
    // A field whose editor is the box itself, such as a collapsed Tokenizer,
    // expands when the box takes focus. Its inner buttons are reached from
    // outside, as Shift+Tab does, before the box expands. Every other field's
    // inner buttons are reached from the editor, as Tab does.
    const isBoxEditor = firstEditor != null && !isControl(firstEditor);
    const editorsFirst = [
      ...stops.filter(element => editorStops.has(element)),
      ...stops.filter(element => !editorStops.has(element)),
    ];
    const ordered = isBoxEditor ? [...editorsFirst].reverse() : editorsFirst;
    (document.activeElement as HTMLElement | null)?.blur();
    const rest = paint();
    const outline = (element: HTMLElement) => {
      const style = getComputedStyle(element);
      return style.outlineStyle !== 'none' &&
        Number.parseFloat(style.outlineWidth) > 0
        ? `${style.outlineStyle} ${style.outlineWidth} ${style.outlineColor}`
        : 'none';
    };
    // The stop and its ancestors inside the field: where its own indicator
    // draws, on the stop or on a wrapper that rings for it.
    const indicatorHosts = (stop: HTMLElement) => {
      const hosts: HTMLElement[] = [];
      for (
        let node: HTMLElement | null = stop;
        node != null && node !== root;
        node = node.parentElement
      ) {
        hosts.push(node);
      }
      return hosts;
    };
    const indicator = (element: HTMLElement) =>
      `${outline(element)} ${getComputedStyle(element).boxShadow}`;
    return ordered.map(stop => {
      (document.activeElement as HTMLElement | null)?.blur();
      if (!isBoxEditor && !editorStops.has(stop)) {
        firstEditor?.focus();
      }
      const hosts = indicatorHosts(stop);
      const before = hosts.map(indicator);
      stop.focus({focusVisible: true});
      const now = paint();
      const kept = document.activeElement === stop;
      const ownChanged = hosts.some((host, i) => indicator(host) !== before[i]);
      stop.blur();
      return {
        focused: `${stop.tagName.toLowerCase()} "${stop.getAttribute('aria-label') ?? (stop.textContent ?? '').trim().slice(0, 20)}"`,
        isEditor: editorStops.has(stop),
        shadowChanged: now.some((each, i) => each.shadow !== rest[i].shadow),
        edgeChanged: now.some((each, i) => each.edge !== rest[i].edge),
        kept,
        indicated:
          ownChanged || now.some((each, i) => each.shadow !== rest[i].shadow),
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
      expect(stop.kept, `focus stays on ${stop.focused}`).toBe(true);
      expect(stop.shadowChanged, `ring while ${stop.focused} has focus`).toBe(
        false,
      );
    }
    for (const stop of stops) {
      expect(stop.indicated, `indicator while ${stop.focused} has focus`).toBe(
        true,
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
