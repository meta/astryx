// Copyright (c) Meta Platforms, Inc. and affiliates.

// @vitest-environment jsdom

/**
 * @file docs-page-component-links.test.ts
 * @input Every topic in the generated docs registry, and the docs page
 * @output Proof that a docs page hands its view each section as authored, so
 *   a bare word that spells a component name stays text. Only a code span or
 *   an explicit link points at a component page. The tabbed pages (Styling,
 *   Layout & interactions) are rendered: on each tab, each code span whose
 *   text is a component's name links once to its page, and nothing else
 *   links to a component page.
 * @position Docs page data verification. code-linkifiers.test.ts covers which
 *   code spans link.
 * Run: pnpm -F @astryxdesign/docsite test
 */

import {cleanup, render} from '@testing-library/react';
import {createElement, type ReactElement} from 'react';
import {afterEach, describe, expect, it, vi} from 'vitest';
import DocPage from '../app/(docs)/docs/[topic]/page';
import {buildOutline} from '../components/docs/docOutline';
import {components} from '../generated/componentRegistry';
import {docTopics, type DocSection} from '../generated/docsRegistry';

const navigation = vi.hoisted(() => ({tab: ''}));

// The docsite's own StyleX is compiled by its Babel build, not by Vitest, and
// the live chart examples need that build. The test reads the page's text.
vi.mock('@stylexjs/stylex', () => ({
  create: <T>(styles: T) => styles,
  props: () => ({}),
  firstThatWorks: <T>(...values: T[]) => values[0],
  defineMarker: () => ({}),
  defineConsts: <T>(values: T) => values,
  defineVars: <T>(values: T) => values,
  keyframes: () => 'keyframes',
  when: {ancestor: () => ':hover', descendant: () => ':hover'},
}));
vi.mock('../components/component-detail/ExampleBlock', () => ({
  ExampleBlock: ({entry}: {entry: {anchorId?: string}}) =>
    createElement('div', {id: entry.anchorId}),
}));
vi.mock('../components/docs/LayoutDemoBlock', () => ({
  LayoutDemoBlock: () => null,
  LegendDemoBlock: () => null,
  LegendDirectionDemoBlock: () => null,
  LiveOrdersDemoBlock: () => null,
  OrderStatesDemoBlock: () => null,
  ProductSeriesDemoBlock: () => null,
}));
vi.mock('next/navigation', () => ({
  notFound: () => {
    throw new Error('not found');
  },
  usePathname: () => '/docs/page',
  useRouter: () => ({replace: () => {}}),
  useSearchParams: () =>
    new URLSearchParams(navigation.tab ? {tab: navigation.tab} : {}),
}));

describe('a docs page', () => {
  it('hands its view every section as authored', async () => {
    for (const topic of docTopics) {
      const page = await DocPage({
        params: Promise.resolve({topic: topic.topic}),
      });
      expect(page.props.sections).toEqual(topic.sections);
    }
  });
});

const TABBED_PAGES = [
  {
    topic: 'visualization-chart-styling',
    tabs: ['guidelines', 'implementation'],
  },
  {
    topic: 'visualization-layout-and-interactions',
    tabs: ['guidelines', 'implementation'],
  },
] as const;

// Every documented component and hook, each of which has a /components page.
const COMPONENT_NAMES = new Set(
  Object.values(components)
    .flat()
    .map(({name}) => name),
);

/**
 * The sections a tab shows, by the pages' authored rule: a section whose id
 * starts with `<tab>-` belongs to that tab, and any other to Implementation.
 */
function tabSections(sections: DocSection[], tab: string): DocSection[] {
  const tabOf = (section: DocSection) =>
    TABBED_PAGES[0].tabs.find(each => section.id?.startsWith(`${each}-`)) ??
    (section.id?.startsWith('tokens-') ? 'tokens' : 'implementation');
  return sections.filter(section => tabOf(section) === tab);
}

/** The text of a block that the page renders as prose: its code spans link. */
function blockText(block: DocSection['content'][number]): string[] {
  if (block.type === 'prose') {
    return [block.text ?? ''];
  }
  if (block.type === 'list') {
    return (block.items ?? []).map(item =>
      typeof item === 'string' ? item : (item.text ?? ''),
    );
  }
  if (block.type === 'table') {
    return [...(block.headers ?? []), ...(block.rows ?? []).flat()];
  }
  return [];
}

/**
 * One `/components/<Name>` entry for each code span in the sections whose
 * text is a component's name, or its JSX tag (`<Name>`, `<Name />`).
 */
