// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file CodeDiff.syntaxTheme.test.tsx
 * @input CodeDiff, the Astryx default syntax tokens, and every syntax preset
 * @output Tests that each hunk-area colour resolves from the syntax theme's
 *   slots, and that a syntax-theme switch repaints the same DOM nodes
 * @position Syntax-theme compatibility evidence for CodeDiff
 */

import {render, screen} from '@testing-library/react';
import {describe, expect, it} from 'vitest';

import {SyntaxTheme} from '../theme/syntax/SyntaxTheme';
import {
  syntaxThemeStyle,
  type SyntaxThemeDefinition,
} from '../theme/syntax/defineSyntaxTheme';
import {allSyntaxPresets, dracula, githubLight} from '../theme/syntax/presets';
import {syntaxTokenDefaults} from '../theme/syntax/tokens';
import {CodeDiff} from './CodeDiff';
import type {DiffFile} from './diffTypes';
import {patchOf} from './__tests__/patchOf';

const HUNK_HEADER = '@@ -1,2 +1,2 @@';

const FILE: DiffFile = {
  oldPath: 'cart.ts',
  newPath: 'cart.ts',
  status: 'modified',
  isBinary: false,
  hunks: [
    {
      header: HUNK_HEADER,
      oldStart: 1,
      oldLines: 2,
      newStart: 1,
      newLines: 2,
      lines: [
        {
          kind: 'context',
          content: 'let count = 1;',
          oldLineNumber: 1,
          newLineNumber: 1,
        },
        {
          kind: 'removed',
          content: 'const total = price * qty;',
          oldLineNumber: 2,
          newLineNumber: null,
        },
        {
          kind: 'added',
          content: 'const total = price * quantity;',
          oldLineNumber: null,
          newLineNumber: 2,
        },
      ],
    },
  ],
};

const SYNTAX_VAR = /var\((--color-syntax-[a-z-]+)\)/g;

type SyntaxSlot = keyof typeof syntaxTokenDefaults;

/** Each value that `property` takes from a plain style rule on `element`. */
function declaredValues(element: Element, property: string): string[] {
  const values: string[] = [];
  const visit = (rules: CSSRuleList) => {
    for (const rule of Array.from(rules)) {
      if (rule instanceof CSSStyleRule) {
        let isMatch = false;
        try {
          isMatch = element.matches(rule.selectorText);
        } catch {
          // A selector with a pseudo-element never matches an element.
        }
        const value = rule.style.getPropertyValue(property).trim();
        if (isMatch && value !== '') {
          values.push(value);
        }
      } else if (
        !(rule instanceof CSSMediaRule) &&
        !(rule instanceof CSSSupportsRule) &&
        'cssRules' in rule
      ) {
        visit((rule as CSSGroupingRule).cssRules);
      }
    }
  };
  for (const sheet of Array.from(document.styleSheets)) {
    visit(sheet.cssRules);
  }
  return values;
}

/** The one value `property` takes from the style rules on `element`. */
function declaredValue(element: Element, property: string): string {
  const values = declaredValues(element, property);
  expect(
    values,
    `${property} on ${element.outerHTML.slice(0, 80)}`,
  ).toHaveLength(1);
  return values[0];
}

/**
 * Replace each syntax slot reference with the value the DOM gives it: the
 * nearest ancestor that sets it inline (a SyntaxTheme), else the default.
 */
function resolveInDom(value: string, element: Element): string {
  return value.replace(SYNTAX_VAR, (_, slot: SyntaxSlot) => {
    for (let node: Element | null = element; node; node = node.parentElement) {
      const own = (node as HTMLElement).style?.getPropertyValue(slot).trim();
      if (own) {
        return resolveInDom(own, node);
      }
    }
    return resolveInDom(syntaxTokenDefaults[slot], element);
  });
}

/** The value a syntax theme (or the Astryx default) gives one slot. */
function slotValue(
  theme: SyntaxThemeDefinition | undefined,
  slot: SyntaxSlot,
): string {
  const own = theme == null ? undefined : syntaxThemeStyle(theme)[slot]?.trim();
  return (own ?? syntaxTokenDefaults[slot]).replace(
    SYNTAX_VAR,
    (_, inner: SyntaxSlot) => slotValue(theme, inner),
  );
}

function paint(element: Element, property: string): string {
  return resolveInDom(declaredValue(element, property), element);
}

function tint(theme: SyntaxThemeDefinition | undefined, slot: SyntaxSlot) {
  const colour = slotValue(theme, slot);
  // StyleX writes the gradient's two stops with no space between them.
  return `linear-gradient(${colour},${colour})`;
}

/** The code cell of the changed line, found from its hidden change label. */
function codeCell(label: 'Added' | 'Removed'): Element {
  const marker = screen.getByText(label).closest('td, [role="cell"]');
  const cell = marker?.nextElementSibling;
  expect(cell).not.toBeNull();
  return cell as Element;
}

function markerCell(label: 'Added' | 'Removed'): Element {
  return screen.getByText(label).closest('td, [role="cell"]') as Element;
}

/** The inline change mark inside a changed code cell. */
function changeMark(cell: Element): Element {
  const mark = Array.from(cell.children).find(
    child =>
      child.tagName === 'SPAN' && !child.className.includes('astryx-token-'),
  );
  expect(mark).toBeDefined();
  return mark as Element;
}

