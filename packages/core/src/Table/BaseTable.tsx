// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';
/**
 * @file BaseTable.tsx
 * @input React, canonical identity/admission, private row and column window planning and tracked row context
 * @output Exports BaseTable component and passes immutable transform contexts
 * @position Core structural component; wrapped by Table.tsx
 *
 * SYNC: When modified, update these files to stay in sync:
 * - /packages/core/src/Table/Table.doc.mjs (component description, props)
 * - /packages/core/src/Table/Table.test.tsx (tests for new/changed behavior)
 * - /packages/core/src/Table/index.ts (exports if types change)
 * - /packages/cli/assets/templates/blocks/components/Table/ (showcase blocks)
 */

import {
  memo,
  useId,
  useMemo,
  useState,
  useSyncExternalStore,
  type ReactElement,
  type ReactNode,
  type Ref,
} from 'react';
import {
  createTableRuntime,
  TableRuntimeContext,
  isTableScrollWrapperOwned,
} from './tableRuntime';
import {resolveTableIdentity, resolveTableAdmission} from './tableIdentity';
import {
  getTableRowsWindowing,
  getTableVirtualizationConfig,
  resolveTableVirtualization,
  useUnwindowedTable,
  type TableColumnFocusProps,
  type TableColumnLayout,
} from './tableColumnWindowing';
import {TableContext} from './TableContext';
import {use} from 'react';
import {
  getWindowFallbackReason,
  isFixedHeightColumn,
  isRowWindowColumn,
  getLogicalPositionExtraVar,
  getLogicalPositionRenderer,
  withLogicalPositionWidths,
} from './tableColumnAdmission';
import {cutHeadingStyles} from './table.stylex';
import {cutTextDirection, truncatedTextStyles} from '../utils/textDirection';
import {isRenderable} from '../utils/isRenderable';
import {chainEventHandlers} from '../utils/chainEventHandlers';
import * as stylex from '@stylexjs/stylex';
import {spacingVars} from '../theme/tokens.stylex';
import type {
  BaseTableProps,
  TableAccessibilityModule,
  TableColumn,
  TablePlugin,
  TableRenderProps,
  HeaderRowRenderProps,
  HeaderCellRenderProps,
  BodyRowRenderProps,
  BodyCellRenderProps,
  ScrollWrapperRenderProps,
  TableRenderContext,
  TablePluginRenderState,
  TableRowContext,
  TableRowComponentProps,
  TableCellComponentProps,
  TableHeaderCellComponentProps,
} from './types';
import {
  generateColumns,
  defaultCellRenderer,
  resolveColumnFloorWidths,
  resolveColumnWidths,
  resolveTableMinWidth,
} from './columnUtils';
import {TableRow} from './TableRow';
import {TableCell} from './TableCell';
import {TableHeaderCell} from './TableHeaderCell';
import {TableHeader} from './TableHeader';
import {resolveTableHeaderGroups} from './tableHeaderGroupRows';
import {TableBody} from './TableBody';
import {
  bodyRowPlacement,
  TableRowPlacementContext,
} from './TableRowPlacementContext';
import {mergeProps} from '../utils/mergeProps';
import {useMergedRefs} from '../hooks/useMergedRefs';
import {internByIdentity} from './internByIdentity';
import {
  resolveTableFallbacks,
  type TableCellFallbackInTable,
  type TableRowFallback,
} from './tableFallbacks';
import {
  readsRowCount,
  readsRowIndex,
  runPluginTransform,
  trackRowContext,
} from './tableRowContextUsage';
import {devError} from '../utils/devWarning';
import {
  describeTableAccessibilityInertness,
  describeTableAccessibilitySource,
  useTableAccessibilityDiagnostics,
} from './tableAccessibility';
import {useDevWarningPerMessage} from '../hooks/useDevWarning';
import {EmptyState} from '../EmptyState';
import {Text} from '../Text';
import {TextMeasureOnInterestContext} from '../Text/textClampContext';
import {themeProps} from '../utils/themeProps';
import {
  registerEnglishFallback,
  useComponentTranslator,
} from '../i18n/useComponentTranslator';
import english from '../i18n/generated-english/Table/BaseTable.generated';

// Bundlers replace this value at build time. The declaration lets a product
// without Node's types type-check this file.
declare const process: {readonly env: {readonly NODE_ENV?: string}};

registerEnglishFallback(english);

const styles = stylex.create({
  spacer: (height: number) => ({
    height,
    padding: 0,
    borderWidth: 0,
    lineHeight: 0,
  }),
  minHeightRow: (height: number) => ({height}),
  // The row window keeps the anchor row in place itself.
  ownScrollAnchor: {overflowAnchor: 'none'},
  table: {
    width: '100%',
    borderCollapse: 'collapse',
    borderSpacing: '0',
    tableLayout: 'fixed',
    // Fixed layout sets the columns, so a wrap cell's long token may break at
    // any letter to stay inside its cell, flex rows inside the cell included.
    // Only wrap cells read this (`wrapStyles`); panel and empty rows do not.
    '--_table-cell-word-break': 'break-word',
    // A heading wraps like the body cells (`headerOverflowStyles`). Set here
    // too, so a table nested in a children-mode table does not inherit nowrap.
    '--_table-header-white-space': 'normal',
  },
  tableAutoLayout: {
    tableLayout: 'auto',
    // Automatic layout sizes each column from its longest word. A word-break
    // inherited from an ancestor, such as a chat bubble, would shrink that
    // word to one letter, so the table sets its own.
    wordBreak: 'normal',
    '--_table-cell-word-break': 'normal',
    // Each column grows to keep its heading on one line.
    '--_table-header-white-space': 'nowrap',
  },
  /**
   * Inline flex row that keeps the header label and any "after" slot content
   * (sort icons, filter buttons, etc.) on the same line with a small gap.
   * Applied only when `after` is present so plain cells are unaffected.
   */
  headerLabelRow: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: spacingVars['--spacing-1'],
    minWidth: 0,
    // The row may use the header cell's inline-end padding, but not cross the
    // cell's edge.
    maxWidth: 'calc(100% + var(--_table-header-end-room, 0px))',
  },
  // The label gives up width first, so the "after" controls stay inside the
  // cell and can be reached when the column is narrow. The row already took
  // the cell's end room, so the label's content gets none.
  headerLabel: {
    '--_table-header-end-room': '0px',
    minWidth: 0,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
  },
});

/**
 * Run a value through a pipeline of plugin transform functions.
 * Wraps each transform in a try-catch so a single broken plugin
 * doesn't crash the entire table. In development, logs a warning
 * with the plugin index and error details.
 */
function applyPlugins<TPlugin, TProps, TArgs extends unknown[]>(
  plugins: TPlugin[],
  getter: (
    p: TPlugin,
  ) => ((props: TProps, ...args: TArgs) => TProps) | undefined,
  initial: TProps,
  ...args: TArgs
): TProps {
  return plugins.reduce<TProps>((acc, plugin, index) => {
    const transform = getter(plugin);
    if (!transform) {
      return acc;
    }
    try {
      return transform(acc, ...args);
    } catch (error) {
      devError('Table', `Plugin at index ${index} threw in transform:`, error);
      return acc;
    }
  }, initial);
}

function applyRowPlugins<
  T extends Record<string, unknown>,
  TProps,
  TArgs extends unknown[],
