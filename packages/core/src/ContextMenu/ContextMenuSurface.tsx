// Copyright (c) Meta Platforms, Inc. and affiliates.
'use client';

/**
 * @file ContextMenuSurface.tsx
 * @input ContextMenu's open state, close call, menu content and sheet view
 *   stack; DropdownMenu's item rendering, list focus, typeahead, overflow,
 *   drill-in and menu press model; the shared layer dismissal
 * @output Exports ContextMenuSurface: the menu a ContextMenu shows, as the
 *   cursor popover's content or as the touch sheet's content
 * @position Internal to ContextMenu. ContextMenu loads this module at the
 *   trigger's first intent through lazyContextMenuSurface.ts, so a page whose
 *   context menus never open carries none of it
 *
 * The trigger, its cursor anchor, the layer and the open state stay in
 * ContextMenu.tsx. This module owns everything inside the menu: its rows, its
 * keyboard and pointer handling, and its dismissal while it is open.
 */

import React, {
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
} from 'react';
import type {ReactNode, Ref, RefObject} from 'react';
import * as stylex from '@stylexjs/stylex';
import {Button} from '../Button/Button';
import {Heading} from '../Heading/Heading';
import {Icon} from '../Icon/Icon';
import {LayerDepthProvider} from '../Layer/LayerDepthContext';
import {useLayerDismissal} from '../Layer/useLayerDismissal';
import {currentGesture} from '../Layer/gestureCounter';
import {noteOutsideDismissal} from '../Layer/outsidePress';
import {MenuBottomSheetActionList} from '../DropdownMenu/lazyMenuBottomSheet';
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
import type {StyleXStyles} from '../theme/types';
import {themeProps} from '../utils/themeProps';
import type {
  DropdownMenuOption,
  DropdownMenuItemData,
} from '../DropdownMenu/DropdownMenu';

const styles = stylex.create({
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

/** What ContextMenu calls on its loaded menu. */
export interface ContextMenuSurfaceHandle {
  /** Focuses the menu's first row. */
  focusFirst: () => void;
}

export interface ContextMenuSurfaceProps {
  /** Whether the menu is open. */
  isOpen: boolean;
  /** Whether the menu shows as the touch sheet's content. */
  isInBottomSheet: boolean;
  /** Closes the menu by its presentation's own path. */
  closeMenu: () => void;
  /** The menu's id. */
  menuId: string;
  /** The menu's accessible name. */
  label: string;
  /** The back button's label in the sheet's sub-menu view. */
  backLabel: string;
  /** The size of the menu's rows. */
  size: 'sm' | 'md' | 'lg';
  /** The data-driven entries, or undefined for caller content. */
  items: DropdownMenuOption[] | undefined;
  /** The caller's menu content (compound mode). */
  menuContent: ReactNode;
  /** The sheet's sub-menu path, from the root. */
  submenuPath: DropdownMenuItemData[];
  /** Opens a sub-menu level in the sheet, with the text that names it. */
  onOpenSubmenu: (
    item: DropdownMenuItemData,
    title: string | undefined,
  ) => void;
  /** Goes back one sub-menu level in the sheet. */
  onCloseSubmenu: () => void;
  /**
   * The gesture of the finger press that opened the menu (`Layer/
   * gestureCounter`), null when a mouse or the keyboard opened it.
   */
  openingGestureRef: RefObject<number | null>;
  /** Receives the menu's focus call: ContextMenu focuses the first row as the menu shows. */
  handle: Ref<ContextMenuSurfaceHandle>;
  xstyle?: StyleXStyles;
  className?: string;
  style?: React.CSSProperties;
}

export function ContextMenuSurface({
  isOpen,
  isInBottomSheet: usesBottomSheet,
  closeMenu,
  menuId,
  label,
  backLabel,
  size,
  items: itemsProp,
  menuContent,
  submenuPath,
  onOpenSubmenu,
  onCloseSubmenu,
  openingGestureRef,
  handle,
  xstyle,
  className,
  style,
}: ContextMenuSurfaceProps) {
  const items = itemsProp ?? [];
  const currentSubmenu = submenuPath.at(-1);
  const currentItems = currentSubmenu?.items ?? items;
  const currentTitle = currentSubmenu?.label ?? label;

  const handleBottomSheetSelect = useCallback(
    (item: DropdownMenuItemData, event: React.MouseEvent) => {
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
  useImperativeHandle(handle, () => ({focusFirst}), [focusFirst]);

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
  }, [isOpen, closeMenu, listRef, usesBottomSheet, openingGestureRef]);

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

  if (!usesBottomSheet) {
    // Layers opened from the menu rank above it: this hook's own dismissal
    // reads the depth outside the provider.
    return <LayerDepthProvider>{renderedMenu}</LayerDepthProvider>;
  }
  if (itemsProp === undefined) {
    return renderedMenu;
  }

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

  return (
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
            onClick={onCloseSubmenu}
          />
          {sheetViewHeading}
        </div>
      ) : (
        sheetViewHeading
      )}
      <MenuBottomSheetActionList
        items={currentItems}
        onSelect={handleBottomSheetSelect}
        onOpenSubmenu={onOpenSubmenu}
      />
    </div>
  );
}
