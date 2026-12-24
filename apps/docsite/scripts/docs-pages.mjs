// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file docs-pages.mjs
 *
 * How the CLI's docs become docsite pages. The CLI splits a long topic into a
 * docs-tree namespace of short guides, so an agent can read one guide at a
 * time. A human reader keeps one full page per topic, at the same URL and in
 * the same sidebar spot, whatever the split.
 *
 * @input A docs reader with the CLI docs API's shape
 *   (`docs(topic, section, options)` from `@astryxdesign/cli/api`) and the
 *   flat topics the site already built.
 * @output Doc pages ({topic, title, description, category, sections, and
 *   the sidebar `parent` of a page shown under another}) and redirects from
 *   each guide's own slug to its section on the full page.
 * @position Used by generate-data.mjs; tested on its own with a fake reader.
 */

import {TABBED_DOC_PAGES, tabOfSection} from '../src/lib/docTabs.mjs';

/**
 * Root namespaces that have no page of their own at their slug: /docs/cli is
 * the @astryxdesign/cli package page. Their pages are listed in
 * GUIDE_NAMESPACE_PAGES; a guide below them that no such page holds keeps a
 * page of its own.
 */
export const GUIDE_PAGE_NAMESPACES = new Set(['cli']);

/**
 * The pages a root namespace in GUIDE_PAGE_NAMESPACES shows besides one page
 * per guide: each is one full page of the namespace at `route` (minus the
 * routes in `except`, which another page holds), at `slug`, so every guide
 * slug below it redirects to its section there. `aliases` are older slugs
 * that redirect to the page. The integration guides that `cli` once held as
 * two such pages now sit under `authoring`, an ordinary root namespace.
 * @type {Map<string, Array<{route: string, slug: string, title: string, except?: string[], aliases?: string[]}>>}
 */
export const GUIDE_NAMESPACE_PAGES = new Map();

/**
 * Nested namespaces that have a page of their own instead of a part of their
 * root namespace's page, by root. The root page leaves each one out, and each
 * one is a full page at its route's slug, with `parent` set to the root page's
 * slug so the sidebar shows it under that page, in the order listed here.
 * @type {Map<string, string[]>}
 */
export const NESTED_NAMESPACE_PAGES = new Map([
  [
    'visualization',
    [
      'visualization/chart-types',
      'visualization/layout-and-interactions',
      'visualization/chart-styling',
      'visualization/accessibility',
      'visualization/references',
    ],
  ],
]);

/**
 * Older slugs of a nested namespace's page (NESTED_NAMESPACE_PAGES), by its
 * route, which redirect to it: the Chart types page was
 * `visualization/chart-types-and-anatomy` while it also held the anatomy
 * guidance.
 * @type {Map<string, string[]>}
 */
export const NESTED_PAGE_ALIASES = new Map([
  ['visualization/chart-types', ['visualization-chart-types-and-anatomy']],
]);

/**
 * Pages the sidebar shows under another page, child slug to parent slug. The
 * child keeps its URL and moves into its parent's sidebar group. A nested
 * namespace's page (NESTED_NAMESPACE_PAGES) has its root page as parent with
 * no entry here.
 * @type {Map<string, string>}
 */
export const SIDEBAR_PARENTS = new Map([
  ['cli-experimental-icon-sets', 'icons'],
  ['cli-experimental-icon-set-files', 'icons'],
  ['styling', 'styling-overview'],
  ['calendars', 'internationalization'],
]);

/**
 * Older slugs of a root namespace's page, which redirect to it: global mode
 * was `cli/global`, and before that the `cli/install-once` guide; the
 * integration guides were the CLI Integrations page before `authoring` took
 * them.
 * @type {Map<string, string[]>}
 */
export const ROOT_PAGE_ALIASES = new Map([
  ['global', ['cli-global', 'cli-install-once']],
  ['authoring', ['cli-integrations', 'cli-integrations-overview']],
]);

/**
 * Older guide slugs of a root namespace, from before its guides moved there:
 * the integration guides were `cli/integrations/…` (/docs/cli-integrations-…)
 * before `authoring` took them, and the Writing docs page and one older alias
 * pointed into them. The data-colors guide sat directly under `visualization`
 * before Styling held it. The choose-a-chart and chart-anatomy guides sat
 * under Chart types before the root page held them, and the chart types guide
 * was `visualization/chart-types-and-anatomy/chart-types`. Each opens where its
 * guide's new slug does, on the root page or on a nested namespace's page.
 * @type {Map<string, {prefix?: string, pages: Record<string, string>}>}
 */
