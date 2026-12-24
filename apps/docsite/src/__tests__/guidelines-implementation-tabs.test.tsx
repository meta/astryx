// Copyright (c) Meta Platforms, Inc. and affiliates.

// @vitest-environment jsdom

/**
 * @file The tabs of the Layout & interactions and Chart types pages each
 * control a panel that is in the page: the active tab's panel holds the content, and each inactive tab's
 * panel is an empty hidden one. The reference view is stubbed to render the
 * page's navigation and its panel.
 */

import '@testing-library/jest-dom/vitest';
import {cleanup, render, screen} from '@testing-library/react';
import type {ReactNode} from 'react';
import {afterEach, describe, expect, it, vi} from 'vitest';
import type {DocSection} from '../generated/docsRegistry';

vi.mock('next/navigation', () => ({
  usePathname: () => '/docs/visualization-layout-and-interactions',
  useRouter: () => ({replace: () => {}}),
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock('../components/docs/ReferenceDocView', () => ({
  ReferenceDocView: ({
    navigation,
    panel,
  }: {
    navigation: ReactNode;
    panel: {id: string; labelledBy: string};
  }) => (
    <article>
      {navigation}
      <div role="tabpanel" id={panel.id} aria-labelledby={panel.labelledBy} />
    </article>
  ),
}));

const {GuidelinesImplementationDocView} =
  await import('../components/docs/GuidelinesImplementationDocView');
const {CHART_TYPES_TABS, LAYOUT_INTERACTIONS_TABS} =
  await import('../lib/docTabs.mjs');

const sections: DocSection[] = [
  {
    id: 'guidelines-data-content',
    title: 'Data content',
    content: [{type: 'prose', text: 'Guidance.'}],
  },
  {
    id: 'implementation-overview',
    title: 'Overview',
    content: [{type: 'prose', text: 'Code.'}],
  },
];

describe('Guidelines and Implementation tabs', () => {
  afterEach(cleanup);

  it.each([
    ['Layout & interactions', LAYOUT_INTERACTIONS_TABS, 'layout-interactions'],
    ['Chart types', CHART_TYPES_TABS, 'chart-types'],
  ])(
    'point each tab at a panel in the %s page',
    (title, pageTabs, idPrefix) => {
      render(
        <GuidelinesImplementationDocView
          title={title}
          description="How charts adapt."
          sections={sections}
          tabs={pageTabs}
          idPrefix={idPrefix}
        />,
      );
      const tabs = screen.getAllByRole('tab');
      expect(tabs).toHaveLength(2);
      for (const tab of tabs) {
        const controls = tab.getAttribute('aria-controls');
        expect(controls, tab.textContent ?? '').toBeTruthy();
        const panel = document.getElementById(controls ?? '');
        expect(panel, controls ?? '').not.toBeNull();
        expect(panel).toHaveAttribute('role', 'tabpanel');
      }
    },
  );
});
