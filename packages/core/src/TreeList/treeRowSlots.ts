// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file treeRowSlots.ts
 * @input FOCUSABLE_SELECTOR, isTabStop, the shared mutation observer, and the
 *   start and end content wrappers TreeListItem registers with `attachRowSlot`
 * @output `attachRowSlot`, `rowSlots`, `rowControlsIn`, `isRowControlElement`,
 *   `isLeftToItself` and `RowControl`: the controls in an enabled row's start and end content,
 *   kept out of the Tab order
 * @position Internal; used by TreeListItem and treeRowControls.
 */
import {FOCUSABLE_SELECTOR, isTabStop} from '../hooks/focusableSelector';
import {containsAlongFlatTree, parentAcrossShadow} from '../utils/flatTree';
import {isElement, isHTMLElement} from '../utils/nodeType';
import {sharedState} from '../utils/sharedRealm';
import {observeMutations} from '../utils/sharedMutationObserver';

export type RowControl = HTMLElement | SVGElement;

/**
 * The tree gives each row control `tabindex="-1"`, which FOCUSABLE_SELECTOR
 * skips on an element that is focusable only through `tabindex`.
 */
const ROW_CONTROL_SELECTOR = `${FOCUSABLE_SELECTOR}, [tabindex]`;

const SVG_NAMESPACE = 'http://www.w3.org/2000/svg';

/** The start and end content wrappers of every mounted row. */
export const rowSlots = sharedState(
  'tree-list/tree-row-controls/row-slots',
  1,
  () => new Set<Element>(),
);

// Any change in a slot can make a control a Tab stop again, or show a
// shadow root that rendered late, so every change runs the update.
const SLOT_CHANGES: MutationObserverInit = {
  attributes: true,
  characterData: true,
  childList: true,
  subtree: true,
};

/** The `tabindex` each control had before the tree took it out of the Tab order. */
const takenTabStops = sharedState(
  'tree-list/tree-row-controls/taken-tab-stops',
  1,
  () => new WeakMap<Element, string | null>(),
);

function takeTabStop(control: RowControl): void {
  if (!isTabStop(control)) {
    return;
  }
  if (!takenTabStops.has(control)) {
    takenTabStops.set(control, control.getAttribute('tabindex'));
  }
  control.setAttribute('tabindex', '-1');
}

function giveTabStopBack(control: Element): void {
  if (!takenTabStops.has(control)) {
    return;
  }
  const previous = takenTabStops.get(control) ?? null;
  takenTabStops.delete(control);
  if (control.getAttribute('tabindex') !== '-1') {
    return;
  }
  if (previous == null) {
    control.removeAttribute('tabindex');
  } else {
    control.setAttribute('tabindex', previous);
  }
}

/**
 * Registers a row's start or end content wrapper while it is mounted. In an
 * enabled row it keeps the controls the content renders out of the Tab
 * order, including those it renders on its own state and those in open
 * shadow roots inside it. In a disabled row, which the tree's keys skip, the
 * controls keep their own Tab stops.
 */
export function attachRowSlot(
  node: HTMLElement,
  isRowDisabled: boolean,
): () => void {
  rowSlots.add(node);
  if (isRowDisabled) {
    return () => {
      rowSlots.delete(node);
    };
  }
  const observed = new Map<Node, () => void>();
  const taken = new Set<RowControl>();
  const update = (): void => {
    const controls: RowControl[] = [];
    const roots: ShadowRoot[] = [];
    collectControls(node, controls, roots);
    for (const control of controls) {
      takeTabStop(control);
      taken.add(control);
    }
    // A control that became hidden since the last update gets its Tab stop
    // back.
    for (const control of taken) {
      if (!containsAlongFlatTree(node, control)) {
        // Gone from the slot: forget it.
        taken.delete(control);
      } else if (isLeftToItself(control)) {
        giveTabStopBack(control);
        taken.delete(control);
      }
    }
    // A shadow root's own changes do not reach an observer on the slot.
    const currentRoots = new Set<Node>(roots);
    for (const [watched, stop] of observed) {
      if (watched !== node && !currentRoots.has(watched)) {
        stop();
        observed.delete(watched);
      }
    }
    for (const root of roots) {
      if (!observed.has(root)) {
        observed.set(root, observeMutations(root, SLOT_CHANGES, update));
      }
    }
  };
  observed.set(node, observeMutations(node, SLOT_CHANGES, update));
  update();
  return () => {
    for (const stop of observed.values()) {
      stop();
    }
    observed.clear();
    // The row is disabled now, or the slot is gone: the controls get back
    // the Tab stops the tree took.
    for (const control of taken) {
      giveTabStopBack(control);
    }
    rowSlots.delete(node);
  };
}

/**
 * Elements whose own controls the browser reaches with Tab, inside a frame or
 * a media player's built-in controls, and image-map links, which only the
 * browser's Tab order reaches. They keep their Tab stops, and the tree does
 * not move focus to or from them.
 */
const SELF_NAVIGATING_SELECTOR =
  'audio[controls], video[controls], iframe, area';

export function isRowControlElement(element: Element): element is RowControl {
  return (
    (isHTMLElement(element) || element.namespaceURI === SVG_NAMESPACE) &&
    element.matches(ROW_CONTROL_SELECTOR) &&
    !isLeftToItself(element)
  );
}

/**
 * A control hidden from assistive technology or made inert is not one F2
 * and Tab reach, so it keeps its own Tab stop.
 */
function isHiddenFromRow(control: Element): boolean {
  // Only the slot's own content counts: a hidden or inert ancestor of the
  // tree hides the whole tree, and it can change without the slot changing.
  for (let node: Node | null = control; node != null;) {
    if (isElement(node)) {
      if (rowSlots.has(node)) {
        return false;
      }
      if (
        node.getAttribute('aria-hidden') === 'true' ||
        node.hasAttribute('inert')
      ) {
        return true;
      }
    }
    node = parentAcrossShadow(node);
  }
  return false;
}

/**
 * Whether `element` keeps its own keyboard behavior inside a row: a media
 * player, a frame, or a control hidden from the row. The tree neither takes
 * its Tab stop nor moves focus to or from it.
 */
export function isLeftToItself(element: Element): boolean {
  return element.matches(SELF_NAVIGATING_SELECTOR) || isHiddenFromRow(element);
}

/**
 * Every control in `scope`, in DOM order, open shadow roots included, and
 * those shadow roots. A closed shadow root is out of reach, so its controls
 * keep their Tab stops.
 */
function collectControls(
  scope: ParentNode,
  out: RowControl[],
  roots?: ShadowRoot[],
): void {
  for (const element of scope.querySelectorAll('*')) {
    if (isRowControlElement(element)) {
      out.push(element);
    }
    if (element.shadowRoot != null) {
      roots?.push(element.shadowRoot);
      collectControls(element.shadowRoot, out, roots);
    }
  }
}

/**
 * The controls in the start and end content of the rows in `root`, open
 * shadow roots included, in DOM order.
 */
export function rowControlsIn(root: Element): RowControl[] {
  const slots = Array.from(rowSlots).filter(slot => root.contains(slot));
  // Slots register in mount order; Tab and F2 follow DOM order.
  slots.sort((a, b) =>
    a.compareDocumentPosition(b) & a.DOCUMENT_POSITION_FOLLOWING ? -1 : 1,
  );
  const controls: RowControl[] = [];
  for (const slot of slots) {
    collectControls(slot, controls);
  }
  return controls;
}