export const MOVED_GUIDE_SLUGS = new Map([
  [
    'authoring',
    {
      prefix: 'cli-integrations',
      pages: {
        'cli-writing-docs': 'authoring-building-blocks-docs',
        'cli-integrations-docs-add-a-topic':
          'authoring-building-blocks-docs-add-a-topic',
      },
    },
  ],
  [
    'visualization',
    {
      pages: {
        'visualization-data-colors-in-renderers':
          'visualization-chart-styling-data-colors-in-renderers',
        'visualization-chart-types-and-anatomy-choose-a-chart':
          'visualization-choose-a-chart',
        'visualization-chart-types-and-anatomy-chart-anatomy':
          'visualization-chart-anatomy',
        'visualization-chart-types-and-anatomy-chart-types':
          'visualization-chart-types-common-chart-types',
      },
    },
  ],
]);

/**
 * Redirects for a root namespace's older guide slugs (MOVED_GUIDE_SLUGS),
 * read off the redirects its pages made for the guides' new slugs.
 * @param {string} root
 * @param {Record<string, string>} redirects the page's redirects
 * @returns {Record<string, string>}
 */
export function movedGuideRedirects(root, redirects) {
  const moved = MOVED_GUIDE_SLUGS.get(root);
  if (!moved) return {};
  /** @type {Record<string, string>} */
  const out = {};
  for (const [slug, href] of Object.entries(redirects)) {
    if (moved.prefix && slug.startsWith(`${root}-`)) {
      out[`${moved.prefix}-${slug.slice(root.length + 1)}`] = href;
    }
  }
  for (const [old, now] of Object.entries(moved.pages)) {
    if (Object.hasOwn(redirects, now)) out[old] = redirects[now];
  }
  return out;
}

/**
 * Flat topics whose full text the site shows on another topic's page. The
 * theme split (before namespaces) left `theme` as a short overview and moved
 * its text to two flat topics, so the theme page shows those two in order in
 * place of the overview's pointers to them.
 */
export const MERGED_TOPICS = new Map([
  ['theme', ['use-a-theme', 'author-a-theme']],
]);

/**
 * Flat topics that are data for other docs, not pages: `token-tables` is what
 * token references read, and the tokens page already shows every table.
 */
export const DATA_ONLY_TOPICS = new Map([['token-tables', 'tokens']]);

/**
 * Anchor ids of a page's sections and heading blocks, in page order, the way
 * ReferenceDocView's outline builds them: the slug of each title, numbered on
 * repeats.
 * @param {Array<{title: string, content?: Array<{type?: string, text?: string}>}>} sections
 * @returns {Array<{section: number, block: number | null, id: string}>}
 */
export function outlineAnchors(sections) {
  const seen = new Map();
  const unique = (value, fallback) => {
    const base =
      value
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '') || fallback;
    const count = seen.get(base) ?? 0;
    seen.set(base, count + 1);
    return count === 0 ? base : `${base}-${count + 1}`;
  };
  const anchors = [];
  sections.forEach((section, index) => {
    const id = unique(section.title, 'section');
    anchors.push({section: index, block: null, id});
    (section.content ?? []).forEach((block, blockIndex) => {
      if (block?.type === 'heading' && block.text) {
        anchors.push({
          section: index,
          block: blockIndex,
          id: unique(`${section.title} ${block.text}`, `${id}-heading`),
        });
      }
    });
  });
  return anchors;
}

/**
 * Anchor ids of a page's sections, as outlineAnchors builds them.
 * @param {Array<{title: string, content?: Array<{type?: string, text?: string}>}>} sections
 * @returns {string[]}
 */
export function sectionAnchors(sections) {
  return outlineAnchors(sections)
    .filter(anchor => anchor.block === null)
    .map(anchor => anchor.id);
}

/**
 * Guides that moved to another page, by the slug of the page that held them,
 * with their routes now. Each guide opened its old page, or followed the
 * guides listed before it there, and its sections keep their titles, so each
 * keeps its anchors. A saved link to one of their sections on the old page
 * (/docs/<old page>#<anchor>) opens the same section on the new page. The
 * browser does this, because a server redirect never receives the anchor.
 * When the old page's slug itself changed, the key is its new slug: the old
 * slug redirects there, and the browser keeps the anchor across that redirect.
 * The data-colors guide moved from the root page to Styling; the
 * choose-a-chart and chart-anatomy guides moved from Chart types (then
 * /docs/visualization-chart-types-and-anatomy) to the root page; the chart
 * type recipes moved from Layout & interactions to Chart types. On a tabbed
 * page the anchor alone opens the tab that holds it.
 * @type {Map<string, string[]>}
 */
