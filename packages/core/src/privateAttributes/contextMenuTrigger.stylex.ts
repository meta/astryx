// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file privateAttributes/contextMenuTrigger.stylex.ts
 * @input A ContextMenu trigger whose touch press feedback is attached
 * @output markContextMenuTrigger, which marks the trigger, and
 *   closestContextMenuTrigger, which finds the trigger at or above an element
 *   along the flat tree
 * @position Owner module of the private context-menu-trigger attribute: the
 *   only file that writes its name. ContextMenu's press feedback
 *   (ContextMenu/contextMenuPressFeedback.ts) marks its trigger and finds the
 *   trigger a press belongs to. No package entry exports it.
 */

import {parentAcrossShadow} from '../utils/flatTree';
import {isElement} from '../utils/nodeType';

const CONTEXT_MENU_TRIGGER = 'data-astryx-context-menu-trigger';

/** Marks `trigger` as a ContextMenu trigger. The returned call unmarks it. */
export function markContextMenuTrigger(trigger: Element): () => void {
  trigger.setAttribute(CONTEXT_MENU_TRIGGER, '');
  return () => {
    trigger.removeAttribute(CONTEXT_MENU_TRIGGER);
  };
}

/**
 * The ContextMenu trigger at or above `element`, or null outside one. The
 * search follows the flat tree the browser dispatches through: slotted content
 * goes to its slot, and a shadow root to its host. So a landing inside a
 * shadow root in the trigger, or on content slotted into it, finds it.
 */
export function closestContextMenuTrigger(element: Element): Element | null {
  for (let at: Node | null = element; at != null; at = parentAcrossShadow(at)) {
    if (isElement(at) && at.hasAttribute(CONTEXT_MENU_TRIGGER)) {
      return at;
    }
  }
  return null;
}
