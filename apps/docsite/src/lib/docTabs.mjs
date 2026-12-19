// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file The docsite pages whose sections sit on tabs, and the rule that puts
 *   each section on a tab.
 * @input A page's topic and its sections' ids.
 * @output Each tabbed page's tabs, and the tab that holds a section.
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

/** @type {ReadonlyMap<string, readonly DocTab[]>} */
export const TABBED_DOC_PAGES = new Map([
  ['visualization-chart-styling', CHART_STYLING_TABS],
  ['visualization-layout-and-interactions', LAYOUT_INTERACTIONS_TABS],
]);

/**
 * The tab that holds a section: the tab its id starts with (`guidelines-…`,
 * `tokens-…`), or Implementation.
 * @template {string} T
 * @param {readonly {readonly id: T}[]} tabs
 * @param {{id?: string | null}} section
 * @returns {T | 'implementation'}
 */
export function tabOfSection(tabs, section) {
  return (
    tabs.find(({id}) => (section.id ?? '').startsWith(`${id}-`))?.id ??
    'implementation'
  );
}

/**
 * The sections of each tab, in page order.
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
    result[/** @type {T} */ (tabOfSection(tabs, section))].push(section);
  }
  return result;
}
