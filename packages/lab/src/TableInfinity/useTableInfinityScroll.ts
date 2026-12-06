// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file useTableInfinityScroll.ts
 * @input A bounded row and column viewport, physical wheel deltas and touch pans
 * @output One committed window and two logical positions
 * @position Frame controller for the Lab Table plugin
 */
import {
  useCallback,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent,
} from 'react';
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

// A held thumb rests only after the time and the frame count below.
// Pointer moves can come less often than frames. Frames can come late on a
// busy page.
const DRAG_REST_MS = 100;
const DRAG_REST_FRAMES = 3;

/** The input that moved an axis since the last commit: its held thumb, other input or none. */
type Move = 'drag' | 'other' | null;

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

  // When a held thumb's move leaves the mounted window, only the visible items
  // on that axis mount. The overscan returns at rest. Each axis keeps its own
  // thumb, move and rest clock.
  const heldThumbs = useRef<Axes<boolean>>({row: false, column: false});
  const moves = useRef<Axes<Move>>({row: null, column: null});
  const dragMovedAt = useRef<Axes<number>>({row: 0, column: 0});
  const stillFrames = useRef<Axes<number>>({row: 0, column: 0});
  const isPartial = useRef<Axes<boolean>>({row: false, column: false});
  const fillFrame = useRef<number | null>(null);

  const planAxis = useCallback(
    (axis: Axis, isFilling: boolean) => {
      const geometry = axes[axis];
      const target = position.current[axis];
      const current = mounted.current[axis];
      const move = moves.current[axis];
      // Any other input on a visible-only axis brings its overscan back.
      if (isPartial.current[axis] && (isFilling || move === 'other')) {
        isPartial.current[axis] = false;
        return readScrollWindow(geometry, target);
      }
      // A drag move from a visible-only window decides by overlap, even when
      // that window covers the viewport.
      const isDragFromPartial = isPartial.current[axis] && move === 'drag';
      if (!isDragFromPartial && keepsWindow(geometry, target, current)) {
        return current;
      }
      const full = readScrollWindow(geometry, target);
      // Overscan already absorbs a move that shares items with the mounted window.
      isPartial.current[axis] = move === 'drag' && !overlaps(full, current);
      return isPartial.current[axis] ? visibleWindow(geometry, target) : full;
    },
    [axes],
  );

  const commit = useCallback(
    (filling: Axes<boolean> = {row: false, column: false}) => {
      const target = position.current;
      const previousRange = mounted.current;
      let row = planAxis('row', filling.row);
      let column = planAxis('column', filling.column);
      moves.current = {row: null, column: null};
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
          const isRested = (axis: Axis) => {
            const frames = ++stillFrames.current[axis];
            return (
              !heldThumbs.current[axis] ||
              (Date.now() - dragMovedAt.current[axis] >= DRAG_REST_MS &&
                frames >= DRAG_REST_FRAMES)
            );
          };
          const filling = {
            row: isPartial.current.row && isRested('row'),
            column: isPartial.current.column && isRested('column'),
          };
          if (filling.row || filling.column) {
            commitLatest.current(filling);
          }
          if (
            (isPartial.current.row || isPartial.current.column) &&
            fillFrame.current === null
          ) {
            fillFrame.current = requestAnimationFrame(fillAtRest);
          }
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
  // Effect: synchronizes the scroll container's table transforms and mounted
  // window with new axis geometry before the browser paints. Not a callback,
  // ref callback or CSS because the geometry arrives as props, not from an
  // event, and the repaint must land before the first frame that shows it.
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
      const previous = position.current;
      if (!setPosition(next)) {
        return false;
      }
      for (const axis of ['row', 'column'] as const) {
        if (!equal(previous[axis], next[axis])) {
          moves.current[axis] = 'other';
        }
      }
      return true;
    },
    [setPosition],
  );

  const startDrag = useCallback((axis: Axis) => {
    heldThumbs.current[axis] = true;
    dragMovedAt.current[axis] = Date.now();
    stillFrames.current[axis] = 0;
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
      moves.current[axis] = heldThumbs.current[axis] ? 'drag' : 'other';
      dragMovedAt.current[axis] = Date.now();
      stillFrames.current[axis] = 0;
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
  const pan = useRef<{pointer: number; x: number; y: number} | null>(null);
  const startPan = useCallback((event: PointerEvent) => {
    if (event.pointerType !== 'touch' || pan.current !== null) {
      return;
    }
    pan.current = {
      pointer: event.pointerId,
      x: event.clientX,
      y: event.clientY,
    };
  }, []);
  const movePan = useCallback(
    (event: PointerEvent) => {
      const held = pan.current;
      if (held === null || held.pointer !== event.pointerId) {
        return;
      }
      // The content moves with the finger, so a move down shows earlier rows.
      const deltaX = held.x - event.clientX;
      const deltaY = held.y - event.clientY;
      held.x = event.clientX;
      held.y = event.clientY;
      const current = position.current;
      navigate({
        row: movePosition(axes.row, current.row, deltaY),
        column: movePosition(
          axes.column,
          current.column,
          deltaX * inlineSign.current,
        ),
      });
    },
    [axes, navigate],
  );
  const endPan = useCallback((event: PointerEvent) => {
    if (pan.current?.pointer === event.pointerId) {
      pan.current = null;
    }
  }, []);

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
    startPan,
    movePan,
    endPan,
    isRowAtEnd,
    refreshRows,
    startDrag,
    dragAxis,
    endDrag,
  };
}
