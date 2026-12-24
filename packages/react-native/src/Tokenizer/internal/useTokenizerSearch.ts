// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/Tokenizer/internal/useTokenizerSearch.ts
 * @input The search source, the query, focus, debounce, minimum query length, the bootstrap-on-focus flag
 * @output The rows the menu shows for the current query (or the bootstrap entries), and whether a search answered
 * @position Tokenizer's search engine (core BaseTypeahead's behaviour as its doc states it): below minQueryLength no
 *   search runs; otherwise `search(query, context)` runs after `debounceMs` (at once with 0); `context.update` shows
 *   early matches while the query is current; the returned list is final; an answer for an older query is dropped.
 *   A source may answer synchronously (an array) or with a promise. The request runs in a layout effect, so a source
 *   that answers synchronously settles before the commit that asked is painted (no busy frame, as in core). With
 *   `keepsPrevious` (the touch sheet) a new query keeps the last answer's rows, still naming their query, until its own
 *   answer arrives (core: the rows of the previous search stay listed under the busy row).
 */
import React from 'react';
import {
  isSearchPromise as isPromise,
  type SearchResult,
} from '../../internal/searchSource';
import type {TokenizerItem} from '../Tokenizer.contract';
import type {TokenizerSearchSource} from '../TokenizerSearchSource';

export interface SearchState {
  /** Rows for the current query (or bootstrap entries); null when nothing answered yet. */
  readonly rows: ReadonlyArray<TokenizerItem> | null;
  /** The answer is final (not only a `context.update`). */
  readonly isFinal: boolean;
  /** The query the rows answer ('' for bootstrap entries); a render may still hold the previous query's rows. */
  readonly query?: string;
}

export interface SearchOptions {
  readonly source: TokenizerSearchSource;
  readonly query: string;
  readonly isActive: boolean;
  readonly debounceMs: number;
  readonly minQueryLength: number;
  readonly hasEntriesOnFocus: boolean;
  readonly keepsPrevious?: boolean;
}

const EMPTY: SearchState = {rows: null, isFinal: false};

export function useTokenizerSearch({
  source,
  query,
  isActive,
  debounceMs,
  minQueryLength,
  hasEntriesOnFocus,
  keepsPrevious = false,
}: SearchOptions): SearchState {
  const [state, setState] = React.useState<SearchState>(EMPTY);
  const ticket = React.useRef(0);
  const sourceRef = React.useRef(source);
  sourceRef.current = source;

  React.useLayoutEffect(() => {
    const id = ++ticket.current;
    const current = () => ticket.current === id;
    const settle = (
      answer: SearchResult<TokenizerItem>,
      onRows: (rows: ReadonlyArray<TokenizerItem>) => void,
    ) => {
      if (isPromise(answer)) {
        answer.then(
          rows => current() && onRows(rows),
          () => current() && onRows([]),
        );
      } else {
        onRows(answer);
      }
    };
    if (!isActive) {
      setState(EMPTY);
      return undefined;
    }
    setState(previous =>
      keepsPrevious && previous.rows !== null
        ? {...previous, isFinal: false}
        : EMPTY,
    );
    if (query.length === 0) {
      const bootstrap = sourceRef.current.bootstrap;
      if (hasEntriesOnFocus && bootstrap) {
        settle(bootstrap.call(sourceRef.current), rows =>
          setState({rows, isFinal: true, query}),
        );
      }
      return undefined;
    }
    if (query.length < minQueryLength) {
      return undefined;
    }
    const run = () => {
      const context = {
        update: (rows: ReadonlyArray<TokenizerItem>) =>
          current() && setState({rows, isFinal: false, query}),
      };
      settle(sourceRef.current.search(query, context), rows =>
        setState({rows, isFinal: true, query}),
      );
    };
    if (debounceMs <= 0) {
      run();
      return undefined;
    }
    const timer = setTimeout(run, debounceMs);
    return () => clearTimeout(timer);
  }, [
    query,
    isActive,
    debounceMs,
    minQueryLength,
    hasEntriesOnFocus,
    keepsPrevious,
  ]);

  return state;
}
