// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file useTableSticky.tsx
 * @input React, StyleX, the shared resize observer, Table plugin types
 * @output useTableSticky hook and UseTableStickyConfig type
 * @position Sticky header and footer capability for `Table.sticky`
 *
 * SYNC: When modified, update these files to stay in sync:
 * - /packages/core/src/Table/useTableSticky.doc.mjs
 * - /packages/core/src/Table/index.ts (exports)
 */

import {useMemo, type FocusEvent} from 'react';
import * as stylex from '@stylexjs/stylex';
import type {ScrollWrapperRenderProps} from '../../types';
import {
  borderVars,
  colorVars,
  spacingVars,
  typeScaleVars,
} from '../../../theme/tokens.stylex';
import {observeResizeAfterLayout} from '../../../utils/sharedResizeObserver';
import {stickyEdgeStyles} from '../../../privateAttributes/scrollHost.stylex';
import {tableRowMarker} from '../../table.stylex';
import type {TableStickySections} from '../../TableStickySectionsContext';
import {
  STICKY_CAPABILITY,
  type TableStickyCapability,
  type TableStickyParts,
} from '../../tableStickyCapability';

export interface UseTableStickyConfig {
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

const wrapperStyles = stylex.create({
  // Keeps the sections' z-indexes inside the Table, so an app bar needs only a
  // z-index of 1 to stay above them.
  isolated: {
    isolation: 'isolate',
  },
  // A set min-height lets a flex or grid layout squeeze the Table, and the
  // floor keeps it usable beside content that cannot shrink. A Table with
  // fewer than three rows can be shorter than the floor, so it takes none.
  squeezable: {
    minHeight: {
      default: null,
      ':has(tbody > tr:nth-child(3))': '96px',
    },
  },
  // While the region scrolls the rows, it is the stuck header's nearest
  // scroller, so a padded host around it no longer moves the header.
  rowScroller: {
    '--container-padding-block-start': '0px',
    '--container-padding-block-end': '0px',
  },
});

// While only the columns scroll, a browser that keeps `clip` beside `auto`
// (Chrome 156 and later) makes the region no block scroll container, so the
// sections stick to the scroller around the Table. Others compute it as
// `hidden`, and the sections stay in flow.
const CLIP_BLOCK = Object.freeze({overflowY: 'clip'} as const);

const WRAPPER = Object.freeze({
  squeezable: wrapperStyles.squeezable,
  rowScroller: wrapperStyles.rowScroller,
  clipBlock: CLIP_BLOCK,
});

const bodyRowStyles = stylex.create({
  margins: (start: string, end: string) => ({
    scrollMarginBlockStart: start,
    scrollMarginBlockEnd: end,
  }),
});
const HEADER_SIZE = '--_table-sticky-header-size';
const FOOTER_SIZE = '--_table-sticky-footer-size';
// Stands in for the header's size until it is measured, as on a
// server-rendered page opened at a `#link`.
function oneRowHeader(padding: string): string {
  return `calc(${typeScaleVars['--text-label-leading']} * ${typeScaleVars['--text-label-size']} + 2 * ${padding} + ${borderVars['--border-width']} / 2)`;
}
const ONE_ROW_HEADER = {
  compact: oneRowHeader(spacingVars['--spacing-1']),
  balanced: oneRowHeader(spacingVars['--spacing-2']),
  spacious: oneRowHeader(spacingVars['--spacing-3']),
};

/** A ref callback that keeps a section's height in a property on the table. */
function measureSection(property: string) {
  return (section: HTMLTableSectionElement | null) => {
    const table = section?.parentElement;
    if (section == null || table == null) {
      return undefined;
    }
    // The layout size, not a client rect: a transform, such as a dialog's
    // entrance, scales the rect but not the margin. `offsetHeight` rounds, so
    // it is the last resort.
    const write = (entry: ResizeObserverEntry | null) => {
      const height =
        entry?.borderBoxSize?.[0]?.blockSize ||
        parseFloat(getComputedStyle(section).height) ||
        section.offsetHeight;
      table.style.setProperty(property, `${height}px`);
    };
    const stop = observeResizeAfterLayout(section, write);
    if (stop == null) {
      write(null);
    }
    return () => {
      stop?.();
      table.style.removeProperty(property);
    };
  };
}
const MEASURE_HEADER = measureSection(HEADER_SIZE);
const MEASURE_FOOTER = measureSection(FOOTER_SIZE);

// Under collapsed borders a stuck cell's border stays behind with the grid, so
// an inset shadow on the header cell, and a line in the footer's background,
// draw the dividers.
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
    boxShadow: `inset 0 calc(-1 * ${borderVars['--border-width']}) 0 ${colorVars['--color-border']}`,
    borderBottomColor: 'transparent',
    // A transparent collapsed border would leave a band that shows the rows
    // under the header.
    borderBottomWidth: 0,
    '--_table-row-divider-width': '0px',
  },
});

