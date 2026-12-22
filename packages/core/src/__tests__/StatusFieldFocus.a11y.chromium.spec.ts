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
  'MultiSelector',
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
 * Focuses each tab stop of one field in turn: its editors first, then every
 * other control, each reached from the field's first editor, because some
 * fields send focus that enters from outside to their editor. Reports whether
 * the field's own wrappers (the bordered ancestor of each editor) paint
 * differently from the field at rest, and whether the stop shows its own
 * indicator.
 */
async function paintAtEachStop(
  page: Page,
  field: string,
  markBefore?: MarkBefore,
): Promise<FocusPaint[]> {
  return page.evaluate(
    ([name, before]) => {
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
      // A stop is an editor when it carries the mark or sits inside the
      // marked element, as a Typeahead token's button does.
      const editorStops = new Set(
        stops.filter(element => element.closest(editor) != null),
      );
      const ordered = [
        ...stops.filter(element => editorStops.has(element)),
        ...stops.filter(element => !editorStops.has(element)),
      ];
      // Control run: put each editor stop's attribute back to what it was
      // before this change, to prove the check catches the bug.
      for (const element of editorStops) {
        const marked = element.closest<HTMLElement>(editor);
        if (before === 'absent') {
          marked?.removeAttribute('data-astryx-focus-owner');
        } else if (before === 'owner') {
          marked?.setAttribute('data-astryx-focus-owner', '');
        }
      }
      (document.activeElement as HTMLElement | null)?.blur();
      const rest = paint();
      const firstEditor = ordered.find(element => editorStops.has(element));
      const outline = (element: HTMLElement) => {
        const style = getComputedStyle(element);
        return style.outlineStyle !== 'none' &&
          Number.parseFloat(style.outlineWidth) > 0
          ? `${style.outlineStyle} ${style.outlineWidth} ${style.outlineColor}`
          : 'none';
      };
      return ordered.map(stop => {
        if (!editorStops.has(stop)) {
          firstEditor?.focus();
        }
        const before = [stop, ...wrappers].map(outline);
        stop.focus({focusVisible: true});
        const now = paint();
        const kept = document.activeElement === stop;
        const after = [stop, ...wrappers].map(outline);
        const ownChanged =
          after.some((each, i) => each !== before[i] && each !== 'none') ||
          getComputedStyle(stop).boxShadow !== 'none';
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
    },
    [field, markBefore ?? null] as const,
  );
}

/**
 * The editor mark each newly marked field had before this change: none, or
 * the plain focus-owner mark.
 */
type MarkBefore = 'absent' | 'owner';

/**
 * Control runs for the fields this change newly marks. Each one restores the
 * old mark in the page and expects the old bug, so the main cases are known
 * to catch it. These are not intended behavior.
 */
const CONTROLS: ReadonlyArray<{
  field: string;
  markBefore: MarkBefore;
  bug: 'editor-loses-ring' | 'inner-button-lights-field';
}> = [
  {
    field: 'Typeahead with value',
    markBefore: 'absent',
    bug: 'editor-loses-ring',
  },
  {field: 'Selector', markBefore: 'owner', bug: 'inner-button-lights-field'},
  {
    field: 'MultiSelector',
    markBefore: 'absent',
    bug: 'inner-button-lights-field',
  },
];

for (const control of CONTROLS) {
  test(`control, old mark restored: ${control.field} shows the old bug`, async ({
    page,
  }) => {
    await open(page);
    const stops = await paintAtEachStop(
      page,
      control.field,
      control.markBefore,
    );
    if (control.bug === 'editor-loses-ring') {
      const editors = stops.filter(stop => stop.isEditor);
      expect(editors.length, 'editor stops').toBeGreaterThan(0);
      expect(
        editors.some(stop => !stop.shadowChanged),
        'an editor stop with no field ring',
      ).toBe(true);
    } else {
      expect(
        stops.some(stop => !stop.isEditor && stop.shadowChanged),
        'an inner button that lights the field',
      ).toBe(true);
    }
  });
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