export const MOVED_GUIDE_ANCHORS = new Map([
  ['visualization', ['visualization/chart-styling/data-colors-in-renderers']],
  [
    'visualization-chart-types',
    ['visualization/choose-a-chart', 'visualization/chart-anatomy'],
  ],
  [
    'visualization-layout-and-interactions',
    ['visualization/chart-types/chart-type-recipes'],
  ],
]);

/**
 * Section anchors that a page no longer has, by page slug: each old anchor to
 * the title of the section on the same page that now holds its text. A saved
 * link to the old anchor opens that section.
 * @type {Map<string, Record<string, string>>}
 */
export const RENAMED_SECTION_ANCHORS = new Map([
  [
    'visualization-chart-types',
    {
      'defaults-by-chart-type': 'Defaults for every chart',
    },
  ],
]);

/**
 * Where each renamed anchor of a page opens: the anchor of the section that
 * holds its text now, on the same page.
 * @param {{topic: string, sections: Array<{title: string, content?: any[]}>}} page
 * @param {Record<string, string>} renamed old anchor to section title
 * @returns {Record<string, string>}
 * @throws when the page still has an old anchor, which would forward to
 *   itself, or has no section with a named title
 */
export function renamedAnchorRedirects(page, renamed) {
  const anchors = outlineAnchors(page.sections);
  /** @type {Record<string, string>} */
  const out = {};
  for (const [old, title] of Object.entries(renamed)) {
    if (anchors.some(anchor => anchor.id === old)) {
      throw new Error(`docs: /docs/${page.topic} still has #${old}.`);
    }
    const at = page.sections.findIndex(section => section.title === title);
    const id = anchors.find(
      anchor => anchor.section === at && anchor.block === null,
    )?.id;
    if (at < 0 || !id) {
      throw new Error(`docs: /docs/${page.topic} has no section "${title}".`);
    }
    out[old] = `/docs/${page.topic}#${id}`;
  }
  return out;
}

/**
 * Where each old anchor of a moved guide opens: its anchor as the guide's
 * own outline builds it, to the same section on the page that holds the guide
 * now. That is its anchor on the old page when no title before it on that
 * page repeats one of its titles.
 * @param {Array<{title: string, content?: any[]}>} guideSections
 * @param {{topic: string, sections: any[]}} page the page that holds the guide
 * @param {string} firstAnchor the anchor where the guide starts on that page
 * @returns {Record<string, string>}
 */
export function movedAnchorRedirects(guideSections, page, firstAnchor) {
  const before = outlineAnchors(guideSections);
  const now = outlineAnchors(page.sections);
  const start = now.find(
    anchor => anchor.block === null && anchor.id === firstAnchor,
  )?.section;
  if (start == null) {
    throw new Error(
      `docs: "${firstAnchor}" is not a section of /docs/${page.topic}.`,
    );
  }
  /** @type {Record<string, string>} */
  const out = {};
  for (const anchor of before) {
    const moved = now.find(
      candidate =>
        candidate.section === anchor.section + start &&
        candidate.block === anchor.block,
    );
    if (moved) out[anchor.id] = `/docs/${page.topic}#${moved.id}`;
  }
  return out;
}

/** A docs-tree route as a site slug: `layout/scaffold` is `layout-scaffold`. */
export const routeSlug = route => route.replaceAll('/', '-');

/**
 * The docsite renders token tables itself, so a resolved token reference is
 * not copied into the registry.
 * @param {any[]} sections
 */
export function withoutResolvedTokens(sections) {
  return sections.map(section => ({
    ...section,
    content: (section.content ?? []).map(block => {
      if (block?.type !== 'token-ref') return block;
      const {resolved: _resolved, ...authored} = block;
      return authored;
    }),
  }));
}

/**
 * Labels whose link opens a part of the named section more precisely than
 * the section itself: a heading in it, or a live example that a code block
 * in it shows (`example` is the block's label, `anchor` the example's id
 * on the page). The authored link names the section, so the CLI opens that
 * section; the build checks that the heading or code block is in it.
 * @type {Map<string, {heading: string} | {example: string, anchor: string}>}
 */
export const VISUALIZATION_LABEL_TARGETS = new Map(
  Object.entries({
    'Stacked bar chart': {heading: 'Stacked bar chart'},
    'Grouped bar chart': {heading: 'Grouped bar chart'},
    'Stacked area chart': {
      example: 'Total order volume by channel',
      anchor: 'example-stacked-area-chart',
    },
    'Scatter chart with points spread sideways': {
      example: 'Delivery times by shipping method',
      anchor: 'example-distribution-chart',
    },
  }),
);

