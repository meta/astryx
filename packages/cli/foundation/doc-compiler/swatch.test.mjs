// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file The swatch tag's parse, its problem tags, and how each read shows it.
 * The expected colors are the neutral theme's values as the Astryx design
 * guidance lists them, written by hand, so a table read from Core's defaults,
 * or from the other mode, fails here.
 */

import {describe, expect, it} from 'vitest';
import {
  SWATCH_GRAMMAR,
  renderSwatches,
  swatchesInBlocks,
  swatchProblemsIn,
  swatchTagsIn,
  swatchTexts,
  swatchValue,
  unescapeSwatches,
} from './swatch.mjs';

/** Token -> [light, dark], from the design guidance's token tables. */
const EXPECTED = {
  '--color-text-primary': ['#000000', '#FFFFFF'],
  '--color-text-secondary': ['#474747', '#9E9E9E'],
  '--color-border': ['#00000014', '#FFFFFF1A'],
  '--color-border-emphasized': ['#D4D4D4', '#525252'],
  '--color-overlay-hover': ['#0000000D', '#FFFFFF0D'],
  '--color-background-surface': ['#FFFFFF', '#262626'],
  '--color-background-card': ['#FFFFFF', '#1B1B1B'],
  '--color-data-gray-1': ['#F1F4F7', '#F2F4F6'],
  '--color-data-yellow-1': ['#FDF6BA', '#FDF6BA'],
  '--color-data-neutral': ['#8494A3', '#8C939B'],
  '--color-data-categorical-blue': ['#0171E3', '#0171E3'],
};

describe('swatchValue', () => {
  it('reads each token in each mode from the neutral theme', () => {
    for (const [token, [light, dark]] of Object.entries(EXPECTED)) {
      expect(swatchValue(token, 'light'), `${token} light`).toEqual({
        value: light,
      });
      expect(swatchValue(token, 'dark'), `${token} dark`).toEqual({
        value: dark,
      });
    }
  });

  it('writes every value in capitals, with alpha only when translucent', () => {
    expect(swatchValue('--color-text-primary', 'light')).toEqual({
      value: '#000000',
    });
    expect(swatchValue('--color-border', 'light')).toEqual({
      value: '#00000014',
    });
  });

  it('resolves a token defined as a reference to another', () => {
    // Core defines the info icon color as the info text color.
    expect(swatchValue('--color-icon-info', 'light')).toEqual(
      swatchValue('--color-text-info', 'light'),
    );
    expect(swatchValue('--color-icon-info', 'dark')).toEqual(
      swatchValue('--color-text-info', 'dark'),
    );
  });

  it('names a token that is not a color token', () => {
    expect(swatchValue('--color-not-a-token', 'light')).toEqual({
      problem: '--color-not-a-token is not a color token',
    });
  });
});

describe('renderSwatches', () => {
  it('shows a tag as its value, beside other text and other tags', () => {
    expect(
      renderSwatches(
        'Error bars: {@swatch --color-text-primary light} Band matches series',
      ),
    ).toBe('Error bars: #000000 Band matches series');
    expect(
      renderSwatches(
        '{@swatch --color-background-surface dark}, {@swatch --color-border dark}',
      ),
    ).toBe('#262626, #FFFFFF1A');
  });

  it('keeps every tag as written for a surface that draws it', () => {
    const text =
      'Use {@swatch --color-data-gray-1 light} and `{@@swatch x light}`.';
    expect(renderSwatches(text, {keep: true})).toBe(
      'Use {@swatch --color-data-gray-1 light} and `{@swatch x light}`.',
    );
  });

  it('shows a tag in a code span as written', () => {
    expect(renderSwatches('Write `{@swatch --color-border light}`.')).toBe(
      'Write `{@swatch --color-border light}`.',
    );
  });

  it('shows an escaped tag with one @ fewer, and never renders it', () => {
    expect(renderSwatches('Write {@@swatch --color-border light}.')).toBe(
      'Write {@swatch --color-border light}.',
    );
    expect(renderSwatches('Show {@@@swatch --color-border light}.')).toBe(
      'Show {@@swatch --color-border light}.',
    );
  });

  it('shows a problem tag as written', () => {
    for (const text of [
      '{@swatch --color-text-primry light}',
      '{@swatch --color-text-primary dim}',
      '{@swatch --color-text-primary}',
      '{@swatch --color-text-primary light extra}',
      '{@swatch --color-text-primary light',
    ]) {
      expect(renderSwatches(text)).toBe(text);
    }
  });
});

