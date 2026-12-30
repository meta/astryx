// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file usePowerSearchSource.ts
 * @input InternalConfig
 * @output SearchSource for field typeahead in the main tokenizer, with the
 *   value-only matches of opted-in operators
 * @position Hook; consumed by PowerSearch
 *
 * SYNC: When modified, update:
 * - /packages/core/src/PowerSearch/index.ts
 */

import {useMemo} from 'react';
import type {SearchContext, SearchSource} from '../Typeahead/types';
import {groupItems} from '../utils';
import {resolveOperatorLabel} from './resolveOperatorLabel';
import type {InternalConfig} from './useInternalConfig';
import type {PowerSearchItem, PowerSearchOperator, FilterValue} from './types';
import {useComponentTranslator} from '../i18n/useComponentTranslator';
import {
  getLoadedValueOnlyMatches,
  hasValueOnlyOptIn,
  loadValueOnlyMatches,
  startValueOnlyMatchesLoad,
  type ValueOnlyMatchModule,
  type ValueOnlyPending,
} from './valueOnlyMatchLoader';

/** How the source answers a value-only query. */
export interface ValueOnlyOptions {
  /** The rows a source adds per operator, as its value editor bounds them. */
  readonly maxSourceItems: number;
  /**
   * `popover` (the default) starts loading the value-only module from
   * `bootstrap`, the typeahead's focus. In the `sheet`, `bootstrap` is read
   * during render, so the sheet's opening handler starts the load instead.
   */
  readonly presentation?: 'popover' | 'sheet';
}

/**
 * @param maxTypedResults Cap applied to ranked results for a non-empty query.
 *   The source never truncates empty-query browsing; PowerSearch's view applies
 *   a separate 1,000-row safety ceiling. Value-only matches do not count
 *   toward it.
 * @param valueOnly Lists the value-only matches of opted-in operators after
 *   the other rows. Without it the source lists none.
 */
