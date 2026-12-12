// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file RangeMonthList.tsx
 * @input A calendar's month model, the reachable months, the opening month,
 *   and a render function for one month
 * @output Exports RangeMonthList: the range sheet's months, stacked in the
 *   sheet's vertical scroll on a compact screen and two side by side otherwise
 * @position Internal to the DateRangeInput sheet (DateRangeSheetFrame.tsx).
 *   Both layouts window their months through the shared list-windowing
 *   module, whose focus island keeps a focused day's month mounted.
 *
 * The vertical list scrolls in the sheet's own body, so the sheet's pull and
 * the scroll hand over as for any sheet content. It hears that body's scroll
 * and size through the shared scroll-geometry bridge. Its rows have one
 * pitch, half the measured week row: a month is its title's rows, then two
 * rows per week.
 *
 * SYNC: When modified, update DateRangeSheetFrame.tsx and
 * DateRangeInputSheet.test.tsx.
 */

import {
  useCallback,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type FocusEvent,
  type ReactNode,
  type Ref,
  type RefObject,
} from 'react';
import * as stylex from '@stylexjs/stylex';
import type {DayOfWeek} from '../utils/dateTypes';
import type {MonthModel} from '../DateInput/monthGeometry';
import {useCommittedRef} from '../hooks/useCommittedRef';
import {subscribeScrollGeometry} from '../hooks/scrollGeometrySubscriptions';
import {useDirection} from '../i18n/useDirection';
import {scrollingAncestor} from '../utils/scrollingAncestor';
import {observeResize} from '../utils/sharedResizeObserver';
import {
  useListWindow,
  type ListWindowGeometry,
  type ListWindowGeometrySource,
  type ListWindowKey,
  type ListWindowPitch,
} from '../virtualization/useListWindow';
import {
  useInlineListWindow,
  type InlineListWindowGeometry,
  type InlineListWindowGeometrySource,
} from '../virtualization/useInlineListWindow';
import type {ListWindowSegment} from '../virtualization/listWindow';
import {
  listRowStarts,
  monthAtListRow,
  weekRowsInRange,
} from './rangeMonthLayout';

/** The gap between two side-by-side months, in CSS px. */
const COLUMN_GAP = 24;

/**
 * The list's rows are half a week row, so a month's title can take the
 * space it needs to within a quarter of a week row.
 */
const ROWS_PER_WEEK = 2;

/** The default theme's week row, used until a mounted month is measured. */
const ESTIMATED_WEEK_ROW = 40;

/** The view sizes planned for before the first measurement, in CSS px. */
const ESTIMATED_VIEW_HEIGHT = 640;
const ESTIMATED_VIEW_WIDTH = 600;

/** Months mounted past each edge of the two side-by-side columns. */
const COLUMN_OVERSCAN = 1;

/** Row keys of one month: its model index times this, plus the row. */
const ROWS_PER_MONTH_KEY = 64;

export interface RangeMonthListHandle {
  /** Brings the month at `index` into view at once, with no scroll animation. */
  showMonth: (index: number) => void;
}

export interface RangeMonthListProps {
  handleRef?: Ref<RangeMonthListHandle>;
  model: MonthModel;
  firstIndex: number;
  lastIndex: number;
  /** The month at the top of the view, or the first column, when the list opens. */
  openIndex: number;
  weekStartsOn: DayOfWeek;
  /** `false` lays two months side by side. */
  isCompact: boolean;
  /**
   * Whatever the scroll keeps above the list, such as a sticky weekday row.
   * The vertical list measures it.
   */
  stickyStartRef: RefObject<HTMLElement | null>;
  /**
   * Renders one month: its title and its grid. In the vertical list the
   * title takes `titleBlockSize`, a whole number of rows.
   */
  renderMonth: (index: number, titleBlockSize: number | undefined) => ReactNode;
}