// Reference guides may live on a tab rather than on a page of their own.
const VISUALIZATION_LINK_LABELS = new Map([
  ['visualization', 'Data visualization'],
  ['visualization/chart-types', 'Chart types'],
  ['visualization/layout-and-interactions', 'Layout & interactions'],
  ['visualization/chart-styling', 'Styling'],
  ['visualization/accessibility', 'Accessibility'],
  ['visualization/references', 'Token reference'],
  ['visualization/references/chart-categorical-colors', 'Categorical colors'],
  ['visualization/references/chart-sequential-colors', 'Sequential colors'],
  ['visualization/references/chart-diverging-colors', 'Diverging colors'],
  ['visualization/references/chart-semantic-colors', 'Semantic colors'],
  ['visualization/chart-styling/chart-color-guidance', 'Styling'],
  [
    'visualization/chart-styling/data-colors-in-renderers',
    'Renderer color setup',
  ],
  [
    'visualization/layout-and-interactions/layout-and-interactions-about',
    'Layout & interactions',
  ],
  [
    'visualization/accessibility/chart-motion-and-display-modes',
    'Motion and display modes',
  ],
  ['tokens/tokens-data', 'Data Visualization Tokens'],
  ['author-a-theme', 'Custom themes'],
  ['styling-overview', 'Styling overview'],
  ['styling-libraries/non-css-processing', 'Non-CSS Processing'],
]);

/**
 * @typedef {{topic: string, sections: Array<{id?: string, title: string, content?: any[]}>}} GuidePage
 * @typedef {{page: GuidePage, start: number, end: number}} GuidePlace
 */

/**
 * Where each guide's sections sit on the site: the page that holds the guide
 * and the range of its sections there, from its first section up to the next
 * guide's first section on that page (or the page's end). A route whose slug
 * is a page holds that whole page. A guide whose redirect names no section
 * of its page has no place.
 * @param {string[]} routes docs-tree routes
 * @param {Record<string, string>} redirects
 * @param {GuidePage[]} pages
 * @returns {Map<string, GuidePlace>}
 */
export function visualizationGuidePlaces(routes, redirects, pages) {
  const byPath = new Map(pages.map(page => [`/docs/${page.topic}`, page]));
  /** @type {Map<GuidePage, Set<number>>} */
  const starts = new Map();
  /** @type {Map<string, {page: GuidePage, start: number}>} */
  const firsts = new Map();
  for (const [slug, href] of Object.entries(redirects)) {
    const [where, anchor] = href.split('#');
    const page = byPath.get(where.split('?')[0]);
    if (!page || !anchor) continue;
    const start = outlineAnchors(page.sections).find(
      each => each.block === null && each.id === anchor,
    )?.section;
    if (start == null) continue;
    firsts.set(slug, {page, start});
    if (!starts.has(page)) starts.set(page, new Set());
    starts.get(page)?.add(start);
  }
  /** @type {Map<string, GuidePlace>} */
  const places = new Map();
  for (const route of routes) {
    const slug = routeSlug(route);
    const page = byPath.get(`/docs/${slug}`);
    if (page) {
      places.set(route, {page, start: 0, end: page.sections.length});
      continue;
    }
    const first = firsts.get(slug);
    if (!first) continue;
    const later = [...(starts.get(first.page) ?? [])].filter(
      start => start > first.start,
    );
    places.set(route, {
      page: first.page,
      start: first.start,
      end: later.length > 0 ? Math.min(...later) : first.page.sections.length,
    });
  }
  return places;
}

/**
 * Where a section of a guide opens on the site: the page that holds the
 * guide, its tab, and the anchor of the named section, or of the named
 * heading inside it, as the outline of that page or tab builds them. Only the
 * guide's own sections count.
 * @param {GuidePlace | undefined} place the guide's place
 *   (visualizationGuidePlaces)
 * @param {string} route the guide's docs route, for the error message
 * @param {string} title the section's title, as the CLI opens it
 * @param {string | null} heading a heading inside that section
 * @param {{heading: string} | {example: string, anchor: string}} [precise] a
 *   part of the section to open instead (VISUALIZATION_LABEL_TARGETS)
 * @returns {string}
 * @throws when the guide has no place, or no such section, heading, or
 *   precise part: a renamed section fails the build instead of moving or
 *   dropping its link
 */
