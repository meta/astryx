// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Codegen spec for the iOS material view (ios/material/AstryxMaterialView.mm): a background layer holding a
 * UIVisualEffectView with UIGlassEffect on iOS 26+ (`glass`, `glassClear`) and a system UIBlurEffect material below
 * that or for `blur` (`intensity` picks ultra thin → chrome), in the given colour mode, clipped to `cornerRadius`.
 * `colorScheme` pins the effect view's user-interface style to `light` or `dark`, or leaves it `unspecified` so the
 * material follows the trait collection; `appearance` is what a JavaScript before revision 2 sends and what a binary at
 * revision 1 reads (it can only pin a mode). The library renders it as a leaf behind a surface's content. iOS only;
 * Android paints the translucent token fill.
 *
 * Owner: @astryxdesign/react-native. Platforms: iOS. Since: 2026-11-05. Stability:
 * exploration.
 * Version history: 1 — initial.
 */
import {codegenNativeComponent} from 'react-native';
import type {
  CodegenTypes,
  ColorValue,
  HostComponent,
  ViewProps,
} from 'react-native';

export interface NativeProps extends ViewProps {
  variant?: CodegenTypes.WithDefault<'glass' | 'glassClear' | 'blur', 'glass'>;
  intensity?: CodegenTypes.WithDefault<
    'ultraThin' | 'thin' | 'regular' | 'thick' | 'chrome',
    'regular'
  >;
  appearance?: CodegenTypes.WithDefault<'light' | 'dark', 'light'>;
  /** Revision 2: the colour mode; `unspecified` follows the trait collection. Wins over `appearance` when given. */
  colorScheme?: CodegenTypes.WithDefault<
    'unspecified' | 'light' | 'dark',
    'unspecified'
  >;
  glassTint?: ColorValue;
  interactive?: CodegenTypes.WithDefault<boolean, false>;
  cornerRadius?: CodegenTypes.WithDefault<CodegenTypes.Float, 0>;
}

/** This view's behaviour revision: the latest entry of the version history above (contracts.json reads it; the native revision tables agree). */
export const REVISION = 1;

export default codegenNativeComponent<NativeProps>(
  'AstryxMaterialView',
) as HostComponent<NativeProps>;
