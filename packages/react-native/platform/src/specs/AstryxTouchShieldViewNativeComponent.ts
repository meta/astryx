// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Codegen spec for the touch shield (ios/AstryxTouchShieldView.mm, android/…/gestures/AstryxTouchShieldView.kt): a
 * View around content that, while `isShielding`, keeps a tap from reaching the native controls inside it (a UIKit text
 * field or switch, a button whose menu opens on touch-down) while a drag still scrolls. React's own touch handling is
 * untouched: JavaScript still sees the whole touch. The doc site's Component Inspector shields the inspected app.
 *
 * Owner: @astryxdesign/react-native. Platforms: iOS, Android. Since: 2026-11-07. Stability:
 * exploration.
 * Version history: 1 — initial.
 */
import {codegenNativeComponent} from 'react-native';
import type {CodegenTypes, HostComponent, ViewProps} from 'react-native';

export interface NativeProps extends ViewProps {
  isShielding?: CodegenTypes.WithDefault<boolean, false>;
}

/** This view's behaviour revision: the latest entry of the version history above (contracts.json reads it; the native revision tables agree). */
export const REVISION = 1;

export default codegenNativeComponent<NativeProps>(
  'AstryxTouchShieldView',
) as HostComponent<NativeProps>;