const styles = stylex.create({
  verticalList: {
    position: 'relative',
  },
  verticalMonth: {
    position: 'absolute',
    insetInline: 0,
  },
  horizontalScroller: {
    overflowX: 'auto',
    overflowY: 'hidden',
    overscrollBehaviorX: 'contain',
    scrollSnapType: 'x mandatory',
    scrollbarWidth: 'none',
  },
  // The mounted months sit in flow between spacers, so the tallest one sets
  // the list's height.
  horizontalTrack: {
    display: 'flex',
    alignItems: 'flex-start',
    columnGap: COLUMN_GAP,
  },
  horizontalMonth: {
    flexShrink: 0,
    scrollSnapAlign: 'start',
  },
  verticalSize: (blockSize: number) => ({blockSize}),
  verticalOffset: (offset: number) => ({insetBlockStart: offset}),
  horizontalSize: (inlineSize: number) => ({inlineSize}),
  // A spacer stands for unmounted months. Its negative margin cancels one
  // column gap, so the months after it keep their place.
  horizontalSpacer: (inlineSize: number) => ({
    flexShrink: 0,
    inlineSize,
    marginInlineEnd: -COLUMN_GAP,
  }),
});

/**
 * Runs `callback` once the window's first measured plan has rendered: React
 * flushes the snapshot's update in a microtask queued before this one. A
 * scroll made in that plan's render would meet the window's anchor, which
 * still holds the unmeasured plan's first row.
 */
function afterFirstPlan(callback: (() => void) | null): void {
  if (callback != null) {
    queueMicrotask(callback);
  }
}

/** Notes focus on a month for the focus island, and its leaving. */
function useMonthFocus(
  onItemFocus: (key: ListWindowKey, focusTarget?: HTMLElement) => void,
  onItemBlur: () => void,
) {
  const onFocus = useCallback(
    (key: ListWindowKey, event: FocusEvent<HTMLElement>) => {
      onItemFocus(
        key,
        event.target instanceof HTMLElement ? event.target : undefined,
      );
    },
    [onItemFocus],
  );
  const onBlur = useCallback(
    (event: FocusEvent<HTMLElement>) => {
      const next = event.relatedTarget;
      if (!(next instanceof Node) || !event.currentTarget.contains(next)) {
        onItemBlur();
      }
    },
    [onItemBlur],
  );
  return {onFocus, onBlur};
}

const UNMEASURED_BLOCK: ListWindowGeometry = Object.freeze({
  viewportHeight: 0,
  scrollTop: 0,
  startOffset: 0,
  isMeasured: false,
});

interface BlockGeometry extends ListWindowGeometrySource {
  /** `onFirstMeasure` runs once, when the first measurement lands. */
  connect: (
    scroller: HTMLElement,
    list: HTMLElement,
    onFirstMeasure: () => void,
  ) => () => void;
  setStickyStart: (size: number) => void;
  /** Scrolls to `scrollTop` and plans for it at once, before its scroll event. */
  scrollTo: (scrollTop: number) => void;
}

/**
 * The vertical list's geometry for the shared window. A plain scroll reads
 * only the offset. A content or layout change measures again.
 */
