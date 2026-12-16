// Copyright (c) Meta Platforms, Inc. and affiliates.
'use client';

/**
 * @file ContextMenu.tsx
 * @input Uses React, StyleX, useLayer, shared layer dismissal, the lazily
 *   loaded menu sheet (DropdownMenu/lazyMenuBottomSheet), useListFocus, and the
 *   shared menu-presentation resolver
 * @output Exports ContextMenu with cursor-popover and touch-sheet presentations,
 *   and ContextMenuAttached, the same menu for the element createContextMenu
 *   attaches it to (internal)
 * @position Core implementation; consumed by index.ts and createContextMenu.tsx
 *
 * Right-click context menu positioned at the cursor. The cursor point is
 * captured as an offset *inside the trigger* and materialized as a 1px
 * anchor element, so the menu is positioned relative to the trigger's context
 * (via CSS anchor positioning) rather than the viewport. It therefore follows
 * the content on scroll and auto-flips at viewport edges, while still appearing
 * under the cursor.
 * Reuses DropdownMenu item rendering and keyboard navigation.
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
 * - /packages/core/src/ContextMenu/createContextMenu.tsx (ContextMenuAttached)
 * - /packages/core/src/ContextMenu/index.ts
 * - /apps/storybook/stories/ContextMenu.stories.tsx
 * - /packages/cli/assets/templates/blocks/components/ContextMenu/ (showcase blocks)
 */

