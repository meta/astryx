// Copyright (c) Meta Platforms, Inc. and affiliates.

import {describe, expect, it} from 'vitest';
import {
  SIDEBAR_PARENTS,
  applySidebarParents,
  mergeFlatTopics,
  namespaceCategory,
  namespacePage,
  rootNamespacePages,
  sectionAnchors,
  withCliCommands,
  withGuideCommands,
  visualizationGuidePlaces,
  visualizationPageLinks,
} from '../../scripts/docs-pages.mjs';
import {buildOutline} from '../components/docs/docOutline';
import {
  docRedirects,
  docTopics,
  type DocSection,
} from '../generated/docsRegistry';

const section = (title: string, text = `${title} text.`) => ({
  title,
  content: [{type: 'prose', text}],
});

/** The flat topic as the site had it before the split. */
const widgetsBefore = {
  topic: 'widgets',
  title: 'Widgets',
  description: 'Pick and place widgets.',
  category: 'foundations',
  sections: [
    section('Overview'),
    section('Sizes'),
    section('Best Practices'),
    section('Theming'),
  ],
};

type Guide = {route: string; title: string; category: string | null};

/**
 * A docs reader shaped like the CLI docs API after `widgets` became a root
 * namespace of two guides: `docs(route)` reads one guide, and
 * `docs(route, undefined, {depth: 'all', detail: 'full'})` reads the
 * namespace with every guide's compiled sections.
 */
function splitReader(
  guides: Array<Guide & {sections: ReturnType<typeof section>[]}>,
) {
  return async (
    route?: string,
    _section?: string,
    options: {depth?: number | 'all'} = {},
  ) => {
    const guide = guides.find(g => g.route === route);
    if (guide) {
      return {
        type: 'docs.detail',
        data: {
          title: guide.title,
          category: guide.category,
          sections: guide.sections,
        },
      };
    }
    if (route === 'widgets' && options.depth === 'all') {
      return {
        type: 'docs.node',
        data: {
          route: 'widgets',
          kind: 'namespace',
          title: 'Widgets',
          summary: 'Pick and place widgets.',
          content: [],
          slots: [
            {
              name: 'guides',
              title: 'Guides',
              children: guides.map(g => ({
                route: g.route,
                kind: 'generic',
                title: g.title,
                sections: g.sections,
              })),
            },
          ],
        },
      };
    }
    throw new Error(`unexpected read ${route}`);
  };
}

describe('a flat topic split into a docs-tree namespace', () => {
  const guides = [
    {
      route: 'widgets/basics',
      title: 'Basics',
      category: 'foundations',
      sections: widgetsBefore.sections.slice(0, 2),
    },
    {
      route: 'widgets/advanced',
      title: 'Advanced',
      category: 'foundations',
      sections: widgetsBefore.sections.slice(2),
    },
  ];

  it('keeps one page at the old slug, in the same group, with the same sections', async () => {
    const result = await namespacePage(splitReader(guides), 'widgets');
    expect(result?.page).toEqual(widgetsBefore);
  });

  it('sends each guide slug to its section on that page', async () => {
    const result = await namespacePage(splitReader(guides), 'widgets');
    expect(result?.redirects).toEqual({
      'widgets-basics': '/docs/widgets#overview',
      'widgets-advanced': '/docs/widgets#best-practices',
    });
  });

  it('has no page for a level whose children are not placed under it', async () => {
    const read = async () => ({
      type: 'docs.node',
      data: {
        route: 'foundations',
        kind: 'namespace',
        title: 'Foundations',
        content: [],
        slots: [
          {
            name: 'topics',
            children: [{route: 'color', kind: 'generic', sections: []}],
          },
        ],
      },
    });
    expect(await namespacePage(read, 'foundations')).toBeNull();
  });
});