function createBlockGeometry(): BlockGeometry {
  const listeners = new Set<() => void>();
  let snapshot = UNMEASURED_BLOCK;
  let scroller: HTMLElement | null = null;
  let list: HTMLElement | null = null;
  let stickyStart = 0;
  let onFirstMeasure: (() => void) | null = null;
  const publish = (next: ListWindowGeometry) => {
    snapshot = next;
    for (const listener of listeners) {
      listener();
    }
  };
  const onScroll = () => {
    if (scroller == null || !snapshot.isMeasured) {
      return;
    }
    const scrollTop = scroller.scrollTop;
    if (scrollTop !== snapshot.scrollTop) {
      publish({...snapshot, scrollTop});
    }
  };
  // One measurement pass per content or layout change: the viewport below the
  // sticky rows, the scroll offset, and where the list starts under them.
  const measure = () => {
    if (scroller == null || list == null || !list.isConnected) {
      return;
    }
    const viewportHeight = scroller.clientHeight - stickyStart;
    if (viewportHeight <= 0) {
      return;
    }
    const scrollTop = scroller.scrollTop;
    const listStart =
      list.getBoundingClientRect().top -
      scroller.getBoundingClientRect().top +
      scrollTop -
      scroller.clientTop;
    const startOffset = Math.max(0, listStart - stickyStart);
    if (
      snapshot.isMeasured &&
      snapshot.viewportHeight === viewportHeight &&
      snapshot.scrollTop === scrollTop &&
      snapshot.startOffset === startOffset
    ) {
      return;
    }
    const isFirst = !snapshot.isMeasured;
    publish({
      viewportHeight,
      scrollTop,
      startOffset,
      isMeasured: true,
      layoutRevision: (snapshot.layoutRevision ?? 0) + 1,
    });
    if (isFirst) {
      afterFirstPlan(onFirstMeasure);
    }
  };
  return {
    subscribe: listener => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    getSnapshot: () => snapshot,
    getServerSnapshot: () => UNMEASURED_BLOCK,
    connect: (nextScroller, nextList, nextOnFirstMeasure) => {
      scroller = nextScroller;
      list = nextList;
      onFirstMeasure = nextOnFirstMeasure;
      const stop = subscribeScrollGeometry(
        nextScroller,
        (hasContentInvalidation, hasLayoutInvalidation) => {
          if (
            hasContentInvalidation ||
            hasLayoutInvalidation ||
            !snapshot.isMeasured
          ) {
            measure();
          } else {
            onScroll();
          }
        },
      );
      measure();
      return () => {
        stop();
        scroller = null;
        list = null;
        onFirstMeasure = null;
        snapshot = UNMEASURED_BLOCK;
      };
    },
    setStickyStart: size => {
      if (size !== stickyStart) {
        stickyStart = size;
        measure();
      }
    },
    scrollTo: scrollTop => {
      if (scroller == null || !snapshot.isMeasured) {
        return;
      }
      const next = Math.max(0, scrollTop);
      scroller.scrollTop = next;
      if (next !== snapshot.scrollTop) {
        publish({...snapshot, scrollTop: next});
      }
    },
  };
}