// The last header row takes back the half border it gave up as end padding, so
// the header is as tall as without `sticky`.
const halfBorder = `${borderVars['--border-width']} / 2`;
const lastRowEndStyles = stylex.create({
  compact: {
    paddingBlockEnd: {
      default: null,
      [stylex.when.ancestor(':last-child', tableRowMarker)]:
        `calc(${spacingVars['--spacing-1']} + ${halfBorder})`,
    },
  },
  balanced: {
    paddingBlockEnd: {
      default: null,
      [stylex.when.ancestor(':last-child', tableRowMarker)]:
        `calc(${spacingVars['--spacing-2']} + ${halfBorder})`,
    },
  },
  spacious: {
    paddingBlockEnd: {
      default: null,
      [stylex.when.ancestor(':last-child', tableRowMarker)]:
        `calc(${spacingVars['--spacing-3']} + ${halfBorder})`,
    },
  },
});

const HEADER_PARTS = {
  row: sectionStyles.surface,
  cell: sectionStyles.headerCell,
  cellSurface: sectionStyles.surface,
  lastRowEnd: lastRowEndStyles,
};

/**
 * Browsers bring focus into view but do not know that a stuck section covers
 * part of it. A section at its own place at the Table's edge covers nothing.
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
  const sizeOf = (property: string, box: DOMRect) =>
    parseFloat(table.style.getPropertyValue(property)) || box.height;
  const headMargin =
    head != null && head.top > tableBox.top + 0.5
      ? sizeOf(HEADER_SIZE, head) + sections.headerOffset
      : 0;
  const footMargin =
    foot != null && foot.bottom < tableBox.bottom - 0.5
      ? sizeOf(FOOTER_SIZE, foot) + sections.footerOffset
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
 * Returns the capability for `Table.sticky` that makes the Table's header,
 * and optionally its footer, stick to the nearest scroll container. Works
 * with data and with a Table built from parts.
 */
export function useTableSticky({
  isHeaderSticky = true,
  isFooterSticky = false,
  headerOffset = 0,
  footerOffset = 0,
}: UseTableStickyConfig = {}): TableStickyCapability {
  return useMemo((): TableStickyCapability => {
    const isActive = isHeaderSticky || isFooterSticky;
    const marginEnd = isFooterSticky
      ? `calc(var(${FOOTER_SIZE}, 0px) + ${footerOffset}px)`
      : '0px';
    const marginStart = (density: keyof typeof ONE_ROW_HEADER) =>
      isHeaderSticky
        ? `calc(var(${HEADER_SIZE}, ${ONE_ROW_HEADER[density]}) + ${headerOffset}px)`
        : '0px';
    const sections: TableStickySections = {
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
      bodyRow: isActive
        ? {
            compact: bodyRowStyles.margins(marginStart('compact'), marginEnd),
            balanced: bodyRowStyles.margins(marginStart('balanced'), marginEnd),
            spacious: bodyRowStyles.margins(marginStart('spacious'), marginEnd),
          }
        : null,
      headerRef: isHeaderSticky ? MEASURE_HEADER : null,
      footerRef: isFooterSticky ? MEASURE_FOOTER : null,
      wrapper: WRAPPER,
    };
    const plugin: TableStickyParts['plugin'] = {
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
    return Object.freeze({
      [STICKY_CAPABILITY]: {sections, plugin} satisfies TableStickyParts,
    }) as unknown as TableStickyCapability;
  }, [isHeaderSticky, isFooterSticky, headerOffset, footerOffset]);
}
