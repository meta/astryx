// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file index.ts
 * @input Imports from Table component files
 * @output Exports all Table components, types, and utilities
 * @position Component entry point; re-exported by /packages/core/src/index.ts
 *
 * SYNC: When modified, update this header and /packages/core/src/Table/Table.doc.mjs
 */

import type {IconName} from '../Icon';
import type {TableRowStatusColor} from './plugins/rowStatus/useTableRowStatus';

/** Stable custom row-status marker contract. */
export interface TableRowStatus {
  color: TableRowStatusColor | (string & {});
  icon?: IconName;
  label: string;
}

/** Semantic row outcome resolved through the active theme. */
export interface TableSemanticRowStatus {
  status: 'success' | 'warning' | 'error';
  color?: never;
  icon?: never;
  label: string;
}

export {Table} from './Table';
export {
  useTableColumnsVirtualization,
  useTableRowsVirtualization,
} from './plugins/virtualization';
export type {
  UseTableColumnsVirtualizationConfig,
  UseTableRowsVirtualizationConfig,
  TableVirtualizationCapability,
} from './plugins/virtualization';
export {TableRow} from './TableRow';
export {TableCell} from './TableCell';
export {TableHeaderCell} from './TableHeaderCell';
export {TableHeader} from './TableHeader';
export {TableBody} from './TableBody';
export {TableFooter} from './TableFooter';
export {TableContext} from './TableContext';
export {TableSelectionToolbar} from './TableSelectionToolbar';
export {useTableSelection} from './plugins/selection';
export {useTableSelectionState} from './plugins/selection';
export {useTableSortable} from './plugins/sortable';
export {useTableSortableState} from './plugins/sortable';
export {useTablePagination, paginateData} from './plugins/pagination';
export {useTableColumnSettings} from './plugins/columnSettings';
export {useTableColumnSettingsState} from './plugins/columnSettings';
export {useTableColumnResize} from './plugins/columnResize';
export {useTableStickyColumns} from './plugins/stickyColumns';
export {useTableHeaderGroups} from './plugins/headerGroups';
export {useTableGroupedRows} from './plugins/groupedRows';
export {tableAccessibilityGrid} from './plugins/accessibility';
export {useTableRowIndex} from './plugins/rowIndex';
export {useTableInfiniteScroll} from './plugins/infiniteScroll';
export {useTableLoadingState} from './plugins/loadingState';
export {useTableCellPlaceholder} from './plugins/cellPlaceholder';
export {useTableErrorBoundary} from './plugins/errorBoundary';
export {useTableRowStatus} from './plugins/rowStatus';
export {useTableRowExpansion} from './plugins/rowExpansion';
export {useTableTreeData, useTableTreeState} from './plugins/tree';
export {resolveContextActions} from './tableContextMenu';
export {
  useTableFiltering,
  useTableFilterState,
  toSearchFilters,
} from './plugins/filtering';
export {useBaseTablePlugins} from './useBaseTablePlugins';
export {
  proportional,
  pixel,
  generateColumns,
  resolveColumnWidths,
  DEFAULT_MIN_COLUMN_WIDTH,
} from './columnUtils';
export type {
  TableColumn,
  TableColumnHeaderGroup,
  TableColumnAlign,
  TableVerticalAlign,
  ColumnWidth,
  ProportionalWidth,
  PixelWidth,
  TablePlugin,
  TablePluginAccessibility,
  TableAccessibilityModule,
  TableAccessibilityMode,
  TableContextAction,
  TableContextActions,
  TableRenderProps,
  HeaderRowRenderProps,
  HeaderCellRenderProps,
  BodyRowRenderProps,
  BodyCellRenderProps,
  ScrollWrapperRenderProps,
  BaseTableProps,
  TableRenderContext,
  TableRowContext,
  TablePluginRenderState,
} from './types';
export type {
  TableProps,
  TableDensity,
  TableDividers,
  TableTextOverflow,
} from './Table';
export type {TableRowProps} from './TableRow';
export type {TableCellProps} from './TableCell';
export type {TableHeaderCellProps} from './TableHeaderCell';
export type {TableHeaderProps} from './TableHeader';
export type {TableBodyProps} from './TableBody';
export type {TableFooterProps} from './TableFooter';
export type {TableContextValue} from './TableContext';
export type {TableSelectionToolbarProps} from './TableSelectionToolbar';
export type {UseTableSelectionConfig} from './plugins/selection';
export type {
  TableSelectionState,
  UseTableSelectionStateConfig,
  UseTableSelectionStateResult,
} from './plugins/selection';
export type {
  UseTableSortableConfig,
  UseTableSortableStateConfig,
  UseTableSortableStateResult,
  TableSortComparator,
  TableSortDirection,
  TableSortEntry,
  TableSortState,
} from './plugins/sortable';
export type {
  TableSortableColumnConfig,
  TableSortButtonDataAttributes,
} from './types';
export type {UseTablePaginationConfig} from './plugins/pagination';
export type {
  UseTableColumnSettingsConfig,
  ColumnSettingsOption,
} from './plugins/columnSettings';
export type {
  UseTableColumnSettingsStateConfig,
  UseTableColumnSettingsStateReturn,
} from './plugins/columnSettings';
export type {UseTableColumnResizeConfig} from './plugins/columnResize';
export type {UseTableStickyColumnsConfig} from './plugins/stickyColumns';
export type {UseTableRowExpansionConfig} from './plugins/rowExpansion';
export type {UseTableRowIndexConfig} from './plugins/rowIndex';
export type {UseTableInfiniteScrollConfig} from './plugins/infiniteScroll';
export type {UseTableLoadingStateConfig} from './plugins/loadingState';
export type {UseTableCellPlaceholderConfig} from './plugins/cellPlaceholder';
export type {UseTableErrorBoundaryConfig} from './plugins/errorBoundary';
export type {
  UseTableGroupedRowsConfig,
  UseTableGroupedRowsResult,
} from './plugins/groupedRows';
export type {UseTableRowStatusConfig} from './plugins/rowStatus';
export type {
  TableTreeRowMeta,
  UseTableTreeDataConfig,
  UseTableTreeStateConfig,
  UseTableTreeStateResult,
} from './plugins/tree';
export type {
  UseTableFilteringConfig,
  TableFilterState,
  TableFilterVariant,
  TableFilterValue,
  TableFilterFieldRef,
} from './plugins/filtering';
