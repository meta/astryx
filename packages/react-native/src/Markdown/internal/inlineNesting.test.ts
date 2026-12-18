// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Link and image labels parse on the inline parser's own stack of frames: on the call stack, 2,000 nested images would
 * throw a RangeError from the recursion between `parseInline` and its label parse during render (a crash on a device;
 * Hermes's stack is smaller than Node's). No nesting depth reaches the call stack, and nothing is capped:
 * every level still parses. The results equal the recursive parser's (test/markdownInlineRecursive.ts, the parser as it
 * was) on every input that parser handles.
 */
import {charactersCopied, growthExponent} from '../../../test/copyBudget';
import {parseInline as recursiveParseInline} from '../../../test/markdownInlineRecursive';
import {
  parseInline,
  type InlineContext,
  type InlineNode,
  type LinkDefinition,
} from './inline';
import {parseInlineMarkdown, parseMarkdown} from './parse';

const text = (value: string): InlineNode => ({type: 'text', value});

/** `depth` images, each the whole label of the one around it. */
const nestedImages = (depth: number): string =>
  `${'!['.repeat(depth)}x${'](u)'.repeat(depth)}`;
/** A link around `depth` nested images, with a word on each side of every inner image. */
const linkAroundWordyImages = (depth: number): string =>
  `[${'a!['.repeat(depth)}x${'](u)b'.repeat(depth)}](v)`;
/** `depth` nested images whose labels carry emphasis and a code span, each pointing at a reference definition. */
const referencedImages = (depth: number): string =>
  `${'![*e* `c` '.repeat(depth)}x${'][r]'.repeat(depth)}\n\n[r]: /img "T"`;

describe('Markdown inline parser — nesting depth never reaches the call stack', () => {
  it.each([2_000, 10_000, 100_000])(
    '%i nested images parse, to one image',
    depth => {
      expect(parseInlineMarkdown(nestedImages(depth))).toEqual([
        {type: 'image', src: 'u', alt: 'x'},
      ]);
    },
  );

  it.each([2_000, 10_000, 100_000])(
    'a link around %i nested images keeps every level’s words in the alt',
    depth => {
      expect(parseInlineMarkdown(linkAroundWordyImages(depth))).toEqual([
        {
          type: 'link',
          href: 'v',
          children: [
            text('a'),
            {
              type: 'image',
              src: 'u',
              alt: `${'a'.repeat(depth - 1)}x${'b'.repeat(depth - 1)}`,
            },
            text('b'),
          ],
        },
      ]);
    },
  );

  it('10,000 nested images in a document, with emphasis, code spans and a reference definition', () => {
    expect(parseMarkdown(referencedImages(10_000))).toEqual([
      {
        type: 'paragraph',
        children: [
          {
            type: 'image',
            src: '/img',
            alt: `${'e c '.repeat(10_000)}x`,
            title: 'T',
          },
        ],
      },
    ]);
  });

  it('nested labels take linear time', () => {
    const sizes = [5_000, 10_000, 20_000, 40_000];
    expect(
      growthExponent(sizes, nestedImages, source =>
        parseInlineMarkdown(source),
      ),
    ).toBeLessThan(1.5);
    expect(
      growthExponent(sizes, linkAroundWordyImages, source =>
        parseInlineMarkdown(source),
      ),
    ).toBeLessThan(1.5);
    // Labels whose destinations hold backticks: the code spans an enclosing window pairs differ from a label's own, so a
    // label shares an enclosing window's bracket pairing only where both read its tokens the same way (15 s at 16,000
    // levels before that check, each level pairing its own label).
    const backtickDestinations = (depth: number) =>
      `${'![a](`) !['.repeat(depth)}x${'](u)'.repeat(depth)}`;
    expect(
      growthExponent(
        sizes,
        size => backtickDestinations(size / 4),
        source => parseInlineMarkdown(source),
      ),
    ).toBeLessThan(1.5);
    // The bracket shapes that once re-paired from scratch per `[`, inside an image's label.
    expect(
      growthExponent(
        sizes,
        size => `![${'<ab:`>['.repeat(size / 7)}](u)`,
        source => parseInlineMarkdown(source),
      ),
    ).toBeLessThan(1.5);
    expect(
      growthExponent(
        sizes,
        size => `![${'![a](`) !['.repeat(size / 10)}](u)`,
        source => parseInlineMarkdown(source),
      ),
    ).toBeLessThan(1.5);
    // Many link labels beside backtick runs of many lengths: a label without a run costs one binary search, not a loop over
    // the lengths (856 ms at 80,000 links when every label looped).
    const runLengths = (chars: number) => {
      let out = '';
      for (let length = 1; out.length < chars; length += 1) {
        out += ` ${'`'.repeat(length)} ${'`'.repeat(length)}`;
      }
      return out;
    };
    expect(
      growthExponent(
        sizes,
        size => `${'[a](u) '.repeat(size / 7)}${runLengths(size)}`,
        source => parseInlineMarkdown(source),
      ),
    ).toBeLessThan(1.5);
  });

  // Still quadratic, as with the recursive parser (no crash now): each level holds a backtick run whose code span
  // closes just past that level's `]`, so no enclosing window reads the label's tokens the same way and every level pairs
  // its own label.
  it.todo(
    'nested labels with a backtick closing just past each label (`![a…x](u`)…`) take linear time',
  );

  it('nested images copy under 3× their source', () => {
    const source = linkAroundWordyImages(20_000);
    expect(charactersCopied(() => parseInlineMarkdown(source))).toBeLessThan(
      3 * source.length,
    );
  });
});

