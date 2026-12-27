// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file focusableSelector.ts
 * @input None (a plain CSS selector string constant)
 * @output Exports FOCUSABLE_SELECTOR, isDisabledWithin, preferTabStops,
 *   isVisiblyFocusable, isRendered, getFocusableElements, notePopoverSource,
 *   popoverSourceOptions, readsPopoverSource, inTabOrder and
 *   isTabStop
 * @position Internal utility; the canonical CSS selector for focusable
 *   elements, shared by focus-management hooks (e.g. useFocusTrap) so the
 *   selector isn't duplicated across components/hooks. The focus trap and
 *   focus return judge reachability with the same check. Not exported from the
 *   public barrel — internal implementation detail.
 */

import {
  isDialogShown,
  isDisplayedWhileClosed,
  isElement,
} from '../utils/nodeType';
import {sharedWeakMap} from '../utils/sharedRealm';

/**
 * Canonical CSS selector for commonly focusable elements. Includes the
 * tabbable natives (button/link/input/select/textarea/[tabindex]) plus
 * editable and media elements the browser also puts in the tab order —
 * contenteditable, media with controls, iframe, and an open <details>'s
 * <summary> — which a naive selector misses, letting Tab escape a trap whose
 * only interactive content is (e.g.) a contenteditable composer (infra-8).
 *
 * This is the canonical focusable selector; prefer importing it here over
 * re-declaring the string so behavior stays consistent across hooks.
 */
export const FOCUSABLE_SELECTOR =
  'button:not([disabled]), a[href], area[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"]):not([disabled]), [contenteditable]:not([contenteditable="false"]), audio[controls], video[controls], iframe, details > summary:first-child';

/**
 * Whether `element` is disabled inside `container`: it, or an ancestor up to
 * `container`, has `aria-disabled="true"`. Popover skips such an element when
 * it picks initial focus. Tab still reaches it.
 */
export function isDisabledWithin(
  element: Element,
  container: Element,
): boolean {
  const disabled = element.closest('[aria-disabled="true"]');
  return disabled != null && container.contains(disabled);
}

/**
 * Whether the browser's Tab order includes `element`. A negative `tabindex`
 * takes any element out of it, a button or a link included: a roving group's
 * other members hold `tabindex="-1"`. FOCUSABLE_SELECTOR keeps such a button
 * or link, so callers that walk Tab stops filter with this.
 */
export function isTabStop(element: Element): boolean {
  return isTabStopValue(element.getAttribute('tabindex'));
}

/**
 * Whether a `tabindex` value, or none, keeps an element in the Tab order: a
 * value that is not a number counts, as the browser does. Internal.
 */
export function isTabStopValue(value: string | null): boolean {
  return value == null || !(Number.parseInt(value, 10) < 0);
}

/**
 * `elements` with tab stops first, each group in document order. Inside a
 * composite widget with a roving tab stop (a grid, a toolbar), the member
 * that holds `tabindex="0"` comes before the members that hold `-1`.
 */
export function preferTabStops<T extends Element>(
  elements: ReadonlyArray<T>,
): T[] {
  // A browser's querySelectorAll returns document order. jsdom can group a
  // selector list's matches by selector. Sort them here.
  const inDocumentOrder = [...elements].sort((a, b) =>
    a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1,
  );
  return [
    ...inDocumentOrder.filter(isTabStop),
    ...inDocumentOrder.filter(element => !isTabStop(element)),
  ];
}

/**
 * Whether an element is currently perceivable/focusable — excludes ones hidden
 * via `display:none` (its own or an ancestor's)/`visibility:hidden`, ones a
 * disabled fieldset disables, or ones inside an `inert`/`hidden` subtree,
 * which the browser skips for Tab, and ones inside an `aria-hidden="true"`
 * subtree, which sighted-keyboard users could Tab to while AT skips them
 * (WCAG 4.1.2 — focusable content must be exposed to assistive tech).
 */
