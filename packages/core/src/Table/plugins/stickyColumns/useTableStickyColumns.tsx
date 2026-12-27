// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file useTableStickyColumns.tsx
 * @input React, StyleX, theme tokens, Table types
 * @output Exports useTableStickyColumns hook and UseTableStickyColumnsConfig type; declares its pinned runs to Table
 * @position Sticky-columns plugin; consumed by Table via plugins prop
 *
 * SYNC: When modified, update these files to stay in sync:
 * - /packages/core/src/Table/Table.doc.mjs (sticky-columns documentation)
 * - /packages/core/src/Table/index.ts (exports)
 */

import {
  useCallback,
  useLayoutEffect,
  useMemo,
  useRef,
  type CSSProperties,
  type ReactNode,
  type RefObject,
} from 'react';
import * as stylex from '@stylexjs/stylex';
import {registerCountIndependentPlugin} from '../../tableRowContextUsage';
import {scrollEdgeFadeOff} from '../../../hooks/scrollEdgeFade';

import {colorVars, durationVars, easeVars} from '../../../theme/tokens.stylex';
import type {
  TableColumn,
  TablePlugin,
  HeaderCellRenderProps,
  BodyCellRenderProps,
  ScrollWrapperRenderProps,
  TableRenderContext,
} from '../../types';
import {resolveColumnFloorWidths} from '../../columnUtils';
import {
  getLogicalPositionExtraVar,
  getLogicalPositionRenderer,
} from '../../tableColumnAdmission';
import {
  registerPinnedColumnRuns,
  type PinnedColumnRuns,
} from '../../tablePinnedColumnRuns';
import {collapsedBottom} from '../../rowDivider';
import {GLIDING_ATTRIBUTE, PINNED_ATTRIBUTE} from '../../glidingDivider';
import {useTheme, useThemeName} from '../../../theme/useTheme';

// =============================================================================
// Config
// =============================================================================

/**
 * Config for {@link useTableStickyColumns}. Provide at least one of
 * `startKeys` / `endKeys` to pin columns.
 *
 * @remarks Every field is optional by design, so `useTableStickyColumns({})`
 * compiles and is an intentional no-op that pins nothing — the hook returns a
 * plugin that passes every cell through untouched. This lets callers compute
 * the config conditionally (e.g. `endKeys: enabled ? ['notes'] : undefined`)
 * without branching on whether to install the plugin at all.
 */
export interface UseTableStickyColumnsConfig {
  /**
   * Column keys pinned to the START (inline-start / left in LTR) edge — the
   * contiguous run from the first column through the last listed key.
   */
  startKeys?: string[];
  /**
   * Column keys pinned to the END (inline-end / right in LTR) edge — the
   * contiguous run from the first listed key through the last column.
   */
  endKeys?: string[];
}

// =============================================================================
// Width helpers
// =============================================================================

// Pinned offsets only matter while the table overflows, and an overflowing
// table renders at its minimum width. Offsets therefore accumulate the widths
// Table layout gives each column at that width (resolveColumnFloorWidths), so a
// pinned block stays contiguous for pixel, proportional, and width-less mixes.

/**
 * A pinned offset as a CSS length: the floors before the column plus the extra
 * width a windowed table gives each row-number column among them.
 */
function toOffset(pixels: number, extras: number[]): string {
  if (extras.length === 0) {
    return `${pixels}px`;
  }
  const parts = extras.map(
    index => `var(${getLogicalPositionExtraVar(index)}, 0px)`,
  );
  return `calc(${pixels}px + ${parts.join(' + ')})`;
}

/**
 * Columns pinned to the START edge → cumulative inline offset. The pinned
 * block is the contiguous run from column 0 through the last key in `startKeys`
 * (inclusive of any synthetic columns before it). `null` if none / no context.
 */
function computeStartOffsets(
  columns: ReadonlyArray<TableColumn<Record<string, unknown>>> | undefined,
  startKeys: string[],
): Map<string, string> | null {
  if (!columns || columns.length === 0 || startKeys.length === 0) {
    return null;
  }
  let lastStickyIndex = -1;
  for (let i = 0; i < columns.length; i++) {
    if (startKeys.includes(columns[i].key)) {
      lastStickyIndex = i;
    }
  }
  if (lastStickyIndex === -1) {
    return null;
  }
  const widths = resolveColumnFloorWidths(columns);
  const offsets = new Map<string, string>();
  const extras: number[] = [];
  let cumulative = 0;
  for (let i = 0; i <= lastStickyIndex; i++) {
    offsets.set(columns[i].key, toOffset(cumulative, extras));
    cumulative += widths.get(columns[i].key) ?? 0;
    if (getLogicalPositionRenderer(columns[i]) != null) {
      extras.push(i);
    }
  }
  return offsets;
}

