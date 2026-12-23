// Copyright (c) Meta Platforms, Inc. and affiliates.

import {readdirSync, readFileSync} from 'node:fs';
import {describe, expect, it} from 'vitest';
import {
  docAnchorRedirects,
  docRedirects,
  docTopics,
  docsTreeRoutes,
} from '../generated/docsRegistry';
import {packages} from '../generated/packageRegistry';
import {linkifyCode} from '../components/codeLinkifiers';
import {buildOutline} from '../components/docs/docOutline';
import {chartTypeExamples} from '../components/docs/chart-types-examples/examples';
import {docsSidebarGroups} from '../components/docsSidebarData';
import {CHART_TYPES_TABS, sectionsByTab} from '../lib/docTabs.mjs';
import {docs as divergingColors} from '../../../../packages/cli/assets/docs/tree/chart-diverging-colors.doc.mjs';

/**
 * Every topic page the site had before the CLI's docs were split into
 * docs-tree namespaces, with its sidebar group. A split changes how agents
 * read a topic, never where a reader finds it: each slug keeps one page in the
 * same group. The CLI Integrations and Writing docs pages are the exception:
 * their guides moved under Authoring, the one home for integration authors,
 * so their slugs redirect into the Authoring page (tested below).
 */
const PAGES_BEFORE_THE_SPLITS: Record<string, 'guide' | 'foundations'> = {
  authoring: 'guide',
  'browser-support': 'guide',
  'cli-component-lookups': 'guide',
  color: 'foundations',
  elevation: 'foundations',
  'getting-started': 'guide',
  icons: 'foundations',
  illustrations: 'foundations',
  internationalization: 'guide',
  layout: 'guide',
  migration: 'guide',
  motion: 'foundations',
  principles: 'guide',
  shape: 'foundations',
  spacing: 'foundations',
  styling: 'guide',
  'styling-libraries': 'guide',
  theme: 'guide',
  tokens: 'foundations',
  typography: 'foundations',
  'working-with-ai': 'guide',
};

const pageBySlug = new Map(docTopics.map(topic => [topic.topic, topic]));

