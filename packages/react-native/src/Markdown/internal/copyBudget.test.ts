// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The Markdown parser stays linear in its source on any engine (test/copyBudget.ts). Hermes copies a string slice where
 * V8 makes a view, so the copy counts hold where Jest's clock cannot; the growth exponents cover work that was quadratic
 * on every engine (an audit: 32,000 unclosed `[` took 9 s, 50,000 trailing `)` after a GFM autolink 18 s, a
 * paragraph of 32,000 emphasis pairs 22 s).
 */
import {charactersCopied, growthExponent} from '../../../test/copyBudget';
import {parseInlineMarkdown, parseMarkdown} from './parse';

const WORDS = [
  'alpha',
  'bravo',
  'charlie',
  'delta',
  'echo',
  'foxtrot',
  'golf',
  'hotel',
  'india',
  'juliet',
];

/** A document of `count` blocks: headings, list items, paragraphs with bold, italic, link and code spans. */
function documentOf(count: number): string {
  const blocks: string[] = [];
  for (let k = 0; k < count; k += 1) {
    const word = (offset: number) =>
      WORDS[(k + offset) % WORDS.length] as string;
    if (k % 10 === 0) {
      blocks.push(`## ${word(1)} ${word(2)} ${word(3)}`);
    } else if (k % 10 <= 2) {
      blocks.push(`- ${word(1)} ${word(2)} item ${k}`);
    } else {
      blocks.push(
        `**${word(1)}** and *${word(2)}* with [a link](https://example.com/${k}) and \`code ${k}\`; ${word(3)} ${word(4)} ${word(5)}.`,
      );
    }
  }
  return blocks.join('\n\n');
}

