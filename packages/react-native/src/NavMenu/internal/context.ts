// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/NavMenu/internal/context.ts
 * @input NavHeadingMenu's size and resolved close
 * @output NavHeadingMenuContext (what NavHeadingMenuItem reads: size and close)
 * @position B18-only. The heading's close injection (NavHeadingCloseContext) moved to src/internal/navHeadingClose at
 *   the wave-5 merge so B17's SideNavHeading can provide it. Never exported.
 */
import React from 'react';

export type NavHeadingMenuSize = 'sm' | 'md' | 'lg';

export interface NavHeadingMenuValue {
  readonly size: NavHeadingMenuSize;
  closeMenu(): void;
}

export const NavHeadingMenuContext =
  React.createContext<NavHeadingMenuValue | null>(null);
NavHeadingMenuContext.displayName = 'AstryxNavHeadingMenuContext';

export function useNavHeadingMenu(): NavHeadingMenuValue | null {
  return React.useContext(NavHeadingMenuContext);
}
