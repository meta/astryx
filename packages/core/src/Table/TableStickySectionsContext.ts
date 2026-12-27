// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file TableStickySectionsContext.ts
 * @input Shared context
 * @output TableStickySectionsContext: which of the Table's header and footer
 *   stick, and their offsets in pixels
 * @position Internal to Table; useTableStickySections provides it, and
 *   TableHeader, TableHeaderCell and TableFooter read it
 */

import {createSharedContext} from '../utils/sharedContext';

export interface TableStickySections {
  isHeaderSticky: boolean;
  isFooterSticky: boolean;
  headerOffset: number;
  footerOffset: number;
}

export const TableStickySectionsContext =
  createSharedContext<TableStickySections | null>(
    'TableStickySectionsContext',
    1,
    null,
  );
TableStickySectionsContext.displayName = 'TableStickySectionsContext';
