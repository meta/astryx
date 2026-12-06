// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file drawerFrameFocus.ts
 * @input A drawer's dialog, its document, and the pages that hold that
 *   document's frame.
 * @output Whether hiding a drawer strands focus, read through the shadow
 *   root that holds the drawer and on each page above it that its page can
 *   read. Drawer gives this check to the shared focus return as
 *   `isStranded`. Also the element that has focus outside the drawer's frames.
 * @position Drawer-internal; consumed only by useDrawerDialogPresence. It
 *   stays out of utils/focusReturn, so the other callers of that module do
 *   not ship it.
 */

import {isFocusLost} from '../utils/focusReturn';
import {isFocusDetached} from '../utils/isFocusDetached';
import {isElement, isShadowRoot} from '../utils/nodeType';

/**
 * The frame elements that hold `doc`, nearest first, up to the top page. A
 * cross-origin page gives no frame element, so the chain stops below it.
 *
 */
export function framesHolding(doc: Document): Element[] {
  const frames: Element[] = [];
  let frame = doc.defaultView?.frameElement ?? null;
  while (frame != null) {
    frames.push(frame);
    frame = frame.ownerDocument.defaultView?.frameElement ?? null;
  }
  return frames;
}

/**
 * A page of a document's origin above a page of another origin, which stops
 * the frame chain (see framesHolding). It holds the page's document, and the
 * window of its frame that leads down to the document. `parent` stays readable
 * across origins, and a window keeps its identity.
 */
export interface AncestorAbove {
  readonly doc: Document;
  readonly via: Window;
}

/**
 * The pages above the page of another origin that stops `frames`, nearest
 * first, that the document's page can read. Each is of its origin, up to the
 * top page. Empty when the chain reaches the top page.
 */
export function ancestorsAbove(
  doc: Document,
  frames: ReadonlyArray<Element> = framesHolding(doc),
): AncestorAbove[] {
  const ancestors: AncestorAbove[] = [];
  let via: Window | null =
    frames.at(-1)?.ownerDocument.defaultView ?? doc.defaultView;
  // The top page's window is its own parent.
  while (via != null && via.parent !== via) {
    const parent: Window = via.parent;
    try {
      ancestors.push({doc: parent.document, via});
    } catch {
      // A page of another origin throws on `document`. A page above it can
      // still be of the document's origin.
    }
    via = parent;
  }
  return ancestors;
}

/**
 * True when the page's focus is on nothing or in the frame toward the
 * document, read through open shadow roots. When the page holds that frame
 * out of reach, focus on an element that may host a closed shadow root gives
 * no verdict.
 */
function isFocusInChainOrLost({doc, via}: AncestorAbove): boolean {
  if (isFocusDetached(doc)) {
    return true;
  }
  let active = doc.activeElement;
  while (active?.shadowRoot?.activeElement != null) {
    active = active.shadowRoot.activeElement;
  }
  return (
    isFrameOf(active, via) ||
    (canHoldShadowRoot(active) && !holdsFrameReadably(doc, via))
  );
}

/** The HTML elements that `attachShadow` accepts, besides custom elements. */
const SHADOW_HOST_NAMES = new Set([
  'article',
  'aside',
  'blockquote',
  'body',
  'div',
  'footer',
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'header',
  'main',
  'nav',
  'p',
  'section',
  'span',
]);

/** Names with a `-` on which `attachShadow` throws. */
const RESERVED_CUSTOM_NAMES = new Set([
  'annotation-xml',
  'color-profile',
  'font-face',
  'font-face-src',
  'font-face-uri',
  'font-face-format',
  'font-face-name',
  'missing-glyph',
]);

/**
 * False when the page can rule out that `element` hosts a closed shadow root,
 * and true for any other element. It rules out an element outside the HTML
 * namespace. It rules out a local name with no hyphen that `attachShadow`
 * does not accept. It rules out a reserved name, and a name registered with
 * shadow roots disabled. An element hosts one shadow root at most, so it also
 * rules out a host of an open one.
 */
function canHoldShadowRoot(element: Element | null): boolean {
  if (
    element == null ||
    element.namespaceURI !== 'http://www.w3.org/1999/xhtml' ||
    element.shadowRoot != null
  ) {
    return false;
  }
  const name = element.localName;
  if (SHADOW_HOST_NAMES.has(name)) {
    return true;
  }
  if (!name.includes('-') || RESERVED_CUSTOM_NAMES.has(name)) {
    return false;
  }
  const definition = element.ownerDocument.defaultView?.customElements?.get(
    name,
  ) as {disabledFeatures?: unknown} | undefined;
  const disabled = definition?.disabledFeatures;
  return !(Array.isArray(disabled) && disabled.includes('shadow'));
}

function isFrameOf(element: Element | null, view: Window): boolean {
  return (
    element != null &&
    (element.localName === 'iframe' || element.localName === 'frame') &&
    (element as HTMLIFrameElement).contentWindow === view
  );
}

