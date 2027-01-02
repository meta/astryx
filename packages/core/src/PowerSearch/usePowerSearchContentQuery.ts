// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file usePowerSearchContentQuery.ts
 * @input Uses React state, refs and Effects; the sheet's search source and
 *   config, the open state, the active sheet's announce, the step ref and the
 *   spoken result-count message
 * @output Exports usePowerSearchContentQuery, which owns the Add filter
 *   content search: its typed text, its answer, and the search source's
 *   waiting query; plus listedContentRows and MAX_BROWSE_MENU_ITEMS
 * @position Private hook of PowerSearchBottomSheet; not exported from the
 *   package
 */

import {useCallback, useEffect, useLayoutEffect, useRef, useState} from 'react';
import {
  isSameConfigContent,
  type SheetSuggestionSource,
} from './powerSearchSheetUtils';
import type {PowerSearchItem} from './types';
import type {InternalConfig} from './useInternalConfig';

/** The content search's latest list for a query, and whether it waits. */
export interface ContentAnswer {
  readonly query: string;
  readonly items: PowerSearchItem[];
  readonly isPending: boolean;
}

// Empty-query browsing keeps the popover presentation's safety ceiling.
export const MAX_BROWSE_MENU_ITEMS = 1000;

/**
 * The rows Add filter lists for a content-search answer. A controlled config
 * update can drop a field or an operator a stored row names; that row no
 * longer lists.
 */
export function listedContentRows(
  items: ReadonlyArray<PowerSearchItem>,
  config: InternalConfig,
): PowerSearchItem[] {
  return items
    .filter(({auxiliaryData: aux}) =>
      aux?.operatorKey == null
        ? config.getField(aux?.fieldKey ?? '') != null
        : config.getOperator(aux.fieldKey, aux.operatorKey) != null,
    )
    .slice(0, MAX_BROWSE_MENU_ITEMS);
}

export interface PowerSearchContentQueryOptions {
  suggestionSource: SheetSuggestionSource;
  config: InternalConfig;
  isOpen: boolean;
  /** Speaks a message in the active sheet's dialog. */
  announce: (message: string) => void;
  /** The flow's current step; the result count is spoken only on Add filter. */
  stepRef: {readonly current: string | null};
  /** The spoken count of the rows a settled query lists. */
  resultCountMessage: (count: number) => string;
}

export interface PowerSearchContentQuery {
  contentQuery: string;
  contentAnswer: ContentAnswer | null;
  changeContentQuery: (query: string) => void;
  endContentQuery: () => void;
  /** Empties the typed text and the answer, as an open starts fresh. */
  resetContentQuery: () => void;
}

export function usePowerSearchContentQuery({
  suggestionSource,
  config,
  isOpen,
  announce,
  stepRef,
  resultCountMessage,
}: PowerSearchContentQueryOptions): PowerSearchContentQuery {
  const [contentQuery, setContentQuery] = useState('');
  // The content search's answer for the typed query: the rows the flow holds
  // show at once, and a search source's rows join below them when it answers.
  // A newer query, a pick, or the flow closing ends the query; a later answer
  // for it is dropped.
  const [contentAnswer, setContentAnswer] = useState<ContentAnswer | null>(
    null,
  );
  const contentRequestRef = useRef(0);
  // The source of the query still waiting. A newer query, a changed config
  // or a close cancels it.
  const contentSourceRef = useRef<SheetSuggestionSource | null>(null);
  // The text the content search holds, which a changed config searches again.
  const typedContentQueryRef = useRef('');
  const endContentQuery = useCallback(() => {
    contentRequestRef.current += 1;
    contentSourceRef.current?.cancel();
    contentSourceRef.current = null;
  }, []);
  const searchContent = useCallback(
    (query: string) => {
      endContentQuery();
      const request = contentRequestRef.current;
      if (query.trim() === '') {
        setContentAnswer(null);
        return;
      }
      const isCurrent = () => contentRequestRef.current === request;
      let shown: PowerSearchItem[] = [];
      const results = suggestionSource.search(query, {
        update: items => {
          if (isCurrent() && items.length > 0) {
            shown = items;
            setContentAnswer({query, items, isPending: true});
          }
        },
      });
      if (Array.isArray(results)) {
        setContentAnswer({query, items: results, isPending: false});
        return;
      }
      contentSourceRef.current = suggestionSource;
      setContentAnswer({query, items: shown, isPending: true});
      const settle = (items: PowerSearchItem[]) => {
        if (!isCurrent()) {
          return;
        }
        contentSourceRef.current = null;
        setContentAnswer({query, items, isPending: false});
        // The count of the rows the list shows is spoken once, at settle, and
        // only while Add filter is the open step. A query that settles with
        // nothing shows the empty state, which speaks for itself.
        const count = listedContentRows(items, config).length;
        if (count > 0 && stepRef.current === 'fields') {
          announce(resultCountMessage(count));
        }
      };
      void results.then(settle, () => settle(shown));
    },
    [
      announce,
      config,
      endContentQuery,
      resultCountMessage,
      stepRef,
      suggestionSource,
    ],
  );
  // Synchronizes the content search with a replaced search source. A config
  // whose content changed lists other rows, so the query on hand ends before
  // paint, and none of its answer lands; the new source then answers the same
  // text. A rebuilt config that lists the same rows leaves the query as it is.
  const askedRef = useRef({source: suggestionSource, config});
  // Effect: synchronizes the content search with the caller's search source. Not a callback, ref callback or CSS because the source arrives as a prop, and the query on hand must end before the paint that shows the new source's rows.
  useLayoutEffect(() => {
    const asked = askedRef.current;
    if (asked.source === suggestionSource) {
      return;
    }
    askedRef.current = {source: suggestionSource, config};
    if (
      asked.config !== config &&
      isSameConfigContent(asked.config.config, config.config)
    ) {
      return;
    }
    const query = typedContentQueryRef.current;
    if (contentSourceRef.current == null && query.trim() === '') {
      return;
    }
    endContentQuery();
    const request = contentRequestRef.current;
    void Promise.resolve().then(() => {
      if (contentRequestRef.current === request) {
        searchContent(query);
      }
    });
  }, [config, endContentQuery, searchContent, suggestionSource]);
  // Synchronizes the content search's source with the flow: a flow that
  // closes for any reason, the field turning disabled included, or unmounts,
  // ends the query, so a source still working is cancelled.
  // Effect: synchronizes the search source's waiting query with the open flow. Not a callback, ref callback or CSS because a close can come from a prop (the field turning disabled) or an unmount, which no handler sees.
  useEffect(() => {
    if (!isOpen) {
      return undefined;
    }
    return () => {
      typedContentQueryRef.current = '';
      endContentQuery();
    };
  }, [endContentQuery, isOpen]);
  const changeContentQuery = useCallback(
    (query: string) => {
      typedContentQueryRef.current = query;
      setContentQuery(query);
      searchContent(query);
    },
    [searchContent],
  );

  const resetContentQuery = useCallback(() => {
    setContentQuery('');
    setContentAnswer(null);
  }, []);
  return {
    contentQuery,
    contentAnswer,
    changeContentQuery,
    endContentQuery,
    resetContentQuery,
  };
}
