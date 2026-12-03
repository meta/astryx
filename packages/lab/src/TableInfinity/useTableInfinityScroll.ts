// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file useTableInfinityScroll.ts
 * @input A bounded row and column viewport and physical wheel deltas
 * @output One committed window and two logical positions
 * @position Frame controller for the Lab Table plugin
 */
import {useCallback, useLayoutEffect, useMemo, useRef, useState} from 'react';
import {flushSync} from 'react-dom';
import {observeMutations} from '@astryxdesign/core/internal/line-clamp';
import {isRtlElement} from '@astryxdesign/core/internal/touch';
import {
  anchorPosition,
  coversViewport,
  INITIAL_POSITION,
  isAtEnd,
  movePosition,
  readScrollWindow,
  resizePosition,
  type ScrollGeometry,
  type ScrollPosition,
} from './scrollWindow';

interface Axes<T> {
  row: T;
  column: T;
}

type Range = ReturnType<typeof readScrollWindow>;
type Ranges = Axes<Range>;

function clampToAxis(range: Range, geometry: ScrollGeometry): Range {
  const end = Math.min(range.end, geometry.itemCount);
  return end === range.end ? range : {start: Math.min(range.start, end), end};
}

// Items past a smaller count no longer exist, so their window cannot stay.
function keepsWindow(
  geometry: ScrollGeometry,
  position: ScrollPosition,
  range: Range,
) {
  return (
    range.end <= geometry.itemCount && coversViewport(geometry, position, range)
  );
}

const origin: Axes<ScrollPosition> = {
  row: INITIAL_POSITION,
  column: INITIAL_POSITION,
};

function advance(
  geometry: ScrollGeometry,
  position: ScrollPosition,
  delta: number,
  mode: number,
) {
  const scale =
    mode === 1 ? geometry.itemHeight : mode === 2 ? geometry.viewportHeight : 1;
  return movePosition(geometry, position, delta * scale);
}

function equal(a: ScrollPosition, b: ScrollPosition) {
  return a.index === b.index && a.offset === b.offset;
}

