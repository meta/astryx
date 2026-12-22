// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The one adapter between the library's nav chrome and the platform's chrome views. Chrome speaks
 * the library's props (`ChromeGlassProps`, `ChromeScrollEdgeProps`); this file alone maps them onto the platform's
 * (`GlassViewProps`, `ScrollEdgeProps` in types.ts: the shapes of the platform's `NativeGlassView` and
 * `NativeScrollEdgeView`), so a change in the platform's views lands here:
 *
 *   library (ChromeGlassProps)             platform (GlassViewProps)
 *   isInteractive                          interactive
 *   isMaterialized                         materialized
 *   morph {from, to}                       morphFrom, morphTo
 *   progress: number                       progress
 *   progress: an Animated value            progress, through Animated.createAnimatedComponent(view) (native driver)
 *   appearance 'light' | 'dark'            colorScheme (pinned to the Astryx mode)
 *   variant, tint, cornerRadius, animatesLayout, intensity: the same
 *
 * The library calls the platform's objects directly (no engine set): each hook answers a view only when the provider's
 * `isPlatformEnabled` holds and the view's probe passes; the glass and scroll-edge views also need glass to draw here
 * (`MaterialView.supports('glass')`). Absent, chrome keeps today's MaterialBackdrop (the platform's MaterialView, a leaf
 * behind the content) and a plain View for the scroll edge. Lab code, not a stable API.
 */
import React from 'react';
import {Animated} from 'react-native';
import type {ColorValue, StyleProp, ViewProps, ViewStyle} from 'react-native';
import {
  GlassContainerView,
  isGlassContainerViewAvailable,
} from '../../../platform/src/material/GlassContainerView';
import {
  isNativeGlassViewAvailable,
  NativeGlassView,
} from '../../../platform/src/material/NativeGlassView';
import {
  isNativeScrollEdgeViewAvailable,
  NativeScrollEdgeView,
} from '../../../platform/src/material/NativeScrollEdgeView';
import {MaterialView} from '../../../platform/src/material/MaterialView';
import type {
  GlassContainerViewProps,
  MaterialIntensity,
} from '../../../platform/src/index';
import {isIOSAtLeast} from '../constants';
import {probe, usePlatformEnabled} from './context';
import type {
  GlassShape,
  GlassViewProps,
  ScrollEdgeEffect,
  ScrollEdgeProps,
} from './types';

// ---- The platform's glass and scroll-edge views ----------------------------------------------------------------------

/** The platform's chrome views and their probes (the one place the library reads them). */
export interface NativeChromeViews {
  readonly GlassView: React.ComponentType<GlassViewProps>;
  readonly isNativeGlassViewAvailable: () => boolean;
  readonly ScrollEdgeView: React.ComponentType<ScrollEdgeProps>;
  readonly isNativeScrollEdgeViewAvailable: () => boolean;
}

const CHROME_VIEWS: NativeChromeViews = {
  GlassView: NativeGlassView,
  isNativeGlassViewAvailable,
  ScrollEdgeView: NativeScrollEdgeView as React.ComponentType<ScrollEdgeProps>,
  isNativeScrollEdgeViewAvailable,
};

/** The platform's glass and scroll-edge views and their probes. */
export function nativeChromeViews(): NativeChromeViews {
  return CHROME_VIEWS;
}

/** What chrome hands the glass view (the library's props; the adapter maps them). */
export interface ChromeGlassProps extends ViewProps {
  readonly variant?: 'regular' | 'clear';
  readonly tint?: ColorValue;
  /** The glass responds to presses on its children. */
  readonly isInteractive?: boolean;
  readonly cornerRadius?: number | 'capsule';
  readonly isMaterialized?: boolean;
  readonly animatesLayout?: boolean;
  /** A shape morph: the glass takes the shape between `from` and `to` at `progress` (on the UI thread). */
  readonly morph?: {readonly from: GlassShape; readonly to: GlassShape};
  /** 0…1 through the morph: a number, or an Animated value (the native driver updates the native view). */
  readonly progress?:
    number | Animated.Value | Animated.AnimatedInterpolation<number>;
  /** The blur material below iOS 26. */
  readonly intensity?: MaterialIntensity;
  /** The Astryx mode the glass sits in. */
  readonly appearance?: 'light' | 'dark';
  readonly style?: StyleProp<ViewStyle>;
  readonly children?: React.ReactNode;
}

/** What chrome hands the scroll-edge wrapper. */
export interface ChromeScrollEdgeProps {
  readonly edge: 'top' | 'bottom';
  readonly effect: ScrollEdgeEffect;
  /** The target scroll view's `nativeID` (a chrome scroll source's), else the nearest scroll view beside the bar. */
  readonly scrollViewNativeID?: string;
  readonly style?: StyleProp<ViewStyle>;
  readonly pointerEvents?: 'box-none' | 'none' | 'box-only' | 'auto';
  readonly testID?: string;
  readonly children?: React.ReactNode;
}

/** Library glass props → the platform's glass view props (pure: tested without a renderer). `progress` is passed as is. */
export function platformGlassProps({
  isInteractive,
  isMaterialized,
  appearance,
  morph,
  progress,
  ...rest
}: ChromeGlassProps): GlassViewProps & {
  progress?: ChromeGlassProps['progress'];
} {
  return {
    ...rest,
    ...(isInteractive !== undefined ? {interactive: isInteractive} : null),
    ...(isMaterialized !== undefined ? {materialized: isMaterialized} : null),
    ...(appearance !== undefined ? {colorScheme: appearance} : null),
    ...(morph !== undefined
      ? {morphFrom: morph.from, morphTo: morph.to}
      : null),
    ...(progress !== undefined ? {progress} : null),
  } as GlassViewProps & {progress?: ChromeGlassProps['progress']};
}

