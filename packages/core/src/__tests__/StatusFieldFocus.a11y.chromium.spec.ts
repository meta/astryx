// Copyright (c) Meta Platforms, Inc. and affiliates.
// @pr-a11y scope ^packages/core/src/(TextInput|TextArea|NumberInput|FileInput|ComplexSelector|InputGroup|Typeahead|Selector|MultiSelector|Tokenizer|PowerSearch|DateInput|DateRangeInput|DateTimeInput|TimeInput)/ ^packages/richtext/src/RichTextEditor ^packages/core/src/Field/(inputStyles|fieldBox) ^packages/core/src/privateAttributes/focusOwner ^packages/core/src/theme/derivedVarRegistry ^apps/storybook/stories/StatusFieldFocusA11y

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
 *   controls keeps a visible indicator of its own; and that all of
 *   it holds under a theme that sets a border and shadow on `field-box`, and
 *   under one that removes the border, which boxes without a status keep too;
 *   and that each property `field-box` guarantees reaches every box at rest
 * @position Regression proof for fieldStatusFocusStyles in
 *   privateAttributes/focusOwner
 */

import {expect, test, type Page} from '@astryxdesign/a11y-spec/playwright';
import {
  DEFAULT_STORYBOOK_DIR,
  serveStorybook,
  type StaticServer,
} from '@astryxdesign/a11y-spec/storybook';

