// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file focusHistory.ts
 * @input Focus events in a layer's document and in the page that holds its
 *   frame.
 * @output The recent focus a layer reads to find an opener that focus already
 *   left (`openerFocusLeft`), the ref callbacks that keep it
 *   (`watchLayerFocus`, `attachLayerFocus`) and the page's kept history
 *   (`keepFocusHistory`).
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

// Each document's recent focus, kept while an attached layer is in it or in a
// frame it holds: one capture `focusin` listener per document, added with the
// first such layer and removed with the last.
const RECENT_FOCUS = 8;
interface FocusHistory {
  readonly recent: Element[];
  users: number;
  /** Kept for the life of the page (`keepFocusHistory`). */
  isKept: boolean;
  readonly stop: () => void;
}
const focusHistories = sharedWeakMap<Document, FocusHistory>(
  'utils/focus-return/focus-histories',
  1,
);

function holdFocusHistory(doc: Document): () => void {
  let history = focusHistories.get(doc);
  if (history == null) {
    const recent: Element[] = [];
    const first = doc.activeElement;
    if (first != null) {
      recent.push(first);
    }
    const note = (event: FocusEvent) => {
      const target = event.target;
      if (isElement(target) && recent.at(-1) !== target) {
        recent.push(target);
        if (recent.length > RECENT_FOCUS) {
          recent.shift();
        }
      }
    };
    doc.addEventListener('focusin', note, true);
    history = {
      recent,
      users: 0,
      isKept: false,
      stop: () => doc.removeEventListener('focusin', note, true),
    };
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

// The element focus last came from as it entered each layer from outside. An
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
  if (isElement(layer) && isElement(from) && !layer.contains(from)) {
    focusEnteredFrom.set(layer, from);
  }
}

/**
 * Keeps `doc`'s recent focus for the life of the page. A layer that mounts
 * already open, with a field that takes focus as it mounts, finds its opener
 * there: no layer was attached to record it before. Call it once per module
 * that opens such a layer; later calls do nothing.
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
 * Keeps the recent focus of `layer`'s document and of the page that holds its
 * frame while the layer root is attached, so `layerOpener` can find an opener
 * that focus already left. Call it from the root's ref callback and return
 * its result.
 */
export function watchLayerFocus(layer: Element): () => void {
  const releases = [holdFocusHistory(layer.ownerDocument)];
  const frame = frameHolding(layer.ownerDocument);
  if (frame != null) {
    releases.push(holdFocusHistory(frame.ownerDocument));
  }
  return () => {
    for (const release of releases) {
      release();
    }
  };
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
 * field), or that had the page's focus when the page reports only the frame:
 * read from the recent focus that `watchLayerFocus` and `keepFocusHistory`
 * keep, else from where focus last entered the layer.
 */
export function openerFocusLeft(
  layer: Element,
  frame: Element | null,
): HTMLElement | null {
  const latest = (from: Document): HTMLElement | null => {
    const recent = focusHistories.get(from)?.recent ?? [];
    for (let index = recent.length - 1; index >= 0; index -= 1) {
      if (canOpen(layer, frame, recent[index])) {
        return recent[index] as HTMLElement;
      }
    }
    return null;
  };
  const page = frame?.ownerDocument;
  const pageFocused = page?.activeElement;
  const entered = focusEnteredFrom.get(layer);
  return (
    latest(layer.ownerDocument) ??
    (canOpen(layer, frame, pageFocused) ? pageFocused : null) ??
    (page == null ? null : latest(page)) ??
    (canOpen(layer, frame, entered) ? entered : null)
  );
}
