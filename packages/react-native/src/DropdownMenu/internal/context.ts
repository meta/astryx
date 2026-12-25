// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/DropdownMenu/internal/context.ts
 * @input None
 * @output The contexts menu rows read: MenuContext (the open menu's surface, row density, close, drill-in views,
 *   first-row focus) and RadioGroupContext (a DropdownMenuRadioGroup's value)
 * @position Private to the menu family (DropdownMenu, ContextMenu, MoreMenu and later B17/B18 menus). Provided by
 *   MenuViews (src/DropdownMenu/internal/MenuViews.tsx); never exported from the package.
 */
import React from 'react';
import type {HostInstance} from 'react-native';
import type {MenuRowDensity} from '../DropdownMenuItem.styles';

/** A drilled-in sub-menu view as its DropdownMenuSubMenu publishes it. */
export interface MenuViewEntry {
  readonly title: string;
  readonly content: React.ReactNode;
  readonly header?: React.ReactNode;
  readonly footer?: React.ReactNode;
}

export interface MenuContextValue {
  /** Where the rows are drawn: an anchored surface, a bottom sheet, or an in-flow preview (doc site). */
  readonly surface: 'popover' | 'sheet' | 'preview';
  readonly density: MenuRowDensity;
  /** NavHeadingMenu's list keeps core's look on every platform (its rows are navigation, not a system menu). */
  readonly list?: 'menu' | 'nav';
  /** Whether a sub-menu flyout can be drawn (an anchored surface inside a LayerProvider). */
  readonly canFlyOut: boolean;
  /** Closes the whole menu (a row's hasCloseOnSelect). */
  close(): void;
  /** Marks a touch as inside the menu, so light dismiss ignores it (flyouts call it). */
  markInside(): void;
  /** Drill-in views: open one (pushed on top), close one (and the views above it), read whether one is open. */
  openView(key: string): void;
  closeView(key: string): void;
  isViewOpen(key: string): boolean;
  /** A sub-menu publishes its current rows while it may be shown. */
  publishView(key: string, entry: MenuViewEntry): void;
  /** The first enabled row of the root view claims initial screen-reader focus. */
  claimFirst(node: HostInstance | null): void;
}

export const MenuContext = React.createContext<MenuContextValue | null>(null);
MenuContext.displayName = 'AstryxMenuContext';

export function useMenuContext(): MenuContextValue | null {
  return React.useContext(MenuContext);
}

/** Whether the rows below sit in the view a user sees (drilled-out views stay mounted but hidden). */
export const MenuLevelContext = React.createContext<{
  readonly level: number;
  readonly isActive: boolean;
  readonly reservesCheck?: boolean;
}>({level: 0, isActive: true});

/**
 * How the rows below are laid out: `list` (one per line) or `row` — a DropdownMenuGroup `layout="row"` (library
 * addition), whose items draw as icon-only cells side by side.
 */
export const MenuGroupLayoutContext = React.createContext<'list' | 'row'>(
  'list',
);
MenuGroupLayoutContext.displayName = 'AstryxMenuGroupLayoutContext';

export interface RadioGroupValue {
  readonly value: string;
  readonly onChange: (value: string) => void;
  readonly hasCloseOnSelect: boolean;
}

export const RadioGroupContext = React.createContext<RadioGroupValue | null>(
  null,
);
RadioGroupContext.displayName = 'AstryxMenuRadioGroupContext';

/**
 * Inside an anchored menu's rows scroll view: each row reports its laid-out frame under a stable id (y in its parent,
 * height; `null` when it unmounts), so the scroll view can end its first view part-way through a row when the rows
 * overflow (MenuViews `snapRowsCap`). Keyed by row, so a row that moves replaces its frame and a removed row drops out.
 */
export type MenuRowFrameReport = (
  id: number,
  frame: {readonly y: number; readonly height: number} | null,
) => void;
export const MenuRowLayoutContext =
  React.createContext<MenuRowFrameReport | null>(null);
MenuRowLayoutContext.displayName = 'AstryxMenuRowLayoutContext';