describe('Markdown parser — copies under 3× its source (Hermes copies a slice)', () => {
  it('a 5,000-block document, with and without GFM autolinks', () => {
    const source = documentOf(5000);
    expect(source.length).toBeGreaterThan(100_000);
    expect(charactersCopied(() => parseMarkdown(source))).toBeLessThan(
      3 * source.length,
    );
    expect(
      charactersCopied(() => parseMarkdown(source, {autolink: 'gfm'})),
    ).toBeLessThan(3 * source.length);
  });

  it('one long paragraph read as a single inline run', () => {
    const source = documentOf(5000).replace(/\n\n(?:## |- )?/g, ' ');
    expect(charactersCopied(() => parseInlineMarkdown(source))).toBeLessThan(
      3 * source.length,
    );
  });

  it('a run full of characters that stay text (`!`, `[`, `<`, `&`, escapes)', () => {
    const source = Array.from(
      {length: 10_000},
      (_, k) => `a!b[c<d&e\\f ${k}`,
    ).join(' ');
    expect(charactersCopied(() => parseInlineMarkdown(source))).toBeLessThan(
      3 * source.length,
    );
  });

  it('a 5,000-row table with escaped pipes', () => {
    // The copy count sees slices only: a cell builder that grows each cell with `+=` is invisible to it, so this guards
    // against slice-per-cell copying; the device scaling cases are the evidence for the `+=` form.
    const source = `| a | b | c |\n|---|---|---|\n${Array.from({length: 5000}, (_, k) => `| cell ${k} | longer text ${k} | \\| escaped ${k} |`).join('\n')}`;
    expect(charactersCopied(() => parseMarkdown(source))).toBeLessThan(
      3 * source.length,
    );
  });

  it('a GFM autolink with a long trailing tail', () => {
    const parens = `see www.example.com${')'.repeat(100_000)}`;
    const punctuation = `see www.example.com/${'.,'.repeat(50_000)}x`;
    expect(
      charactersCopied(() => parseInlineMarkdown(parens, {autolink: 'gfm'})),
    ).toBeLessThan(3 * parens.length);
    expect(
      charactersCopied(() =>
        parseInlineMarkdown(punctuation, {autolink: 'gfm'}),
      ),
    ).toBeLessThan(3 * punctuation.length);
  });

  it('nested lists: each line is copied once per container it sits in, never per line after it', () => {
    // Three levels of list: a line is re-cut once for each list it is inside (bounded by MAX_BLOCK_DEPTH), so the bound is
    // the depth plus the inline pass and the line split.
    const source = Array.from(
      {length: 5000},
      (_, k) => `- item ${k}\n  - child ${k}\n    - grandchild ${k} with words`,
    ).join('\n');
    expect(charactersCopied(() => parseMarkdown(source))).toBeLessThan(
      (3 + 2) * source.length,
    );
  });
});

describe('Markdown parser — linear time on any engine', () => {
  const SIZES = [4000, 8000, 16000, 32000];

  it('unclosed `[` (each once scanned to the end of the text)', () => {
    expect(
      growthExponent(
        SIZES,
        size => 'a [b '.repeat(size),
        source => parseInlineMarkdown(source),
      ),
    ).toBeLessThan(1.5);
  });

  it('many emphasis pairs in one paragraph (each match once re-spliced the token list)', () => {
    expect(
      growthExponent(
        SIZES,
        size => '*a* **b** '.repeat(size / 2),
        source => parseInlineMarkdown(source),
      ),
    ).toBeLessThan(1.5);
  });

  it('a GFM autolink followed by a long run of `)` (each once re-sliced and re-split the candidate)', () => {
    expect(
      growthExponent(
        SIZES,
        size => `www.example.com${')'.repeat(size)}`,
        source => parseInlineMarkdown(source, {autolink: 'gfm'}),
      ),
    ).toBeLessThan(1.5);
  });

  it('a `[` after an angle autolink or link destination holding a backtick (a bracket the pairing pass read inside a code span)', () => {
    // An earlier pairing pass re-paired from such a `[` to the end of the text, once per bracket (2.9 s at 56,000 characters; base 0.75 s).
    expect(
      growthExponent(
        SIZES.map(size => size * 2),
        size => '<ab:`>['.repeat(size / 7),
        source => parseInlineMarkdown(source),
      ),
    ).toBeLessThan(1.5);
    expect(
      growthExponent(
        SIZES.map(size => size * 2),
        size => '[a](`) ['.repeat(size / 9),
        source => parseInlineMarkdown(source),
      ),
    ).toBeLessThan(1.5);
  });

  it('`[a](` with no tail (each inline destination once walked to the end of the text)', () => {
    expect(
      growthExponent(
        SIZES,
        size => '[a]('.repeat(size / 4),
        source => parseInlineMarkdown(source),
      ),
    ).toBeLessThan(1.5);
  });

  it('a title opened and never closed (each title scan once walked to the end)', () => {
    expect(
      growthExponent(
        SIZES,
        size => '[a](b ('.repeat(size / 7),
        source => parseInlineMarkdown(source),
      ),
    ).toBeLessThan(1.5);
  });

  it('a long run of spaces before a line break (`/[ \\t]*$/` retried every space)', () => {
    expect(
      growthExponent(
        SIZES,
        size => `a${' '.repeat(size)}b\nc`,
        source => parseInlineMarkdown(source),
      ),
    ).toBeLessThan(1.5);
  });

  it('GFM autolinks over a long run of address characters with no `@` (the literal pattern retried every character)', () => {
    expect(
      growthExponent(
        SIZES,
        size => 'x'.repeat(size),
        source => parseInlineMarkdown(source, {autolink: 'gfm'}),
      ),
    ).toBeLessThan(1.5);
  });

  it('backtick runs of growing length with no closer (each once scanned to the end: ~√n runs × n, k ≈ 1.5)', () => {
    const runs = (size: number) => {
      let out = '';
      for (let k = 1; out.length < size; k += 1) {
        out += `${'`'.repeat(k)} x `;
      }
      return out;
    };
    expect(
      growthExponent(
        SIZES.map(size => size * 8),
        runs,
        source => parseInlineMarkdown(source),
      ),
    ).toBeLessThan(1.25);
  });
});
