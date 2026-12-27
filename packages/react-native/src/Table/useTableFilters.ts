// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * useTableFilters — local column filters for a Table (core useTableFiltering / useTableFilterState, as one hook).
 * @input the rows and a map of column key → predicate maker: `(value) => (row) => boolean`; `defaultFilters`
 * @output `{rows, filters, onFilterChange, clear, clearAll, activeCount, isActive}`: the rows every active filter keeps,
 *   and the per-column state a column's `filter` affordance reads (`isActive`) and its editor sets. `filters`,
 *   `onFilterChange(key, value | null)` and `clearAll` are core's useTableFilterState names.
 * @position beside a Table; the editor UI (a text field, a category list, a number field) is the caller's, opened from
 *   the column's funnel (`TableColumn.filter.content`) or wherever it likes. A value of `undefined` means no filter.
 */
import React from 'react';
import type {TableRowData} from './internal/types';

/** Makes the predicate a filter value selects rows with; `undefined` keeps every row. */
export type TableFilterPredicate<T extends TableRowData, V> = (
  value: V,
) => (row: T, index: number) => boolean;

export type TableFilterDefinitions<T extends TableRowData> = Readonly<
  Record<string, TableFilterPredicate<T, never>>
>;

type ValueOf<D, K extends keyof D> =
  D[K] extends TableFilterPredicate<never, infer V> ? V : never;

export interface UseTableFiltersResult<
  T extends TableRowData,
  D extends TableFilterDefinitions<T>,
> {
  /** The rows every active filter keeps, in the given order. */
  readonly rows: ReadonlyArray<T>;
  /** Each column's filter value; absent when it does not filter (core's `filters`). */
  readonly filters: Readonly<Partial<{[K in keyof D]: ValueOf<D, K>}>>;
  /** Sets a column's filter; `null` (or `undefined`) clears it (core's `onFilterChange`). */
  readonly onFilterChange: <K extends keyof D & string>(
    key: K,
    value: ValueOf<D, K> | null | undefined,
  ) => void;
  readonly clear: (key: keyof D & string) => void;
  readonly clearAll: () => void;
  readonly isActive: (key: keyof D & string) => boolean;
  readonly activeCount: number;
}

export function useTableFilters<
  T extends TableRowData,
  D extends TableFilterDefinitions<T>,
>(
  rows: ReadonlyArray<T>,
  definitions: D,
  options: {
    readonly defaultFilters?: Readonly<
      Partial<{[K in keyof D]: ValueOf<D, K>}>
    >;
  } = {},
): UseTableFiltersResult<T, D> {
  type Values = Readonly<Partial<{[K in keyof D]: ValueOf<D, K>}>>;
  const [values, setValues] = React.useState<Values>(
    options.defaultFilters ?? ({} as Values),
  );
  const onFilterChange = React.useCallback(
    <K extends keyof D & string>(
      key: K,
      value: ValueOf<D, K> | null | undefined,
    ) => {
      setValues(current => {
        if (value === undefined || value === null) {
          if (!(key in current)) {
            return current;
          }
          const rest = {...current} as Record<string, unknown>;
          delete rest[key];
          return rest as typeof current;
        }
        return {...current, [key]: value};
      });
    },
    [],
  );
  const clear = React.useCallback(
    (key: keyof D & string) => onFilterChange(key, null),
    [onFilterChange],
  );
  const clearAll = React.useCallback(() => setValues({} as Values), []);
  const filtered = React.useMemo(() => {
    const active = Object.entries(values).filter(
      ([, value]) => value !== undefined,
    );
    if (active.length === 0) {
      return rows;
    }
    const predicates = active.map(([key, value]) =>
      (definitions[key] as TableFilterPredicate<T, unknown>)(value),
    );
    return rows.filter((row, index) =>
      predicates.every(keep => keep(row, index)),
    );
  }, [rows, values, definitions]);
  const activeCount = Object.values(values).filter(
    value => value !== undefined,
  ).length;
  const isActive = React.useCallback(
    (key: keyof D & string) => values[key] !== undefined,
    [values],
  );
  return React.useMemo(
    () => ({
      rows: filtered,
      filters: values,
      onFilterChange,
      clear,
      clearAll,
      isActive,
      activeCount,
    }),
    [filtered, values, onFilterChange, clear, clearAll, isActive, activeCount],
  );
}