/** Each fixture, by the name the story gives it. */
const FIELDS = [
  'TextInput',
  'TextArea',
  'NumberInput',
  'Typeahead',
  'Typeahead with value',
  'Selector',
  'MultiSelector',
  'Tokenizer collapsed',
  'Tokenizer',
  'Tokenizer with a field in endContent',
  'Tokenizer sheet',
  'PowerSearch',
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

/**
 * Fields outside Core that apply the exported status styles and mark no box.
 * They keep their focus paint for any focus inside them, a nested Core
 * field's included.
 */
const UNMARKED_FIELDS = ['RichTextEditor with toolbar'];

let storybook: StaticServer;
test.beforeAll(async () => {
  storybook = await serveStorybook(
    process.env.ASTRYX_STORYBOOK_DIR ?? DEFAULT_STORYBOOK_DIR,
  );
});
test.afterAll(async () => {
  await storybook?.close();
});

async function open(page: Page, story: Story) {
  // The field's border and shadow transition; reduced motion makes the
  // focused paint readable at once.
  await page.emulateMedia({reducedMotion: 'reduce'});
  await page.setViewportSize({width: 1280, height: 900});
  await page.goto(
    `${storybook.origin}/iframe.html?id=a11y-statusfieldfocus--${story}&viewMode=story`,
  );
  await page.locator('[data-testid^="status-field:"]').first().waitFor();
}

/** The fields under themes that style `field-box`. */
const THEMED_STORIES = [
  'themed-status-fields',
  'borderless-status-fields',
] as const;
type Story =
  | 'all-status-fields'
  | (typeof THEMED_STORIES)[number]
  | 'borderless-boxes'
  | 'every-property';

/** Boxes without a status, under the theme that removes the border. */
const BORDERLESS_BOXES = [
  'TextInput',
  'Selector',
  'FileInput',
  'FileInput dropzone',
];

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
  isUnmarked = false,
): Promise<FocusPaint[]> {
  return page.evaluate(
    ([name, unmarked]) => {
      const root = document.querySelector<HTMLElement>(
        `[data-testid="status-field:${name}"]`,
      );
      if (root == null) {
        throw new Error(`no fixture for ${name}`);
      }
      const editor = '[data-astryx-focus-owner~="field-editor"]';
      const box = '[data-astryx-focus-owner~="field-box"]';
      // A tab stop the person can reach: laid out, not hidden, and not in an
      // inert copy, such as the measuring copy of a collapsed Tokenizer's
      // tokens.
      const visible = (element: HTMLElement) =>
        element.getClientRects().length > 0 &&
        getComputedStyle(element).visibility !== 'hidden' &&
        element.closest('[inert]') == null;
      const isControl = (element: HTMLElement) =>
        element.matches('input, textarea, button');
      const bordered = (element: HTMLElement | null) => {
        for (
          let node = element;
          node != null && node !== root;
          node = node.parentElement
        ) {
          const style = getComputedStyle(node);
          if (
            node.classList.contains('astryx-field-box') ||
            (style.borderTopStyle === 'solid' &&
              Number.parseFloat(style.borderTopWidth) > 0)
          ) {
            return node;
          }
        }
        return null;
      };
      // The fixture's own status box: its outermost marked box, or, for a field
      // that marks none, the outermost bordered box around its text, since an
      // editor's own inner surfaces may draw borders too.
      const outermostBordered = (element: HTMLElement | null) => {
        let found: HTMLElement | null = null;
        for (
          let node = bordered(element);
          node != null;
          node = bordered(node.parentElement)
        ) {
          found = node;
        }
        return found;
      };
      const outer = unmarked
        ? outermostBordered(
            root.querySelector<HTMLElement>('[contenteditable="true"]'),
          )
        : ([...root.querySelectorAll<HTMLElement>(box)].find(
            each => each.parentElement?.closest(box) == null,
          ) ?? bordered(root.querySelector<HTMLElement>(editor)));
      const wrappers = new Set<HTMLElement>(outer != null ? [outer] : []);
      // A border or outline that a theme removed paints nothing, whatever its
      // color.
      const edgeOf = (style: CSSStyleDeclaration) =>
        [
          Number.parseFloat(style.borderTopWidth) > 0
            ? style.borderTopColor
            : 'no border',
          style.outlineStyle === 'none' ? 'no outline' : style.outlineColor,
        ].join(' ');
      const paint = () =>
        [...wrappers].map(wrapper => {
          const style = getComputedStyle(wrapper);
          return {shadow: style.boxShadow, edge: edgeOf(style)};
        });
      const stops = [
        ...root.querySelectorAll<HTMLElement>(
          'input:not([type="hidden"]), textarea, button, [tabindex], [contenteditable="true"]',
        ),
      ].filter(
        // An editable region is a tab stop though it reports tabIndex -1.
        element =>
          (element.tabIndex >= 0 || element.isContentEditable) &&
          visible(element),
      );
      // The outer box's own editors: a stop that carries the mark, or sits in a
      // marked element that is not a tab stop itself (a Typeahead token's
      // button), and that no nested box holds.
      const editorOf = (element: HTMLElement) => {
        if (element.matches(editor)) {
          return element;
        }
        const marked = element.parentElement?.closest<HTMLElement>(editor);
        return marked != null && marked.tabIndex < 0 ? marked : null;
      };
      const isEditorStop = (element: HTMLElement) => {
        if (unmarked) {
          return element.isContentEditable;
        }
        const marked = editorOf(element);
        if (marked == null) {
          return false;
        }
        // The box an editor belongs to: its nearest marked box, else its
        // nearest bordered box.
        const ownerBox =
          marked.closest<HTMLElement>(box) ??
          bordered(isControl(marked) ? marked.parentElement : marked);
        return ownerBox === outer;
      };
      const editorStops = new Set(stops.filter(isEditorStop));
      // A field that marks no box is measured on its own box's stops; its
      // status button sits outside the box.
      const measured = unmarked
        ? stops.filter(element => outer?.contains(element) === true)
        : stops;
      const firstEditor = stops.find(element => editorStops.has(element));
      // A field whose editor is the box itself, such as a collapsed Tokenizer,
      // expands when the box takes focus. Its inner buttons are reached from
      // outside, as Shift+Tab does, before the box expands. Every other field's
      // inner buttons are reached from the editor, as Tab does.
      const isBoxEditor = firstEditor != null && !isControl(firstEditor);
      const editorsFirst = [
        ...measured.filter(element => editorStops.has(element)),
        ...measured.filter(element => !editorStops.has(element)),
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
        // A collapsed field hands focus to the editor of the overlay it opens,
        // which is a box of its own; that box then draws the focus.
        const active = document.activeElement as HTMLElement | null;
        const handedTo =
          active != null && active !== stop && active.matches(editor)
            ? active.closest<HTMLElement>(box)
            : null;
        const handedPaint =
          handedTo == null ? null : getComputedStyle(handedTo);
        const now = paint().concat(
          handedPaint == null
            ? []
            : [
                {
                  shadow: handedPaint.boxShadow,
                  edge: edgeOf(handedPaint),
                },
              ],
        );
        const restNow = rest.concat(
          handedPaint == null
            ? []
            : [{shadow: 'none', edge: rest[0]?.edge ?? ''}],
        );
        const kept = document.activeElement === stop;
        const ownChanged = hosts.some(
          (host, i) => indicator(host) !== before[i],
        );
        stop.blur();
        return {
          focused: `${stop.tagName.toLowerCase()} "${stop.getAttribute('aria-label') ?? (stop.textContent ?? '').trim().slice(0, 20)}"`,
          isEditor: editorStops.has(stop),
          shadowChanged: now.some(
            (each, i) => each.shadow !== restNow[i].shadow,
          ),
          edgeChanged: now.some((each, i) => each.edge !== restNow[i].edge),
          kept,
          indicated:
            ownChanged ||
            now.some((each, i) => each.shadow !== restNow[i].shadow),
        };
      });
    },
    [field, isUnmarked] as const,
  );
}

