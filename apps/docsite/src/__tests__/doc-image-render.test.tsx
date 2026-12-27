// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file How a docs page renders a picture, as the static build does (server
 * markup): an image block is an `<img>` with its alt, its size and lazy
 * loading, a figure when it has a caption, and a `<picture>` whose dark
 * source the browser picks in dark mode when it has a dark file; a do/don't
 * item's picture renders
 * below its text in its own row; a string item renders as before.
 *
 * Run: pnpm -F @astryxdesign/docsite test
 */

import {renderToStaticMarkup} from 'react-dom/server';
import {describe, expect, it, vi} from 'vitest';
import {ContentBlockRenderer} from '../components/docs/ContentBlockRenderer';
import {BestPracticesBlock} from '../components/docs/BestPracticesBlock';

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
  docsImageSizes: {
    '/docs-images/pics/a@2x.png': {width: 320, height: 160},
    '/docs-images/pics/do.png': {width: 180, height: 90},
    '/docs-images/pics/r.png': {width: 480, height: 8},
  },
}));

describe('an image block', () => {
  it('renders an img with its alt, size and lazy loading, in a figure with its caption', () => {
    const html = renderToStaticMarkup(
      <ContentBlockRenderer
        block={{
          type: 'image',
          src: '/docs-images/pics/a@2x.png',
          alt: 'Four bars.',
          caption: 'The caption.',
        }}
      />,
    );
    expect(html).toMatch(/^<figure/);
    expect(html).toContain('alt="Four bars."');
    expect(html).toContain('width="320"');
    expect(html).toContain('height="160"');
    expect(html).toContain('loading="lazy"');
    expect(html).toContain('decoding="async"');
    expect(html).toMatch(
      /<figcaption>.*The caption\..*<\/figcaption><\/figure>$/,
    );
  });

  it("renders a dark file as a source the browser picks in dark mode, at the light file's size", () => {
    const html = renderToStaticMarkup(
      <ContentBlockRenderer
        block={{
          type: 'image',
          src: '/docs-images/pics/a@2x.png',
          darkSrc: '/docs-images/pics/a@2x.dark.png',
          alt: 'Four bars.',
        }}
      />,
    );
    expect(html).toMatch(
      /^<picture><source srcSet="\/docs-images\/pics\/a@2x\.dark\.png" media="\(prefers-color-scheme: dark\)"\/><img src="\/docs-images\/pics\/a@2x\.png"/,
    );
    expect(html).toContain('width="320"');
    expect(html).toContain('height="160"');
    expect(html).toMatch(/<\/picture>$/);
  });

  it('renders a decorative image with an empty alt and no figure', () => {
    const html = renderToStaticMarkup(
      <ContentBlockRenderer
        block={{
          type: 'image',
          src: '/docs-images/pics/r.png',
          decorative: true,
        }}
      />,
    );
    expect(html).toMatch(/^<img [^>]*alt=""[^>]*loading="lazy"/);
    expect(html).not.toContain('<figure');
  });
});

describe("a do or don't list rendered as a block", () => {
  it('shows its pictures as guidance rows, not text alone', () => {
    const html = renderToStaticMarkup(
      <ContentBlockRenderer
        block={{
          type: 'list',
          style: 'dont',
          items: [
            'Plain item.',
            {
              text: 'Pictured item.',
              image: {src: '/docs-images/pics/do.png', alt: 'A labeled bar.'},
            },
          ],
        }}
      />,
    );
    expect(html).toContain('alt="A labeled bar."');
    expect(html).toContain('Pictured item.');
    expect(html).toContain('Plain item.');
  });
});

describe("a do or don't item with a picture", () => {
  it('renders the picture below its text in the same row, and a string item alone', () => {
    const html = renderToStaticMarkup(
      <BestPracticesBlock
        items={[
          {guidance: true, description: 'Plain item.'},
          {
            guidance: true,
            description: 'Pictured item.',
            image: {src: '/docs-images/pics/do.png', alt: 'A labeled bar.'},
          },
        ]}
      />,
    );
    const rows = html.split('<tr').slice(1);
    const pictured = rows.find(row => row.includes('Pictured item.')) ?? '';
    expect(pictured.indexOf('Pictured item.')).toBeLessThan(
      pictured.indexOf('alt="A labeled bar."'),
    );
    expect(pictured).toContain('width="180"');
    const plain = rows.find(row => row.includes('Plain item.')) ?? '';
    expect(plain).not.toContain('<img');
  });
});
