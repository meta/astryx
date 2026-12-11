// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * TouchShieldView: a View that, while `isShielding`, keeps taps from the native controls inside it and leaves drags to
 * scroll (the doc site's Component Inspector wraps the inspected app in one, so a tap only selects). Where the native
 * view is linked it renders `AstryxTouchShieldView`:
 *
 * - iOS (ios/AstryxTouchShieldView.mm): a tap recognizer that every recognizer inside the view waits for (a text field's
 *   focus tap, a switch's, a menu button's touch-down menu, a scroll view's pan) and that delays touches to the views
 *   inside until it fails. A tap ends it recognised, so nothing inside acts; a drag fails it at once, so scrolling goes
 *   on. React Native's touch handler (an ancestor) runs alongside it, so JavaScript still gets the whole touch.
 * - Android (…/gestures/AstryxTouchShieldView.kt): a tap's lift reaches the views inside as a cancel, so no click,
 *   focus or toggle fires; a drag is passed through unchanged. React Native's root dispatches the JavaScript touch
 *   itself, before the views inside, so JavaScript still gets the lift.
 *
 * On a build without the native view it is a plain View (JavaScript-level stopping is the caller's). Simulator and
 * emulator evidence only; not device qualification.
 *
 * Accessibility: the shield stops touches, not assistive technology — VoiceOver's double-tap (`accessibilityActivate`)
 * and TalkBack's activation (`performClick`) reach the controls inside without a touch sequence on either platform. A
 * caller that wants the inside quiet while shielding passes `accessibilityElementsHidden` /
 * `importantForAccessibility="no-hide-descendants"` (forwarded in both renders, with every other `AccessibilityProps`).
 */
import React from 'react';
import {View} from 'react-native';
import type {StyleProp, ViewStyle} from 'react-native';
import type {AccessibilityProps} from './accessibility';
import {accessibilityOf} from './accessibilityForward';
import {AstryxPlatform} from './platform';
import NativeTouchShieldView from './specs/AstryxTouchShieldViewNativeComponent';

export const TOUCH_SHIELD_NAME = 'AstryxTouchShieldView';

/** Whether the native shield is registered (read once). */
export function isTouchShieldAvailable(): boolean {
  return AstryxPlatform.isRegistered(TOUCH_SHIELD_NAME);
}

/** @deprecated Use `isTouchShieldAvailable()`. Removed in 0.8.0. */
export const isNativeTouchShieldAvailable = isTouchShieldAvailable;

export interface TouchShieldViewProps extends AccessibilityProps {
  readonly isShielding: boolean;
  readonly style?: StyleProp<ViewStyle>;
  readonly testID?: string;
  readonly nativeID?: string;
  /** The rendered view (the native shield, or the plain `View` where it is absent). */
  readonly ref?: React.Ref<React.ComponentRef<typeof View>>;
  readonly children?: React.ReactNode;
}

export function TouchShieldView({
  isShielding,
  style,
  testID,
  nativeID,
  ref,
  children,
  ...rest
}: TouchShieldViewProps): React.JSX.Element {
  const shared = {
    style,
    collapsable: false,
    ...(testID !== undefined ? {testID} : null),
    ...(nativeID !== undefined ? {nativeID} : null),
    ...accessibilityOf(rest),
  };
  if (!isTouchShieldAvailable()) {
    return (
      <View ref={ref} {...shared}>
        {children}
      </View>
    );
  }
  return (
    <NativeTouchShieldView
      ref={ref as React.Ref<React.ComponentRef<typeof NativeTouchShieldView>>}
      isShielding={isShielding}
      {...shared}>
      {children}
    </NativeTouchShieldView>
  );
}
