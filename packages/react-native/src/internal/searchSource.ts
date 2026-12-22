// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/internal/searchSource.ts
 * @input None (types)
 * @output SearchableItem, SearchContext, SearchResult and SearchSource: the one data-source shape every searching field
 *   reads (Tokenizer, BaseTypeahead, Typeahead, PowerSearch through the typeahead engine), and `isSearchPromise`
 * @position Shared runtime (wave-4 merge). Core's `SearchSource<T>` returns lists or promises of them, which no portable
 *   record carries, so the generated contracts name these library types (`typeImports`). Core's generic item `T` is
 *   narrowed to records with an `id` and a `label` (DECISIONS I2): Typeahead uses `SearchableItem`, Tokenizer its
 *   contract's `{id, label}` item (`TokenizerSearchSource` = `SearchSource<TokenizerItem>`). Never declare another copy.
 */

/** One search result. `auxiliaryData.group` groups results under a heading; `description` is a second line (core). */
export interface SearchableItem {
  readonly id: string;
  readonly label: string;
  readonly auxiliaryData?: {
    readonly group?: string;
    readonly description?: string;
  };
}

/** The least an item needs: core's results are keyed by `id` and shown by `label`. */
export interface SearchItemBase {
  readonly id: string;
  readonly label: string;
}

/** Passed to `search`: `update(items)` shows matches the source already has before its final list arrives (core). */
export interface SearchContext<T extends SearchItemBase = SearchableItem> {
  update(items: ReadonlyArray<T>): void;
}

/** A source's answer: the list, or a promise of it. */
export type SearchResult<T extends SearchItemBase = SearchableItem> =
  ReadonlyArray<T> | Promise<ReadonlyArray<T>>;

/** Core's data source: `search(query, context)` (its returned list is final) and the optional `bootstrap()` on focus. */
export interface SearchSource<T extends SearchItemBase = SearchableItem> {
  search(query: string, context: SearchContext<T>): SearchResult<T>;
  bootstrap?(): SearchResult<T>;
}

/** Whether a source answered with a promise (a list is shown at once). */
export function isSearchPromise<T extends SearchItemBase>(
  result: SearchResult<T>,
): result is Promise<ReadonlyArray<T>> {
  return typeof (result as {then?: unknown}).then === 'function';
}

/** Core's `CreateStaticSourceOptions`: `keywords` gives more terms per item, searched alongside its label. */
export interface CreateStaticSourceOptions<
  T extends SearchItemBase = SearchableItem,
> {
  readonly keywords?: (item: T) => ReadonlyArray<string>;
}

/**
 * A source over a fixed list (core's `createStaticSource`, with its `keywords` option): `search` keeps the items whose
 * label (or one of its keywords) holds every word of the query, `bootstrap` gives the whole list. For a list that fits in
 * memory. Library divergence: core matches the whole query as one case-insensitive substring; here each word matches on
 * its own and accents are ignored, so every result core finds is found here too ("set ti" also finds "Settings").
 */
export function createStaticSource<T extends SearchItemBase>(
  items: ReadonlyArray<T>,
  options?: CreateStaticSourceOptions<T>,
): SearchSource<T> {
  const fold = (text: string) =>
    text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  const keywords = options?.keywords;
  const terms = (item: T) =>
    (keywords ? [item.label, ...keywords(item)] : [item.label]).map(fold);
  return {
    search: query => {
      const words = fold(query).split(/\s+/).filter(Boolean);
      if (words.length === 0) {
        return items;
      }
      return items.filter(item => {
        const own = terms(item);
        return (
          own.some(term => words.every(word => term.includes(word))) ||
          words.every(word => own.some(term => term.includes(word)))
        );
      });
    },
    bootstrap: () => items,
  };
}