>(
  plugins: TablePlugin<T>[],
  getter: (
    plugin: TablePlugin<T>,
  ) =>
    | ((props: TProps, ...args: [...TArgs, TableRowContext?]) => TProps)
    | undefined,
  initial: TProps,
  context: TableRowContext,
  ...args: TArgs
): TProps {
  return applyPlugins(
    plugins,
    plugin => {
      const transform = getter(plugin);
      return transform == null
        ? undefined
        : (props: TProps, ...values: TArgs) =>
            runPluginTransform(plugin, () =>
              transform(props, ...values, trackRowContext(plugin, context)),
            );
    },
    initial,
    ...args,
  );
}

// =============================================================================
// Memoized Table Row Component
// =============================================================================

// Stable empty array to avoid creating new reference on each render
const EMPTY_PLUGINS: TablePlugin<Record<string, unknown>>[] = [];

interface TableBodyCellProps<T extends Record<string, unknown>> {
  item: T;
  column: TableColumn<T>;
  columnIndex: number;
  columns: TableColumn<T>[];
  plugins: TablePlugin<T>[];
  context: TableRowContext;
  textOverflow: 'wrap' | 'truncate';
  CellComponent: React.ComponentType<TableCellComponentProps>;
  /** A windowed row renders row numbers from its logical position. */
  hasLogicalPosition: boolean;
  /** While columns window, a cell carries its full-table column position. */
  hasColumnPosition: boolean;
  cellFallback: TableCellFallbackInTable | undefined;
}

interface TableBodyCellContentProps<T extends Record<string, unknown>> {
  item: T;
  column: TableColumn<T>;
  context: TableRowContext;
  textOverflow: 'wrap' | 'truncate';
  hasLogicalPosition: boolean;
}

/**
 * Runs inline when no cell fallback is declared, so a Table without the hook
 * adds no component per cell.
 */
function renderBodyCellContent<T extends Record<string, unknown>>({
  item,
  column: col,
  context,
  textOverflow,
  hasLogicalPosition,
}: TableBodyCellContentProps<T>): ReactNode {
  const isDefaultRenderer = !col.renderCell;
  const renderLogicalPosition = hasLogicalPosition
    ? getLogicalPositionRenderer(col)
    : undefined;
  const rawContent: ReactNode =
    renderLogicalPosition != null
      ? renderLogicalPosition(context.logicalIndex)
      : isDefaultRenderer
        ? defaultCellRenderer(item, col.key)
        : (col.renderCell?.(item) ?? null);

  // In truncate mode, wrap default-rendered string content in
  // <Text maxLines={1}> for smart tooltips that only appear
  // when text is actually overflowing. In wrap mode (default),
  // content renders as-is — the cell's CSS handles wrapping.
  if (
    isDefaultRenderer &&
    textOverflow === 'truncate' &&
    typeof rawContent === 'string' &&
    rawContent.length > 0
  ) {
    // Many cells mount at once, so each measures its truncation on its
    // first hover, tap or focus, which is when its tooltip can first show.
    return (
      <TextMeasureOnInterestContext value={true}>
        <Text type="body" maxLines={1}>
          {rawContent}
        </Text>
      </TextMeasureOnInterestContext>
    );
  }
  return rawContent;
}

/**
 * A cell's content as its own component, so a suspense boundary inside the
 * cell element catches the renderer when it suspends.
 */
function TableBodyCellContent<T extends Record<string, unknown>>(
  props: TableBodyCellContentProps<T>,
): ReactNode {
  return renderBodyCellContent(props);
}

/** One body cell. Equal props skip the cell's plugin transforms and render. */
function TableBodyCell<T extends Record<string, unknown>>({
  item,
  column: col,
  columnIndex,
  columns,
  plugins,
  context,
  textOverflow,
  CellComponent,
  hasLogicalPosition,
  hasColumnPosition,
  cellFallback,
}: TableBodyCellProps<T>): ReactElement {
  const initialCellHtmlProps: Record<string, unknown> = hasColumnPosition
    ? {'aria-colindex': columnIndex + 1}
    : {};
  if (col.align) {
    initialCellHtmlProps.style = {textAlign: col.align};
  }

  const initialBodyCellRenderProps: BodyCellRenderProps = {
    htmlProps: initialCellHtmlProps,
    xstyle: [],
    columnIndex,
    columns: columns as ReadonlyArray<TableColumn<Record<string, unknown>>>,
  };
  const cellRenderProps = applyRowPlugins(
    plugins,
    p => p.transformBodyCell,
    initialBodyCellRenderProps,
    context,
    col,
    item,
    columnIndex,
    columns,
  );

  let content: ReactNode = null;
  if (!cellRenderProps.isContentSuppressed) {
    const contentProps: TableBodyCellContentProps<T> = {
      item,
      column: col,
      context,
      textOverflow,
      hasLogicalPosition,
    };
    // The cell fallback fills the cell element, so the cell keeps the
    // attributes and menu other plugins give it.
    content =
      cellFallback?.dataColumnKeys.has(col.key) !== true
        ? renderBodyCellContent(contentProps)
        : cellFallback.renderCell({
            item,
            column: col as TableColumn<Record<string, unknown>>,
            columnIndex,
            rowIndex: context.logicalIndex,
            renderContent: column => (
              <TableBodyCellContent<T> {...contentProps} column={column} />
            ),
          });
  }

  return (
    <CellComponent
      {...cellRenderProps.htmlProps}
      contextMenuActions={cellRenderProps.contextMenuActions}
      xstyle={cellRenderProps.xstyle}>
      {content}
    </CellComponent>
  );
}

const MemoizedTableBodyCell = memo(TableBodyCell) as <
  T extends Record<string, unknown>,
>(
  props: TableBodyCellProps<T>,
) => ReactElement;

interface TableRowProps<T extends Record<string, unknown>> {
  item: T;
  rowIndex: number;
  rowKey: string | number;
  columns: TableColumn<T>[];
  plugins: TablePlugin<T>[];
  textOverflow: 'wrap' | 'truncate';
  RowComponent: React.ComponentType<TableRowComponentProps>;
  CellComponent: React.ComponentType<TableCellComponentProps>;
  /**
   * 1-based ARIA row index for this row's position in the full dataset.
   * `undefined` when the table hasn't opted into ARIA row indexing, in which
   * case no `aria-rowindex` is emitted (native table semantics).
   */
  ariaRowIndex?: number;
  contextIdentity: {
    key: string | number | undefined;
    identityStatus: TableRowContext['identityStatus'];
  };
  renderContext: TableRenderContext;
  rowHeight?: number;
  /** Mounted columns and spacers, only while columns window. */
  columnLayout?: TableColumnLayout;
  onRowFocus?: (key: string | number, focusTarget?: HTMLElement) => void;
  onRowBlur?: () => void;
  cellFallback?: TableCellFallbackInTable;
  rowFallback?: TableRowFallback;
}

/**
 * Memoized table row component.
 * Only re-renders when the specific row's data changes.
 * Uses component props for context-based styling, with plugin support.
 */
