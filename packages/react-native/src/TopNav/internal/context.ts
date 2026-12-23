// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/TopNav/internal/context.ts
 * @input The TopNav bar's view; where navigation parts are drawn (the bar or MobileNav's drawer)
 * @output TopNavBarContext (the bar a full-width mega panel anchors to) and NavRenderModeContext (core's "render mode
 *   context": `bar` by default, `drawer` inside MobileNav, with the drawer's close)
 * @position Private to B18: TopNav provides the bar, MobileNav (src/MobileNav, same batch) provides the drawer mode,
 *   TopNavMegaMenu and TopNavMegaMenuItem read both. No other batch reads or provides them. Never exported.
 */
import React from 'react';
import type {HostInstance} from 'react-native';

export interface TopNavBarValue {
  /** The bar's own view, measured in the window when a mega panel opens in a layer. */
  readonly barRef: React.RefObject<HostInstance | null>;
}

export const TopNavBarContext = React.createContext<TopNavBarValue | null>(
  null,
);
TopNavBarContext.displayName = 'AstryxTopNavBarContext';

export interface NavRenderMode {
  readonly mode: 'bar' | 'drawer';
  /** Closes the drawer the part sits in (a destination chosen in MobileNav closes it). */
  readonly closeNav?: () => void;
}

export const NavRenderModeContext = React.createContext<NavRenderMode>({
  mode: 'bar',
});
NavRenderModeContext.displayName = 'AstryxNavRenderModeContext';

export function useNavRenderMode(): NavRenderMode {
  return React.useContext(NavRenderModeContext);
}

/** What a TopNavMegaMenuItem reads from its mega menu: how it is laid out and how a choice closes it. */
export interface MegaMenuValue {
  /** `grid`: two columns in a panel as wide as the bar; `list`: one column (the compact bottom sheet, or a panel with no
   *  bar to span); `drawer`: the inline section in MobileNav. */
  readonly layout: 'grid' | 'list' | 'drawer';
  close(): void;
}

export const MegaMenuContext = React.createContext<MegaMenuValue | null>(null);
MegaMenuContext.displayName = 'AstryxTopNavMegaMenuContext';

export function useMegaMenu(): MegaMenuValue | null {
  return React.useContext(MegaMenuContext);
}
