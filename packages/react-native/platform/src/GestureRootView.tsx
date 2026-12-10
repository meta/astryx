// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * GestureRootView: the bridge's view around the whole app. On iOS, where the native component is linked, it renders
 * `AstryxGestureRootView` (ios/AstryxGestureRootView.mm), whose recognizer cancels React's handling of the touch that
 * dismisses a system menu (UIMenu), so the row under the menu does not fire. Everywhere else it renders its children
 * as they are (Android has no system menu here: the doc site's Android menu is the library's, which swallows its own
 * dismiss tap). Simulator evidence only; not a device or support claim.
 *
 * Layout: where the native root is present it is a `flex: 1` view around the children (the root fills the app's window,
 * as React Native's root view does); where it is absent the children render as they are, so the app's own root keeps
 * its layout — place it directly under the app's root view and nowhere else (the library's `AstryxAppRoot` does).
 */
import React from 'react';
import {Platform, StyleSheet} from 'react-native';
import {AstryxPlatform} from './platform';
import NativeGestureRootView from './specs/AstryxGestureRootViewNativeComponent';

export const ROOT_COMPONENT_NAME = 'AstryxGestureRootView';

/** Whether the native root is registered (iOS with the pod linked). Read once. @platform ios */
export function isGestureRootAvailable(): boolean {
  return (
    Platform.OS === 'ios' && AstryxPlatform.isRegistered(ROOT_COMPONENT_NAME)
  );
}

/** @deprecated Use `isGestureRootAvailable()`. Removed in 0.2.0. */
export const isNativeGestureRootAvailable = isGestureRootAvailable;

export function GestureRootView({
  children,
}: {
  children?: React.ReactNode;
}): React.JSX.Element {
  if (!isGestureRootAvailable()) return <>{children}</>;
  return (
    <NativeGestureRootView style={styles.fill} collapsable={false}>
      {children}
    </NativeGestureRootView>
  );
}

const styles = StyleSheet.create({fill: {flex: 1}});