describe('a page for part of a namespace', () => {
  const nested = async (
    route?: string,
    _section?: string,
    options: {depth?: number | 'all'} = {},
  ) => {
    const guideNode = (r: string, title: string) => ({
      route: r,
      kind: 'generic',
      title,
      sections: [section(title)],
    });
    if (route === 'kit/guides' && options.depth === 'all') {
      return {
        type: 'docs.node',
        data: {
          route: 'kit/guides',
          kind: 'namespace',
          title: 'Guides',
          summary: 'Kit guides.',
          content: [],
          slots: [
            {
              name: 'guides',
              children: [
                guideNode('kit/guides/start', 'Start'),
                {
                  route: 'kit/guides/docs',
                  kind: 'namespace',
                  title: 'Docs',
                  content: [],
                  slots: [
                    {
                      name: 'guides',
                      children: [guideNode('kit/guides/docs/write', 'Write')],
                    },
                  ],
                },
              ],
            },
          ],
        },
      };
    }
    return {type: 'docs.detail', data: {category: 'guide', sections: []}};
  };

  it('takes its own slug and title, leaves out what another page holds, and redirects older slugs', async () => {
    const result = await namespacePage(nested, 'kit/guides', {
      slug: 'kit-guide',
      title: 'Kit Guide',
      except: ['kit/guides/docs'],
      aliases: ['kit-overview'],
    });
    expect(result?.page).toMatchObject({
      topic: 'kit-guide',
      title: 'Kit Guide',
      category: 'guide',
    });
    const page = result?.page as {sections: Array<{title: string}>};
    expect(page.sections.map(s => s.title)).toEqual(['Start']);
    expect(result?.redirects).toEqual({
      'kit-guides-start': '/docs/kit-guide#start',
      'kit-guides': '/docs/kit-guide',
      'kit-overview': '/docs/kit-guide',
    });
  });
});

describe('a nested namespace with a page of its own', () => {
  const guideNode = (route: string, title: string) => ({
    route,
    kind: 'generic',
    title,
    sections: [section(title)],
  });
  const extras = {
    route: 'kit/extras',
    kind: 'namespace',
    title: 'Extras',
    summary: 'Extra parts for the kit.',
    content: [{type: 'prose', text: 'Extras fit every kit.'}],
    slots: [
      {
        name: 'guides',
        children: [guideNode('kit/extras/fit', 'Fit an extra')],
      },
    ],
  };
  const reader = async (
    route?: string,
    _section?: string,
    options: {depth?: number | 'all'} = {},
  ) => {
    if (route === 'kit' && options.depth === 'all') {
      return {
        type: 'docs.node',
        data: {
          route: 'kit',
          kind: 'namespace',
          title: 'Kit',
          summary: 'Build the kit.',
          content: [],
          slots: [
            {
              name: 'guides',
              children: [guideNode('kit/start', 'Start'), extras],
            },
          ],
        },
      };
    }
    if (route === 'kit/extras' && options.depth === 'all') {
      return {type: 'docs.node', data: extras};
    }
    return {type: 'docs.detail', data: {category: 'guide', sections: []}};
  };
  const pages = () =>
    rootNamespacePages(reader, 'kit', {nested: ['kit/extras']});

  it('leaves the nested namespace off its root page', async () => {
    const {root} = await pages();
    const page = root?.page as {
      topic: string;
      sections: Array<{title: string}>;
    };
    expect(page.topic).toBe('kit');
    expect(page.sections.map(s => s.title)).toEqual(['Start']);
    expect(root?.redirects).toEqual({'kit-start': '/docs/kit#start'});
  });

  it('gives it a full page at its slug, under its root page', async () => {
    const {nested} = await pages();
    expect(nested).toHaveLength(1);
    const [extrasPage] = nested;
    expect(extrasPage.page).toMatchObject({
      topic: 'kit-extras',
      title: 'Extras',
      description: 'Extra parts for the kit.',
      category: 'guide',
      parent: 'kit',
    });
    const page = extrasPage.page as {sections: Array<{title: string}>};
    expect(page.sections.map(s => s.title)).toEqual([
      'Overview',
      'Fit an extra',
    ]);
    expect(extrasPage.redirects).toEqual({
      'kit-extras-fit': '/docs/kit-extras#fit-an-extra',
    });
  });

  it('keeps a root namespace with no nested page to one page', async () => {
    const {root, nested} = await rootNamespacePages(
      splitReader([
        {
          route: 'widgets/basics',
          title: 'Basics',
          category: 'foundations',
          sections: widgetsBefore.sections,
        },
      ]),
      'widgets',
    );
    expect(root?.page).toEqual(widgetsBefore);
    expect(nested).toEqual([]);
  });
});