/** Only the field's editor draws its ring, and every stop has an indicator. */
async function expectEditorRing(page: Page, field: string) {
  const stops = await paintAtEachStop(page, field);
  const editors = stops.filter(stop => stop.isEditor);
  const others = stops.filter(stop => !stop.isEditor);

  expect.soft(editors.length, `${field}: editors`).toBeGreaterThan(0);
  expect
    .soft(others.length, `${field}: clear, calendar or status buttons`)
    .toBeGreaterThan(0);
  for (const stop of others) {
    expect
      .soft(stop.kept, `${field}: focus stays on ${stop.focused}`)
      .toBe(true);
  }
  for (const stop of stops) {
    expect
      .soft(stop.shadowChanged, `${field}: ring while on ${stop.focused}`)
      .toBe(stop.isEditor);
    expect
      .soft(stop.indicated, `${field}: indicator while on ${stop.focused}`)
      .toBe(true);
  }
}

/** In forced colors, only the field's editor changes its edge. */
async function expectEditorEdge(page: Page, field: string) {
  const stops = await paintAtEachStop(page, field);
  expect
    .soft(stops.filter(stop => stop.isEditor).length, `${field}: editors`)
    .toBeGreaterThan(0);
  for (const stop of stops) {
    expect
      .soft(stop.edgeChanged, `${field}: edge while on ${stop.focused}`)
      .toBe(stop.isEditor);
  }
}

/** A field that marks no box draws its ring for any focus inside it. */
async function expectUnmarkedRing(page: Page, field: string) {
  const stops = await paintAtEachStop(page, field, true);
  expect
    .soft(stops.filter(stop => stop.isEditor).length, `${field}: its text`)
    .toBe(1);
  for (const stop of stops) {
    expect
      .soft(stop.shadowChanged, `${field}: ring while on ${stop.focused}`)
      .toBe(true);
    expect
      .soft(stop.indicated, `${field}: indicator while on ${stop.focused}`)
      .toBe(true);
  }
}

/** In forced colors, such a field changes its edge for any focus inside it. */
async function expectUnmarkedEdge(page: Page, field: string) {
  const stops = await paintAtEachStop(page, field, true);
  expect.soft(stops.length, `${field}: stops`).toBeGreaterThan(0);
  for (const stop of stops) {
    expect
      .soft(stop.edgeChanged, `${field}: edge while on ${stop.focused}`)
      .toBe(true);
  }
}

