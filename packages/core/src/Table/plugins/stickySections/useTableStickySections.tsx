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
import {borderVars, colorVars} from '../../../theme/tokens.stylex';
import {stickyEdgeStyles} from '../../../privateAttributes/scrollHost.stylex';
import {tableRowMarker} from '../../table.stylex';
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
// app's own layers keep their place above a stuck section.
const wrapperStyles = stylex.create({
  isolated: {
    isolation: 'isolate',
  },
});

// A stuck section sits on a solid surface: the sticky background pinned
// columns use, else the card color. A theme restyles it with
// `backgroundColor` on `table-header` or `table-footer`. Header rows and
// cells, pinned ones included, take the header's surface. Under collapsed
// borders a stuck cell's border stays behind with the grid, so an inset
// shadow on the cell, and a line in the footer's own background, draw the
// dividers. The border keeps its width, so the layout does not move.
const sectionStyles = stylex.create({
  header: {
    position: 'sticky',
    zIndex: 3,
    backgroundColor: {
      default: `var(--table-sticky-background, ${colorVars['--color-background-card']})`,
      '@media (forced-colors: active)': 'Canvas',
    },
  },
  footer: {
    position: 'sticky',
    zIndex: 2,
    backgroundColor: {
      default: `var(--table-sticky-background, ${colorVars['--color-background-card']})`,
      '@media (forced-colors: active)': 'Canvas',
    },
    backgroundImage: `linear-gradient(${colorVars['--color-border']}, ${colorVars['--color-border']})`,
    backgroundSize: `100% ${borderVars['--border-width']}`,
    backgroundRepeat: 'no-repeat',
  },
  surface: {
    backgroundColor: 'inherit',
  },
  headerCell: {
    // The seam layer below is placed against the cell, not the sticky
    // section (Firefox places it against the nearest positioned ancestor).
    // A pinned cell's own sticky position comes later and wins.
    position: {
      default: null,
      [stylex.when.ancestor(':not(:last-child)', tableRowMarker)]: 'relative',
    },
    boxShadow: `inset 0 calc(-1 * ${borderVars['--border-width']}) 0 ${colorVars['--color-border']}`,
    borderBottomColor: 'transparent',
    '--_table-row-divider-width': '0px',
    // A table paints a row group's surface only under its cells, so at a
    // fractional row edge the rows under a stuck header could show through
    // between two header rows. In every header row but the last, a layer in
    // the cell's own surface reaches over that edge. The last row has no
    // layer, so nothing paints below the header. A pinned cell paints its
    // own layer there.
    '::before': {
      content: {
        default: null,
        [stylex.when.ancestor(':not(:last-child)', tableRowMarker)]: '""',
      },
      position: 'absolute',
      insetInline: 0,
      insetBlockStart: 0,
      // Only between header rows: in the last row a pinned cell's own layer
      // keeps its place, so nothing reaches below the header.
      insetBlockEnd: {
        default: null,
        [stylex.when.ancestor(':not(:last-child)', tableRowMarker)]:
          `calc(-2 * ${borderVars['--border-width']})`,
      },
      zIndex: -1,
      backgroundColor: 'inherit',
      pointerEvents: 'none',
    },
  },
});

const HEADER_PARTS = {
  row: sectionStyles.surface,
  cell: sectionStyles.headerCell,
  cellSurface: sectionStyles.surface,
};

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
      header: isHeaderSticky
        ? [
            sectionStyles.header,
            stickyEdgeStyles.top(
              `${headerOffset}px`,
              `calc(${headerOffset}px - var(--container-padding-block-start, 0px))`,
            ),
          ]
        : null,
      footer: isFooterSticky
        ? [
            sectionStyles.footer,
            stickyEdgeStyles.bottom(
              `${footerOffset}px`,
              `calc(${footerOffset}px - var(--container-padding-block-end, 0px))`,
            ),
          ]
        : null,
      headerParts: isHeaderSticky ? HEADER_PARTS : null,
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