describe('sidebar parents', () => {
  const pageAt = (topic: string, parent?: string) => ({
    topic,
    ...(parent ? {parent} : {}),
  });

  it('puts each named page under its parent and leaves the rest alone', () => {
    const pages = applySidebarParents(
      [pageAt('icons'), pageAt('icon-files'), pageAt('kit-extras', 'kit')],
      new Map([['icon-files', 'icons']]),
    );
    expect(pages).toEqual([
      pageAt('icons'),
      pageAt('icon-files', 'icons'),
      pageAt('kit-extras', 'kit'),
    ]);
  });

  it('fails the build on a missing page, a page under itself, or a second level', () => {
    expect(() =>
      applySidebarParents([pageAt('icons')], new Map([['gone', 'icons']])),
    ).toThrow(/gone/);
    expect(() =>
      applySidebarParents([pageAt('icons')], new Map([['icons', 'gone']])),
    ).toThrow(/gone/);
    expect(() =>
      applySidebarParents([pageAt('icons')], new Map([['icons', 'icons']])),
    ).toThrow(/two different pages/);
    expect(() =>
      applySidebarParents(
        [pageAt('a'), pageAt('b', 'a'), pageAt('c')],
        new Map([['c', 'b']]),
      ),
    ).toThrow(/itself under another page/);
  });

  it('places the site pages it names, at unchanged URLs', () => {
    for (const [child, parent] of SIDEBAR_PARENTS) {
      expect(docTopics.find(topic => topic.topic === child)?.parent).toBe(
        parent,
      );
      expect(docTopics.some(topic => topic.topic === parent)).toBe(true);
      expect(docRedirects).not.toHaveProperty(child);
    }
    expect(SIDEBAR_PARENTS.get('cli-experimental-icon-sets')).toBe('icons');
    expect(SIDEBAR_PARENTS.get('cli-experimental-icon-set-files')).toBe(
      'icons',
    );
    expect(SIDEBAR_PARENTS.get('styling')).toBe('styling-overview');
    expect(SIDEBAR_PARENTS.get('calendars')).toBe('internationalization');
  });
});

describe('namespaceCategory', () => {
  it('prefers the namespace, then foundations only when every guide is', () => {
    expect(namespaceCategory('guide', ['foundations'])).toBe('guide');
    expect(namespaceCategory(null, ['foundations', 'foundations'])).toBe(
      'foundations',
    );
    expect(namespaceCategory(null, ['foundations', 'guide'])).toBe('guide');
    expect(namespaceCategory(null, [null])).toBe('guide');
  });
});

describe('mergeFlatTopics', () => {
  const flat = (topic: string, titles: string[]) => ({
    topic,
    title: topic,
    description: '',
    category: 'guide',
    sections: titles.map(t => section(t)),
  });

  it('shows the theme split on one theme page', () => {
    const {topics, redirects} = mergeFlatTopics([
      flat('theme', ['Wrap your app in a theme']),
      flat('use-a-theme', ['Wrap your app in a theme', 'Dark mode']),
      flat('author-a-theme', ['Custom themes']),
      flat('color', ['Overview']),
    ]);
    expect(topics.map(t => t.topic)).toEqual(['theme', 'color']);
    expect(topics[0].sections.map((s: {title: string}) => s.title)).toEqual([
      'Wrap your app in a theme',
      'Dark mode',
      'Custom themes',
    ]);
    expect(redirects).toEqual({
      'use-a-theme': '/docs/theme#wrap-your-app-in-a-theme',
      'author-a-theme': '/docs/theme#custom-themes',
    });
  });

  it('leaves the topics alone before the split', () => {
    const before = [flat('theme', ['Dark mode']), flat('tokens', ['Color'])];
    expect(mergeFlatTopics(before)).toEqual({topics: before, redirects: {}});
  });

  it('keeps token data off the site', () => {
    const {topics, redirects} = mergeFlatTopics([flat('token-tables', ['A'])]);
    expect(topics).toEqual([]);
    expect(redirects).toEqual({'token-tables': '/docs/tokens'});
  });
});

describe('sectionAnchors', () => {
  it('matches the page outline, repeats and heading blocks included', () => {
    const sections = [
      {
        title: 'Overview',
        content: [{type: 'heading', text: 'Overview'}],
      },
      section('Overview'),
      section('Best Practices'),
      section('Best practices'),
    ];
    expect(sectionAnchors(sections)).toEqual(
      buildOutline(sections as DocSection[]).sectionIds,
    );
  });
});

