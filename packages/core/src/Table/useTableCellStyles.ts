// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file useTableCellStyles.ts
 * @input React, StyleX, TableContext, theme tokens
 * @output Exports shared cell styling utilities and the column divider style
 * @position Utility layer; consumed by TableCell, TableHeaderCell and the
 *   group header filler cell
 *
 * Consolidates the shared pattern of building divider style arrays
 * and merging consumer xstyle. Eliminates structural duplication
 * between body cells and header cells.
 *
 * SYNC: When modified, update these files to stay in sync:
 * - /packages/core/src/Table/TableCell.tsx
 * - /packages/core/src/Table/TableHeaderCell.tsx
 * - /packages/core/src/Table/plugins/headerGroups/headerGroupCells.tsx
 */

import {use} from 'react';
import * as stylex from '@stylexjs/stylex';
import {borderVars, colorVars} from '../theme/tokens.stylex';
import type {StyleXStyles} from '../theme/types';
import {TableContext, type TableContextValue} from './TableContext';

/**
 * The inline-end line every cell draws under `columns` and `grid` dividers.
 * Body, header and filler cells share it, so their column lines match.
 */
export const tableColumnDividerStyles = stylex.create({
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

/** The opaque surface shared by cells in a sticky header section. */
export const tableStickyHeaderBackgroundStyles = stylex.create({
  cell: {
    backgroundColor: `var(--table-sticky-background, ${colorVars['--color-background-card']})`,
  },
});

// =============================================================================
// Shared Style Builders
// =============================================================================

/**
 * Build the divider styles array for a cell based on context.
 * Shared between body cells and header cells — both apply row/column
 * dividers the same way.
 */
export function buildDividerStyles(
  ctx: TableContextValue,
  dividerRowStyle: StyleXStyles,
  dividerColumnStyle: StyleXStyles,
): StyleXStyles[] {
  const result: StyleXStyles[] = [];

  if (ctx.dividers === 'rows' || ctx.dividers === 'grid') {
    result.push(dividerRowStyle);
  }

  if (ctx.dividers === 'columns' || ctx.dividers === 'grid') {
    result.push(dividerColumnStyle);
  }

  return result;
}

/**
 * Merge consumer xstyle (single or array) into a styles array.
 * Handles the polymorphic xstyle prop that both cell components accept.
 */
export function mergeXStyle(
  styles: StyleXStyles[],
  xstyle: StyleXStyles | StyleXStyles[] | undefined,
): StyleXStyles[] {
  if (!xstyle) {
    return styles;
  }
  if (Array.isArray(xstyle)) {
    return [...styles, ...xstyle];
  }
  return [...styles, xstyle];
}

/**
 * Read the TableContext. Returns null when outside Table,
 * signaling that the component should render unstyled.
 */
export function useTableContext(): TableContextValue | null {
  return use(TableContext);
}
