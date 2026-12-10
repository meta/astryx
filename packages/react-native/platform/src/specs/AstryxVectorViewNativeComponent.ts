// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Codegen spec for the native vector view: iOS ios/vector/AstryxVectorView.mm (CoreGraphics in a drawing view)
 * and Android android/…/vector/AstryxVectorView.kt (Canvas and Path). The JavaScript component is `NativeVectorView`
 * in src/vector/VectorView.tsx.
 *
 * Owner: @astryxdesign/react-native. Platforms: iOS, Android. Since: 2026-11-09.
 * Stability: exploration.
 * Version history: 1 — initial.
 */
import {codegenNativeComponent} from 'react-native';
import type {CodegenTypes, HostComponent, ViewProps} from 'react-native';

export type VectorErrorEvent = Readonly<{reason: string; message: string}>;

export interface NativeProps extends ViewProps {
  /** The scene as JSON (`VectorScene`, wire version 1 or 2). */
  scene?: string;
  /**
   * iOS-only: this view's scene is the Large Content Viewer image (UIView `largeContentImage`, drawn as a template image
   * the system HUD tints, with `scalesLargeContentImage`) of the nearest React Native ancestor inside the same surface
   * that shows the viewer (`accessibilityShowsLargeContentViewer`); a new scene replaces it, and it is cleared when the
   * view goes. Android has no Large Content Viewer and ignores it. @platform ios
   */
  isLargeContentImage?: CodegenTypes.WithDefault<boolean, false>;
  /** The scene could not be drawn: `unreadable`, `unsupported-version` or `too-deep`. */
  onVectorError?: CodegenTypes.DirectEventHandler<VectorErrorEvent>;
}

/** This view's behaviour revision: the latest entry of the version history above (contracts.json reads it; the native revision tables agree). */
export const REVISION = 1;

export default codegenNativeComponent<NativeProps>(
  'AstryxVectorView',
) as HostComponent<NativeProps>;
