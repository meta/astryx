// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Codegen spec for the iOS gesture root (ios/AstryxGestureRootView.mm): a plain View around the app whose one
 * recognizer never takes a touch. When a touch starts while a system menu (UIMenu) is on screen — the touch that
 * dismisses it, which iOS 26 lets through to the content below — it cancels React's touch handling for that touch, so
 * no press under the menu fires, as UIKit's own controls behave. No props of its own.
 *
 * Owner: @astryxdesign/react-native. Platforms: iOS. Since: 2026-11-06. Stability:
 * exploration.
 * Version history: 1 — initial.
 */
import {codegenNativeComponent} from 'react-native';
import type {HostComponent, ViewProps} from 'react-native';

// Codegen reads an interface (no props of its own).
export interface NativeProps extends ViewProps {}

/** This view's behaviour revision: the latest entry of the version history above (contracts.json reads it; the native revision tables agree). */
export const REVISION = 1;

export default codegenNativeComponent<NativeProps>(
  'AstryxGestureRootView',
) as HostComponent<NativeProps>;
