// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file useTableSortable.tsx
 * @input React, types, Icon, IconButton, the theme's `table-sort-indicator`
 *   icon slot, theme tokens, i18n (useComponentTranslator), the shared
 *   clickable-container click rule (useClickableContainerProxy)
 * @output Exports useTableSortable hook and sort-related types
 * @position Sortable plugin; consumed by Table via plugins prop
 *
 * SYNC: When modified, update these files to stay in sync:
 * - /packages/core/src/Table/Table.doc.mjs (sort documentation)
 * - /packages/core/src/Table/index.ts (exports)
 */

import {useCallback, useId, useRef, useMemo, type ReactNode} from 'react';
import * as stylex from '@stylexjs/stylex';
import {colorVars, focusVars, spacingVars} from '../../../theme/tokens.stylex';
import {Icon} from '../../../Icon';
import {ComponentIcon} from '../../../Icon/ComponentIcon';
import {IconButton} from '../../../IconButton/IconButton';
import {tableHeaderControlStyles} from '../../tableHeaderControl.stylex';
import {resolveContextActions} from '../../tableContextMenu';
import {useClickableContainerProxy} from '../../../hooks/useClickableContainer';
import {
  pickDataAttributes,
  themeDataAttributeName,
} from '../../../utils/themeProps';
import {PRESSABLE_ATTRIBUTE} from '../../../utils/pressFeedback';
import {dataAttrNamespace} from '../../../naming';
import {
  cutTextDirection,
  truncatedTextStyles,
} from '../../../utils/textDirection';
import type {
  TablePlugin,
  HeaderCellRenderProps,
  TableColumn,
  TableContextAction,
  TableSortButtonDataAttributes,
} from '../../types';
import {
  registerEnglishFallback,
  useComponentTranslator,
} from '../../../i18n/useComponentTranslator';
import english from '../../../i18n/generated-english/Table/plugins/sortable/useTableSortable.generated';

registerEnglishFallback(english);

// =============================================================================
// Sort Types
// =============================================================================

/**
 * Sort direction for a single column.
 */
export type TableSortDirection = 'ascending' | 'descending';

/**
 * A single sort entry in the sort state array.
 */
export interface TableSortEntry<TSortKey extends string = string> {
  /** The sort key identifying which column (or derived value) to sort by. */
  sortKey: TSortKey;
  /** The sort direction. */
  direction: TableSortDirection;
}

/**
 * Complete sort state — an ordered array of sort entries.
 * The first entry is the primary sort; subsequent entries are tiebreakers.
 * Empty array = no sort applied.
 *
 * @example
 * ```
 * const sort: TableSortState = [
 *   { sortKey: 'name', direction: 'ascending' },
 *   { sortKey: 'age', direction: 'descending' },
 * ];
 * ```
 */
export type TableSortState<TSortKey extends string = string> =
  TableSortEntry<TSortKey>[];

// =============================================================================
// Hook Config
// =============================================================================

/**
 * Configuration for useTableSortable.
 *
 * Follows Astryx headless plugin conventions: the consumer owns all state
 * and provides callbacks. The plugin never holds internal sort state.
 *
 * @template TSortKey - Union of valid sort key strings
 *
 * @example
 * ```
 * const [sort, setSort] = useState<TableSortState>([
 *   { sortKey: 'name', direction: 'ascending' },
 * ]);
 * const sortPlugin = useTableSortable({ sort, onSortChange: setSort });
 * <Table plugins={{ sort: sortPlugin }} columns={columns} data={data} />
 * ```
 */
export interface UseTableSortableConfig<TSortKey extends string = string> {
  /** Current sort state — ordered array of active sort entries. */
  sort: TableSortState<TSortKey>;

  /**
   * Called when the user changes sort via header click.
   * Receives the complete new sort state array.
   */
  onSortChange: (sort: TableSortState<TSortKey>) => void;

  /**
   * Allow returning to unsorted state.
   * When true, clicking a sorted column cycles: asc → desc → unsorted.
   * When false, clicking cycles: asc → desc → asc.
   *
   * @default true
   */
  allowUnsortedState?: boolean;