function TableRowInner<T extends Record<string, unknown>>({
  item,
  rowIndex,
  rowKey,
  columns,
  plugins,
  textOverflow,
  RowComponent,
  CellComponent,
  ariaRowIndex,
  contextIdentity,
  renderContext,
  rowHeight,
  columnLayout,
  onRowFocus,
  onRowBlur,
  cellFallback,
  rowFallback,
}: TableRowProps<T>): ReactElement {
  // Only mounted rows build a row context.
  const context = useMemo<TableRowContext>(
    () =>
      Object.freeze({
        key: contextIdentity.key,
        identityStatus: contextIdentity.identityStatus,
        kind: renderContext.rowModel === 'flat' ? 'product' : 'unknown',
        logicalIndex: rowIndex,
        logicalRowCount: renderContext.logicalRowCount,
        headerRowCount: renderContext.headerRowCount,
        render: renderContext,
      }),
    [contextIdentity, rowIndex, renderContext],
  );
  // Each cell is its own memoized element. A column range change re-renders
  // the row with new spacers, and cells that stay mounted keep equal props,
  // so only the cells that enter render.
  const renderCell = (col: TableColumn<T>, columnIndex: number) => (
    <MemoizedTableBodyCell<T>
      key={col.key}
      item={item}
      column={col}
      columnIndex={columnIndex}
      columns={columns}
      plugins={plugins}
      context={context}
      textOverflow={textOverflow}
      CellComponent={CellComponent}
      hasLogicalPosition={rowHeight != null}
      hasColumnPosition={columnLayout != null}
      cellFallback={cellFallback}
    />
  );
  const mountedCells =
    columnLayout == null
      ? columns.map(renderCell)
      : columnLayout.mapColumns(columns, renderCell);
  // The error boundary sits inside the row element, so a failed row keeps its
  // key, attributes and the row state other plugins add.
  const cells =
    rowFallback == null ? (
      mountedCells
    ) : (
      <rowFallback.Boundary
        fallback={rowFallback}
        item={item}
        columns={columns}
        cellCount={columnLayout?.cellCount ?? columns.length}
        hasColumnPosition={columnLayout != null}
        CellComponent={CellComponent}>
        {mountedCells}
      </rowFallback.Boundary>
    );

  // Apply plugin transforms for row (with pre-rendered children).
  // Seed `aria-rowindex` (when the table opts into ARIA row indexing) as a
  // base htmlProp so plugins compose over it and can still override.
  const rowRenderProps = applyRowPlugins(
    plugins,
    p => p.transformBodyRow,
    {
      htmlProps: ariaRowIndex == null ? {} : {'aria-rowindex': ariaRowIndex},
      xstyle: [],
      children: <>{cells}</>,
    } satisfies BodyRowRenderProps,
    context,
    item,
    rowIndex,
  );

  const rowHtml = rowRenderProps.htmlProps;
  const row = (
    <RowComponent
      key={rowKey}
      ref={rowRenderProps.ref}
      {...rowHtml}
      data-table-logical-index={rowHeight == null ? undefined : rowIndex}
      data-table-final-row={
        rowHeight == null
          ? undefined
          : rowIndex === (context?.logicalRowCount ?? 0) - 1
            ? 'true'
            : 'false'
      }
      onFocus={
        onRowFocus == null
          ? rowHtml.onFocus
          : event => {
              rowHtml.onFocus?.(event);
              if (context?.key != null) {
                const view = event.currentTarget.ownerDocument.defaultView;
                const focusTarget =
                  view != null && event.target instanceof view.HTMLElement
                    ? event.target
                    : event.currentTarget;
                onRowFocus(context.key, focusTarget);
              }
            }
      }
      onBlur={
        onRowBlur == null
          ? rowHtml.onBlur
          : event => {
              rowHtml.onBlur?.(event);
              const leavesDocument =
                event.relatedTarget == null &&
                !event.currentTarget.ownerDocument.hasFocus();
              if (
                !leavesDocument &&
                !event.currentTarget.contains(event.relatedTarget)
              ) {
                onRowBlur();
              }
            }
      }
      xstyle={
        rowHeight == null
          ? rowRenderProps.xstyle
          : [...rowRenderProps.xstyle, styles.minHeightRow(rowHeight)]
      }>
      {rowRenderProps.children}
    </RowComponent>
  );

  // A detail panel must not change the parent of an existing row.
  return (
    <>
      {row}
      {rowRenderProps.afterRow || null}
    </>
  );
}

/**
 * Compares TableRowProps to determine if re-render is needed.
 * Shallow compares the item object and checks if columns/plugins references changed.
 *
 * A windowed row and a transform that reads logical position need the current
 * row index. Otherwise a re-sort moves keyed rows without rebuilding cells.
 */
function areRowPropsEqual<T extends Record<string, unknown>>(
  prevProps: TableRowProps<T>,
  nextProps: TableRowProps<T>,
): boolean {
  if (
    prevProps.contextIdentity.key !== nextProps.contextIdentity.key ||
    prevProps.contextIdentity.identityStatus !==
      nextProps.contextIdentity.identityStatus ||
    (prevProps.renderContext !== nextProps.renderContext &&
      (prevProps.rowHeight != null ||
        nextProps.rowHeight != null ||
        prevProps.plugins.some(readsRowCount) ||
        prevProps.renderContext.mode !== nextProps.renderContext.mode ||
        prevProps.renderContext.rowModel !== nextProps.renderContext.rowModel ||
        prevProps.renderContext.headerRowCount !==
          nextProps.renderContext.headerRowCount ||
        prevProps.renderContext.viewport !==
          nextProps.renderContext.viewport)) ||
    prevProps.rowHeight !== nextProps.rowHeight ||
    prevProps.columnLayout !== nextProps.columnLayout ||
    prevProps.onRowFocus !== nextProps.onRowFocus ||
    prevProps.onRowBlur !== nextProps.onRowBlur ||
    prevProps.cellFallback !== nextProps.cellFallback ||
    prevProps.rowFallback !== nextProps.rowFallback
  ) {
    return false;
  }
  if (prevProps.rowKey !== nextProps.rowKey) {
    return false;
  }
  if (
    prevProps.rowIndex !== nextProps.rowIndex &&
    (prevProps.rowHeight != null ||
      nextProps.rowHeight != null ||
      nextProps.plugins.some(
        plugin => plugin.transformBodyRow != null || readsRowIndex(plugin),
      ))
  ) {
    return false;
  }
  const prevRender = prevProps.renderContext;
  const nextRender = nextProps.renderContext;
  if (
    prevRender !== nextRender &&
    (prevRender.mode !== nextRender.mode ||
      prevRender.rowModel !== nextRender.rowModel ||
      prevRender.headerRowCount !== nextRender.headerRowCount ||
      prevRender.viewport !== nextRender.viewport ||
      (prevRender.logicalRowCount !== nextRender.logicalRowCount &&
        nextProps.plugins.some(readsRowCount)))
  ) {
    return false;
  }
  if (prevProps.ariaRowIndex !== nextProps.ariaRowIndex) {
    return false;
  }

  if (prevProps.columns !== nextProps.columns) {
    return false;
  }
  if (prevProps.plugins !== nextProps.plugins) {
    return false;
  }
  if (prevProps.textOverflow !== nextProps.textOverflow) {
    return false;
  }
  if (prevProps.RowComponent !== nextProps.RowComponent) {
    return false;
  }
  if (prevProps.CellComponent !== nextProps.CellComponent) {
    return false;
  }

  if (prevProps.item === nextProps.item) {
    return true;
  }

  // Different object reference - compare values. This is intentionally a
  // one-level shallow compare: nested fields rely on reference identity.
  const prevItem = prevProps.item;
  const nextItem = nextProps.item;
  const keys = Object.keys(nextItem);

  // A key deleted from nextItem would never be visited by the loop below,
  // and the row would keep rendering the removed field's stale value.
  if (Object.keys(prevItem).length !== keys.length) {
    return false;
  }

  for (const key of keys) {
    if (prevItem[key] !== nextItem[key]) {
      return false;
    }
  }

  return true;
}

