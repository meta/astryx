// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file TableCell.tsx
 * @input React, StyleX, TableContext, theme tokens, useTableCellStyles
 * @output Exports TableCell component, TableCellProps
 * @position Sub-component; used inside Table children mode
 *
 * SYNC: When modified, update:
 * - /packages/core/src/Table/Table.doc.mjs
 * - /packages/core/src/Table/index.ts
 * - /packages/cli/assets/templates/blocks/components/Table/ (showcase blocks)
 */

import type {ReactNode} from 'react';
import type {BaseProps} from '../BaseProps';
import * as stylex from '@stylexjs/stylex';
import {
  borderVars,
  colorVars,
  spacingVars,
  typeScaleVars,
} from '../theme/tokens.stylex';
import type {StyleXStyles} from '../theme/types';
import type {TableContextActions} from './types';
import {
  hasTableContextActions,
  wrapInTableContextMenu,
} from './tableContextMenu';
import {
  overflowStyles,
  wrapStyles,
  containerEdgeStyles,
  tableRowMarker,
} from './table.stylex';
import {
  useTableContext,
  buildDividerStyles,
  mergeXStyle,
} from './useTableCellStyles';
import {mergeProps} from '../utils/mergeProps';
import {glidingDividerStyles} from './glidingDivider';
import {themeProps} from '../utils/themeProps';

/** Props for TableCell — thin `<td>` wrapper */
export interface TableCellProps extends BaseProps<HTMLTableCellElement> {
  /** Ref forwarded to the root element */
  ref?: React.Ref<HTMLTableCellElement>;
  /** Specifies which cells this cell relates to (used on `<td>` acting as a row header). */
  scope?: 'col' | 'row' | 'colgroup' | 'rowgroup';
  /** Space-separated list of header cell IDs this cell is described by. */
  headers?: string;
  /** Number of columns this cell spans. Standard HTML `<td>` attribute. */
  colSpan?: number;
  /** Number of rows this cell spans. Standard HTML `<td>` attribute. */
  rowSpan?: number;
  children?: ReactNode;
  /**
   * StyleX styles for layout customization (margins, positioning, sizing).
   * Must be a `stylex.create()` value — not an inline style object.
   */
  xstyle?: StyleXStyles | StyleXStyles[];
  /**
   * Right-click actions rendered as a context menu around the cell content.
   * The cell owns the wrapper so it controls how the menu interacts with its
   * padding / content. Empty or undefined renders no menu.
   */
  contextMenuActions?: TableContextActions;
}

const densityStyles = stylex.create({
  compact: {
    paddingBlock: spacingVars['--spacing-1'],
    paddingInline: spacingVars['--spacing-2'],
    fontSize: typeScaleVars['--text-body-size'],
    lineHeight: typeScaleVars['--text-body-leading'],
    boxSizing: 'border-box',
  },
  balanced: {
    paddingBlock: spacingVars['--spacing-2'],
    paddingInline: spacingVars['--spacing-3'],
    fontSize: typeScaleVars['--text-body-size'],
    lineHeight: typeScaleVars['--text-body-leading'],
    boxSizing: 'border-box',
  },
  spacious: {
    paddingBlock: spacingVars['--spacing-3'],
    paddingInline: spacingVars['--spacing-4'],
    fontSize: typeScaleVars['--text-body-size'],
    lineHeight: typeScaleVars['--text-body-leading'],
    boxSizing: 'border-box',
  },
});

// When a cell owns a context menu, its padding moves from the `<td>` onto the
// right-click trigger wrapper so the *entire* cell (padding included) opens the
// menu. Without this, right-clicking the padding ring near a cell edge falls
// through to the browser's native menu. These styles set the `<td>`'s own
// padding to 0, so the browser's default cell padding does not add to the
// trigger's. The container edge styles that follow keep the edge inset.
const densityTextStyles = stylex.create({
  compact: {
    paddingBlock: 0,
    paddingInline: 0,
    fontSize: typeScaleVars['--text-body-size'],
    lineHeight: typeScaleVars['--text-body-leading'],
    boxSizing: 'border-box',
  },
  balanced: {
    paddingBlock: 0,
    paddingInline: 0,
    fontSize: typeScaleVars['--text-body-size'],
    lineHeight: typeScaleVars['--text-body-leading'],
    boxSizing: 'border-box',
  },
  spacious: {
    paddingBlock: 0,
    paddingInline: 0,
    fontSize: typeScaleVars['--text-body-size'],
    lineHeight: typeScaleVars['--text-body-leading'],
    boxSizing: 'border-box',
  },
});

const densityPaddingStyles = stylex.create({
  compact: {
    paddingBlock: spacingVars['--spacing-1'],
    paddingInline: spacingVars['--spacing-2'],
  },
  balanced: {
    paddingBlock: spacingVars['--spacing-2'],
    paddingInline: spacingVars['--spacing-3'],
  },
  spacious: {
    paddingBlock: spacingVars['--spacing-3'],
    paddingInline: spacingVars['--spacing-4'],
  },
});

