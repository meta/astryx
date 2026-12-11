// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file The build step for swatch tags on doc pages: a problem tag fails the
 * build with its page and section, and the generated colors hold each token
 * a page names plus the frame tokens. The expected colors are the neutral
 * theme's values as the Astryx design guidance lists them, written by hand.
 *
 * Run: pnpm -F @astryxdesign/docsite test
 */

import {describe, expect, it} from 'vitest';
import {SWATCH_GRAMMAR as CLI_GRAMMAR} from '../../../../packages/cli/foundation/doc-compiler/swatch.mjs';
import {
  swatchColorsSource,
  swatchProblemsInPages,
} from '../../scripts/docs-swatches.mjs';
import {docTopics} from '../generated/docsRegistry';
import {swatchColors} from '../generated/swatchColors';
import {SWATCH_GRAMMAR} from '../generated/swatchGrammar';

const page = (content: unknown[]) => ({
  topic: 'colors',
  sections: [{title: 'Colors', content}],
});

describe('swatchProblemsInPages', () => {
  it("names a problem tag in a Do or Don't list item", () => {
    expect(
      swatchProblemsInPages([
        page([
          {
            type: 'list',
            style: 'do',
            items: ['Use {@swatch --color-bordr dark}.'],
          },
        ]),
      ]),
    ).toEqual([
      'colors § Colors: {@swatch --color-bordr dark}: --color-bordr is not a color token',
    ]);
  });

  it('names a problem tag in an image caption and an image item', () => {
    const image = {src: 'docs/x.png', alt: 'A chart'};
    expect(
      swatchProblemsInPages([
        page([
          {
            type: 'image',
            ...image,
            caption: 'Fill {@swatch --color-bordr dark}',
          },
          {
            type: 'list',
            style: 'do',
            items: [{text: 'Use {@swatch --color-border dim}', image}],
          },
        ]),
      ]),
    ).toEqual([
      'colors § Colors: {@swatch --color-bordr dark}: --color-bordr is not a color token',
      expect.stringMatching(
        /^colors § Colors: \{@swatch --color-border dim\}: .*not a mode/,
      ),
    ]);
  });

  it('names each problem tag in prose, a list item, and a table cell', () => {
    expect(
      swatchProblemsInPages([
        page([
          {type: 'prose', text: 'Fine {@swatch --color-border dark}.'},
          {type: 'prose', text: 'Bad {@swatch --color-bordr dark}.'},
          {type: 'list', items: ['{@swatch --color-border dim}']},
          {type: 'table', headers: ['A'], rows: [['{@swatch --color-border}']]},
          {type: 'prose', text: 'Joined {@swatch--color-border light}.'},
          {type: 'heading', text: 'Literal {@swatch --nope dim}'},
          {type: 'prose', text: '`{@swatch --nope dim}` {@@swatch --nope}'},
        ]),
      ]),
    ).toEqual([
      'colors § Colors: {@swatch --color-bordr dark}: --color-bordr is not a color token',
      expect.stringMatching(
        /^colors § Colors: \{@swatch --color-border dim\}: .*not a mode/,
      ),
      expect.stringMatching(
        /^colors § Colors: \{@swatch --color-border\}: .*exactly two arguments/,
      ),
      expect.stringMatching(
        /^colors § Colors: \{@swatch--color-border light\}: .*needs a space after/,
      ),
    ]);
  });
});

describe('swatchColorsSource', () => {
  it('holds each named token and the frame tokens, in both modes', () => {
    const source = swatchColorsSource([
      page([
        {
          type: 'table',
          headers: ['Light', 'Dark'],
          rows: [
            [
              '{@swatch --color-text-primary light}',
              '{@swatch --color-border dark}',
            ],
          ],
        },
      ]),
    ]);
    const body = source.slice(
      source.indexOf('= ') + 2,
      source.lastIndexOf(';'),
    );
    expect(JSON.parse(body)).toEqual({
      '--color-background-body': ['#F1F1F1', '#1B1B1B'],
      '--color-border': ['#00000014', '#FFFFFF1A'],
      '--color-border-gray': ['#D4D4D4', '#262626'],
      '--color-text-primary': ['#000000', '#FFFFFF'],
    });
  });
});

describe('swatchColorsSource for images', () => {
  it('holds a token named only in a caption or an image item', () => {
    const image = {src: 'docs/x.png', alt: 'A chart'};
    const source = swatchColorsSource([
      page([
        {type: 'image', ...image, caption: '{@swatch --color-border dark}'},
        {
          type: 'list',
          items: [{text: '{@swatch --color-text-primary light}', image}],
        },
      ]),
    ]);
    const body = source.slice(
      source.indexOf('= ') + 2,
      source.lastIndexOf(';'),
    );
    expect(Object.keys(JSON.parse(body))).toEqual([
      '--color-background-body',
      '--color-border',
      '--color-border-gray',
      '--color-text-primary',
    ]);
  });
});

describe('the generated pages', () => {
  it('keep each swatch tag as written, for the page to draw', () => {
    type Block = {type: string; rows?: string[][]};
    const cells = docTopics
      .flatMap(topic => (topic.sections ?? []) as {content?: Block[]}[])
      .flatMap(section => section.content ?? [])
      .filter(block => block.type === 'table')
      .flatMap(block => (block.rows ?? []).flat());
    expect(cells).toContain(
      '{@swatch --color-text-primary light}, and {@swatch --color-text-primary dark} for `dark`, each with a swatch before it on the docsite',
    );
  });

  it('carry the colors of the tags they write', () => {
    expect(swatchColors['--color-text-primary']).toEqual([
      '#000000',
      '#FFFFFF',
    ]);
    expect(swatchColors['--color-background-body']).toEqual([
      '#F1F1F1',
      '#1B1B1B',
    ]);
    expect(swatchColors['--color-border-gray']).toEqual(['#D4D4D4', '#262626']);
  });
});

describe('the generated grammar', () => {
  it("is the CLI's own tag and escape patterns", () => {
    expect(SWATCH_GRAMMAR).toEqual({...CLI_GRAMMAR});
  });
});
