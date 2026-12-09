// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file createContextMenu.tsx
 * @input An element and its menu options: ContextMenu's, or a `render`
 *   callback that fills the menu
 * @output createContextMenu: attaches ContextMenu's menu to any element and
 *   returns `{open, close, destroy}`
 * @position Public factory, framework-agnostic for its caller: the menu
 *   renders in an internal React root. useContextMenu is its React wrapper.
 *
 * SYNC: When modified, update these files to stay in sync:
 * - /packages/core/src/ContextMenu/createContextMenu.doc.mjs
 * - /packages/core/src/ContextMenu/useContextMenu.tsx
 */

import {use, useCallback, type ReactNode} from 'react';
import * as stylex from '@stylexjs/stylex';
import {flushSync} from 'react-dom';
import {createRoot} from 'react-dom/client';
import {
  DropdownMenuContext,
  DropdownMenuRootOpenContext,
  type DropdownMenuContextValue,
} from '../DropdownMenu/DropdownMenuContext';
import type {AdaptivePresentation} from '../hooks/useAdaptivePresentation';
import {LayerContext, type LayerContextValue} from '../Layer/LayerContext';
import {LayerDepthContext} from '../Layer/LayerDepthContext';
import {dataAttr} from '../naming';
import {sharedWeakMap} from '../utils/sharedRealm';
import {
  ContextMenuAttached,
  type ContextMenuAttachedHandle,
  type ContextMenuAttachment,
  type ContextMenuOption,
} from './ContextMenu';
import {attachedAnchorOffset} from './attachedAnchor';
import {
  attachContextMenuRequests,
  type ContextMenuForwarded,
} from './contextMenuRequests';

/** A point in client coordinates. */
export interface ContextMenuPoint {
  readonly x: number;
  readonly y: number;
}

/**
 * Renders a menu's content into `container` without React, at the menu's
 * first open; returns a cleanup that runs when the menu is destroyed. A
 * bottom sheet mounts its content as it opens and unmounts it after it
 * closes, so there it renders at each open, and its cleanup runs after each
 * close.
 */
export type ContextMenuContentRenderer = (
  container: HTMLElement,
) => (() => void) | undefined;

interface ContextMenuSharedOptions {
  /** Names the menu for assistive technology. */
  label?: string;
  /**
   * While true, the element makes no context request and keeps the browser's
   * own menu.
   */
  isDisabled?: boolean;
  /** Called with true when the menu opens and false when it closes. */
  onOpenChange?: (isOpen: boolean) => void;
  /** Where the menu appears, as ContextMenu's `presentation`. */
  presentation?: AdaptivePresentation;
}

export type CreateContextMenuOptions = ContextMenuSharedOptions &
  (
    | {items: ReadonlyArray<ContextMenuOption>; render?: undefined}
    | {
        items?: undefined;
        /** Fills the menu's container with custom content in plain DOM. */
        render: ContextMenuContentRenderer;
      }
  );

/** What createContextMenu returns. */
export interface ContextMenuController {
  /** Opens the menu at `at`, client coordinates; at the element without it. */
  open(at?: ContextMenuPoint): void;
  /** Closes the menu. */
  close(): void;
  /**
   * Closes the menu and removes every listener, observer, container and
   * attribute the factory added, so the element is as it was before the
   * attach. The page-wide listeners Core and React share across components
   * stay.
   */
  destroy(): void;
}

/**
 * @internal What a menu's rows read from inside the menu, published for the
 * `render` slot's container.
 */
export interface ContextMenuRowsContext {
  readonly menu: DropdownMenuContextValue | null;
  readonly isOpen: boolean | null;
  readonly layer: LayerContextValue | null;
  /** The layer depth inside the menu, which ranks a layer in its rows above it. */
  readonly depth: number;
}

interface RowsContextEntry {
  value: ContextMenuRowsContext;
  readonly listeners: Set<() => void>;
}

const rowsContexts = sharedWeakMap<HTMLElement, RowsContextEntry>(
  'context-menu/create-context-menu/rows-contexts',
  1,
);

function publishRowsContext(
  container: HTMLElement,
  value: ContextMenuRowsContext,
): void {
  const entry = rowsContexts.get(container);
  if (entry == null) {
    rowsContexts.set(container, {value, listeners: new Set()});
    return;
  }
  entry.value = value;
  for (const listener of entry.listeners) {
    listener();
  }
}

