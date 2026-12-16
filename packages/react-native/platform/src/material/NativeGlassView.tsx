// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * `NativeGlassView`: a glass surface with its content inside the glass (`ios/material/AstryxGlassView.mm`). On iOS 26+
 * the children mount into the glass effect view's contentView, so an interactive glass (`interactive`) responds to
 * presses on the Pressables inside it; the glass can materialize (`materialized`), spring to a new layout
 * (`animatesLayout`, a real morph beside its neighbours inside a `GlassContainerView`) and take a shape between
 * `morphFrom` and `morphTo` at `progress` on the UI thread. Below iOS 26 it is a blur material (`intensity`) with a
 * hairline edge behind the children. Android: a plain view around the children (the library paints the tonal fill).
 * Where the native view is absent (Jest, web, an older binary) the children render in a plain `View`, so content never
 * disappears with the glass.
 *
 * `progress` takes a native-driver `Animated` value: `Animated.createAnimatedComponent(NativeGlassView)` and pass
 * `progress={value}` (the prop keeps its name on the way to the native view, which the native driver updates directly).
 *
 * Touches: a child gets its touch (and the interactive glass responds); the glass's own shape is a touch target under
 * `pointerEvents` auto and passes touches through under `box-none`; outside the shape touches pass through. Put
 * Pressables inside the glass, not around it, for the glass to respond.
 * Reduce Transparency: UIKit draws the glass opaque; the library paints its opaque surface instead of rendering glass.
 */
import React from 'react';
import {Platform, View} from 'react-native';
import type {ColorValue, ViewProps} from 'react-native';
import type {AccessibilityProps} from '../accessibility';
import {useNativeAppearance, type ColorScheme} from '../appearance';
import {AstryxPlatform} from '../platform';
import {handles} from '../nativeHandles';
import type {MaterialIntensity} from './MaterialView';

export const GLASS_VIEW_NAME = 'AstryxGlassView';

/** A glass shape in the view's own points; `cornerRadius` 'capsule' (or negative) is half the rect's short side. */
export interface NativeGlassShape {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  readonly cornerRadius?: number | 'capsule';
}

/** Every View prop (layout, the accessibility props of `AccessibilityProps`, `ref`) reaches the rendered view in both renders. */
export interface NativeGlassViewProps extends AccessibilityProps, ViewProps {
  /** `regular` (default) or `clear` glass. */
  readonly variant?: 'regular' | 'clear';
  /** A tint over the glass (its tint colour). */
  readonly tint?: ColorValue;
  /** The glass responds to presses on its children (iOS 26). Default false. */
  readonly interactive?: boolean;
  /** Corner radius in points (continuous corners, at most half the short side), or 'capsule'. Default 0. */
  readonly cornerRadius?: number | 'capsule';
  /** False removes the glass; a change animates it in or out (UIKit's materialize). The children stay. Default true. */
  readonly materialized?: boolean;
  /** A commit that moves the glass (its frame or a wrapper's) springs it from where it was (a morph in a container). Default false. */
  readonly animatesLayout?: boolean;
  /** The glass's shape at `progress` 0 (with `morphTo`; both or neither). */
  readonly morphFrom?: NativeGlassShape;
  /** The glass's shape at `progress` 1. */
  readonly morphTo?: NativeGlassShape;
  /** 0…1 between `morphFrom` and `morphTo`; a native-driver Animated value may drive it. Default 0. */
  readonly progress?: number;
  /** The blur material below iOS 26. Default 'regular'. */
  readonly intensity?: MaterialIntensity;
  /** The colour mode the material draws in: 'light' / 'dark' pin it, 'system' follows the OS. Default: the `PlatformAppearanceProvider`'s scheme, else 'system'. */
  readonly colorScheme?: ColorScheme;
  readonly ref?: React.Ref<React.ComponentRef<typeof View>>;
  readonly children?: React.ReactNode;
}

/** Whether this binary registers the glass view (iOS draws glass; Android registers a plain view). */
export function isNativeGlassViewAvailable(): boolean {
  return (
    handles().GlassView !== null && AstryxPlatform.isRegistered(GLASS_VIEW_NAME)
  );
}

/**
 * Whether real Liquid Glass draws here: iOS 26+ with the glass view registered (`@callstack/liquid-glass`'s
 * `isLiquidGlassSupported`). Below iOS 26 a NativeGlassView draws a blur material; on Android a plain view.
 */
export function isLiquidGlassAvailable(): boolean {
  if (Platform.OS !== 'ios' || !isNativeGlassViewAvailable()) {
    return false;
  }
  return Number.parseInt(String(Platform.Version), 10) >= 26;
}

/** A shape as the native view takes it: a capsule is a negative radius. */
function nativeShape(shape: NativeGlassShape): {
  x: number;
  y: number;
  width: number;
  height: number;
  cornerRadius: number;
} {
  const radius =
    shape.cornerRadius === 'capsule' ? -1 : (shape.cornerRadius ?? 0);
  return {
    x: shape.x,
    y: shape.y,
    width: shape.width,
    height: shape.height,
    cornerRadius: radius,
  };
}

export function NativeGlassView({
  variant,
  tint,
  interactive,
  cornerRadius,
  materialized,
  animatesLayout,
  morphFrom,
  morphTo,
  progress,
  intensity,
  colorScheme,
  children,
  ...rest
}: NativeGlassViewProps): React.JSX.Element {
  const Host = handles().GlassView;
  // `colorScheme`, else the provider's scheme, as the wire carries it ('' is `system`: the view follows the trait collection).
  const wire = useNativeAppearance(colorScheme).colorScheme;
  if (Host === null || !isNativeGlassViewAvailable()) {
    // The absent-view contract (src/result.ts): the children in a plain View with the same layout props, never dropped.
    return (
      <View
        {...rest}
        {...(cornerRadius !== undefined
          ? {
              style: [
                rest.style,
                {
                  borderRadius:
                    cornerRadius === 'capsule' ? 9999 : cornerRadius,
                },
              ],
            }
          : null)}>
        {children}
      </View>
    );
  }
  const hasMorph = morphFrom !== undefined && morphTo !== undefined;
  return (
    <Host
      {...rest}
      {...(variant !== undefined ? {variant} : null)}
      {...(tint !== undefined ? {glassTint: tint} : null)}
      {...(interactive !== undefined ? {interactive} : null)}
      {...(cornerRadius === 'capsule'
        ? {shape: 'capsule' as const}
        : cornerRadius !== undefined
          ? {cornerRadius}
          : null)}
      {...(materialized !== undefined ? {materialized} : null)}
      {...(animatesLayout !== undefined ? {animatesLayout} : null)}
      {...(hasMorph
        ? {morphFrom: nativeShape(morphFrom), morphTo: nativeShape(morphTo)}
        : null)}
      {...(progress !== undefined ? {progress} : null)}
      {...(intensity !== undefined ? {intensity} : null)}
      colorScheme={wire === 'light' || wire === 'dark' ? wire : 'unspecified'}>
      {children}
    </Host>
  );
}
