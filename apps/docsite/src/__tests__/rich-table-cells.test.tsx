// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file Rich doc table cells (pages with rich prose) keep the table-cell code
 * rule: code breaks only between words, in a link label too, while emphasis,
 * links and copy text stay as authored. Prose outside a table keeps whole
 * code spans.
 *
 * Run: pnpm -F @astryxdesign/docsite test
 */

import {describe, expect, it, vi} from 'vitest';
import {renderToStaticMarkup} from 'react-dom/server';
import {
  renderRichInlineMarkdown,
  renderRichTableCellMarkdown,
  renderTableCellMarkdown,
} from '../components/docs/inlineMarkdown';

// The docsite's own StyleX is compiled by its Babel build, not by Vitest.
vi.mock('@stylexjs/stylex', () => ({
  create: <T,>(styles: T) => styles,
  props: () => ({}),
}));

const CELL =
  '**Use** `--color-text-primary` for body text; see [`--color-border-default`](/docs/tokens).';
const COPY_TEXT =
  'Use --color-text-primary for body text; see --color-border-default.';

/** The text of each code chip's one-line pieces, chip by chip. */
function codePieces(html: string) {
  return [...html.matchAll(/<code[^>]*>(.*?)<\/code>/g)].map(([, inner]) =>
    [...inner.matchAll(/<span[^>]*>([^<]*)<\/span>/g)].map(m => m[1]),
  );
}

const text = (html: string) =>
  html.replace(/<[^>]*>/g, '').replaceAll('&#x27;', "'");

describe('rich doc table cells', () => {
  it('break code only between words, in a link label too', () => {
    const html = renderToStaticMarkup(<>{renderRichTableCellMarkdown(CELL)}</>);
    expect(codePieces(html)).toEqual([
      ['--color-', 'text-', 'primary'],
      ['--color-', 'border-', 'default'],
    ]);
  });

  it('keep emphasis, the link and the copy text', () => {
    const html = renderToStaticMarkup(<>{renderRichTableCellMarkdown(CELL)}</>);
    expect(html).toMatch(/<strong[^>]*>Use<\/strong>/);
    expect(html).toMatch(/<a[^>]*href="\/docs\/tokens"/);
    expect(text(html)).toBe(COPY_TEXT);
  });

  it('match the plain table-cell renderer on code', () => {
    const plain = renderToStaticMarkup(
      <>{renderTableCellMarkdown('`--color-text-primary`')}</>,
    );
    const rich = renderToStaticMarkup(
      <>{renderRichTableCellMarkdown('`--color-text-primary`')}</>,
    );
    expect(codePieces(rich)).toEqual(codePieces(plain));
  });
});

describe('rich prose outside a table', () => {
  it('keeps each code span whole', () => {
    const html = renderToStaticMarkup(<>{renderRichInlineMarkdown(CELL)}</>);
    expect(codePieces(html)).toEqual([[], []]);
    expect(text(html)).toBe(COPY_TEXT);
  });
});