/**
 * Mirror of {@link computeStartOffsets} for the END edge — contiguous run from
 * the first key in `endKeys` through the last column, offsets accumulating from
 * the end (last column = 0). `null` if none.
 */
function computeEndOffsets(
  columns: ReadonlyArray<TableColumn<Record<string, unknown>>> | undefined,
  endKeys: string[],
): Map<string, string> | null {
  if (!columns || columns.length === 0 || endKeys.length === 0) {
    return null;
  }
  let firstStickyIndex = -1;
  for (let i = 0; i < columns.length; i++) {
    if (endKeys.includes(columns[i].key)) {
      firstStickyIndex = i;
      break;
    }
  }
  if (firstStickyIndex === -1) {
    return null;
  }
  const widths = resolveColumnFloorWidths(columns);
  const offsets = new Map<string, string>();
  const extras: number[] = [];
  let cumulative = 0;
  for (let i = columns.length - 1; i >= firstStickyIndex; i--) {
    offsets.set(columns[i].key, toOffset(cumulative, extras));
    cumulative += widths.get(columns[i].key) ?? 0;
    if (getLogicalPositionRenderer(columns[i]) != null) {
      extras.push(i);
    }
  }
  return offsets;
}

/**
 * The pinned runs as column counts. A column in both runs pins to the start,
 * as resolveStickySide does.
 */
function countPinnedRuns(
  columns: ReadonlyArray<TableColumn<Record<string, unknown>>>,
  startKeys: string[],
  endKeys: string[],
): PinnedColumnRuns {
  let startCount = 0;
  columns.forEach((column, index) => {
    if (startKeys.includes(column.key)) {
      startCount = index + 1;
    }
  });
  const firstEnd = columns.findIndex(column => endKeys.includes(column.key));
  return {
    startCount,
    endCount:
      firstEnd === -1 ? 0 : columns.length - Math.max(firstEnd, startCount),
  };
}

type StickySide = {edge: 'start' | 'end'; offset: string};

/**
 * Resolves how one column is pinned from the precomputed offsets. A key on
 * both edges resolves to start. Returns `null` for a column that is not
 * pinned.
 */
function resolveStickySide(
  offsets: PinnedOffsets,
  columnKey: string,
): StickySide | null {
  if (offsets.start?.has(columnKey)) {
    return {edge: 'start', offset: offsets.start.get(columnKey) ?? '0px'};
  }
  if (offsets.end?.has(columnKey)) {
    return {edge: 'end', offset: offsets.end.get(columnKey) ?? '0px'};
  }
  return null;
}

interface PinnedOffsets {
  start: Map<string, string> | null;
  end: Map<string, string> | null;
}

/**
 * Returns a reader of the pinned offsets for a column list. The offsets
 * depend only on the columns and the pinned keys. Each cell of a render reads
 * one result.
 */
function createPinnedOffsetsReader(
  startKeys: string[],
  endKeys: string[],
): (
  columns: ReadonlyArray<TableColumn<Record<string, unknown>>> | undefined,
) => PinnedOffsets {
  let lastColumns:
    ReadonlyArray<TableColumn<Record<string, unknown>>> | undefined;
  let last: PinnedOffsets | undefined;
  return columns => {
    if (last === undefined || columns !== lastColumns) {
      lastColumns = columns;
      last = {
        start: computeStartOffsets(columns, startKeys),
        end: computeEndOffsets(columns, endKeys),
      };
    }
    return last;
  };
}

// =============================================================================
// Styles
// =============================================================================

// Scroll-state CSS variables set on the scroll container by the layout ref;
// the cell ::after shadows read them so each edge's shadow only shows when
// content is hidden behind it. (A variable, not stylex.when.ancestor, because
// StyleX ancestor selectors are pseudo-class only — not scroll state.)
const SHADOW_VAR_START = '--table-sticky-shadow-start';
const SHADOW_VAR_END = '--table-sticky-shadow-end';