export function visualizationSectionHref(
  place,
  route,
  title,
  heading,
  precise,
) {
  const where = `"${title}"${heading ? ` > "${heading}"` : ''} in ${route}`;
  if (!place) throw new Error(`docs: no page section holds ${route}.`);
  const {page, start, end} = place;
  let index = -1;
  for (let at = start; at < end && index < 0; at++) {
    if (page.sections[at].title === title) index = at;
  }
  const content = page.sections[index]?.content ?? [];
  const headingAt = text =>
    content.findIndex(each => each?.type === 'heading' && each.text === text);
  const block = heading ? headingAt(heading) : null;
  // A tabbed page outlines each tab's sections on their own, as its view
  // renders them.
  const tabs = TABBED_DOC_PAGES.get(page.topic);
  const tabOf = section => (tabs ? tabOfSection(tabs, section) : null);
  const tab = index < 0 ? null : tabOf(page.sections[index]);
  const shown = page.sections.filter(section => tabOf(section) === tab);
  const shownIndex = shown.indexOf(page.sections[index]);
  const anchors = outlineAnchors(shown);
  const anchorOf = at =>
    anchors.find(each => each.section === shownIndex && each.block === at)?.id;
  let id = index < 0 || block === -1 ? undefined : anchorOf(block);
  if (id && precise) {
    if ('heading' in precise) {
      const at = headingAt(precise.heading);
      id = at > (block ?? -1) ? anchorOf(at) : undefined;
    } else {
      const shows = content.some(
        (each, at) =>
          at > (block ?? -1) &&
          each?.type === 'code' &&
          each.label === precise.example,
      );
      id = shows ? precise.anchor : undefined;
    }
  }
  if (!id) {
    throw new Error(
      `docs: /docs/${page.topic} has no section ${where}${precise ? ` holding ${JSON.stringify(precise)}` : ''}.`,
    );
  }
  return `/docs/${page.topic}${tab ? `?tab=${tab}` : ''}#${id}`;
}

/**
 * Sections whose same-guide links name the guide they sit in. A guide names
 * one of its own sections as `"Section" in this guide` (or `"Heading" under
 * "Section" in this guide`), which the CLI prints as written. The site links
 * it like a link to another guide: `in this guide` becomes the command that
 * opens the guide that holds the section.
 * @param {any[]} sections a page's sections
 * @param {string} topic the page's slug
 * @param {Map<string, GuidePlace>} places
 * @throws when text says `in this guide` where no guide holds the section
 */
export function withGuideCommands(sections, topic, places) {
  const guides = [...places].filter(([, place]) => place.page.topic === topic);
  return sections.map((section, index) => {
    const holder = guides
      .filter(([, place]) => place.start <= index && index < place.end)
      .sort(([, a], [, b]) => a.end - a.start - (b.end - b.start))[0];
    /** @param {string} text */
    const name = text => {
      if (typeof text !== 'string' || !text.includes('" in this guide')) {
        return text;
      }
      if (!holder) {
        throw new Error(
          `docs: /docs/${topic} "${section.title}" says "in this guide" but no guide holds it.`,
        );
      }
      return text.replaceAll(
        '" in this guide',
        `" in \`astryx docs ${holder[0]}\``,
      );
    };
    return {
      ...section,
      content: (section.content ?? []).map(block => ({
        ...block,
        ...(block.text != null ? {text: name(block.text)} : {}),
        ...(block.items
          ? {
              items: block.items.map(item =>
                typeof item === 'string'
                  ? name(item)
                  : {...item, text: name(item.text)},
              ),
            }
          : {}),
        ...(block.rows ? {rows: block.rows.map(row => row.map(name))} : {}),
      })),
    };
  });
}

/**
 * Project resolved cross-references to the site's current page and tab. The
 * CLI prints a link as the command that opens its guide, after the section it
 * names: `**Label** (see "Section" in `astryx docs <route>`)`, or
 * `"Heading" under "Section" in `…``. The site links the label, or the section
 * or heading name, to that section's anchor on the page that holds the guide.
 * @param {string} text
 * @param {Record<string, string>} redirects
 * @param {Set<string>} pageSlugs
 * @param {Map<string, GuidePlace>} [places] where each guide's sections sit
 *   (visualizationGuidePlaces)
 */
