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
import {sharedWeakSet} from '../utils/sharedRealm';
import type {ContextMenuAttachedRequest} from './ContextMenu';

/**
 * The containers of the attached menus on the page, from every copy of Core.
 * An input inside one is that menu's. No element's request takes it, also
 * where the container sits inside another element that has a menu.
 */
const menuContainers = sharedWeakSet<Node>('context-menu/containers', 1);

/**
 * Whether `target` is in a menu container between it and `element`. The
 * walk stops at `element`: a container around the element itself holds the
 * element, as for an element inside another menu's content, and the element
 * still takes its own input.
 */
function isInMenuContainerBelow(element: Node, target: unknown): boolean {
  for (
    let node: Node | null = target instanceof Node ? target : null;
    node != null && node !== element;
    node = node instanceof ShadowRoot ? node.host : node.parentNode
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
 * other attached menu's container below the element, makes no request.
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
    detach = attachContextRequest(element, {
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
    });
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
