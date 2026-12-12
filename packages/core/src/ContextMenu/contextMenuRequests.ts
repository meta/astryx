// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file contextMenuRequests.ts
 * @input An element, whether its menu is disabled, and where to forward each
 *   request
 * @output attachContextMenuRequests: attaches the element's context request
 *   (gestures/contextRequest.ts) and forwards each request to the menu;
 *   `destroy` detaches it
 * @position Internal to ContextMenu: createContextMenu's request path
 */

import {attachContextRequest} from '../gestures/contextRequest';
import {parentAcrossShadow} from '../utils/flatTree';
import {sharedWeakSet} from '../utils/sharedRealm';
import {
  contextMenuClaims,
  hasInnerContextMenuTrigger,
} from './contextMenuClaims';
import type {ContextMenuAttachedRequest} from './ContextMenu';

/**
 * The containers of the attached menus on the page, from every copy of Core.
 * An element's request ignores an input inside one that sits inside the
 * element, in the document or an open shadow root.
 */
const menuContainers = sharedWeakSet<Node>('context-menu/containers', 1);

/**
 * Whether `target` is in a menu container between it and `element`. The walk
 * stops at `element`. A container around the element holds the element
 * itself, so the element still takes its own input.
 */
function isInMenuContainerBelow(element: Node, target: unknown): boolean {
  for (
    let node: Node | null = target instanceof Node ? target : null;
    node != null && node !== element;
    node = parentAcrossShadow(node)
  ) {
    if (menuContainers.has(node)) {
      return true;
    }
  }
  return false;
}

/** What a menu receives: a request to open, or a close. */
export type ContextMenuForwarded = ContextMenuAttachedRequest | 'close';

export interface ContextMenuRequestOptions {
  /** While true, the element makes no request and keeps the browser's menu. */
  isDisabled?: boolean;
}

export interface ContextMenuRequests {
  /** Takes new options; enabling or disabling attaches again. */
  update(options: ContextMenuRequestOptions): void;
  /** Detaches the request. */
  destroy(): void;
}

/**
 * Attaches `element`'s context request and forwards each request to
 * `forward`. A disabled menu's request registers nothing, so enabling
 * attaches it again, and disabling an open menu closes it. `menuContainer`
 * is the menu's container: until `destroy`, an input inside it, or inside any
 * other attached menu's container below the element, makes no request in
 * the document or an open shadow root.
 */
export function attachContextMenuRequests(
  element: HTMLElement,
  initialOptions: ContextMenuRequestOptions,
  forward: (forwarded: ContextMenuForwarded) => void,
  menuContainer: Node,
): ContextMenuRequests {
  let options = initialOptions;
  let isDestroyed = false;
  let detach: () => void = () => {};

  const attach = () => {
    detach();
    const detachRequest = attachContextRequest(element, {
      onRequest: request => {
        if (isDestroyed) {
          return;
        }
        // Several browsers report Shift+F10 as a mouse `contextmenu` at
        // (0, 0) with no keydown to read: that is a key's request, which
        // opens at the element, not at the viewport's corner.
        const isKeyAtOrigin =
          request.kind === 'pointer' &&
          request.pointerType === 'mouse' &&
          request.point?.x === 0 &&
          request.point.y === 0;
        forward(
          isKeyAtOrigin
            ? {kind: 'keyboard', point: null}
            : {kind: request.kind, point: request.point},
        );
      },
      isEnabled: () => !isDestroyed && options.isDisabled !== true,
      ignores: target => isInMenuContainerBelow(element, target),
      yields: target => hasInnerContextMenuTrigger(target, element),
    });
    // A touch this request may hold belongs to it, so a ContextMenu around
    // the element leaves its long press alone.
    const onTouchStart = (event: Event): void => {
      const origin = event.composedPath()[0] ?? event.target;
      if (
        !isDestroyed &&
        options.isDisabled !== true &&
        !isInMenuContainerBelow(element, origin) &&
        !hasInnerContextMenuTrigger(origin, element)
      ) {
        contextMenuClaims.add(event);
      }
    };
    if (options.isDisabled !== true) {
      element.addEventListener('touchstart', onTouchStart, {passive: true});
    }
    detach = () => {
      element.removeEventListener('touchstart', onTouchStart);
      detachRequest();
    };
  };
  menuContainers.add(menuContainer);
  attach();

  return {
    update(next) {
      const wasDisabled = options.isDisabled === true;
      options = next;
      if (isDestroyed) {
        return;
      }
      const isDisabled = options.isDisabled === true;
      if (isDisabled && !wasDisabled) {
        forward('close');
      }
      if (wasDisabled !== isDisabled) {
        attach();
      }
    },
    destroy() {
      if (isDestroyed) {
        return;
      }
      isDestroyed = true;
      menuContainers.delete(menuContainer);
      detach();
      detach = () => {};
    },
  };
}