// A pinned cell draws its own row divider. With collapsed borders the table
// paints every border at its cell's static place: a sticky cell moves, its
// border does not, so without this the line under a pinned column would be
// whichever scrolled cell's border passes beneath it, and missing where that
// cell has none. The cell's ::before (already the row overlay's layer) extends
// over the cell's border area, covers whatever the table painted there with
// the pinned base, and draws the divider in the cell's own border color and
// style (inherited, so a theme, a token switch or an app's rule on the cell,
// `:hover` included, carries over in CSS) at the cell's divider width
// (TableCell.tsx). Where another border wins the collapse instead (an app's
// border on the row, or the next row's top border), it is read after each
// commit and on resize and carried as the cell's `carry` state
// (syncPinnedDividers).
/** Spread into a pinned cell's props: the attribute the divider sync finds. */
const PINNED_PROPS: Record<string, string> = {[PINNED_ATTRIBUTE]: ''};
const CARRY = 'carry';
const CARRYING = '[data-astryx-table-pinned="carry"]';
// The cell's own border wins at another width than its divider's: only the
// width is carried, and style and colour keep inheriting from the cell.
const CARRY_WIDTH = 'width';
const CELL_GLIDING = '[data-astryx-cell-gliding]';
// Same names as glidingDivider.ts: StyleX cannot read an imported constant.
const PINNED_DIVIDER_WIDTH = '--_table-row-divider-app-width';
const PINNED_DIVIDER_STYLE = '--_table-row-divider-app-style';
const PINNED_DIVIDER_COLOR = '--_table-row-divider-app-color';
const PINNED_BASE = `var(--table-sticky-background, ${colorVars['--color-background-card']})`;
const DIVIDER_WIDTH = `var(${PINNED_DIVIDER_WIDTH}, var(--_table-row-divider-width, 0px))`;
// The row's divider, carried on the row while it glides (glidingDivider.ts):
// it outranks the cell's own carry, which it would otherwise inherit under.
const GLIDE_WIDTH = `var(--_table-row-glide-width, ${DIVIDER_WIDTH})`;

const stickyStyles = stylex.create({
  cell: {
    position: 'sticky',
    // Opaque base (overridable; defaults to the card token, the common
    // container) so scrolled content doesn't show through the pinned column.
    backgroundColor: `var(--table-sticky-background, ${colorVars['--color-background-card']})`,
    // Replay the row's overlay on a ::before layer (above the base, below text)
    // so the pinned column mirrors the row's striping/hover exactly via
    // --table-row-overlay. Transitions background-COLOR (not background-image)
    // so hover stays smooth at rest, not just when GPU-promoted while scrolled.
    '::before': {
      content: '""',
      position: 'absolute',
      inset: 0,
      zIndex: -1,
      pointerEvents: 'none',
      backgroundColor: 'var(--table-row-overlay, transparent)',
      // The divider: the layer reaches the bottom of the cell's border area,
      // paints the pinned base there (hiding the table's static border and any
      // scrolled cell's border), then the divider over it.
      marginBottom: {
        default: `calc(-1 * ${DIVIDER_WIDTH})`,
        [CELL_GLIDING]: `calc(-1 * ${GLIDE_WIDTH})`,
      },
      borderBottomWidth: {default: DIVIDER_WIDTH, [CELL_GLIDING]: GLIDE_WIDTH},
      // While its row glides the cell's own border is transparent: the
      // divider is the row's, carried for the glide (glidingDivider.ts).
      borderBottomStyle: {
        default: 'inherit',
        [CARRYING]: `var(${PINNED_DIVIDER_STYLE}, solid)`,
        [CELL_GLIDING]: 'var(--_table-row-glide-style, solid)',
      },
      borderBottomColor: {
        default: 'inherit',
        [CARRYING]: `var(${PINNED_DIVIDER_COLOR}, ${colorVars['--color-border']})`,
        [CELL_GLIDING]: `var(--_table-row-glide-color, ${colorVars['--color-border']})`,
      },
      backgroundImage: `linear-gradient(${PINNED_BASE}, ${PINNED_BASE})`,
      backgroundSize: {
        default: `100% ${DIVIDER_WIDTH}`,
        [CELL_GLIDING]: `100% ${GLIDE_WIDTH}`,
      },
      backgroundPosition: 'bottom',
      backgroundRepeat: 'no-repeat',
      backgroundOrigin: 'border-box',
      backgroundClip: 'border-box',
      transitionProperty: 'background-color',
      transitionDuration: {
        default: durationVars['--duration-fast'],
        '@media (prefers-reduced-motion: reduce)': '0s',
      },
      transitionTimingFunction: easeVars['--ease-standard'],
    },
    // padding-box keeps the base off the cell's collapsed divider border.
    backgroundClip: 'padding-box',
    // Sticky cells need visible overflow so the shadow ::after can bleed out.
    overflow: 'visible',
  },
  headerCell: {
    // Header cells stack above body cells; both stack above non-sticky cells.
    zIndex: 3,
  },
  bodyCell: {
    zIndex: 1,
  },
});