  /**
   * Enable multi-sort via modifier key (Shift+click).
   * When true, Shift+click adds/toggles a column as a secondary sort.
   * Regular click still replaces the entire sort state (single-sort behavior).
   *
   * @default false
   */
  isMultiSortEnabled?: boolean;
}

// =============================================================================
// Styles
// =============================================================================

const sortStyles = stylex.create({
  cell: {
    // The label cuts its own text before the Sort button, so the cell need
    // not clip. Button's touch band then reaches past the cell's edges.
    overflow: 'visible',
  },
  // A click on the label presses the Sort button, as one on the button does.
  row: {
    cursor: {
      default: 'pointer',
      ':is(:disabled,[aria-disabled="true"])': 'default',
    },
    display: 'flex',
    alignItems: 'center',
    gap: spacingVars['--spacing-1'],
    // At least the cell's content width. A longer label may grow into the
    // header cell's end padding before it wraps or truncates.
    width: 'max-content',
    minWidth: '100%',
    maxWidth: 'calc(100% + var(--_table-header-end-room, 0px))',
    textAlign: 'inherit',
  },
  // The label wraps or truncates before the Sort button, so the button stays
  // visible in a narrow column.
  label: {
    minWidth: 0,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
  },
  // The row is a full-width flex container, so the `textAlign` a column's
  // `align` puts on the <th> cannot position its contents. Mirror the column
  // alignment onto the main axis, or an `align: 'end'` numeric column ends up
  // with a left-hugging header over right-aligned figures.
  rowAlignCenter: {
    justifyContent: 'center',
  },
  rowAlignEnd: {
    justifyContent: 'flex-end',
  },
  // The focus ring reaches past the button by its width and offset, so the
  // button keeps that much more room from the label than the row's gap.
  button: {
    marginInlineStart: `calc(${focusVars['--focus-outline-width']} + ${focusVars['--focus-outline-offset']})`,
    // A positioned header cell after this one paints over this cell's
    // overflow. The button paints above it, so its touch band reaches past
    // the cell's end.
    // A pinned cell stays above it, as it stays above the columns it covers.
    zIndex: 1,
  },
  buttonUnsorted: {
    opacity: {
      default: 0.35,
      ':is(th:hover *)': {default: null, '@media (hover: hover)': 1},
      ':focus-visible': 1,
    },
  },
  rank: {
    flexShrink: 0,
    fontSize: 10,
    // eslint-disable-next-line @astryx/no-hardcoded-styles -- no token for lineHeight:1 (tight badge)
    lineHeight: '1',
    color: colorVars['--color-text-accent'],
  },
});

// =============================================================================
// Helpers
// =============================================================================

// Button spreads a caller's props after its theme attributes and its press
// attributes. The Sort button drops those names, and every name in Astryx's
// own namespace, from a caller's object.
const SORT_BUTTON_OWN_ATTRIBUTES = new Set<string>([
  ...['variant', 'size', 'elevation'].map(themeDataAttributeName),
  PRESSABLE_ATTRIBUTE,
]);

// HTML attribute names ignore case, so `data-Variant` sets `data-variant`.
function isOwnSortButtonAttribute(key: string): boolean {
  const name = key.toLowerCase();
  return (
    SORT_BUTTON_OWN_ATTRIBUTES.has(name) ||
    name.slice('data-'.length).split('-', 1)[0] === dataAttrNamespace
  );
}

function resolveSortButtonDataAttributes<T extends Record<string, unknown>>(
  column: TableColumn<T>,
): TableSortButtonDataAttributes | undefined {
  const {sortable} = column;
  if (typeof sortable !== 'object' || sortable.buttonDataAttributes == null) {
    return undefined;
  }
  return Object.fromEntries(
    Object.entries(pickDataAttributes(sortable.buttonDataAttributes)).filter(
      ([key]) => !isOwnSortButtonAttribute(key),
    ),
  );
}

function resolveSortKey<T extends Record<string, unknown>>(
  column: TableColumn<T>,
): string | null {
  const {sortable} = column;
  if (!sortable) {
    return null;
  }
  if (sortable === true) {
    return column.key;
  }
  return sortable.sortKey ?? column.key;
}