describe('CLI commands on docsite pages', () => {
  it('prefixes commands in prose, lists, tables and shell code only', () => {
    const show = (text: string, lang: string | null = null) =>
      lang === 'tsx' ? text : text.replaceAll('`astryx', '`npx astryx');
    const [shown] = withCliCommands(
      [
        {
          title: 'Run it',
          content: [
            {type: 'prose', text: 'Run `astryx docs`.'},
            {type: 'list', items: ['`astryx doctor`']},
            {type: 'table', rows: [['Neutral', 'astryx theme add neutral']]},
            {type: 'code', lang: 'tsx', code: '`astryx docs`'},
          ],
        },
      ],
      show,
      'npx astryx',
    );
    expect(shown.content).toEqual([
      {type: 'prose', text: 'Run `npx astryx docs`.'},
      {type: 'list', items: ['`npx astryx doctor`']},
      {type: 'table', rows: [['Neutral', 'npx astryx theme add neutral']]},
      {type: 'code', lang: 'tsx', code: '`astryx docs`'},
    ]);
  });

  it('shows the Authoring page a command that runs before any install', () => {
    const page = docTopics.find(topic => topic.topic === 'authoring');
    const section = page?.sections.find(
      each => each.title === 'Verify the packed import',
    );
    expect(section?.content).toContainEqual(
      expect.objectContaining({
        type: 'code',
        code: 'npx @astryxdesign/cli integration verify',
      }),
    );
  });
});