const MemoizedTableRow = memo(TableRowInner, areRowPropsEqual) as <
  T extends Record<string, unknown>,
>(
  props: TableRowProps<T>,
) => ReactElement;

// =============================================================================
// BaseTable Component
// =============================================================================

/**
 * The development warning's reason for a column registered as incompatible
 * with row windowing: the first-party plugin's own reason, or the column key.
 */
function describeIncompatibleColumnFallback<T extends Record<string, unknown>>(
  column: TableColumn<T>,
): string {
  const pluginReason = getWindowFallbackReason(column);
  if (pluginReason != null) {
    return `${pluginReason}, so row virtualization is off for this table`;
  }
  return `column "${column.key}" is registered as incompatible with windowing, so row virtualization is off for this table`;
}

/**
 * Inner BaseTable implementation (generic-preserving).
 */
function BaseTableInner<T extends Record<string, unknown>>({
  data,
  columns: columnsProp,
  idKey,
  plugins: pluginsProp,
  children,
  textOverflow: textOverflowProp,
  virtualization,
  scrollWrapper: ScrollWrapper,
  emptyState,
  rowIndexStart,
  rowCount,
  xstyle,
  className,
  style,
  ref,
  // BaseTableMount passes the module in effect.
  accessibility: accessibilityModule,
  accessibilityProp,
  ...rest
}: BaseTableProps<T> & {
  ref?: Ref<HTMLTableElement>;
  /** Development only: the caller's own `accessibility` value. */
  accessibilityProp?: unknown;
}): ReactElement {
  const t = useComponentTranslator();
  const allPlugins = pluginsProp ?? (EMPTY_PLUGINS as TablePlugin<T>[]);
  const fallbacks = useMemo(
    () => resolveTableFallbacks(allPlugins),
    [allPlugins],
  );
  // A fallback plugin has no transforms. Without it the rows keep the same
  // plugin array, so a fallback change does not re-render each row.
  const plugins = (fallbacks?.plugins ?? allPlugins) as TablePlugin<T>[];
  // The module's runtime is a hook. A new mode or runtime, or a module that
  // comes or goes, remounts this component (BaseTableMount), so each mount
  // calls the same hooks.
  const modulePlugin = accessibilityModule?.plugin<T>();

  // Admission is resolved before any section renders.
  const runtime = useMemo(() => createTableRuntime(), []);
  const admission = useMemo(() => resolveTableAdmission(plugins), [plugins]);
  const mode = children ? 'children' : 'data';
  const usesCanonicalIdentity = virtualization != null;
  const identityLength = data?.length ?? 0;
  const cachedIdentity = useMemo(
    () =>
      usesCanonicalIdentity && identityLength > 0
        ? resolveTableIdentity(data ?? [], idKey, true)
        : [],
    [data, identityLength, idKey, usesCanonicalIdentity],
  );
  const identity = usesCanonicalIdentity
    ? cachedIdentity
    : resolveTableIdentity(data ?? [], idKey, false);
  const keys = useMemo(
    () => identity.map((row, index) => row.key ?? index),
    [identity],
  );
  // ARIA row indexing. The row ordinal is an accessibility concern that is
  // independent of any visible index column: when the consumer opts in (by
  // passing rowIndexStart or rowCount), body rows carry `aria-rowindex`
  // reflecting their position in the full dataset, and the <table> carries
  // `aria-rowcount`. `aria-rowindex` is 1-based and counts data rows from
  // `rowIndexStart` (default 1); a windowed/paginated view passes the offset
  // of its first visible row. `aria-rowcount` is `rowCount` when known, or
  // `-1` (ARIA's "unknown count") for a windowed view with an unknown total.
  const ariaRowIndexingEnabled = rowIndexStart != null || rowCount != null;
  const firstRowAriaIndex = rowIndexStart ?? 1;
  const ariaRowCount = ariaRowIndexingEnabled ? (rowCount ?? -1) : undefined;

  const RowComponent = TableRow as React.ComponentType<TableRowComponentProps>;
  const CellComponent =
    TableCell as React.ComponentType<TableCellComponentProps>;
  const HeaderCellComponent =
    TableHeaderCell as React.ComponentType<TableHeaderCellComponentProps>;

  const baseColumns: TableColumn<T>[] =
    columnsProp ?? (data ? generateColumns(data) : []);

  // --- Plugin pipeline: transformColumns ---
  // Runs before any element-level transforms. Allows plugins to filter,
  // reorder, or inject synthetic columns (e.g. selection checkbox).
  const transformedColumns = applyPlugins(
    plugins,
    p => p.transformColumns,
    baseColumns,
  );

  // Stabilize the resolved columns array — transformColumns returns a
  // new array on every call, but if the contents haven't changed, we
  // reuse the previous reference. This prevents MemoizedTableRow from
  // re-rendering all rows when the column array is structurally identical.
  // Every render with the same columns gets one array, so a render React
  // discards cannot leave another. No state or ref is written during render.
  const resolvedColumns = internByIdentity(transformedColumns);
  const headerGroups = resolveTableHeaderGroups(plugins);
  const {
    rows: rowsCapability,
    columns: columnsConfig,
    invalidReason,
  } = useMemo(
    () => resolveTableVirtualization(virtualization),
    [virtualization],
  );
  const config = getTableVirtualizationConfig(rowsCapability);
  // Conditions both axes need before any cell renders.
  const sharedFallbackReason = useMemo(() => {
    if (mode !== 'data') {
      return 'windowing requires data mode';
    }
    if (ScrollWrapper == null) {
      return 'windowing requires the Table scroll wrapper';
    }
    if (!isTableScrollWrapperOwned(ScrollWrapper)) {
      return 'windowing requires the Table-owned scroll wrapper';
    }
    if (admission.rowModel !== 'flat') {
      return "structural body modifiers must declare rowModel: 'flat' to admit windowing";
    }
    if (!identity.every(row => row.identityStatus === 'valid')) {
      return 'explicit unique valid row identity is required';
    }
    return undefined;
  }, [mode, ScrollWrapper, admission.rowModel, identity]);
  // Admission reads the resolved columns: widened row-number columns are new
  // objects that the admission registry does not know.
  const incompatibleColumn = resolvedColumns.find(
    column => !isRowWindowColumn(column),
  );
  const hasFixedHeightColumns = resolvedColumns.every(isFixedHeightColumn);
  const windowFallbackReason =
    invalidReason ??
    (config == null
      ? undefined
      : (sharedFallbackReason ??
        (rowIndexStart != null || rowCount != null
          ? 'legacy row offsets or counts conflict with windowed metadata'
          : incompatibleColumn != null
            ? describeIncompatibleColumnFallback(incompatibleColumn)
            : !Number.isFinite(config.rowHeight) ||
                config.rowHeight <= 0 ||
                !Number.isFinite(config.initialViewportHeight) ||
                config.initialViewportHeight <= 0
              ? 'row and viewport geometry must be positive finite CSS pixels'
              : undefined)));
  const windowAdmitted = config != null && windowFallbackReason === undefined;
  useDevWarningPerMessage(
    'Table',
    `Windowing disabled: ${windowFallbackReason}. Rendering all rows.`,
    windowFallbackReason != null,
  );
  const renderedKeys = new Set<string>();
  const isModuleActive =
    mode === 'data' &&
    admission.rowModel === 'flat' &&
    modulePlugin != null &&
    accessibilityModule?.mode === 'grid' &&
    rest.role == null &&
    !windowAdmitted &&
    idKey != null &&
    // A module needs canonical identity. Table checks it privately: the rows
    // keep their released keys and status. React compares the rendered keys
    // as strings: legacy keys 0 and "0" are one key, canonical keys are not.
    resolveTableIdentity(data ?? [], idKey, true).every(
      (row, index) =>
        row.identityStatus === 'valid' &&
        renderedKeys.size <
          renderedKeys.add(`${identity[index].reactKey}`).size,
    );
  // An inert module passes every transform through. Admission reads the
  // columns of the named plugins, so the module's column transform applies
  // after admission, as its other transforms do.
  const elementPlugins = isModuleActive
    ? internByIdentity([...plugins, modulePlugin])
    : plugins;
  const renderedColumns = isModuleActive
    ? internByIdentity(
        applyPlugins([modulePlugin], p => p.transformColumns, resolvedColumns),
      )
    : resolvedColumns;
  // The group header rows span the columns the column header row renders.
  const headerGroupLevels = headerGroups?.levels(renderedColumns) ?? 0;
  const headerRowCount =
    mode === 'data' && resolvedColumns.length > 0 ? headerGroupLevels + 1 : 0;
  // The messages exist only in development, so a production table carries
  // none of their text and calls no diagnostic hook.
  if (process.env.NODE_ENV !== 'production') {
    // eslint-disable-next-line @eslint-react/rules-of-hooks, react-compiler/react-compiler -- the build sets the branch once, so every render calls the same hooks
    useTableAccessibilityDiagnostics(
      describeTableAccessibilitySource(
        accessibilityProp,
        plugins,
        isTableAccessibilityModule,
      ),
      accessibilityModule != null &&
        !isModuleActive &&
        isTableAccessibilityModule(accessibilityProp) &&
        mode === 'data'
        ? `The ${accessibilityModule.mode} accessibility module is inert because ${describeTableAccessibilityInertness(accessibilityModule, {rowModel: admission.rowModel, idKey, isRowWindowed: windowAdmitted, hasCallerRole: rest.role != null})}. The table keeps its native role and Tab order.`
        : isModuleActive &&
            rest['aria-label'] == null &&
            rest['aria-labelledby'] == null
          ? 'The accessibility module makes the table a composite widget, which needs an accessible name. Pass aria-label or aria-labelledby to Table.'
          : '',
    );
  }
  const logicalPositionColumns = useMemo(
    () =>
      new Set(
        renderedColumns.flatMap((column, index) =>
          getLogicalPositionRenderer(column) == null ? [] : [index],
        ),
      ),
    [renderedColumns],
  );
  // The capability carries the row window, so a Table without one loads no
  // windowing code. Its presence is fixed for this mount: BaseTable remounts
  // the table when it comes or goes, so the hook stays the same.
  /* eslint-disable react-compiler/react-compiler -- the capability's hook is fixed per mount (see BaseTableMount) */
  const useWindow =
    getTableRowsWindowing(rowsCapability)?.useWindow ?? useUnwindowedTable;
  const windowPlan = useWindow({
    capability: rowsCapability,
    data: data ?? [],
    keys,
    isAdmitted: windowAdmitted,
    logicalPositionColumns,
    viewport: runtime.viewport,
    body: runtime.body,
    geometry: runtime.geometry,
  });
  /* eslint-enable react-compiler/react-compiler */
  const renderContext = useMemo<TableRenderContext>(
    () =>
      Object.freeze({
        mode,
        rowModel: admission.rowModel,
        logicalRowCount: data?.length ?? 0,
        headerRowCount,
        viewport: runtime.viewport,
        // Only a grid module can be active.
        accessibility: isModuleActive ? 'grid' : 'default',
      }),
    [mode, admission, data?.length, headerRowCount, runtime, isModuleActive],
  );

  // A loading plugin publishes its request state through `renderState`. Table
  // reads it before it builds the sections, and only where loading is
  // admitted: data mode, a flat row model, and the default scroll wrapper.
  const loadingSource = useMemo(() => {
    const sources = plugins.flatMap(plugin =>
      plugin.renderState ? [plugin.renderState] : [],
    );
    // The snapshot is a number, so the store compares it by value: bit 0 is
    // set while a source loads, bit 1 while a source has more rows.
    const readIsLoading = (
      read: (source: TablePluginRenderState) => {
        isLoading: boolean;
        hasMore?: boolean;
      },
    ) =>
      (sources.some(source => read(source).isLoading) ? 1 : 0) |
      (sources.some(source => read(source).hasMore === true) ? 2 : 0);
    return {
      subscribe(onChange: () => void) {
        const cleanups = sources.map(source => source.subscribe(onChange));
        return () => cleanups.forEach(cleanup => cleanup());
      },
      getSnapshot: () => readIsLoading(source => source.getSnapshot()),
      getServerSnapshot: () =>
        readIsLoading(source => source.getServerSnapshot()),
    };
  }, [plugins]);
  const loadingSnapshot = useSyncExternalStore(
    loadingSource.subscribe,
    loadingSource.getSnapshot,
    loadingSource.getServerSnapshot,
  );
  // Table admits loading only with its own scroll wrapper. The loading plugin
  // reads this admission from the runtime context, so a caller's wrapper gets
  // the whole loading behavior or none of it.
  const isLoadingAdmitted =
    mode === 'data' &&
    admission.rowModel === 'flat' &&
    ScrollWrapper != null &&
    isTableScrollWrapperOwned(ScrollWrapper);
  const isLoading = isLoadingAdmitted && (loadingSnapshot & 1) === 1;
  const dataFallbacks = mode === 'data' ? fallbacks?.fallbacks : undefined;
  const loadingFallback = dataFallbacks?.loading?.isLoading
    ? dataFallbacks.loading
    : undefined;
  const cellFallbackDeclared = dataFallbacks?.cell;
  // The cell fallback covers only the caller's own columns, not one a plugin
  // adds, such as the selection column. The keys compare by value.
  const dataColumnKeys =
    cellFallbackDeclared == null
      ? ''
      : JSON.stringify(baseColumns.map(column => column.key));
  const cellFallback = useMemo(
    () =>
      cellFallbackDeclared == null
        ? undefined
        : {
            ...cellFallbackDeclared,
            dataColumnKeys: new Set<string>(
              JSON.parse(dataColumnKeys) as string[],
            ),
          },
    [cellFallbackDeclared, dataColumnKeys],
  );
  const rowFallback = dataFallbacks?.row;
  // While any admitted source may load more rows, the total is unknown.
  const hasMoreRows = isLoadingAdmitted && (loadingSnapshot & 2) === 2;

  // Resolve all column widths in a single pass — produces per-column
  // inline styles and the aggregate table min-width.
  // A windowed table widens its row-number columns to the width measured for
  // the last logical row, before that row mounts, so a number never clips.
  // Fixed layout sizes columns from the header, so rows keep their columns;
  // pinned offsets read the extra width from a table variable.
  // Column pitches and the inline anchor compare this array by identity.
  const sizedColumns = useMemo(
    () =>
      withLogicalPositionWidths(
        renderedColumns,
        windowPlan.logicalPositionWidths,
      ),
    [renderedColumns, windowPlan.logicalPositionWidths],
  );
  const resolvedWidths = resolveColumnWidths(sizedColumns);
  const logicalExtraStyle: Record<string, string> = {};
  if (sizedColumns !== renderedColumns) {
    const floors = resolveColumnFloorWidths(renderedColumns);
    const sizedFloors = resolveColumnFloorWidths(sizedColumns);
    sizedColumns.forEach((column, index) => {
      const extra =
        (sizedFloors.get(column.key) ?? 0) - (floors.get(column.key) ?? 0);
      if (extra > 0) {
        logicalExtraStyle[getLogicalPositionExtraVar(index)] = `${extra}px`;
      }
    });
  }

  const tableRenderProps = applyPlugins(elementPlugins, p => p.transformTable, {
    htmlProps: {},
    xstyle: children ? [styles.table, styles.tableAutoLayout] : [styles.table],
  } satisfies TableRenderProps);
  const mergedStyle: React.CSSProperties = {
    ...tableRenderProps.htmlProps.style,
    ...style,
  };

  // Default cells stay on one line in a windowed table. A custom cell may
  // hold text that nothing else discloses, so its table keeps wrapping.
  const textOverflow =
    textOverflowProp ??
    ((windowPlan.isWindowed && hasFixedHeightColumns) || columnsConfig != null
      ? 'truncate'
      : 'wrap');
  const headerLabelIdBase = useId();
  const tableRef = useMergedRefs(ref, runtime.setTable);
  const hasData = data != null && data.length > 0;

  // Everything that reads the column layout renders inside the column
  // window, which a columns capability supplies.
  const renderTable = (
    columnLayout: TableColumnLayout | undefined,
    columnFocusProps?: TableColumnFocusProps,
  ): ReactNode => {
    // With group header rows above it, the column header row is not the first
    // row, and fixed layout sizes columns from the first row. Each `col` then
    // carries its column header's width.
    const columnWidths: (string | number | undefined)[] = [];

    const renderHeaderCell = (col: TableColumn<T>, columnIndex: number) => {
      const headerContent = col.header ?? col.key;

      // Build initial htmlProps with column alignment if specified.
      // `scope: 'col'` is the default so every column header associates its
      // data cells with the correct column for screen readers; a plugin's
      // transformHeaderCell can override it via htmlProps.scope.
      const initialHeaderHtmlProps: Record<string, unknown> = {
        'data-column-key': col.key,
        scope: 'col',
        ...(columnLayout == null ? null : {'aria-colindex': columnIndex + 1}),
      };
      if (col.align) {
        initialHeaderHtmlProps.style = {textAlign: col.align};
      }

      const initialHeaderRenderProps: HeaderCellRenderProps = {
        htmlProps: initialHeaderHtmlProps,
        xstyle: [],
        content: headerContent,
        columnIndex,
        columns: renderedColumns as ReadonlyArray<
          TableColumn<Record<string, unknown>>
        >,
      };
      const cellRenderProps = applyPlugins(
        elementPlugins,
        p => p.transformHeaderCell,
        initialHeaderRenderProps,
        col,
        columnIndex,
        renderedColumns,
      );

      // Apply pre-computed column width styles on the <th>.
      // With table-layout: fixed, header cell sizing controls column widths.
      // A windowed table renders at its minimum width, so each mounted column
      // takes its pitch in pixels: a percentage would resolve against spacers.
      const widthStyle =
        columnLayout == null
          ? (resolvedWidths.columns.get(col.key)?.style ?? {})
          : columnLayout.widthOf(columnIndex);

      const existingStyle = cellRenderProps.htmlProps.style;
      const mergedHtmlProps = {
        ...cellRenderProps.htmlProps,
        style: existingStyle ? {...widthStyle, ...existingStyle} : widthStyle,
      };
      if (headerGroupLevels > 0) {
        columnWidths[columnIndex] = mergedHtmlProps.style.width;
      }

      // Resolve header content from slots — plugins write to named slots
      // to avoid conflicts (e.g. sort writes `after`, resize writes `overlay`)
      const resolvedContent = cellRenderProps.content ?? headerContent;
      // A truncating header discloses a cut heading only through its
      // keyboard-focus tooltip, so it carries no native title, which the
      // browser shows on hover.
      const headerTitleProp =
        textOverflow !== 'truncate' &&
        typeof resolvedContent === 'string' &&
        resolvedContent.length > 0
          ? {title: resolvedContent}
          : {};
      const {before, after, overlay, below} = cellRenderProps;
      const hasSlots =
        before != null || after != null || overlay != null || below != null;

      // The label cuts its own text before the "after" controls, so a
      // plain-text label takes its text's direction.
      const labelDirection = cutTextDirection(resolvedContent);
      const labelRow = isRenderable(after) ? (
        <div {...stylex.props(styles.headerLabelRow)}>
          <span
            {...labelDirection}
            {...stylex.props(
              styles.headerLabel,
              labelDirection.dir != null && truncatedTextStyles.pageAlign,
            )}>
            {resolvedContent}
          </span>
          {after}
        </div>
      ) : (
        resolvedContent
      );

      // The overlay is a control of its own. Keep its name and value out of the
      // header's name.
      const namesOwnHeader =
        isRenderable(overlay) &&
        mergedHtmlProps['aria-label'] == null &&
        mergedHtmlProps['aria-labelledby'] == null;
      const labelId = `${headerLabelIdBase}-label-${columnIndex}`;
      const belowId = `${headerLabelIdBase}-below-${columnIndex}`;
      const hasBelow = isRenderable(below);

      // The resize boundary makes the cell's overflow visible, so the cell
      // cannot cut the label. A plain-text label with no before or after slot
      // cuts in its own box.
      const cutsOwnLabel =
        textOverflow === 'truncate' &&
        (typeof resolvedContent === 'string' ||
          typeof resolvedContent === 'number') &&
        !isRenderable(before) &&
        !isRenderable(after);
      const headerInner = !hasSlots ? (
        resolvedContent
      ) : namesOwnHeader ? (
        <>
          <span
            id={labelId}
            {...(cutsOwnLabel
              ? {
                  ...labelDirection,
                  ...stylex.props(
                    cutHeadingStyles.label,
                    labelDirection.dir != null && truncatedTextStyles.pageAlign,
                  ),
                }
              : null)}>
            {before}
            {labelRow}
          </span>
          {overlay}
          {hasBelow && <div id={belowId}>{below}</div>}
        </>
      ) : (
        <>
          {before}
          {labelRow}
          {overlay}
          {below}
        </>
      );
      const headerNameProps = namesOwnHeader
        ? {'aria-labelledby': hasBelow ? `${labelId} ${belowId}` : labelId}
        : {};

      return (
        <HeaderCellComponent
          key={col.key}
          {...mergedHtmlProps}
          {...headerNameProps}
          {...headerTitleProp}
          contextMenuActions={cellRenderProps.contextMenuActions}
          xstyle={cellRenderProps.xstyle}>
          {headerInner}
        </HeaderCellComponent>
      );
    };
    const headerCells =
      columnLayout == null
        ? renderedColumns.map(renderHeaderCell)
        : columnLayout.mapColumns(renderedColumns, renderHeaderCell);

    const hasGroupRows = headerGroups != null && headerGroupLevels > 0;
    const groupHeaderRows = hasGroupRows
      ? headerGroups.renderRows({
          columns: renderedColumns,
          plugins: elementPlugins,
          columnLayout,
          isWindowed: windowPlan.isWindowed,
          isGrid: isModuleActive,
          Row: RowComponent,
          HeaderCell: HeaderCellComponent,
        })
      : [];

    const headerRowRenderProps = applyPlugins(
      elementPlugins,
      p => p.transformHeaderRow,
      {
        htmlProps: {},
        xstyle: [],
        children: <>{headerCells}</>,
      } satisfies HeaderRowRenderProps,
    );

    // --- Render ---
    // A row gap spans every cell of a mounted row: pinned cells, spacers and
    // mounted columns.
    const mountedCellCount = columnLayout?.cellCount ?? renderedColumns.length;
    const hasColumns = renderedColumns.length > 0;

    // The table is at least as wide as the column floors require and at least
    // as wide as any minWidth the consumer (or a plugin) set: whichever is
    // larger wins, so column floors never shrink a consumer's minimum.
    const tableStyle: React.CSSProperties = {
      ...(resolvedWidths.tableMinWidth > 0
        ? {
            ...mergedStyle,
            minWidth: resolveTableMinWidth(
              mergedStyle.minWidth,
              resolvedWidths.tableMinWidth,
            ),
          }
        : mergedStyle),
      ...logicalExtraStyle,
    };

    return (
      <table
        ref={tableRef}
        {...(windowPlan.isWindowed
          ? {
              'aria-rowcount': hasMoreRows
                ? -1
                : headerRowCount + (data?.length ?? 0),
            }
          : ariaRowCount != null
            ? {'aria-rowcount': ariaRowCount}
            : null)}
        {...(columnLayout == null
          ? null
          : {'aria-colcount': renderedColumns.length})}
        {...tableRenderProps.htmlProps}
        {...mergeProps(
          themeProps('table'),
          stylex.props(...tableRenderProps.xstyle, xstyle),
          [tableRenderProps.htmlProps.className, className]
            .filter(Boolean)
            .join(' ') || undefined,
          tableStyle,
        )}
        {...rest}
        {...(loadingFallback != null && {'aria-busy': true})}
        {...(isModuleActive && {
          // An active module has no caller role, but `role={undefined}` in
          // `rest` would remove the module's role.
          role: tableRenderProps.htmlProps.role,
          // A plugin whose rows allow more than one selection says so to the
          // active module's widget.
          ...(plugins.some(
            plugin => plugin.accessibility?.multiselectable === true,
          ) && {'aria-multiselectable': true}),
        })}
        {...(columnFocusProps && {
          onFocus: chainEventHandlers(
            tableRenderProps.htmlProps.onFocus,
            rest.onFocus,
            columnFocusProps.onFocus,
          ),
          onBlur: chainEventHandlers(
            tableRenderProps.htmlProps.onBlur,
            rest.onBlur,
            columnFocusProps.onBlur,
          ),
          onPointerDown: chainEventHandlers(
            tableRenderProps.htmlProps.onPointerDown,
            rest.onPointerDown,
            columnFocusProps.onPointerDown,
          ),
          onContextMenu: chainEventHandlers(
            tableRenderProps.htmlProps.onContextMenu,
            rest.onContextMenu,
            columnFocusProps.onContextMenu,
          ),
        })}>
        {children ? (
          children
        ) : (
          <>
            {hasColumns && hasGroupRows && (
              <colgroup>
                {headerGroups.renderColumns(
                  renderedColumns,
                  columnWidths,
                  columnLayout,
                )}
              </colgroup>
            )}
            {hasColumns && (
              <TableHeader>
                {groupHeaderRows}
                <RowComponent
                  {...headerRowRenderProps.htmlProps}
                  aria-rowindex={
                    windowPlan.isWindowed
                      ? headerRowCount
                      : headerRowRenderProps.htmlProps['aria-rowindex']
                  }
                  isHeaderRow
                  xstyle={headerRowRenderProps.xstyle}>
                  {headerRowRenderProps.children}
                </RowComponent>
              </TableHeader>
            )}
            <TableBody ref={runtime.setBody}>
              {hasData
                ? windowPlan.segments.flatMap<ReactNode>(segment => {
                    if (segment.type === 'gap') {
                      return [
                        <tr
                          key={`gap:${segment.start}:${segment.end}`}
                          aria-hidden="true">
                          <td
                            colSpan={mountedCellCount}
                            {...stylex.props(styles.spacer(segment.height))}
                          />
                        </tr>,
                      ];
                    }
                    const rows: ReactNode[] = [];
                    for (
                      let rowIndex = segment.start;
                      rowIndex < segment.end;
                      rowIndex++
                    ) {
                      const item = data[rowIndex];
                      const rowIdentity = identity[rowIndex];
                      // The row's stripe comes from its display index: the
                      // index skips expansion panels and stays right when
                      // the table is windowed or re-sorted. The provider
                      // sits outside the memoized row. A re-sort that keeps
                      // a row's cells still updates its stripe.
                      rows.push(
                        <TableRowPlacementContext
                          key={rowIdentity.reactKey}
                          value={bodyRowPlacement(rowIndex)}>
                          <MemoizedTableRow<T>
                            item={item}
                            rowIndex={rowIndex}
                            rowKey={rowIdentity.reactKey}
                            contextIdentity={rowIdentity}
                            renderContext={renderContext}
                            columns={renderedColumns}
                            plugins={elementPlugins}
                            textOverflow={textOverflow}
                            RowComponent={RowComponent}
                            CellComponent={CellComponent}
                            rowHeight={
                              windowPlan.isWindowed
                                ? config?.rowHeight
                                : undefined
                            }
                            columnLayout={columnLayout}
                            onRowFocus={
                              windowPlan.isWindowed
                                ? windowPlan.onRowFocus
                                : undefined
                            }
                            onRowBlur={
                              windowPlan.isWindowed
                                ? windowPlan.onRowBlur
                                : undefined
                            }
                            ariaRowIndex={
                              windowPlan.isWindowed
                                ? headerRowCount + rowIndex + 1
                                : ariaRowIndexingEnabled
                                  ? firstRowAriaIndex + rowIndex
                                  : undefined
                            }
                            cellFallback={cellFallback}
                            rowFallback={rowFallback}
                          />
                        </TableRowPlacementContext>,
                      );
                    }
                    return rows;
                  })
                : loadingFallback != null
                  ? loadingFallback.renderPlaceholderRows(
                      resolvedColumns as ReadonlyArray<
                        TableColumn<Record<string, unknown>>
                      >,
                      columnLayout,
                      RowComponent,
                      CellComponent,
                    )
                  : data != null &&
                    emptyState !== false &&
                    // While the first rows load, the default "no data" message
                    // would be wrong. Caller-owned empty content still shows.
                    !(isLoading && emptyState == null) && (
                      <tr>
                        <td colSpan={mountedCellCount}>
                          {emptyState ?? (
                            <EmptyState
                              title={t('@astryx.table.noData')}
                              isCompact
                            />
                          )}
                        </td>
                      </tr>
                    )}
            </TableBody>
          </>
        )}
      </table>
    );
  };
  // The column window is a component from the capability, so its hooks
  // stay behind it. Adding or removing the capability remounts the table.
  const ColumnWindow = columnsConfig?.windowing.Window;
  let tableElement: ReactNode =
    ColumnWindow == null ? (
      renderTable(undefined)
    ) : (
      <ColumnWindow
        capability={columnsConfig}
        input={{
          fallbackReason:
            sharedFallbackReason ??
            (textOverflowProp === 'wrap'
              ? 'explicit wrapped content is not fixed-height'
              : undefined),
          hasFixedHeightColumns,
          columns: sizedColumns,
          plugins,
          minWidth: mergedStyle.minWidth,
          hasRows: hasData,
          runtime,
        }}
        render={renderTable}
      />
    );

  // Wrap the <table> in a scroll container so it scrolls horizontally
  // when columns exceed the container width. This wrapper sits between
  // the <table> and transformTableContext, so plugin chrome (pagination,
  // toolbars) renders outside the scroll area.
  //
  // Before rendering the wrapper, run the plugin `transformScrollWrapper`
  // pipeline so plugins can attach a ref to the scroll container (scroll-aware
  // sticky shadows, virtualization) and inject before/after chrome.
  const scrollWrapperRenderProps = ScrollWrapper
    ? applyPlugins(
        elementPlugins,
        p => p.transformScrollWrapper,
        {
          htmlProps: {},
          xstyle: [],
        } satisfies ScrollWrapperRenderProps,
        renderContext,
      )
    : null;
  const scrollWrapperRef = useMergedRefs(
    runtime.setViewport,
    scrollWrapperRenderProps?.htmlProps.ref,
  );
  if (ScrollWrapper && scrollWrapperRenderProps) {
    tableElement = (
      <ScrollWrapper
        htmlProps={{
          ...scrollWrapperRenderProps.htmlProps,
          ref: scrollWrapperRef,
        }}
        xstyle={
          windowPlan.isWindowed
            ? [...scrollWrapperRenderProps.xstyle, styles.ownScrollAnchor]
            : scrollWrapperRenderProps.xstyle
        }
        beforeTable={scrollWrapperRenderProps.beforeTable}
        afterTable={scrollWrapperRenderProps.afterTable}>
        {tableElement}
      </ScrollWrapper>
    );
  }

  // Apply transformTableContext from each plugin.
  // Iterates in reverse so the first plugin in the array wraps outermost,
  // matching the mental model: plugins are listed in priority order, and
  // the first plugin's context provider encompasses all others.
  for (let i = elementPlugins.length - 1; i >= 0; i--) {
    const plugin = elementPlugins[i];
    if (plugin.transformTableContext) {
      try {
        tableElement = plugin.transformTableContext(tableElement);
      } catch (error) {
        devError('Table', 'Plugin threw in transformTableContext:', error);
      }
    }
  }

  const parentAppearance = use(TableContext);
  const effectiveAppearance = useMemo(
    () =>
      parentAppearance == null ? null : {...parentAppearance, textOverflow},
    [parentAppearance, textOverflow],
  );
  // The box does not depend on whether the rows window, so a fallback costs
  // rendering time, not layout.
  const isBlockViewport =
    mode === 'data' &&
    config != null &&
    ScrollWrapper != null &&
    isTableScrollWrapperOwned(ScrollWrapper);
  const runtimeValue = useMemo(
    () => ({
      ...runtime,
      isBlockViewport,
      hasWindowedRows: windowPlan.isWindowed,
      isLoadingAdmitted,
    }),
    [runtime, isBlockViewport, windowPlan.isWindowed, isLoadingAdmitted],
  );
  return (
    <TableRuntimeContext value={runtimeValue}>
      {effectiveAppearance == null ? (
        tableElement
      ) : (
        <TableContext value={effectiveAppearance}>{tableElement}</TableContext>
      )}
      {fallbacks != null && (
        <fallbacks.Status
          mode={mode}
          set={fallbacks}
          isOwnedElsewhere={isLoading}
        />
      )}
    </TableRuntimeContext>
  );
}

