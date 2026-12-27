// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Appearance across the bridge (README, "Appearance across the bridge"): the values native containers need to draw
 * in the app's look — the colour scheme, the theme's name (a native side may ship per-theme tables), the accent and
 * the element corner radius. `PlatformAppearanceProvider` is rendered by the library's `AstryxProvider` from the theme;
 * an app using this package without the library renders it itself, or leaves it out: with no provider a container is
 * told nothing and keeps its legacy per-prop colours.
 */
import React from 'react';
import {processColor} from 'react-native';
import type {ColorValue, ProcessedColorValue} from 'react-native';

/** The app's colour mode as a container is told it: `light`, `dark`, or `system` (the container follows the OS). */
export type ColorScheme = 'light' | 'dark' | 'system';

export interface PlatformAppearance {
  /**
   * `light` or `dark`; `system` lets the container follow the OS; omitted, the container is told nothing and keeps its
   * legacy per-prop colours. (On the wire `system` and "told nothing" are both '': the container's own default.)
   * The empty string is accepted until 0.8.0 as the older spelling of "told nothing".
   */
  readonly colorScheme?: ColorScheme | '';
  /** The theme's name, for native sides that carry per-theme values ('' for none). */
  readonly themeName: string;
  readonly accent?: ColorValue;
  /** The element corner radius in points (0: the container's own default). */
  readonly radius: number;
}

export const DEFAULT_PLATFORM_APPEARANCE: PlatformAppearance = Object.freeze({
  themeName: '',
  radius: 0,
});

/** The wire value of a colour scheme: `light`/`dark` as is; `system`, '' and nothing → '' (the container's own default). */
export function toWireColorScheme(
  scheme: ColorScheme | '' | 'unspecified' | string | undefined,
): string {
  return scheme === 'light' || scheme === 'dark' ? scheme : '';
}

const AppearanceContext = React.createContext<PlatformAppearance>(
  DEFAULT_PLATFORM_APPEARANCE,
);

export interface PlatformAppearanceProviderProps {
  readonly value: PlatformAppearance;
  readonly children?: React.ReactNode;
}

export function PlatformAppearanceProvider({
  value,
  children,
}: PlatformAppearanceProviderProps): React.JSX.Element {
  return (
    <AppearanceContext.Provider value={value}>
      {children}
    </AppearanceContext.Provider>
  );
}

/** The appearance the nearest provider set (the default: told nothing). */
export function usePlatformAppearance(): PlatformAppearance {
  return React.useContext(AppearanceContext);
}

/** What a native container receives: the same values with the accent processed for the bridge. */
export interface NativeAppearance {
  readonly colorScheme: string;
  readonly themeName: string;
  /** The accent, processed for the bridge (a colour inside an object prop is not processed by the view config). */
  readonly accent?: ColorValue;
  readonly radius: number;
}

function bridgeColor(color: ColorValue | undefined): ColorValue | undefined {
  if (color === undefined) {
    return undefined;
  }
  const processed: ProcessedColorValue | null | undefined = processColor(color);
  return processed === null || processed === undefined
    ? undefined
    : (processed as unknown as ColorValue);
}

/** The appearance object a native container's `appearance` prop takes (the provider's values, the accent processed for the bridge); `colorScheme`/`accent` override the provider's. */
export function useNativeAppearance(
  colorScheme?: string,
  accent?: ColorValue,
): NativeAppearance {
  const provided = usePlatformAppearance();
  const scheme = toWireColorScheme(
    colorScheme === undefined ? provided.colorScheme : colorScheme,
  );
  const color = accent ?? provided.accent;
  const radius = provided.radius;
  const themeName = provided.themeName;
  return React.useMemo(() => {
    const bridged = bridgeColor(color);
    return {
      colorScheme: scheme,
      themeName,
      radius,
      ...(bridged !== undefined ? {accent: bridged} : null),
    };
  }, [scheme, themeName, color, radius]);
}