describe('swatchProblemsIn', () => {
  it('finds nothing in valid, escaped, and code-span tags', () => {
    expect(
      swatchProblemsIn(
        '{@swatch --color-border dark} {@@swatch --nope light} `{@swatch --nope x}`',
      ),
    ).toEqual([]);
  });

  it('names each kind of problem tag', () => {
    const problems = swatchProblemsIn(
      [
        '{@swatch --color-text-primry light}',
        '{@swatch --spacing-1 light}',
        '{@swatch --color-text-primary dim}',
        '{@swatch --color-text-primary}',
        '{@swatch --color-text-primary light extra}',
        '{@swatch --color-text-primary light',
        '{@swatch--color-text-primary light}',
        '{@swatches}',
      ].join('\n'),
    );
    expect(problems.map(p => p.written)).toEqual([
      '{@swatch --color-text-primry light}',
      '{@swatch --spacing-1 light}',
      '{@swatch --color-text-primary dim}',
      '{@swatch --color-text-primary}',
      '{@swatch --color-text-primary light extra}',
      '{@swatch --color-text-primary light',
      '{@swatch--color-text-primary light}',
      '{@swatches}',
    ]);
    expect(problems[0].problem).toContain('not a color token');
    expect(problems[1].problem).toContain('starts with `--color-`');
    expect(problems[2].problem).toContain('`dim` is not a mode');
    expect(problems[3].problem).toContain('exactly two arguments');
    expect(problems[4].problem).toContain('exactly two arguments');
    expect(problems[5].problem).toContain('never closes');
    expect(problems[6].problem).toContain('needs a space after');
    expect(problems[7].problem).toContain('needs a space after');
  });
});

describe('swatchTagsIn', () => {
  it('lists every tag outside code spans, valid or not', () => {
    expect(
      swatchTagsIn(
        '{@swatch --color-border light} `{@swatch --color-border dark}` {@swatch x}',
      ).map(t => t.written),
    ).toEqual(['{@swatch --color-border light}', '{@swatch x}']);
  });
});

describe('swatchesInBlocks', () => {
  const tag = '{@swatch --color-text-primary light}';
  const blocks = [
    {type: 'prose', text: `Prose ${tag}.`},
    {type: 'heading', level: 3, text: `Heading ${tag}`},
    {type: 'list', style: 'unordered', items: [`Item ${tag}`]},
    {type: 'table', headers: [`Head ${tag}`], rows: [[`Cell ${tag}`]]},
    {type: 'code', lang: 'tsx', code: `const c = '${tag}';`},
  ];

  it('renders tags in prose, list items, and table cells only', () => {
    const out = swatchesInBlocks(blocks);
    expect(out[0].text).toBe('Prose #000000.');
    expect(out[1].text).toBe(`Heading ${tag}`);
    expect(out[2].items).toEqual(['Item #000000']);
    expect(out[3].headers).toEqual(['Head #000000']);
    expect(out[3].rows).toEqual([['Cell #000000']]);
    expect(out[4].code).toBe(`const c = '${tag}';`);
  });

  it('keeps every tag with keep', () => {
    expect(swatchesInBlocks(blocks, {keep: true})).toEqual(blocks);
  });
});

describe('swatchTexts', () => {
  it('lists the texts a tag can sit in, with their section', () => {
    expect(
      swatchTexts({
        title: 'Title {@swatch x}',
        description: 'Description',
        sections: [
          {
            title: 'One',
            content: [
              {type: 'prose', text: 'P'},
              {type: 'heading', level: 3, text: 'H'},
              {type: 'list', items: ['L']},
              {type: 'table', headers: ['TH'], rows: [['TD']]},
              {type: 'code', code: 'X'},
            ],
          },
        ],
      }),
    ).toEqual(['P', 'L', 'TH', 'TD'].map(text => ({text, section: 'One'})));
  });
});

describe('unescapeSwatches', () => {
  it('shows an escaped tag with one @ fewer', () => {
    expect(unescapeSwatches('{@@swatch --color-border light}')).toBe(
      '{@swatch --color-border light}',
    );
  });
});

describe('SWATCH_GRAMMAR', () => {
  it("captures a tag's token and mode, and an escape's extra @s", () => {
    const tag = new RegExp(SWATCH_GRAMMAR.tag, 'g');
    expect(
      [...'a {@swatch --color-border dark} b'.matchAll(tag)].map(m => [
        m[1],
        m[2],
      ]),
    ).toEqual([['--color-border', 'dark']]);
    expect('{@swatch--color-border dark}'.match(tag)).toBeNull();
    const escaped = new RegExp(SWATCH_GRAMMAR.escaped, 'g');
    expect([...'{@@@swatch x}'.matchAll(escaped)].map(m => m[1])).toEqual([
      '@',
    ]);
  });
});

describe('a tag beside an image', () => {
  const blocks = [
    {
      type: 'image',
      src: 'guide/a.png',
      alt: 'A chart.',
      caption: 'Lines {@swatch --color-border dark}.',
    },
    {
      type: 'list',
      style: 'do',
      items: [
        {
          text: 'Text {@swatch --color-text-primary light}.',
          image: {src: 'guide/b.png', alt: 'Text.'},
        },
      ],
    },
  ];

  it("renders in a caption and an item's text, never in an alt", () => {
    expect(swatchesInBlocks(blocks)).toEqual([
      {...blocks[0], caption: 'Lines #FFFFFF1A.'},
      {
        ...blocks[1],
        items: [
          {text: 'Text #000000.', image: {src: 'guide/b.png', alt: 'Text.'}},
        ],
      },
    ]);
    expect(swatchesInBlocks(blocks, {keep: true})).toEqual(blocks);
  });

  it("is a text the checks read in a caption and an item's text", () => {
    expect(
      swatchTexts({sections: [{title: 'S', content: blocks}]}).map(t => t.text),
    ).toEqual([
      'Lines {@swatch --color-border dark}.',
      'Text {@swatch --color-text-primary light}.',
    ]);
  });
});
