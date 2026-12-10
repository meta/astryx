// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Codegen spec for a window's status bar (android/…/appearance/AstryxWindowStatusBarView.kt), Android only: a zero-size
 * view whose props are the status bar ask of the window it is drawn in when that window is a Dialog's — React Native's
 * Modal is its own Dialog window on Android, which owns the bar's look while it is up, and React Native copies the
 * activity's look into it once, at creation. The router's drawn full-screen modal route (`fullScreenModal`,
 * `transparentModal`) renders one with the route's own `statusBarStyle` / `statusBarHidden`, as iOS's presentation host
 * answers them; a native stack inside the same window asks over it (its top screen's); with nothing asking, the window
 * shows the activity's look again. Only that dialog window's insets controller is written: the activity's window is
 * never touched (so a dismissal leaves its look as it was), nor the navigation bar. In the activity's own window it does
 * nothing. iOS does not register it (the presentation host answers the route's status bar there).
 *   barStyle       'light' (light glyphs) | 'dark' | 'auto' (the look below). Strings on the wire, never a codegen
 *                  enum (rule 15): a value a binary does not know reads as 'auto'.
 *   barVisibility  'hidden' | 'shown' | 'auto' (the look below).
 *
 * Owner: @astryxdesign/react-native. Platforms: Android. Since: 2026-11-13. Stability: exploration.
 * Version history: 1 — initial.
 */
import {codegenNativeComponent} from 'react-native';
import type {HostComponent, ViewProps} from 'react-native';

export interface NativeProps extends ViewProps {
  barStyle?: string;
  barVisibility?: string;
}

/** This view's behaviour revision: the latest entry of the version history above (contracts.json reads it; the native revision tables agree). */
export const REVISION = 1;

export default codegenNativeComponent<NativeProps>(
  'AstryxWindowStatusBar',
) as HostComponent<NativeProps>;
