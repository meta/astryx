// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file useTableSelection.tsx
 * @input React, types, CheckboxInput, theme tokens
 * @output Exports useTableSelection hook and UseTableSelectionConfig type
 * @position Selection plugin; consumed by Table via plugins prop
 *
 * ## Architecture (v2 — transformColumns + ref-based row styling)
 *
 * Selection checkboxes are implemented as a synthetic column prepended via
 * `transformColumns`. The checkbox column flows through the normal cell
 * component pipeline, so it automatically respects component overrides
 * (components prop on BaseTable).
 *
 * Selection state is managed via an external store (SelectionStore) for
 * fine-grained row subscriptions. Each row's checkbox subscribes
 * independently — when selection changes, only that row's checkbox
 * re-renders, not the entire table body.
 *
 * Row-level state (aria-selected, the theme state) uses imperative DOM
 * updates via a ref callback on each <tr>. The ref subscribes to the
 * store and applies/removes it when selection changes — no extra
 * DOM elements and no central element tracking. The same callback
 * publishes the row's selection to Table (`rowPaint`), which paints the
 * wash. Each subscription self-cleans when the row disconnects.
 *
 * Because the background is an inline style, it outranks anything
 * userland can layer on with StyleX. `hasRowHighlight: false` is the
 * supported way to reclaim the row background; `aria-selected` is
 * unaffected by it. A selected row also carries the `table-row` `selected`
 * theme state (`data-selected="selected"`), whatever `hasRowHighlight` is.
 * A theme styles the row there. To recolor the wash, a theme sets
 * `--color-accent-muted`, which the inline background reads.
 *
 * SYNC: When modified, update these files to stay in sync:
 * - /packages/core/src/Table/useTableSelection.doc.mjs (config prop table)
 * - /packages/core/src/Table/Table.doc.mjs (selection documentation)
 * - /packages/core/src/Table/index.ts (exports)
 */