import React, {
  useCallback,
  useEffect,
  useId,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from 'react';
import type {ReactNode} from 'react';
import * as stylex from '@stylexjs/stylex';
import {Button} from '../Button';
import {Heading} from '../Heading';
import {Icon} from '../Icon';
import {useLayerInternal} from '../Layer/useLayer';
import {LayerDepthProvider} from '../Layer/LayerDepthContext';
import {useLayerDismissal} from '../Layer/useLayerDismissal';
import {currentGesture} from '../Layer/gestureCounter';
import {noteOutsideDismissal} from '../Layer/outsidePress';
import {
  MenuBottomSheet,
  MenuBottomSheetActionList,
  MenuBottomSheetWithoutActionList,
  preloadMenuBottomSheetActionList,
} from '../DropdownMenu/lazyMenuBottomSheet';
import {menuBottomSheetStyles} from '../DropdownMenu/menuBottomSheet.stylex';
import {renderDropdownItems} from '../DropdownMenu/renderDropdownItems';
import {
  DropdownMenuContext,
  DropdownMenuRootOpenContext,
  type DropdownMenuContextValue,
} from '../DropdownMenu/DropdownMenuContext';
import {
  MENU_ITEM_ROLES,
  MENU_ITEM_SELECTOR,
  MENU_ROW_SELECTOR,
  MENU_BOUNDARY_SELECTOR,
  activateMenuItem,
} from '../DropdownMenu/menuItemRoles';
import {useMenuOverflow} from '../DropdownMenu/useMenuOverflow';
import {useMenuDrillIn} from '../DropdownMenu/useMenuDrillIn';
import {useInternalListFocus} from '../hooks/useListFocus';
import {useMenuPress} from '../hooks/useMenuPress';
import {useTypeahead} from '../hooks/useTypeahead';
import {useLongPressDetector} from '../hooks/useLongPress';
import {isAndroidPlatform} from '../utils/isApplePlatform';
import {layerAnimations} from '../Layer/layerAnimations.stylex';
import {surfaceEdgeStyles} from '../Popover/surfaceEdge.stylex';
import {layerViewportInset} from '../Layer/layerViewportInset.stylex';
import {
  colorVars,
  spacingVars,
  radiusVars,
  durationVars,
  easeVars,
  shadowVars,
} from '../theme/tokens.stylex';
import {mergeProps} from '../utils/mergeProps';
import {menuDirectionMirror} from '../DropdownMenu/menuDirectionMirror.stylex';
import type {BaseProps} from '../BaseProps';
import type {StyleXStyles} from '../theme/types';
import {themeProps} from '../utils/themeProps';
import type {
  DropdownMenuOption,
  DropdownMenuItemData,
  DropdownMenuDividerData,
  DropdownMenuSection,
} from '../DropdownMenu/DropdownMenu';

import {useMergedRefs} from '../hooks/useMergedRefs';
import {claimEvent, contextMenuClaims} from './contextMenuClaims';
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
  // Off only while a failed sheet hands the long press to the browser.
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
  menu: {
    boxSizing: 'border-box',
    display: 'flex',
    flexDirection: 'column',
    gap: spacingVars['--spacing-0-5'],
    // 300 px, and no taller than its layer's block-size cap, which folds in
    // the software keyboard's.
    maxHeight: stylex.firstThatWorks(
      `min(300px, ${layerViewportInset.maxBlockSize})`,
      `min(300px, ${layerViewportInset.maxBlockSizeFallback})`,
    ),
    overflowY: 'auto',
    '--_dropdown-menu-radius': radiusVars['--radius-container'],
    '--_dropdown-menu-padding': spacingVars['--spacing-1'],
    padding: spacingVars['--spacing-1'],
    borderRadius: 'var(--_dropdown-menu-radius)',
    backgroundColor: colorVars['--color-background-popover'],
    boxShadow: shadowVars['--shadow-low'],
    // Its forced-colors edge is surfaceEdgeStyles.edgeKeepingFocus.
    opacity: 1,
    transitionProperty: 'opacity',
    transitionDuration: durationVars['--duration-fast'],
    transitionTimingFunction: easeVars['--ease-standard'],
    userSelect: 'none',
    WebkitTouchCallout: 'none',
  },
  // Scroll ownership by the browser's own signal; see DropdownMenu.
  touchPinchZoom: {
    touchAction: 'pinch-zoom',
  },
  touchPanYPinchZoom: {
    touchAction: 'pan-y pinch-zoom',
    overscrollBehavior: 'contain',
  },
  popover: {
    minWidth: '160px',
  },
  popoverCustomWidth: (width: string | number) => ({
    minWidth: typeof width === 'number' ? `${width}px` : width,
  }),
  sheetMenu: {
    boxSizing: 'border-box',
    display: 'flex',
    flexDirection: 'column',
    gap: spacingVars['--spacing-0-5'],
    width: '100%',
    '--_dropdown-menu-radius': radiusVars['--radius-container'],
    '--_dropdown-menu-padding': spacingVars['--spacing-1'],
    padding: spacingVars['--spacing-1'],
    borderRadius: 'var(--_dropdown-menu-radius)',
    backgroundColor: colorVars['--color-background-surface'],
    outline: 'none',
    userSelect: 'none',
  },
  // The menu's own inset inside the sheet content box (menuBottomSheetStyles
  // .content): the 4px at the sides the content box keeps plus the menu's
  // 4px padding; above the first row, the menu's 4px below the band the sheet
  // keeps under its grab bar.
  sheetMenuInset: {
    paddingBlockStart: spacingVars['--spacing-1'],
    paddingBlockEnd: spacingVars['--spacing-1'],
    paddingInline: `calc(${spacingVars['--spacing-1']} + ${spacingVars['--spacing-1']})`,
    // Bleeding rows read the padding this element applies.
    '--container-padding-block-start': spacingVars['--spacing-1'],
    '--container-padding-block-end': spacingVars['--spacing-1'],
    '--container-padding-inline-start': `calc(${spacingVars['--spacing-1']} + ${spacingVars['--spacing-1']})`,
    '--container-padding-inline-end': `calc(${spacingVars['--spacing-1']} + ${spacingVars['--spacing-1']})`,
  },
  sheetHeader: {
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacingVars['--spacing-1'],
    marginBottom: spacingVars['--spacing-2'],
  },
  sheetRootHeading: {
    marginInlineStart: spacingVars['--spacing-3'],
  },
  sheetViewHeading: {
    outline: 'none',
  },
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

/**
 * @internal A request the headless context menu forwards to the menu
 * (createContextMenu.tsx): what made it, and its client point, none for a
 * key or for `open()` without one.
 */
export interface ContextMenuAttachedRequest {
  readonly kind: 'hold' | 'pointer' | 'keyboard' | 'open';
  readonly point: {readonly x: number; readonly y: number} | null;
}

/** @internal How the headless context menu opens and closes the menu. */
export interface ContextMenuAttachedHandle {
  open(request: ContextMenuAttachedRequest): void;
  close(): void;
}

/**
 * @internal The element the headless context menu attaches the menu to,
 * which is the trigger, the handle its own open() and close() reach the
 * menu through, and where a request puts the menu's anchor
 * (attachedAnchor.ts).
 */
export interface ContextMenuAttachment {
  readonly element: HTMLElement;
  readonly handleRef: React.Ref<ContextMenuAttachedHandle | null>;
  readonly anchorOffset: (
    anchor: HTMLElement | null,
    point: ContextMenuAttachedRequest['point'],
  ) => {x: number; y: number};
}

/** @internal The menu createContextMenu renders for its element. */
export type ContextMenuAttachedProps = Pick<
  ContextMenuBaseProps,
  'label' | 'isDisabled' | 'onOpenChange' | 'presentation'
> & {attachment: ContextMenuAttachment} & (
    | {items: ContextMenuOption[]; menuContent?: undefined}
    | {items?: undefined; menuContent: ReactNode}
  );

type ContextMenuRootProps = ContextMenuProps & {
  attachment?: ContextMenuAttachment | null;
};

// =============================================================================
// ContextMenu
// =============================================================================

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
export function ContextMenu(props: ContextMenuProps): React.JSX.Element;

/**
 * ContextMenu's menu and its trigger, or, given an `attachment`, the menu
 * alone for the element the headless context menu attaches it to
 * (createContextMenu.tsx): that element is the trigger, and the factory's
 * requests reach the menu through the attachment's handle.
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
  onTouchStart: onTouchStartProp,
  onTouchMove: onTouchMoveProp,
  onTouchEnd: onTouchEndProp,
  onTouchCancel: onTouchCancelProp,
  'data-testid': testId,
  attachment = null,
  ...rest
}: ContextMenuRootProps): React.JSX.Element {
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
  const items = itemsProp ?? [];
  const menuContent = menuContentProp;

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

  const [isOpen, setIsOpen] = useState(false);
  // The sheet did not load. The next right-click or long press is the
  // browser's own: its menu, or the iOS callout. The one after it asks for
  // the sheet again.
  const [isSheetUnavailable, setIsSheetUnavailable] = useState(false);
  // A long press the browser took. Its lift ends the hand-off.
  const isHandedPressHeldRef = useRef(false);
  // An open from the trigger moves focus into the menu once it shows: a frame
  // after the show, which for a first open comes as its layer attaches.
  const focusOnShowRef = useRef(false);
  const focusFirstRef = useRef<() => void>(() => {});
  const [submenuPath, setSubmenuPath] = useState<ContextMenuItemData[]>([]);
  // The row reads a node label's text as the level opens. That text names the
  // sheet.
  const [submenuTitles, setSubmenuTitles] = useState<(string | undefined)[]>(
    [],
  );
  const currentSubmenu = submenuPath.at(-1);
  const currentItems = currentSubmenu?.items ?? items;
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
      // Restore focus to the element that was focused before opening, also
      // in a shadow root, which `document.contains` does not see into.
      const toRestore = triggerFocusRef.current;
      triggerFocusRef.current = null;
      if (toRestore?.isConnected) {
        toRestore.focus();
      }
    }, [onOpenChange]),
    onShow: useCallback(() => {
      setIsOpen(true);
      onOpenChange?.(true);
      if (focusOnShowRef.current) {
        focusOnShowRef.current = false;
        requestAnimationFrame(() => focusFirstRef.current());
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

  const handleBottomSheetSelect = useCallback(
    (item: ContextMenuItemData, event: React.MouseEvent) => {
      if (item.isDisabled) {
        return;
      }
      item.onClick?.(event);
      if (item.hasCloseOnSelect !== false) {
        closeMenu();
      }
    },
    [closeMenu],
  );

  const setSheetHeadingRef = useCallback(
    (node: HTMLHeadingElement | null) => {
      if (node && isOpen && submenuPath.length > 0) {
        node.focus({preventScroll: true});
      }
    },
    [isOpen, submenuPath.length],
  );

  const {
    listRef,
    handleKeyDown: listNavKeyDown,
    focusFirst,
    focusItem,
    ownsEvent,
    getItems: getMenuItems,
  } = useInternalListFocus<HTMLDivElement>({
    itemSelector: MENU_ROW_SELECTOR,
    reachesDisabledItems: true,
    boundarySelector: MENU_BOUNDARY_SELECTOR,
    // Menus wrap from the last row to the first and back.
    wrap: true,
    hasPaging: true,
    // A right-click or long-press focuses the first row without the keyboard
    // ring; the context-menu key or Shift+F10 shows it.
    focusFollowsLastInput: true,
  });
  focusFirstRef.current = focusFirst;

  // Join the shared stack so an Escape press dismisses exactly one top-most
  // surface. BottomSheet owns its own dismissal path.
  useLayerDismissal({
    isActive: isOpen && !usesBottomSheet,
    onDismiss: closeMenu,
    getContainer: () => listRef.current,
  });

  // Typeahead over the menu items, disabled ones included, matched on each
  // row's LABEL alone.
  // Reuses the hook's scoped item collection so an inline submenu flyout's
  // items aren't swept in.
  const typeahead = useTypeahead({
    getItemLabels: () => getMenuItems().map(el => el.textContent),
    onMatch: focusItem,
    getCurrentIndex: () =>
      getMenuItems().findIndex(
        el =>
          el === document.activeElement || el.contains(document.activeElement),
      ),
  });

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
    const tree = listRef.current?.getRootNode();
    const shadow = tree instanceof ShadowRoot ? tree : null;
    const judged = new WeakSet<Event>();
    const handleClickOutside = (e: Event) => {
      const menu = listRef.current;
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
  }, [isOpen, closeMenu, listRef, usesBottomSheet]);

  const listKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      // A submenu flyout renders inline inside this menu; its key events bubble
      // up here. Let that level own them — only handle events from this level.
      // Except Tab: each open flyout has closed itself as the key bubbled up,
      // and the menu closes as Tab from one of its own rows would (APG).
      if (!ownsEvent(e)) {
        if (e.key === 'Tab') {
          closeMenu();
        }
        return;
      }
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        // A held key's auto-repeat never activates.
        if (e.repeat) {
          return;
        }
        const focused = document.activeElement as HTMLElement | null;
        if (
          focused &&
          MENU_ITEM_ROLES.has(focused.getAttribute('role') ?? '')
        ) {
          // The synthesized click keeps the key's modifiers, so a modified
          // Enter on a link row opens the way a modified click would.
          activateMenuItem(focused, e);
        }
        return;
      }
      // APG menu pattern: Tab closes the menu. Menu items are tabIndex={-1}
      // so Tab would otherwise leak focus into the page while the menu stayed
      // open (menus-5). Do NOT preventDefault — closing restores focus to the
      // previously focused element, and the browser's default Tab then
      // continues from there to the next element.
      if (e.key === 'Tab') {
        closeMenu();
        return;
      }
      if (typeahead.onKeyDown(e)) {
        e.preventDefault();
        return;
      }
      listNavKeyDown(e);
    },
    [listNavKeyDown, closeMenu, typeahead, ownsEvent],
  );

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
  // Puts the anchor at (x, y), keeps where focus returns on close, and shows
  // the menu: the trigger's opens and the headless menu's open share it.
  const showMenu = useCallback(
    (x: number, y: number, focusEl: HTMLElement | null) => {
      positionRef.current = {x, y};
      const anchorEl = cursorAnchorRef.current;
      if (anchorEl) {
        anchorEl.style.left = `${x}px`;
        anchorEl.style.top = `${y}px`;
      }
      triggerFocusRef.current = focusEl;
      if (usesBottomSheet) {
        updateOpenState(true);
      } else {
        // A first open mounts the layer, and the show runs from the popover
        // element's callback ref as it attaches, in the same commit, before
        // the browser paints; a later one shows at once.
        focusOnShowRef.current = true;
        layer.show();
      }
    },
    [layer, updateOpenState, usesBottomSheet],
  );
  const openAtLocalPoint = useCallback(
    (localX: number, localY: number, focusEl: HTMLElement | null) => {
      const rect = getAnchorBaseRect();
      // Remember the element focused before opening so we can restore it on
      // close (Escape or outside-click), instead of dropping focus to <body>.
      showMenu(
        rect ? keepAnchorInside(localX, rect.width) : localX,
        rect ? keepAnchorInside(localY, rect.height) : localY,
        document.activeElement instanceof HTMLElement
          ? document.activeElement
          : focusEl,
      );
    },
    [getAnchorBaseRect, showMenu],
  );

  // The headless context menu's open (createContextMenu.tsx). Its anchor
  // sits absolutely inside the factory's own container, a fixed box at the
  // viewport's corner, at the request's client point. A key's request, and open() without a point, open at the
  // element's bottom-left corner, as the trigger's keyboard path does.
  // Focus returns to the element on close.
  const openAttached = useCallback(
    (request: ContextMenuAttachedRequest) => {
      if (attachment == null || isDisabled) {
        return;
      }
      // A held finger is still down: its compatibility mousedown belongs to
      // the press that opened the menu.
      openingGestureRef.current =
        request.kind === 'hold' ? currentGesture() : null;
      // One measurement pass per open, before the one write. The factory's
      // own module reads the boxes, so a page with no headless menu loads
      // none of that code.
      const {x, y} = attachment.anchorOffset(
        cursorAnchorRef.current,
        request.point,
      );
      showMenu(x, y, attachment.element);
    },
    [attachment, isDisabled, showMenu],
  );
  useImperativeHandle(
    attachment?.handleRef,
    () => ({open: openAttached, close: () => closeMenu()}),
    [openAttached, closeMenu],
  );

  // The trigger answers context requests. An attached menu around it leaves
  // the requests that start on the trigger to this menu. The claim rides the
  // cursor anchor, which this menu owns inside its trigger. So a replaced
  // trigger element claims at once, and a disabled one never does. A
  // caller's own ref on the trigger runs only for the element. A detached
  // element left in the set is never an event's target again.
  const claimTrigger = useCallback(
    (anchor: HTMLElement | null) => {
      const trigger = attachment == null ? anchor?.parentElement : null;
      if (trigger == null) {
        return;
      }
      if (isDisabled) {
        contextMenuClaims.delete(trigger);
        return;
      }
      contextMenuClaims.add(trigger);
      // Its keys are claimed too, as they bubble. A closed shadow root hides
      // the trigger from an attached menu's walk, and Shift+F10 would reach
      // that menu. An attached menu inside the trigger answers first.
      trigger.addEventListener('keydown', claimEvent);
      return () => trigger.removeEventListener('keydown', claimEvent);
    },
    [attachment, isDisabled],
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
    claimsPress: !isSheetUnavailable,
    onLongPress: useCallback(
      (point: {x: number; y: number}) => {
        if (isSheetUnavailable) {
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
      [isSheetUnavailable, openAtLocalPoint, getAnchorBaseRect],
    ),
  });

  const handleContextMenu = useCallback(
    (e: React.MouseEvent) => {
      // An attached menu inside the trigger answered this request already.
      if (isDisabled || contextMenuClaims.has(e.nativeEvent)) {
        return;
      }
      // The browser takes this press. A long press still pending on the same
      // touch must not open the sheet beside the browser's menu.
      if (isSheetUnavailable) {
        setIsSheetUnavailable(false);
        cancelLongPress();
        return;
      }
      e.preventDefault();
      // An attached menu around the trigger reads this, since a closed
      // shadow root hides the trigger from its walk.
      contextMenuClaims.add(e.nativeEvent);
      const rect = getAnchorBaseRect();
      // A keyboard-initiated contextmenu (Shift+F10 / the Menu key) fires a
      // `contextmenu` event whose coordinates are (0, 0) in several browsers.
      // Detect that and anchor the menu to the trigger's bottom-left instead,
      // so the menu is reachable without a pointer (menus-8).
      const isKeyboardInvoked =
        e.clientX === 0 && e.clientY === 0 && e.detail === 0;
      // Convert the viewport cursor point into the trigger's local space so
      // the anchor lives inside the (scrollable) trigger context.
      const trigger = triggerRef.current?.getBoundingClientRect();
      let localX = 0;
      let localY = rect?.height ?? 0;
      if (rect && isKeyboardInvoked && trigger) {
        localX = trigger.left - rect.left;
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
      isSheetUnavailable,
      cancelLongPress,
      openAtLocalPoint,
      getAnchorBaseRect,
    ],
  );

  // ContextMenu owns invocation and long-press cleanup. Consumer handlers are
  // notified too, but preventing their default does not cancel component-owned
  // behavior that the public API does not promise as cancelable.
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
      // An attached menu inside the trigger owns a hold that starts on it.
      if (!contextMenuClaims.has(event.nativeEvent)) {
        handleLongPressTouchStart(event);
      }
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
      setIsSheetUnavailable(false);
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

  const popoverXstyle = menuWidth
    ? styles.popoverCustomWidth(menuWidth)
    : styles.popover;

  // The drill-in view stack for sub-menus on a phone; the bottom sheet has
  // its own drill-in.
  const {drillIn, isDrilled, wrapContent} = useMenuDrillIn(
    isOpen && !usesBottomSheet,
  );
  const contextValue = useMemo<DropdownMenuContextValue>(
    () => ({closeMenu, menuSize: size, drillIn, menuLabel: label}),
    [closeMenu, size, drillIn, label],
  );

  const resolvedMenuContent = wrapContent(
    itemsProp !== undefined ? renderDropdownItems(items) : menuContent,
  );

  const hasOverflow = useMenuOverflow(
    listRef,
    resolvedMenuContent,
    isOpen && !usesBottomSheet,
  );

  // The press model: the row under a release acts, the highlight follows a
  // held pointer, a mouse released outside dismisses and a finger leaves the
  // menu open.
  const menuPress = useMenuPress({
    menuRef: listRef,
    itemSelector: MENU_ITEM_SELECTOR,
    onDismiss: closeMenu,
    isEnabled: !usesBottomSheet,
  });

  const renderedMenu = (
    <div
      ref={listRef}
      id={menuId}
      // While a sub-menu's view shows in place of the rows, that view is the
      // one menu, so this box stops being a menu around it.
      role={isDrilled ? 'none' : 'menu'}
      data-autofocus={usesBottomSheet ? '' : undefined}
      tabIndex={usesBottomSheet ? 0 : -1}
      aria-label={isDrilled ? undefined : label}
      onKeyDown={listKeyDown}
      onContextMenu={e => e.preventDefault()}
      {...menuPress.menuProps}
      {...mergeProps(
        themeProps('context-menu'),
        stylex.props(
          usesBottomSheet
            ? [
                styles.sheetMenu,
                menuBottomSheetStyles.content,
                styles.sheetMenuInset,
              ]
            : [styles.menu, surfaceEdgeStyles.edgeKeepingFocus],
          !usesBottomSheet &&
            (hasOverflow ? styles.touchPanYPinchZoom : styles.touchPinchZoom),
          xstyle,
        ),
        className,
        style,
      )}>
      <DropdownMenuContext value={contextValue}>
        <DropdownMenuRootOpenContext value={isOpen}>
          {resolvedMenuContent}
        </DropdownMenuRootOpenContext>
      </DropdownMenuContext>
    </div>
  );

  // The root view's heading stands alone; a sub-menu's sits in a row with its
  // back button.
  const sheetViewHeading = (
    <Heading
      ref={setSheetHeadingRef}
      level={3}
      tabIndex={-1}
      xstyle={[
        styles.sheetViewHeading,
        submenuPath.length === 0 && [
          styles.sheetRootHeading,
          menuBottomSheetStyles.headingAlone,
        ],
      ]}>
      {currentTitle}
    </Heading>
  );

  const renderedBottomSheetContent =
    itemsProp !== undefined ? (
      <div
        ref={listRef}
        data-autofocus=""
        tabIndex={0}
        {...mergeProps(
          themeProps('context-menu'),
          stylex.props(
            styles.sheetMenu,
            menuBottomSheetStyles.content,
            styles.sheetMenuInset,
            xstyle,
          ),
          className,
          style,
        )}>
        {submenuPath.length > 0 ? (
          <div {...stylex.props(styles.sheetHeader)}>
            <Button
              label={backLabel}
              variant="ghost"
              size="sm"
              icon={
                <Icon
                  icon="chevronLeft"
                  size="sm"
                  xstyle={menuDirectionMirror.mirror}
                />
              }
              isIconOnly
              onClick={() => {
                setSubmenuPath(path => path.slice(0, -1));
                setSubmenuTitles(titles => titles.slice(0, -1));
              }}
            />
            {sheetViewHeading}
          </div>
        ) : (
          sheetViewHeading
        )}
        <MenuBottomSheetActionList
          items={currentItems}
          onSelect={handleBottomSheetSelect}
          onOpenSubmenu={(item, title) => {
            setSubmenuPath(path => [...path, item]);
            setSubmenuTitles(titles => [...titles, title]);
          }}
        />
      </div>
    ) : (
      renderedMenu
    );

  // An inline trigger (`span`) lets prose own a context menu without
  // breaking its flow.
  const TriggerElement = triggerAs === 'div' ? 'div' : 'span';
  const SheetForContent = usesSheetActionList
    ? MenuBottomSheet
    : MenuBottomSheetWithoutActionList;
  const triggerElementRef = useMergedRefs(ref, triggerRef);
  const cursorAnchorElementRef = useMergedRefs(
    cursorAnchorRef,
    layer.ref,
    claimTrigger,
  );

  const cursorAnchor = (
    <span
      ref={cursorAnchorElementRef}
      aria-hidden="true"
      {...mergeProps(stylex.props(styles.cursorAnchor), {
        style: {
          left: `${positionRef.current.x}px`,
          top: `${positionRef.current.y}px`,
        },
      })}
    />
  );
  const surface = usesBottomSheet ? (
    <SheetForContent
      isOpen={isOpen}
      onOpenChange={updateOpenState}
      onLoadFailure={() => setIsSheetUnavailable(true)}
      label={sheetLabel}>
      {renderedBottomSheetContent}
    </SheetForContent>
  ) : (
    layer.render(<LayerDepthProvider>{renderedMenu}</LayerDepthProvider>, {
      placement: 'below',
      alignment: 'start',
      xstyle: [popoverXstyle, layerAnimations.below],
    })
  );

  // The headless context menu's element is the trigger: the menu adds no
  // wrapper around it.
  return (
    <>
      {attachment != null ? (
        cursorAnchor
      ) : (
        <TriggerElement
          ref={triggerElementRef}
          {...triggerProps}
          onContextMenu={handleTriggerContextMenu}
          onTouchStart={handleTriggerTouchStart}
          onTouchMove={handleTriggerTouchMove}
          onTouchEnd={handleTriggerTouchEnd}
          onTouchCancel={handleTriggerTouchCancel}
          data-testid={testId}
          {...stylex.props(
            styles.trigger,
            !isSheetUnavailable && styles.noCallout,
            ...(triggerXstyle
              ? Array.isArray(triggerXstyle)
                ? triggerXstyle
                : [triggerXstyle]
              : []),
          )}>
          {children}
          {cursorAnchor}
        </TriggerElement>
      )}
      {surface}
    </>
  );
}

ContextMenu.displayName = 'ContextMenu';

/** ContextMenu with its `attachment`, which only this folder passes. */
const ContextMenuRoot: (props: ContextMenuRootProps) => React.JSX.Element =
  ContextMenu;

/**
 * @internal The menu createContextMenu renders for its element, which is the
 * trigger.
 */
export function ContextMenuAttached(props: ContextMenuAttachedProps) {
  return <ContextMenuRoot {...props}>{null}</ContextMenuRoot>;
}