/**
 * The module in effect: the prop's module, then `null` as the default mode,
 * then the first plugin default in plugin order, then the default mode. A
 * module is an object with a known mode and a runtime.
 */
function resolveTableAccessibility<T extends Record<string, unknown>>(
  accessibility: unknown,
  plugins: ReadonlyArray<TablePlugin<T>>,
): TableAccessibilityModule | null {
  if (accessibility === null) {
    return null;
  }
  const candidates = [
    accessibility,
    ...plugins.map(plugin => plugin.accessibility?.defaultModule),
  ] as (Partial<TableAccessibilityModule> | null | undefined)[];
  return (
    (candidates.find(
      module =>
        typeof module?.plugin === 'function' &&
        (module.mode === 'grid' || module.mode === 'treeGrid'),
    ) as TableAccessibilityModule | undefined) ?? null
  );
}

/** Whether a value has the module shape. Development diagnostics read it. */
function isTableAccessibilityModule(
  value: unknown,
): value is TableAccessibilityModule {
  return value != null && resolveTableAccessibility(value, []) === value;
}

/**
 * BaseTable — an unstyled, generic `<table>` component.
 *
 * Supports data-driven rendering (via `data` + `columns`) and children mode.
 * Applies plugins as a transform pipeline over render props.
 * Accepts a `components` prop to render styled components instead of raw elements.
 *
 * @example
 * ```
 * <BaseTable
 *   data={[{ name: 'Alice', age: 30 }]}
 *   columns={[
 *     { key: 'name', header: 'Name' },
 *     { key: 'age', header: 'Age', width: pixel(80) },
 *   ]}
 * />
 * ```
 */
