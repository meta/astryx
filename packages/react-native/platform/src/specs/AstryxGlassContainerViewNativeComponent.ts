// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Codegen spec for the Astryx glass container (ios/material/AstryxGlassContainerView.mm: UIKit). Lab code: not a
 * support claim. The view groups the library's glass surfaces so they read as one: its React children mount into the
 * contentView of a UIVisualEffectView whose effect is UIGlassContainerEffect (iOS 26+), so the glass
 * AstryxMaterialViews inside blend into one material where they come within `spacing`, as SwiftUI's
 * GlassEffectContainer. Below iOS 26 it is a plain container. It draws nothing itself, and a touch that hits no child
 * passes through it. The JS face is the library's `MaterialGroup` (src/platform/capabilities/MaterialSurface.tsx in the
 * library), which draws a plain View wherever this view is absent. iOS only (Android has no glass).
 *
 * Props:
 * - `spacing`: how close two glass shapes come before they blend, in points (default 0). A change replaces the effect.
 *
 * Owner: @astryxdesign/react-native. Platforms: iOS. Since: 2026-11-09. Stability:
 * lab.
 * Version history: 1 — initial.
 */
import {codegenNativeComponent} from 'react-native';
import type {CodegenTypes, HostComponent, ViewProps} from 'react-native';

export interface NativeProps extends ViewProps {
  spacing?: CodegenTypes.WithDefault<CodegenTypes.Float, 0>;
}

/** This view's behaviour revision: the latest entry of the version history above (contracts.json reads it; the native revision tables agree). */
export const REVISION = 1;

export default codegenNativeComponent<NativeProps>(
  'AstryxGlassContainerView',
) as HostComponent<NativeProps>;
