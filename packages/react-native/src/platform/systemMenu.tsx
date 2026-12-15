// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * System menu seam: the hook point by which a native host presents an Astryx menu as the platform's own menu (iOS
 * `UIMenu` on a pull-down button, or a context-menu interaction) instead of the library's drawn menu.
 *
 * The library stays dependency-free (all Astryx-owned native code lives in the platform package, behind provider seams
 * in the pure-JS core; docs/research/native-overlays-2026-11-05.md §5.3 and §7.1). DropdownMenu, MoreMenu, ContextMenu
 * and the iOS Selector (`menuStyle`) describe their rows as data (`SystemMenuDescription`, built by
 * src/DropdownMenu/internal/describeMenu.ts) and, when a host is provided through `SystemMenuProvider`, render their
 * trigger inside the host's component instead of opening the drawn surface. Without a host — Android, web, Jest, a host app without the native code
 * Go, an app without the platform package — every menu keeps its drawn surface. React content never goes inside a
 * system menu: a menu with `endContent`, a React `header`/`footer` or `menuContent`, a wrapped or unknown row component,
 * or a second submenu level keeps its drawn surface. Any implementation of `SystemMenuHost` may be provided (the
 * platform package's, or a third-party library's adapter).
 *
 * Responder- and render-model facts only; what a host draws on a device is the host's evidence.
 */
import React from 'react';
import type {SystemMenuProps, SystemMenuHost} from '../../platform/src/index';

export const SystemMenuContext = React.createContext<SystemMenuHost | null>(
  null,
);
SystemMenuContext.displayName = 'AstryxSystemMenuContext';

/**
 * The system menu component for this subtree (public at the root): the `component` of the host the app root installed
 * (`AstryxAppRoot`'s `nativeHosts.systemMenuHost`, or a test's) when its `isAvailable()` is true, else `null` (Android,
 * web, Jest, a build without the native view, `nativeHosts={{systemMenuHost: null}}`), and every menu keeps its drawn
 * surface. A custom trigger renders as its children with `SystemMenuProps` (`menu`, `trigger: 'tap'`, `onSelect`,
 * `onUnavailable`, a `ref` for the `SystemMenuHandle`); on `null` or `onUnavailable` it opens the same choices in a
 * drawn surface (a `BottomSheet` of `Item`s on a phone).
 */
export function useSystemMenuHost(): React.ComponentType<SystemMenuProps> | null {
  const host = React.useContext(SystemMenuContext);
  return React.useMemo(
    () => (host && host.isAvailable() ? host.component : null),
    [host],
  );
}

/** Provides a system menu host (the platform package's `nativeSystemMenu`, or another) to its subtree; `null` turns it off. */
export function SystemMenuProvider({
  host,
  children,
}: {
  host: SystemMenuHost | null;
  children?: React.ReactNode;
}): React.JSX.Element {
  return (
    <SystemMenuContext.Provider value={host}>
      {children}
    </SystemMenuContext.Provider>
  );
}

// The platform layer's declarations: the names stay exported here for one build.
export type {
  SystemMenuAction,
  SystemMenuGroup,
  SystemMenuLoading,
  SystemMenuElement,
  SystemMenuDescription,
  SystemMenuHandle,
  SystemMenuProps,
  SystemMenuHost,
} from '../../platform/src/index';
