// Copyright (c) Meta Platforms, Inc. and affiliates.
'use client';

/**
 * @file ContextMenu.tsx
 * @input Uses React, StyleX, useLayer, the long-press detector, the lazily
 *   loaded menu sheet (DropdownMenu/lazyMenuBottomSheet) and menu surface
 *   (lazyContextMenuSurface.ts), and the shared menu-presentation resolver
 * @output Exports ContextMenu with cursor-popover and touch-sheet presentations
 * @position Core implementation; consumed by index.ts
 *
 * Right-click context menu positioned at the cursor. The cursor point is
 * captured as an offset *inside the trigger* and materialized as a 1px
 * anchor element, so the menu is positioned relative to the trigger's context
 * (via CSS anchor positioning) rather than the viewport. It therefore follows
 * the content on scroll and auto-flips at viewport edges, while still appearing
 * under the cursor.
 * The menu itself is ContextMenuSurface.tsx, which lazyContextMenuSurface.ts
 * loads on demand.
 *
 * Supports two content modes with a single keyboard/focus path:
 * - **Data-driven**: pass `items` array (converted to components internally)
 * - **Compound-component**: pass `menuContent` JSX directly
 *
 * Both modes use useListFocus for DOM-based keyboard navigation.
 * Open state is managed internally — right-click opens, click-outside/Escape closes.
 * The menu's layer mounts at its first open, and shows as it attaches
 * (`useLayer`'s `lazyMount`, kept mounted after the first show): a closed
 * context menu that was never opened adds no popover element to the page (a
 * table with a menu on every cell would otherwise carry one per cell). Once
 * mounted it stays, so every later open and close, its exit animation
 * included, runs as before.
 * The trigger wrapper is a `div` by default; `triggerAs` makes it an inline
 * `span`, so a reference inside prose can own a context menu without
 * breaking the text flow.
 *
 * SYNC: When modified, update these files to stay in sync:
 * - /packages/core/src/ContextMenu/ContextMenu.doc.mjs
 * - /packages/core/src/ContextMenu/ContextMenu.test.tsx
 * - /packages/core/src/ContextMenu/index.ts
 * - /apps/storybook/stories/ContextMenu.stories.tsx
 * - /packages/cli/assets/templates/blocks/components/ContextMenu/ (showcase blocks)
 */

