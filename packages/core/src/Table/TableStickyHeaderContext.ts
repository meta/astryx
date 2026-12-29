// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file TableStickyHeaderContext.ts
 * @input Shared context
 * @output TableStickyHeaderContext: the styles a stuck Header section's rows
 *   and cells take
 * @position Internal to Table; provided by TableHeader
 */

import {createSharedContext} from '../utils/sharedContext';
import type {StyleXStyles} from '../theme/types';

export interface TableStickyHeaderParts {
  row: StyleXStyles;
  cell: StyleXStyles;
  /** Applied after a plugin's styles, so a pinned cell takes it too. */
  cellSurface: StyleXStyles;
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
