// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file useContextMenu.tsx
 * @input createContextMenu's options with a ReactNode `menuContent`
 * @output useContextMenu: the React wrapper over createContextMenu,
 *   returning `{ref, open, close}`; `ref` attaches the menu to its element
 * @position Public hook, exported from the hooks and ContextMenu entry
 *   points. It portals `menuContent` into the menu's container at the first
 *   open (contextMenuRows.tsx) and carries the caller's Core providers there
 */

import {
  useCallback,
  useLayoutEffect,
  useMemo,
  useRef,
  type ReactNode,
  type RefCallback,
} from 'react';
import {createPortal} from 'react-dom';
import {createRoot} from 'react-dom/client';
import type {AdaptivePresentation} from '../hooks/useAdaptivePresentation';
import {useCommittedRef} from '../hooks/useCommittedRef';
import type {ContextMenuOption} from './ContextMenu';
import {
  createMenuRowsSlot,
  MenuRows,
  useCoreBridge,
  type CoreBridge,
} from './contextMenuRows';
import {
  bridgeContextMenu,
  destroyContextMenuFromReact,
  createContextMenu,
  updateContextMenu,
  type ContextMenuController,
  type ContextMenuPoint,
  type CreateContextMenuOptions,
} from './createContextMenu';

interface UseContextMenuSharedOptions {
  /** Names the menu for assistive technology. */
  label?: string;
  /** While true, the element makes no context request and keeps the browser's own menu. */
  isDisabled?: boolean;
  /** Called with true when the menu opens and false when it closes. */
  onOpenChange?: (isOpen: boolean) => void;
  /** Where the menu appears, as ContextMenu's `presentation`. */
  presentation?: AdaptivePresentation;
}

export type UseContextMenuOptions = UseContextMenuSharedOptions &
  (
    | {items: ReadonlyArray<ContextMenuOption>; menuContent?: undefined}
    | {items?: undefined; menuContent: ReactNode}
  );

/** What useContextMenu returns. */
export interface UseContextMenuResult {
  /**
   * A ref callback for the element the menu attaches to. The menu opens on
   * that element's context request, follows the ref to a new element, and
   * goes when the element does.
   */
  ref: RefCallback<HTMLElement>;
  /** Opens the menu at `at`, client coordinates; at the element without it. */
  open: (at?: ContextMenuPoint) => void;
  /** Closes the menu. */
  close: () => void;
}

/**
 * `menuContent`, rendered in a root the hook owns, into its slot, from the
 * menu's first open on.
 */
interface MenuContentPortal {
  /**
   * The factory's `render`, which runs at the menu's first open: the
   * container adopts the slot's host, and the content renders there.
   */
  readonly render: (container: HTMLElement) => () => void;
  /** Keeps `content` with the caller's providers, and renders it once drawn. */
  draw(content: ReactNode, wrap: CoreBridge): void;
  unmount(): void;
}

function createMenuContentPortal(doc: Document): MenuContentPortal {
  const slot = createMenuRowsSlot(doc);
  const root = createRoot(doc.createElement('div'));
  // A menu that never opens renders nothing: a list with a menu on every row
  // draws one row's content only when that row's menu opens.
  let latest: {content: ReactNode; wrap: CoreBridge} | null = null;
  let isDrawn = false;
  const paint = () => {
    if (latest == null) {
      return;
    }
    root.render(
      createPortal(
        latest.wrap(<MenuRows slot={slot}>{latest.content}</MenuRows>),
        slot.host,
      ),
    );
  };
  return {
    render(container) {
      const cleanup = slot.render(container);
      if (!isDrawn) {
        isDrawn = true;
        paint();
      }
      return cleanup;
    },
    draw(content, wrap) {
      latest = {content, wrap};
      if (isDrawn) {
        paint();
      }
    },
    unmount() {
      slot.host.remove();
      // Called from the ref callback's cleanup, inside React's commit: React
      // cannot unmount a root while it commits another, so this one renders
      // nothing instead, an update React takes in its own time, and is
      // dropped with its node.
      root.render(null);
    },
  };
}

function factoryOptions(
  options: UseContextMenuOptions,
  onOpenChange: (isOpen: boolean) => void,
  portal: MenuContentPortal | null,
): CreateContextMenuOptions {
  const shared = {
    label: options.label,
    isDisabled: options.isDisabled,
    onOpenChange,
    presentation: options.presentation,
  };
  return portal != null
    ? {...shared, render: portal.render}
    : {...shared, items: options.items ?? []};
}

/**
 * Attaches a context menu to the element its `ref` is on: it opens on that
 * element's context request. When the ref moves to another element, the menu
 * moves with it, and it goes when the element does.
 */
export function useContextMenu(
  options: UseContextMenuOptions,
): UseContextMenuResult {
  const wrap = useCoreBridge();
  const hasContent = options.menuContent !== undefined;
  const latestRef = useCommittedRef({options, wrap});
  const controllerRef = useRef<ContextMenuController | null>(null);
  const portalRef = useRef<MenuContentPortal | null>(null);
  const handleOpenChange = useCallback(
    (isOpen: boolean) => {
      latestRef.current.options.onOpenChange?.(isOpen);
    },
    [latestRef],
  );

  // Effect: synchronizes the factory's menu, a separate React root, with this render's options. Not a callback, ref callback or CSS because the options change with no event and no new element. The other root can take them only after this render commits.
  useLayoutEffect(() => {
    const controller = controllerRef.current;
    if (controller == null) {
      return;
    }
    const portal = portalRef.current;
    updateContextMenu(
      controller,
      factoryOptions(options, handleOpenChange, portal),
    );
    bridgeContextMenu(controller, wrap);
    if (portal != null) {
      portal.draw(options.menuContent, wrap);
    }
  });

  // The menu attaches to the element the ref receives, and its cleanup
  // detaches it, so a replaced element moves the menu. A switch between
  // `items` and `menuContent` attaches it anew.
  const ref = useCallback(
    (element: HTMLElement | null) => {
      if (element == null) {
        return;
      }
      const latest = latestRef.current;
      const portal = hasContent
        ? createMenuContentPortal(element.ownerDocument)
        : null;
      portal?.draw(latest.options.menuContent, latest.wrap);
      const controller = createContextMenu(
        element,
        factoryOptions(latest.options, handleOpenChange, portal),
      );
      bridgeContextMenu(controller, latest.wrap);
      controllerRef.current = controller;
      portalRef.current = portal;
      return () => {
        destroyContextMenuFromReact(controller);
        portal?.unmount();
        if (controllerRef.current === controller) {
          controllerRef.current = null;
          portalRef.current = null;
        }
      };
    },
    [hasContent, latestRef, handleOpenChange],
  );

  return useMemo(
    () => ({
      ref,
      open: (at?: ContextMenuPoint) => controllerRef.current?.open(at),
      close: () => controllerRef.current?.close(),
    }),
    [ref],
  );
}
