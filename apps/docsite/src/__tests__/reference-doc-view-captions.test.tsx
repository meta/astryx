// Copyright (c) Meta Platforms, Inc. and affiliates.

// @vitest-environment jsdom

/**
 * @file Live example captions come from the doc. The prose right after a live
 * example's code is the example's description, and the page shows it once.
 * StyleX, the children that need it compiled and the live examples are
 * stubbed: an example renders as a figure with its description.
 */

import '@testing-library/jest-dom/vitest';
import {cleanup, render, screen} from '@testing-library/react';
import type {ReactNode} from 'react';
import {afterEach, describe, expect, it, vi} from 'vitest';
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
vi.mock('../components/component-detail/ExampleBlock', () => ({
  ExampleBlock: ({entry}: {entry: {name: string; description: string}}) => (
    <figure aria-label={entry.name}>
      <figcaption>{entry.description}</figcaption>
    </figure>
  ),
}));
vi.mock('../components/docs/LayoutDemoBlock', () => ({
  LayoutDemoBlock: () => null,
  LegendDemoBlock: () => null,
  LegendDirectionDemoBlock: () => null,
  LiveOrdersDemoBlock: () => null,
  OrderStatesDemoBlock: () => null,
  ProductSeriesDemoBlock: () => null,
}));
vi.mock('../components/docs/AnchorHeading', () => ({
  AnchorHeading: ({id, children}: {id: string; children: ReactNode}) => (
    <h2 id={id}>{children}</h2>
  ),
}));
vi.mock('../components/docs/DocPageLayout', () => ({
  DocPageLayout: ({title, children}: {title: string; children: ReactNode}) => (
    <article>
      <h1>{title}</h1>
      {children}
    </article>
  ),
}));
vi.mock('../components/docs/BestPracticesBlock', () => ({
  guidanceRow: (guidance: boolean, item: string | {text: string}) => ({
    guidance,
    description: typeof item === 'string' ? item : item.text,
  }),
  BestPracticesBlock: ({items}: {items: {description: string}[]}) => (
    <ul>
      {items.map(item => (
        <li key={item.description}>{item.description}</li>
      ))}
    </ul>
  ),
}));
vi.mock('../components/docs/ContentBlockRenderer', () => ({
  ContentBlockRenderer: ({block}: {block: {text?: string}}) => (
    <p>{block.text}</p>
  ),
}));

const {ReferenceDocView} = await import('../components/docs/ReferenceDocView');

afterEach(cleanup);

const view = (sections: DocSection[]) =>
  render(<ReferenceDocView title="Page" description="" sections={sections} />);

const code = (label: string) =>
  ({type: 'code', lang: 'tsx', label, code: '// example'}) as const;
const prose = (text: string) => ({type: 'prose', text}) as const;

describe('live example captions', () => {
  it('shows the prose after a Chart types example as its description, once', () => {
    view([
      {
        id: 'combining-marks',
        title: 'Combining marks',
        content: [
          code('Orders against a weekly target'),
          prose('The dashed line marks the target.'),
          prose('Use a band for a range.'),
        ],
      },
    ]);
    const example = screen.getByRole('figure', {
      name: 'Orders against a weekly target',
    });
    expect(example).toHaveTextContent('The dashed line marks the target.');
    expect(
      screen.getAllByText('The dashed line marks the target.'),
    ).toHaveLength(1);
    expect(screen.getByText('Use a band for a range.')).toBeInTheDocument();
  });

  it('shows the prose after a Layout & interactions example as its description, once', () => {
    view([
      {
        id: 'guidelines-interactions',
        title: 'Interactions',
        content: [
          code('Zoom range'),
          prose('Zoom in changes the dates shown.'),
        ],
      },
    ]);
    expect(screen.getByRole('figure', {name: 'Zoom range'})).toHaveTextContent(
      'Zoom in changes the dates shown.',
    );
    expect(
      screen.getAllByText('Zoom in changes the dates shown.'),
    ).toHaveLength(1);
  });

  it('keeps prose after an unknown code label in a section with no id', () => {
    view([
      {
        title: 'Overview',
        content: [code('A snippet with no preview'), prose('Read this next.')],
      },
      {
        title: 'More',
        content: [code('toString'), prose('And this.')],
      },
    ]);
    expect(screen.queryByRole('figure')).toBeNull();
    expect(screen.getByText('Read this next.')).toBeInTheDocument();
    expect(screen.getByText('And this.')).toBeInTheDocument();
  });

  it('keeps prose after a code block with no live example as prose', () => {
    view([
      {
        id: 'implementation-motion',
        title: 'Motion',
        content: [code('A plain snippet'), prose('Read this after the code.')],
      },
    ]);
    expect(screen.queryByRole('figure')).toBeNull();
    expect(screen.getByText('Read this after the code.')).toBeInTheDocument();
  });
});
