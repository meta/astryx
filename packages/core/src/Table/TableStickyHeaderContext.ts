// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file TableStickyHeaderContext.ts
 * @input Shared context
 * @output TableStickyHeaderContext: true inside a Header section that
 *   useTableStickySections makes sticky
 * @position Internal to Table; TableHeader provides it, and TableRow and
 *   TableHeaderCell read it so the section's surface carries down to every
 *   header cell, a pinned one included
 */

import {createSharedContext} from '../utils/sharedContext';

export const TableStickyHeaderContext = createSharedContext<boolean>(
  'TableStickyHeaderContext',
  1,
  false,
);
TableStickyHeaderContext.displayName = 'TableStickyHeaderContext';
