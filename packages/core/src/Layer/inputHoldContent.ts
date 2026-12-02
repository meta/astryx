// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file inputHoldContent.ts
 * @input A layer root whose own content must take no input for a while, and
 *   what ends that
 * @output createContentHold, the work of the input hold's `'content'` scope
 *   (inputHold.ts): the layer's own content takes no press, pull or new
 *   focus, inside its open shadow roots and the frames this page reaches too;
 *   a layer in the top layer inside it, outside a closed shadow root, keeps
 *   its own, nothing turns inert, and focus stays where it is
 * @position Part of the Layer module's one input hold. The wait at a
 *   BottomSheet's peek (sheetCloseWait.ts), which loads on demand, creates it
 *   and hands it to `holdInput` with each hold. It imports nothing at run
 *   time; its creator hands it Core's flat-tree walk, input stream and
 *   mutation observer.
 */

import type {subscribeInput as SubscribeInput} from '../utils/inputStream';
import type {observeMutations as ObserveMutations} from '../utils/sharedMutationObserver';
import type {ContentHold, InputHoldEnd} from './inputHold';

const HELD_EVENTS = [
  'pointerdown',
  'pointerup',
  'touchstart',
  'touchend',
  'mousedown',
  'mouseup',
  'click',
  'auxclick',
  'dblclick',
  'contextmenu',
] as const;

/** The elements that host a document of their own. */
const FRAMES = 'iframe,object,embed,fencedframe';

const ELEMENT_NODE = 1;
const DOCUMENT_NODE = 9;

const CHILD_LIST = {childList: true, subtree: true};

/** `value` as a node of any realm, else null. */
function asNode(value: unknown): Node | null {
  return value != null && typeof (value as Node).nodeType === 'number'
    ? (value as Node)
    : null;
}

/** The document a frame element hosts, when this page may read it. */
function frameDocument(frame: Element): Document | null {
  try {
    return (
      (frame as HTMLIFrameElement).contentDocument ??
      (frame as HTMLEmbedElement).getSVGDocument?.() ??
      null
    );
  } catch {
    return null;
  }
}

/**
 * The `'content'` scope's work, for `holdInput`'s `content` option. Its
 * creator hands it Core's flat-tree walk (`utils/flatTree.ts`), shared input
 * stream (`utils/inputStream.ts`) and shared mutation observer
 * (`utils/sharedMutationObserver.ts`).
 */
