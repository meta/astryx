// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * `MaterialView`: a system material behind content — Liquid Glass (`glass`, `glassClear`, iOS 26) or a blur
 * (`blur`, UIVisualEffectView), at an intensity, in a colour mode (`light`, `dark`, or `system`: the material follows
 * the trait collection), optionally tinted and interactive (`ios/material/AstryxMaterialView.mm`). The library's
 * `MaterialSurface` composes it behind a surface's content and falls back to a translucent token fill; this view is the
 * raw material for direct use. Every styling prop has a default (principle 8: `<MaterialView style={…} />` is the hello
 * world): `variant` glass, `intensity` regular, `colorScheme` the `PlatformAppearanceProvider`'s scheme, else `system`.
 *
 * iOS only: Android paints the translucent fill (`isMaterialViewAvailable()` is false there; the view then renders its
 * children in a plain `View`). Engine: simulated as a frosted fill. @platform ios
 */
import React from 'react';
import {Platform, useColorScheme, View} from 'react-native';
import type {ColorValue, ViewProps} from 'react-native';
import {useNativeAppearance, type ColorScheme} from '../appearance';
import {AstryxPlatform} from '../platform';
import {handles} from '../nativeHandles';

export const MATERIAL_VIEW_NAME = 'AstryxMaterialView';

export type MaterialVariant = 'glass' | 'glassClear' | 'blur';
export type MaterialIntensity =
  'ultraThin' | 'thin' | 'regular' | 'thick' | 'chrome';

export interface MaterialViewProps extends ViewProps {
  /** Default `glass`. */
  readonly variant?: MaterialVariant;
  /** Default `regular`. */
  readonly intensity?: MaterialIntensity;
  /**
   * The material's colour mode: `light` or `dark` pins it; `system` lets it follow the OS (the trait collection).
   * Default: the `PlatformAppearanceProvider`'s scheme, else `system`. A binary before the view's revision 2 pins the
   * mode JavaScript reads from the OS instead of following it natively.
   */
  readonly colorScheme?: ColorScheme;
  /** @deprecated Use `colorScheme`. Removed in 0.2.0. */
  readonly appearance?: 'light' | 'dark';
  /** A tint over the material (glass takes it as its tint colour). */
  readonly tint?: ColorValue;
  /** Glass that reacts to touch (iOS 26). */
  readonly interactive?: boolean;
  readonly cornerRadius?: number;
  readonly children?: React.ReactNode;
}

/** Whether the material view is linked here (iOS with the pod). */
export function isMaterialViewAvailable(): boolean {
  return (
    Platform.OS === 'ios' && AstryxPlatform.isRegistered(MATERIAL_VIEW_NAME)
  );
}

/** Whether `variant` draws here: every variant where the view is linked (below iOS 26 the view draws glass as a blur). */
function supportsVariant(_variant: MaterialVariant): boolean {
  return isMaterialViewAvailable();
}

/** @deprecated Use `MaterialView.supports(variant)`. Removed in 0.2.0. */
export const supportsMaterialVariant: (variant: MaterialVariant) => boolean =
  supportsVariant;

/**
 * The material behind `children`. Where the view is absent (Android, the web, Jest, an app without the pod) the children
 * render in a plain `View` with the same layout props — never dropped (the absent-view contract, src/result.ts); the
 * caller paints its own translucent fill there (`isMaterialViewAvailable()` says which).
 */
export function MaterialView({
  tint,
  variant = 'glass',
  intensity = 'regular',
  colorScheme,
  appearance: deprecatedAppearance,
  interactive,
  cornerRadius,
  children,
  ...rest
}: MaterialViewProps): React.JSX.Element {
  const Host = handles().MaterialView;
  // `colorScheme` (else the deprecated `appearance`, else the provider's scheme) as the wire carries it: '' is `system`.
  const wire = useNativeAppearance(
    colorScheme ?? deprecatedAppearance,
  ).colorScheme;
  // What an older binary (revision 1) reads: it can only pin a mode, so `system` pins the mode the OS reports now.
  const osScheme = useColorScheme();
  if (Host === null || !isMaterialViewAvailable()) {
    return (
      <View
        {...rest}
        {...(cornerRadius !== undefined
          ? {style: [rest.style, {borderRadius: cornerRadius}]}
          : null)}>
        {children}
      </View>
    );
  }
  const pinned: 'light' | 'dark' =
    wire === 'light' || wire === 'dark'
      ? wire
      : osScheme === 'dark'
        ? 'dark'
        : 'light';
  return (
    <Host
      {...rest}
      variant={variant}
      intensity={intensity}
      colorScheme={wire === 'light' || wire === 'dark' ? wire : 'unspecified'}
      appearance={pinned}
      {...(interactive !== undefined ? {interactive} : null)}
      {...(cornerRadius !== undefined ? {cornerRadius} : null)}
      {...(tint !== undefined ? {glassTint: tint} : null)}>
      {children}
    </Host>
  );
}

/** `MaterialView.supports(variant)`: whether `variant` draws here (every variant where the view is linked; principle 3's `supports(feature)` on the view itself). */
MaterialView.supports = supportsVariant;