const DEFINITIONS: readonly ReadonlyMap<string, LinkDefinition>[] = [
  new Map(),
  new Map([
    ['a', {href: 'A'}],
    ['foo bar', {href: 'F', title: 'T'}],
    ['x', {href: 'X'}],
    ['u', {href: 'U'}],
  ]),
];

/** Every context the parser distinguishes: with and without definitions, GFM autolinks, and inside a link label. */
function expectSameAsRecursive(source: string): void {
  for (const definitions of DEFINITIONS) {
    for (const autolink of [false, true]) {
      for (const inLink of [false, true]) {
        const context: InlineContext = {definitions, autolink};
        let expected: InlineNode[];
        try {
          expected = recursiveParseInline(source, context, inLink);
        } catch {
          continue; // Past the recursive parser's depth: nothing to compare with (the cases above cover these).
        }
        expect({
          source,
          autolink,
          inLink,
          definitions: definitions.size,
          tree: parseInline(source, context, inLink),
        }).toEqual({
          source,
          autolink,
          inLink,
          definitions: definitions.size,
          tree: expected,
        });
      }
    }
  }
}

/** mulberry32: a small seeded generator, so the corpus is the same on every run. */
function seeded(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const CHARS = '![]()*_~`\\<>&#;: a.\n"\'ux*_[]!(';
const ATOMS = [
  '![',
  '[',
  ']',
  '(',
  ')',
  '<',
  '>',
  '`',
  '``',
  '*',
  '**',
  '_',
  '__',
  '~',
  '~~',
  '&',
  '&amp;',
  '&#91;',
  '&#x5D;',
  '\\',
  '\\[',
  '\\]',
  '\\`',
  '\n',
  '  \n',
  ' ',
  'a',
  'x',
  'foo',
  'Foo Bar',
  '"',
  "'",
  '(u)',
  '](u)',
  '](u "t")',
  '](<u>)',
  '][a]',
  '][]',
  '][x]',
  'http://e.com',
  'www.e.com',
  'a@b.co',
  '<http://x.y>',
  '<a@b.co>',
  ':',
  '.',
  ',',
  '!',
  '\t',
  'é',
  '—',
  '\u0001',
];
const CLOSERS = [
  '](u)',
  ']',
  '](u "t")',
  '][a]',
  '](<u>)',
  '](u',
  ']()',
  '](u`)',
  '](u[)',
  '](u\\`)',
  '](`)',
  '](u])',
  '][x',
  '](u "`")',
  '](<u`>)',
  '][]',
];

/** Random inputs of three shapes: characters from a small special-heavy alphabet, nested labels, and longer token runs. */
function corpus(count: number, seed: number): string[] {
  const random = seeded(seed);
  const pick = <T>(list: readonly T[]): T =>
    list[Math.floor(random() * list.length)] as T;
  const snippet = (max: number): string => {
    let out = '';
    for (let n = Math.floor(random() * max); n > 0; n -= 1) {
      out += pick([...CHARS]);
    }
    return out;
  };
  return Array.from({length: count}, () => {
    const shape = random();
    if (shape < 0.3) {
      return snippet(24);
    }
    if (shape < 0.55) {
      let open = '';
      let close = '';
      for (let level = 1 + Math.floor(random() * 5); level > 0; level -= 1) {
        open = `${open}${snippet(5)}${pick(['![', '![', '['])}`;
        close = `${pick(CLOSERS)}${snippet(5)}${close}`;
      }
      return `${open}${snippet(8)}${close}`;
    }
    let out = '';
    for (let n = Math.floor(random() * 40); n > 0; n -= 1) {
      out += pick(ATOMS);
    }
    return out;
  });
}

describe('Markdown inline parser — the same trees as the recursive parser', () => {
  it('on edge cases at a label’s edges (flanking, code spans and destinations that stop at the label’s end)', () => {
    [
      '![*a.**](u)',
      '![a *](u) *b*',
      '![_a_](u)_',
      '![![a](u`)x`](v)`',
      '![![a](u[)x]](v)]',
      '![a\\](u)](v)',
      '![&amp](u);',
      '![a](<u>)>',
      '[![a](u)](v "t")',
      '![![a][x]b][]',
      '![](u)',
      '![![](u)](v)',
      '[a ![b `c](u)` d](v)',
      '![a  \nb](u)',
      '![<http://x.y>](u)',
      '**![a](u)**',
      '![`](u)`](v)',
      '![a](`) ![a](`) ![x](u)](u)',
      '![a](`) ![b](``) ![x`](u)](u)`',
      '![`<ab:`>[](u)',
    ].forEach(expectSameAsRecursive);
  });

  it.each([10, 100, 500])(
    'on %i nested images and links, every shape the deep cases use',
    depth => {
      [
        nestedImages(depth),
        linkAroundWordyImages(depth),
        referencedImages(depth).split('\n')[0] as string,
        `${'![a](`) !['.repeat(depth)}x${'](u)'.repeat(depth)}`,
      ].forEach(expectSameAsRecursive);
    },
  );

  it('on 4,000 seeded random inputs in every context', () => {
    corpus(4_000, 20261110).forEach(expectSameAsRecursive);
  });
});
