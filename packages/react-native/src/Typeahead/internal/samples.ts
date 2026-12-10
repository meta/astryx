// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/Typeahead/internal/samples.ts
 * @input A query
 * @output Doc-site sample search sources (never exported): a small people directory searched synchronously, and the
 *   same data answered after a delay with partial `context.update` rows first, as core's examples describe
 * @position Used by the BaseTypeahead and Typeahead examples and tests only.
 */
import type {SearchableItem, SearchSource} from '../../internal/searchSource';

export const PEOPLE: ReadonlyArray<SearchableItem> = [
  {
    id: 'ada',
    label: 'Ada Lovelace',
    auxiliaryData: {group: 'Engineering', description: 'Analyst'},
  },
  {
    id: 'alan',
    label: 'Alan Turing',
    auxiliaryData: {group: 'Engineering', description: 'Cryptanalyst'},
  },
  {
    id: 'grace',
    label: 'Grace Hopper',
    auxiliaryData: {group: 'Engineering', description: 'Compiler pioneer'},
  },
  {
    id: 'katherine',
    label: 'Katherine Johnson',
    auxiliaryData: {group: 'Research', description: 'Mathematician'},
  },
  {
    id: 'margaret',
    label: 'Margaret Hamilton',
    auxiliaryData: {group: 'Research', description: 'Flight software'},
  },
];

const matches = (query: string) =>
  PEOPLE.filter(person =>
    person.label.toLowerCase().includes(query.trim().toLowerCase()),
  );

/** Answers at once from local data; `bootstrap` offers the first three people. */
export const peopleSource: SearchSource = {
  search: query => matches(query),
  bootstrap: () => PEOPLE.slice(0, 3),
};

/** Shows the local matches through `context.update`, then answers after `delayMs` with the same list. */
export function delayedPeopleSource(delayMs: number): SearchSource {
  return {
    search: (query, context) => {
      const found = matches(query);
      context.update(found.slice(0, 1));
      return new Promise(resolve => setTimeout(() => resolve(found), delayMs));
    },
  };
}
