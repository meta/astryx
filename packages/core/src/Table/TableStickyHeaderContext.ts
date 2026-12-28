// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file TableStickyHeaderContext.ts
 * @input Shared context
 * @output TableStickyHeaderContext: inside a Header section that
 *   useTableStickySections makes sticky, the styles its rows and cells take
 * @position Internal to Table; TableHeader provides it, and TableRow and
 *   TableHeaderCell read it, so the section's surface reaches every header
 *   cell, a pinned one included
 */

import {createSharedContext} from '../utils/sharedContext';
import type {StyleXStyles} from '../theme/types';

export interface TableStickyHeaderParts {
  /** A header row: carries the section's surface down to its cells. */
  row: StyleXStyles;
  /** A header cell: its divider on its own surface. */
  cell: StyleXStyles;
  /** A header cell, after a plugin's styles: the section's surface. */
  cellSurface: StyleXStyles;
  /** A header cell, per density: the last row's end padding. */
  lastRowEnd: Readonly<
    Record<'compact' | 'balanced' | 'spacious', StyleXStyles>
  >;
}

export const TableStickyHeaderContext =
  createSharedContext<TableStickyHeaderParts | null>(
    'TableStickyHeaderContext',
    1,
    null,
  );
TableStickyHeaderContext.displayName = 'TableStickyHeaderContext';
