// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file pointerGesture.ts
 * @output The pointer rules that ChartTooltip and ChartHeatmapGL share: a
 *   mouse hovers; touch and pen select from a press, scrub while down, and
 *   keep the selection after lift until it is dismissed; a page keeps one;
 *   Escape reaches it through the caller's shared layer dismissal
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
  /** Ends the selection, for the shared Escape stack. */
  dismiss(): void;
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
 * the chart handles itself; a press anywhere else in its document dismisses a
 * kept selection. `onKeptChange` reports when a selection becomes kept or
 * ends, with the function that ends it, so the caller can join the shared
 * Escape stack while one is kept.
 */
export function pointerGestureHandlers<E extends GesturePointerEvent>(
  state: PointerGestureState,
  {
    select,
    clear,
    host,
    canStart = () => true,
    isSelected = () => false,
    onKeptChange = () => {},
  }: {
    select: (e: E) => void;
    clear: () => void;
    host: () => Element | null;
    canStart?: (e: E) => boolean;
    isSelected?: (e: E) => boolean;
    onKeptChange?: (kept: boolean, dismiss: () => void) => void;
  },
): PointerGestureHandlers<E> {
  const suspend = () => suspendPointerGesture(state);

  const dismiss = () => {
    suspend();
    const wasKept = state.kept;
    state.kept = false;
    state.active = false;
    state.toggleOnUp = false;
    clear();
    if (wasKept) {
      onKeptChange(false, dismiss);
    }
  };

  const attach = () => {
    if (state.detach) {
      return;
    }
    const own = host();
    const doc = own?.ownerDocument ?? document;
    const view = doc.defaultView ?? window;
    // A closed shadow root hides its descendants from the document. Each
    // outer listener defers to the inner root that can see the target.
    const levels: {target: Node; innerHost: Element | null}[] = [];
    let node: Node | null = own;
    let innerHost: Element | null = null;
    while (node) {
      const root = node.getRootNode();
      if (root.nodeType !== Node.DOCUMENT_FRAGMENT_NODE || !('host' in root)) {
        break;
      }
      levels.unshift({target: root, innerHost});
      innerHost = (root as ShadowRoot).host;
      node = innerHost;
    }
    levels.unshift({target: doc, innerHost});
    // A root marks each press it sees. A press on a shadow host's own box
    // never reaches its root, so the host ends the selection for an unmarked
    // press after the root had its turn.
    const listeners: {
      target: Node;
      type: 'capture' | 'bubble';
      fn: (e: Event) => void;
    }[] = [];
    for (const {target, innerHost: inner} of levels) {
      const seen = new WeakSet<Event>();
      const judge = (e: Event) => {
        seen.add(e);
        const current = host();
        const path = e.composedPath();
        if (current && path.includes(current)) {
          return;
        }
        // The press is inside a shadow host whose root judges it next.
        if (inner && path.includes(inner)) {
          return;
        }
        dismiss();
      };
      target.addEventListener('pointerdown', judge, true);
      listeners.push({target, type: 'capture', fn: judge});
      if (target !== doc) {
        const shadowHost = (target as ShadowRoot).host;
        const onHost = (e: Event) => {
          if (!seen.has(e)) {
            dismiss();
          }
        };
        shadowHost.addEventListener('pointerdown', onHost);
        listeners.push({target: shadowHost, type: 'bubble', fn: onHost});
      }
    }
    // The card has fixed coordinates, so any scroll leaves it misplaced.
    const onScroll = () => dismiss();
    view.addEventListener('scroll', onScroll, true);
    state.detach = () => {
      for (const {target, type, fn} of listeners) {
        target.removeEventListener('pointerdown', fn, type === 'capture');
      }
      view.removeEventListener('scroll', onScroll, true);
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
    const wasKept = state.kept;
    state.kept = true;
    kept = {state, dismiss};
    attach();
    if (!wasKept) {
      onKeptChange(true, dismiss);
    }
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
          onKeptChange(false, dismiss);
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
    dismiss,
  };
}
