// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * useTableSelectionState — row selection state for a Table and its TableSelectionToolbar (core's
 * useTableSelectionState: the same config and result shapes).
 * @input `{data, idKey, selectedKeys, setSelectedKeys, getIsItemSelectable?, getIsItemEnabled?}` — the rows on view
 *   (the filtered ones: select-all works on them), how a row is identified (a property name or a function), the
 *   caller's selected-key Set and its setter; library addition `mode` ('multiple' default, or 'single': a press selects)
 * @output `{selectionConfig, selectionState}`: `selectionConfig` is what the Table's `selection` prop takes
 *   (getIsItemSelected, onSelectItem, onSelectAll, getIsAllSelected, getIsIndeterminate, getIsItemSelectable,
 *   getIsItemEnabled, mode); `selectionState` what TableSelectionToolbar takes (selectedKeys, selectedCount,
 *   hasSelection, clearSelection — keys as an array here, since the generated contract has no Set kind)
 * @position beside a Table in data mode: `<Table selection={selectionConfig} …/>` and
 *   `<TableSelectionToolbar selection={selectionState} …/>`. Select-all toggles the rows that are selectable and
 *   enabled; a disabled row that was selected stays selected (core's frozen keys). Rows are identified by `idKey`, so a
 *   selection follows its row through a sort or a filter.
 */
import React from 'react';
import type {TableRowData, TableSelection} from './internal/types';
import type {TableSelectionState} from './TableSelectionToolbar.contract';

export interface UseTableSelectionStateConfig<
  T extends TableRowData = TableRowData,
> {
  /** The rows currently on view (the filtered ones), which select-all works on. */
  readonly data: ReadonlyArray<T>;
  /** How a row is identified: a property name, or a function. */
  readonly idKey: (keyof T & string) | ((item: T) => string);
  /** Whether a row offers selection (no checkbox otherwise; left out of select-all). Default every row. */
  readonly getIsItemSelectable?: (item: T) => boolean;
  /** Whether a row's checkbox is interactive; a disabled row keeps its state through select-all. Default every row. */
  readonly getIsItemEnabled?: (item: T) => boolean;
  /** The selected keys (controlled). */
  readonly selectedKeys: ReadonlySet<string>;
  /** The setter for `selectedKeys`. */
  readonly setSelectedKeys: (
    next:
      | ReadonlySet<string>
      | ((previous: ReadonlySet<string>) => ReadonlySet<string>),
  ) => void;
  /** Library addition: 'multiple' (default; a checkbox column) or 'single' (a press selects). */
  readonly mode?: 'single' | 'multiple';
}

export interface UseTableSelectionStateResult {
  /** The Table's `selection` prop. */
  readonly selectionConfig: TableSelection;
  /** What TableSelectionToolbar (and any selection-aware control) takes. */
  readonly selectionState: TableSelectionState;
}

const stableTrue = (): boolean => true;

export function useTableSelectionState<T extends TableRowData = TableRowData>(
  config: UseTableSelectionStateConfig<T>,
): UseTableSelectionStateResult {
  const {
    data,
    idKey,
    getIsItemSelectable = stableTrue,
    getIsItemEnabled = stableTrue,
    selectedKeys,
    setSelectedKeys,
    mode = 'multiple',
  } = config;
  const getId = React.useCallback(
    (item: T): string =>
      typeof idKey === 'function' ? idKey(item) : String(item[idKey]),
    [idKey],
  );
  const isActionable = React.useCallback(
    (item: T) => getIsItemSelectable(item) && getIsItemEnabled(item),
    [getIsItemSelectable, getIsItemEnabled],
  );
  // The keys select-all may change (selectable and enabled rows on view), and the selected keys it must keep.
  const actionableIds = React.useMemo(
    () => new Set(data.filter(isActionable).map(getId)),
    [data, isActionable, getId],
  );
  const frozenIds = React.useMemo(() => {
    const frozen = new Set<string>();
    for (const id of selectedKeys) {
      if (!actionableIds.has(id)) {
        frozen.add(id);
      }
    }
    return frozen;
  }, [selectedKeys, actionableIds]);
  const allIds = React.useMemo(
    () => new Set([...frozenIds, ...actionableIds]),
    [frozenIds, actionableIds],
  );
  const getIsAllSelected = React.useCallback(
    () =>
      actionableIds.size > 0 &&
      [...actionableIds].every(id => selectedKeys.has(id)),
    [actionableIds, selectedKeys],
  );
  const getIsIndeterminate = React.useCallback(() => {
    const count = [...actionableIds].filter(id => selectedKeys.has(id)).length;
    return count > 0 && count < actionableIds.size;
  }, [actionableIds, selectedKeys]);
  const onSelectAll = React.useCallback(
    ({isAllSelected}: {isAllSelected: boolean}) =>
      setSelectedKeys(isAllSelected ? allIds : frozenIds),
    [setSelectedKeys, allIds, frozenIds],
  );
  const onSelectItem = React.useCallback(
    ({item, isSelected}: {item: TableRowData; isSelected: boolean}) => {
      const id = getId(item as T);
      setSelectedKeys(previous => {
        if (mode === 'single') {
          return isSelected
            ? new Set([id])
            : previous.has(id)
              ? new Set<string>()
              : previous;
        }
        if (previous.has(id) === isSelected) {
          return previous;
        }
        const next = new Set(previous);
        if (isSelected) {
          next.add(id);
        } else {
          next.delete(id);
        }
        return next;
      });
    },
    [getId, setSelectedKeys, mode],
  );
  const getIsItemSelected = React.useCallback(
    (item: TableRowData) => selectedKeys.has(getId(item as T)),
    [selectedKeys, getId],
  );
  const selectable = React.useCallback(
    (item: TableRowData) => getIsItemSelectable(item as T),
    [getIsItemSelectable],
  );
  const enabled = React.useCallback(
    (item: TableRowData) => getIsItemEnabled(item as T),
    [getIsItemEnabled],
  );
  const clearSelection = React.useCallback(
    () => setSelectedKeys(new Set<string>()),
    [setSelectedKeys],
  );
  const selectionConfig = React.useMemo<TableSelection>(
    () => ({
      getIsItemSelected,
      onSelectItem,
      onSelectAll,
      getIsAllSelected,
      getIsIndeterminate,
      getIsItemSelectable: selectable,
      getIsItemEnabled: enabled,
      mode,
    }),
    [
      getIsItemSelected,
      onSelectItem,
      onSelectAll,
      getIsAllSelected,
      getIsIndeterminate,
      selectable,
      enabled,
      mode,
    ],
  );
  const selectionState = React.useMemo<TableSelectionState>(
    () => ({
      selectedKeys: [...selectedKeys],
      selectedCount: selectedKeys.size,
      hasSelection: selectedKeys.size > 0,
      clearSelection,
    }),
    [selectedKeys, clearSelection],
  );
  return React.useMemo(
    () => ({selectionConfig, selectionState}),
    [selectionConfig, selectionState],
  );
}