// Soft drop shadow over the scrolling region (a standard sticky-column shadow treatment).
// border-collapse tables don't paint box-shadow on cells in Chromium, so it's a
// ::after gradient strip just past the pinned edge (visible thanks to the cell's
// overflow: visible). Opacity is gated by the scroll-state variable above.
const SHADOW_WIDTH = '6px';
const SHADOW_TINT = colorVars['--color-shadow'];
const shadowStyles = stylex.create({
  // start-pinned: shadow falls toward inline-end (over scrolled content).
  // insetInlineEnd anchors the strip to the column's inline-end edge; the strip
  // must then be nudged one full width OUTWARD (past that edge) into the
  // scrolled region. Outward is +X under LTR (inline-end = right) but −X under
  // RTL (inline-end = left), and the fade must run from the pinned edge toward
  // content in each direction — hence both transform and gradient flip on dir.
  start: {
    '::after': {
      content: '""',
      position: 'absolute',
      top: 0,
      bottom: 0,
      insetInlineEnd: 0,
      width: SHADOW_WIDTH,
      transform: {
        default: 'translateX(100%)',
        ':is([dir="rtl"] *)': 'translateX(-100%)',
      },
      pointerEvents: 'none',
      transitionProperty: 'opacity',
      // Under reduced motion the shadow keeps its short cross-fade, on every
      // pointer: it appears and disappears.
      transitionDuration: '150ms',
      transitionTimingFunction: 'ease',
      opacity: `var(${SHADOW_VAR_START}, 0)`,
      backgroundImage: {
        default: `linear-gradient(to right, ${SHADOW_TINT}, transparent)`,
        ':is([dir="rtl"] *)': `linear-gradient(to left, ${SHADOW_TINT}, transparent)`,
      },
    },
  },
  // end-pinned: shadow falls toward inline-start (over scrolled content).
  // insetInlineStart anchors the strip to the column's inline-start edge; the
  // strip is nudged one full width OUTWARD into content — −X under LTR
  // (inline-start = left) but +X under RTL (inline-start = right) — with the
  // gradient fading from the pinned edge toward content in each direction.
  end: {
    '::after': {
      content: '""',
      position: 'absolute',
      top: 0,
      bottom: 0,
      insetInlineStart: 0,
      width: SHADOW_WIDTH,
      transform: {
        default: 'translateX(-100%)',
        ':is([dir="rtl"] *)': 'translateX(100%)',
      },
      pointerEvents: 'none',
      transitionProperty: 'opacity',
      // Under reduced motion the shadow keeps its short cross-fade, on every
      // pointer: it appears and disappears.
      transitionDuration: '150ms',
      transitionTimingFunction: 'ease',
      opacity: `var(${SHADOW_VAR_END}, 0)`,
      backgroundImage: {
        default: `linear-gradient(to left, ${SHADOW_TINT}, transparent)`,
        ':is([dir="rtl"] *)': `linear-gradient(to right, ${SHADOW_TINT}, transparent)`,
      },
    },
  },
});

// =============================================================================
// Pinned dividers: app overrides
// =============================================================================

/**
 * The pinned divider draws the border the table would paint under the cell.
 * The cell's own border at its divider width: drawn in CSS, nothing carried.
 * The cell's own border at another width (an app's 2 px `td` border): only
 * the width is carried; style and colour inherit, so a restyle reaches it.
 * A row's or a row group's border: nothing drawn, since the table paints it
 * along the whole row. The next row's cell top: carried as values. Read after each commit and on resize, never on scroll.
 * Every read comes before any write, and a cell is written only when what it
 * carries changes.
 */
