// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file TableStickySectionsContext.ts
 * @input Shared context
 * @output TableStickySectionsContext: which of the Table's header and footer
 *   stick, their offsets in pixels, and the ready styles that make them stick
 * @position Internal to Table; Table provides the value a useTableSticky
 *   capability carries, so the sticky styles load only with `sticky`.
 *   Table, TableHeader, TableFooter and TableRow read it
 */

import {createSharedContext} from '../utils/sharedContext';
import type {CSSProperties, RefCallback} from 'react';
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
  /** A body row's scroll margins, per density, or null. */
  bodyRow: Readonly<
    Record<'compact' | 'balanced' | 'spacious', StyleXStyles>
  > | null;
  /** Measures a stuck Header section for the body rows' scroll margins. */
  headerRef: RefCallback<HTMLTableSectionElement> | null;
  /** Measures a stuck Footer section for the body rows' scroll margins. */
  footerRef: RefCallback<HTMLTableSectionElement> | null;
  /** The scroll region's styles while a section sticks. */
  wrapper: {
    /** The floor that lets a layout squeeze the Table. */
    squeezable: StyleXStyles;
    /** While the region scrolls its rows. */
    rowScroller: StyleXStyles;
    /** While only the columns scroll (an inline style; see Table). */
    clipBlock: CSSProperties;
  };
}

export const TableStickySectionsContext =
  createSharedContext<TableStickySections | null>(
    'TableStickySectionsContext',
    1,
    null,
  );
TableStickySectionsContext.displayName = 'TableStickySectionsContext';
