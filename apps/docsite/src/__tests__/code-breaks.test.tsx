// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file Unit tests for the doc table code pieces.
 *
 * The expected pieces follow the doc table rule: code breaks only at a
 * space and after a hyphen, a slash, or a dot that ends a word. A hyphen
 * that starts a word stays with the text after it, and a dot inside a
 * version or a number does not end a word.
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

  it('breaks after a slash and after a dot before a letter', () => {
    expect(breakPieces('@astryxdesign/core/astryx.css')).toEqual([
      '@astryxdesign/',
      'core/',
      'astryx.',
      'css',
    ]);
    expect(breakPieces('useTheme().token()')).toEqual([
      'useTheme().',
      'token()',
    ]);
    expect(breakPieces('https://example.com/docs/theme')).toEqual([
      'https://example.',
      'com/',
      'docs/',
      'theme',
    ]);
  });

  it('keeps a version, a number, a lone slash, and brackets whole', () => {
    expect(breakPieces('node 24.22.1')).toEqual(['node', ' ', '24.22.1']);
    expect(breakPieces('opacity 0.5')).toEqual(['opacity', ' ', '0.5']);
    expect(breakPieces('a / b')).toEqual(['a', ' ', '/', ' ', 'b']);
    expect(breakPieces('/docs')).toEqual(['/docs']);
    expect(breakPieces('href="/docs/theme"')).toEqual([
      'href="/docs/',
      'theme"',
    ]);
    expect(breakPieces('~/.config/astryx')).toEqual(['~/.config/', 'astryx']);
    expect(breakPieces("'./team-skills'")).toEqual(["'./team-", "skills'"]);
    expect(breakPieces('<cache>/releases/<version>')).toEqual([
      '<cache>/',
      'releases/',
      '<version>',
    ]);
    expect(breakPieces('astryx.config.{ts,mjs}')).toEqual([
      'astryx.',
      'config.{ts,mjs}',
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
    expect(breakPieces('translate(-50%)')).toEqual(['translate(-50%)']);
    expect(breakPieces("['-D', '--x']")).toEqual(["['-D',", ' ', "'--x']"]);
    expect(breakPieces('margin=-1')).toEqual(['margin=-1']);
    expect(breakPieces('--gap=-4px')).toEqual(['--gap=-4px']);
  });

  it('returns each space as a piece of its own', () => {
    expect(breakPieces('useTheme().token() data-*')).toEqual([
      'useTheme().',
      'token()',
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
