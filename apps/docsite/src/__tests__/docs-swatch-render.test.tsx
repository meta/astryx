// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file A doc page draws each swatch tag wherever a tag may sit: prose, a
 * list item, a Do or Don't row, and a link label, with an escaped tag shown
 * with one `@` fewer and a tag in a code span shown as written. A component
 * page's guidance keeps a tag as written.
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

describe('a doc page', () => {
  const section = (title: string, content: unknown[]) =>
    ({title, content}) as unknown as DocSection;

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
