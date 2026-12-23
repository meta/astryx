// Copyright (c) Meta Platforms, Inc. and affiliates.

// @vitest-environment jsdom

/**
 * @file A tabbed doc page shows only the tabs that hold a section. With no
 * Implementation section there is no Implementation tab, and a URL that names
 * a tab the page lacks opens the first tab the page shows. The reference view
 * is stubbed to render the page's navigation and its panel, and the color sets
 * are stubbed out.
 */

import '@testing-library/jest-dom/vitest';
import {cleanup, render, screen} from '@testing-library/react';
import type {ReactNode} from 'react';
import {afterEach, describe, expect, it, vi} from 'vitest';
import type {DocSection} from '../generated/docsRegistry';
import {
  CHART_STYLING_TABS,
  LAYOUT_INTERACTIONS_TABS,
  presentTabs,
  sectionsByTab,
} from '../lib/docTabs.mjs';

let search = '';
vi.mock('next/navigation', () => ({
  usePathname: () => '/docs/some-tabbed-page',
  useRouter: () => ({replace: () => {}}),
  useSearchParams: () => new URLSearchParams(search),
}));
vi.mock('../components/docs/ReferenceDocView', () => ({
  ReferenceDocView: ({
    navigation,
    panel,
    sections,
  }: {
    navigation: ReactNode;
    panel?: {id: string; labelledBy: string};
    sections: DocSection[];
  }) => (
    <article>
      {navigation}
      {panel ? (
        <div role="tabpanel" id={panel.id} aria-labelledby={panel.labelledBy}>
          {sections.map(section => section.title).join(', ')}
        </div>
      ) : null}
    </article>
  ),
}));

vi.mock('../components/docs/FoundationsColorSets', () => ({
  FoundationsColorSets: () => null,
}));

const {FoundationsDocView} =
  await import('../components/docs/FoundationsDocView');
const {GuidelinesImplementationDocView} =
  await import('../components/docs/GuidelinesImplementationDocView');

const section = (id: string, title: string): DocSection => ({
  id,
  title,
  content: [{type: 'prose', text: title}],
});
const guidelinesOnly = [section('guidelines-data-content', 'Data content')];
const guidelinesAndTokens = [
  section('guidelines-chart-styling', 'Chart styling'),
  section('tokens-categorical', 'Categorical'),
];

const expectTabs = (names: string[]) => {
  expect(screen.getAllByRole('tab')).toHaveLength(names.length);
  for (const name of names) {
    expect(screen.getByRole('tab', {name})).toBeInTheDocument();
  }
};
const expectSelected = (name: string) =>
  expect(screen.getByRole('tab', {selected: true})).toHaveAccessibleName(name);

describe('tabs from the sections a page has', () => {
  afterEach(() => {
    cleanup();
    search = '';
  });

  it('puts an unprefixed section on the first tab when no tab is Implementation', () => {
    const tabs = [
      {id: 'guidelines', label: 'Guidelines'},
      {id: 'tokens', label: 'Tokens'},
    ] as const;
    const split = sectionsByTab(tabs, [
      section('overview', 'Overview'),
      section('tokens-categorical', 'Categorical'),
    ]);
    expect(split.guidelines.map(item => item.title)).toEqual(['Overview']);
    expect(split.tokens.map(item => item.title)).toEqual(['Categorical']);
  });

  it('shows only the tabs that hold a section', () => {
    const split = sectionsByTab(CHART_STYLING_TABS, guidelinesAndTokens);
    expect(presentTabs(CHART_STYLING_TABS, split).map(tab => tab.id)).toEqual([
      'guidelines',
      'tokens',
    ]);
  });

  it('shows one Guidelines tab on a page with only Guidelines sections', () => {
    render(
      <GuidelinesImplementationDocView
        tabs={LAYOUT_INTERACTIONS_TABS}
        idPrefix="layout-interactions"
        title="Layout & interactions"
        description="How charts adapt."
        sections={guidelinesOnly}
      />,
    );
    expectTabs(['Guidelines']);
    expectSelected('Guidelines');
    expect(screen.getByRole('tabpanel')).toHaveTextContent('Data content');
  });

  it('shows Guidelines and Tokens, and no Implementation tab, when the page has no Implementation section', () => {
    render(
      <FoundationsDocView
        title="Styling"
        description="Chart color."
        sections={guidelinesAndTokens}
      />,
    );
    expectTabs(['Guidelines', 'Tokens']);
    expectSelected('Guidelines');
    for (const tab of screen.getAllByRole('tab')) {
      const panel = document.getElementById(
        tab.getAttribute('aria-controls') ?? '',
      );
      expect(panel, tab.textContent ?? '').toHaveAttribute('role', 'tabpanel');
    }
  });

  it('opens the first tab the page shows when the URL names a tab the page lacks', () => {
    search = 'tab=implementation';
    render(
      <FoundationsDocView
        title="Styling"
        description="Chart color."
        sections={guidelinesAndTokens}
      />,
    );
    expectSelected('Guidelines');
    expect(screen.getByRole('tabpanel')).toHaveTextContent('Chart styling');
  });

  it('opens the first tab the page shows, not Guidelines, on a page with only Tokens sections', () => {
    search = 'tab=implementation';
    render(
      <FoundationsDocView
        title="Styling"
        description="Chart color."
        sections={[section('tokens-categorical', 'Categorical')]}
      />,
    );
    expectTabs(['Tokens']);
    expectSelected('Tokens');
    expect(screen.getByRole('tabpanel')).toHaveTextContent('Categorical');
  });

  it('still opens the Tokens tab from ?tab=tokens', () => {
    search = 'tab=tokens';
    render(
      <FoundationsDocView
        title="Styling"
        description="Chart color."
        sections={guidelinesAndTokens}
      />,
    );
    expectSelected('Tokens');
    expect(screen.getByRole('tabpanel')).toHaveTextContent('Categorical');
  });
});
