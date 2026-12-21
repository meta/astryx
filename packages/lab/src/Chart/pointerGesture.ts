// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file pointerGesture.ts
 * @output The pointer rules that ChartTooltip and ChartHeatmapGL share: a
 *   mouse hovers; touch and pen select from a press, scrub while down, and
 *   keep the selection after lift until it is dismissed; a page keeps one
 * @position Used by ChartTooltip's capture rect and ChartHeatmapGL's
 *   standalone hover tracking
 */

/** A pointer event from React or the DOM. */
interface GesturePointerEvent {
  pointerType: string;
  preventDefault(): void;
}

/** The gesture state of one chart. Keep it in a ref. */
export interface PointerGestureState {
  /** A touch or pen contact is down. */
  active: boolean;
  /** A touch or pen selection stays after lift. */
  kept: boolean;
  /** The press landed on the kept selection, so a lift there dismisses. */
  toggleOnUp: boolean;
  /** Removes the page listeners that dismiss a kept selection. */
  detach: (() => void) | null;
}

export function createPointerGestureState(): PointerGestureState {
  return {active: false, kept: false, toggleOnUp: false, detach: null};
}

export interface PointerGestureHandlers<E extends GesturePointerEvent> {
  down(e: E): void;
  move(e: E): void;
  up(): void;
  cancel(): void;
  leave(): void;
  /** Re-arms the page listeners for a kept selection, from a ref callback. */
  resume(): void;
  /** Removes the page listeners, from a ref callback cleanup. */
  suspend(): void;
}

// One kept touch selection per page. The latest selection to be kept wins.
let kept: {state: PointerGestureState; dismiss: () => void} | null = null;

/**
 * Releases a chart's page listeners and page ownership, for unmount. The
 * kept flag stays, so a re-attach can resume the selection.
 */
export function suspendPointerGesture(state: PointerGestureState): void {
  state.detach?.();
  if (kept?.state === state) {
    kept = null;
  }
}

/**
 * Builds the shared pointer handlers. `select` runs for a mouse move and for
 * a touch or pen press and move; `clear` ends the selection. `canStart` can
 * refuse a press, such as one outside the plot. `isSelected` says whether a
 * press lands on the current selection. `host` is the element whose presses
 * the chart handles itself; a press anywhere else dismisses a kept selection.
 */
export function pointerGestureHandlers<E extends GesturePointerEvent>(
  state: PointerGestureState,
  {
    select,
    clear,
    host,
    canStart = () => true,
    isSelected = () => false,
  }: {
    select: (e: E) => void;
    clear: () => void;
    host: () => Element | null;
    canStart?: (e: E) => boolean;
    isSelected?: (e: E) => boolean;
  },
): PointerGestureHandlers<E> {
  const suspend = () => suspendPointerGesture(state);

  const dismiss = () => {
    suspend();
    state.kept = false;
    state.active = false;
    state.toggleOnUp = false;
    clear();
  };

  const attach = () => {
    if (state.detach) {
      return;
    }
    const onPress = (e: PointerEvent) => {
      const own = host();
      if (!own || !(e.target instanceof Node) || !own.contains(e.target)) {
        dismiss();
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        dismiss();
      }
    };
    // The card has fixed coordinates, so any scroll leaves it misplaced.
    const onScroll = () => dismiss();
    document.addEventListener('pointerdown', onPress, true);
    document.addEventListener('keydown', onKey);
    window.addEventListener('scroll', onScroll, true);
    state.detach = () => {
      document.removeEventListener('pointerdown', onPress, true);
      document.removeEventListener('keydown', onKey);
      window.removeEventListener('scroll', onScroll, true);
      state.detach = null;
    };
  };

  const takePage = () => {
    if (kept && kept.state !== state) {
      kept.dismiss();
    }
  };
  const keep = () => {
    takePage();
    state.kept = true;
    kept = {state, dismiss};
    attach();
  };

  return {
    down(e) {
      if (e.pointerType === 'mouse') {
        return;
      }
      if (!canStart(e)) {
        if (state.kept) {
          dismiss();
        }
        return;
      }
      // A press does not select text.
      e.preventDefault();
      takePage();
      state.toggleOnUp = state.kept && isSelected(e);
      state.active = true;
      if (!state.toggleOnUp) {
        select(e);
      }
    },
    move(e) {
      if (e.pointerType === 'mouse') {
        if (state.kept) {
          suspend();
          state.kept = false;
        }
        select(e);
        return;
      }
      if (state.active) {
        if (state.toggleOnUp && !isSelected(e)) {
          state.toggleOnUp = false;
        }
        if (!state.toggleOnUp) {
          select(e);
        }
      }
    },
    up() {
      if (!state.active) {
        return;
      }
      state.active = false;
      if (state.toggleOnUp) {
        dismiss();
        return;
      }
      keep();
    },
    cancel() {
      if (state.active || state.kept) {
        dismiss();
      }
    },
    leave() {
      if (!state.active && !state.kept) {
        clear();
      }
    },
    resume() {
      if (state.kept) {
        keep();
      }
    },
    suspend,
  };
}

const panClaims = new WeakMap<SVGSVGElement, number>();

/**
 * Lets a touch drag sideways scrub the chart while vertical swipes and pinch
 * zoom stay with the page. Browsers read touch-action from the svg, not from
 * an SVG shape inside it. An interactive chart's 'none' is left alone. Call
 * from a ref callback; the returned function releases the claim.
 */
export function claimSidewaysScrub(svg: SVGSVGElement): () => void {
  if (svg.style.touchAction === 'none') {
    return () => {};
  }
  const claims = panClaims.get(svg) ?? 0;
  if (claims === 0) {
    svg.style.touchAction = 'pan-y pinch-zoom';
  }
  panClaims.set(svg, claims + 1);
  return () => {
    const left = (panClaims.get(svg) ?? 1) - 1;
    panClaims.set(svg, left);
    if (left === 0 && svg.style.touchAction === 'pan-y pinch-zoom') {
      svg.style.touchAction = '';
    }
  };
}