/** @internal The rows context published for `container`. */
export function readRowsContext(
  container: HTMLElement,
): ContextMenuRowsContext | null {
  return rowsContexts.get(container)?.value ?? null;
}

/** @internal Calls `listener` when `container`'s rows context changes. */
export function subscribeRowsContext(
  container: HTMLElement,
  listener: () => void,
): () => void {
  const entry = rowsContexts.get(container);
  entry?.listeners.add(listener);
  return () => {
    entry?.listeners.delete(listener);
  };
}

/** A React caller's way in (useContextMenu): later options and its providers. */
interface ContextMenuWrapperAccess {
  update(options: CreateContextMenuOptions): void;
  bridge(wrap: (menu: ReactNode) => ReactNode): void;
  destroyFromReact(): void;
}

const wrapperAccess = sharedWeakMap<
  ContextMenuController,
  ContextMenuWrapperAccess
>('context-menu/create-context-menu/wrapper-access', 1);

/**
 * @internal Passes later options to a menu createContextMenu attached
 * (useContextMenu's path): the factory takes its options once, and creating
 * it again would close a menu that is open.
 */
export function updateContextMenu(
  controller: ContextMenuController,
  options: CreateContextMenuOptions,
): void {
  wrapperAccess.get(controller)?.update(options);
}

/**
 * @internal Carries a React caller's Core providers (theme, layer, link,
 * i18n) into the menu's own root (useContextMenu's path).
 */
export function bridgeContextMenu(
  controller: ContextMenuController,
  wrap: (menu: ReactNode) => ReactNode,
): void {
  wrapperAccess.get(controller)?.bridge(wrap);
}

/**
 * @internal Destroys a menu from a React effect's cleanup (useContextMenu's
 * path). React cannot unmount a root while it commits another, so the menu's
 * own root renders nothing instead, an update React takes in its own time,
 * and is dropped with its node; the element's request and the menu's node go
 * at once, as `destroy` does.
 */
export function destroyContextMenuFromReact(
  controller: ContextMenuController,
): void {
  wrapperAccess.get(controller)?.destroyFromReact();
}

function isShallowEqual(a: object, b: object): boolean {
  const aRecord = a as Record<string, unknown>;
  const bRecord = b as Record<string, unknown>;
  const keys = Object.keys(aRecord);
  return (
    keys.length === Object.keys(bRecord).length &&
    keys.every(
      key =>
        Object.prototype.hasOwnProperty.call(bRecord, key) &&
        Object.is(aRecord[key], bRecord[key]),
    )
  );
}

const THEME_ATTRIBUTES = ['data-theme', dataAttr('theme')] as const;

/** The theme attributes of `element`'s nearest themed ancestor, onto `host`. */
function mirrorTheme(host: HTMLElement, element: Element): void {
  const themed = element.closest(
    THEME_ATTRIBUTES.map(attribute => `[${attribute}]`).join(','),
  );
  // An attribute is written only when it changes: an open writes nothing
  // before it reads where the element is.
  for (const attribute of THEME_ATTRIBUTES) {
    const value = themed?.getAttribute(attribute) ?? null;
    if (host.getAttribute(attribute) === value) {
      continue;
    }
    if (value == null) {
      host.removeAttribute(attribute);
    } else {
      host.setAttribute(attribute, value);
    }
  }
}

/**
 * Where the menu's container belongs, in the element's own tree: the
 * nearest dialog or popover, the element itself when it is one (a modal
 * dialog leaves everything outside it inert, and a menu outside an open
 * popover would dismiss it), or its shadow root (whose styles reach the menu
 * there), or the body.
 */
function containerParentFor(element: Element): ParentNode {
  const scope = element.closest('dialog, [popover]');
  if (scope != null) {
    return scope;
  }
  const root = element.getRootNode();
  return root instanceof ShadowRoot ? root : element.ownerDocument.body;
}

/**
 * The `render` option's content: its callback fills a container, and the
 * container's rows context is published for content a React caller portals
 * into it.
 */