function VerticalMonthList({
  handleRef,
  model,
  firstIndex,
  lastIndex,
  openIndex,
  weekStartsOn,
  stickyStartRef,
  renderMonth,
}: RangeMonthListProps) {
  const listRef = useRef<HTMLDivElement | null>(null);
  const scrollerRef = useRef<HTMLElement | null>(null);
  const [geometry] = useState(createBlockGeometry);
  const [pitchSize, setPitchSize] = useState(
    ESTIMATED_WEEK_ROW / ROWS_PER_WEEK,
  );
  const [titleRows, setTitleRows] = useState(3);
  const weekRows = useMemo(
    () => weekRowsInRange(model, firstIndex, lastIndex, weekStartsOn),
    [model, firstIndex, lastIndex, weekStartsOn],
  );
  const starts = useMemo(
    () => listRowStarts(weekRows, titleRows, ROWS_PER_WEEK),
    [weekRows, titleRows],
  );
  const monthCount = weekRows.length;
  const rowCount = starts[monthCount] ?? 0;
  // One key per row, from its month's model index and its place in the
  // month, so a key survives a change of the reachable months.
  const keys = useMemo(() => {
    const result: number[] = new Array(rowCount);
    for (let month = 0; month < monthCount; month++) {
      const base = (firstIndex + month) * ROWS_PER_MONTH_KEY;
      for (let row = starts[month]; row < starts[month + 1]; row++) {
        result[row] = base + row - starts[month];
      }
    }
    return result;
  }, [firstIndex, monthCount, rowCount, starts]);
  const pitch = useMemo<ListWindowPitch>(
    () => ({rowHeight: pitchSize, viewportHeight: ESTIMATED_VIEW_HEIGHT}),
    [pitchSize],
  );
  const {segments, onItemFocus, onItemBlur} = useListWindow({
    items: keys,
    keys,
    rowCount,
    pitch,
    isEligible: true,
    canWindow: rowCount > 0,
    geometry,
    viewport: scrollerRef,
    focusContainer: listRef,
  });
  const {onFocus, onBlur} = useMonthFocus(onItemFocus, onItemBlur);

  // The month at the top of the view when the list opens: the geometry
  // store scrolls there once its first measurement lands. Later size changes
  // keep the first visible row in place through the shared window.
  const showOpeningMonth = useCommittedRef(() =>
    scrollToMonthRef.current(openIndex - firstIndex),
  );

  // Connects the geometry to the sheet's scroll body while the list is
  // mounted, and measures what the scroll keeps above the list.
  const attachList = useCallback(
    (list: HTMLDivElement | null) => {
      listRef.current = list;
      if (list == null) {
        return;
      }
      const scroller = scrollingAncestor(list);
      scrollerRef.current = scroller;
      if (scroller == null) {
        return;
      }
      const sticky = stickyStartRef.current;
      if (sticky != null) {
        geometry.setStickyStart(sticky.getBoundingClientRect().height);
      }
      const disconnect = geometry.connect(scroller, list, () =>
        showOpeningMonth.current(),
      );
      const stopSticky =
        sticky == null
          ? undefined
          : observeResize(sticky, () => {
              geometry.setStickyStart(sticky.getBoundingClientRect().height);
            });
      return () => {
        stopSticky?.();
        disconnect();
        listRef.current = null;
        scrollerRef.current = null;
      };
    },
    [geometry, showOpeningMonth, stickyStartRef],
  );

  const scrollToMonth = useCallback(
    (month: number) => {
      geometry.scrollTo(
        geometry.getSnapshot().startOffset + starts[month] * pitchSize,
      );
    },
    [geometry, pitchSize, starts],
  );
  const scrollToMonthRef = useCommittedRef(scrollToMonth);

  useImperativeHandle(
    handleRef,
    () => ({showMonth: index => scrollToMonth(index - firstIndex)}),
    [firstIndex, scrollToMonth],
  );

  const months: number[] = [];
  for (const segment of segments) {
    if (segment.type !== 'rows' || segment.end <= segment.start) {
      continue;
    }
    const last = monthAtListRow(starts, segment.end - 1);
    for (
      let month = monthAtListRow(starts, segment.start);
      month <= last;
      month++
    ) {
      if (months[months.length - 1] !== month) {
        months.push(month);
      }
    }
  }

  // Measures the pitch from one mounted month, and the rows its title needs.
  // A text size change resizes it, and every month moves at once.
  const measuredMonth = months[0];
  const measureRef = useCallback((element: HTMLDivElement | null) => {
    if (element == null) {
      return;
    }
    return observeResize(element, () => {
      // A week row is a CSS-grid row with no box of its own, so the pitch is
      // the grid's height over its week rows.
      const grid = element.querySelector('[role="grid"]');
      const weeks =
        grid == null
          ? 0
          : Array.from(grid.querySelectorAll('[role="row"]')).filter(
              row => row.querySelector('[role="gridcell"]') != null,
            ).length;
      // A month renders its title first, then its grid.
      const title = element.firstElementChild;
      if (grid == null || weeks === 0 || !(title instanceof HTMLElement)) {
        return;
      }
      const nextPitch =
        grid.getBoundingClientRect().height / weeks / ROWS_PER_WEEK;
      if (!(nextPitch > 0)) {
        return;
      }
      const titleContent = title.firstElementChild;
      const titleStyle = getComputedStyle(title);
      const titleNeed =
        titleContent instanceof HTMLElement
          ? titleContent.getBoundingClientRect().height +
            Number.parseFloat(titleStyle.paddingBlockStart) +
            Number.parseFloat(titleStyle.paddingBlockEnd)
          : nextPitch;
      setPitchSize(current =>
        Math.abs(current - nextPitch) < 0.5 ? current : nextPitch,
      );
      setTitleRows(Math.max(1, Math.ceil(titleNeed / nextPitch - 0.01)));
    });
  }, []);

  return (
    <div
      ref={attachList}
      {...stylex.props(
        styles.verticalList,
        styles.verticalSize(rowCount * pitchSize),
      )}>
      {months.map(month => (
        <div
          key={firstIndex + month}
          ref={month === measuredMonth ? measureRef : undefined}
          onFocus={event =>
            onFocus((firstIndex + month) * ROWS_PER_MONTH_KEY, event)
          }
          onBlur={onBlur}
          {...stylex.props(
            styles.verticalMonth,
            styles.verticalOffset(starts[month] * pitchSize),
          )}>
          {renderMonth(firstIndex + month, titleRows * pitchSize)}
        </div>
      ))}
    </div>
  );
}

