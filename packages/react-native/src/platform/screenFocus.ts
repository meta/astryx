// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Whether the enclosing screen is focused, as a library-level fact: the router (src/navigation) provides it around
 * each screen's content, so a component that must act only on the focused screen — a keyboard accessory, since a
 * covered stack screen stays rendered — reads it without a navigation dependency. Outside a navigator nothing
 * provides it and the surface counts as focused.
 */
import React, {createContext, useContext} from 'react';

const ScreenFocusContext = createContext<boolean | null>(null);
ScreenFocusContext.displayName = 'AstryxScreenFocusContext';

export interface ScreenFocusProviderProps {
  readonly isFocused: boolean;
  readonly children: React.ReactNode;
}

/** The router's bridge: the enclosing screen's focus, re-provided on every change. */
export function ScreenFocusProvider({
  isFocused,
  children,
}: ScreenFocusProviderProps): React.JSX.Element {
  return React.createElement(
    ScreenFocusContext.Provider,
    {value: isFocused},
    children,
  );
}

/** Whether the enclosing screen is focused (true outside any navigator). */
export function useIsScreenFocused(): boolean {
  return useContext(ScreenFocusContext) ?? true;
}
