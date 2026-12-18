// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file Unit tests for the doc table code pieces.
 *
 * The expected pieces follow the doc table rule: code breaks only at a
 * space and after a hyphen, and a run of hyphens stays with the text after
 * it.
 *
 * Run: pnpm -F @astryxdesign/docsite test
 */

import {describe, it, expect, vi} from 'vitest';
import {renderToStaticMarkup} from 'react-dom/server';
import {breakPieces} from '../components/docs/codeBreaks';
import {CodePieces} from '../components/docs/codePieces';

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