const UNMEASURED_INLINE: InlineListWindowGeometry = Object.freeze({
  isMeasured: false,
});

interface InlineGeometry extends InlineListWindowGeometrySource {
  /** `onFirstWidth` runs once, with the width the first measurement reads. */
  connect: (
    scroller: HTMLElement,
    onFirstWidth: (width: number) => void,
  ) => () => void;
  /**
   * Plans for the logical offset `scrollLeft` from the inline start at once.
   * The scroll waits until the months around that offset are mounted, so it
   * snaps to them and not to the months it leaves.
   */
  scrollTo: (scrollLeft: number, isRTL: boolean) => void;
}

/**
 * The side-by-side list's geometry for the shared window. The width changes
 * only with a resize, so a scroll reads the scroll offset alone.
 */
function createInlineGeometry(): InlineGeometry {
  const listeners = new Set<() => void>();
  let snapshot = UNMEASURED_INLINE;
  let scroller: HTMLElement | null = null;
  const publish = (next: InlineListWindowGeometry) => {
    snapshot = next;
    for (const listener of listeners) {
      listener();
    }
  };
  const onScroll = () => {
    if (scroller == null || !snapshot.isMeasured) {
      return;
    }
    // Right-to-left scrollers report a negative offset.
    const scrollLeft = Math.abs(scroller.scrollLeft);
    if (scrollLeft !== snapshot.scrollLeft) {
      publish({...snapshot, scrollLeft});
    }
  };
  return {
    subscribeInline: listener => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    getSnapshot: () => snapshot,
    getServerSnapshot: () => UNMEASURED_INLINE,
    connect: (nextScroller, onFirstWidth) => {
      scroller = nextScroller;
      nextScroller.addEventListener('scroll', onScroll, {passive: true});
      // One measurement pass per resize: the width and the scroll offset.
      const stop = observeResize(nextScroller, () => {
        const viewportWidth = nextScroller.clientWidth;
        if (viewportWidth <= 0) {
          return;
        }
        const isFirst = !snapshot.isMeasured;
        publish({
          isMeasured: true,
          viewportWidth,
          scrollLeft: Math.abs(nextScroller.scrollLeft),
        });
        if (isFirst) {
          afterFirstPlan(() => onFirstWidth(viewportWidth));
        }
      });
      return () => {
        nextScroller.removeEventListener('scroll', onScroll);
        stop();
        scroller = null;
        snapshot = UNMEASURED_INLINE;
      };
    },
    scrollTo: (scrollLeft, isRTL) => {
      if (scroller == null || !snapshot.isMeasured) {
        return;
      }
      const next = Math.max(0, scrollLeft);
      const target = scroller;
      if (next !== snapshot.scrollLeft) {
        publish({...snapshot, scrollLeft: next});
      }
      // The plan above renders synchronously; the write waits for that
      // commit and still lands before the next paint.
      queueMicrotask(() => {
        target.scrollLeft = isRTL ? -next : next;
      });
    },
  };
}

