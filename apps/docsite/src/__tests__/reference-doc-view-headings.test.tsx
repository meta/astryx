// Copyright (c) Meta Platforms, Inc. and affiliates.

// @vitest-environment jsdom

/**
 * @file Which section headings a docs page renders. A simple page renders no
 * section heading, whether its one section is prose or do and don't lists. A
 * lone empty section renders its heading. A first section that repeats the
 * page title renders no heading and leaves the outline. The children that
 * need compiled StyleX are stubbed: this test reads which headings and
 * outline items the view asks for.
 */

import '@testing-library/jest-dom/vitest';
import {cleanup, render, screen} from '@testing-library/react';
import type {ReactNode} from 'react';
import {afterEach, describe, expect, it, vi} from 'vitest';
import type {DocSection} from '../generated/docsRegistry';

vi.mock('../components/docs/AnchorHeading', () => ({
  AnchorHeading: ({id, children}: {id: string; children: ReactNode}) => (
    <h2 id={id}>{children}</h2>
  ),
}));
vi.mock('../components/docs/DocPageLayout', () => ({
  DocPageLayout: ({
    title,
    outline,
    children,
  }: {
    title: string;
    outline: {id: string; label: string}[];
    children: ReactNode;
  }) => (
    <article>
      <h1>{title}</h1>
      <nav aria-label="On this page">
        {outline.map(item => (
          <a key={item.id} href={`#${item.id}`}>
            {item.label}
          </a>
        ))}
      </nav>
      {children}
    </article>
  ),
}));
vi.mock('../components/docs/BestPracticesBlock', () => ({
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
const outlineLabels = () =>
  screen.queryAllByRole('link').map(link => link.textContent);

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
    expect(outlineLabels()).toEqual(['One', 'Two']);
  });

  it('renders no heading for a first section that repeats the page title, and keeps its anchor', () => {
    view([
      {
        title: 'Page',
        content: [{type: 'prose', text: 'What this page covers.'}],
      },
      {title: 'Two', content: [{type: 'prose', text: 'Two.'}]},
      {title: 'Three', content: [{type: 'prose', text: 'Three.'}]},
    ]);
    expect(screen.getAllByRole('heading').map(h => h.textContent)).toEqual([
      'Page',
      'Two',
      'Three',
    ]);
    expect(sectionHeadings().map(heading => heading.textContent)).toEqual([
      'Two',
      'Three',
    ]);
    expect(outlineLabels()).toEqual(['Two', 'Three']);
    expect(screen.getByText('What this page covers.')).toBeInTheDocument();
    expect(document.getElementById('page')).not.toBeNull();
  });
});
