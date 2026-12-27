// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * `NativeScrollEdgeView`: the iOS 26 scroll-edge effect for a bar the app draws itself. Wrap the drawn header, tab bar or
 * toolbar that floats over a scroll view's edge: its children render as usual, and on iOS 26+ the scroll view's edge
 * effect for `edge` takes `effect` (automatic, soft, hard or hidden) and follows the bar's own elements, as it does
 * under a system bar (ios/material/AstryxScrollEdgeView.mm: `UIScrollEdgeEffect` and
 * `UIScrollEdgeElementContainerInteraction`).
 *
 * Name the scroll view with `scrollViewNativeID` (pass the same string as the ScrollView's, FlatList's or SectionList's
 * `nativeID`); without it the nearest vertical scroll view beside the bar in the same screen is used (or the list the
 * bar sits inside, such as a sticky header). No router is needed: the view finds the scroll view in the native
 * hierarchy itself (Core's shared AstryxScrollTarget). Below iOS 26 the native view is a plain container; where
 * it is absent (Android, which has no scroll-edge effect; Jest; an older binary) the children render in a plain `View`,
 * so the bar never disappears with the effect.
 *
 * With react-native-screens on the same scroll view, the last writer wins: react-native-screens 5 writes all four edges
 * on a push, on a `scrollEdgeEffects` option change and when a ScrollViewMarker mounts (unset = automatic); this view
 * writes its edge when it attaches (window entry, a new target) and when `effect` or `edge` changes, and on detach
 * restores the previous value only if the edge still holds its own. For a drawn bar's edge leave the screen option
 * unset. Full rules: ios/material/AstryxScrollEdgeView.mm.
 *
 * @platform ios
 */
import React from 'react';
import {Platform, View} from 'react-native';
import type {ViewProps} from 'react-native';
import type {AccessibilityProps} from '../accessibility';
import {AstryxPlatform} from '../platform';
import {handles} from '../nativeHandles';

export const SCROLL_EDGE_VIEW_NAME = 'AstryxScrollEdgeView';

/** The scroll view edge a drawn bar covers. */
export type ScrollEdge = 'top' | 'bottom';
/** The edge effect's style: UIKit's automatic, soft or hard style, or no effect. */
export type ScrollEdgeEffect = 'automatic' | 'soft' | 'hard' | 'hidden';

export interface NativeScrollEdgeViewProps
  extends
    AccessibilityProps,
    Pick<
      ViewProps,
      | 'style'
      | 'pointerEvents'
      | 'testID'
      | 'nativeID'
      | 'onLayout'
      | 'children'
    > {
  /** The edge the bar covers. Default `top`. */
  readonly edge?: ScrollEdge;
  /** The edge effect's style. Default `automatic`. */
  readonly effect?: ScrollEdgeEffect;
  /** The `nativeID` of the scroll view the bar covers. Default: the nearest scroll view beside the bar. */
  readonly scrollViewNativeID?: string;
  /** The rendered view (the native view, or the plain `View` where it is absent). */
  readonly ref?: React.Ref<React.ComponentRef<typeof View>>;
}

/** Whether this binary registers the scroll-edge view (iOS). @platform ios */
export function isNativeScrollEdgeViewAvailable(): boolean {
  return (
    Platform.OS === 'ios' &&
    handles().ScrollEdge !== null &&
    AstryxPlatform.isRegistered(SCROLL_EDGE_VIEW_NAME)
  );
}

/** Whether the scroll-edge effect draws here: the view is registered and the system is iOS 26 or later. @platform ios */
export function supportsScrollEdgeEffects(): boolean {
  return (
    isNativeScrollEdgeViewAvailable() &&
    Number.parseInt(String(Platform.Version), 10) >= 26
  );
}

export function NativeScrollEdgeView({
  edge = 'top',
  effect = 'automatic',
  scrollViewNativeID,
  children,
  ...rest
}: NativeScrollEdgeViewProps): React.JSX.Element {
  const Host = handles().ScrollEdge;
  if (Host === null || !isNativeScrollEdgeViewAvailable()) {
    return <View {...rest}>{children}</View>;
  }
  return (
    <Host
      edge={edge}
      effect={effect}
      {...(scrollViewNativeID !== undefined ? {scrollViewNativeID} : null)}
      collapsable={false}
      {...rest}>
      {children}
    </Host>
  );
}
