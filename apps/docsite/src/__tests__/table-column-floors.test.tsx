// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file Unit tests for the doc table column floors.
 *
 * The expected pieces follow the doc table rule: code breaks only at a
 * space and after a hyphen, and a run of hyphens stays with the text after
 * it. Each expected floor is the widest run plus 32px cell padding. A
 * run counts 8.5px per code character and 8px for each code chip in it. A
 * text character counts 9.5px, a digit 10px, a capital 12px, and "m", "w",
 * "M", or "W" 16px.
 *
 * Run: pnpm -F @astryxdesign/docsite test
 */

import {describe, it, expect, vi} from 'vitest';
import {DEFAULT_MIN_COLUMN_WIDTH} from '@astryxdesign/core/Table';
import {renderToStaticMarkup} from 'react-dom/server';
import {breakPieces} from '../components/docs/codeBreaks';
import {CodePieces} from '../components/docs/codePieces';
import {tableColumnFloor} from '../components/docs/tableColumnFloors';

// The docsite's own StyleX is compiled by its Babel build, not by Vitest.
vi.mock('@stylexjs/stylex', () => ({
  create: <T,>(styles: T) => styles,
  props: () => ({}),
}));

describe('breakPieces', () => {
  it('breaks after a hyphen and keeps a run of hyphens with the text after it', () => {
    expect(breakPieces('--color-background-surface')).toEqual([
      '--color-',
      'background-',
      'surface',
    ]);
    expect(breakPieces('data-1-*')).toEqual(['data-', '1-', '*']);
  });

  it('keeps slashes, dots, and brackets inside their piece', () => {
    expect(breakPieces('@astryxdesign/core/astryx.css')).toEqual([
      '@astryxdesign/core/astryx.css',
    ]);
    expect(breakPieces("colorVars['--color-text']")).toEqual([
      "colorVars['--color-",
      "text']",
    ]);
  });

  it('returns each space as a piece of its own', () => {
    expect(breakPieces('useTheme().token() data-*')).toEqual([
      'useTheme().token()',
      ' ',
      'data-',
      '*',
    ]);
  });
});

describe('CodePieces', () => {
  it('keeps each piece on one line and the text unchanged', () => {
    const html = renderToStaticMarkup(
      <CodePieces text="--color-text primary" />,
    );
    const pieces = [...html.matchAll(/<span[^>]*>([^<]*)<\/span>/g)].map(
      match => match[1],
    );
    expect(pieces).toEqual(['--color-', 'text', 'primary']);
    expect(html.replace(/<[^>]*>/g, '')).toBe('--color-text primary');
  });
});

describe('tableColumnFloor', () => {
  it("keeps Table's default floor for short words and code", () => {
    expect(tableColumnFloor('Name', ['Plain words only', 'More words'])).toBe(
      DEFAULT_MIN_COLUMN_WIDTH,
    );
    expect(tableColumnFloor('Size', ['Use `--radius-element`.'])).toBe(
      DEFAULT_MIN_COLUMN_WIDTH,
    );
  });

  it('holds the longest code segment in the column', () => {
    // "resolveThemeTokens()": 20 × 8.5 + 8 + 32.
    expect(
      tableColumnFloor('Read with', [
        '`useTheme()`',
        'Call `resolveThemeTokens()` once.',
      ]),
    ).toBe(210);
  });

  it('holds the longest word in the column', () => {
    // "measurements.": 2 × 16 + 11 × 9.5, rounded up, + 32.
    expect(
      tableColumnFloor('Use', ['Readers compare specific measurements.']),
    ).toBe(169);
    // "AGENTS.md": 6 × 12 + 9.5 + 16 + 9.5 + 32.
    expect(tableColumnFloor('Place', ['Project, AGENTS.md (default)'])).toBe(
      139,
    );
  });

  it('counts text and chips that touch a code span with no space', () => {
    // "(", "missing_target" and ").": 9.5 + 14 × 8.5 + 19 + 8, rounded up,
    // + 32.
    expect(
      tableColumnFloor('Error', ['A target is missing (`missing_target`).']),
    ).toBe(188);
    // "Spinner", "/" and "Skeleton": 7 × 8.5 + 9.5 + 8 × 8.5 + 2 × 8 + 32.
    expect(tableColumnFloor('Fixed', ['`Spinner`/`Skeleton` loops'])).toBe(185);
  });

  it('reads a code span that is a whole link label', () => {
    // The label and the period after the link: 20 × 8.5 + 9.5 + 8, rounded
    // up, + 32.
    expect(
      tableColumnFloor('See', ['See [`resolveThemeTokens()`](/docs/theme).']),
    ).toBe(220);
  });

  it('holds a swatch tag whole', () => {
    // 28 + 8 + 9 × 8.5, rounded up, + 32.
    expect(
      tableColumnFloor('Color', ['{@swatch --color-text-primary light}']),
    ).toBe(145);
  });

  it('reads a header as plain text', () => {
    // "`configuration`" is text in a header: 15 × 9.5, rounded up, + 32.
    expect(tableColumnFloor('`configuration`', ['a'])).toBe(175);
  });
});