function syncPinnedDividers(
  root: HTMLElement,
  rows?: ReadonlySet<Element>,
): void {
  const changes: [HTMLTableCellElement, string, string[] | null][] = [];
  const cells =
    rows == null
      ? root.querySelectorAll<HTMLTableCellElement>(`[${PINNED_ATTRIBUTE}]`)
      : [...rows].flatMap(row => [
          ...row.querySelectorAll<HTMLTableCellElement>(
            `:scope > [${PINNED_ATTRIBUTE}]`,
          ),
        ]);
  for (const cell of cells) {
    // A row a glide is moving carries its own divider for the glide (its
    // cells' borders are transparent until it ends): leave it be.
    if (cell.parentElement?.hasAttribute(GLIDING_ATTRIBUTE) === true) {
      continue;
    }
    const edge = collapsedBottom(cell);
    const dividerWidth =
      parseFloat(
        getComputedStyle(cell).getPropertyValue('--_table-row-divider-width'),
      ) || 0;
    const carried = cell.getAttribute(PINNED_ATTRIBUTE);
    if (edge.isOwn && edge.width === dividerWidth) {
      if (carried !== '') {
        changes.push([cell, '', null]);
      }
      continue;
    }
    // The cell's own border at another width: carry the width alone, so a
    // restyle of its colour or style reaches the pinned divider in CSS.
    if (edge.isOwn) {
      const width = `${edge.width}px`;
      if (
        carried !== CARRY_WIDTH ||
        cell.style.getPropertyValue(PINNED_DIVIDER_WIDTH) !== width
      ) {
        changes.push([cell, CARRY_WIDTH, [width]]);
      }
      continue;
    }
    // A row's border (or a row group's) is painted by the table along the
    // whole row, under the pinned cell too, and follows a restyle in CSS
    // alone: the pinned cell draws nothing over it. Only a cell's border is
    // copied as values.
    const value = edge.isRow
      ? ['0px', 'none', 'transparent']
      : [`${edge.width}px`, edge.style, edge.color];
    const isSame =
      carried === CARRY &&
      cell.style.getPropertyValue(PINNED_DIVIDER_WIDTH) === value[0] &&
      cell.style.getPropertyValue(PINNED_DIVIDER_STYLE) === value[1] &&
      cell.style.getPropertyValue(PINNED_DIVIDER_COLOR) === value[2];
    if (!isSame) {
      changes.push([cell, CARRY, value]);
    }
  }
  for (const [cell, mode, value] of changes) {
    cell.setAttribute(PINNED_ATTRIBUTE, mode);
    const [width, style, color] = value ?? [];
    for (const [name, next] of [
      [PINNED_DIVIDER_WIDTH, width],
      [PINNED_DIVIDER_STYLE, style],
      [PINNED_DIVIDER_COLOR, color],
    ] as const) {
      if (next == null) {
        cell.style.removeProperty(name);
      } else {
        cell.style.setProperty(name, next);
      }
    }
  }
}

/**
 * Rendered inside the table: when the colour mode or the theme around it
 * changes (a Theme's, wherever that Theme sits above the table, or the
 * operating system's mode under `system`), the colours resolve again with no
 * commit of the hook's owner, so the pinned dividers' carried borders are
 * read again.
 */
function PinnedDividerModeWatch({
  refreshRef,
}: {
  refreshRef: RefObject<(() => void) | null>;
}) {
  const {mode} = useTheme();
  const themeName = useThemeName();
  const lastRef = useRef({mode, themeName});
  // Syncs the pinned divider with the computed theme CSS after a color mode or
  // theme change.
  useLayoutEffect(() => {
    const last = lastRef.current;
    if (last.mode !== mode || last.themeName !== themeName) {
      lastRef.current = {mode, themeName};
      refreshRef.current?.();
    }
  }, [mode, themeName, refreshRef]);
  return null;
}

// Stable empty default so an unset start/end doesn't allocate a fresh array
// (and bust the memo) on every render.
const EMPTY: string[] = [];

/** Sets an edge's shadow variable on the scroll container when it changes. */
function writeShadow(el: HTMLElement, name: string, isShown: boolean): void {
  const value = isShown ? '1' : '0';
  if (el.style.getPropertyValue(name) !== value) {
    el.style.setProperty(name, value);
  }
}

// =============================================================================
// Hook
// =============================================================================

