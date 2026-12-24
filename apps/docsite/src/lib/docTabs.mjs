// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file The docsite pages whose sections sit on tabs, and the rule that puts
 *   each section on a tab.
 * @input A page's topic and its sections' ids.
 * @output Each tabbed page's tabs, the tab that holds a section, and the tabs
 *   a page shows (only those that hold a section).
 * @position The one copy of the rule: docs-pages.mjs outlines each tab as the
 *   tabbed views render it, and DocTabs.tsx renders the tabs.
 */

/**
 * @typedef {{readonly id: string, readonly label: string}} DocTab
 */

export const CHART_STYLING_TABS = /** @type {const} */ ([
  {id: 'guidelines', label: 'Guidelines'},
  {id: 'implementation', label: 'Implementation'},
  {id: 'tokens', label: 'Tokens'},
]);

export const LAYOUT_INTERACTIONS_TABS = /** @type {const} */ ([
  {id: 'guidelines', label: 'Guidelines'},
  {id: 'implementation', label: 'Implementation'},
]);

export const CHART_TYPES_TABS = LAYOUT_INTERACTIONS_TABS;

/** @type {ReadonlyMap<string, readonly DocTab[]>} */
export const TABBED_DOC_PAGES = new Map([
  ['visualization-chart-styling', CHART_STYLING_TABS],
  ['visualization-chart-types', CHART_TYPES_TABS],
  ['visualization-layout-and-interactions', LAYOUT_INTERACTIONS_TABS],
]);

/**
 * The tab that holds a section: the tab its id starts with (`guidelines-…`,
 * `tokens-…`). Any other section goes to Implementation, or to the first tab
 * when the page has no Implementation tab.
 * @template {string} T
 * @param {readonly {readonly id: T}[]} tabs
 * @param {{id?: string | null}} section
 * @returns {T}
 */
export function tabOfSection(tabs, section) {
  const prefixed = tabs.find(({id}) =>
    (section.id ?? '').startsWith(`${id}-`),
  );
  return (prefixed ?? tabs.find(({id}) => id === 'implementation') ?? tabs[0])
    .id;
}

/**
 * The sections of each tab, in page order. A tab with no section gets an
 * empty list.
 * @template {string} T
 * @template {{id?: string | null}} S
 * @param {readonly {readonly id: T}[]} tabs
 * @param {readonly S[]} sections
 * @returns {Record<T, S[]>}
 */
export function sectionsByTab(tabs, sections) {
  const result = /** @type {Record<T, S[]>} */ (
    Object.fromEntries(tabs.map(({id}) => [id, []]))
  );
  for (const section of sections) {
    result[tabOfSection(tabs, section)].push(section);
  }
  return result;
}

/**
 * The tabs a page shows: each tab that holds a section, in tab order. A page
 * with no sections shows its first tab, so it always has one.
 * @template {{readonly id: string}} Tab
 * @param {readonly Tab[]} tabs
 * @param {Record<string, readonly unknown[]>} tabSections
 * @returns {Tab[]}
 */
export function presentTabs(tabs, tabSections) {
  const present = tabs.filter(({id}) => (tabSections[id]?.length ?? 0) > 0);
  return present.length > 0 ? present : tabs.slice(0, 1);
}
