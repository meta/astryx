// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/AppShell/internal/context.ts
 * @input The shell's mobile state and its mobile navigation drawer state
 * @output AppShellContext and useAppShell(): what MobileNavToggle and MobileNav (B18, which depends on B05) read
 * @position Core's MobileNavToggle "reads open state from AppShell context automatically" and accepts no isOpen or
 *   onOpenChange of its own; this is that context. Outside an AppShell it is null.
 */
import React from 'react';

export interface AppShellContextValue {
  /** The window is narrower than the shell's mobile breakpoint. */
  readonly isMobile: boolean;
  /** A mobile drawer exists: below the breakpoint, with a side nav or a custom `mobileNav`, and not disabled. */
  readonly hasMobileNav: boolean;
  readonly isMobileNavOpen: boolean;
  setMobileNavOpen(isOpen: boolean): void;
}

export const AppShellContext = React.createContext<AppShellContextValue | null>(
  null,
);
AppShellContext.displayName = 'AstryxAppShellContext';

export function useAppShell(): AppShellContextValue | null {
  return React.useContext(AppShellContext);
}