function SideBySideMonthList({
  handleRef,
  firstIndex,
  lastIndex,
  openIndex,
  renderMonth,
}: RangeMonthListProps) {
  const scrollerRef = useRef<HTMLDivElement | null>(null);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const isRTL = useDirection() === 'rtl';
  const count = Math.max(0, lastIndex - firstIndex + 1);
  const [geometry] = useState(createInlineGeometry);
  const width = useSyncExternalStore(
    geometry.subscribeInline,
    () => geometry.getSnapshot().viewportWidth ?? 0,
    () => 0,
  );
  // Two columns fill the scrollport. Until it is measured there is no
  // column, and nothing mounts.
  const columnSize = width > 0 ? (width - COLUMN_GAP) / 2 : 0;
  const stride = width > 0 ? columnSize + COLUMN_GAP : 0;
  const keys = useMemo(
    () => Array.from({length: count}, (_, row) => firstIndex + row),
    [count, firstIndex],
  );
  const offsets = useMemo(
    () => Array.from({length: count + 1}, (_, row) => row * stride),
    [count, stride],
  );
  const {segments, onItemFocus, onItemBlur} = useInlineListWindow({
    keys,
    offsets,
    insetStart: 0,
    insetEnd: 0,
    initialViewportWidth: ESTIMATED_VIEW_WIDTH,
    overscan: COLUMN_OVERSCAN,
    canWindow: stride > 0,
    geometry,
    viewport: scrollerRef,
    focusContainer: trackRef,
  });
  const {onFocus, onBlur} = useMonthFocus(onItemFocus, onItemBlur);

  const scrollToColumn = useCallback(
    (row: number, rowStride: number = stride) => {
      if (rowStride > 0) {
        const target = Math.min(Math.max(row, 0), Math.max(0, count - 2));
        geometry.scrollTo(target * rowStride, isRTL);
      }
    },
    [count, geometry, isRTL, stride],
  );

  // The opening month is the first column: the geometry store scrolls there
  // once its first width lands, with the stride that width gives. Later width
  // changes keep the first visible month in place through the shared window.
  const showOpeningColumn = useCommittedRef((firstWidth: number) =>
    scrollToColumn(
      openIndex - firstIndex,
      (firstWidth - COLUMN_GAP) / 2 + COLUMN_GAP,
    ),
  );

  // Connects the geometry to the horizontal scroller while it is mounted.
  const attachScroller = useCallback(
    (scroller: HTMLDivElement | null) => {
      scrollerRef.current = scroller;
      if (scroller == null) {
        return;
      }
      const disconnect = geometry.connect(scroller, firstWidth =>
        showOpeningColumn.current(firstWidth),
      );
      return () => {
        disconnect();
        scrollerRef.current = null;
      };
    },
    [geometry, showOpeningColumn],
  );

  useImperativeHandle(
    handleRef,
    () => ({
      showMonth: index => {
        const row = index - firstIndex;
        const first =
          stride > 0
            ? Math.round((geometry.getSnapshot().scrollLeft ?? 0) / stride)
            : 0;
        // A month already in one of the two columns stays where it is.
        if (row !== first && row !== first + 1) {
          scrollToColumn(row < first ? row : row - 1);
        }
      },
    }),
    [firstIndex, geometry, scrollToColumn, stride],
  );

  const children: ReactNode[] = [];
  if (stride > 0) {
    segments.forEach((segment: ListWindowSegment) => {
      if (segment.type === 'gap') {
        if (segment.end < count) {
          children.push(
            <div
              key={`gap-${segment.start}`}
              aria-hidden="true"
              {...stylex.props(styles.horizontalSpacer(segment.height))}
            />,
          );
        }
        return;
      }
      for (let row = segment.start; row < segment.end; row++) {
        const index = firstIndex + row;
        children.push(
          <div
            key={index}
            onFocus={event => onFocus(index, event)}
            onBlur={onBlur}
            {...stylex.props(
              styles.horizontalMonth,
              styles.horizontalSize(columnSize),
            )}>
            {renderMonth(index, undefined)}
          </div>,
        );
      }
    });
  }
  return (
    <div ref={attachScroller} {...stylex.props(styles.horizontalScroller)}>
      <div
        ref={trackRef}
        {...stylex.props(
          styles.horizontalTrack,
          styles.horizontalSize(Math.max(0, count * stride - COLUMN_GAP)),
        )}>
        {children}
      </div>
    </div>
  );
}

/** The range sheet's months: a vertical scroll on a compact screen, two columns otherwise. */
export function RangeMonthList(props: RangeMonthListProps) {
  return props.isCompact ? (
    <VerticalMonthList {...props} />
  ) : (
    <SideBySideMonthList {...props} />
  );
}