export function useTableStickyColumns<T extends Record<string, unknown>>(
  config: UseTableStickyColumnsConfig,
): TablePlugin<T> {
  const {startKeys, endKeys} = config;
  const start = startKeys ?? EMPTY;
  const end = endKeys ?? EMPTY;

  const hasStart = start.length > 0;
  const hasEnd = end.length > 0;

  // Live snapshot of the resolved config, read inside the (memoized) transforms
  // and the scroll-shadow callback. Keeping these in a ref lets the plugin memo
  // be computed once (deps: only the stable scroll-shadow callback) while never
  // reading stale config — consumers typically pass fresh array literals each
  // render, so we never want array identity in the deps.
  const stateRef = useRef({start, end, hasStart, hasEnd});
  stateRef.current = {start, end, hasStart, hasEnd};
  // The pinned keys by value. Table reuses rows and cells whose inputs keep
  // their identity, so the plugin object changes when, and only when, the
  // pinned keys do: every body cell then reads the new pinning.
  const pinnedKeys = JSON.stringify([start, end]);
  const pinned = useMemo(() => {
    const [pinnedStart, pinnedEnd] = JSON.parse(pinnedKeys) as [
      string[],
      string[],
    ];
    return {start: pinnedStart, end: pinnedEnd};
  }, [pinnedKeys]);

  // Scroll-aware shadows: toggle CSS variables on the scroll container so each
  // edge's shadow only paints when there is hidden, horizontally-scrolled
  // content behind that edge. Implemented with a callback ref + scroll/resize
  // listeners (synchronizing with the DOM) rather than React state, so
  // scrolling never triggers re-renders.
  const detachRef = useRef<(() => void) | null>(null);
  // After a commit: writes the edge shadows and reads the pinned dividers
  // again. Set while attached.
  const refreshRef = useRef<(() => void) | null>(null);
  // The scroll container's merged ref, kept while the inner ref is the same.
  const mergedScrollWrapperRef = useRef<{
    inner: ScrollWrapperRenderProps['htmlProps']['ref'] | null;
    merged: (node: HTMLDivElement | null) => void;
  } | null>(null);
  const attachScrollShadow = useCallback((el: HTMLDivElement | null) => {
    detachRef.current?.();
    detachRef.current = null;
    refreshRef.current = null;
    if (!el) {
      return;
    }
    // The last measured scroll extent and position. While the wrapper holds
    // the table the hook attached to, the commit-time refresh writes the
    // shadows from these and reads no layout. A commit that changes the
    // extent also resizes the wrapper or that table. The observer's
    // notification comes after layout and before paint, and it measures
    // again. After a commit mounts a new table, the owner's commits measure
    // instead (the refresh below).
    let maxScroll: number | null = null;
    let pos = 0;
    // Writes each edge's shadow from the last measurement. It skips an
    // unchanged value, so the styles of the container's descendants stay
    // valid.
    const writeShadows = () => {
      if (maxScroll == null) {
        return;
      }
      const {hasStart: hs, hasEnd: he} = stateRef.current;
      const hasOverflow = maxScroll > 1;
      if (hs) {
        writeShadow(el, SHADOW_VAR_START, hasOverflow && pos > 1);
      }
      if (he) {
        writeShadow(el, SHADOW_VAR_END, hasOverflow && pos < maxScroll - 1);
      }
    };
    // What scrolls the columns: the wrapper, or, while the wrapper passes
    // inline scrolling through (a Table `scrollContainer` ref that scrolls
    // inline), the nearest element around it that scrolls inline.
    let scroller: Element = el;
    const update = () => {
      maxScroll = scroller.scrollWidth - scroller.clientWidth;
      // RTL-safe scroll position. Spec-compliant browsers report a NEGATIVE
      // scrollLeft under RTL (0 at the inline-start edge, decreasing toward the
      // inline-end edge), so a raw `scrollLeft > 1` start test would never fire
      // and the end test would be wrong-signed. Math.abs collapses both
      // conventions to a distance-from-inline-start, matching the repo's own
      // useScrollOverflow (overflowStart/overflowEnd use Math.abs, tolerance 1).
      // No-op under LTR where scrollLeft is already >= 0.
      pos = Math.abs(scroller.scrollLeft);
      writeShadows();
    };
    // The wrapper's class list changes when the Table switches it to pass
    // its inline scrolling through, or back.
    const follow = () => {
      let next: Element | null = el;
      if (getComputedStyle(el).overflowX === 'visible') {
        next = el.parentElement;
        while (
          next &&
          !/auto|scroll|hidden/.test(getComputedStyle(next).overflowX)
        ) {
          next = next.parentElement;
        }
      }
      if ((next ?? el) !== scroller) {
        scroller.removeEventListener('scroll', update);
        scroller = next ?? el;
        scroller.addEventListener('scroll', update, {passive: true});
        update();
      }
    };
    const classObserver =
      typeof MutationObserver !== 'undefined'
        ? new MutationObserver(follow)
        : null;
    classObserver?.observe(el, {attributeFilter: ['class']});
    // A ref change re-attaches this in the commit that switched the wrapper,
    // after its class changed.
    follow();
    // Whether the pinned dividers were read since this attach.
    let hasRead = false;
    const resize = () => {
      update();
      syncPinnedDividers(el);
      hasRead = true;
    };
    // After a commit, the pinned dividers read styles only. The shadows
    // follow a key change from the last measurement. A commit can mount a new
    // table in the same wrapper (column windowing turned on or off), which
    // the observer does not follow. From then on each commit measures the
    // shadows again, as without an observer.
    let isMeasuredInCommit = false;
    const refresh = () => {
      // Also picks up a wrapper that already passed its inline scrolling
      // through when this attached.
      follow();
      if (el.querySelector('table') !== observedTable) {
        isMeasuredInCommit = true;
      }
      if (resizeObserver == null || isMeasuredInCommit) {
        update();
      } else {
        writeShadows();
      }
      syncPinnedDividers(el);
      hasRead = true;
    };
    // The observer's first callback reports the size at observe time. The
    // hook owner's after-commit read usually came first; a table mounted
    // from state below that owner (a tab, a disclosure) attached without it,
    // so the dividers are read here then.
    let hasObserved = false;
    const onResize = () => {
      if (hasObserved || !hasRead) {
        hasObserved = true;
        resize();
        return;
      }
      hasObserved = true;
      update();
    };
    scroller.addEventListener('scroll', update, {passive: true});
    // A row border can change by CSS state alone (`tr:hover`,
    // `:focus-within`): on pointer and focus changes, the rows they touch
    // (and the row above each, whose divider a row's top border joins) are
    // read again, once per frame.
    const touched = new Set<Element>();
    let frame = 0;
    const onStateChange = (event: Event) => {
      for (const target of [
        event.target,
        (event as PointerEvent | FocusEvent).relatedTarget,
      ]) {
        const row = target instanceof Element ? target.closest('tr') : null;
        if (row == null || !el.contains(row)) {
          continue;
        }
        touched.add(row);
        const above =
          row.previousElementSibling ??
          row.parentElement?.previousElementSibling?.lastElementChild;
        if (above != null) {
          touched.add(above);
        }
      }
      if (touched.size > 0 && frame === 0) {
        frame = requestAnimationFrame(() => {
          frame = 0;
          syncPinnedDividers(el, new Set(touched));
          touched.clear();
        });
      }
    };
    const stateEvents = [
      'pointerover',
      'pointerout',
      'focusin',
      'focusout',
    ] as const;
    for (const type of stateEvents) {
      el.addEventListener(type, onStateChange, {passive: true});
    }
    const resizeObserver =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(onResize)
        : null;
    resizeObserver?.observe(el);
    // The table too: columns added or widened change what scrolls without
    // resizing the wrapper.
    const observedTable = el.querySelector('table');
    if (observedTable != null) {
      resizeObserver?.observe(observedTable);
    }
    // The refresh layout effect below reads the pinned dividers after the
    // commit that attached this, so this does not read them as well. The
    // observer's first notification measures the shadows; without an
    // observer, this measures them.
    if (resizeObserver == null) {
      update();
    }
    refreshRef.current = refresh;
    detachRef.current = () => {
      scroller.removeEventListener('scroll', update);
      classObserver?.disconnect();
      for (const type of stateEvents) {
        el.removeEventListener(type, onStateChange);
      }
      cancelAnimationFrame(frame);
      resizeObserver?.disconnect();
    };
  }, []);

  // After each commit: a border that changed with the render (a row
  // highlighted on click) reaches the pinned divider, and the edge shadows
  // follow a change of the pinned keys.
  useLayoutEffect(() => {
    refreshRef.current?.();
  });

  const readOffsets = useMemo(
    () => createPinnedOffsetsReader(pinned.start, pinned.end),
    [pinned],
  );
  const plugin = useMemo(
    (): TablePlugin<T> => ({
      rowModel: 'flat',
      transformTableContext(children: ReactNode): ReactNode {
        return (
          <>
            {children}
            <PinnedDividerModeWatch refreshRef={refreshRef} />
          </>
        );
      },
      transformHeaderCell(
        props: HeaderCellRenderProps,
        column: TableColumn<T>,
      ): HeaderCellRenderProps {
        const side = resolveStickySide(readOffsets(props.columns), column.key);
        if (!side) {
          return props;
        }
        // position/inline-offset are runtime values → set via inline style so
        // they are authoritative regardless of plugin composition order (the
        // resize plugin also writes inline style on header cells).
        //
        // `position` belongs inline for the same reason, and used not to be:
        // it was left to `stickyStyles.cell`, which put it in the same xstyle
        // array the resize plugin appends `position: relative` to for its
        // handle's containing block. Whichever plugin was appended later won,
        // so a pinned column silently stopped pinning depending on the order
        // the caller happened to write `plugins={{ ... }}`. Inline wins over
        // both, which makes the composition order-independent instead of
        // buying a lucky order from the plugin sequence.
        const offsetStyle: CSSProperties =
          side.edge === 'start'
            ? {position: 'sticky', insetInlineStart: side.offset}
            : {position: 'sticky', insetInlineEnd: side.offset};
        return {
          ...props,
          htmlProps: {
            ...props.htmlProps,
            ...PINNED_PROPS,
            style: {...props.htmlProps.style, ...offsetStyle},
          },
          xstyle: [
            ...props.xstyle,
            stickyStyles.cell,
            stickyStyles.headerCell,
            side.edge === 'start' ? shadowStyles.start : shadowStyles.end,
          ],
        };
      },

      transformBodyCell(
        props: BodyCellRenderProps,
        column: TableColumn<T>,
      ): BodyCellRenderProps {
        const side = resolveStickySide(readOffsets(props.columns), column.key);
        if (!side) {
          return props;
        }
        const offsetStyle: CSSProperties =
          side.edge === 'start'
            ? {insetInlineStart: side.offset}
            : {insetInlineEnd: side.offset};
        return {
          ...props,
          htmlProps: {
            ...props.htmlProps,
            ...PINNED_PROPS,
            style: {...props.htmlProps.style, ...offsetStyle},
          },
          xstyle: [
            ...props.xstyle,
            stickyStyles.cell,
            stickyStyles.bodyCell,
            side.edge === 'start' ? shadowStyles.start : shadowStyles.end,
          ],
        };
      },

      transformScrollWrapper(
        props: ScrollWrapperRenderProps,
        context?: TableRenderContext,
      ): ScrollWrapperRenderProps {
        // Children mode pins no cell, so the wrapper keeps its fade and gets
        // no shadow. With no pinned edges there is nothing to gate either.
        if (
          context?.mode === 'children' ||
          (!stateRef.current.hasStart && !stateRef.current.hasEnd)
        ) {
          return props;
        }
        // Compose with any ref a prior plugin (e.g. virtualization) set on the
        // scroll container. One merged ref per inner ref, so React does not
        // re-attach it on every render while the plugins composed with this
        // one keep theirs stable too (column resize does): the scroll
        // listeners and the resize observer attach once, and the pinned
        // dividers are read after each commit (the refresh effect).
        const existingRef = props.htmlProps.ref ?? null;
        const cached = mergedScrollWrapperRef.current;
        const mergedRef =
          cached != null && cached.inner === existingRef
            ? cached.merged
            : (node: HTMLDivElement | null) => {
                attachScrollShadow(node);
                if (typeof existingRef === 'function') {
                  existingRef(node);
                } else if (existingRef != null) {
                  // RefObject — assign through its writable `.current`.
                  existingRef.current = node;
                }
              };
        mergedScrollWrapperRef.current = {
          inner: existingRef,
          merged: mergedRef,
        };
        return {
          ...props,
          htmlProps: {...props.htmlProps, ref: mergedRef},
          // A pinned edge marks its hidden columns with its own shadow, and
          // the pinned column sits at that edge, so the edge does not fade.
          xstyle: [
            ...props.xstyle,
            ...(stateRef.current.hasStart ? [scrollEdgeFadeOff.start] : []),
            ...(stateRef.current.hasEnd ? [scrollEdgeFadeOff.end] : []),
          ],
        };
      },
    }),
    // `attachScrollShadow` is stable, and `readOffsets` changes only with the
    // pinned keys. So the plugin object changes only when the pinned keys
    // change.
    [attachScrollShadow, readOffsets],
  );
  registerPinnedColumnRuns(plugin, columns =>
    countPinnedRuns(columns, pinned.start, pinned.end),
  );
  return registerCountIndependentPlugin(plugin);
}
