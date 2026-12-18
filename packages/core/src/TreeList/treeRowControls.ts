// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file treeRowControls.ts
 * @input The flat-tree helpers, isImeKeyEvent and treeRowSlots
 * @output `rowControlOf`, `rowOf` and `handleRowControlKey`: F2, Escape and
 *   Tab between an enabled row and the controls in its start and end content
 * @position Internal; used by TreeList.
 *
 * The tree is one Tab stop, so those controls are not Tab stops
 * (treeRowSlots). F2 on a row moves focus into them, Tab and Shift+Tab move
 * between them, and Escape or F2 moves focus back to the row.
 */
import type React from 'react';
import {
  containsAlongFlatTree,
  deepActiveElement,
  parentAcrossShadow,
} from '../utils/flatTree';
import {isImeKeyEvent} from '../utils/ime';
import {isElement, isHTMLElement} from '../utils/nodeType';
import {
  isLeftToItself,
  isRowControlElement,
  rowControlsIn,
  rowSlots,
  type RowControl,
} from './treeRowSlots';

/** Whether a key on `target` starts on a control in a row's content. */
function isRowControlTarget(target: Element): boolean {
  return !(isHTMLElement(target) && target.getAttribute('role') === 'treeitem');
}

/** The row that holds `element`, across shadow roots. */
export function rowOf(element: Element): HTMLElement | null {
  for (let node: Node | null = element; node != null;) {
    if (isHTMLElement(node) && node.getAttribute('role') === 'treeitem') {
      return node;
    }
    node = parentAcrossShadow(node);
  }
  return null;
}

/** Whether `element` is inside the start or end content of its row. */
function isInRowSlot(element: Element): boolean {
  for (let node = parentAcrossShadow(element); node != null;) {
    if (isElement(node)) {
      if (rowSlots.has(node)) {
        return true;
      }
      if (node.getAttribute('role') === 'treeitem') {
        return false;
      }
    }
    node = parentAcrossShadow(node);
  }
  return false;
}

/**
 * The row control that has focus when an event reaches the tree with
 * `target`: the focused element itself, found inside a shadow root when the
 * event was retargeted to its host. Null when focus is not on a row control.
 */
export function rowControlOf(target: Element): RowControl | null {
  const focused = deepActiveElement(
    target.getRootNode() as Document | ShadowRoot,
  );
  const control =
    focused != null && containsAlongFlatTree(target, focused)
      ? focused
      : target;
  return isRowControlElement(control) && isInRowSlot(control) ? control : null;
}

/**
 * A control that F2 and Tab can move focus to now. Hidden content inside the
 * slot is already left to itself (treeRowSlots); `aria-hidden` around the
 * whole tree does not stop the keyboard, so only rendering decides here.
 */
function isReachable(control: RowControl): boolean {
  if (control.matches(':disabled') || control.closest('[hidden]') != null) {
    return false;
  }
  const view = control.ownerDocument.defaultView;
  const style = view?.getComputedStyle(control);
  if (
    style != null &&
    (style.display === 'none' || style.visibility === 'hidden')
  ) {
    return false;
  }
  return control.checkVisibility?.() ?? true;
}

function reachableRowControls(row: HTMLElement): RowControl[] {
  return rowControlsIn(row).filter(
    control => rowOf(control) === row && isReachable(control),
  );
}

function isRowDisabled(row: HTMLElement): boolean {
  return row.getAttribute('aria-disabled') === 'true';
}

function hasCommandModifier(e: React.KeyboardEvent): boolean {
  return e.altKey || e.ctrlKey || e.metaKey;
}

/**
 * Handles a key on a row or on a control in its start or end content.
 * Returns true when the tree's own keyboard model must not see the key:
 * while focus is on a row control, its arrows, typing and Enter belong to
 * that control. `focusRow` moves focus and the Tab stop to a row.
 */
export function handleRowControlKey(
  e: React.KeyboardEvent,
  target: Element,
  focusRow: (row: HTMLElement) => void,
): boolean {
  if (isImeKeyEvent(e.nativeEvent)) {
    // A composing key belongs to the field that composes, not to the tree.
    return isRowControlTarget(target);
  }
  if (isHTMLElement(target) && target.getAttribute('role') === 'treeitem') {
    if (
      e.key !== 'F2' ||
      hasCommandModifier(e) ||
      e.shiftKey ||
      isRowDisabled(target)
    ) {
      return false;
    }
    const first = reachableRowControls(target)[0];
    if (first == null) {
      return false;
    }
    e.preventDefault();
    first.focus();
    return true;
  }
  const reachable = rowControlOf(target);
  // A control in a closed shadow root is out of reach, so its host stands in.
  const control = reachable ?? (isInRowSlot(target) ? target : null);
  const row = control == null ? null : rowOf(control);
  if (control == null || row == null || isRowDisabled(row)) {
    return false;
  }
  const focused = deepActiveElement(
    target.getRootNode() as Document | ShadowRoot,
  );
  if (reachable == null && focused != null && isLeftToItself(focused)) {
    // A media player, a frame or a hidden control keeps every key.
    return true;
  }
  if ((e.key === 'Escape' || e.key === 'F2') && !hasCommandModifier(e)) {
    e.preventDefault();
    focusRow(row);
    return true;
  }
  // Tab moves between the fields inside a closed shadow root on its own.
  if (e.key === 'Tab' && !hasCommandModifier(e) && reachable != null) {
    const controls = reachableRowControls(row);
    const index = controls.indexOf(control as RowControl);
    const next =
      index < 0 ? undefined : controls[index + (e.shiftKey ? -1 : 1)];
    if (next != null) {
      e.preventDefault();
      next.focus();
    } else if (e.shiftKey) {
      e.preventDefault();
      focusRow(row);
    }
    // Tab on the last control goes to the next Tab stop after it.
  }
  return true;
}
