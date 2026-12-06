// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file focusHistory.ts
 * @input Focus events in a layer's document and in the page that holds its
 *   frame.
 * @output Where focus came from as it entered a layer, also from the page
 *   into a frame (`noteFocusEnteringLayer`, kept by `watchLayerFocus` and
 *   `keepFocusHistory`), the opener a layer reads from it
 *   (`openerFocusLeft`), and a root's removal repair (`attachLayerFocus`).
 * @position Utility beside focusReturn.ts; used by Dialog. It is apart from
 *   focusReturn.ts so pages that use only focus return do not load it.
 */

import {
  cancelLayerFocus,
  frameHolding,
  isPageRoot,
  prepareFocusRepairOnRemoval,
  restoreLayerFocus,
  type LayerFocusRecord,
} from './focusReturn';
import {sharedWeakMap} from './sharedRealm';
import {isElement, isHTMLElement} from './nodeType';

// The element that just lost each page's focus to nothing, as focus that
// moves into a frame does. It holds only until the focus move ends (the next
// microtask), and a move of the page's focus to one of its own elements clears
// it. So it names the control that handed focus into a frame in that same
// move, never one the person left before. One pair of capture listeners per
// page, added with the first layer that needs it and removed with the last.
interface FocusHistory {
  leftToNothing: Element | null;
  users: number;
  /** Kept for the life of the page (`keepFocusHistory`). */
  isKept: boolean;
  readonly stop: () => void;
}
const focusHistories = sharedWeakMap<Document, FocusHistory>(
  'utils/focus-return/focus-histories',
  3,
);

function isFrameElement(element: EventTarget | null): boolean {
  return (
    isElement(element) &&
    (element.localName === 'iframe' || element.localName === 'frame')
  );
}

function holdFocusHistory(doc: Document): () => void {
  let history = focusHistories.get(doc);
  if (history == null) {
    const state: FocusHistory = {
      leftToNothing: null,
      users: 0,
      isKept: false,
      stop: () => {
        doc.removeEventListener('focusout', noteLeave, true);
        doc.removeEventListener('focusin', noteEnter, true);
      },
    };
    const noteEnter = (event: FocusEvent) => {
      // Focus that goes into a frame can focus the frame element first.
      if (!isFrameElement(event.target)) {
        state.leftToNothing = null;
      }
    };
    const noteLeave = (event: FocusEvent) => {
      const from = event.target;
      if (!isElement(from) || event.relatedTarget != null) {
        state.leftToNothing = null;
        return;
      }
      state.leftToNothing = from;
      queueMicrotask(() => {
        if (state.leftToNothing === from) {
          state.leftToNothing = null;
        }
      });
    };
    doc.addEventListener('focusout', noteLeave, true);
    doc.addEventListener('focusin', noteEnter, true);
    history = state;
    focusHistories.set(doc, history);
  }
  const held = history;
  held.users += 1;
  let isReleased = false;
  return () => {
    if (isReleased) {
      return;
    }
    isReleased = true;
    // A ref that detaches and attaches again in one commit (StrictMode) keeps
    // the history it had.
    queueMicrotask(() => {
      held.users -= 1;
      if (
        held.users === 0 &&
        !held.isKept &&
        focusHistories.get(doc) === held
      ) {
        held.stop();
        focusHistories.delete(doc);
      }
    });
  };
}

// The element focus came from as it last entered each layer from outside. An
// `autoFocus` field takes focus while React commits it, before the layer
// opens; in its own document the focus event names the element it left.
const focusEnteredFrom = sharedWeakMap<Element, Element>(
  'utils/focus-return/focus-entered-from',
  1,
);

/**
 * Notes where focus came from as it enters a layer from outside. Call it from
 * the layer root's capture `focus` handler.
 */
export function noteFocusEnteringLayer(event: {
  readonly currentTarget: EventTarget | null;
  readonly relatedTarget: EventTarget | null;
}): void {
  const layer = event.currentTarget;
  const from = event.relatedTarget;
  if (!isElement(layer) || (isElement(from) && layer.contains(from))) {
    return;
  }
  // In a frame, focus that came from the page names no related target: the
  // page's control that lost focus in this same move is where it came from.
  // Focus that enters from nothing clears an earlier note, so the note never
  // names an element the person left before.
  const frame = isElement(from) ? null : frameHolding(layer.ownerDocument);
  const source = isElement(from)
    ? from
    : frame == null
      ? null
      : (focusHistories.get(frame.ownerDocument)?.leftToNothing ?? null);
  if (source != null && source !== frame) {
    focusEnteredFrom.set(layer, source);
  } else {
    focusEnteredFrom.delete(layer);
  }
}

/**
 * Keeps the element that just lost `doc`'s focus to nothing, for the life of
 * the page. A layer that mounts already open in a frame, with a field that
 * takes focus as it mounts, finds the page's opener there: no layer was
 * attached to record it before. Call it once per module that opens such a
 * layer; later calls do nothing.
 */
export function keepFocusHistory(
  doc: Document | null = typeof document === 'undefined' ? null : document,
): void {
  if (doc != null && focusHistories.get(doc)?.isKept !== true) {
    holdFocusHistory(doc);
    const history = focusHistories.get(doc);
    if (history != null) {
      history.isKept = true;
    }
  }
}

/**
 * Keeps the element that just lost focus to nothing in the page that holds
 * `layer`'s frame, while the layer root is attached, so focus that enters the
 * layer from the page names its opener. A layer outside a frame keeps nothing.
 * Call it from the root's ref callback and return its result.
 */
export function watchLayerFocus(layer: Element): () => void {
  const frame = frameHolding(layer.ownerDocument);
  return frame == null ? () => {} : holdFocusHistory(frame.ownerDocument);
}

/**
 * `watchLayerFocus`, plus the focus repair for a root that leaves the
 * document while its layer is open: the focus the removal lost goes where a
 * close would send it. `getRecord` returns the layer's open record, if any.
 */
export function attachLayerFocus(
  layer: Element,
  getRecord: () => LayerFocusRecord | null,
  options?: {keepRestingFocus?: boolean},
): () => void {
  const unwatch = watchLayerFocus(layer);
  const repairOnRemoval = prepareFocusRepairOnRemoval(layer, options);
  return () => {
    unwatch();
    const record = getRecord();
    if (record == null || record.isDone) {
      return;
    }
    repairOnRemoval(() => {
      restoreLayerFocus(record, {warnsWhenNothingQualifies: false});
    });
    // After the repair's own check: a root StrictMode only pretended to remove
    // is still in the document and keeps its record.
    queueMicrotask(() => {
      if (!layer.isConnected) {
        cancelLayerFocus(record);
      }
    });
  };
}

/** Whether `element` can be the opener of `layer`, whose document `frame` holds. */
function canOpen(
  layer: Element,
  frame: Element | null,
  element: Element | null | undefined,
): element is HTMLElement {
  return (
    isHTMLElement(element) &&
    element.isConnected &&
    !isPageRoot(element) &&
    element !== frame &&
    !layer.contains(element)
  );
}

/**
 * The element focus came from as it moved into `layer` (an `autoFocus`
 * field): the element noted as focus entered the layer, or, for a layer in a
 * frame, the element that has the page's focus.
 */
export function openerFocusLeft(
  layer: Element,
  frame: Element | null,
): HTMLElement | null {
  const entered = focusEnteredFrom.get(layer);
  if (canOpen(layer, frame, entered)) {
    return entered;
  }
  const pageFocused = frame?.ownerDocument.activeElement;
  return canOpen(layer, frame, pageFocused) ? pageFocused : null;
}