describe('visualization guide links', () => {
  it('uses the destination tab and readable labels for visualization cross-references', () => {
    const host = '/docs/visualization-chart-styling?tab=tokens';
    const pages = new Set(['visualization-chart-types']);
    const redirects = {'visualization-references': host};
    expect(
      visualizationPageLinks(
        '`npx @astryxdesign/cli docs visualization/references` shows the colors.',
        redirects,
        pages,
      ),
    ).toBe(`[Token reference](${host}) shows the colors.`);
    expect(
      visualizationPageLinks(
        '`astryx docs visualization/references --full`',
        redirects,
        pages,
      ),
    ).toBe('`astryx docs visualization/references --full`');
  });

  // Two guides on one tabbed page and one guide on a page of its own, as
  // namespacePage lays them out: each guide's slug redirects to its start.
  // The second Styling guide repeats a title and a heading of the first, so
  // a lookup that strays out of its guide finds them.
  const guidePages = [
    {
      topic: 'visualization-chart-styling',
      sections: [
        {
          id: 'choose-a-path',
          title: 'Overview',
          content: [{type: 'heading', text: 'Tooltips'}],
        },
        {
          id: 'guidelines-chart-styling',
          title: 'Chart styling',
          content: [
            {type: 'heading', text: 'Chart marks'},
            {type: 'heading', text: 'Annotations'},
          ],
        },
        {id: 'implementation-overview', title: 'Overview', content: []},
      ],
    },
    {
      topic: 'visualization-chart-types',
      sections: [
        {
          id: 'guidelines-bar-charts',
          title: 'Bar charts',
          content: [
            {type: 'heading', text: 'Stacked bar chart'},
            {type: 'code', label: 'Orders by product and channel'},
          ],
        },
        {
          id: 'guidelines-area-charts',
          title: 'Area charts',
          content: [{type: 'code', label: 'Total order volume by channel'}],
        },
      ],
    },
  ];
  const guideRedirects = {
    'visualization-chart-styling-data-colors-in-renderers':
      '/docs/visualization-chart-styling#overview',
    'visualization-chart-styling-chart-color-guidance':
      '/docs/visualization-chart-styling#chart-styling',
    'visualization-chart-types-common-chart-types':
      '/docs/visualization-chart-types#bar-charts',
    'visualization-chart-types-moved-guide':
      '/docs/visualization-chart-types#no-such-section',
  };
  const guideRoutes = [
    'visualization/chart-styling',
    'visualization/chart-styling/data-colors-in-renderers',
    'visualization/chart-styling/chart-color-guidance',
    'visualization/chart-types/common-chart-types',
    'visualization/chart-types/moved-guide',
  ];
  const places = visualizationGuidePlaces(
    guideRoutes,
    guideRedirects,
    guidePages,
  );
  const linkOf = (text: string) =>
    visualizationPageLinks(
      text,
      guideRedirects,
      new Set(guidePages.map(page => page.topic)),
      places,
    );

  it('places each guide on its page, up to the next guide', () => {
    const range = (route: string) => {
      const place = places.get(route);
      return place && [place.page.topic, place.start, place.end];
    };
    expect(
      range('visualization/chart-styling/data-colors-in-renderers'),
    ).toEqual(['visualization-chart-styling', 0, 1]);
    expect(range('visualization/chart-styling/chart-color-guidance')).toEqual([
      'visualization-chart-styling',
      1,
      3,
    ]);
    expect(range('visualization/chart-styling')).toEqual([
      'visualization-chart-styling',
      0,
      3,
    ]);
    // A redirect whose anchor names no section gives its guide no place.
    expect(places.has('visualization/chart-types/moved-guide')).toBe(false);
  });

  it('opens the section or heading a link names, on the page and tab that hold its guide', () => {
    expect(
      linkOf(
        '**Area chart** (see "Area charts" in `astryx docs visualization/chart-types/common-chart-types`)',
      ),
    ).toBe(
      '[Area chart](/docs/visualization-chart-types?tab=guidelines#area-charts)',
    );
    expect(
      linkOf(
        'See **how to style reference marks** (see "Annotations" under "Chart styling" in `astryx docs visualization/chart-styling/chart-color-guidance`).',
      ),
    ).toBe(
      'See [how to style reference marks](/docs/visualization-chart-styling?tab=guidelines#chart-styling-annotations).',
    );
    // A section named without a label links its own name. The guide's
    // "Overview" is its own, not the page's first.
    expect(
      linkOf(
        'See "Overview" in `astryx docs visualization/chart-styling/chart-color-guidance`.',
      ),
    ).toBe(
      'See [Overview](/docs/visualization-chart-styling?tab=implementation#overview-2).',
    );
    // A link that names no section opens the guide's start.
    expect(
      linkOf(
        '**Bar chart** (see `astryx docs visualization/chart-types/common-chart-types`)',
      ),
    ).toBe('[Bar chart](/docs/visualization-chart-types#bar-charts)');
  });

  it('opens the heading or example a label names, once the build finds it in the named section', () => {
    expect(
      linkOf(
        '**Stacked bar chart** (see "Bar charts" in `astryx docs visualization/chart-types/common-chart-types`)',
      ),
    ).toBe(
      '[Stacked bar chart](/docs/visualization-chart-types?tab=guidelines#bar-charts-stacked-bar-chart)',
    );
    expect(
      linkOf(
        '**Stacked area chart** (see "Area charts" in `astryx docs visualization/chart-types/common-chart-types`)',
      ),
    ).toBe(
      '[Stacked area chart](/docs/visualization-chart-types?tab=guidelines#example-stacked-area-chart)',
    );
    // The section the link names does not hold the heading or the example.
    expect(() =>
      linkOf(
        '**Stacked bar chart** (see "Area charts" in `astryx docs visualization/chart-types/common-chart-types`)',
      ),
    ).toThrow('holding {"heading":"Stacked bar chart"}');
    expect(() =>
      linkOf(
        '**Stacked area chart** (see "Bar charts" in `astryx docs visualization/chart-types/common-chart-types`)',
      ),
    ).toThrow('holding {"example":"Total order volume by channel"');
  });

  it('fails the build on a link to a section or heading outside the named guide', () => {
    expect(() =>
      linkOf(
        '**Line chart** (see "Line charts" in `astryx docs visualization/chart-types/common-chart-types`)',
      ),
    ).toThrow('has no section "Line charts"');
    expect(() =>
      linkOf(
        'See "Tooltips" under "Chart styling" in `astryx docs visualization/chart-styling/chart-color-guidance`.',
      ),
    ).toThrow('"Chart styling" > "Tooltips"');
    // Chart styling sits after the renderer guide's last section, in the
    // next guide on the page: it is not the renderer guide's.
    expect(() =>
      linkOf(
        'See "Chart styling" in `astryx docs visualization/chart-styling/data-colors-in-renderers`.',
      ),
    ).toThrow('has no section "Chart styling"');
    // A guide whose redirect names no section of its page.
    expect(() =>
      linkOf(
        'See "Bar charts" in `astryx docs visualization/chart-types/moved-guide`.',
      ),
    ).toThrow('no page section holds visualization/chart-types/moved-guide');
  });

  it("links a guide's own sections through the guide that holds them", () => {
    const [, colorGuidance] = withGuideCommands(
      guidePages[0].sections.map(section => ({
        ...section,
        content: [
          {
            type: 'prose',
            text: 'See "Annotations" under "Chart styling" in this guide.',
          },
        ],
      })),
      'visualization-chart-styling',
      places,
    );
    expect(linkOf(colorGuidance.content[0].text ?? '')).toBe(
      'See [Annotations](/docs/visualization-chart-styling?tab=guidelines#chart-styling-annotations).',
    );
    expect(() =>
      withGuideCommands(
        [
          {
            title: 'Loose',
            content: [{type: 'prose', text: '"X" in this guide'}],
          },
        ],
        'visualization-nowhere',
        places,
      ),
    ).toThrow('no guide holds it');
  });

  it('links audited references to precise destinations and leaves renderer headings unchanged', () => {
    const bySlug = (slug: string) =>
      docTopics.find(page => page.topic === slug);
    expect(JSON.stringify(bySlug('visualization')?.sections)).toContain(
      '[Two aligned charts that share the x-axis](/docs/visualization-layout-and-interactions?tab=guidelines#layout-responsiveness-related-charts)',
    );
    expect(
      JSON.stringify(bySlug('visualization-accessibility')?.sections),
    ).toContain(
      '[Zoom, reflow, and text settings](/docs/visualization-accessibility#zoom-reflow-and-text-settings)',
    );
    const styling = bySlug('visualization-chart-styling');
    const chooser = styling?.sections.find(
      section => section.id === 'choose-a-path',
    );
    const table = chooser?.content.find(block => block.type === 'table');
    expect(table?.rows?.map(row => row[2])).toEqual([
      '[Color SVG charts with dataVars](/docs/visualization-chart-styling?tab=implementation#color-svg-charts-with-datavars)',
      '[Color SVG charts with raw CSS variables and prebuilt CSS](/docs/visualization-chart-styling?tab=implementation#color-svg-charts-with-raw-css-variables-and-prebuilt-css)',
      '[Color Canvas charts in light and dark mode](/docs/visualization-chart-styling?tab=implementation#color-canvas-charts-in-light-and-dark-mode)',
      '[Give configuration-driven renderers resolved colors](/docs/visualization-chart-styling?tab=implementation#give-configuration-driven-renderers-resolved-colors)',
      '',
    ]);
    expect(buildOutline(styling?.sections ?? []).sectionIds).toContain(
      'color-svg-charts-with-datavars',
    );
    expect(JSON.stringify(styling?.sections)).toContain(
      '[Data Visualization Tokens](/docs/tokens#data-visualization-tokens)',
    );
  });

  it('links named Styling references to real headings in the destination tabs', () => {
    const styling = docTopics.find(
      topic => topic.topic === 'visualization-chart-styling',
    );
    const layout = docTopics.find(
      topic => topic.topic === 'visualization-layout-and-interactions',
    );
    const blocks = JSON.stringify(styling?.sections);
    for (const [label, href] of [
      [
        'Use your own colors',
        '/docs/visualization-chart-styling?tab=implementation#use-your-own-colors',
      ],
      [
        'Assign colors to numeric ranges',
        '/docs/visualization-chart-styling?tab=implementation#assign-colors-to-numeric-ranges',
      ],
      [
        'Typography',
        '/docs/visualization-chart-styling?tab=guidelines#chart-styling-typography',
      ],
      [
        'Corner radius limits',
        '/docs/visualization-chart-styling?tab=guidelines#chart-styling-corner-radius-limits',
      ],
      [
        'Style a Recharts chart with theme tokens',
        '/docs/visualization-chart-styling?tab=implementation#style-a-recharts-chart-with-theme-tokens',
      ],
      [
        'Color sets',
        '/docs/visualization-chart-styling?tab=guidelines#color-sets',
      ],
      [
        'Chart styling',
        '/docs/visualization-chart-styling?tab=guidelines#chart-styling',
      ],
      [
        'Give configuration-driven renderers resolved colors',
        '/docs/visualization-chart-styling?tab=implementation#give-configuration-driven-renderers-resolved-colors',
      ],
      [
        'Data content',
        '/docs/visualization-layout-and-interactions?tab=guidelines#data-content',
      ],
    ]) {
      expect(blocks).toContain(`[${label}](${href})`);
      const url = new URL(href, 'https://example.com');
      const tab = url.searchParams.get('tab');
      const page = url.pathname.endsWith('visualization-chart-styling')
        ? styling
        : layout;
      const sections = page?.sections.filter(section =>
        tab === 'implementation'
          ? !section.id?.startsWith('guidelines-') &&
            !section.id?.startsWith('tokens-')
          : section.id?.startsWith('guidelines-'),
      );
      expect(
        buildOutline(sections ?? []).outline.map(item => item.id),
      ).toContain(url.hash.slice(1));
    }
  });

  it('links palette names in place without repeating the label', () => {
    const styling = docTopics.find(
      topic => topic.topic === 'visualization-chart-styling',
    );
    const colorSets = styling?.sections.find(
      section => section.id === 'guidelines-color-sets',
    );
    const prose = colorSets?.content
      .filter(block => block.type === 'prose')
      .map(block => block.text);
    for (const palette of ['categorical', 'sequential']) {
      expect(prose).toContain(
        `**Color:** Use the [${palette} colors](/docs/visualization-chart-styling?tab=tokens#${palette}).`,
      );
    }
    // The Diverging Color line links the diverging colors in place and
    // leaves the other color sets to their own sections.
    const diverging = prose?.find(text =>
      text?.startsWith('**Color:** When values fall above and below'),
    );
    expect(diverging).toContain(
      'use the [diverging colors](/docs/visualization-chart-styling?tab=tokens#diverging).',
    );
    expect(diverging).not.toMatch(/semantic|sequential|bar chart/i);
    const ramp = 'sequential-yellow-orange-red';
    expect(prose).toContain(
      `**Color:** Use the [yellow–orange–red multi-hue ramp](/docs/visualization-chart-styling?tab=tokens#${ramp}).`,
    );
    const tokenSections =
      styling?.sections.filter(section => section.id?.startsWith('tokens-')) ??
      [];
    expect(buildOutline(tokenSections).outline.map(item => item.id)).toContain(
      ramp,
    );
  });

  it('links each color set choice to its heading and puts the heatmap under Sequential', () => {
    const page = docTopics.find(
      topic => topic.topic === 'visualization-chart-styling',
    );
    const section = page?.sections.find(
      section => section.id === 'guidelines-color-sets',
    );
    const choices = section?.content.find(
      block => block.type === 'table' && block.headers?.[1] === 'Use',
    );
    expect(choices?.rows?.map(row => row[1])).toEqual([
      '[Categorical](#color-sets-categorical)',
      '[Sequential](#color-sets-sequential)',
      '[Diverging](#color-sets-diverging)',
      '[Semantic](#color-sets-semantic)',
    ]);
    const blocks = section?.content ?? [];
    const heading = (text: string) =>
      blocks.findIndex(
        block => block.type === 'heading' && block.text === text,
      );
    const ramp = heading('Multi-hue ramp');
    const example = heading('Online orders by day and time of day');
    expect(ramp).toBeGreaterThan(heading('Sequential'));
    expect(example).toBeGreaterThan(ramp);
    expect(example).toBeLessThan(heading('Diverging'));
    expect(heading('Heatmap')).toBe(-1);
    expect(heading('Store sales by state')).toBe(-1);
    const {blockIds} = buildOutline([section!]);
    for (const choice of choices?.rows ?? []) {
      const fragment = /#([^)]*)/.exec(choice[1])?.[1];
      expect([...blockIds.values()]).toContain(fragment);
    }
    // Each set's Color line names its palette as the link text.
    const colorLines = blocks
      .filter(
        block =>
          block.type === 'prose' &&
          block.text?.startsWith('**Color:** Use the ') &&
          !block.text.includes('multi-hue'),
      )
      .map(block => block.text);
    // The Diverging Color line explains when the scale fits; the in-place link
    // test above checks its link.
    expect(colorLines).toEqual(
      ['categorical', 'sequential', 'semantic'].map(
        set =>
          `**Color:** Use the [${set} colors](/docs/visualization-chart-styling?tab=tokens#${set}).`,
      ),
    );
  });
});