import React, {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import type {ReactNode} from 'react';
import * as stylex from '@stylexjs/stylex';
import {useLayerInternal} from '../Layer/useLayer';
import {currentGesture} from '../Layer/gestureCounter';
import {noteOutsideDismissal} from '../Layer/outsidePress';
import {useCommittedRef} from '../hooks/useCommittedRef';
import {useInteractionModalityTracking} from '../utils/interactionModality';
import {
  MenuBottomSheet,
  MenuBottomSheetWithoutActionList,
  preloadMenuBottomSheetActionList,
} from '../DropdownMenu/lazyMenuBottomSheet';
import {useLongPressDetector} from '../hooks/useLongPress';
import {isContextRequestKey, MENU_ECHO_MS} from '../utils/inputStream';
import {isRtlElement} from '../hooks/isRtlElement';
import {attemptFocus} from '../hooks/useFocusTrap';
import {isAndroidPlatform} from '../utils/isApplePlatform';
import {layerAnimations} from '../Layer/layerAnimations.stylex';
import type {BaseProps} from '../BaseProps';
import type {StyleXStyles} from '../theme/types';
import type {
  DropdownMenuOption,
  DropdownMenuItemData,
  DropdownMenuDividerData,
  DropdownMenuSection,
} from '../DropdownMenu/DropdownMenu';
import {mergeProps} from '../utils/mergeProps';
import {
  contextMenuSurface,
  dropHeldContextMenuOpen,
  holdContextMenuOpen,
  loadContextMenuSurface,
  takeHeldContextMenuOpen,
  useContextMenuSurfaceFailed,
} from './lazyContextMenuSurface';
import type {ContextMenuSurfaceHandle} from './ContextMenuSurface';

import {useMergedRefs} from '../hooks/useMergedRefs';
import {
  useAdaptivePresentation,
  type AdaptivePresentation,
} from '../hooks/useAdaptivePresentation';
import {
  registerEnglishFallback,
  useComponentTranslator,
} from '../i18n/useComponentTranslator';
import english from '../i18n/generated-english/ContextMenu/ContextMenu.generated';

registerEnglishFallback(english);

const styles = stylex.create({
  // Trigger wrapper: suppress the iOS long-press callout/selection so the
  // long-press opens our context menu instead of the native text/callout UI.
  // `position: relative` establishes the containing block for the absolutely
  // positioned cursor anchor below, so the anchor point tracks the trigger
  // (and scrolls with it) instead of the page.
  trigger: {
    position: 'relative',
    WebkitUserSelect: 'none',
    userSelect: 'none',
  },
  // Off only while a failed load hands the long press to the browser.
  noCallout: {
    WebkitTouchCallout: 'none',
  },
  // 1px anchor placed at the cursor point within the trigger. The menu is
  // anchored to this element, so it sits under the cursor yet is positioned
  // relative to the trigger's context — it follows the content on scroll and
  // the browser can auto-flip it against the viewport edges. It owns a box
  // because WebKit counts an empty anchor box as clipped, and the default
  // `position-visibility: anchors-visible` then hides the menu.
  cursorAnchor: {
    position: 'absolute',
    width: '1px',
    height: '1px',
    pointerEvents: 'none',
  },
  popover: {
    minWidth: '160px',
  },
  popoverCustomWidth: (width: string | number) => ({
    minWidth: typeof width === 'number' ? `${width}px` : width,
  }),
});

/**
 * Keeps the 1px cursor anchor inside the trigger along one axis. A point in
 * the trigger's last pixel (Shift+F10 opens on its bottom edge) steps back by
 * that pixel: past the edge the anchor would add scrollable overflow, and a
 * scroller whose edge meets the trigger's would clip it and hide the menu.
 * Any other point, inside the trigger or not, stays where it is.
 */
function keepAnchorInside(offset: number, size: number): number {
  return offset > size - 1 && offset <= size ? Math.max(size - 1, 0) : offset;
}

// =============================================================================
// Types
// =============================================================================

export type ContextMenuItemData = DropdownMenuItemData;

export type ContextMenuDividerData = DropdownMenuDividerData;

export type ContextMenuSection = DropdownMenuSection;

export type ContextMenuOption = DropdownMenuOption;

// =============================================================================
// Props
// =============================================================================

interface ContextMenuBaseProps extends BaseProps {
  /** Ref forwarded to the trigger wrapper element. */
  ref?: React.Ref<HTMLElement>;
  /**
   * The element the trigger wrapper renders as. `div` is a block; `span` an
   * inline wrapper, so a reference inside prose can own a context menu
   * without breaking the text flow.
   * @default 'div'
   */
  triggerAs?: 'div' | 'span';
  /**
   * Styles applied to the trigger wrapper element (the right-click target).
   * By default the trigger is a plain block that hugs its content — pass a
   * fill style (e.g. `width/height: 100%`) when the whole parent area should
   * be right-clickable (as the Table does for full-cell context menus).
   */
  triggerXstyle?: StyleXStyles | StyleXStyles[];
  /** The trigger area — right-click on this to open the menu. */
  children: ReactNode;
  /** Custom menu width. @default '160px' */
  menuWidth?: number | string;
  /** Size of menu items. @default 'md' */
  size?: 'sm' | 'md' | 'lg';
  /**
   * Accessible name for the menu surface, announced when it opens.
   * @default 'Context menu'
   */
  label?: string;
  /** When true, right-click shows the native browser context menu instead. */
  isDisabled?: boolean;
  /** Called when the menu opens or closes. */
  onOpenChange?: (isOpen: boolean) => void;
  /**
   * Presentation policy for the menu.
   * - `popover`: open beside the pointer position.
   * - `bottom-sheet`: open as an action sheet.
   * - `adaptive`: use a BottomSheet on compact coarse-pointer viewports and
   *   the cursor-positioned popover elsewhere.
   * @default 'popover'
   */
  presentation?: AdaptivePresentation;
  'data-testid'?: string;
}

interface ContextMenuDataProps extends ContextMenuBaseProps {
  /** Array of menu entries (data-driven mode). */
  items: ContextMenuOption[];
  menuContent?: undefined;
}

interface ContextMenuCompoundProps extends ContextMenuBaseProps {
  items?: undefined;
  /** Custom JSX menu content (compound mode). */
  menuContent: ReactNode;
}

export type ContextMenuProps = ContextMenuDataProps | ContextMenuCompoundProps;

// =============================================================================
// ContextMenu
// =============================================================================

// The menu renders from the commit that follows its load, so the layer that a
// show mounts already holds it: the layer reads its box at that show.
const readSurface = () => contextMenuSurface.loaded();
const readNoSurface = () => null;

/**
 * A context menu component that appears on right-click at cursor position.
 *
 * Supports two modes:
 * - **Data-driven**: pass `items` for static menus
 * - **Compound-component**: pass `menuContent` JSX for dynamic menus
 *
 * Both modes share the same DOM-based keyboard navigation via useListFocus.
 *
 * @example
 * ```
 * <ContextMenu
 *   items={[
 *     { label: 'Cut', onClick: () => handleCut() },
 *     { label: 'Copy', onClick: () => handleCopy() },
 *     { type: 'divider' },
 *     { label: 'Paste', onClick: () => handlePaste() },
 *   ]}
 * >
 *   <div>Right-click this area</div>
 * </ContextMenu>
 * ```
 */
export function ContextMenu({
  children,
  menuWidth,
  size = 'md',
  label: labelFromProps,
  isDisabled = false,
  onOpenChange,
  presentation = 'popover',
  triggerAs = 'div',
  ref,
  className,
  style,
  xstyle,
  triggerXstyle,
  onContextMenu: onContextMenuProp,
  onKeyDown: onKeyDownProp,
  onTouchStart: onTouchStartProp,
  onTouchMove: onTouchMoveProp,
  onTouchEnd: onTouchEndProp,
  onTouchCancel: onTouchCancelProp,
  onPointerEnter: onPointerEnterProp,
  onPointerDown: onPointerDownProp,
  onFocus: onFocusProp,
  'data-testid': testId,
  ...rest
}: ContextMenuProps) {
  const t = useComponentTranslator();
  const label = labelFromProps ?? t('@astryx.contextMenu.label');
  const backLabel = t('@astryx.dropdownMenu.back');
  const resolvedPresentation = useAdaptivePresentation(presentation);
  const usesBottomSheet = resolvedPresentation === 'bottom-sheet';
  // Separate content props (union discriminant) from DOM pass-through attrs.
  // The union means exactly one of items/menuContent exists in rest; destructure
  // both so triggerProps contains only DOM-safe attributes.
  const {
    items: itemsProp,
    menuContent: menuContentProp,
    ...triggerProps
  } = rest as {items?: ContextMenuOption[]; menuContent?: ReactNode} & Omit<
    typeof rest,
    'items' | 'menuContent'
  >;

  const usesSheetActionList = usesBottomSheet && itemsProp !== undefined;
  // Syncs the touch sheet's action list with the presentation: a data-driven
  // sheet menu loads its rows at rest, so its first open shows them at once. A
  // pointer menu never loads them.
  useEffect(() => {
    if (usesSheetActionList) {
      void preloadMenuBottomSheetActionList();
    }
  }, [usesSheetActionList]);

  const menuId = useId();
  // The trigger carries the document's input-modality tracking, so the
  // first row a pointer open focuses shows no keyboard ring.
  const modality = useInteractionModalityTracking();
  // Cursor point in the trigger's local coordinate space (offset from the
  // trigger's top-left, in-flow). Stored here and written to the cursor
  // anchor element so the menu is positioned relative to the trigger context
  // — it scrolls with the content instead of sitting at a fixed viewport point.
  const positionRef = useRef({x: 0, y: 0});
  const cursorAnchorRef = useRef<HTMLSpanElement>(null);
  const triggerRef = useRef<HTMLElement>(null);
  // Element focused before the menu opened, restored when it closes so focus
  // does not fall to <body> after Escape or outside-click dismissal.
  const triggerFocusRef = useRef<HTMLElement | null>(null);
  // The gesture of the finger press that opened the menu (`Layer/
  // gestureCounter`), null when a mouse or the keyboard opened it: the
  // browser's compatibility mouse events for that same press are not presses
  // outside.
  const openingGestureRef = useRef<number | null>(null);
  // When Shift+F10 or the context-menu key last went down in the trigger, on
  // the event clock. The `contextmenu` event that follows is its echo.
  const lastRequestKeyAtRef = useRef(Number.NEGATIVE_INFINITY);

  const [isOpen, setIsOpen] = useState(false);
  // After a failed menu load, each right-click or long press is the browser's
  // own: its menu, or the iOS callout. Each one asks for the menu again, until
  // a load succeeds. Whether a later ask fetches the chunk again is the
  // browser's. A failed menu load holds for
  // every trigger on the page, whichever trigger's intent started it. After a
  // failed sheet load, only the next press is the browser's.
  const hasSurfaceLoadFailed = useContextMenuSurfaceFailed();
  const [isSheetUnavailable, setIsSheetUnavailable] = useState(false);
  const isMenuUnavailable = hasSurfaceLoadFailed || isSheetUnavailable;
  // A long press the browser took. Its lift ends the hand-off.
  const isHandedPressHeldRef = useRef(false);
  // An open from the trigger moves focus into the menu once it shows: a frame
  // after the show, which for a first open comes as its layer attaches.
  const focusOnShowRef = useRef(false);
  const surfaceRef = useRef<ContextMenuSurfaceHandle>(null);
  const [submenuPath, setSubmenuPath] = useState<ContextMenuItemData[]>([]);
  // The row reads a node label's text as the level opens. That text names the
  // sheet.
  const [submenuTitles, setSubmenuTitles] = useState<(string | undefined)[]>(
    [],
  );
  const currentSubmenu = submenuPath.at(-1);
  const currentTitle = currentSubmenu?.label ?? label;
  const sheetLabel =
    typeof currentTitle === 'string'
      ? currentTitle
      : submenuTitles.at(-1) || label;

  const updateOpenState = useCallback(
    (nextIsOpen: boolean) => {
      if (!nextIsOpen) {
        setSubmenuPath([]);
        setSubmenuTitles([]);
      }
      setIsOpen(nextIsOpen);
      onOpenChange?.(nextIsOpen);
    },
    [onOpenChange],
  );

  const layer = useLayerInternal({
    mode: 'context',
    // Mounted at the first open and kept (see the file header).
    lazyMount: true,
    keepsMountAfterShow: true,
    onHide: useCallback(() => {
      setIsOpen(false);
      onOpenChange?.(false);
      // Restore focus to the element that was focused before opening.
      const toRestore = triggerFocusRef.current;
      triggerFocusRef.current = null;
      if (toRestore && document.contains(toRestore)) {
        attemptFocus(toRestore);
      }
    }, [onOpenChange]),
    onShow: useCallback(() => {
      setIsOpen(true);
      onOpenChange?.(true);
      if (focusOnShowRef.current) {
        focusOnShowRef.current = false;
        requestAnimationFrame(() => surfaceRef.current?.focusFirst());
      }
    }, [onOpenChange]),
    lightDismiss: false,
  });

  const closeMenu = useCallback(() => {
    if (usesBottomSheet) {
      updateOpenState(false);
    } else {
      layer.hide();
    }
  }, [layer, updateOpenState, usesBottomSheet]);

  const showMenu = useCallback(() => {
    if (usesBottomSheet) {
      updateOpenState(true);
    } else {
      // A first open mounts the layer, and the show runs from the popover
      // element's callback ref as it attaches, in the same commit, before
      // the browser paints; a later one shows at once.
      focusOnShowRef.current = true;
      layer.show();
    }
  }, [layer, updateOpenState, usesBottomSheet]);
  // The held open runs when the module arrives, with the presentation of
  // that moment.
  const showMenuRef = useCommittedRef(showMenu);

  // Shows the menu now if its module is here. Otherwise it holds the request
  // and shows the menu when the module arrives. A later request from any
  // trigger replaces the held one. A failed load drops the request and hands
  // the next right-click or long press to the browser.
  const requestShow = useCallback(() => {
    if (contextMenuSurface.loaded()) {
      dropHeldContextMenuOpen();
      showMenu();
      return;
    }
    const request = {};
    holdContextMenuOpen(request);
    void loadContextMenuSurface().then(isLoaded => {
      if (!takeHeldContextMenuOpen(request)) {
        return;
      }
      if (!isLoaded) {
        return;
      }
      if (triggerRef.current?.isConnected) {
        showMenuRef.current();
      }
    });
  }, [showMenu, showMenuRef]);

  // Dismiss on any click outside the menu. We use popover="manual" (not
  // "auto") because the native light-dismiss treats the mouseup from the
  // opening right-click as a dismiss event. Handling it ourselves via
  // mousedown avoids that race. A touch's compatibility mousedown for the
  // press that opened the menu (sent mid-hold by iOS, or as a long press
  // lifts by Chromium) belongs to that press's gesture, so it is not read as
  // a press outside; any later press is a new gesture and closes as before.
  useEffect(() => {
    if (!isOpen || usesBottomSheet) {
      return;
    }
    // Inside a shadow root, even a closed or nested one, the document sees a
    // press on the menu as a press on an outer shadow host, so the menu's own
    // tree judges its presses first and the document skips those.
    const tree = surfaceRef.current?.getMenu()?.getRootNode();
    const shadow = tree instanceof ShadowRoot ? tree : null;
    const judged = new WeakSet<Event>();
    const handleClickOutside = (e: Event) => {
      const menu = surfaceRef.current?.getMenu();
      if (judged.has(e)) {
        return;
      }
      judged.add(e);
      if (currentGesture() === openingGestureRef.current) {
        return;
      }
      if (menu && !menu.contains(e.target as Node)) {
        noteOutsideDismissal(menu.ownerDocument);
        closeMenu();
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    shadow?.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      shadow?.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen, closeMenu, usesBottomSheet]);

  // Asks for the menu after a failed load. Only a load that succeeds hands
  // the next press back to the menu. The sheet asks for itself at its next
  // open.
  const retryMenu = useCallback(() => {
    setIsSheetUnavailable(false);
    if (!contextMenuSurface.loaded()) {
      void loadContextMenuSurface();
    }
  }, []);

  // The trigger's intent starts the menu's load, so a later open request
  // usually finds it here. After a failed load, a later intent asks again;
  // the shared loader keeps one load pending, so a press asks once.
  const preloadSurface = () => {
    if (!isDisabled && !contextMenuSurface.loaded()) {
      void loadContextMenuSurface();
    }
  };

  // The box the cursor anchor's offsets are measured from: its containing
  // block. That is the trigger, unless a caller's triggerXstyle leaves the
  // trigger unpositioned so that another box holds the anchor.
  const getAnchorBaseRect = useCallback((): DOMRect | undefined => {
    const base = cursorAnchorRef.current?.offsetParent;
    return (
      base instanceof HTMLElement ? base : triggerRef.current
    )?.getBoundingClientRect();
  }, []);

  // Place the 1px cursor anchor at a point in the trigger's local
  // coordinate space and open the menu. Positioning the anchor inside the
  // trigger (rather than storing viewport coordinates on the menu itself) is
  // what makes the menu context-relative: it scrolls with the content and the
  // browser auto-flips it against the viewport edges via CSS anchor positioning.
  const openAtLocalPoint = useCallback(
    (localX: number, localY: number, focusEl: HTMLElement | null) => {
      const rect = getAnchorBaseRect();
      const x = rect ? keepAnchorInside(localX, rect.width) : localX;
      const y = rect ? keepAnchorInside(localY, rect.height) : localY;
      positionRef.current = {x, y};
      const anchorEl = cursorAnchorRef.current;
      if (anchorEl) {
        anchorEl.style.left = `${x}px`;
        anchorEl.style.top = `${y}px`;
      }
      // Remember the element focused before opening so we can restore it on
      // close (Escape or outside-click), instead of dropping focus to <body>.
      triggerFocusRef.current =
        document.activeElement instanceof HTMLElement
          ? document.activeElement
          : focusEl;
      requestShow();
    },
    [getAnchorBaseRect, requestShow],
  );

  // Touch long-press invocation (menus-8). iOS Safari never synthesizes a
  // `contextmenu` event on long-press, so a context menu is otherwise
  // unreachable on touch. Open the menu at the touch point once the press is
  // held long enough (see useLongPress for timer/move-cancel/cleanup logic).
  // Android's browser sends `contextmenu` at its own long-press moment, and
  // the menu opens then, so the timer does not run there.
  // The hook also returns the imperative start/moveTo/cancel API the menu press
  // model drives; only its four touch handlers belong on the trigger element.
  const {
    onTouchStart: handleLongPressTouchStart,
    onTouchMove: handleLongPressTouchMove,
    onTouchEnd: handleLongPressTouchEnd,
    onTouchCancel: handleLongPressTouchCancel,
    cancel: cancelLongPress,
  } = useLongPressDetector({
    disabled: isDisabled || isAndroidPlatform(),
    // During the hand-off, the press is the browser's: the detector reports
    // it but claims nothing.
    claimsPress: !isMenuUnavailable,
    onLongPress: useCallback(
      (point: {x: number; y: number}) => {
        if (isMenuUnavailable) {
          isHandedPressHeldRef.current = true;
          return;
        }
        const rect = getAnchorBaseRect();
        // The finger is still down: the compatibility mousedown iOS sends
        // mid-hold, or Chromium as it lifts, belongs to this press.
        openingGestureRef.current = currentGesture();
        openAtLocalPoint(
          rect ? point.x - rect.left : point.x,
          rect ? point.y - rect.top : point.y,
          triggerRef.current,
        );
      },
      [isMenuUnavailable, openAtLocalPoint, getAnchorBaseRect],
    ),
  });

  const handleContextMenu = useCallback(
    (e: React.MouseEvent) => {
      if (isDisabled) {
        return;
      }
      // The browser takes this press. A long press still pending on the same
      // touch must not open the menu beside the browser's menu.
      if (isMenuUnavailable) {
        cancelLongPress();
        retryMenu();
        return;
      }
      e.preventDefault();
      const rect = getAnchorBaseRect();
      // Shift+F10 and the Menu key send `contextmenu` after their keydown.
      // Chromium places it at the focused element's centre; some engines
      // use (0, 0). A keyboard open anchors at the trigger's bottom start
      // corner, and a finger's or a pen's hold keeps its point.
      const isKeyboardInvoked =
        e.timeStamp - lastRequestKeyAtRef.current < MENU_ECHO_MS ||
        (e.clientX === 0 && e.clientY === 0 && e.detail === 0);
      // Convert the viewport cursor point into the trigger's local space so
      // the anchor lives inside the (scrollable) trigger context.
      const trigger = triggerRef.current?.getBoundingClientRect();
      let localX = 0;
      let localY = rect?.height ?? 0;
      if (rect && isKeyboardInvoked && trigger) {
        const isRtl = isRtlElement(triggerRef.current);
        localX = (isRtl ? trigger.right : trigger.left) - rect.left;
        localY = trigger.bottom - rect.top;
      } else if (rect && !isKeyboardInvoked) {
        localX = e.clientX - rect.left;
        localY = e.clientY - rect.top;
      }
      // A finger's long press reaches here as a pointer `contextmenu` where
      // the browser sends one (Chromium); its compatibility mousedown then
      // belongs to the opening press. A mouse or the keyboard opens without
      // one, so every later mousedown is a press outside.
      openingGestureRef.current =
        (e.nativeEvent as Partial<PointerEvent>).pointerType === 'touch'
          ? currentGesture()
          : null;
      openAtLocalPoint(localX, localY, e.currentTarget as HTMLElement);
    },
    [
      isDisabled,
      isMenuUnavailable,
      cancelLongPress,
      retryMenu,
      openAtLocalPoint,
      getAnchorBaseRect,
    ],
  );

  // ContextMenu owns invocation and long-press cleanup. Consumer handlers are
  // notified too, but preventing their default does not cancel component-owned
  // behavior that the public API does not promise as cancelable.
  const handleTriggerKeyDown = useCallback(
    (event: React.KeyboardEvent<HTMLElement>) => {
      if (isContextRequestKey(event)) {
        lastRequestKeyAtRef.current = event.timeStamp;
      }
      onKeyDownProp?.(event);
    },
    [onKeyDownProp],
  );
  const handleTriggerContextMenu = useCallback(
    (event: React.MouseEvent<HTMLElement>) => {
      handleContextMenu(event);
      onContextMenuProp?.(event);
    },
    [handleContextMenu, onContextMenuProp],
  );
  const handleTriggerTouchStart = useCallback(
    (event: React.TouchEvent<HTMLElement>) => {
      isHandedPressHeldRef.current = false;
      handleLongPressTouchStart(event);
      onTouchStartProp?.(event);
    },
    [handleLongPressTouchStart, onTouchStartProp],
  );
  const handleTriggerTouchMove = useCallback(
    (event: React.TouchEvent<HTMLElement>) => {
      handleLongPressTouchMove(event);
      onTouchMoveProp?.(event);
    },
    [handleLongPressTouchMove, onTouchMoveProp],
  );
  const endHandedPress = (event: React.TouchEvent<HTMLElement>) => {
    // The detector reports a press stamped past its hold at the lift.
    if (isHandedPressHeldRef.current && event.touches.length === 0) {
      isHandedPressHeldRef.current = false;
      retryMenu();
    }
  };
  const handleTriggerTouchEnd = (event: React.TouchEvent<HTMLElement>) => {
    handleLongPressTouchEnd(event);
    endHandedPress(event);
    onTouchEndProp?.(event);
  };
  const handleTriggerTouchCancel = (event: React.TouchEvent<HTMLElement>) => {
    handleLongPressTouchCancel(event);
    endHandedPress(event);
    onTouchCancelProp?.(event);
  };
  const handleTriggerPointerEnter = (
    event: React.PointerEvent<HTMLElement>,
  ) => {
    if (event.pointerType !== 'touch') {
      preloadSurface();
    }
    onPointerEnterProp?.(event);
  };
  const handleTriggerPointerDown = (event: React.PointerEvent<HTMLElement>) => {
    preloadSurface();
    onPointerDownProp?.(event);
  };
  const handleTriggerFocus = (event: React.FocusEvent<HTMLElement>) => {
    preloadSurface();
    onFocusProp?.(event);
  };

  const popoverXstyle = menuWidth
    ? styles.popoverCustomWidth(menuWidth)
    : styles.popover;

  const Surface = useSyncExternalStore(
    contextMenuSurface.subscribe,
    readSurface,
    readNoSurface,
  )?.ContextMenuSurface;
  const surface = Surface ? (
    <Surface
      isOpen={isOpen}
      isInBottomSheet={usesBottomSheet}
      closeMenu={closeMenu}
      menuId={menuId}
      label={label}
      backLabel={backLabel}
      size={size}
      items={itemsProp}
      menuContent={menuContentProp}
      submenuPath={submenuPath}
      onOpenSubmenu={(item, title) => {
        setSubmenuPath(path => [...path, item]);
        setSubmenuTitles(titles => [...titles, title]);
      }}
      onCloseSubmenu={() => {
        setSubmenuPath(path => path.slice(0, -1));
        setSubmenuTitles(titles => titles.slice(0, -1));
      }}
      handle={surfaceRef}
      xstyle={xstyle}
      className={className}
      style={style}
    />
  ) : null;

  // An inline trigger (`span`) lets prose own a context menu without
  // breaking its flow.
  const TriggerElement = triggerAs === 'div' ? 'div' : 'span';
  const SheetForContent = usesSheetActionList
    ? MenuBottomSheet
    : MenuBottomSheetWithoutActionList;

  return (
    <>
      <TriggerElement
        ref={useMergedRefs(ref, triggerRef, modality.ref)}
        {...triggerProps}
        onContextMenu={handleTriggerContextMenu}
        onKeyDown={handleTriggerKeyDown}
        onTouchStart={handleTriggerTouchStart}
        onTouchMove={handleTriggerTouchMove}
        onTouchEnd={handleTriggerTouchEnd}
        onTouchCancel={handleTriggerTouchCancel}
        onPointerEnter={handleTriggerPointerEnter}
        onPointerDown={handleTriggerPointerDown}
        onFocus={handleTriggerFocus}
        data-testid={testId}
        {...stylex.props(
          styles.trigger,
          !isMenuUnavailable && styles.noCallout,
          ...(triggerXstyle
            ? Array.isArray(triggerXstyle)
              ? triggerXstyle
              : [triggerXstyle]
            : []),
        )}>
        {children}
        <span
          ref={useMergedRefs(cursorAnchorRef, layer.ref)}
          aria-hidden="true"
          {...mergeProps(stylex.props(styles.cursorAnchor), {
            style: {
              left: `${positionRef.current.x}px`,
              top: `${positionRef.current.y}px`,
            },
          })}
        />
      </TriggerElement>

      {usesBottomSheet ? (
        <SheetForContent
          isOpen={isOpen}
          onOpenChange={updateOpenState}
          onLoadFailure={() => setIsSheetUnavailable(true)}
          label={sheetLabel}>
          {surface}
        </SheetForContent>
      ) : (
        layer.render(surface, {
          placement: 'below',
          alignment: 'start',
          xstyle: [popoverXstyle, layerAnimations.below],
        })
      )}
    </>
  );
}

ContextMenu.displayName = 'ContextMenu';