function getNextDirection(
  current: TableSortDirection | null,
  allowUnsortedState: boolean,
): TableSortDirection | null {
  if (current == null) {
    return 'ascending';
  }
  if (current === 'ascending') {
    return 'descending';
  }
  // current === 'descending'
  return allowUnsortedState ? null : 'ascending';
}

// =============================================================================
// Sort Header Button Component
// =============================================================================

/**
 * The label cuts its own text, so a plain-text label takes its text's
 * direction: a Latin label keeps its start on a right-to-left page.
 */
function SortLabel({id, children}: {id: string; children: ReactNode}) {
  const {dir} = cutTextDirection(children);
  return (
    <span
      id={id}
      dir={dir}
      {...stylex.props(
        sortStyles.label,
        dir != null && truncatedTextStyles.pageAlign,
      )}>
      {children}
    </span>
  );
}

/**
 * Applies a press on a column's Sort control to the sort state: a shift press
 * with multi-sort toggles or adds the column, any other press sorts by it alone.
 */
function applySortPress<TSortKey extends string>(
  cfg: UseTableSortableConfig<TSortKey>,
  sortKey: TSortKey,
  isShiftKey: boolean,
): void {
  const isShift = isShiftKey && cfg.isMultiSortEnabled;
  const allowUnsorted = cfg.allowUnsortedState ?? true;

  if (isShift) {
    // Multi-sort: toggle in place or append
    const idx = cfg.sort.findIndex(s => s.sortKey === sortKey);
    if (idx >= 0) {
      const nextDir = getNextDirection(cfg.sort[idx].direction, allowUnsorted);
      if (nextDir == null) {
        const newSort = [...cfg.sort];
        newSort.splice(idx, 1);
        cfg.onSortChange(newSort);
      } else {
        const newSort = [...cfg.sort];
        newSort[idx] = {...newSort[idx], direction: nextDir};
        cfg.onSortChange(newSort);
      }
    } else {
      cfg.onSortChange([...cfg.sort, {sortKey, direction: 'ascending'}]);
    }
  } else {
    // Single-sort: replace entire array
    const currentEntry = cfg.sort.find(s => s.sortKey === sortKey);
    const nextDir = getNextDirection(
      currentEntry?.direction ?? null,
      allowUnsorted,
    );
    if (nextDir == null) {
      cfg.onSortChange([]);
    } else {
      cfg.onSortChange([{sortKey, direction: nextDir}]);
    }
  }
}

