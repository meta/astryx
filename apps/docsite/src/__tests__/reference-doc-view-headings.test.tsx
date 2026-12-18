// Copyright (c) Meta Platforms, Inc. and affiliates.

// @vitest-environment jsdom

/**
 * @file Which section headings a docs page renders. A simple page renders no
 * section heading, whether its one section is prose or do and don't lists. A
 * lone empty section renders its heading. StyleX, the children that need it
 * compiled and the live examples are stubbed: this test reads which headings
 * the view asks for.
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
  ExampleBlock: () => null,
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
const sectionHeadings = () => screen.queryAllByRole('heading', {level: 2});

describe('ReferenceDocView section headings', () => {
  it('renders no section heading on a page whose one section is do and don’t lists', () => {
    view([
      {
        title: 'Best practices',
        content: [{type: 'list', style: 'do', items: ['Label the axes.']}],
      },
    ]);
    expect(sectionHeadings()).toHaveLength(0);
    expect(screen.getByText('Label the axes.')).toBeInTheDocument();
    expect(document.getElementById('best-practices')).not.toBeNull();
  });

  it('renders no section heading on a page whose one section is prose', () => {
    view([
      {title: 'Overview', content: [{type: 'prose', text: 'Intro text.'}]},
    ]);
    expect(sectionHeadings()).toHaveLength(0);
    expect(document.getElementById('overview')).not.toBeNull();
  });

  it('renders the heading of a lone empty section', () => {
    view([{title: 'Chart types', content: []}]);
    expect(sectionHeadings().map(heading => heading.textContent)).toEqual([
      'Chart types',
    ]);
  });

  it('renders every section heading on a page with several sections', () => {
    view([
      {title: 'One', content: [{type: 'prose', text: 'One.'}]},
      {
        title: 'Two',
        content: [{type: 'list', style: 'dont', items: ['Two.']}],
      },
    ]);
    expect(sectionHeadings().map(heading => heading.textContent)).toEqual([
      'One',
      'Two',
    ]);
  });
});