export function usePowerSearchSource(
  config: InternalConfig,
  maxTypedResults: number,
  valueOnly?: ValueOnlyOptions,
): SearchSource<PowerSearchItem> {
  const t = useComponentTranslator();
  const maxSourceItems = valueOnly?.maxSourceItems;
  const loadsOnBootstrap = valueOnly?.presentation !== 'sheet';
  return useMemo(() => {
    // The query still waiting on the module or on its sources, if any. A
    // newer query, a pick, or the list closing cancels it.
    const pending: ValueOnlyPending = {query: null, loading: null};
    const hasOptIn = hasValueOnlyOptIn(config);
    const allItems = buildFieldItems(config);
    // Resolver stays inline — `t()` memoizes catalog lookups and parsed
    // messages, so calling it per keystroke is already O(1).
    const opLabel = (op: PowerSearchOperator): string =>
      resolveOperatorLabel(op, t);

    return {
      search(
        query: string,
        context?: SearchContext<PowerSearchItem>,
      ): PowerSearchItem[] | Promise<PowerSearchItem[]> {
        const trimmedStart = query.trimStart();
        const lower = trimmedStart.trimEnd().toLowerCase();
        if (lower === '') {
          return allItems;
        }

        const results: PowerSearchItem[] = [];
        const seen = new Set<string>();

        for (const field of config.getVisibleFields()) {
          // Respect typeaheadMinQueryLength
          if (
            field.typeaheadMinQueryLength != null &&
            lower.length < field.typeaheadMinQueryLength
          ) {
            continue;
          }

          // Check if query matches field name or aliases
          const fieldMatches =
            field.label.toLowerCase().includes(lower) ||
            field.typeaheadAliases?.some(alias =>
              alias.toLowerCase().includes(lower),
            );

          if (fieldMatches) {
            // Add the field name entry (opens with defaultOperator)
            const defaultOp = config.getDefaultOperator(field.key);
            const fieldId = field.key;
            if (!seen.has(fieldId)) {
              seen.add(fieldId);
              results.push({
                id: fieldId,
                label: field.label,
                auxiliaryData: {
                  fieldKey: field.key,
                  operatorKey: defaultOp?.key,
                },
              });
            }
          }

          // Check each field+operator combo against the query
          for (const op of field.operators) {
            const combinedLabel = `${field.label} ${opLabel(op)}`.toLowerCase();
            if (combinedLabel.includes(lower)) {
              const id = `${field.key}:${op.key}`;
              if (!seen.has(id)) {
                seen.add(id);
                results.push({
                  id,
                  label: `${field.label} ${opLabel(op)}`,
                  auxiliaryData: {
                    fieldKey: field.key,
                    operatorKey: op.key,
                  },
                });
              }
            }
          }
        }

        // Field+operator+value suggestions for string and enum operators.
        // Matches "title foobar" → Title contains "foobar"
        // and "title contains foobar" → Title contains "foobar"
        // and "genre fiction" → Genre is "Fiction"
        for (const field of config.getVisibleFields()) {
          if (field.isValueMatchAllowed === false) {
            continue;
          }

          const fieldLabel = field.label.toLowerCase();

          // Try "<field> <operator> <value>" first (longer match wins)
          let hasExactOperatorMatch = false;
          for (const op of field.operators) {
            const prefix = `${fieldLabel} ${opLabel(op).toLowerCase()} `;
            if (lower.startsWith(prefix) && lower.length > prefix.length) {
              const rawValue = sliceAfterPrefix(trimmedStart, prefix);
              if (rawValue == null) {
                continue;
              }
              const matches = resolveValueMatches(op, rawValue);
              if (matches.length > 0) {
                hasExactOperatorMatch = true;
              }
              for (const match of matches) {
                const id = `${field.key}:${op.key}:value:${match.displayValue}`;
                if (!seen.has(id)) {
                  seen.add(id);
                  results.push({
                    id,
                    label: `${field.label} ${opLabel(op)} ${match.quoted ? `"${match.displayValue}"` : match.displayValue}`,
                    auxiliaryData: {
                      fieldKey: field.key,
                      operatorKey: op.key,
                      filterValue: match.filterValue,
                    },
                  });
                }
              }
            }
          }

          // Try "<field> <value>" — suggests all matching operators.
          // Skip if an explicit "<field> <operator> <value>" already matched.
          const fieldPrefix = `${fieldLabel} `;
          if (
            !hasExactOperatorMatch &&
            lower.startsWith(fieldPrefix) &&
            lower.length > fieldPrefix.length
          ) {
            // Check the remainder isn't the start of an operator name
            const remainder = lower.slice(fieldPrefix.length);
            const isOperatorPrefix = field.operators.some(op =>
              opLabel(op).toLowerCase().startsWith(remainder),
            );
            if (!isOperatorPrefix) {
              const rawValue = sliceAfterPrefix(trimmedStart, fieldPrefix);
              if (rawValue != null) {
                for (const op of field.operators) {
                  const matches = resolveValueMatches(op, rawValue);
                  for (const match of matches) {
                    const id = `${field.key}:${op.key}:value:${match.displayValue}`;
                    if (!seen.has(id)) {
                      seen.add(id);
                      results.push({
                        id,
                        label: `${field.label} ${opLabel(op)} ${match.quoted ? `"${match.displayValue}"` : match.displayValue}`,
                        auxiliaryData: {
                          fieldKey: field.key,
                          operatorKey: op.key,
                          filterValue: match.filterValue,
                        },
                      });
                    }
                  }
                }
              }
            }
          }
        }

        // If contentSearchFieldKey is set and no field or field+operator
        // exactly matches the query, prepend a content search item
        const contentFieldKey = config.config.contentSearchFieldKey;
        const hasExactMatch = config
          .getVisibleFields()
          .some(
            f =>
              f.label.toLowerCase() === lower ||
              f.operators.some(
                op => `${f.label} ${opLabel(op)}`.toLowerCase() === lower,
              ),
          );
        let hasContentSearchRow = false;
        if (contentFieldKey && !hasExactMatch) {
          const contentField = config.getField(contentFieldKey);
          const contentOp = config.getDefaultOperator(contentFieldKey);
          if (contentField && contentOp) {
            hasContentSearchRow = true;
            results.unshift({
              id: `__content_search__:${query}`,
              label: `"${query}"`,
              auxiliaryData: {
                fieldKey: contentFieldKey,
                operatorKey: contentOp.key,
                filterValue: {type: 'string', value: query},
              },
            });
          }
        }

        const typedRows = results.slice(0, maxTypedResults);
        if (maxSourceItems == null || !hasOptIn) {
          return typedRows;
        }
        const answer = (
          module: ValueOnlyMatchModule,
        ): PowerSearchItem[] | Promise<PowerSearchItem[]> =>
          module.withValueOnlyMatches({
            config,
            query,
            t,
            typedRows,
            hasContentSearchRow,
            maxSourceItems,
            context,
            pending,
          });
        const loaded = getLoadedValueOnlyMatches();
        if (loaded != null) {
          return answer(loaded);
        }
        // The module loads on first intent; a query typed while it loads
        // lists its other rows now and its value-only matches once it lands.
        const token = {};
        pending.loading = token;
        context?.update(typedRows);
        return loadValueOnlyMatches().then(
          async module => {
            if (pending.loading !== token) {
              throw new Error('The value-only query was superseded.');
            }
            pending.loading = null;
            return answer(module);
          },
          () => typedRows,
        );
      },

      bootstrap(): PowerSearchItem[] {
        // Focus is the first intent: the value-only module starts loading.
        if (maxSourceItems != null && hasOptIn && loadsOnBootstrap) {
          startValueOnlyMatchesLoad();
        }
        return allItems;
      },

      cancel() {
        const request = pending.query;
        pending.query = null;
        pending.loading = null;
        request?.cancel();
      },
    };
  }, [config, t, maxTypedResults, maxSourceItems, loadsOnBootstrap]);
}