const THEMES: ReadonlyArray<[string, SyntaxThemeDefinition | undefined]> = [
  ['Astryx default', undefined],
  ...allSyntaxPresets.map(
    preset => [preset.name, preset] as [string, SyntaxThemeDefinition],
  ),
];

describe('CodeDiff syntax themes', () => {
  it.each(THEMES)('paints every hunk-area colour from %s', (_, theme) => {
    const {container} = render(
      <CodeDiff source={{patch: patchOf(FILE)}} syntaxTheme={theme} />,
    );
    const added = codeCell('Added');
    const removed = codeCell('Removed');

    const keyword = added.querySelector('.astryx-token-keyword');
    expect(keyword).not.toBeNull();
    expect(paint(keyword as Element, 'color')).toBe(
      slotValue(theme, '--color-syntax-keyword'),
    );

    expect(paint(added, 'background-image')).toBe(
      tint(theme, '--color-syntax-added'),
    );
    expect(paint(removed, 'background-image')).toBe(
      tint(theme, '--color-syntax-removed'),
    );
    expect(paint(markerCell('Added'), 'color')).toBe(
      slotValue(theme, '--color-syntax-added-marker'),
    );
    expect(paint(markerCell('Removed'), 'color')).toBe(
      slotValue(theme, '--color-syntax-removed-marker'),
    );

    // The inline mark lays its row's slot again over the row tint.
    expect(paint(changeMark(added), 'background-color')).toBe(
      slotValue(theme, '--color-syntax-added'),
    );
    expect(paint(changeMark(removed), 'background-color')).toBe(
      slotValue(theme, '--color-syntax-removed'),
    );

    const hunkHeader = screen.getByText(HUNK_HEADER).parentElement as Element;
    expect(paint(hunkHeader, 'background-color')).toBe(
      slotValue(theme, '--color-syntax-diff-header'),
    );
    expect(paint(hunkHeader, 'color')).toBe(
      slotValue(theme, '--color-syntax-punctuation'),
    );

    // No colour in the hunk area comes from anything but a syntax slot.
    const table = container.querySelector('table') as Element;
    for (const element of [table, ...Array.from(table.querySelectorAll('*'))]) {
      for (const property of [
        'color',
        'background-color',
        'background-image',
      ]) {
        for (const value of declaredValues(element, property)) {
          expect(
            value
              .replace(SYNTAX_VAR, '')
              .replace(/linear-gradient\(\s*,\s*\)/, ''),
            `${property}: ${value}`,
          ).toMatch(/^(transparent|inherit|currentcolor|none)?$/i);
        }
      }
    }
  });

  it('repaints the same rows when the syntaxTheme prop changes', () => {
    const {rerender} = render(
      <CodeDiff source={{patch: patchOf(FILE)}} syntaxTheme={dracula} />,
    );
    const added = codeCell('Added');
    const keyword = added.querySelector('.astryx-token-keyword') as Element;
    expect(paint(keyword, 'color')).toBe(
      slotValue(dracula, '--color-syntax-keyword'),
    );

    rerender(
      <CodeDiff source={{patch: patchOf(FILE)}} syntaxTheme={githubLight} />,
    );
    expect(codeCell('Added')).toBe(added);
    expect(added.querySelector('.astryx-token-keyword')).toBe(keyword);
    expect(paint(keyword, 'color')).toBe(
      slotValue(githubLight, '--color-syntax-keyword'),
    );
    expect(paint(added, 'background-image')).toBe(
      tint(githubLight, '--color-syntax-added'),
    );
  });

  it('repaints remounted rows when a syntaxTheme is added where none was set', () => {
    const {rerender} = render(<CodeDiff source={{patch: patchOf(FILE)}} />);
    const added = codeCell('Added');
    expect(paint(added, 'background-image')).toBe(
      tint(undefined, '--color-syntax-added'),
    );

    rerender(
      <CodeDiff source={{patch: patchOf(FILE)}} syntaxTheme={dracula} />,
    );
    // The theme wrapper is new, so the rows are new nodes.
    const remounted = codeCell('Added');
    expect(remounted).not.toBe(added);
    const keyword = remounted.querySelector('.astryx-token-keyword') as Element;
    expect(paint(keyword, 'color')).toBe(
      slotValue(dracula, '--color-syntax-keyword'),
    );
    expect(paint(remounted, 'background-image')).toBe(
      tint(dracula, '--color-syntax-added'),
    );
  });

  it('repaints the same rows when an enclosing SyntaxTheme switches', () => {
    const {rerender} = render(
      <SyntaxTheme theme={dracula}>
        <CodeDiff source={{patch: patchOf(FILE)}} />
      </SyntaxTheme>,
    );
    const added = codeCell('Added');
    const marker = markerCell('Added');

    rerender(
      <SyntaxTheme theme={githubLight}>
        <CodeDiff source={{patch: patchOf(FILE)}} />
      </SyntaxTheme>,
    );
    expect(codeCell('Added')).toBe(added);
    expect(markerCell('Added')).toBe(marker);
    expect(paint(added, 'background-image')).toBe(
      tint(githubLight, '--color-syntax-added'),
    );
    expect(paint(marker, 'color')).toBe(
      slotValue(githubLight, '--color-syntax-added-marker'),
    );
  });
});
