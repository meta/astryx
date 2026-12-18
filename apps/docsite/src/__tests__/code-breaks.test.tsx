// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file Unit tests for the doc table code pieces.
 *
 * The expected pieces follow the doc table rule: code breaks only at a
 * space and after a hyphen that ends a word. A hyphen that starts a word
 * stays with the text after it.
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

  it('keeps a flag or token that starts with a hyphen whole', () => {
    expect(breakPieces('npm install -D x')).toEqual([
      'npm',
      ' ',
      'install',
      ' ',
      '-D',
      ' ',
      'x',
    ]);
    expect(breakPieces('--strict --next')).toEqual(['--strict', ' ', '--next']);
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
