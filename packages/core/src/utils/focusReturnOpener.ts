// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file focusReturnOpener.ts
 * @input Focus events on a layer's root and in the page that holds its frame.
 * @output The element that opens a layer (`layerOpener`), also after focus
 *   moved into the layer or its frame as it opened (`noteFocusEnteringLayer`,
 *   and the page's `focusout` stream it reads from load), and a root's repair of the focus its removal loses
 *   while the layer is open (`attachLayerFocus`).
 * @position Part of focus return, beside focusReturn.ts; Dialog, Drawer,
 *   BottomSheet and BottomSheetSwitcher import it. It is a module of its own
 *   so a page that loads a layer only lazily loads it with that layer.
 */

import {
  cancelLayerFocus,
  prepareFocusRepairOnRemoval,
  restoreLayerFocus,
  type LayerFocusRecord,
} from './focusReturn';
import {subscribeInput} from './inputStream';
import {sharedWeakMap} from './sharedRealm';
import {isElement} from './nodeType';

// Per page, the element that just lost the page's focus to nothing, as focus
// that moves into a frame does. It holds until the focus move ends. So it
// names only the control that handed focus into the frame. Per layer, the
// element focus came from as it last entered the layer from outside: an
// `autoFocus` field takes focus while React commits it, before the layer
// opens.
function sources() {
  return sharedWeakMap<Document | Element, {element: Element | null}>(
    'utils/focus-return-opener/sources',
    1,
  );
}

// The page's shared `focusout` input stream keeps that element, from the
// moment a layer module loads, so a layer that mounts already open in a frame
// with a field that takes focus also finds its opener.
if (typeof window !== 'undefined') {
  const state: {element: Element | null} = {element: null};
  sources().set(document, state);
  subscribeInput(window, 'focusout', event => {
    const from = event.target;
    state.element =
      isElement(from) && event.relatedTarget == null ? from : null;
    queueMicrotask(() => {
      if (state.element === from) {
        state.element = null;
      }
    });
  });
}

/** The frame element that holds `doc` in its parent page; null for a page across origins. */
function frameHolding(doc: Document): Element | null {
  return doc.defaultView?.frameElement ?? null;
}

/**
 * Notes where focus came from as it enters a layer from outside: the focus
 * event's related target in the layer's own document, or, for a layer in a
 * frame, the page's element that lost focus in that same move. Focus that
 * enters from nothing clears the note, so it never names an element the
 * person left before. Call it from the layer root's capture `focus` handler.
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
  const frame = frameHolding(layer.ownerDocument);
  const source = isElement(from)
    ? from
    : frame && sources().get(frame.ownerDocument)?.element;
  sources().set(layer, {element: source ?? null});
}

/**
 * The focus repair for a layer root that leaves the document while its layer
 * is open: the focus the removal lost goes where a close would send it.
 * `getRecord` returns the layer's open record, if any. Call it from the root's
 * ref callback and return its result.
 */
export function attachLayerFocus(
  layer: Element,
  getRecord: () => LayerFocusRecord | null,
): () => void {
  const repairOnRemoval = prepareFocusRepairOnRemoval(layer);
  return () => {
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

/**
 * The element that opens `layer` now: the element focused in the layer's
 * document while that document has focus, else in the page, and never the
 * frame element. When focus already moved into the layer, it is the element
 * focus came from as it entered (`noteFocusEnteringLayer`) while that element
 * is still on the page. Otherwise it is the focused element inside the layer,
 * as focus return expects. An SVG element can take focus, as an HTML one can.
 */
export function layerOpener(layer: Element): HTMLElement | SVGElement | null {
  const layerDoc = layer.ownerDocument;
  const frame = frameHolding(layerDoc);
  let opener = (layerDoc.hasFocus() ? layerDoc : document).activeElement;
  if (opener && (layer.contains(opener) || opener === frame)) {
    const entered = sources().get(layer)?.element;
    if (entered?.isConnected && !layer.contains(entered)) {
      opener = entered;
    }
  }
  return isElement(opener) && 'tabIndex' in opener && opener !== frame
    ? (opener as HTMLElement | SVGElement)
    : null;
}