describe('route resolution', () => {
  it.each(Object.entries(PAGES_BEFORE_THE_SPLITS))(
    '/docs/%s still has a page in the %s group',
    (slug, category) => {
      const page = pageBySlug.get(slug);
      expect(page, `/docs/${slug} lost its page`).toBeDefined();
      expect(page?.category).toBe(category);
      expect(page?.sections.length).toBeGreaterThan(0);
    },
  );

  it('keeps the layout page whole, with its old section anchors', () => {
    const layout = pageBySlug.get('layout');
    const ids = buildOutline(layout?.sections ?? []).sectionIds;
    for (const anchor of [
      'scaffold',
      'shell',
      'navigation',
      'structure',
      'headers-and-footers',
      'side-panels',
      'spacing',
      'breakpoints',
      'responsive-contract',
    ]) {
      expect(ids).toContain(anchor);
    }
  });

  it('shows the full theme text on the theme page', () => {
    const titles = pageBySlug.get('theme')?.sections.map(s => s.title) ?? [];
    for (const title of [
      'Wrap your app in a theme',
      'Available Themes',
      'Custom themes',
      'defineTheme',
      'Dark mode',
      'useTheme Hook',
    ]) {
      expect(titles).toContain(title);
    }
  });

  it('lists the guides the sidebar listed before the splits, plus new topics only', () => {
    // The Guide section as it was before the CLI integration guide and the
    // other topics were split into short guides. `styling-overview`,
    // `cli-host-entry` and `cli-skill-places` are topics added since; `global` is the Global mode
    // page; `authoring` holds what CLI Integrations and Writing docs did;
    // `use-integrations` is the guide for apps that install one;
    // `cli-experimental-export-pages` is the experimental export guide and
    // `cli-experimental-share-a-page` the task guide that uses it;
    // `calendars` is the calendar systems page.
    // The four Data visualization guides sit under the overview.
    // `styling` shows under `styling-overview`, and
    // `cli-experimental-icon-sets` and `cli-experimental-icon-set-files`
    // under Icons in Foundations.
    const sidebarGuides = docsSidebarGroups(docTopics)
      .guide.flatMap(({page, children}) => [page, ...children])
      .map(d => d.topic)
      .sort();
    expect(sidebarGuides).toEqual(
      [
        'authoring',
        'browser-support',
        'calendars',
        'cli-component-lookups',
        'cli-experimental-export-pages',
        'cli-experimental-share-a-page',
        'cli-host-entry',
        'cli-skill-places',
        'global',
        'internationalization',
        'is-my-code-good',
        'layout',
        'migration',
        'principles',
        'styling',
        'styling-libraries',
        'styling-overview',
        'theme',
        'use-integrations',
        'visualization',
        'visualization-accessibility',
        'visualization-chart-types',
        'visualization-chart-styling',
        'visualization-layout-and-interactions',
        'working-with-ai',
      ].sort(),
    );
  });

  it('shows data visualization as an overview page with four sub-pages under it', () => {
    const root = pageBySlug.get('visualization');
    expect(root?.category).toBe('guide');
    // The overview, then the choose-a-chart and chart-anatomy guides.
    expect(root?.sections.map(section => section.title)).toEqual([
      'Overview',
      'Choose a chart',
      'Match the data to a chart type',
      'How many series',
      'Anatomy',
      'Name and describe the chart',
      'Give a text alternative',
      'Axes and grid',
      'Legends',
      'Tooltips',
      'Annotations',
    ]);
    const subpages = [
      ['visualization-chart-types', 'Chart types'],
      ['visualization-layout-and-interactions', 'Layout & interactions'],
      ['visualization-chart-styling', 'Styling'],
      ['visualization-accessibility', 'Accessibility'],
    ];
    for (const [slug, title] of subpages) {
      const page = pageBySlug.get(slug);
      expect(page?.title, slug).toBe(title);
      expect(page?.category, slug).toBe('guide');
      expect(page?.parent, slug).toBe('visualization');
    }
    const overviewLinks = root?.sections[0]?.content.find(
      block => block.type === 'list',
    );
    const path = (overviewLinks?.items ?? []).join('\n');
    const positions = [
      '[Choose a chart](/docs/visualization#choose-a-chart)',
      '[Anatomy](/docs/visualization#anatomy)',
      ...subpages.map(([slug, title]) => `[${title}](/docs/${slug})`),
    ].map(link => path.indexOf(link));
    expect(positions.every(at => at >= 0)).toBe(true);
    expect(positions).toEqual([...positions].sort((a, b) => a - b));
    const choiceExamples = root?.sections
      .find(section => section.id === 'match-the-data-to-a-chart-type')
      ?.content.find(block => block.type === 'table');
    expect(choiceExamples?.rows).toContainEqual([
      'Exact values to look up',
      '`Table`',
    ]);
    expect(linkifyCode('Table')).toBe('/components/Table');
    const choose = root?.sections.find(
      section => section.id === 'choose-a-chart',
    );
    expect(
      choose?.content.some(
        block =>
          block.type === 'list' &&
          block.items?.some(
            item => typeof item === 'string' && item.includes('use a table'),
          ),
      ),
    ).toBe(true);
    // How many series links to the Layout & interactions example rather
    // than printing its code a second time.
    const series = root?.sections.find(
      section => section.id === 'how-many-series',
    );
    expect(series?.content.some(block => block.type === 'code')).toBe(false);
    expect(
      series?.content.some(
        block =>
          block.type === 'prose' &&
          block.text?.includes(
            '[Keep product series consistent](/docs/visualization-layout-and-interactions?tab=guidelines#data-content-data-series)',
          ),
      ),
    ).toBe(true);
    const anatomy = root?.sections.find(section => section.id === 'anatomy');
    expect(anatomy?.content.map(block => block.type)).toEqual(['list']);
    expect(
      anatomy?.content[0]?.items?.map(item =>
        typeof item === 'string'
          ? /^\*\*(.+?):\*\*/.exec(item)?.[1]
          : undefined,
      ),
    ).toEqual([
      'Title',
      'Subtitle',
      'Axes',
      'Gridlines',
      'Legend',
      'Tooltip',
      'Annotation',
      'Data marks',
    ]);
    const tooltipGuidance = root?.sections
      .find(section => section.id === 'tooltips')
      ?.content.find(
        block => block.type === 'list' && block.style === 'unordered',
      );
    expect(
      tooltipGuidance?.items?.map(item =>
        typeof item === 'string'
          ? /^\*\*(.+?):\*\*/.exec(item)?.[1]
          : undefined,
      ),
    ).toEqual([
      'Grouped',
      'Nearest by x',
      'Hover indicator',
      'Hover dots',
      'Placement',
      'Pointer and keyboard',
      'Focus',
    ]);
    // The sidebar lists the sub-pages under the overview.
    const entry = docsSidebarGroups(docTopics).guide.find(
      ({page}) => page.topic === 'visualization',
    );
    expect(entry?.children.map(child => [child.topic, child.title])).toEqual(
      subpages,
    );
  });

  it('serves each Data visualization page at its route slug, with no address that never shipped', () => {
    for (const slug of [
      'visualization',
      'visualization-chart-types',
      'visualization-layout-and-interactions',
      'visualization-chart-styling',
      'visualization-accessibility',
    ]) {
      expect(pageBySlug.has(slug), slug).toBe(true);
      expect(Object.hasOwn(docRedirects, slug), slug).toBe(false);
    }
    for (const slug of [
      'data-visualization',
      'data-visualization-chart-types',
      'data-visualization-layout-and-interactions',
      'data-visualization-styling',
      'data-visualization-accessibility',
      'visualization-styling',
      'visualization-foundations',
    ]) {
      expect(pageBySlug.has(slug), slug).toBe(false);
      expect(Object.hasOwn(docRedirects, slug), slug).toBe(false);
    }
  });

  it('introduces the Styling Tokens tab with the Token reference summary', async () => {
    const {docs: references} =
      await import('../../../../packages/cli/assets/docs/tree/references.doc.mjs');
    expect(pageBySlug.get('visualization-chart-styling')?.tabIntros).toEqual({
      tokens: references.summary,
    });
  });

  it('puts the palettes and semantic examples in the Styling Tokens tab', () => {
    expect(pageBySlug.has('visualization-references')).toBe(false);
    const sections =
      pageBySlug.get('visualization-chart-styling')?.sections ?? [];
    expect(
      sections
        .filter(section => section.id?.startsWith('tokens-'))
        .map(section => section.id),
    ).toEqual([
      'tokens-categorical',
      'tokens-sequential',
      'tokens-diverging',
      'tokens-semantic',
    ]);
    expect(
      sections.some(section => section.id === 'guidelines-chart-styling'),
    ).toBe(true);
    expect(
      sections.filter(section => section.id?.startsWith('accessibility-')),
    ).toHaveLength(0);
    expect(pageBySlug.has('visualization-accessibility')).toBe(true);
    expect(
      sections
        .find(section => section.id === 'tokens-categorical')
        ?.content.some(
          block =>
            block.type === 'prose' &&
            block.text?.includes('tokens/tokens-data'),
        ),
    ).toBe(false);
    const statusTable = sections
      .find(section => section.id === 'tokens-semantic')
      ?.content.find(block => block.type === 'table');
    expect(statusTable?.headers).toEqual(['Token', 'Role', 'Light', 'Dark']);
    expect(statusTable?.rows?.map(row => row[1])).toEqual([
      'Positive',
      'Warning',
      'Negative',
      'Neutral',
    ]);
    expect(statusTable?.rows?.[1]).toEqual([
      '`--color-data-yellow-4`',
      'Warning',
      '{@swatch --color-data-yellow-4 light}',
      '{@swatch --color-data-yellow-4 dark}',
    ]);
    const target = '/docs/visualization-chart-styling?tab=tokens';
    expect(docRedirects['visualization-references']).toBe(target);
    for (const id of ['categorical', 'sequential', 'diverging', 'semantic']) {
      expect(
        docRedirects['visualization-references-chart-' + id + '-colors'],
      ).toBe(target + '#' + id);
    }
    // The Reference guide never shipped, so its address has no redirect.
    expect(
      Object.hasOwn(
        docRedirects,
        'visualization-references-chart-reference-colors',
      ),
    ).toBe(false);
    expect(
      pageBySlug.has('visualization-references-chart-reference-colors'),
    ).toBe(false);
    const referenceSwatch = (
      block: (typeof sections)[number]['content'][number],
    ) =>
      block.type === 'table' &&
      block.rows?.some(row =>
        row.some(cell => cell.includes('{@swatch --color-data-neutral light}')),
      );
    const colorSets = sections.find(
      section => section.id === 'guidelines-color-sets',
    );
    expect(colorSets?.content.some(referenceSwatch)).toBe(false);
    const styling =
      sections.find(section => section.id === 'guidelines-chart-styling')
        ?.content ?? [];
    const annotations = styling.findIndex(
      block => block.type === 'heading' && block.text === 'Annotations',
    );
    const swatch = styling.findIndex(referenceSwatch);
    const cornerRadius = styling.findIndex(
      block => block.text === 'Corner radius limits',
    );
    expect(annotations).toBeGreaterThanOrEqual(0);
    expect(swatch).toBe(annotations + 1);
    expect(cornerRadius).toBeGreaterThan(swatch);
    expect(
      styling
        .slice(annotations, cornerRadius)
        .filter(block => block.type === 'table'),
    ).toHaveLength(1);
    const referenceLine = styling[swatch]?.rows?.find(
      row => row[0] === 'Reference line',
    );
    expect(referenceLine?.at(-1)).toBe(
      '{@swatch --color-data-neutral light} / {@swatch --color-data-neutral dark}',
    );
    expect(
      sections
        .flatMap(section => section.content)
        .some(
          block => block.type === 'heading' && block.text === 'Reference color',
        ),
    ).toBe(false);
    // Only guides that exist redirect: the four palette guides.
    expect(
      Object.keys(docRedirects)
        .filter(slug => slug.startsWith('visualization-references-'))
        .sort(),
    ).toEqual(
      ['categorical', 'diverging', 'semantic', 'sequential'].map(
        id => `visualization-references-chart-${id}-colors`,
      ),
    );
  });

  it('shows the chart types guide on the Chart types page, from its old slugs too', () => {
    const page = pageBySlug.get('visualization-chart-types');
    const titles = page?.sections.map(section => section.title) ?? [];
    // The page opens with the guide's first chart type; the namespace has no
    // intro. The defaults every chart shares follow the chart types, and the
    // recipes come last.
    expect(titles).toEqual([
      'Bar charts',
      'Line charts',
      'Area charts',
      'Combining marks',
      'Scatter charts',
      'Heatmaps',
      'Candlestick charts',
      'Defaults for every chart',
      'Chart frame',
      'Non-color cues',
      'Orientation',
      'Dots and value labels',
      'Legend',
      'Text on data colors',
      'Show data',
      'Chart type recipes',
      'Line, legend, and data recipes',
    ]);
    const start = '/docs/visualization-chart-types#bar-charts';
    expect(docRedirects['visualization-chart-types-common-chart-types']).toBe(
      start,
    );
    // The page and its guide were `visualization/chart-types-and-anatomy`
    // and `…/chart-types`.
    expect(pageBySlug.has('visualization-chart-types-and-anatomy')).toBe(false);
    expect(docRedirects['visualization-chart-types-and-anatomy']).toBe(
      '/docs/visualization-chart-types',
    );
    expect(
      docRedirects['visualization-chart-types-and-anatomy-chart-types'],
    ).toBe(start);
  });

  it('puts the chart types and their defaults on the Guidelines tab of Chart types, and the recipes on its Implementation tab', () => {
    const sections =
      pageBySlug.get('visualization-chart-types')?.sections ?? [];
    const split = sectionsByTab(CHART_TYPES_TABS, sections);
    const recipes = ['Chart type recipes', 'Line, legend, and data recipes'];
    expect(split.implementation.map(section => section.title)).toEqual(recipes);
    expect(split.guidelines.map(section => section.title)).toEqual(
      sections
        .map(section => section.title)
        .filter(title => !recipes.includes(title)),
    );
    // Each chart type's defaults sit in its own section, after its example.
    for (const [title, names] of [
      [
        'Bar charts',
        [
          'Bar chart',
          'Stacked bar chart',
          'Grouped bar chart',
          'Grouped and stacked bar chart',
        ],
      ],
      ['Line charts', ['Line chart']],
      ['Area charts', ['Area chart', 'Stacked area chart']],
      ['Combining marks', ['Bars and a line']],
      ['Scatter charts', ['Scatter chart']],
      ['Heatmaps', ['Heatmap']],
      ['Candlestick charts', ['Candlestick chart']],
    ] as const) {
      const content =
        sections.find(section => section.title === title)?.content ?? [];
      const tables = content.filter(block => block.type === 'table');
      expect(
        tables.map(block => block.headers),
        title,
      ).toEqual(names.map(name => ['Default', name]));
      for (const table of tables) {
        const at = content.indexOf(table);
        // The candlestick example is on the Styling page, which the section
        // links to.
        expect(
          content.slice(0, at).some(block => block.type === 'code'),
          `${title}: ${table.headers?.[1]}`,
        ).toBe(title !== 'Candlestick charts');
        // No decided scatter cue exists yet, so its table leaves that row out.
        expect(table.rows?.map(row => row[0])).toEqual(
          expect.arrayContaining([
            'Orientation',
            ...(title === 'Scatter charts' ? [] : ['Non-color cue']),
            'Dots and value labels',
            'Legend',
            'Data view',
          ]),
        );
      }
    }
    // The defaults every chart shares no longer list chart types.
    const shared = sections.find(
      section => section.title === 'Defaults for every chart',
    );
    expect(shared?.content.some(block => block.type === 'table')).toBe(false);
  });

  it('opens a saved link to a chart type recipe on Layout & interactions on the Implementation tab of Chart types', () => {
    const layout = pageBySlug.get('visualization-layout-and-interactions');
    const chartTypes = pageBySlug.get('visualization-chart-types');
    expect(
      layout?.sections.some(section => section.title.endsWith('recipes')),
    ).toBe(false);
    const implementation = sectionsByTab(
      CHART_TYPES_TABS,
      chartTypes?.sections ?? [],
    ).implementation;
    const {outline} = buildOutline(implementation);
    const moved = docAnchorRedirects['visualization-layout-and-interactions'];
    expect(Object.keys(moved ?? {}).sort()).toEqual(
      [
        'chart-type-recipes',
        'chart-type-recipes-bar-corners',
        'chart-type-recipes-bars-and-a-line',
        'chart-type-recipes-stacked-bars',
        'line-legend-and-data-recipes',
        'line-legend-and-data-recipes-keyboard-for-several-lines',
        'line-legend-and-data-recipes-legend-below-the-chart',
        'line-legend-and-data-recipes-show-data',
      ].sort(),
    );
    for (const [anchor, href] of Object.entries(moved ?? {})) {
      // The anchor alone opens the tab that holds it.
      expect(href, anchor).toBe(`/docs/visualization-chart-types#${anchor}`);
      expect(
        outline.some(item => item.id === anchor),
        anchor,
      ).toBe(true);
    }
    // No anchor that Layout & interactions still has forwards.
    const layoutIds = buildOutline(layout?.sections ?? []);
    for (const anchor of [
      ...layoutIds.sectionIds,
      ...layoutIds.blockIds.values(),
    ]) {
      expect(Object.hasOwn(moved ?? {}, anchor), anchor).toBe(false);
    }
    expect(docRedirects['visualization-chart-types-chart-type-recipes']).toBe(
      '/docs/visualization-chart-types#chart-type-recipes',
    );
  });

  it('opens the old Defaults by chart type anchor on the section that holds its text now', () => {
    const moved = docAnchorRedirects['visualization-chart-types'] ?? {};
    expect(moved['defaults-by-chart-type']).toBe(
      '/docs/visualization-chart-types#defaults-for-every-chart',
    );
    // Orientation keeps its section and its anchor.
    expect(Object.hasOwn(moved, 'orientation')).toBe(false);
    const ids = buildOutline(
      sectionsByTab(
        CHART_TYPES_TABS,
        pageBySlug.get('visualization-chart-types')?.sections ?? [],
      ).guidelines,
    ).sectionIds;
    expect(ids).toContain('orientation');
  });

  it('pairs every Chart types code block with a live example and valid page links', () => {
    // The Implementation recipes for other libraries have no preview.
    const sections = sectionsByTab(
      CHART_TYPES_TABS,
      pageBySlug.get('visualization-chart-types')?.sections ?? [],
    ).guidelines;
    const examples = sections.flatMap(section =>
      section.content
        .filter(block => block.type === 'code')
        .map(block => [block.label, section.id]),
    );
    expect(examples).toEqual(
      Object.entries(chartTypeExamples).map(([name, entry]) => [
        name,
        entry?.section,
      ]),
    );
    const {outline} = buildOutline(sections);
    const hrefs = sections.flatMap(section =>
      section.content.flatMap(block => {
        const text = [
          block.text,
          ...(block.items ?? []).map(item =>
            typeof item === 'string' ? item : item.text,
          ),
        ]
          .filter(Boolean)
          .join(' ');
        return Array.from(text.matchAll(/\]\(([^)]+)\)/g), match => match[1]);
      }),
    );
    for (const href of hrefs.filter(href => href.startsWith('#'))) {
      expect(
        outline.some(item => item.id === href.slice(1)),
        href,
      ).toBe(true);
    }
    expect(hrefs).toContain(
      '/docs/visualization-chart-styling?tab=guidelines#chart-styling-chart-marks',
    );
    expect(hrefs).toContain(
      '/docs/visualization-layout-and-interactions?tab=guidelines#layout-responsiveness-related-charts',
    );
  });

  it('sends one series above and below zero to one-color bars, and keeps no removed diverging example or red-and-green bar advice', () => {
    const rows =
      pageBySlug
        .get('visualization')
        ?.sections.find(
          section => section.id === 'match-the-data-to-a-chart-type',
        )
        ?.content.flatMap(block =>
          block.type === 'table' ? (block.rows ?? []) : [],
        ) ?? [];
    expect(rows).toContainEqual([
      'One series with values above and below zero',
      '[Bar chart](/docs/visualization-chart-types?tab=guidelines#bar-charts), in one color with a zero line',
    ]);
    const chartTypes =
      pageBySlug.get('visualization-chart-types')?.sections ?? [];
    expect(
      buildOutline(chartTypes).outline.some(item => item.id === 'bar-charts'),
    ).toBe(true);
    const pages = JSON.stringify([...pageBySlug.values()]);
    for (const removed of [
      'diverging-bar-chart',
      'Diverging bar chart',
      'Monthly profit and loss',
    ]) {
      expect(pages, removed).not.toContain(removed);
    }
    // The Diverging colors reference no longer suggests red and green bars
    // across zero, in the terminal guide or on the docsite.
    const redAndGreen = 'Use red and green when the chart shows the sign';
    expect(JSON.stringify(divergingColors)).not.toContain(redAndGreen);
    expect(pages).not.toContain(redAndGreen);
    // Both token tables stay in the Diverging section of the Tokens tab.
    const divergingTokens = JSON.stringify(
      pageBySlug
        .get('visualization-chart-styling')
        ?.sections.find(section => section.id === 'tokens-diverging'),
    );
    expect(divergingTokens).not.toContain(redAndGreen);
    for (const stop of ['--color-data-blue-5', '--color-data-shamrock-5']) {
      expect(divergingTokens, stop).toContain(stop);
    }
  });

  it('serves the live Chart types examples as Code tab source', () => {
    const directory = new URL(
      '../components/docs/chart-types-examples/',
      import.meta.url,
    );
    const sourceByTitle = new Map<string, string>();
    for (const file of readdirSync(directory).filter(name =>
      name.endsWith('.tsx'),
    )) {
      const source = readFileSync(new URL(file, directory), 'utf8');
      const title = source.match(/\btitle="([^"]+)"/)?.[1];
      if (!title || sourceByTitle.has(title)) {
        throw new Error(`Expected a unique chart title in ${file}`);
      }
      sourceByTitle.set(title, source.replace(/^\/\/[^\n]*\n\n/, '').trimEnd());
    }
    const sections = sectionsByTab(
      CHART_TYPES_TABS,
      pageBySlug.get('visualization-chart-types')?.sections ?? [],
    ).guidelines;
    const snippets = sections.flatMap(section =>
      section.content.filter(block => block.type === 'code'),
    );
    expect(snippets).toHaveLength(sourceByTitle.size);
    for (const {label, code} of snippets) {
      expect(code, label).toBe(sourceByTitle.get(label ?? ''));
    }
  });

  it('keeps each Layout and interactions Code snippet in sync with its preview', () => {
    const files = {
      'Legend placement': 'LegendLayout',
      'Compare related charts': 'RelatedCharts',
      'Keep product series consistent': 'ProductSeries',
      'Zero vs. missing': 'OrderValues',
      'Chart states': 'OrderStates',
      'Keep a selection as data updates': 'LiveOrders',
      'Inspect orders': 'InspectOrders',
      'Legend direction': 'LegendDirection',
    };
    const sections =
      pageBySlug.get('visualization-layout-and-interactions')?.sections ?? [];
    // The Implementation recipes for other libraries have no preview.
    const snippets = sections
      .filter(section => section.id?.startsWith('guidelines-'))
      .flatMap(section =>
        section.content.filter(block => block.type === 'code'),
      );
    expect(snippets.map(({label}) => label)).toEqual(Object.keys(files));
    for (const [label, file] of Object.entries(files)) {
      const source = readFileSync(
        new URL(
          `../components/docs/foundations-examples/${file}.tsx`,
          import.meta.url,
        ),
        'utf8',
      )
        .replace(/^\/\/[^\n]*\n\n/, '')
        .replace(/('use client';\n\n)\/\*\*\n \* @file[\s\S]*?\*\/\n\n/, '$1')
        .trimEnd();
      expect(snippets.find(block => block.label === label)?.code, label).toBe(
        source,
      );
      expect(source, label).not.toContain('100vw');
    }
  });

  it('opens the choose-a-chart and chart-anatomy guides on the data visualization page, from their old slugs and anchors too', () => {
    const root = pageBySlug.get('visualization');
    const chartTypes = pageBySlug.get('visualization-chart-types');
    const rootIds = buildOutline(root?.sections ?? []);
    const chartTypesIds = buildOutline(chartTypes?.sections ?? []);
    for (const [guide, anchor] of [
      ['choose-a-chart', 'choose-a-chart'],
      ['chart-anatomy', 'anatomy'],
    ]) {
      const target = `/docs/visualization#${anchor}`;
      expect(rootIds.sectionIds).toContain(anchor);
      expect(docRedirects[`visualization-${guide}`], guide).toBe(target);
      // The guide's slug from when it sat under Chart types.
      const old = `visualization-chart-types-and-anatomy-${guide}`;
      expect(pageBySlug.has(old), old).toBe(false);
      expect(docRedirects[old], old).toBe(target);
    }
    // A saved link to any of the guides' sections or headings on the Chart
    // types page forwards to the same anchor on the data visualization page.
    // The page's old slug redirects to its new one and the browser keeps the
    // anchor, so the forwards sit on the new slug. Every anchor on the data
    // visualization page after the overview is one of theirs.
    // The page's renamed anchors are tested below.
    const {'defaults-by-chart-type': _defaults, ...moved} =
      docAnchorRedirects['visualization-chart-types'] ?? {};
    expect(docAnchorRedirects['visualization-chart-types-and-anatomy']).toBe(
      undefined,
    );
    const guideAnchors = [
      ...rootIds.sectionIds,
      ...rootIds.blockIds.values(),
    ].filter(id => !id.startsWith('overview'));
    expect(guideAnchors).toContain('tooltips-do-and-don-t');
    expect(Object.keys(moved).sort()).toEqual([...guideAnchors].sort());
    for (const anchor of guideAnchors) {
      expect(moved[anchor], anchor).toBe(`/docs/visualization#${anchor}`);
    }
    // The Chart types page's own anchors stay on it.
    for (const anchor of [
      ...chartTypesIds.sectionIds,
      ...chartTypesIds.blockIds.values(),
    ]) {
      expect(Object.hasOwn(moved, anchor), anchor).toBe(false);
    }
    // No anchor on the data visualization page forwards to Foundations as a
    // data-colors anchor.
    const dataColors = docAnchorRedirects['visualization'] ?? {};
    for (const anchor of [
      ...rootIds.sectionIds,
      ...rootIds.blockIds.values(),
    ]) {
      expect(Object.hasOwn(dataColors, anchor), anchor).toBe(false);
    }
  });

  it('opens the data-colors guide on the Styling page, from its old slug too', () => {
    const foundations = pageBySlug.get('visualization-chart-styling');
    expect(foundations?.sections.map(section => section.title)).toContain(
      'Choose how your chart renderer reads data colors',
    );
    const ids = buildOutline(foundations?.sections ?? []).sectionIds;
    const target =
      '/docs/visualization-chart-styling#choose-how-your-chart-renderer-reads-data-colors';
    expect(ids).toContain('choose-how-your-chart-renderer-reads-data-colors');
    expect(
      docRedirects['visualization-chart-styling-data-colors-in-renderers'],
    ).toBe(target);
    expect(docRedirects['visualization-data-colors-in-renderers']).toBe(target);
    expect(pageBySlug.has('visualization-data-colors-in-renderers')).toBe(
      false,
    );
    // A saved link to any of the guide's sections on the old root page
    // forwards to the same section on the Foundations page.
    const moved = docAnchorRedirects['visualization'] ?? {};
    const guideTitles = [
      'Choose how your chart renderer reads data colors',
      'Color SVG charts with dataVars',
    ];
    for (const title of guideTitles) {
      const anchor = title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '');
      expect(ids).toContain(anchor);
      expect(moved[anchor], anchor).toBe(
        `/docs/visualization-chart-styling#${anchor}`,
      );
    }
    const guideAnchors = buildOutline(
      foundations?.sections.filter(
        section =>
          !/^(guidelines|implementation|accessibility|tokens)-/.test(
            section.id ?? '',
          ),
      ) ?? [],
    ).sectionIds.filter(id => !id.startsWith('overview'));
    expect(Object.keys(moved).sort()).toEqual(guideAnchors.sort());
    expect(
      pageBySlug
        .get('visualization')
        ?.sections.some(
          section =>
            section.title ===
            'Choose how your chart renderer reads data colors',
        ),
    ).toBe(false);
  });

  it('shows the Accessibility guides on its page, with each guide slug redirecting into it', () => {
    const page = pageBySlug.get('visualization-accessibility');
    const titles = page?.sections.map(section => section.title) ?? [];
    // The page opens with its first guide; the namespace has no intro.
    expect(titles).toEqual([
      'What every chart needs',
      'Screen-reader structure',
      'Keyboard',
      'Announcements',
      'Data table and text alternative',
      'Pointer, touch, and gestures',
      'Color and contrast',
      'Motion and display modes',
      'Motion',
      'Forced colors and high-contrast modes',
      'Zoom, reflow, and text settings',
      'Check before you ship',
    ]);
    const ids = buildOutline(page?.sections ?? []).sectionIds;
    for (const [guide, anchor] of [
      ['what-every-chart-needs', 'what-every-chart-needs'],
      ['chart-screen-reader-structure', 'screen-reader-structure'],
      ['chart-keyboard', 'keyboard'],
      ['chart-announcements', 'announcements'],
      [
        'chart-data-table-and-text-alternative',
        'data-table-and-text-alternative',
      ],
      ['chart-pointer-touch-and-gestures', 'pointer-touch-and-gestures'],
      ['chart-color-and-contrast', 'color-and-contrast'],
      ['chart-motion-and-display-modes', 'motion-and-display-modes'],
      ['chart-accessibility-checklist', 'check-before-you-ship'],
    ]) {
      expect(ids).toContain(anchor);
      expect(docRedirects[`visualization-accessibility-${guide}`]).toBe(
        `/docs/visualization-accessibility#${anchor}`,
      );
    }
  });

  it('shows Calendars as its own guide page, under Internationalization in the sidebar', () => {
    const calendars = pageBySlug.get('calendars');
    expect(calendars?.category).toBe('guide');
    expect(calendars?.sections.map(section => section.id)).toContain(
      'lunisolar-calendars',
    );
    expect(docRedirects['calendars-calendar-systems']).toBe(
      '/docs/calendars#choose-a-calendar',
    );
    // The short guide stays on the Internationalization page.
    expect(docRedirects['internationalization-i18n-calendars']).toMatch(
      /^\/docs\/internationalization#/,
    );
    expect(docTopics.find(d => d.topic === 'calendars')?.parent).toBe(
      'internationalization',
    );
  });

  it('opens every authoring guide at its section on the Authoring page, from its old slug too', () => {
    expect(pageBySlug.get('authoring')?.category).toBe('guide');
    let guides = 0;
    for (const route of docsTreeRoutes) {
      if (!route.startsWith('authoring/')) {
        continue;
      }
      guides++;
      const slug = route.replaceAll('/', '-');
      expect(pageBySlug.has(slug), slug).toBe(false);
      expect(docRedirects[slug], slug).toMatch(/^\/docs\/authoring(#|$)/);
      // The guide's slug from when it sat under cli/integrations.
      const old = `cli-integrations-${slug.slice('authoring-'.length)}`;
      expect(pageBySlug.has(old), old).toBe(false);
      expect(docRedirects[old], old).toBe(docRedirects[slug]);
    }
    expect(guides).toBeGreaterThan(40);
    for (const old of ['cli-integrations', 'cli-integrations-overview']) {
      expect(pageBySlug.has(old), old).toBe(false);
      expect(docRedirects[old], old).toBe('/docs/authoring');
    }
    expect(pageBySlug.has('cli-writing-docs')).toBe(false);
    expect(docRedirects['cli-writing-docs']).toBe(
      docRedirects['authoring-building-blocks-docs'],
    );
    expect(docRedirects['cli-writing-docs']).toMatch(/^\/docs\/authoring#/);
  });

  it('shows global mode as one page under Guide, with its older slugs redirecting to it', () => {
    expect(docTopics.find(d => d.topic === 'global')?.category).toBe('guide');
    expect(pageBySlug.has('global')).toBe(true);
    expect(pageBySlug.has('cli-global')).toBe(false);
    expect(docRedirects['cli-global']).toBe('/docs/global');
    expect(docRedirects['cli-install-once']).toBe('/docs/global');
    for (const route of docsTreeRoutes) {
      if (!route.startsWith('global/')) {
        continue;
      }
      const slug = route.replaceAll('/', '-');
      expect(docRedirects[slug], slug).toMatch(/^\/docs\/global#/);
    }
  });

  it('introduces global mode in Getting Started and links its page', () => {
    const start = pageBySlug.get('getting-started')!;
    const section = start.sections.find(
      s => s.title === 'Install once, use everywhere',
    );
    expect(section).toBeDefined();
    const text = JSON.stringify(section);
    // A `{@pm}` step, which the docsite renders for npm.
    expect(text).toContain('npm install -g @astryxdesign/cli');
    // Its link to the global mode page renders as a command that opens it.
    expect(text).toContain('`npx @astryxdesign/cli docs global`');
    expect(linkifyCode('npx @astryxdesign/cli docs global')).toBe(
      '/docs/global',
    );
  });

  it('shows commands that reach the CLI: npx @astryxdesign/cli, and plain astryx on the global mode page', () => {
    const textOf = (topic: (typeof docTopics)[number]) =>
      JSON.stringify(topic.sections);
    const global = textOf(pageBySlug.get('global')!);
    expect(global).toContain('`astryx docs global/');
    expect(global).not.toContain('npx @astryxdesign/cli docs');
    expect(textOf(pageBySlug.get('getting-started')!)).toContain(
      'npx @astryxdesign/cli',
    );
  });

  it('keeps /docs/cli the CLI package page', () => {
    expect(pageBySlug.has('cli')).toBe(false);
    expect(packages.some(pkg => pkg.name === '@astryxdesign/cli')).toBe(true);
  });

  it('gives no doc page the slug of a package page', () => {
    const packageSlugs = packages.map(pkg =>
      pkg.name.replace('@astryxdesign/', ''),
    );
    for (const slug of packageSlugs) {
      expect(pageBySlug.has(slug), slug).toBe(false);
    }
  });

  it('redirects each folded slug to a section of a page, never a page of its own', () => {
    for (const [slug, href] of Object.entries(docRedirects)) {
      expect(pageBySlug.has(slug), `${slug} is a page and a redirect`).toBe(
        false,
      );
      const [, target, anchor] =
        /^\/docs\/([^?#]+)(?:\?[^#]*)?(?:#(.+))?$/.exec(href) ?? [];
      const page = pageBySlug.get(target);
      expect(page, `${slug} -> ${href}`).toBeDefined();
      if (anchor) {
        expect(
          buildOutline(page?.sections ?? []).outline.map(item => item.id),
        ).toContain(anchor);
      }
    }
  });

  it('opens a guide under a namespace page at its section', () => {
    if (docsTreeRoutes.includes('layout/side-panels')) {
      expect(linkifyCode('astryx docs layout/side-panels')).toBe(
        '/docs/layout#side-panels',
      );
    }
    expect(linkifyCode('astryx docs layout')).toBe('/docs/layout');
  });

  it('links every doc page from `astryx docs <slug>`', () => {
    for (const {topic} of docTopics) {
      expect(linkifyCode(`astryx docs ${topic}`)).toBe(`/docs/${topic}`);
    }
  });
});
