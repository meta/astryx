// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/DropdownMenu/internal/state.ts
 * @input An owner's controlled open flag and onOpenChange, and its presentation policy
 * @output `useMenuOpenState` (controlled or uncontrolled open state; every request reported through onOpenChange)
 *   and `useSurfaceKind` (the surface chosen as the menu opens and kept until it closes)
 * @position Shared by DropdownMenu, MoreMenu and ContextMenu. Not exported.
 */
import React from 'react';
import {useWindowDimensions} from 'react-native';
import {POPOVER_COMPACT} from '../../Popover/Popover.styles';

export interface MenuOpenState {
  /** The value in force (controlled value, else the menu's own). */
  wanted: boolean;
  setOpen: (next: boolean) => void;
  close: () => void;
  toggle: () => void;
}

export function useMenuOpenState(
  isOpen: boolean | undefined,
  onOpenChange: ((isOpen: boolean) => void) | undefined,
): MenuOpenState {
  const [own, setOwn] = React.useState(false);
  const wanted = isOpen ?? own;
  const openRef = React.useRef(wanted);
  openRef.current = wanted;
  const latest = React.useRef({onOpenChange, controlled: isOpen !== undefined});
  latest.current = {onOpenChange, controlled: isOpen !== undefined};
  const setOpen = React.useCallback((next: boolean) => {
    if (next === openRef.current) {
      return;
    }
    // Controlled: report every request; the owner's value stays the truth until it re-renders.
    if (!latest.current.controlled) {
      openRef.current = next;
      setOwn(next);
    }
    latest.current.onOpenChange?.(next);
  }, []);
  const close = React.useCallback(() => setOpen(false), [setOpen]);
  const toggle = React.useCallback(() => setOpen(!openRef.current), [setOpen]);
  return {wanted, setOpen, close, toggle};
}

/** 'auto' and 'native' draw as 'popover' when the system menu does not take the menu. */
export type MenuPresentation =
  'auto' | 'native' | 'popover' | 'bottom-sheet' | 'adaptive';

/**
 * 'bottom-sheet' always uses the sheet; 'adaptive' uses it on a compact screen (narrower than 768 dp or shorter than
 * 500 dp: core's md width point and height rule; every React Native touch screen counts as a coarse pointer), and the
 * anchored surface otherwise. Chosen as the menu opens and kept until it closes (core Popover/DropdownMenu).
 */
export function useSurfaceKind(
  open: boolean,
  presentation: MenuPresentation,
): 'popover' | 'sheet' {
  const next = useNextSurfaceKind(presentation);
  const kind = React.useRef<'popover' | 'sheet'>('popover');
  const wasOpen = React.useRef(false);
  if (open && !wasOpen.current) {
    kind.current = next;
  }
  wasOpen.current = open;
  return kind.current;
}

/** The drawn surface the next open shows at the current window size (useSurfaceKind keeps it for the open's life). */
export function useNextSurfaceKind(
  presentation: MenuPresentation,
): 'popover' | 'sheet' {
  const window = useWindowDimensions();
  const compact =
    window.width < POPOVER_COMPACT.width ||
    window.height < POPOVER_COMPACT.height;
  return presentation === 'bottom-sheet' ||
    (presentation === 'adaptive' && compact)
    ? 'sheet'
    : 'popover';
}

/** True when the menu opened after mount (core: mounting open moves no focus; a later open focuses the first row). */
export function useOpenedAfterMount(open: boolean): boolean {
  const mountedOpen = React.useRef(open);
  if (!open) {
    mountedOpen.current = false;
  }
  return open && !mountedOpen.current;
}