/** True when `root`, or an open shadow root in it, holds the frame of `view`. */
function holdsFrameReadably(
  root: Document | ShadowRoot,
  view: Window,
): boolean {
  for (const frame of root.querySelectorAll('iframe, frame')) {
    if (isFrameOf(frame, view)) {
      return true;
    }
  }
  for (const element of root.querySelectorAll('*')) {
    if (
      element.shadowRoot != null &&
      holdsFrameReadably(element.shadowRoot, view)
    ) {
      return true;
    }
  }
  return false;
}

/**
 * True when focus is inside `element` or on nothing. A document gives a
 * shadow host as its focused element, so for an element in a shadow root
 * this also reads focus in that root.
 */
function isFocusInsideOrLost(element: Element): boolean {
  const root = element.getRootNode();
  return (
    (isShadowRoot(root) && element.contains(root.activeElement)) ||
    isFocusLost(element)
  );
}

/**
 * True when hiding `surface` now strands focus: focus is inside `surface` or
 * on nothing (see isFocusLost), read in the root that holds it. Each page
 * that holds the surface's frame (see framesHolding) must also have its focus
 * in that frame or on nothing. It is read the same way, so a frame in a
 * shadow root counts. The chain stops below a page of another origin. Above it, each
 * page of the surface's origin (see ancestorsAbove) must have its focus on
 * nothing or in its frame toward the surface. A removed frame's document has
 * no window, so a check after a removal passes the `frames` and `ancestors`
 * read before it.
 */
export function isFocusStrandedByHiding(
  surface: Element,
  frames: ReadonlyArray<Element> = framesHolding(surface.ownerDocument),
  ancestors: ReadonlyArray<AncestorAbove> = ancestorsAbove(
    surface.ownerDocument,
    frames,
  ),
): boolean {
  return (
    isFocusInsideOrLost(surface) &&
    frames.every(isFocusInsideOrLost) &&
    ancestors.every(isFocusInChainOrLost)
  );
}

type FocusTarget = HTMLElement | SVGElement;

/**
 * The element that has focus on a page that holds a surface's frame (see
 * framesHolding), when that focus is outside the frame. It is read on the
 * nearest such page, down through open shadow roots and same-origin frames.
 * Past the chain, each page of the surface's origin above it (`ancestors`,
 * see ancestorsAbove) is read the same way, nearest first. A page cannot read
 * past a closed shadow root or a frame of another origin. There it gives the
 * shadow host or the frame element.
 * Null when each of those pages has its focus in the frame or on nothing, or
 * gives no verdict (see isFocusInChainOrLost).
 * The close of a modal dialog in the frame moves focus to the dialog's
 * opener, so the close takes focus from this element.
 */
export function focusedOutsideFrames(
  frames: ReadonlyArray<Element>,
  ancestors: ReadonlyArray<AncestorAbove> = [],
): FocusTarget | null {
  for (const frame of frames) {
    if (isFocusInsideOrLost(frame)) {
      continue;
    }
    return deepestFocused(frame.ownerDocument);
  }
  for (const ancestor of ancestors) {
    if (isFocusInChainOrLost(ancestor)) {
      continue;
    }
    return deepestFocused(ancestor.doc);
  }
  return null;
}

/** The focused element of `doc`, read down through what the page can read. */
function deepestFocused(doc: Document): FocusTarget | null {
  let focused = doc.activeElement;
  let inner = focusedInside(focused);
  while (inner != null) {
    focused = inner;
    inner = focusedInside(focused);
  }
  return takesFocus(focused) ? focused : null;
}

/**
 * The element that has focus inside `element`'s open shadow root, or inside
 * the document of a same-origin frame that `element` is. Null when nothing
 * there has focus, or the page cannot read it.
 */
function focusedInside(element: Element | null): Element | null {
  if (element == null) {
    return null;
  }
  if (element.shadowRoot != null) {
    return element.shadowRoot.activeElement;
  }
  if (element.localName !== 'iframe' && element.localName !== 'frame') {
    return null;
  }
  const doc = (element as HTMLIFrameElement).contentDocument;
  const focused = doc?.activeElement ?? null;
  return focused === doc?.body || focused === doc?.documentElement
    ? null
    : focused;
}

function takesFocus(value: Element | null): value is FocusTarget {
  return (
    isElement(value) &&
    typeof (value as Partial<FocusTarget>).focus === 'function'
  );
}

/**
 * The removal check for `drawer`, as `isStranded` for
 * prepareFocusReturnOnRemoval. Call it while the drawer is mounted: it reads
 * the pages that hold the drawer's frame now, because a removed frame's
 * document has no window.
 */
export function strandsFocusOnRemoval(drawer: Element): () => boolean {
  const frames = framesHolding(drawer.ownerDocument);
  const ancestors = ancestorsAbove(drawer.ownerDocument, frames);
  return () => isFocusStrandedByHiding(drawer, frames, ancestors);
}
