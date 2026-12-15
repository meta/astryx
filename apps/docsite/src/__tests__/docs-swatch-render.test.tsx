// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file A doc page draws each swatch tag wherever a tag may sit: prose, a
 * list item, a Do or Don't row, and a link label, with an escaped tag shown
 * with one `@` fewer and a tag in a code span shown as written. A component
 * page's guidance keeps a tag as written.
 *
 * An image block's caption and the text of an item with a picture draw
 * tags too, and so do the cells of a table's light and dark columns, which
 * the page sizes as mode columns.
 *
 * Renders the way the static build does (server markup). A drawn tag is the
 * decorative swatch, then the value as text; the values are the neutral
 * theme's, written by hand.
 *
 * Run: pnpm -F @astryxdesign/docsite test
 */

import {renderToStaticMarkup} from 'react-dom/server';
import {describe, expect, it, vi} from 'vitest';
import {BestPracticesBlock} from '../components/docs/BestPracticesBlock';
import {ContentBlockRenderer} from '../components/docs/ContentBlockRenderer';
import {ReferenceDocView} from '../components/docs/ReferenceDocView';
import {renderInlineMarkdown} from '../components/docs/inlineMarkdown';
import type {DocSection} from '../generated/docsRegistry';

// The docsite's own StyleX is compiled by its Babel build, not by Vitest.
vi.mock('@stylexjs/stylex', () => ({
  create: <T,>(styles: T) => styles,
  props: () => ({}),
  firstThatWorks: <T,>(...values: T[]) => values[0],
  defineMarker: () => ({}),
  defineConsts: <T,>(values: T) => values,
  defineVars: <T,>(values: T) => values,
  keyframes: () => 'keyframes',
  when: {ancestor: () => ':hover', descendant: () => ':hover'},
}));

vi.mock('../generated/docsRegistry', async importOriginal => ({
  ...(await importOriginal<object>()),
  docsImageSizes: {'/docs-images/pics/do.png': {width: 180, height: 90}},
}));

const IMAGE = {src: '/docs-images/pics/do.png', alt: 'A chart.'};

const LIGHT = '{@swatch --color-text-primary light}';
const DARK = '{@swatch --color-text-primary dark}';