export function createContentHold(
  parentAcrossShadow: (node: Node) => Node | null,
  subscribeInput: typeof SubscribeInput,
  observeMutations: typeof ObserveMutations,
): ContentHold {
  /** The held layers, with their hold count and what each hold undoes. */
  const heldLayers = new Map<
    Element,
    {count: number; readonly undo: (() => void)[]}
  >();
  /** The documents of frames in held content, with the layer each is in. */
  const heldDocuments = new Map<Document, Element>();
  /** The windows whose focus the holds watch, with how many holds each. */
  const watchedWindows = new Map<Window, {count: number; stop: () => void}>();
  /** The element that last lost focus: where refused focus goes back to. */
  let lastFocused: HTMLElement | null = null;
  let isRestoring = false;

  /**
   * The held layer an event path (innermost first) is in, when it is in that
   * layer's own content, a frame's document in it included. A layer in the
   * top layer inside it, a dialog or a popover, keeps its input: the owner's
   * confirmation can render there.
   */
  const heldLayerOf = (path: Iterable<unknown>): Element | null => {
    let isInInnerLayer = false;
    for (const target of path) {
      const node = asNode(target);
      if (node?.nodeType === DOCUMENT_NODE) {
        const layer = heldDocuments.get(node as Document);
        if (layer != null) {
          return isInInnerLayer ? null : layer;
        }
      }
      if (node?.nodeType !== ELEMENT_NODE) {
        continue;
      }
      const element = node as Element;
      if (heldLayers.has(element)) {
        return isInInnerLayer ? null : element;
      }
      isInInnerLayer ||=
        element.localName === 'dialog' || element.hasAttribute('popover');
    }
    return null;
  };
  /** The flat-tree path from `target` up, as an event's composed path. */
  const pathOf = (target: unknown): Node[] => {
    const path: Node[] = [];
    for (
      let node = asNode(target);
      node != null;
      node = parentAcrossShadow(node)
    ) {
      path.push(node);
    }
    return path;
  };
  /**
   * An event's path, innermost first. Its composed path names the target
   * inside open shadow roots, where `target` names only their host. A focus
   * move between two controls of one shadow root stops at that root, so its
   * path goes on from the root's host.
   */
  const eventPath = (event: Event): unknown[] => {
    const path: unknown[] = event.composedPath();
    const last = asNode(path[path.length - 1]);
    const host = (last as ShadowRoot | null)?.host;
    return host == null ? path : [...path, ...pathOf(host)];
  };

  const swallow = (event: Event) => {
    if (heldLayerOf(eventPath(event)) == null) {
      return;
    }
    if (event.cancelable) {
      event.preventDefault();
    }
    event.stopPropagation();
  };

  const noteFocusOut = (event: Event) => {
    const left = event.composedPath()[0];
    if (!isRestoring && asNode(left)?.nodeType === ELEMENT_NODE) {
      lastFocused = left as HTMLElement;
    }
  };

  // Focus that tries to enter the held content, from outside or from one of
  // its own controls, goes back to the element that lost it: inside a shadow
  // root or a frame, or the document it came from, too.
  const keepFocus = (event: Event) => {
    const path = eventPath(event);
    if (isRestoring || heldLayerOf(path) == null) {
      return;
    }
    const related = asNode((event as FocusEvent).relatedTarget);
    const back = lastFocused?.isConnected
      ? lastFocused
      : related?.isConnected
        ? (related as HTMLElement)
        : null;
    isRestoring = true;
    try {
      (path[0] as HTMLElement).blur();
      back?.focus({preventScroll: true});
    } finally {
      isRestoring = false;
    }
  };

  /**
   * Watches focus in a window, or in a shadow root: a move between two
   * controls of one shadow root does not leave that root.
   */
  const watchFocus = (scope: Window | ShadowRoot): (() => void) => {
    if ('nodeType' in scope) {
      scope.addEventListener('focusin', keepFocus, true);
      scope.addEventListener('focusout', noteFocusOut, true);
      return () => {
        scope.removeEventListener('focusin', keepFocus, true);
        scope.removeEventListener('focusout', noteFocusOut, true);
      };
    }
    let watched = watchedWindows.get(scope);
    if (watched == null) {
      const stops = [
        subscribeInput(scope, 'focusin', keepFocus),
        subscribeInput(scope, 'focusout', noteFocusOut),
      ];
      watched = {
        count: 0,
        stop: () => {
          for (const stop of stops) {
            stop();
          }
        },
      };
      watchedWindows.set(scope, watched);
    }
    const entry = watched;
    entry.count += 1;
    return () => {
      entry.count -= 1;
      if (entry.count === 0) {
        entry.stop();
        watchedWindows.delete(scope);
      }
    };
  };

  /** Swallows a root's presses: the layer, a frame's document. */
  const swallowIn = (root: Node): (() => void) => {
    for (const type of HELD_EVENTS) {
      root.addEventListener(type, swallow, {capture: true, passive: false});
    }
    return () => {
      for (const type of HELD_EVENTS) {
        root.removeEventListener(type, swallow, {capture: true});
      }
    };
  };

  /**
   * Holds the frames in a layer's content, inside its open shadow roots too,
   * and keeps holding the ones that mount while it waits: a frame takes no
   * pointer, and the document of a frame this page may read takes no press
   * and no focus either.
   */
  const holdFrames = (layer: Element, undo: (() => void)[]) => {
    const seen = new WeakSet<Node>();
    const scan = () => {
      const visit = (root: Element | ShadowRoot) => {
        if (!seen.has(root)) {
          seen.add(root);
          if (root !== layer) {
            undo.push(observeMutations(root, CHILD_LIST, scan));
          }
        }
        for (const element of root.querySelectorAll('*')) {
          if (element.shadowRoot != null) {
            visit(element.shadowRoot);
          }
          if (
            !element.matches(FRAMES) ||
            heldLayerOf(pathOf(element)) !== layer
          ) {
            continue;
          }
          const frame = element as HTMLElement;
          if (!seen.has(frame)) {
            seen.add(frame);
            const previous = frame.style.pointerEvents;
            frame.style.pointerEvents = 'none';
            frame.addEventListener('load', scan);
            undo.push(() => {
              frame.style.pointerEvents = previous;
              frame.removeEventListener('load', scan);
            });
          }
          const doc = frameDocument(frame);
          if (doc != null && !seen.has(doc)) {
            seen.add(doc);
            heldDocuments.set(doc, layer);
            undo.push(swallowIn(doc), () => heldDocuments.delete(doc));
            const view = doc.defaultView;
            if (view != null) {
              undo.push(watchFocus(view));
            }
            if (doc.documentElement != null) {
              visit(doc.documentElement);
            }
          }
        }
      };
      visit(layer);
    };
    undo.push(observeMutations(layer, CHILD_LIST, scan));
    scan();
  };

  // `undo` grows while the hold lasts: frames that mount add to it.
  const start = (layer: Element, undo: (() => void)[]) => {
    undo.push(swallowIn(layer));
    const doc = layer.ownerDocument;
    const view = doc.defaultView;
    if (view != null) {
      undo.push(watchFocus(view));
    }
    holdFrames(layer, undo);
    // Focus already in the content stays where it is, inside a shadow root
    // or a frame too: those are watched, and focus goes back there.
    let focused = doc.activeElement;
    lastFocused = focused as HTMLElement | null;
    while (focused != null) {
      const root = focused.shadowRoot;
      const inner =
        root?.activeElement ??
        (focused.matches(FRAMES)
          ? (frameDocument(focused)?.activeElement ?? null)
          : null);
      if (inner == null || inner === focused) {
        break;
      }
      if (root != null && heldLayerOf(pathOf(focused)) === layer) {
        undo.push(watchFocus(root));
      }
      focused = inner;
      lastFocused = focused as HTMLElement;
    }
  };

  const hold = (layer: Element, until: InputHoldEnd) => {
    let held = heldLayers.get(layer);
    if (held == null) {
      held = {count: 0, undo: []};
      heldLayers.set(layer, held);
      start(layer, held.undo);
    }
    held.count += 1;
    let isReleased = false;
    const release = () => {
      const current = heldLayers.get(layer);
      if (isReleased || current == null) {
        return;
      }
      isReleased = true;
      current.count -= 1;
      if (current.count > 0) {
        return;
      }
      heldLayers.delete(layer);
      for (const undo of current.undo) {
        undo();
      }
    };
    const end = 'finished' in until ? until.finished : until;
    void Promise.resolve(end).then(release, release);
    return release;
  };

  return {
    hold,
    holdsTouch: target =>
      heldLayers.size > 0 && heldLayerOf(pathOf(target)) != null,
  };
}