// The trigger wrapper spans the cell's inline size so a right-click across the
// cell opens the menu. It carries the density padding relocated off the `<td>`.
// Its height:100% does not resolve against a row that is taller than the
// cell's content, so there it keeps its content height.
const triggerFillStyles = stylex.create({
  fill: {
    display: 'block',
    boxSizing: 'border-box',
    blockSize: '100%',
    inlineSize: '100%',
  },
});

const contextMenuCellStyles = stylex.create({
  cell: {
    blockSize: '100%',
  },
});

const dividerRowStyles = stylex.create({
  cell: {
    // The width this cell's divider draws, for a pinned cell's own divider
    // to match (plugins/stickyColumns). Private plumbing, not a theme API.
    '--_table-row-divider-width': {
      default: `var(--_table-open-row-divider-width, ${borderVars['--border-width']})`,
      [stylex.when.ancestor(':last-child', tableRowMarker)]: '0px',
    },
    borderBottomWidth: {
      // An open row expansion sets --_table-open-row-divider-width to 0 on
      // its row: its panel carries the divider below the row
      // (plugins/rowExpansion), so the row and its panel read as one unit.
      default: `var(--_table-open-row-divider-width, ${borderVars['--border-width']})`,
      // Skip border on cells in the last body row to avoid a
      // redundant line at the bottom of the table.
      // Scoped to tableRowMarker so only the parent <tr> is checked —
      // without the scope, <tbody> (also a :last-child) would match
      // and suppress borders on every row.
      [stylex.when.ancestor(
        ':last-child:not([data-table-final-row="false"])',
        tableRowMarker,
      )]: '0',
      [stylex.when.ancestor('[data-table-final-row="true"]', tableRowMarker)]:
        '0',
    },
    borderBottomStyle: 'solid',
    borderBottomColor: colorVars['--color-border'],
  },
});

const dividerColumnStyles = stylex.create({
  cell: {
    borderInlineEndWidth: {
      default: borderVars['--border-width'],
      ':last-child': '0',
    },
    // A pinned cell draws this divider itself (useTableStickyColumns).
    '--_table-column-divider-width': {
      default: borderVars['--border-width'],
      ':last-child': '0px',
    },
    borderInlineEndStyle: 'solid',
    borderInlineEndColor: colorVars['--color-border'],
  },
});

const verticalAlignStyles = stylex.create({
  middle: {
    verticalAlign: 'middle',
  },
  top: {
    verticalAlign: 'top',
  },
  bottom: {
    verticalAlign: 'bottom',
  },
});

/**
 * TableCell — a `<td>` wrapper for children/streaming mode.
 *
 * When used inside `<Table>`, inherits styling from the table context
 * (density padding, divider borders). When used standalone, renders a plain `<td>`.
 *
 * @example
 * ```
 * <TableRow>
 *   <TableCell>Alice</TableCell>
 *   <TableCell>30</TableCell>
 * </TableRow>
 * ```
 */
export function TableCell({
  children,
  xstyle,
  ref,
  className: incomingClassName,
  style: incomingStyle,
  contextMenuActions,
  ...props
}: TableCellProps) {
  const ctx = useTableContext();

  const hasContextMenu = hasTableContextActions(contextMenuActions);

  // When the cell owns a context menu, its density padding is relocated onto
  // the right-click trigger wrapper (see `content` below) so the entire cell —
  // padding included — opens the menu. Otherwise padding lives on the `<td>`.
  const cellStyles: StyleXStyles[] = ctx
    ? [
        hasContextMenu
          ? densityTextStyles[ctx.density]
          : densityStyles[ctx.density],
        ctx.textOverflow === 'truncate' ? overflowStyles.cell : wrapStyles.cell,
        containerEdgeStyles[ctx.density],
        verticalAlignStyles[ctx.verticalAlign],
        ...buildDividerStyles(
          ctx,
          dividerRowStyles.cell,
          dividerColumnStyles.cell,
        ),
        ...(hasContextMenu ? [contextMenuCellStyles.cell] : []),
        // While a glide moves the row, its divider moves with it.
        glidingDividerStyles.cell,
      ]
    : [];

  // The cell owns the context-menu wrapper so it controls how the menu
  // interacts with its padding / content. No-op when no actions. When actions
  // exist we make the trigger fill the cell and carry the density padding so a
  // right-click anywhere in the cell (including the padding ring) opens it.
  const triggerXstyle =
    hasContextMenu && ctx
      ? [triggerFillStyles.fill, densityPaddingStyles[ctx.density]]
      : hasContextMenu
        ? triggerFillStyles.fill
        : undefined;
  const content = wrapInTableContextMenu(
    children,
    contextMenuActions,
    triggerXstyle,
  );

  return (
    <td
      ref={ref}
      {...props}
      {...mergeProps(
        themeProps('table-cell', {density: ctx?.density}),
        stylex.props(...mergeXStyle(cellStyles, xstyle)),
        incomingClassName,
        incomingStyle,
      )}>
      {content}
    </td>
  );
}

TableCell.displayName = 'TableCell';