import {
  use,
  useCallback,
  useEffect,
  useRef,
  useMemo,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import * as stylex from '@stylexjs/stylex';
import {CheckboxInput} from '../../../CheckboxInput';
import {mergeRefs} from '../../../utils/mergeRefs';
import type {
  TablePlugin,
  TableColumn,
  BodyRowRenderProps,
  TableRowContext,
} from '../../types';
import {pixel} from '../../columnUtils';
import {
  registerEnglishFallback,
  useComponentTranslator,
} from '../../../i18n/useComponentTranslator';
import english from '../../../i18n/generated-english/Table/plugins/selection/useTableSelection.generated';
import {createSharedContext} from '../../../utils/sharedContext';
import {themeDataAttributes} from '../../../utils/themeProps';

registerEnglishFallback(english);
import {registerFixedHeightColumn} from '../../tableColumnAdmission';
import {publishRowState} from '../../rowPaint';
import {registerCountIndependentPlugin} from '../../tableRowContextUsage';

// =============================================================================
// Config Type
// =============================================================================

export interface UseTableSelectionConfig<T extends Record<string, unknown>> {
  /** Is this item currently selected? */
  getIsItemSelected: (item: T) => boolean;
  /** Called when a row checkbox is toggled. isSelected = new desired state. */
  onSelectItem: (event: {item: T; isSelected: boolean}) => void;
  /** Called when select-all checkbox is toggled. */
  onSelectAll: (event: {isAllSelected: boolean}) => void;
  /** Are all selectable items currently selected? */
  getIsAllSelected: () => boolean;
  /** Is the selection partial (some but not all)? Shows indeterminate checkbox. */
  getIsIndeterminate?: () => boolean;
  /** Should this row show a checkbox? Non-selectable rows render nothing. @default () => true */
  getIsItemSelectable?: (item: T) => boolean;
  /** Is this row's checkbox interactive? Disabled rows show disabled checkbox. @default () => true */
  getIsItemEnabled?: (item: T) => boolean;
  /**
   * Derive a human-readable identity for a row, used in the row checkbox's
   * hidden label as `Select ${getRowLabel(item)}`. Without it, every row
   * checkbox announces an undifferentiated "Select row" to screen readers.
   * With `getRowLabel: item => item.name`, checkbox accessible names become
   * "Select Alice", "Select Bob", and so on.
   *
   * @example
   * ```
   * getRowLabel: item => item.name
   * ```
   */
  getRowLabel?: (item: T) => string;
  /**
   * Paint checked rows with the accent wash. Set false when the surrounding
   * UI already uses row background to mean something else — a row that is
   * open in a detail panel, for instance. The wash is an inline style, so
   * it cannot be overridden from userland; this flag is the way off it.
   *
   * Only the background is dropped. `aria-selected` is still set on checked
   * rows either way, so the selection stays legible to screen readers.
   *
   * @default true
   * @example
   * ```
   * useTableSelection({...config, hasRowHighlight: false})
   * ```
   */
  hasRowHighlight?: boolean;
}

// =============================================================================
// Selection Store (external store for fine-grained row subscriptions)
// =============================================================================

/**
 * Lightweight external store that lets each row subscribe to selection
 * changes independently. Row styling is handled by per-row ref callbacks
 * that subscribe to this store — the store itself holds no DOM references.
 */
interface SelectionStore<T extends Record<string, unknown>> {
  subscribe: (listener: () => void) => () => void;
  notify: () => void;
  getConfig: () => UseTableSelectionConfig<T>;
}

function createSelectionStore<T extends Record<string, unknown>>(
  configRef: React.RefObject<UseTableSelectionConfig<T>>,
): SelectionStore<T> {
  const listeners = new Set<() => void>();

  return {
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    notify() {
      for (const listener of listeners) {
        listener();
      }
    },
    getConfig() {
      return configRef.current;
    },
  };
}

/** The `table-row` target's theme state attribute for a selected row. */
const SELECTED_STATE = themeDataAttributes({selected: 'selected'});

/** Rows allow multiple selection, which an active accessibility module exposes. */
const SELECTION_ACCESSIBILITY = Object.freeze({multiselectable: true});

/**
 * Apply or remove selection styling on a <tr> element.
 *
 * `aria-selected` tracks selection on its own: it is the semantic half of
 * the state and stays correct whether or not the row is painted. The
 * `table-row` target's `selected` theme state follows it, so a theme can
 * style a selected row.
 */
function applyRowSelectionStyle(
  el: HTMLTableRowElement,
  isSelected: boolean,
  hasRowHighlight: boolean,
  isUnselectedExposed: boolean,
): void {
  if (isSelected || isUnselectedExposed) {
    el.setAttribute('aria-selected', String(isSelected));
  } else {
    el.removeAttribute('aria-selected');
  }
  for (const [name, value] of Object.entries(SELECTED_STATE)) {
    if (isSelected) {
      el.setAttribute(name, value ?? '');
    } else {
      el.removeAttribute(name);
    }
  }
  // Published on every pass, not just when selected: the flag can flip while
  // a row is already selected, and the wash has to come back off. Table
  // paints the wash from this state, on the row and its pinned cells.
  publishRowState(el, 'selection', {
    selected: isSelected,
    highlight: hasRowHighlight,
  });
}

// =============================================================================
// Selection Context
// =============================================================================

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const SelectionStoreContext = createSharedContext<SelectionStore<any> | null>(
  'SelectionStoreContext',
  1,
  null,
);
SelectionStoreContext.displayName = 'SelectionStoreContext';

// =============================================================================
// Hooks for subscribing to selection state
// =============================================================================

function useIsItemSelected<T extends Record<string, unknown>>(
  store: SelectionStore<T>,
  item: T,
): boolean {
  const getSnapshot = useCallback(
    () => store.getConfig().getIsItemSelected(item),
    [store, item],
  );

  return useSyncExternalStore(store.subscribe, getSnapshot, getSnapshot);
}

// =============================================================================
// Checkbox Components
// =============================================================================

function SelectAllCheckbox() {
  const store = use(SelectionStoreContext);
  if (!store) {
    return null;
  }

  return <SelectAllCheckboxInner store={store} />;
}

/**
 * Encode select-all state as a number for useSyncExternalStore.
 * Avoids string encoding + splitting — the snapshot is a cheap numeric
 * comparison. Values: 0 = none, 1 = indeterminate, 2 = all selected.
 */
const SELECT_NONE = 0;
const SELECT_INDETERMINATE = 1;
const SELECT_ALL = 2;

/**
 * Inner component that subscribes to all-selected/indeterminate state.
 * Separated so the useCallback/useSyncExternalStore hooks are not
 * called conditionally (after the null guard).
 */
function SelectAllCheckboxInner<T extends Record<string, unknown>>({
  store,
}: {
  store: SelectionStore<T>;
}) {
  const t = useComponentTranslator();
  const getSnapshot = useCallback(() => {
    const config = store.getConfig();
    const allSelected = config.getIsAllSelected();
    if (allSelected) {
      return SELECT_ALL;
    }
    const indeterminate = config.getIsIndeterminate?.() ?? false;
    return indeterminate ? SELECT_INDETERMINATE : SELECT_NONE;
  }, [store]);

  const state = useSyncExternalStore(store.subscribe, getSnapshot, getSnapshot);
  const allSelected = state === SELECT_ALL;
  const indeterminate = state === SELECT_INDETERMINATE;

  return (
    <CheckboxInput
      label={t('@astryx.table.selection.selectAllRows')}
      isLabelHidden
      value={allSelected ? true : indeterminate ? 'indeterminate' : false}
      onChange={() =>
        store.getConfig().onSelectAll({isAllSelected: !allSelected})
      }
      size="sm"
    />
  );
}

/**
 * Row checkbox component — used as renderCell for the synthetic selection column.
 * Subscribes to this item's selection state independently.
 */
function SelectionCellContent<T extends Record<string, unknown>>({
  item,
}: {
  item: T;
}) {
  const store = use(SelectionStoreContext);
  if (!store) {
    return null;
  }

  return <SelectionCellContentInner store={store} item={item} />;
}

function SelectionCellContentInner<T extends Record<string, unknown>>({
  store,
  item,
}: {
  store: SelectionStore<T>;
  item: T;
}) {
  const t = useComponentTranslator();
  const config = store.getConfig();
  const isSelected = useIsItemSelected(store, item);
  const selectable = config.getIsItemSelectable?.(item) ?? true;
  const enabled = config.getIsItemEnabled?.(item) ?? true;
  const rowLabel = config.getRowLabel?.(item);

  if (!selectable) {
    return null;
  }

  return (
    <CheckboxInput
      label={
        rowLabel != null
          ? t('@astryx.table.selection.selectRowNamed', {label: rowLabel})
          : t('@astryx.table.selection.selectRow')
      }
      isLabelHidden
      value={isSelected}
      onChange={() =>
        store.getConfig().onSelectItem({item, isSelected: !isSelected})
      }
      isDisabled={!enabled}
      size="sm"
    />
  );
}

// =============================================================================
// Styles
// =============================================================================

const selectionColumnStyles = stylex.create({
  center: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
});

/** Selection column key — prefixed to avoid collisions with user columns. */
const SELECTION_COLUMN_KEY = '__xds_selection';

/** Fixed width for the selection column. Content is centered with no horizontal padding. */
const SELECTION_COLUMN_WIDTH = pixel(36);

// =============================================================================
// Hook
// =============================================================================

export function useTableSelection<T extends Record<string, unknown>>(
  config: UseTableSelectionConfig<T>,
): TablePlugin<T> {
  const configRef = useRef(config);
  // Written during render on purpose, an accepted exception to the ref rule.
  // Row cells read it while they render, so a row added with a new lock or
  // label renders from the current config.
  configRef.current = config;

  const storeRef = useRef<SelectionStore<T> | null>(null);
  if (storeRef.current == null) {
    storeRef.current = createSelectionStore(configRef);
  }
  const store = storeRef.current;

  // Notify subscribers on every render — useSyncExternalStore will only
  // re-render components whose snapshot actually changed. Row ref
  // subscribers apply imperative styling independently.
  useEffect(() => {
    store.notify();
  });

  // Synthetic selection column — uses renderCell with a subscribing
  // component so each row's checkbox re-renders independently.
  const selectionColumn = useMemo(
    (): TableColumn<T> => ({
      key: SELECTION_COLUMN_KEY,
      header: (
        <div {...stylex.props(selectionColumnStyles.center)}>
          <SelectAllCheckbox />
        </div>
      ),
      width: SELECTION_COLUMN_WIDTH,
      resizable: false,
      renderCell: (item: T) => (
        <div {...stylex.props(selectionColumnStyles.center)}>
          <SelectionCellContent item={item} />
        </div>
      ),
    }),
    [],
  );

  const plugin = useMemo(
    (): TablePlugin<T> => ({
      rowModel: 'flat',
      accessibility: SELECTION_ACCESSIBILITY,
      transformTableContext(children: ReactNode) {
        return (
          <SelectionStoreContext value={store}>
            {children}
          </SelectionStoreContext>
        );
      },

      transformColumns(columns: TableColumn<T>[]) {
        registerFixedHeightColumn(selectionColumn);
        return [selectionColumn, ...columns];
      },

      transformBodyRow(
        props: BodyRowRenderProps,
        item: T,
        _index: number,
        context?: TableRowContext,
      ) {
        // An active accessibility module exposes unselected rows as such.
        const isModuleActive =
          (context?.render.accessibility ?? 'default') !== 'default';
        // Attach a ref to the <tr> that subscribes to the store for
        // imperative row styling. Each row manages its own subscription
        // and self-cleans when disconnected — no central element tracking.
        const selectionRef: React.RefCallback<HTMLTableRowElement> = el => {
          if (!el) {
            return;
          }
          const applyStyle = () => {
            const config = store.getConfig();
            applyRowSelectionStyle(
              el,
              config.getIsItemSelected(item),
              config.hasRowHighlight ?? true,
              isModuleActive && (config.getIsItemSelectable?.(item) ?? true),
            );
          };
          applyStyle();
          const unsub = store.subscribe(() => {
            if (!el.isConnected) {
              unsub();
              publishRowState(el, 'selection', null);
              return;
            }
            applyStyle();
          });
          return () => {
            unsub();
            publishRowState(el, 'selection', null);
          };
        };

        return {
          ...props,
          ref: props.ref ? mergeRefs(props.ref, selectionRef) : selectionRef,
        };
      },
    }),
    [store, selectionColumn],
  );
  return registerCountIndependentPlugin(plugin);
}