function RenderedContent({render}: {render: ContextMenuContentRenderer}) {
  const menu = use(DropdownMenuContext);
  const isOpen = use(DropdownMenuRootOpenContext);
  const layer = use(LayerContext);
  const depth = use(LayerDepthContext);
  // The inner container's rows context follows the menu. React attaches a
  // child's ref before its parent's, so the context is out before `render`
  // runs on the first commit. The entry goes with the container (a weak
  // map), so a new value replaces it and keeps its listeners.
  const publishRows = useCallback(
    (container: HTMLDivElement | null) => {
      if (container != null) {
        publishRowsContext(container, {menu, isOpen, layer, depth});
      }
    },
    [menu, isOpen, layer, depth],
  );
  // The caller's `render` fills the inner container, and its cleanup empties
  // it. A new rows context does not run `render` again.
  const fill = useCallback(
    (wrapper: HTMLDivElement | null) => {
      // The wrapper's one child is the inner div below.
      const container = wrapper?.firstElementChild as HTMLDivElement | null;
      if (container == null) {
        return;
      }
      const cleanup = render(container);
      return () => {
        cleanup?.();
        container.replaceChildren();
      };
    },
    [render],
  );
  return (
    <div ref={fill} {...stylex.props(renderedContentStyles.wrapper)}>
      <div ref={publishRows} />
    </div>
  );
}

const renderedContentStyles = stylex.create({
  // The wrapper only holds the fill callback, so it adds no box.
  wrapper: {display: 'contents'},
});

/**
 * The element and its menu's handle, built once by the factory and handed
 * to the menu as a prop: a DOM node stays out of React state.
 */
interface Attachment extends ContextMenuAttachment {
  readonly handleRef: (handle: ContextMenuAttachedHandle | null) => void;
}

interface AttachedMenuProps {
  attachment: Attachment;
  options: CreateContextMenuOptions;
  onOpenChange: (isOpen: boolean) => void;
}

/**
 * ContextMenu's menu, attached to the element: the element's requests and
 * the controller's open() and close() reach it through its handle.
 */
function AttachedMenu({attachment, options, onOpenChange}: AttachedMenuProps) {
  const shared = {
    attachment,
    label: options.label,
    isDisabled: options.isDisabled,
    presentation: options.presentation,
    onOpenChange,
  };
  return options.items !== undefined ? (
    <ContextMenuAttached {...shared} items={[...options.items]} />
  ) : (
    <ContextMenuAttached
      {...shared}
      // `render` fills the menu's container once, at the menu's first open,
      // which mounts its layer, and its cleanup runs as it is destroyed: the
      // rows stay in the closed menu, as ContextMenu's do. A bottom sheet
      // mounts its content as it opens and unmounts it after it closes, as
      // ContextMenu's sheet does, so there `render` runs at each open.
      menuContent={<RenderedContent render={options.render} />}
    />
  );
}

/**
 * Attaches a context menu to `element`. It opens on the element's context
 * request (a right click, Shift+F10 or the context-menu key, and a held
 * finger or pen in the document or an open shadow root), or at `open(at)`'s
 * point, and `destroy` removes every listener, observer, container and
 * attribute it added. The page-wide listeners Core and React share across
 * components stay.
 *
 * The options mean what ContextMenu's props of the same names mean. The menu
 * lives in a container in the element's nearest dialog or popover (the
 * element itself when it is one), or its shadow root or the body, with the
 * theme attributes of the element's themed ancestor. So it adds no wrapper to
 * the element, a modal dialog around or on the element leaves the menu
 * usable, and a shadow root's styles reach it. It adds no child to the
 * element, and an event inside the menu never passes through the element,
 * unless the element is a dialog, a popover, the body or the root element,
 * where the container is inside it. In the document or an open shadow root,
 * no element's request takes input from inside an attached menu that sits
 * inside the element, its own or another's. An element inside another menu's
 * content still takes its own input. While attached, the element carries the
 * long press's touch-action mark.
 *
 * @example
 * ```
 * const menu = createContextMenu(row, {
 *   label: 'Actions for Inbox',
 *   items: [
 *     {label: 'Archive', onClick: archive},
 *     {label: 'Delete', onClick: remove},
 *   ],
 * });
 * // Later:
 * menu.destroy();
 * ```
 */