/** Each drawn tag's value text, in document order. */
function drawnValues(html: string): string[] {
  return [
    ...html.matchAll(
      /<span[^>]*aria-hidden="true"[^>]*>(?:<span[^>]*><\/span>)*<\/span><span[^>]*>(#[0-9A-F]{6,8})<\/span>/g,
    ),
  ].map(match => match[1]);
}

/** The text a reader sees, without tags or entities. */
function visibleText(html: string): string {
  return html
    .replace(/<[^>]+>/g, '')
    .replace(/&#x27;/g, "'")
    .replace(/&quot;/g, '"');
}

function guidance(items: {guidance: boolean; description: string}[]) {
  return renderToStaticMarkup(<BestPracticesBlock items={items} swatches />);
}

/** The backdrop and color scheme of each drawn tag's swatch frame. */
function drawnBackdrops(html: string): string[] {
  return [
    ...html.matchAll(
      /<span[^>]*aria-hidden="true"[^>]*style="([^"]*)"[^>]*>|<span[^>]*style="([^"]*)"[^>]*aria-hidden="true"[^>]*>/g,
    ),
  ].map(match => {
    const style = match[1] ?? match[2] ?? '';
    const backdrop = /background-color:\s*([^;]+)/.exec(style)?.[1] ?? '';
    const scheme = /color-scheme:\s*([^;]+)/.exec(style)?.[1] ?? '';
    return `${scheme} ${backdrop.trim()}`;
  });
}

describe("a tag's swatch backdrop", () => {
  it("is the color token tables' backdrop for the tag's mode", () => {
    const html = renderToStaticMarkup(
      <>{renderInlineMarkdown(`${LIGHT} and ${DARK}`)}</>,
    );
    expect(drawnBackdrops(html)).toEqual(['light #FFFFFF', 'dark #1C1C1E']);
  });
});

describe('a link label', () => {
  it('draws each swatch tag inside the link', () => {
    const html = renderToStaticMarkup(
      <>{renderInlineMarkdown(`See [${DARK} text](/docs/color).`)}</>,
    );
    expect(drawnValues(html)).toEqual(['#FFFFFF']);
    const link = /<a [^>]*href="\/docs\/color"[^>]*>(.*?)<\/a>/.exec(html);
    expect(drawnValues(link?.[1] ?? '')).toEqual(['#FFFFFF']);
    expect(visibleText(link?.[1] ?? '')).toBe('#FFFFFF text');
    expect(visibleText(html)).not.toContain('{@swatch');
  });

  it('shows an escaped tag with one @ fewer', () => {
    const html = renderToStaticMarkup(
      <>{renderInlineMarkdown('[write {@@swatch --color-border dark}](/x)')}</>,
    );
    expect(visibleText(html)).toBe('write {@swatch --color-border dark}');
  });
});

describe("a Do or Don't row on a doc page", () => {
  it('draws each swatch tag, a tag in a link label included', () => {
    const html = guidance([
      {guidance: true, description: `Write the text in ${LIGHT}.`},
      {guidance: false, description: `Link [${DARK} text](/docs/color).`},
    ]);
    expect(drawnValues(html)).toEqual(['#000000', '#FFFFFF']);
    expect(visibleText(html)).not.toContain('{@swatch');
  });

  it('shows an escaped tag with one @ fewer', () => {
    const html = guidance([
      {guidance: false, description: 'Write {@@swatch --color-border dark}.'},
    ]);
    expect(drawnValues(html)).toEqual([]);
    expect(visibleText(html)).toContain('Write {@swatch --color-border dark}.');
    expect(visibleText(html)).not.toContain('{@@swatch');
  });

  it('keeps a tag in a code span as written', () => {
    const html = guidance([
      {guidance: false, description: 'Write `{@swatch --color-border dark}`.'},
    ]);
    expect(drawnValues(html)).toEqual([]);
    expect(html).toMatch(
      /<code\b[^>]*>\{@swatch --color-border dark\}<\/code>/,
    );
  });

  it('keeps a tag as written on a component page', () => {
    const html = renderToStaticMarkup(
      <BestPracticesBlock items={[{guidance: true, description: LIGHT}]} />,
    );
    expect(drawnValues(html)).toEqual([]);
    expect(visibleText(html)).toContain(LIGHT);
  });
});

const section = (title: string, content: unknown[]) =>
  ({title, content}) as unknown as DocSection;

describe('a doc page', () => {
  it('renders bold prose labels alongside linked code and swatches', () => {
    const html = renderToStaticMarkup(
      <ContentBlockRenderer
        richProse
        block={{
          type: 'prose',
          text: '**Legend:** See `Card`. **Color:** ' + DARK,
        }}
      />,
    );
    expect(html).toMatch(/<strong[^>]*>Legend:<\/strong>/);
    expect(html).toMatch(/<strong[^>]*>Color:<\/strong>/);
    expect(html).toContain('href="/components/Card"');
    expect(drawnValues(html)).toEqual(['#FFFFFF']);
  });
  it('renders emphasis, component links, and swatches in rich list items', () => {
    const html = renderToStaticMarkup(
      <ContentBlockRenderer
        richProse
        block={{
          type: 'list',
          style: 'unordered',
          items: [`**Legend:** See \`Card\`. ${DARK}`],
        }}
      />,
    );
    expect(html).toMatch(/<strong[^>]*>Legend:<\/strong>/);
    expect(html).toContain('href="/components/Card"');
    expect(drawnValues(html)).toEqual(['#FFFFFF']);
  });

  it('draws the tags in guidance sections and in guidance beside prose', () => {
    const html = renderToStaticMarkup(
      <ReferenceDocView
        title="Colors"
        description="Fixture"
        sections={[
          section('Best practices', [
            {type: 'list', style: 'do', items: [`Use ${LIGHT}.`]},
            {type: 'list', style: 'dont', items: [`Avoid ${DARK}.`]},
          ]),
          section('Mixed', [
            {type: 'prose', text: `Prose ${DARK}.`},
            {type: 'list', style: 'do', items: [`Do ${LIGHT}.`]},
            {type: 'list', style: 'unordered', items: [`Item ${DARK}.`]},
          ]),
        ]}
      />,
    );
    expect(drawnValues(html)).toEqual([
      '#000000',
      '#FFFFFF',
      '#FFFFFF',
      '#000000',
      '#FFFFFF',
    ]);
    expect(visibleText(html)).not.toContain('{@swatch');
  });
});

describe('a picture on a doc page', () => {
  it("draws each tag in an image block's caption", () => {
    const html = renderToStaticMarkup(
      <ContentBlockRenderer
        block={{
          type: 'image',
          ...IMAGE,
          caption: `Fill ${DARK}, written {@@swatch --color-border dark}.`,
        }}
      />,
    );
    const caption = /<figcaption>(.*)<\/figcaption>/.exec(html)?.[1] ?? '';
    expect(drawnValues(caption)).toEqual(['#FFFFFF']);
    expect(visibleText(caption)).toBe(
      'Fill #FFFFFF, written {@swatch --color-border dark}.',
    );
  });

  it("draws each tag in a Do or Don't list with a picture outside a guidance section", () => {
    const html = renderToStaticMarkup(
      <ContentBlockRenderer
        block={{
          type: 'list',
          style: 'do',
          items: [{text: `Use ${LIGHT}.`, image: IMAGE}],
        }}
      />,
    );
    expect(drawnValues(html)).toEqual(['#000000']);
    expect(visibleText(html)).not.toContain('{@swatch');
  });

  it("draws each tag in the text of a Do or Don't item with a picture", () => {
    const html = renderToStaticMarkup(
      <BestPracticesBlock
        items={[
          {guidance: true, description: `Use ${LIGHT}.`, image: IMAGE},
          {
            guidance: false,
            description: 'Write {@@swatch --color-border dark}.',
            image: IMAGE,
          },
        ]}
        swatches
      />,
    );
    expect(drawnValues(html)).toEqual(['#000000']);
    expect(visibleText(html)).toContain('Write {@swatch --color-border dark}.');
    expect(html).toContain('alt="A chart."');
  });

  it('draws the tags in items with pictures and captions on a page', () => {
    const html = renderToStaticMarkup(
      <ReferenceDocView
        title="Colors"
        description="Fixture"
        sections={[
          section('Best practices', [
            {
              type: 'list',
              style: 'do',
              items: [{text: `Use ${LIGHT}.`, image: IMAGE}],
            },
          ]),
          section('Pictures', [
            {type: 'image', ...IMAGE, caption: `Fill ${DARK}.`},
            {
              type: 'list',
              style: 'unordered',
              items: [{text: `Item ${LIGHT}.`, image: IMAGE}],
            },
            {
              type: 'list',
              style: 'dont',
              items: [{text: `Avoid ${DARK}.`, image: IMAGE}],
            },
          ]),
        ]}
      />,
    );
    expect(drawnValues(html)).toEqual([
      '#000000',
      '#FFFFFF',
      '#000000',
      '#FFFFFF',
    ]);
    expect(visibleText(html)).not.toContain('{@swatch');
  });
});

describe('a table with a light and a dark column', () => {
  function table(rows: string[][]) {
    return renderToStaticMarkup(
      <ContentBlockRenderer
        block={{
          type: 'table',
          headers: ['Element', 'Neutral theme (light)', 'Neutral theme (dark)'],
          rows,
        }}
      />,
    );
  }

  it('draws a tag alone in a cell as its swatch, then its value', () => {
    const html = table([['Crosshair', LIGHT, DARK]]);
    expect(drawnValues(html)).toEqual(['#000000', '#FFFFFF']);
    expect(visibleText(html)).not.toContain('{@swatch');
  });

  it('draws two tags and text in one cell, keeping the text', () => {
    const html = table([
      [
        'Tooltip text',
        `${LIGHT} ${LIGHT} Matches series`,
        `${DARK} ${DARK} Matches series`,
      ],
    ]);
    expect(drawnValues(html)).toEqual([
      '#000000',
      '#000000',
      '#FFFFFF',
      '#FFFFFF',
    ]);
    expect(visibleText(html).match(/Matches series/g)).toHaveLength(2);
  });
});