export function visualizationPageLinks(
  text,
  redirects,
  pageSlugs,
  places = new Map(),
) {
  /** @param {string} route */
  const target = route => {
    const slug = routeSlug(route);
    const href =
      redirects[slug] ?? (pageSlugs.has(slug) ? `/docs/${slug}` : null);
    if (!href) return null;
    if (route === 'visualization/chart-styling/data-colors-in-renderers') {
      return '/docs/visualization-chart-styling?tab=implementation#choose-how-your-chart-renderer-reads-data-colors';
    }
    return href;
  };
  /**
   * @param {string} route
   * @param {string} first the section, or the heading when `under` names
   *   the section
   * @param {string | undefined} under
   * @param {string} [label]
   */
  const sectionHref = (route, first, under, label) =>
    visualizationSectionHref(
      places.get(route),
      route,
      under ?? first,
      under ? first : null,
      label ? VISUALIZATION_LABEL_TARGETS.get(label) : undefined,
    );
  const command = '(?:astryx|npx @astryxdesign/cli) docs ([\\w/-]+)';
  const named = '"([^"]+)"(?: under "([^"]+)")? in ';
  return text
    .replace(
      new RegExp(
        '\\*\\*([^*]+)\\*\\* \\(see (?:' + named + ')?`' + command + '`\\)',
        'g',
      ),
      (match, label, first, under, route) => {
        if (first == null) {
          const href = target(route);
          return href ? `[${label}](${href})` : match;
        }
        return `[${label}](${sectionHref(route, first, under, label)})`;
      },
    )
    .replace(
      new RegExp(named + '`' + command + '`', 'g'),
      (_match, first, under, route) =>
        `[${first}](${sectionHref(route, first, under)})`,
    )
    .replace(new RegExp('`' + command + '`', 'g'), (match, route) => {
      const href = target(route);
      const label = VISUALIZATION_LINK_LABELS.get(route);
      return label && href ? `[${label}](${href})` : match;
    });
}

const STYLING_IMPLEMENTATION =
  '/docs/visualization-chart-styling?tab=implementation';

const RENDERER_SECTION_LINKS = new Map([
  ['Color SVG charts with dataVars', 'color-svg-charts-with-datavars'],
  [
    'Color SVG charts with raw CSS variables and prebuilt CSS',
    'color-svg-charts-with-raw-css-variables-and-prebuilt-css',
  ],
  [
    'Color Canvas charts in light and dark mode',
    'color-canvas-charts-in-light-and-dark-mode',
  ],
  [
    'Give configuration-driven renderers resolved colors',
    'give-configuration-driven-renderers-resolved-colors',
  ],
]);

/**
 * Link the color-set names the Styling guide writes beside its token
 * reference links, and the multi-hue ramp to its own table.
 * @param {string} text
 */