for (const field of FIELDS) {
  test(`${field}: only its editor draws the status field's focus ring`, async ({
    page,
  }) => {
    await open(page, 'all-status-fields');
    await expectEditorRing(page, field);
  });

  test(`${field}: in forced colors, only its editor changes the field's edge`, async ({
    page,
  }) => {
    await page.emulateMedia({forcedColors: 'active'});
    await open(page, 'all-status-fields');
    await expectEditorEdge(page, field);
  });
}

for (const field of UNMARKED_FIELDS) {
  test(`${field}: a field that marks no box paints for any focus inside it`, async ({
    page,
  }) => {
    await open(page, 'all-status-fields');
    await expectUnmarkedRing(page, field);
  });

  test(`${field}: in forced colors, any focus inside it changes the field's edge`, async ({
    page,
  }) => {
    await page.emulateMedia({forcedColors: 'active'});
    await open(page, 'all-status-fields');
    await expectUnmarkedEdge(page, field);
  });
}

// Loading the story takes most of a test's time, so each themed story loads
// once per color mode and checks every field on that page.
for (const story of THEMED_STORIES) {
  test(`${story}: every field draws the same focus ring`, async ({page}) => {
    await open(page, story);
    for (const field of FIELDS) {
      await expectEditorRing(page, field);
    }
    for (const field of UNMARKED_FIELDS) {
      await expectUnmarkedRing(page, field);
    }
  });

  test(`${story}: in forced colors, every field changes the same edge`, async ({
    page,
  }) => {
    await page.emulateMedia({forcedColors: 'active'});
    await open(page, story);
    for (const field of FIELDS) {
      await expectEditorEdge(page, field);
    }
    for (const field of UNMARKED_FIELDS) {
      await expectUnmarkedEdge(page, field);
    }
  });
}

for (const field of BORDERLESS_BOXES) {
  for (const forcedColors of ['none', 'active'] as const) {
    test(`borderless-boxes: ${field}: focus paints the box, forced colors ${forcedColors}`, async ({
      page,
    }) => {
      await page.emulateMedia({forcedColors});
      await open(page, 'borderless-boxes');
      const root = page.getByTestId(`status-field:${field}`);
      const paint = async () =>
        root.locator('.astryx-field-box').evaluate(element => {
          const style = getComputedStyle(element);
          return {
            border: style.borderTopWidth,
            shadow: style.boxShadow,
            outline: style.outlineStyle,
          };
        });
      const rest = await paint();
      expect(rest).toEqual({border: '0px', shadow: 'none', outline: 'none'});

      await root
        .locator('input:not([type="file"]), button')
        .first()
        .evaluate((element: HTMLElement) => element.focus());
      expect(await paint()).not.toEqual(rest);
    });
  }
}

test('every-property: each guaranteed property reaches every box at rest', async ({
  page,
}) => {
  await open(page, 'every-property');
  const fields = await page
    .locator('[data-testid^="status-field:"]')
    .evaluateAll(roots =>
      roots.map(root => ({
        name: root.getAttribute('data-testid'),
        boxes: [...root.querySelectorAll('.astryx-field-box')].map(box => {
          const style = getComputedStyle(box);
          return {
            backgroundColor: style.backgroundColor,
            borderColor: style.borderColor,
            borderStyle: style.borderStyle,
            borderWidth: style.borderWidth,
            borderRadius: style.borderRadius,
            boxShadow: style.boxShadow,
          };
        }),
      })),
    );

  expect(fields).toHaveLength(FIELDS.length + UNMARKED_FIELDS.length + 24);
  for (const {name, boxes} of fields) {
    expect(boxes.length, `boxes in ${name}`).toBeGreaterThan(0);
    for (const box of boxes) {
      expect.soft(box, String(name)).toEqual({
        backgroundColor: 'rgb(255, 248, 230)',
        borderColor: 'rgb(138, 90, 0)',
        borderStyle: 'dotted',
        borderWidth: '3px',
        borderRadius: '14px',
        boxShadow: 'rgb(90, 50, 0) 0px 2px 5px 0px inset',
      });
    }
  }
});
