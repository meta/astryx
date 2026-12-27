// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/CommandPalette/internal/samples.ts
 * @input A query
 * @output Doc-site sample search sources (never exported): a small command set grouped by `auxiliaryData.group`,
 *   searched synchronously with bootstrap results; a long generated set (to show the list windowing); the command set
 *   answered after a delay (pending spinner); and a source with no bootstrap
 * @position Used by the CommandPalette examples and tests only. Core's `createStaticSource` is not part of any contract
 *   here, so the examples build their sources inline in the same shape.
 */
import type {SearchableItem, SearchSource} from '../../internal/searchSource';

export const COMMANDS: ReadonlyArray<SearchableItem> = [
  {
    id: 'home',
    label: 'Go to Dashboard',
    auxiliaryData: {
      group: 'Navigation',
      description: 'Your projects at a glance',
    },
  },
  {
    id: 'settings',
    label: 'Open Settings',
    auxiliaryData: {group: 'Navigation'},
  },
  {id: 'profile', label: 'View Profile', auxiliaryData: {group: 'Navigation'}},
  {
    id: 'new-file',
    label: 'Create File',
    auxiliaryData: {group: 'Actions', description: 'A blank document'},
  },
  {id: 'invite', label: 'Invite Teammate', auxiliaryData: {group: 'Actions'}},
  {
    id: 'theme',
    label: 'Toggle Dark Mode',
    auxiliaryData: {group: 'Preferences'},
  },
];

function filter(
  items: ReadonlyArray<SearchableItem>,
  query: string,
): ReadonlyArray<SearchableItem> {
  const needle = query.trim().toLowerCase();
  return items.filter(item => item.label.toLowerCase().includes(needle));
}

/** Answers at once from local data; `bootstrap` offers every command before typing. */
export const commandSource: SearchSource = {
  search: query => filter(COMMANDS, query),
  bootstrap: () => COMMANDS,
};

/** Five hundred generated files in two groups: the results list windows them with FlatList. */
export const MANY_FILES: ReadonlyArray<SearchableItem> = Array.from(
  {length: 500},
  (_, index) => ({
    id: `file-${index + 1}`,
    label: `Document ${index + 1}`,
    auxiliaryData: {group: index % 2 === 0 ? 'Recent' : 'Shared'},
  }),
);

export const manyFilesSource: SearchSource = {
  search: query => filter(MANY_FILES, query),
  bootstrap: () => MANY_FILES,
};

/** No bootstrap: the empty bootstrap words show until the person types. */
export const searchOnlySource: SearchSource = {
  search: query => filter(COMMANDS, query),
};

/** Shows the local matches through `context.update`, then answers after `delayMs` with the same list. */
export function delayedCommandSource(delayMs: number): SearchSource {
  return {
    search: (query, context) => {
      const found = filter(COMMANDS, query);
      context.update(found.slice(0, 1));
      return new Promise(resolve => setTimeout(() => resolve(found), delayMs));
    },
    bootstrap: () => COMMANDS.slice(0, 3),
  };
}
