// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/internal/navHeadingClose.ts
 * @input A nav heading's close callback for the menu it presents
 * @output NavHeadingCloseContext (core NavMenuContext's close injection) and useNavHeadingClose
 * @position Core: the heading that presents a NavHeadingMenu injects the close callback, and NavHeadingMenuItem rows
 *   call it on selection. Written by B18 in src/NavMenu/internal/ and moved here at the wave-5 merge so B17's
 *   SideNavHeading (which cannot import B18) can provide it. Providers: TopNavHeading (B18) and SideNavHeading (B17),
 *   each around its `menu` content. Reader: NavHeadingMenu (B18), which passes it on to its rows. Content other than
 *   NavHeadingMenu rows does not read it, as in core. Never exported from the package root.
 */
import React from 'react';

export interface NavHeadingCloseValue {
  closeMenu(): void;
}

export const NavHeadingCloseContext =
  React.createContext<NavHeadingCloseValue | null>(null);
NavHeadingCloseContext.displayName = 'AstryxNavHeadingCloseContext';

export function useNavHeadingClose(): NavHeadingCloseValue | null {
  return React.useContext(NavHeadingCloseContext);
}