/** Two morph shapes with the same frame and corners (either may be absent: both absent are the same). */
export function sameGlassShape(
  a: GlassShape | undefined,
  b: GlassShape | undefined,
): boolean {
  return (
    a === b ||
    (a !== undefined &&
      b !== undefined &&
      a.x === b.x &&
      a.y === b.y &&
      a.width === b.width &&
      a.height === b.height &&
      a.cornerRadius === b.cornerRadius)
  );
}

const adapters = new WeakMap<
  React.ComponentType<GlassViewProps>,
  React.ComponentType<ChromeGlassProps>
>();

/** The platform's glass view behind the library's props (one adapter per view, an Animated wrapper made once). */
function glassAdapter(
  view: React.ComponentType<GlassViewProps>,
): React.ComponentType<ChromeGlassProps> {
  let adapter = adapters.get(view);
  if (adapter !== undefined) {
    return adapter;
  }
  // A native-driver `progress` needs the Animated wrapper of the view: the prop keeps its name on its way to the native
  // view, which the native driver updates directly.
  const Animatable = Animated.createAnimatedComponent(
    view as React.ComponentType<object>,
  ) as unknown as React.ComponentType<GlassViewProps & {progress?: unknown}>;
  // Always the Animated wrapper (it passes a plain number through as is), so a surface whose progress turns from a number
  // to an Animated value keeps its glass and children (no remount).
  // The wrapper keeps the view's native-driver binding across renders only while its props keep their identity (React
  // Native's animated-props memo compares an object prop by identity), so a morph whose shapes did not move hands the
  // view the shapes it already has: chrome builds `morph` afresh each render, and each fresh pair rebuilt the binding.
  function ChromeGlassView(props: ChromeGlassProps): React.JSX.Element {
    const glass = platformGlassProps(props);
    const kept = React.useRef<{
      from: GlassShape | undefined;
      to: GlassShape | undefined;
    }>({from: undefined, to: undefined});
    const from = sameGlassShape(kept.current.from, glass.morphFrom)
      ? kept.current.from
      : glass.morphFrom;
    const to = sameGlassShape(kept.current.to, glass.morphTo)
      ? kept.current.to
      : glass.morphTo;
    React.useLayoutEffect(() => {
      kept.current = {from, to};
    });
    return (
      <Animatable
        {...glass}
        {...(from !== undefined ? {morphFrom: from} : null)}
        {...(to !== undefined ? {morphTo: to} : null)}
      />
    );
  }
  adapter = ChromeGlassView;
  adapters.set(view, adapter);
  return adapter;
}

const edgeAdapters = new WeakMap<
  React.ComponentType<ScrollEdgeProps>,
  React.ComponentType<ChromeScrollEdgeProps>
>();

function scrollEdgeAdapter(
  view: React.ComponentType<ScrollEdgeProps>,
): React.ComponentType<ChromeScrollEdgeProps> {
  let adapter = edgeAdapters.get(view);
  if (adapter !== undefined) {
    return adapter;
  }
  const Edge = view;
  function ChromeScrollEdge(props: ChromeScrollEdgeProps): React.JSX.Element {
    return <Edge {...props} />;
  }
  adapter = ChromeScrollEdge;
  edgeAdapters.set(view, adapter);
  return adapter;
}

/** Whether glass draws here at all (the platform's material view supports the glass variant). */
function isGlassDrawn(): boolean {
  return probe(() => MaterialView.supports('glass'));
}

/** The platform's glass view (behind the library's props) when chrome may put its content inside the glass, else null. */
export function useGlassView(): React.ComponentType<ChromeGlassProps> | null {
  const isPlatformEnabled = usePlatformEnabled();
  const views = nativeChromeViews();
  if (
    !isPlatformEnabled ||
    !probe(views.isNativeGlassViewAvailable) ||
    !isGlassDrawn()
  ) {
    return null;
  }
  return glassAdapter(views.GlassView);
}

/**
 * Whether the system draws scroll-edge effects (iOS 26 and later). The effect is UIKit's own (`UIScrollEdgeEffect`): it
 * does not need the glass material, so it is not gated on glass drawing.
 */
function systemDrawsScrollEdge(): boolean {
  return isIOSAtLeast(26);
}

/**
 * The platform's scroll-edge view (behind the library's props) where it is registered, the platform is on and the system
 * draws the effect (iOS 26+); null elsewhere, where drawn chrome paints its own band. Not gated on glass: a drawn bar
 * where glass does not draw (Reduce Transparency, no material view) still gets UIKit's soft edge.
 */
export function useScrollEdge(): React.ComponentType<ChromeScrollEdgeProps> | null {
  const isPlatformEnabled = usePlatformEnabled();
  const views = nativeChromeViews();
  if (
    !isPlatformEnabled ||
    !probe(views.isNativeScrollEdgeViewAvailable) ||
    !systemDrawsScrollEdge()
  ) {
    return null;
  }
  return scrollEdgeAdapter(views.ScrollEdgeView);
}

/** The platform's glass container (its glass children blend within `spacing`) where it is registered; else null. */
export function useGlassContainer(): React.ComponentType<GlassContainerViewProps> | null {
  const isPlatformEnabled = usePlatformEnabled();
  if (!isPlatformEnabled || !probe(isGlassContainerViewAvailable)) {
    return null;
  }
  return GlassContainerView;
}
