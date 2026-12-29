// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file TableStickySectionsContext.ts
 * @input Shared context
 * @output TableStickySectionsContext: the styles and offsets of the Table's
 *   stuck sections
 * @position Internal to Table; its value comes from a useTableSticky
 *   capability, so the sticky styles load only with `sticky`
 */

import {createSharedContext} from '../utils/sharedContext';
import type {CSSProperties, RefCallback} from 'react';
import type {StyleXStyles} from '../theme/types';
import type {TableStickyHeaderParts} from './TableStickyHeaderContext';

export interface TableStickySections {
  headerOffset: number;
  footerOffset: number;
  /** Null when the header does not stick; `footer` likewise. */
  header: StyleXStyles[] | null;
  footer: StyleXStyles[] | null;
  headerParts: TableStickyHeaderParts | null;
  /** Scroll margins that keep a body row clear of the stuck sections. */
  bodyRow: Readonly<
    Record<'compact' | 'balanced' | 'spacious', StyleXStyles>
  > | null;
  headerRef: RefCallback<HTMLTableSectionElement> | null;
  footerRef: RefCallback<HTMLTableSectionElement> | null;
  wrapper: {
    squeezable: StyleXStyles;
    rowScroller: StyleXStyles;
    /** An inline style, for while only the columns scroll. */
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