function BaseTableMount<T extends Record<string, unknown>>(
  props: BaseTableProps<T> & {ref?: Ref<HTMLTableElement>},
): ReactElement {
  // Adding or removing row windowing is a remount boundary: the window's
  // hooks come with its capability.
  const hasRowsWindowing =
    getTableRowsWindowing(
      resolveTableVirtualization(props.virtualization).rows,
    ) != null;
  // So is a change of the accessibility module's mode or runtime: the
  // runtime is a hook.
  const accessibilityModule = resolveTableAccessibility(
    props.accessibility,
    props.plugins ?? (EMPTY_PLUGINS as TablePlugin<T>[]),
  );
  const runtime = accessibilityModule?.plugin;
  const [[mountedRuntime, generation], setMounted] = useState<
    [typeof runtime, number]
  >([runtime, 0]);
  if (mountedRuntime !== runtime) {
    setMounted([runtime, generation + 1]);
  }
  return (
    <BaseTableInner
      key={`${hasRowsWindowing}:${accessibilityModule?.mode}:${generation}`}
      {...props}
      accessibility={accessibilityModule}
      {...(process.env.NODE_ENV === 'production'
        ? null
        : {accessibilityProp: props.accessibility})}
    />
  );
}

export const BaseTable = BaseTableMount as <T extends Record<string, unknown>>(
  props: BaseTableProps<T> & {ref?: Ref<HTMLTableElement>},
) => ReactElement;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
(BaseTable as any).displayName = 'BaseTable';