export function isVisiblyFocusable(el: HTMLElement): boolean {
  if (el.hasAttribute('inert') || el.closest('[inert]')) {
    return false;
  }
  if (el.hidden || el.closest('[hidden]')) {
    return false;
  }
  // A closed <dialog> that the page does not display renders nothing, so
  // nothing inside it can take focus.
  for (
    let dialog = el.closest('dialog');
    dialog != null;
    dialog = dialog.parentElement?.closest('dialog') ?? null
  ) {
    if (!isDialogShown(dialog) && !isDisplayedWhileClosed(dialog)) {
      return false;
    }
  }
  // closest() matches the element itself as well as any ancestor.
  if (el.closest('[aria-hidden="true"]')) {
    return false;
  }
  // An enclosing `<fieldset disabled>` disables a control without a
  // `disabled` attribute of its own, so FOCUSABLE_SELECTOR does not see it.
  if (el.matches(':disabled')) {
    return false;
  }
  return isRendered(el);
}

/**
 * Whether the browser renders `element`: neither it nor an ancestor has
 * `display: none`, and it is not `visibility: hidden` or `collapse`.
 */
export function isRendered(element: Element): boolean {
  const checkVisibility = (
    element as Element & {
      checkVisibility?: (options?: {visibilityProperty?: boolean}) => boolean;
    }
  ).checkVisibility;
  const view = element.ownerDocument.defaultView;
  if (typeof checkVisibility === 'function') {
    // Chrome and Edge before 121 ignore `visibilityProperty`, so the
    // element's own visibility is read too.
    return (
      checkVisibility.call(element, {visibilityProperty: true}) &&
      !isInvisible(view?.getComputedStyle(element))
    );
  }
  for (
    let current: Element | null = element;
    current != null;
    current = current.parentElement
  ) {
    const style = view?.getComputedStyle(current);
    if (
      style?.display === 'none' &&
      (current === element || !isShownWithoutComputedDisplay(current))
    ) {
      return false;
    }
    // `visibility` inherits, so the element's own value covers its ancestors.
    if (current === element && isInvisible(style)) {
      return false;
    }
  }
  return true;
}

function isInvisible(style: CSSStyleDeclaration | undefined): boolean {
  return style?.visibility === 'hidden' || style?.visibility === 'collapse';
}

/**
 * Whether an ancestor that computes `display: none` still shows its content.
 * This read applies only without `checkVisibility()`. An engine that lays
 * out pages computes `display` from a popover's or dialog's open state, so
 * there `display: none` always hides. jsdom does no layout. It computes
 * `display: none` for an open popover and for every closed dialog, even one
 * that a test gives a box. There a popover counts as shown, and a dialog
 * counts as shown when it is open or has a box.
 */
function isShownWithoutComputedDisplay(element: Element): boolean {
  if (hasLayout(element.ownerDocument)) {
    return false;
  }
  if (element.hasAttribute('popover')) {
    return true;
  }
  if (element.tagName !== 'DIALOG') {
    return false;
  }
  const dialog = element as HTMLDialogElement;
  return isDialogShown(dialog) || isDisplayedWhileClosed(dialog);
}

/** Whether the engine lays out `doc`: its root element has a box. */
function hasLayout(doc: Document): boolean {
  return doc.documentElement.getClientRects().length > 0;
}

/**
 * Whether a `display: none` ancestor inside `container` (the container
 * included) hides the element, such as a wrapper hidden at some widths.
 * `parentOf` names each ancestor: the parent node by default, or the flat-tree
 * parent for a caller that reaches controls in shadow roots. The page's own
 * menus pay for no flat-tree walk. `isVisiblyFocusable` reads only the
 * element's own display, because a focus return reads it too. Internal.
 */
