// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @input none (React context and an id).
 * @output MENU_LAYER_ID_PREFIX, MenuLayerIdContext, useMenuLayerId: the id a menu's surfaces carry as their `nativeID`.
 * @position A menu and the flyout sub-menus it opens carry the same id, and no other surface carries it, so the
 *   Android menu keys (platform ContextMenuKey.kt, MENU_LAYER_ID_PREFIX) tell the menu's own flyout from a toast or
 *   another layer in the same host. SYNC: ContextMenuKey.kt MENU_LAYER_ID_PREFIX.
 */
import React from 'react';

export const MENU_LAYER_ID_PREFIX = 'astryx-menu-layer:';

/** The id of the menu around a sub-menu; undefined outside a menu. */
export const MenuLayerIdContext = React.createContext<string | undefined>(
  undefined,
);

/** The menu's id: the enclosing menu's, or a new one for a menu of its own. */
export function useMenuLayerId(): string {
  const outer = React.useContext(MenuLayerIdContext);
  const own = React.useId();
  return outer ?? `${MENU_LAYER_ID_PREFIX}${own}`;
}