interface ValueMatch {
  displayValue: string;
  filterValue: FilterValue;
  /** Whether to wrap the display value in quotes (for arbitrary string values). */
  quoted: boolean;
}

/**
 * Given an operator and a raw typed value, returns matching value suggestions.
 * - string/string_list: returns the raw value as-is
 * - enum/enum_list: returns enum items whose labels match the typed value
 */
function resolveValueMatches(
  op: PowerSearchOperator,
  rawValue: string,
): ValueMatch[] {
  const opType = op.value.type;

  if (opType === 'string') {
    return [
      {
        displayValue: rawValue,
        filterValue: {type: 'string', value: rawValue},
        quoted: true,
      },
    ];
  }

  if (opType === 'string_list') {
    return [
      {
        displayValue: rawValue,
        filterValue: {type: 'string_list', value: [rawValue]},
        quoted: true,
      },
    ];
  }

  if (opType === 'enum') {
    const lower = rawValue.toLowerCase();
    return op.value.values
      .filter(item => item.label.toLowerCase().includes(lower))
      .map(item => ({
        displayValue: item.label,
        filterValue: {type: 'enum' as const, value: item.value},
        quoted: false,
      }));
  }

  if (opType === 'enum_list') {
    const lower = rawValue.toLowerCase();
    return op.value.values
      .filter(item => item.label.toLowerCase().includes(lower))
      .map(item => ({
        displayValue: item.label,
        filterValue: {type: 'enum_list' as const, value: [item.value]},
        quoted: false,
      }));
  }

  return [];
}

/**
 * Returns the text after a lowercased prefix, comparing the lowercased slice at
 * each code-point boundary so both case-expanding letters (e.g. Turkish `İ`)
 * and context-sensitive letters (e.g. Greek word-final `Σ`) match identically
 * to `field.label.toLowerCase()`.
 */
function sliceAfterPrefix(input: string, prefix: string): string | null {
  let offset = 0;
  while (offset <= input.length) {
    const folded = input.slice(0, offset).toLowerCase();
    if (folded === prefix) {
      return input.slice(offset);
    }
    if (folded.length > prefix.length || offset === input.length) {
      return null;
    }
    const codePoint = input.codePointAt(offset);
    if (codePoint === undefined) {
      return null;
    }
    offset += codePoint > 0xffff ? 2 : 1;
  }
  return null;
}

function buildFieldItems(config: InternalConfig): PowerSearchItem[] {
  const items: PowerSearchItem[] = [];

  for (const field of config.getVisibleFields()) {
    const defaultOp = config.getDefaultOperator(field.key);
    items.push({
      id: field.key,
      label: field.label,
      auxiliaryData: {
        fieldKey: field.key,
        operatorKey: defaultOp?.key,
        group: field.group,
      },
    });
  }

  return groupItems(items, {ungroupedFirst: true}).flatMap(
    group => group.items,
  );
}