export function useTableInfinityScroll(
  axes: Axes<ScrollGeometry>,
  direction: 'ltr' | 'rtl' | undefined,
  paint: (
    position: Axes<ScrollPosition>,
    range: Ranges,
    inlineSign: number,
  ) => void,
) {
  const [range, setRange] = useState<Ranges>(() => ({
    row: readScrollWindow(axes.row, origin.row),
    column: readScrollWindow(axes.column, origin.column),
  }));
  const mounted = useRef(range);
  const position = useRef(origin);
  const frame = useRef<number | null>(null);
  const inlineSign = useRef(1);
  const readInlineSign = useCallback(() => inlineSign.current, []);

  const commit = useCallback(() => {
    const target = position.current;
    const previousRange = mounted.current;
    const row = keepsWindow(axes.row, target.row, previousRange.row)
      ? previousRange.row
      : readScrollWindow(axes.row, target.row);
    const column = keepsWindow(axes.column, target.column, previousRange.column)
      ? previousRange.column
      : readScrollWindow(axes.column, target.column);
    if (row !== previousRange.row || column !== previousRange.column) {
      const nextRange = {row, column};
      // Publish both ranges before translating the table so no frame has a gap.
      flushSync(() => setRange(nextRange));
      mounted.current = nextRange;
    }
    paint(target, mounted.current, inlineSign.current);
  }, [axes, paint]);

  const schedule = useCallback(() => {
    if (frame.current === null) {
      frame.current = requestAnimationFrame(() => {
        frame.current = null;
        commit();
      });
    }
  }, [commit]);

  const plannedAxes = useRef(axes);
  // Effect: syncs the logical position, the mounted window and the table's
  // transforms with new geometry before the browser paints.
  useLayoutEffect(() => {
    const previous = plannedAxes.current;
    if (previous === axes) {
      return;
    }
    plannedAxes.current = axes;
    const current = position.current;
    position.current = {
      row:
        previous.row === axes.row
          ? current.row
          : resizePosition(previous.row, axes.row, current.row),
      column:
        previous.column === axes.column
          ? current.column
          : resizePosition(previous.column, axes.column, current.column),
    };
    if (frame.current !== null) {
      cancelAnimationFrame(frame.current);
      frame.current = null;
    }
    // React cannot flush a range update inside a layout effect; a microtask still runs before paint.
    let isCancelled = false;
    queueMicrotask(() => {
      if (!isCancelled) {
        commit();
      }
    });
    return () => {
      isCancelled = true;
    };
  }, [axes, commit]);

  const isRowAtEnd = useCallback(
    () => isAtEnd(axes.row, position.current.row),
    [axes],
  );
  // Row sizes changed in place: keep the first visible row, and replace the
  // window now when it no longer covers the viewport, so no frame is blank.
  const refreshRows = useCallback(
    (wasAtEnd: boolean) => {
      const current = position.current;
      position.current = {
        ...current,
        row: anchorPosition(axes.row, current.row, wasAtEnd),
      };
      commit();
    },
    [axes, commit],
  );

  const navigate = useCallback(
    (next: Axes<ScrollPosition>) => {
      const previous = position.current;
      if (
        equal(previous.row, next.row) &&
        equal(previous.column, next.column)
      ) {
        return false;
      }
      position.current = next;
      schedule();
      return true;
    },
    [schedule],
  );

  const navigateAxis = useCallback(
    (axis: keyof Axes<unknown>, next: ScrollPosition) =>
      navigate({...position.current, [axis]: next}),
    [navigate],
  );
  const moveAxis = useCallback(
    (axis: keyof Axes<unknown>, delta: number) =>
      navigateAxis(
        axis,
        movePosition(axes[axis], position.current[axis], delta),
      ),
    [axes, navigateAxis],
  );
  const readPosition = useCallback(
    (axis: keyof Axes<unknown>) => position.current[axis],
    [],
  );

  const attach = useCallback(
    (node: HTMLDivElement | null) => {
      if (node === null) {
        return;
      }
      // A direction change can move the inline start without remounting the frame.
      const refreshDirection = () => {
        const next = (
          direction == null ? isRtlElement(node) : direction === 'rtl'
        )
          ? -1
          : 1;
        if (next !== inlineSign.current) {
          inlineSign.current = next;
          schedule();
        }
      };
      refreshDirection();
      const stops: Array<() => void> = [];
      if (direction == null) {
        for (let element: Element | null = node; element != null;) {
          stops.push(
            observeMutations(
              element,
              {attributes: true, attributeFilter: ['dir', 'class', 'style']},
              refreshDirection,
            ),
          );
          const root = element.getRootNode();
          element =
            element.assignedSlot ??
            element.parentElement ??
            (root instanceof ShadowRoot ? root.host : null);
        }
      }
      if (position.current !== origin) {
        schedule();
      }
      const onWheel = (event: WheelEvent) => {
        if (event.ctrlKey) {
          return;
        }
        let {deltaX, deltaY} = event;
        if (event.shiftKey && deltaX === 0) {
          deltaX = deltaY;
          deltaY = 0;
        }
        const current = position.current;
        const handled = navigate({
          row: advance(axes.row, current.row, deltaY, event.deltaMode),
          column: advance(
            axes.column,
            current.column,
            deltaX * inlineSign.current,
            event.deltaMode,
          ),
        });
        if (handled) {
          event.preventDefault();
        }
      };
      node.addEventListener('wheel', onWheel, {passive: false});
      return () => {
        for (const stop of stops) {
          stop();
        }
        node.removeEventListener('wheel', onWheel);
        if (frame.current !== null) {
          cancelAnimationFrame(frame.current);
          frame.current = null;
        }
      };
    },
    [axes, direction, navigate, schedule],
  );

  // A smaller count can leave the mounted window past the axis until the next
  // commit replaces it: render only the items that still exist.
  const visibleRange = useMemo(() => {
    const row = clampToAxis(range.row, axes.row);
    const column = clampToAxis(range.column, axes.column);
    return row === range.row && column === range.column ? range : {row, column};
  }, [axes, range]);
  return {
    range: visibleRange,
    attach,
    navigate,
    navigateAxis,
    moveAxis,
    readPosition,
    readInlineSign,
    isRowAtEnd,
    refreshRows,
  };
}
