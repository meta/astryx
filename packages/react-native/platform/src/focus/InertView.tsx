// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * InertView (internal; the drawn tabs view wraps each tab in one): a View whose subtree, while `inert`, is neither
 * touchable, nor read by assistive technology, nor reached by keyboard focus, and stays mounted and laid out. The web
 * hides an inactive tab panel (`hidden`): this keeps the panel's state (scroll positions, inputs) instead.
 *
 * - Touch: `pointerEvents="none"` (on iOS that also turns user interaction off, which takes the subtree out of UIKit's
 *   keyboard focus system).
 * - Assistive technology: `accessibilityElementsHidden` (iOS) and `importantForAccessibility="no-hide-descendants"`
 *   (Android).
 * - Keyboard focus on Android: the native `AstryxInertView` (specs/AstryxInertViewNativeComponent.ts) blocks focus for
 *   its descendants and moves a focus held inside out of the subtree. Android's focus search ignores transparency,
 *   touch and the accessibility tree, so without it Tab can land on a control the user cannot see.
 *
 * Not inert, it is a plain View with all three restored. On iOS and on a binary without the native view it renders a
 * plain View with the touch and accessibility props. Which of the two it renders is fixed per binary, so switching
 * `inert` never remounts the subtree.
 */
import React from 'react';
import {Platform, View} from 'react-native';
import type {HostComponent, HostInstance, ViewProps} from 'react-native';
import {AstryxPlatform} from '../platform';
import NativeInertView from '../specs/AstryxInertViewNativeComponent';
import type {NativeProps as InertViewNativeProps} from '../specs/AstryxInertViewNativeComponent';

export const INERT_VIEW_NAME = 'AstryxInertView';

/** Whether this binary registers the inert view (Android with the platform linked). */
export function isInertViewAvailable(): boolean {
  return (
    Platform.OS === 'android' && AstryxPlatform.isRegistered(INERT_VIEW_NAME)
  );
}

export type InertViewProps = Omit<
  ViewProps,
  'pointerEvents' | 'accessibilityElementsHidden' | 'importantForAccessibility'
> & {
  /** True: the subtree takes no touch, no assistive technology and no keyboard focus. */
  inert: boolean;
  /** The touch rule while not inert (default `auto`; `box-none` for a container that lets touches pass around its children). */
  activePointerEvents?: 'auto' | 'box-none';
  /** The host view (React 19 passes `ref` as a prop). */
  ref?: React.Ref<HostInstance> | undefined;
  children?: React.ReactNode;
};

/** The touch and accessibility props for an inert or active subtree (pure; Jest reads it). */
export function inertViewProps(
  inert: boolean,
  activePointerEvents: 'auto' | 'box-none' = 'auto',
): Required<
  Pick<
    ViewProps,
    | 'pointerEvents'
    | 'accessibilityElementsHidden'
    | 'importantForAccessibility'
  >
> {
  return {
    pointerEvents: inert ? 'none' : activePointerEvents,
    accessibilityElementsHidden: inert,
    importantForAccessibility: inert ? 'no-hide-descendants' : 'auto',
  };
}

const Native =
  NativeInertView as unknown as HostComponent<InertViewNativeProps>;

export function InertView({
  inert,
  activePointerEvents,
  children,
  ...rest
}: InertViewProps): React.JSX.Element {
  const props = {...rest, ...inertViewProps(inert, activePointerEvents)};
  if (!isInertViewAvailable()) {
    return <View {...props}>{children}</View>;
  }
  return (
    <Native {...props} inert={inert}>
      {children}
    </Native>
  );
}
