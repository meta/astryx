// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * useGridGestures — HAND-BUILT STAND-IN for drag-to-select on a virtualised grid: the library has no selectable grid, and
 * React Native's responder system is the only touch source for it here (it runs on the JS thread).
 *
 * - Drag to select (select mode, one finger, a horizontal start so a vertical drag still scrolls): the item under the
 *   finger extends a range from the first item touched, adding when that item was unselected and removing when it was
 *   selected; near the top or bottom edge the list auto-scrolls (a JS timer driving `scrollToOffset`).
 * - Two fingers are never claimed here: the grid's PinchScaleView owns the pinch natively (PhotoGrid). A touch sequence
 *   that is not a tap (`isNotATap`): one that had two fingers down (a pinch too small to begin leaves React Native's
 *   press alive, and its release must not open a photo), or one whose first finger landed while the grid was settling
 *   (`isSettling`: a pinch's new columns rendering, when the cell under the finger is about to hold another photo).
 *
 * The handlers sit on the list itself (see PhotoGrid), where React Native's ScrollView overrides the start-capture and
 * termination handlers.
 */
import {useCallback, useMemo, useRef} from 'react';
import type {GestureResponderEvent} from 'react-native';
import {useDragOwner} from '@astryxdesign/react-native';
import {dragSelection, itemAt} from '../data';
import type {GridLayout} from '../data';

/** Auto-scroll: the edge band and the step per tick (dp), every frame-ish tick. */
const AUTO_TICK_MS = 16;

export interface GridFrame {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface GridGestureOptions {
  readonly layout: GridLayout;
  readonly ids: readonly string[];
  readonly width: number;
  readonly isRTL: boolean;
  readonly slop: number;
  /** The auto-scroll band at each edge and its step per tick. */
  readonly edge: number;
  readonly autoStep: number;
  readonly selecting: boolean;
  readonly selected: ReadonlySet<string>;
  readonly onSelectedChange: (next: Set<string>) => void;
  /** Live list geometry, kept by the grid. */
  readonly frame: React.RefObject<GridFrame>;
  readonly scroll: React.RefObject<{
    y: number;
    insetTop: number;
    insetBottom: number;
    /** The content padding above the rows (rows' offsets start below it). */
    contentTop: number;
  }>;
  readonly scrollTo: (offset: number) => void;
  /** Whether the grid is settling (a pinch's column change not drawn yet): a touch that lands then is not a tap. */
  readonly isSettling?: () => boolean;
}

/** Drag-select's directions (select mode). */
const SELECT_OWNS = Object.freeze({left: true, right: true});

export function useGridGestures(options: GridGestureOptions) {
  const live = useRef(options);
  live.current = options;
  const start = useRef<{x: number; y: number} | null>(null);
  const mode = useRef<'none' | 'select'>('none');
  // Whether our own capture claimed the touch. The handlers sit on the list, so React Native's ScrollView also forwards
  // its own responder grant here (a scroll, or a touch that stops momentum): only a grant we claimed starts a drag-select.
  const claimed = useRef(false);
  const select = useRef({
    anchor: -1,
    adding: true,
    base: new Set<string>() as ReadonlySet<string>,
    x: 0,
    y: 0,
  });
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  // Whether the current touch sequence is not a tap: it has had two fingers down, or its first finger landed while the
  // grid was settling. Set when that finger lands, re-read when a first finger lands, and cleared on the tick after the
  // last finger lifts (the press released by that lift still reads it; an accessibility activate later, which sends no
  // touch, does not).
  const notATap = useRef(false);
  const clearNotATapSoon = () => {
    if (!notATap.current) {
      return;
    }
    setTimeout(() => {
      notATap.current = false;
    }, 0);
  };
  // One declaration (useDragOwner): in select mode a horizontal start is the drag-select's, so a JavaScript navigator
  // defers it. The handlers sit on the list, so no native frame is drawn (a horizontal drag on a vertical list is not
  // the list's on iOS either).
  const owner = useDragOwner({
    owns: options.selecting ? SELECT_OWNS : {},
    enabled: options.selecting,
  });
  const ownerTouch = owner.touchProps;

  const contentPoint = (pageX: number, pageY: number) => {
    const frame = live.current.frame.current!;
    return {
      x: pageX - frame.x,
      y:
        pageY -
        frame.y +
        live.current.scroll.current!.y -
        live.current.scroll.current!.contentTop,
    };
  };
  const itemUnder = (pageX: number, pageY: number) => {
    const o = live.current;
    const p = contentPoint(pageX, pageY);
    return itemAt(o.layout, p.x, p.y, o.isRTL, o.width);
  };

  const stopAuto = () => {
    if (timer.current) {
      clearInterval(timer.current);
    }
    timer.current = null;
  };
  const extend = () => {
    const o = live.current;
    const s = select.current;
    const index = itemUnder(s.x, s.y);
    if (index === null || s.anchor < 0) {
      return;
    }
    o.onSelectedChange(dragSelection(o.ids, s.base, s.anchor, index, s.adding));
  };

  const startSelect = (pageX: number, pageY: number) => {
    const o = live.current;
    const index = itemUnder(pageX, pageY);
    if (index === null) {
      return;
    }
    const id = o.ids[index]!;
    mode.current = 'select';
    select.current = {
      anchor: index,
      adding: !o.selected.has(id),
      base: new Set(o.selected),
      x: pageX,
      y: pageY,
    };
    extend();
    stopAuto();
    timer.current = setInterval(() => {
      const current = live.current;
      const frame = current.frame.current!;
      const scroll = current.scroll.current!;
      const top = frame.y + scroll.insetTop + current.edge;
      const bottom = frame.y + frame.height - scroll.insetBottom - current.edge;
      const y = select.current.y;
      const delta =
        y < top ? -current.autoStep : y > bottom ? current.autoStep : 0;
      if (delta === 0) {
        return;
      }
      const max = Math.max(
        -scroll.insetTop,
        current.layout.total - frame.height + scroll.insetBottom,
      );
      const offset = Math.min(
        max,
        Math.max(-scroll.insetTop, scroll.y + delta),
      );
      if (offset === scroll.y) {
        return;
      }
      current.scrollTo(offset);
      scroll.y = offset;
      extend();
    }, AUTO_TICK_MS);
  };

  const end = useCallback(() => {
    claimed.current = false;
    mode.current = 'none';
    stopAuto();
    start.current = null;
  }, []);

  const handlers = useMemo(
    () => ({
      onTouchStart: (event: GestureResponderEvent) => {
        ownerTouch.onTouchStart(event);
        const touches = event.nativeEvent.touches ?? [];
        if (touches.length >= 2) {
          notATap.current = true;
        } else {
          notATap.current = live.current.isSettling?.() ?? false;
        }
        // A drag-select starts from one finger; a second finger is the pinch's (natively), never a select.
        start.current =
          touches.length <= 1
            ? {x: event.nativeEvent.pageX, y: event.nativeEvent.pageY}
            : null;
      },
      onTouchEnd: (event: GestureResponderEvent) => {
        ownerTouch.onTouchEnd(event);
        if ((event.nativeEvent.touches?.length ?? 0) === 0) {
          if (mode.current === 'none') {
            start.current = null;
          }
          clearNotATapSoon();
        }
      },
      onTouchCancel: (event: GestureResponderEvent) => {
        if ((event.nativeEvent.touches?.length ?? 0) === 0) {
          clearNotATapSoon();
        }
      },
      onMoveShouldSetResponderCapture: (event: GestureResponderEvent) => {
        const s = start.current;
        if (
          (event.nativeEvent.touches?.length ?? 0) >= 2 ||
          !live.current.selecting ||
          !s
        ) {
          return false;
        }
        const dx = event.nativeEvent.pageX - s.x;
        const dy = event.nativeEvent.pageY - s.y;
        const wants =
          Math.abs(dx) > live.current.slop && Math.abs(dx) > Math.abs(dy) * 1.2;
        if (wants) {
          claimed.current = true;
        }
        return wants;
      },
      onResponderGrant: () => {
        if (claimed.current && live.current.selecting && start.current) {
          startSelect(start.current.x, start.current.y);
        }
      },
      onResponderMove: (event: GestureResponderEvent) => {
        if (mode.current !== 'select') {
          return;
        }
        select.current.x = event.nativeEvent.pageX;
        select.current.y = event.nativeEvent.pageY;
        extend();
      },
      onResponderTerminationRequest: () => mode.current === 'none',
      onResponderRelease: end,
      onResponderTerminate: end,
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- every handler reads the live options through a ref
    [end, ownerTouch],
  );

  const isNotATap = useCallback(() => notATap.current, []);
  return {handlers, isNotATap};
}
