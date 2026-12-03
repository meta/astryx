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
import {useCommittedRefInto} from '@astryxdesign/core/internal/committed-ref';
import {observeMutations} from '@astryxdesign/core/internal/line-clamp';
import {isRtlElement} from '@astryxdesign/core/internal/touch';
import {
  anchorPosition,
  coversViewport,
  INITIAL_POSITION,
  isAtEnd,
  movePosition,
  overlaps,
  readScrollWindow,
  resizePosition,
  visibleWindow,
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
type Axis = keyof Axes<unknown>;

// A dragged thumb's overscan returns once it rests for both: pointer moves can
// come less often than frames, and frames can come late on a busy page.
const DRAG_REST_MS = 100;
const DRAG_REST_FRAMES = 3;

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

  // A thumb drag move that leaves the mounted window behind mounts only the
  // visible items on its axis; the overscan returns at rest.
  const heldThumbs = useRef<Axes<boolean>>({row: false, column: false});
  const dragMoves = useRef<Axes<boolean>>({row: false, column: false});
  const dragMovedAt = useRef(0);
  const dragStillFrames = useRef(0);
  const isPartial = useRef<Axes<boolean>>({row: false, column: false});
  const fillFrame = useRef<number | null>(null);

  const planAxis = useCallback(
    (axis: Axis, isFilling: boolean) => {
      const geometry = axes[axis];
      const target = position.current[axis];
      const current = mounted.current[axis];
      if (isFilling && isPartial.current[axis]) {
        isPartial.current[axis] = false;
        return readScrollWindow(geometry, target);
      }
      if (keepsWindow(geometry, target, current)) {
        return current;
      }
      const full = readScrollWindow(geometry, target);
      // A window that shares items with the mounted one keeps the full window.
      isPartial.current[axis] =
        dragMoves.current[axis] && !overlaps(full, current);
      return isPartial.current[axis] ? visibleWindow(geometry, target) : full;
    },
    [axes],
  );

  const commit = useCallback(
    (isFilling = false) => {
      const target = position.current;
      const previousRange = mounted.current;
      let row = planAxis('row', isFilling);
      let column = planAxis('column', isFilling);
      dragMoves.current = {row: false, column: false};
      if (
        row.start === previousRange.row.start &&
        row.end === previousRange.row.end
      ) {
        row = previousRange.row;
      }
      if (
        column.start === previousRange.column.start &&
        column.end === previousRange.column.end
      ) {
        column = previousRange.column;
      }
      if (row !== previousRange.row || column !== previousRange.column) {
        const nextRange = {row, column};
        // Publish both ranges before translating the table so no frame has a gap.
        flushSync(() => setRange(nextRange));
        mounted.current = nextRange;
      }
      paint(target, mounted.current, inlineSign.current);
      if (
        (isPartial.current.row || isPartial.current.column) &&
        fillFrame.current === null
      ) {
        fillFrame.current = requestAnimationFrame(function fillAtRest() {
          fillFrame.current = null;
          const stillFrames = ++dragStillFrames.current;
          const isHeld =
            (isPartial.current.row && heldThumbs.current.row) ||
            (isPartial.current.column && heldThumbs.current.column);
          if (
            isHeld &&
            (Date.now() - dragMovedAt.current < DRAG_REST_MS ||
              stillFrames < DRAG_REST_FRAMES)
          ) {
            fillFrame.current = requestAnimationFrame(fillAtRest);
            return;
          }
          commitLatest.current(true);
        });
      }
    },
    [paint, planAxis],
  );
  const commitLatest = useRef(commit);
  useCommittedRefInto(commitLatest, commit);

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
  // Commits now, so no frame shows the gap that shrunken rows leave.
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

  const setPosition = useCallback(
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
  const navigate = useCallback(
    (next: Axes<ScrollPosition>) => {
      if (!setPosition(next)) {
        return false;
      }
      // Any other input in the frame mounts full windows.
      dragMoves.current = {row: false, column: false};
      return true;
    },
    [setPosition],
  );

  const startDrag = useCallback((axis: Axis) => {
    heldThumbs.current[axis] = true;
    dragMovedAt.current = Date.now();
    dragStillFrames.current = 0;
  }, []);
  const endDrag = useCallback((axis: Axis) => {
    heldThumbs.current[axis] = false;
  }, []);
  const navigateAxis = useCallback(
    (axis: keyof Axes<unknown>, next: ScrollPosition) =>
      navigate({...position.current, [axis]: next}),
    [navigate],
  );
  const dragAxis = useCallback(
    (axis: Axis, next: ScrollPosition) => {
      if (!setPosition({...position.current, [axis]: next})) {
        return false;
      }
      // Only a move of a held thumb mounts the visible-only window.
      dragMoves.current[axis] = heldThumbs.current[axis];
      dragMovedAt.current = Date.now();
      dragStillFrames.current = 0;
      return true;
    },
    [setPosition],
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
        if (fillFrame.current !== null) {
          cancelAnimationFrame(fillFrame.current);
          fillFrame.current = null;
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
    startDrag,
    dragAxis,
    endDrag,
  };
}