function SortHeaderButton<T extends Record<string, unknown>>({
  column,
  children,
  configRef,
  labelId,
}: {
  column: TableColumn<T>;
  children: ReactNode;
  configRef: React.RefObject<UseTableSortableConfig>;
  labelId: string;
}) {
  const t = useComponentTranslator();
  const config = configRef.current;
  const sortKey = resolveSortKey(column) ?? '';
  const entryIndex = config.sort.findIndex(e => e.sortKey === sortKey);
  const entry = entryIndex >= 0 ? config.sort[entryIndex] : null;
  const direction = entry?.direction ?? null;

  const isMultiSort =
    config.isMultiSortEnabled === true && config.sort.length > 1;
  const rank = isMultiSort && entryIndex >= 0 ? entryIndex + 1 : null;

  const indicator =
    direction === 'ascending'
      ? 'arrowUp'
      : direction === 'descending'
        ? 'arrowDown'
        : 'arrowsUpDown';

  // The button is named by its column's label, and the header's aria-sort
  // holds the direction. The description gives what the next press does and
  // the multi-sort priority, which aria-sort cannot carry (WCAG 1.3.1).
  const actionId = useId();
  const priorityId = useId();
  const nextDirection = getNextDirection(
    direction,
    config.allowUnsortedState ?? true,
  );
  const nextAction =
    nextDirection === 'ascending'
      ? t('@astryx.table.sort.ascending')
      : nextDirection === 'descending'
        ? t('@astryx.table.sort.descending')
        : t('@astryx.table.sort.clear');

  const handleClick = (e: React.MouseEvent | React.KeyboardEvent) => {
    applySortPress(configRef.current, sortKey, e.shiftKey);
  };

  return (
    <div
      {...stylex.props(
        sortStyles.row,
        column.align === 'end'
          ? sortStyles.rowAlignEnd
          : column.align === 'center'
            ? sortStyles.rowAlignCenter
            : null,
      )}>
      {/* Hidden, so they add nothing to a name; aria-describedby still reads them. */}
      <span id={actionId} hidden>
        {nextAction}
      </span>
      {/* eslint-disable-next-line @astryx/no-nullish-jsx-guard -- `rank` is the column's sort position, a number */}
      {rank != null && (
        <span id={priorityId} hidden>
          {t('@astryx.table.sort.priority', {rank, total: config.sort.length})}
        </span>
      )}
      <SortLabel id={labelId}>{children}</SortLabel>
      {/* The column label names the button, so its own label is empty. */}
      <IconButton
        {...resolveSortButtonDataAttributes(column)}
        label=""
        aria-labelledby={labelId}
        aria-describedby={rank != null ? `${actionId} ${priorityId}` : actionId}
        variant="ghost"
        size="sm"
        icon={
          <ComponentIcon
            slot="table-sort-indicator"
            state={{direction: direction ?? 'none'}}
            fallback={{icon: indicator}}
            color={direction != null ? 'accent' : 'secondary'}
          />
        }
        xstyle={[
          tableHeaderControlStyles.tiny,
          sortStyles.button,
          direction == null ? sortStyles.buttonUnsorted : undefined,
        ]}
        onClick={handleClick}
      />
      {/* eslint-disable-next-line @astryx/no-nullish-jsx-guard -- `rank` is the column's sort position, a number */}
      {rank != null && (
        <span {...stylex.props(sortStyles.rank)} aria-hidden="true">
          {rank}
        </span>
      )}
    </div>
  );
}

// =============================================================================
// Hook
// =============================================================================

/**
 * useTableSortable — table plugin for column sorting.
 *
 * Returns a stable TablePlugin<T> that transforms header cells to add
 * clickable sort indicators. Follows the headless pattern: consumer owns
 * sort state, plugin provides UI and interaction.
 *
 * @example
 * ```
 * const [sort, setSort] = useState<TableSortState>([]);
 * const sortPlugin = useTableSortable({ sort, onSortChange: setSort });
 * <Table
 *   data={users}
 *   columns={[
 *     { key: 'name', header: 'Name', sortable: true },
 *     { key: 'age', header: 'Age', sortable: true },
 *   ]}
 *   plugins={{ sort: sortPlugin }}
 * />
 * ```
 */
export function useTableSortable<
  T extends Record<string, unknown>,
  TSortKey extends string = string,
