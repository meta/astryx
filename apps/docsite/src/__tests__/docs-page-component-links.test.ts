// Copyright (c) Meta Platforms, Inc. and affiliates.

// @vitest-environment jsdom

/**
 * @file docs-page-component-links.test.ts
 * @input Every topic in the generated docs registry, and the docs page
 * @output Proof that a docs page hands its view each section as authored, so
 *   a bare word that spells a component name stays text. Only a code span or
 *   an explicit link points at a component page. The tabbed pages (Styling,
 *   Layout & interactions, Chart types) are rendered: on each tab, each code span whose
 *   text is a component's name links once to its page, and nothing else
 *   links to a component page. Each cross-reference on the Data visualization
 *   pages opens the page, section and heading that the terminal docs name.
 * @position Docs page data verification. code-linkifiers.test.ts covers which
 *   code spans link.
 * Run: pnpm -F @astryxdesign/docsite test
 */

import {execFileSync} from 'node:child_process';
import path from 'node:path';
import {cleanup, render} from '@testing-library/react';
import {createElement, type ReactElement} from 'react';
import {afterEach, describe, expect, it, vi} from 'vitest';
import {routeSlug} from '../../scripts/docs-pages.mjs';
import DocPage from '../app/(docs)/docs/[topic]/page';
import {buildOutline} from '../components/docs/docOutline';
import {components} from '../generated/componentRegistry';
import {
  docRedirects,
  docTopics,
  docsTreeRoutes,
  type DocSection,
} from '../generated/docsRegistry';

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
  {
    topic: 'visualization-chart-types',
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

/**
 * A cross-reference as the terminal docs print it: an optional bold label,
 * then the section (and heading) it names, then the command that opens the
 * guide, or `this guide` for a section of the guide it sits in.
 */
const CLI_REFERENCE =
  /(?:\*\*([^*]+)\*\* \(see )?(?:"([^"]+)"(?: under "([^"]+)")? in )?(?:`astryx docs ([\w/-]+)`|this guide)/g;

/** A block of a guide's section, as either surface carries it. */
type TextBlock = {
  type?: string;
  text?: string;
  items?: Array<string | {text?: string}>;
  rows?: string[][];
};

/** A guide as `astryx docs <route> --json` answers it. */
type Guide = {
  type: string;
  data: {sections?: Array<{id?: string; title: string; content?: TextBlock[]}>};
};

const guides = new Map<string, Guide>();

/**
 * A guide as the terminal docs read it, in JSON: the same CLI an agent runs,
 * in its own process, because this file renders pages under jsdom.
 */
function readGuide(route: string): Guide {
  let guide = guides.get(route);
  if (!guide) {
    const astryx = path.resolve(
      import.meta.dirname,
      '../../node_modules/.bin/astryx',
    );
    guide = JSON.parse(
      execFileSync(astryx, ['docs', route, '--detail', 'full', '--json'], {
        encoding: 'utf8',
        maxBuffer: 64 * 1024 * 1024,
      }),
    ) as Guide;
    guides.set(route, guide);
  }
  return guide;
}

/** The tab a section of a tabbed page shows on, by the pages' rule. */
function sectionTab(topic: string, section: DocSection): string {
  if (!TABBED_PAGES.some(page => page.topic === topic)) {
    return '';
  }
  return (
    TABBED_PAGES[0].tabs.find(each => section.id?.startsWith(`${each}-`)) ??
    (section.id?.startsWith('tokens-') ? 'tokens' : 'implementation')
  );
}

/**
 * Where a guide starts on the site: the page that holds it and the index of
 * its first section there, by the guide's redirect (or its own page).
 */
function guideStart(route: string) {
  const slug = routeSlug(route);
  const [where, anchor] = (docRedirects[slug] ?? `/docs/${slug}`).split('#');
  const topic = where.split('?')[0].slice('/docs/'.length);
  const page = docTopics.find(each => each.topic === topic);
  const start = anchor
    ? buildOutline(page?.sections ?? []).sectionIds.indexOf(anchor)
    : 0;
  return {page, start};
}

/**
 * Whether a docsite section is the CLI section with this id. The Styling page
 * shows the Token reference guides on its Tokens tab, with `tokens-` before
 * each section id.
 */
function isSection(shownId: string | undefined, cliId: string | undefined) {
  return shownId === cliId || shownId === `tokens-${cliId}`;
}

/** The text of every block of a section, in order. */
function sectionTexts(section: {content?: TextBlock[]}): string[] {
  return (section.content ?? []).flatMap(block => [
    ...(block.text ? [block.text] : []),
    ...(block.items ?? []).map(item =>
      typeof item === 'string' ? item : (item.text ?? ''),
    ),
    ...(block.rows ?? []).flat(),
  ]);
}

const idOrders = new Map<string, Map<string, number>>();

/** Every id a page renders on a tab, by its place in document order. */
async function idOrder(topic: string, tab: string) {
  const key = `${topic}?${tab}`;
  let order = idOrders.get(key);
  if (!order) {
    navigation.tab = tab;
    const page = (await DocPage({
      params: Promise.resolve({topic}),
    })) as ReactElement;
    const {container, unmount} = render(createElement('div', null, page));
    order = new Map(
      [...container.querySelectorAll('[id]')].map((element, index) => [
        element.id,
        index,
      ]),
    );
    unmount();
    idOrders.set(key, order);
  }
  return order;
}

describe('Data visualization cross-references', () => {
  afterEach(() => {
    cleanup();
    navigation.tab = '';
  });

  // The terminal docs decide what each link names: the guide, its section,
  // and the heading in it. Each docsite link must open that section of that
  // guide, as the page renders it.
  it('opens the guide, section and heading the terminal docs name', async () => {
    const routes = docsTreeRoutes.filter(route =>
      route.startsWith('visualization/'),
    );
    const checked: string[] = [];
    for (const route of routes) {
      const read = readGuide(route);
      if (read.type !== 'docs.detail' || !read.data.sections) {
        continue;
      }
      const from = guideStart(route);
      expect(from.page, route).toBeDefined();
      for (const [index, section] of read.data.sections.entries()) {
        const shown = from.page?.sections[from.start + index];
        // The docsite shows this guide's section here.
        expect(
          isSection(shown?.id, section.id),
          `${route} section ${index}: ${shown?.id} is not ${section.id}`,
        ).toBe(true);
        const links = sectionTexts(shown ?? {}).flatMap(text =>
          Array.from(text.matchAll(/\[([^\]]+)\]\(([^)]+)\)/g)),
        );
        for (const text of sectionTexts(section)) {
          for (const [, label, first, under, named] of text.matchAll(
            CLI_REFERENCE,
          )) {
            if (!label && !first) {
              continue;
            }
            const target = named ?? route;
            const name = label ?? first;
            const context = `${route} › ${section.title}: "${name}" → ${target}`;
            const link = links.find(([, linkText]) => linkText === name);
            expect(link, context).toBeDefined();
            links.splice(links.indexOf(link!), 1);
            const url = new URL(link![2], 'https://example.com/docs/page');
            const to = guideStart(target);
            expect(url.pathname, context).toBe(`/docs/${to.page?.topic}`);
            if (!first) {
              // No section named: the link opens where the guide starts.
              const [, start] = (docRedirects[routeSlug(target)] ?? '').split(
                '#',
              );
              expect(url.hash, context).toBe(start ? `#${start}` : '');
              checked.push(context);
              continue;
            }
            // The terminal docs: the target guide has the named section, and
            // the named heading in it.
            const titleNamed = under ?? first;
            const headingNamed = under ? first : null;
            const targetSections = readGuide(target).data.sections ?? [];
            const at = targetSections.findIndex(
              each => each.title === titleNamed,
            );
            expect(at, `${context}: no such section in the guide`).not.toBe(-1);
            const cliSection = targetSections[at];
            if (headingNamed) {
              expect(
                (cliSection.content ?? []).some(
                  block =>
                    block.type === 'heading' && block.text === headingNamed,
                ),
                `${context}: no such heading in the section`,
              ).toBe(true);
            }
            // The docsite: that section of that guide, on its tab.
            const pageSections = to.page?.sections ?? [];
            const onPage = pageSections[to.start + at];
            expect(
              isSection(onPage?.id, cliSection.id),
              `${context}: ${onPage?.id} is not ${cliSection.id}`,
            ).toBe(true);
            const tab = sectionTab(to.page!.topic, onPage);
            expect(url.searchParams.get('tab') ?? '', context).toBe(tab);
            const tabSections_ = pageSections.filter(
              each => sectionTab(to.page!.topic, each) === tab,
            );
            const inTab = tabSections_.indexOf(onPage);
            const {sectionIds, blockIds} = buildOutline(tabSections_);
            // The anchor renders after the section's own anchor (or the
            // named heading's), and before the next section's (or the next
            // heading's).
            const startId = headingNamed
              ? blockIds.get(
                  `${inTab}:${(onPage.content ?? []).findIndex(
                    block =>
                      block.type === 'heading' && block.text === headingNamed,
                  )}`,
                )
              : sectionIds[inTab];
            const order = await idOrder(to.page!.topic, tab);
            const anchorAt = order.get(decodeURIComponent(url.hash.slice(1)));
            const startAt = startId ? order.get(startId) : undefined;
            const ends = [
              sectionIds[inTab + 1],
              ...(headingNamed
                ? [...blockIds]
                    .filter(([key]) => key.startsWith(`${inTab}:`))
                    .map(([, id]) => id)
                : []),
            ]
              .map(id => (id ? order.get(id) : undefined))
              .filter((value): value is number => value != null)
              .filter(value => startAt != null && value > startAt);
            expect(anchorAt, `${context}: no such anchor`).toBeDefined();
            expect(startAt, `${context}: no section anchor`).toBeDefined();
            expect(
              anchorAt! >= startAt!,
              `${context}: before its section`,
            ).toBe(true);
            if (ends.length > 0) {
              expect(
                anchorAt! < Math.min(...ends),
                `${context}: after its section`,
              ).toBe(true);
            }
            checked.push(context);
          }
        }
      }
    }
    expect(checked.length).toBeGreaterThan(40);
  }, 180_000);
});