function expectedLinks(sections: DocSection[]): string[] {
  const links: string[] = [];
  for (const section of sections) {
    for (const block of section.content) {
      for (const text of blockText(block)) {
        for (const [, code] of text.matchAll(/`([^`]+)`/g)) {
          const name =
            /^<([A-Z]\w*)\s*\/?>$/.exec(code.trim())?.[1] ?? code.trim();
          if (COMPONENT_NAMES.has(name)) {
            links.push(`/components/${name}`);
          }
        }
      }
    }
  }
  return links.sort();
}

describe('a tabbed docs page', () => {
  afterEach(() => {
    cleanup();
    navigation.tab = '';
  });

  for (const {topic: slug, tabs} of TABBED_PAGES) {
    for (const tab of tabs) {
      it(`links each component code span once on its tab: ${slug} ${tab}`, async () => {
        const topic = docTopics.find(each => each.topic === slug);
        expect(topic, slug).toBeDefined();
        navigation.tab = tab;
        const page = (await DocPage({
          params: Promise.resolve({topic: slug}),
        })) as ReactElement;
        const {container} = render(createElement('div', null, page));
        const rendered = [
          ...container.querySelectorAll('a[href^="/components/"]'),
        ]
          .map(link => link.getAttribute('href') ?? '')
          .sort();
        expect(rendered).toEqual(
          expectedLinks(tabSections(topic?.sections ?? [], tab)),
        );
      });
    }
  }

  it('keeps every internal link on the Data visualization pages and tabs valid', async () => {
    const root = 'visualization';
    const pages = docTopics.filter(
      topic => topic.topic === root || topic.parent === root,
    );
    expect(pages).toHaveLength(5);
    const views = new Map<
      string,
      {tab: string; ids: Set<string>; hrefs: string[]}[]
    >();
    for (const {topic} of pages) {
      const tabs = TABBED_PAGES.find(page => page.topic === topic)?.tabs;
      const viewTabs: string[] = tabs ? [...tabs] : [''];
      if (topic === `${root}-chart-styling`) {
        viewTabs.push('tokens');
      }
      const page = (await DocPage({
        params: Promise.resolve({topic}),
      })) as ReactElement;
      const results = [];
      for (const tab of viewTabs) {
        navigation.tab = tab;
        const {container, unmount} = render(createElement('div', null, page));
        results.push({
          tab,
          ids: new Set(
            [...container.querySelectorAll('[id]')].map(element => element.id),
          ),
          hrefs: [...container.querySelectorAll('a[href]')].map(
            link => link.getAttribute('href') ?? '',
          ),
        });
        unmount();
      }
      views.set(`/docs/${topic}`, results);
    }

    for (const [path, pageViews] of views) {
      for (const {tab, hrefs} of pageViews) {
        for (const href of new Set(hrefs)) {
          const context = `${path} (${tab || 'overview'}) → ${href}`;
          if (href.startsWith('/components/')) {
            expect(
              COMPONENT_NAMES.has(href.slice('/components/'.length)),
              context,
            ).toBe(true);
            continue;
          }
          if (!href.startsWith('/docs/') && !href.startsWith('#')) {
            continue;
          }
          const url = new URL(href, `https://example.com${path}`);
          const anchor = decodeURIComponent(url.hash.slice(1));
          const targetTab =
            url.searchParams.get('tab') ?? (href.startsWith('#') ? tab : null);
          expect(url.pathname, context).not.toMatch(
            /^\/docs\/(?:data-visualization|visualization-foundations|visualization-styling)(?:-|$)/,
          );
          const targets = views.get(url.pathname);
          if (targets) {
            expect(
              targets.some(
                target =>
                  (targetTab == null || target.tab === targetTab) &&
                  (!anchor || target.ids.has(anchor)),
              ),
              context,
            ).toBe(true);
          } else {
            const page = docTopics.find(
              each => `/docs/${each.topic}` === url.pathname,
            );
            expect(page, context).toBeDefined();
            if (anchor) {
              expect(
                buildOutline(page?.sections ?? []).outline.map(item => item.id),
                context,
              ).toContain(anchor);
            }
          }
        }
      }
    }
  });

  it('finds component code spans to check on the tabbed pages', () => {
    const total = TABBED_PAGES.flatMap(({topic: slug, tabs}) =>
      tabs.flatMap(tab =>
        expectedLinks(
          tabSections(
            docTopics.find(each => each.topic === slug)?.sections ?? [],
            tab,
          ),
        ),
      ),
    );
    expect(total.length).toBeGreaterThan(0);
  });
});