export function createContextMenu(
  element: HTMLElement,
  initialOptions: CreateContextMenuOptions,
): ContextMenuController {
  const doc = element.ownerDocument;
  let options = initialOptions;
  let wrap: ((menu: ReactNode) => ReactNode) | null = null;
  // The menu's handle, once its first render commits. A request before that
  // waits, and the handle takes it as it attaches.
  let handle: ContextMenuAttachedHandle | null = null;
  let pending: ContextMenuForwarded | null = null;
  const deliver = (
    to: ContextMenuAttachedHandle,
    request: ContextMenuForwarded,
  ) => {
    if (request === 'close') {
      to.close();
    } else {
      to.open(request);
    }
  };
  let isOpen = false;
  let isDestroyed = false;

  // The container sits outside the element where it can, so an event inside
  // the menu does not pass through the element. On a dialog or popover
  // element, or on the body or the root element, it sits inside the element.
  const host = doc.createElement('div');
  // Out of the flow: the menu is in the top layer, and an empty block beside
  // an inline element would break its line. Fixed at the viewport's corner,
  // it holds the menu's anchor as a fixed box would.
  host.style.position = 'fixed';
  host.style.left = '0';
  host.style.top = '0';
  // Each open first moves the container to the end of the element's dialog
  // or popover, shadow root or body, when the element is now in another one.
  // Otherwise it stays: a move lays the page out again, and in a list with a
  // menu on every row, most containers are not their parent's last child. A
  // shown menu stays put, since moving a node hides the popovers in it.
  const placeHost = () => {
    mirrorTheme(host, element);
    const parent = containerParentFor(element);
    if (host.parentNode !== parent) {
      parent.append(host);
    }
  };
  placeHost();
  const root = createRoot(host);
  const attachment: Attachment = {
    element,
    handleRef: next => {
      handle = next;
      if (next != null && pending != null) {
        const request = pending;
        pending = null;
        deliver(next, request);
      }
    },
    anchorOffset: (anchor, point) =>
      attachedAnchorOffset(anchor, element, point),
  };

  const onOpenChange = (next: boolean) => {
    if (next === isOpen) {
      return;
    }
    isOpen = next;
    options.onOpenChange?.(next);
  };

  const render = () => {
    if (isDestroyed) {
      return;
    }
    const menu = (
      <AttachedMenu
        attachment={attachment}
        options={options}
        onOpenChange={onOpenChange}
      />
    );
    root.render(wrap != null ? wrap(menu) : menu);
  };

  const forward = (request: ContextMenuForwarded) => {
    if (isDestroyed) {
      return;
    }
    if (request !== 'close' && !isOpen) {
      placeHost();
    }
    if (handle == null) {
      pending = request;
      return;
    }
    deliver(handle, request);
  };

  const requests = attachContextMenuRequests(
    element,
    {isDisabled: options.isDisabled},
    request => {
      // A close comes from disabling the menu, inside a render's effects.
      if (request === 'close') {
        forward(request);
        return;
      }
      // An open comes from a listener on the element, and commits in the
      // request's own task, before the next input, as React commits a
      // request it dispatches itself: inside a shadow root `window.event` is
      // unset there, so React cannot tell it is a discrete input, and would
      // commit the open in a later task, where a press outside in between
      // would find no listener.
      // eslint-disable-next-line @eslint-react/dom-no-flush-sync -- the open must commit before the next input, inside a shadow root too
      flushSync(() => forward(request));
    },
    host,
  );
  render();

  const controller: ContextMenuController = {
    open(at) {
      forward({kind: 'open', point: at ?? null});
    },
    close() {
      forward('close');
    },
    destroy() {
      teardown(false);
    },
  };
  /** `destroy`; from React's commit, the root renders nothing instead. */
  function teardown(isInReact: boolean) {
    if (isDestroyed) {
      return;
    }
    // A shadow root reports its own focused element; the document reports
    // only the root's host.
    const hostRoot = host.getRootNode();
    const activeElement =
      hostRoot instanceof (doc.defaultView?.ShadowRoot ?? ShadowRoot)
        ? hostRoot.activeElement
        : doc.activeElement;
    const hadFocus = host.contains(activeElement);
    isDestroyed = true;
    requests.destroy();
    if (isInReact) {
      root.render(null);
    } else {
      root.unmount();
    }
    host.remove();
    if (isOpen) {
      isOpen = false;
      options.onOpenChange?.(false);
    }
    if (hadFocus && element.isConnected) {
      element.focus();
    }
  }
  wrapperAccess.set(controller, {
    update(nextOptions) {
      // The same options render nothing new (a React caller passes them on
      // every render of its own).
      if (isShallowEqual(options, nextOptions)) {
        return;
      }
      options = nextOptions;
      requests.update({isDisabled: options.isDisabled});
      render();
    },
    bridge(nextWrap) {
      if (nextWrap === wrap) {
        return;
      }
      wrap = nextWrap;
      render();
    },
    destroyFromReact() {
      teardown(true);
    },
  });
  return controller;
}
