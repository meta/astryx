// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file TableStickySectionsContext.ts
 * @input Shared context
 * @output TableStickySectionsContext: which of the Table's header and footer
 *   stick, their offsets in pixels, and the ready styles that make them stick
 * @position Internal to Table; useTableStickySections provides it, so the
 *   sticky styles load only with the plugin. Table, TableHeader and
 *   TableFooter read it
 */

import {createSharedContext} from '../utils/sharedContext';
import type {StyleXStyles} from '../theme/types';
import type {TableStickyHeaderParts} from './TableStickyHeaderContext';

export interface TableStickySections {
  isHeaderSticky: boolean;
  isFooterSticky: boolean;
  headerOffset: number;
  footerOffset: number;
  /** The stuck Header section's styles, or null when it does not stick. */
  header: StyleXStyles[] | null;
  /** The stuck Footer section's styles, or null when it does not stick. */
  footer: StyleXStyles[] | null;
  /** What a stuck Header section passes to its rows and cells. */
  headerParts: TableStickyHeaderParts | null;
}

export const TableStickySectionsContext =
  createSharedContext<TableStickySections | null>(
    'TableStickySectionsContext',
    1,
    null,
  );
TableStickySectionsContext.displayName = 'TableStickySectionsContext';