export function isInsideHiddenWrapper(
  element: HTMLElement,
  container: HTMLElement,
  parentOf: (node: Node) => Node | null = node => node.parentNode,
): boolean {
  if (typeof window === 'undefined' || !window.getComputedStyle) {
    return false;
  }
  for (let node = parentOf(element); node != null; node = parentOf(node)) {
    if (isElement(node) && window.getComputedStyle(node).display === 'none') {
      return true;
    }
    if (node === container) {
      break;
    }
  }
  return false;
}

/**
 * Get all focusable elements within a container.
 *
 * Exported for menus that place their own Tab stops inside a trapped layer
 * (DropdownMenu's header and footer), so they judge reachability exactly as
 * the trap does. Not re-exported from the package's `hooks` entry.
 */
export function getFocusableElements(container: HTMLElement): HTMLElement[] {
  return Array.from(
    container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR),
  ).filter(isVisiblyFocusable);
}

// A browser puts the controls of a popover right after the element that the
// popover is shown with. Every copy of Core shares this record of that
// element, for each popover that a browser showed with one.
const popoverSources = sharedWeakMap<Element, HTMLElement>(
  'hooks/focusable-selector/popover-sources',
  1,
);

/**
 * Records the element that a browser shows `popover` with. `null`: the
 * popover keeps its place in the document. Internal.
 */
export function notePopoverSource(
  popover: Element,
  source: HTMLElement | null,
): void {
  if (source == null) {
    popoverSources.delete(popover);
  } else {
    popoverSources.set(popover, source);
  }
}

/**
 * Options that show a popover with `source`, and whether the browser read
 * them. A browser that puts a popover after its source in the focus order
 * reads the `source` option. Internal.
 */
export function popoverSourceOptions(source: HTMLElement | null): {
  options: {readonly source: HTMLElement | undefined};
  wasRead: () => boolean;
} {
  let isRead = false;
  return {
    options: {
      get source() {
        isRead = true;
        return source ?? undefined;
      },
    },
    wasRead: () => isRead,
  };
}

/**
 * Whether the browser puts a popover in the focus order after the element
 * that the popover is shown with. Internal.
 */
export function readsPopoverSource(doc: Document): boolean {
  const probe = doc.createElement('div');
  if (typeof probe.showPopover !== 'function') {
    return false;
  }
  const {options, wasRead} = popoverSourceOptions(null);
  try {
    probe.showPopover(options);
  } catch {
    // An element that is not a popover does not show.
  }
  return wasRead();
}

/**
 * `elements`, which are in document order, in the order Tab moves through
 * them. The elements inside a popover come right after the element that the
 * popover is shown with, when that element is one of `elements`. Internal.
 */
export function inTabOrder<T extends Element>(elements: ReadonlyArray<T>): T[] {
  const listed = new Set<Element>(elements);
  // The source of the nearest popover around `element` that moves in the
  // order. A popover with no such source keeps its place inside the popover
  // around it.
  const sourceFor = (element: Element): HTMLElement | null => {
    for (
      let popover = element.closest('[popover]');
      popover != null;
      popover = popover.parentElement?.closest('[popover]') ?? null
    ) {
      const source = popoverSources.get(popover);
      if (source != null && !popover.contains(source) && listed.has(source)) {
        return source;
      }
    }
    return null;
  };
  const moved = new Map<Element, T[]>();
  const kept: T[] = [];
  for (const element of elements) {
    const source = sourceFor(element);
    if (source != null) {
      const group = moved.get(source);
      if (group == null) {
        moved.set(source, [element]);
      } else {
        group.push(element);
      }
    } else {
      kept.push(element);
    }
  }
  if (moved.size === 0) {
    return [...elements];
  }
  const withMoved = (element: T): T[] => [
    element,
    ...(moved.get(element) ?? []).flatMap(withMoved),
  ];
  const ordered = kept.flatMap(withMoved);
  // Two popovers that are each shown with a control of the other have no
  // place in this order. Keep the document order.
  return ordered.length === elements.length ? ordered : [...elements];
}
