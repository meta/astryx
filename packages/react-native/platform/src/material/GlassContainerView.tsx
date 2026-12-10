// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * `GlassContainerView`: the iOS glass container (UIGlassContainerEffect, iOS 26+). Glass `MaterialView`s inside it blend
 * into one material where they come within `spacing` points, as SwiftUI's GlassEffectContainer; below iOS 26 the native
 * view is a plain container. Where the native view is absent (Android, Jest, an older binary) the children render in a
 * plain `View`, so content never disappears with the effect. The library's `MaterialGroup` composes it.
 *
 * @platform ios
 */
import React from 'react';
import {Platform, View} from 'react-native';
import type {ViewProps} from 'react-native';
import type {AccessibilityProps} from '../accessibility';
import {AstryxPlatform} from '../platform';
import {handles} from '../nativeHandles';

export const GLASS_CONTAINER_VIEW_NAME = 'AstryxGlassContainerView';

/** The container's props: layout, the accessibility props (forwarded in both renders) and `ref`. */
export interface GlassContainerViewProps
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
  /** How close two glass shapes come before they blend (pt). Default 0. */
  readonly spacing?: number;
  /** The rendered view (the native container, or the plain `View` where it is absent). */
  readonly ref?: React.Ref<React.ComponentRef<typeof View>>;
}

/** Whether this binary registers the glass container (iOS, a build at or after rn-library build 35). */
export function isGlassContainerViewAvailable(): boolean {
  return (
    Platform.OS === 'ios' &&
    handles().GlassContainer !== null &&
    AstryxPlatform.isRegistered(GLASS_CONTAINER_VIEW_NAME)
  );
}

export function GlassContainerView({
  spacing = 0,
  ref,
  children,
  ...rest
}: GlassContainerViewProps): React.JSX.Element {
  const Host = handles().GlassContainer;
  // `rest` is layout plus the accessibility props: the same set reaches the native view and the plain stand-in.
  if (Host === null || !isGlassContainerViewAvailable()) {
    return (
      <View ref={ref} {...rest}>
        {children}
      </View>
    );
  }
  return (
    <Host
      ref={ref as React.Ref<React.ComponentRef<typeof Host>>}
      spacing={spacing}
      {...rest}>
      {children}
    </Host>
  );
}
