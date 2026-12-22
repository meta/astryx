// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file pointerGesture.ts
 * @output The pointer rules that ChartTooltip and ChartHeatmapGL share: a
 *   mouse hovers; touch and pen select from a press, scrub while down, and
 *   clear on lift or cancel
 * @position Used by ChartTooltip's capture rect and ChartHeatmapGL's
 *   standalone hover tracking
 */

/** A pointer event from React or the DOM. */
interface GesturePointerEvent {
  pointerType: string;
  preventDefault(): void;
}

/** A touch or pen gesture that is in progress. Keep it in a ref. */
export interface PointerGestureState {
  active: boolean;
}

export function createPointerGestureState(): PointerGestureState {
  return {active: false};
}

export interface PointerGestureHandlers<E extends GesturePointerEvent> {
  down(e: E): void;
  move(e: E): void;
  /** For pointerup and pointercancel. */
  up(): void;
  leave(): void;
}

/**
 * Builds the shared pointer handlers. `select` runs for a mouse move and for
 * a touch or pen press and move; `clear` runs on lift, cancel, and a mouse
 * leave. `canStart` can refuse a touch or pen press, such as one outside
 * the plot.
 */
export function pointerGestureHandlers<E extends GesturePointerEvent>(
  state: PointerGestureState,
  {
    select,
    clear,
    canStart = () => true,
  }: {
    select: (e: E) => void;
    clear: () => void;
    canStart?: (e: E) => boolean;
  },
): PointerGestureHandlers<E> {
  return {
    down(e) {
      if (e.pointerType !== 'mouse' && canStart(e)) {
        // A press does not select text.
        e.preventDefault();
        state.active = true;
        select(e);
      }
    },
    move(e) {
      if (e.pointerType === 'mouse' || state.active) {
        select(e);
      }
    },
    up() {
      if (state.active) {
        state.active = false;
        clear();
      }
    },
    leave() {
      if (!state.active) {
        clear();
      }
    },
  };
}