>(config: UseTableSortableConfig<TSortKey>): TablePlugin<T> {
  const t = useComponentTranslator();
  const configRef = useRef(config);
  // Written during render on purpose, an accepted exception to the ref rule.
  // The plugin object stays stable, so a new config object with the same
  // values re-renders no row.
  configRef.current = config;

  // Each sortable header cell is a clickable container for its Sort button.
  // The shared click rule decides: a press on the cell sorts. A press on a
  // control inside the cell, such as the header's own control or a filter
  // trigger, belongs to that control. A plugin cannot hold a ref to the <th>,
  // so the code reads the pressed cell and its sort key when the press
  // arrives.
  const idBase = useId();
  const labelIds = useRef(new Map<string, string>()).current;
  const pressedCellRef = useRef<HTMLElement | null>(null);
  const pressedSortKeyRef = useRef<TSortKey | null>(null);
  // A press on the cell outside its controls sorts as the Sort button does,
  // without a second click that would run the cell's click handlers again.
  const sortPressedColumn = useCallback((event: React.MouseEvent) => {
    const pressedSortKey = pressedSortKeyRef.current;
    if (pressedSortKey != null) {
      applySortPress(configRef.current, pressedSortKey, event.shiftKey);
    }
  }, []);
  // The cell's padding grows a finger's tap target, not a mouse's or a pen's.
  // A resize drag that ends inside the cell clicks the cell, but it is not a
  // press on the cell.
  const {onClick: cellClick, onPointerDownCapture: cellPointerDownCapture} =
    useClickableContainerProxy({
      containerRef: pressedCellRef,
      onClick: sortPressedColumn,
      isPaddingTouchOnly: true,
      ignoresPressFrom: '[data-resize-handle]',
    });

  return useMemo(
    (): TablePlugin<T> => ({
      transformHeaderCell(
        props: HeaderCellRenderProps,
        column: TableColumn<T>,
      ): HeaderCellRenderProps {
        const sortKey = resolveSortKey(column);
        if (sortKey == null) {
          return props;
        }

        const cfg = configRef.current;
        const entry = cfg.sort.find(e => e.sortKey === sortKey);
        // Keyed by column: two columns may share a sort key.
        let labelId = labelIds.get(column.key);
        if (labelId == null) {
          labelId = `${idBase}-label-${labelIds.size}`;
          labelIds.set(column.key, labelId);
        }
        const htmlProps = props.htmlProps;
        const handlePointerDownCapture = (
          event: React.PointerEvent<HTMLTableCellElement>,
        ) => {
          htmlProps.onPointerDownCapture?.(event);
          cellPointerDownCapture(event);
        };
        const handleCellClick = (
          event: React.MouseEvent<HTMLTableCellElement>,
        ) => {
          htmlProps.onClick?.(event);
          if (event.defaultPrevented) {
            return;
          }
          pressedCellRef.current = event.currentTarget;
          pressedSortKeyRef.current = sortKey as TSortKey;
          cellClick(event);
        };

        // Context-menu actions are built lazily (only when the menu opens) via
        // a getter, reading the current sort state at call time — so we don't
        // build an action array for every header on every render, and the
        // checked/clear state always reflects the latest sort.
        const getSortActions = (): TableContextAction[] => {
          const c = configRef.current;
          const dir =
            c.sort.find(e => e.sortKey === sortKey)?.direction ?? null;
          const actions: TableContextAction[] = [
            {
              id: 'sort-asc',
              group: 'sort',
              label: t('@astryx.table.sort.ascending'),
              icon: <Icon icon="arrowUp" size="xsm" aria-hidden />,
              checked: dir === 'ascending',
              onSelect: () =>
                c.onSortChange([
                  {sortKey: sortKey as TSortKey, direction: 'ascending'},
                ]),
            },
            {
              id: 'sort-desc',
              group: 'sort',
              label: t('@astryx.table.sort.descending'),
              icon: <Icon icon="arrowDown" size="xsm" aria-hidden />,
              checked: dir === 'descending',
              onSelect: () =>
                c.onSortChange([
                  {sortKey: sortKey as TSortKey, direction: 'descending'},
                ]),
            },
          ];
          if (dir != null) {
            actions.push({
              id: 'sort-clear',
              group: 'sort-clear',
              label: t('@astryx.table.sort.clear'),
              icon: <Icon icon="close" size="xsm" aria-hidden />,
              onSelect: () =>
                c.onSortChange(c.sort.filter(e => e.sortKey !== sortKey)),
            });
          }
          return actions;
        };

        // Merge with any actions a prior plugin contributed (array or getter),
        // resolving both lazily at open time.
        const priorActions = props.contextMenuActions;
        return {
          ...props,
          htmlProps: {
            ...htmlProps,
            ...(entry != null ? {'aria-sort': entry.direction} : {}),
            // The header's name is its label, not the Sort button's name too.
            ...(htmlProps['aria-label'] == null &&
            htmlProps['aria-labelledby'] == null
              ? {'aria-labelledby': labelId}
              : {}),
            onPointerDownCapture: handlePointerDownCapture,
            onClick: handleCellClick,
          },
          xstyle: [...props.xstyle, sortStyles.cell],
          content: (
            <SortHeaderButton
              column={column}
              configRef={
                configRef as unknown as React.RefObject<UseTableSortableConfig>
              }
              labelId={labelId}>
              {props.content}
            </SortHeaderButton>
          ),
          contextMenuActions: () => [
            ...resolveContextActions(priorActions),
            ...getSortActions(),
          ],
        };
      },
    }),
    [t, idBase, labelIds, cellClick, cellPointerDownCapture],
  );
}