export function visualizationStylingLinks(text) {
  return text
    .replace(
      /\b(categorical|sequential|diverging|semantic) colors: \[\w+ colors\]\((\/docs\/visualization-chart-styling\?tab=tokens#\1)\)/g,
      '[$1 colors]($2)',
    )
    .replace(
      'yellow–orange–red multi-hue ramp in [Sequential colors](/docs/visualization-chart-styling?tab=tokens#sequential)',
      '[yellow–orange–red multi-hue ramp](/docs/visualization-chart-styling?tab=tokens#sequential-yellow-orange-red)',
    );
}

/** @param {any[]} sections */
export function linkVisualizationSectionTables(sections) {
  const choices = new Set([
    'Categorical',
    'Sequential',
    'Diverging',
    'Semantic',
  ]);
  return sections.map(section => {
    if (
      section.id !== 'guidelines-color-sets' &&
      section.id !== 'choose-a-path'
    ) {
      return section;
    }
    return {
      ...section,
      content: section.content.map(block => {
        if (block.type !== 'table') return block;
        if (
          section.id === 'guidelines-color-sets' &&
          block.headers.length === 2 &&
          block.headers[1] === 'Use'
        ) {
          return {
            ...block,
            rows: block.rows.map(([question, label]) => [
              question,
              choices.has(label)
                ? `[${label}](#color-sets-${label.toLowerCase()})`
                : label,
            ]),
          };
        }
        if (section.id === 'choose-a-path' && block.headers[2] === 'Section') {
          return {
            ...block,
            rows: block.rows.map(([model, approach, label]) => {
              const anchor = RENDERER_SECTION_LINKS.get(label);
              return [
                model,
                approach,
                anchor
                  ? `[${label}](${STYLING_IMPLEMENTATION}#${anchor})`
                  : label,
              ];
            }),
          };
        }
        return block;
      }),
    };
  });
}

/**
 * Doc text with its CLI commands shown the way a reader runs them. Docs write
 * commands as bare `astryx ...`; the CLI prefixes them when it prints a doc,
 * and the docsite does the same with its own door name. `show(text, lang)`
 * prefixes the commands in one piece of text: prose and list items (`lang`
 * null), or one code block's body in its language. A table cell that is a
 * whole command is prefixed too, the way `astryx docs` prints it.
 * @param {any[]} sections
 * @param {(text: string, lang?: string | null) => string} show
 * @param {string} stem the invocation `show` prefixes with
 */
export function withCliCommands(sections, show, stem) {
  /** @param {string} cell */
  const cell = cell =>
    /^astryx(\s|$)/.test(cell ?? '')
      ? `${stem}${cell.slice('astryx'.length)}`
      : show(cell ?? '');
  return sections.map(section => ({
    ...section,
    content: (section.content ?? []).map(block => {
      switch (block?.type) {
        case 'prose':
        case 'heading':
          return {...block, text: show(block.text ?? '')};
        case 'code':
          return {...block, code: show(block.code ?? '', block.lang ?? '')};
        case 'list':
          return {
            ...block,
            items: (block.items ?? []).map(item =>
              typeof item === 'string'
                ? show(item)
                : {...item, text: show(item.text ?? '')},
            ),
          };
        case 'image':
          return block.caption == null
            ? block
            : {...block, caption: show(block.caption)};
        case 'table':
          return {...block, rows: (block.rows ?? []).map(row => row.map(cell))};
        default:
          return block;
      }
    }),
  }));
}

/**
 * The sidebar group of a namespace page: the namespace's own category when it
 * declares one, otherwise `foundations` when every guide under it is a
 * foundations doc, otherwise `guide`.
 * @param {string | null | undefined} own
 * @param {Array<string | null | undefined>} guideCategories
 */
export function namespaceCategory(own, guideCategories) {
  if (own) return own;
  return guideCategories.length > 0 &&
    guideCategories.every(category => category === 'foundations')
    ? 'foundations'
    : 'guide';
}

/**
 * One full page for a namespace: every guide under it, compiled in tree
 * order, as `astryx docs <route> --depth all --detail full` reads it. Each
 * guide and nested namespace keeps its slug as a redirect to where its text
 * starts on the page. Typed docs (commands, API docs) open only in
 * `astryx docs` and add nothing to the page.
 *
 * A namespace with no guide placed under it (a generated topic level, Guides
 * or Foundations, whose children are flat topics with pages of their own) has
 * no page.
 * @param {(topic?: string, section?: string, options?: object) => Promise<any>} readDocs
 * @param {string} route
 * @param {{slug?: string, title?: string, except?: string[], aliases?: string[]}} [options]
 *   the page's slug and title when they are not the route's, routes below it
 *   that another page holds, and older slugs that redirect to it
 * @returns {Promise<{page: object, redirects: Record<string, string>} | null>}
 */
export async function namespacePage(readDocs, route, options = {}) {
  const {slug = route, title, except = [], aliases = []} = options;
  const excluded = child =>
    except.some(skip => child === skip || child.startsWith(`${skip}/`));
  // `images` keeps each guide's pictures (image blocks and do/don't item
  // images), with the paths this site serves them at.
  const read = await readDocs(route, undefined, {
    depth: 'all',
    detail: 'full',
    images: true,
  });
  if (read?.type !== 'docs.node' || read.data.kind !== 'namespace') return null;
  const node = read.data;
  const sections = [];
  /** @type {Array<[string, number]>} slug and index of its first section */
  const starts = [];
  const guideCategories = [];
  if (node.content?.length > 0) {
    sections.push({title: 'Overview', content: node.content});
  }
  const walk = async slots => {
    for (const slot of slots ?? []) {
      for (const child of slot.children) {
        if (!child.route.startsWith(`${route}/`)) continue;
        if (excluded(child.route)) continue;
        if (child.kind === 'generic') {
          const detail = await readDocs(child.route);
          guideCategories.push(detail?.data?.category ?? null);
          starts.push([routeSlug(child.route), sections.length]);
          sections.push(...withoutResolvedTokens(child.sections ?? []));
        } else if (child.kind === 'namespace') {
          starts.push([routeSlug(child.route), sections.length]);
          if (child.content?.length > 0) {
            sections.push({title: child.title, content: child.content});
          }
          await walk(child.slots);
        }
      }
    }
  };
  await walk(node.slots);
  if (guideCategories.length === 0) return null;

  const anchors = sectionAnchors(sections);
  const href = `/docs/${slug}`;
  const redirects = {};
  for (const [guideSlug, index] of starts) {
    redirects[guideSlug] =
      index < sections.length ? `${href}#${anchors[index]}` : href;
  }
  for (const alias of [routeSlug(route), ...aliases]) {
    if (alias !== slug) redirects[alias] = href;
  }
  return {
    page: {
      topic: slug,
      title: title || node.title || route,
      description: node.summary || '',
      category: namespaceCategory(node.category, guideCategories),
      sections,
    },
    redirects,
  };
}

/**
 * The pages of a root namespace: its own page without its nested namespaces
 * that have a page of their own, and one page for each of those, marked with
 * the root page as its `parent`, whose older slugs (NESTED_PAGE_ALIASES)
 * redirect to it. A namespace with no guide below it has no page.
 * @param {(topic?: string, section?: string, options?: object) => Promise<any>} readDocs
 * @param {string} root
 * @param {{aliases?: string[], nested?: string[]}} [options] older slugs of
 *   the root page, and the nested namespaces with a page of their own
 *   (NESTED_NAMESPACE_PAGES by default)
 * @returns {Promise<{root: {page: object, redirects: Record<string, string>} | null, nested: Array<{page: object, redirects: Record<string, string>}>}>}
 */
export async function rootNamespacePages(readDocs, root, options = {}) {
  const {
    aliases = [],
    nested: nestedRoutes = NESTED_NAMESPACE_PAGES.get(root) ?? [],
  } = options;
  const rootPage = await namespacePage(readDocs, root, {
    aliases,
    except: nestedRoutes,
  });
  const nested = [];
  for (const [sidebarOrder, route] of nestedRoutes.entries()) {
    const page = await namespacePage(readDocs, route, {
      slug: routeSlug(route),
      aliases: NESTED_PAGE_ALIASES.get(route) ?? [],
    });
    if (!page) continue;
    if (rootPage) {
      page.page.parent = rootPage.page.topic;
      page.page.sidebarOrder = sidebarOrder;
    }
    nested.push(page);
  }
  return {root: rootPage, nested};
}

/**
 * Set the sidebar `parent` of each page that SIDEBAR_PARENTS names. Nesting is
 * one level deep, so a parent cannot have a parent of its own.
 * @param {Array<{topic: string, parent?: string}>} pages
 * @param {Map<string, string>} [parents]
 * @throws when an entry names a page that does not exist, or nests deeper
 *   than one level
 */
export function applySidebarParents(pages, parents = SIDEBAR_PARENTS) {
  const bySlug = new Map(pages.map(page => [page.topic, page]));
  for (const [child, parent] of parents) {
    const page = bySlug.get(child);
    if (!page || !bySlug.has(parent) || child === parent) {
      throw new Error(
        `docs: sidebar parent "${child}" -> "${parent}" needs two different pages.`,
      );
    }
    page.parent = parent;
  }
  for (const page of pages) {
    if (page.parent && bySlug.get(page.parent)?.parent) {
      throw new Error(
        `docs: "${page.topic}" is under "${page.parent}", which is itself under another page.`,
      );
    }
  }
  return pages;
}

/**
 * Apply MERGED_TOPICS and DATA_ONLY_TOPICS to the flat topics: a merged
 * topic's sections move onto its host page and its slug redirects there; a
 * data-only topic has no page. A host or part that is missing is skipped, so
 * the rule holds before and after the split that created it.
 * @param {Array<{topic: string, sections: any[]}>} topics
 * @returns {{topics: any[], redirects: Record<string, string>}}
 */
export function mergeFlatTopics(topics) {
  const bySlug = new Map(topics.map(topic => [topic.topic, topic]));
  const redirects = {};
  const dropped = new Set();
  for (const [host, parts] of MERGED_TOPICS) {
    const page = bySlug.get(host);
    const present = parts.filter(part => bySlug.has(part));
    if (!page || present.length === 0) continue;
    const sections = [];
    const starts = [];
    for (const part of present) {
      starts.push([part, sections.length]);
      sections.push(...bySlug.get(part).sections);
      dropped.add(part);
    }
    page.sections = sections;
    const anchors = sectionAnchors(sections);
    for (const [part, index] of starts) {
      redirects[part] = `/docs/${host}#${anchors[index]}`;
    }
  }
  for (const [topic, host] of DATA_ONLY_TOPICS) {
    if (!bySlug.has(topic)) continue;
    dropped.add(topic);
    redirects[topic] = `/docs/${host}`;
  }
  return {topics: topics.filter(topic => !dropped.has(topic.topic)), redirects};
}

/** Project the CLI token guides into the Styling page. */
export function mergeVisualizationTokenReference(pages, redirects) {
  const host = pages.find(page => page.topic === 'visualization-chart-styling');
  const reference = pages.find(
    page => page.topic === 'visualization-references',
  );
  if (
    !host ||
    !reference ||
    !host.sections.some(section => section.id === 'guidelines-chart-styling')
  )
    return {pages, redirects};
  const destination = '/docs/visualization-chart-styling?tab=tokens';
  const moved = {...redirects, 'visualization-references': destination};
  for (const [slug, href] of Object.entries(redirects)) {
    if (!href.startsWith('/docs/visualization-references#')) continue;
    const anchor = href.split('#')[1];
    moved[slug] = destination + '#' + anchor;
  }
  const sections = reference.sections.map(section => ({
    ...section,
    id: 'tokens-' + section.id,
  }));
  return {
    pages: pages
      .filter(page => page !== reference)
      .map(page =>
        page === host
          ? {
              ...page,
              sections: [...host.sections, ...sections],
              tabIntros: {tokens: reference.description},
            }
          : page,
      ),
    redirects: moved,
  };
}
