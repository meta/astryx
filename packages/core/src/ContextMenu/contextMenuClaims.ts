// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file contextMenuClaims.ts
 * @input Menu events, keys and touches, and ContextMenu triggers
 * @output The record of what context requests already belong to, and the
 *   check for a ContextMenu trigger inside an attached element
 * @position Internal to ContextMenu. ContextMenu and the headless menu's
 *   request path read it, so nested menus answer a request once, at the
 *   innermost.
 */

import {parentAcrossShadow} from '../utils/flatTree';
import {sharedWeakSet} from '../utils/sharedRealm';

/**
 * What context requests already belong to: each menu event, key and touch a
 * request answered, and each enabled ContextMenu trigger. The element's
 * context request (gestures/contextRequest.ts) keeps the events it answers in
 * this set, under the same key, as every copy of Core does.
 */
export const contextMenuClaims = sharedWeakSet<object>(
  'gestures/context-request/answered',
  1,
);

/**
 * Whether an enabled ContextMenu trigger sits on the path from `origin` up to
 * `element`, `element` excluded. That menu is the innermost, so the request
 * is its own.
 */
export function hasInnerContextMenuTrigger(
  origin: unknown,
  element: Element,
): boolean {
  for (
    let node: Node | null = origin instanceof Node ? origin : null;
    node != null && node !== element;
    node = parentAcrossShadow(node)
  ) {
    if (contextMenuClaims.has(node)) {
      return true;
    }
  }
  return false;
}

/** A ContextMenu trigger's key listener: records the key while it claims. */
export function claimEvent(event: Event): void {
  if (contextMenuClaims.has(event.currentTarget as object)) {
    contextMenuClaims.add(event);
  }
}
