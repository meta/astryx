// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * WindowStatusBar (internal; the router's drawn full-screen modal route renders it): the route's own status bar style
 * and visibility for the Android Dialog window it is drawn in (React Native's Modal), through the native
 * `AstryxWindowStatusBar` (specs/AstryxWindowStatusBarNativeComponent.ts). React Native copies the activity's look into
 * that window once, when it opens it, and nothing written to the activity reaches it afterwards (StatusBarOwner, React
 * Native's StatusBar module): without this the window keeps the screen-under-it's glyphs (dark over a dark story in light
 * mode). Renders nothing when the route asks nothing (`style` and `hidden` undefined: the window keeps React Native's
 * copy), on iOS (its presentation host answers the route's status bar) and on a binary without the view.
 * Known gap: React Native's own `<StatusBar>` inside such a window still writes only the activity's window, so it shows
 * there only through React Native's copy when a later modal opens (Camera's light glyphs reach its Review route that way);
 * a route steers its window's bar with `statusBarStyle` / `statusBarHidden` (or setOptions).
 */
import React from 'react';
import {Platform, StyleSheet} from 'react-native';
import type {HostComponent} from 'react-native';
import {AstryxPlatform} from '../platform';
import NativeWindowStatusBar from '../specs/AstryxWindowStatusBarNativeComponent';
import type {NativeProps as WindowStatusBarNativeProps} from '../specs/AstryxWindowStatusBarNativeComponent';

export const WINDOW_STATUS_BAR_NAME = 'AstryxWindowStatusBar';

/** Whether this binary registers the window status bar view (Android with the platform linked). */
export function isWindowStatusBarAvailable(): boolean {
  return (
    Platform.OS === 'android' &&
    AstryxPlatform.isRegistered(WINDOW_STATUS_BAR_NAME)
  );
}

export type WindowStatusBarProps = {
  /** `light` (light glyphs, over dark content), `dark`, `auto` (the look below); undefined: no ask. */
  style?: 'light' | 'dark' | 'auto' | undefined;
  /** Hide (true) or show (false) the bar; undefined: the look below. */
  hidden?: boolean | undefined;
};

/** The native props for a route's ask (pure; Jest reads it). */
export function windowStatusBarProps(
  style: WindowStatusBarProps['style'],
  hidden: WindowStatusBarProps['hidden'],
): Required<Pick<WindowStatusBarNativeProps, 'barStyle' | 'barVisibility'>> {
  return {
    barStyle: style ?? 'auto',
    barVisibility: hidden === undefined ? 'auto' : hidden ? 'hidden' : 'shown',
  };
}

const Native =
  NativeWindowStatusBar as unknown as HostComponent<WindowStatusBarNativeProps>;

export function WindowStatusBar({
  style,
  hidden,
}: WindowStatusBarProps): React.JSX.Element | null {
  if (style === undefined && hidden === undefined) {
    return null;
  }
  if (!isWindowStatusBarAvailable()) {
    return null;
  }
  return (
    <Native
      {...windowStatusBarProps(style, hidden)}
      style={styles.none}
      pointerEvents="none"
      accessible={false}
      importantForAccessibility="no-hide-descendants"
    />
  );
}

const styles = StyleSheet.create({
  none: {position: 'absolute', width: 0, height: 0},
});
