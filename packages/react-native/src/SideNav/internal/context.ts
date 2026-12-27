// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/SideNav/internal/context.ts
 * @input An owner's collapse config (controlled or uncontrolled)
 * @output SideNavContext (the rail's collapsed state and its toggle), NestingContext (an item's depth), FlyoutContext
 *   (a collapsed rail's sub-menu, which a nested item closes after navigating) and useCollapseState
 * @position Provided by SideNav and SideNavItem, read by every SideNav part. Private to the group; never exported.
 */
import React from 'react';

export interface SideNavContextValue {
  /** The nav is collapsed to an icon rail. */
  readonly isCollapsed: boolean;
  /** Requests a collapsed state (reported through onCollapsedChange; uncontrolled state follows it). */
  setCollapsed(next: boolean): void;
  /** The SideNav's `collapsible.buttonLabel`, naming the built-in toggle. */
  readonly buttonLabel: string | undefined;
}

export const SideNavContext = React.createContext<SideNavContextValue | null>(
  null,
);
SideNavContext.displayName = 'AstryxSideNavContext';

export function useSideNavContext(): SideNavContextValue | null {
  return React.useContext(SideNavContext);
}

/** How deep an item is nested (0 at the top of a list); content indents one step per level. */
export const NestingContext = React.createContext(0);
NestingContext.displayName = 'AstryxSideNavNestingContext';

/** Inside a collapsed rail's flyout: rows draw in full, and navigating closes the flyout. */
export const FlyoutContext = React.createContext<{close(): void} | null>(null);
FlyoutContext.displayName = 'AstryxSideNavFlyoutContext';

export interface CollapseConfig {
  readonly defaultIsCollapsed?: boolean;
  readonly isCollapsed?: boolean;
  readonly onCollapsedChange?: (isCollapsed: boolean) => void;
}

/** Controlled when `isCollapsed` is given (every request reported, the owner's value stays the truth), else own state. */
export function useCollapseState(config: CollapseConfig | undefined): {
  isCollapsed: boolean;
  setCollapsed(next: boolean): void;
} {
  const [own, setOwn] = React.useState(config?.defaultIsCollapsed ?? false);
  const controlled = config?.isCollapsed !== undefined;
  const isCollapsed = controlled ? config.isCollapsed === true : own;
  const latest = React.useRef({config, controlled, isCollapsed});
  latest.current = {config, controlled, isCollapsed};
  const setCollapsed = React.useCallback((next: boolean) => {
    if (next === latest.current.isCollapsed) {
      return;
    }
    if (!latest.current.controlled) {
      setOwn(next);
    }
    latest.current.config?.onCollapsedChange?.(next);
  }, []);
  return {isCollapsed, setCollapsed};
}

export const isPresent = (node: React.ReactNode): boolean =>
  node !== undefined &&
  node !== null &&
  node !== false &&
  !(Array.isArray(node) && node.length === 0);
