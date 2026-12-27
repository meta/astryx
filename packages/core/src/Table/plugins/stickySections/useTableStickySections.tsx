// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file useTableStickySections.tsx
 * @input React, StyleX, Table plugin types
 * @output useTableStickySections hook and UseTableStickySectionsConfig type
 * @position Sticky header and footer plugin; consumed by Table via plugins
 *
 * SYNC: When modified, update these files to stay in sync:
 * - /packages/core/src/Table/useTableStickySections.doc.mjs
 * - /packages/core/src/Table/index.ts (exports)
 */

import {useMemo, type FocusEvent, type ReactNode} from 'react';
import * as stylex from '@stylexjs/stylex';
import type {ScrollWrapperRenderProps, TablePlugin} from '../../types';
import {
  TableStickySectionsContext,
  type TableStickySections,
} from '../../TableStickySectionsContext';

export interface UseTableStickySectionsConfig {
  /**
   * Whether the header sticks to the block-start edge of the nearest scroll
   * container.
   * @default true
   */
  isHeaderSticky?: boolean;
  /**
   * Whether a TableFooter sticks to the block-end edge of the nearest scroll
   * container.
   * @default false
   */
  isFooterSticky?: boolean;
  /**
   * Pixels between the scroll container's block-start edge and the stuck
   * header, for a sticky bar before the Table.
   * @default 0
   */
  headerOffset?: number;
  /**
   * Pixels between the scroll container's block-end edge and the stuck
   * footer.
   * @default 0
   */
  footerOffset?: number;
}

// The header and pinned cells stack inside the Table, so a shell's bar and an
// app's own layers keep their place above a stuck section. The region drops
// its scroll-edge fade: a mask makes it a backdrop root, and the stuck
// cells' blur then no longer sees the rows that pass under them.
const wrapperStyles = stylex.create({
  isolated: {
    isolation: 'isolate',
    mask: 'none',
  },
});

/**
 * Focus that lands under a stuck header or footer scrolls until the focused
 * element sits clear of it and of its offset. Browsers bring focus into view
 * but do not know that the section covers part of it. Only a section that is
 * stuck, away from its own place at the Table's edge, counts.
 */
function keepClearOfStuckSections(
  event: FocusEvent<HTMLDivElement>,
  sections: TableStickySections,
): void {
  const target = event.target as HTMLElement;
  const region = event.currentTarget;
  const table = region.querySelector('table');
  // Focus on the region, in the header or footer, or in a layer a row opens,
  // is not a row's. A layer around the whole Table contains the region.
  const owner = target.closest('thead, tfoot, dialog, [popover]');
  if (table == null || target === region || owner?.contains(region) === false) {
    return;
  }
  const tableBox = table.getBoundingClientRect();
  const head = table.tHead?.getBoundingClientRect();
  const foot = table.tFoot?.getBoundingClientRect();
  const headMargin =
    head != null && head.top > tableBox.top + 0.5
      ? head.height + sections.headerOffset
      : 0;
  const footMargin =
    foot != null && foot.bottom < tableBox.bottom - 0.5
      ? foot.height + sections.footerOffset
      : 0;
  if (headMargin === 0 && footMargin === 0) {
    return;
  }
  const {style} = target;
  style.scrollMarginTop = `${headMargin}px`;
  style.scrollMarginBottom = `${footMargin}px`;
  target.scrollIntoView({block: 'nearest', inline: 'nearest'});
  style.scrollMarginTop = style.scrollMarginBottom = '';
}

/**
 * Returns a TablePlugin that makes the Table's header, and optionally its
 * footer, stick to the nearest scroll container. Works with data and with a
 * Table built from parts.
 */
export function useTableStickySections<
  T extends Record<string, unknown> = Record<string, unknown>,
>({
  isHeaderSticky = true,
  isFooterSticky = false,
  headerOffset = 0,
  footerOffset = 0,
}: UseTableStickySectionsConfig = {}): TablePlugin<T> {
  return useMemo((): TablePlugin<T> => {
    const sections: TableStickySections = {
      isHeaderSticky,
      isFooterSticky,
      headerOffset,
      footerOffset,
    };
    const isActive = isHeaderSticky || isFooterSticky;
    return {
      transformTableContext(children: ReactNode) {
        return (
          <TableStickySectionsContext value={sections}>
            {children}
          </TableStickySectionsContext>
        );
      },
      transformScrollWrapper(
        props: ScrollWrapperRenderProps,
      ): ScrollWrapperRenderProps {
        if (!isActive) {
          return props;
        }
        const {onFocus} = props.htmlProps;
        return {
          ...props,
          htmlProps: {
            ...props.htmlProps,
            onFocus: (event: FocusEvent<HTMLDivElement>) => {
              onFocus?.(event);
              keepClearOfStuckSections(event, sections);
            },
          },
          xstyle: [...props.xstyle, wrapperStyles.isolated],
        };
      },
    };
  }, [isHeaderSticky, isFooterSticky, headerOffset, footerOffset]);
}
