// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Codegen spec for the Astryx glass view (ios/material/AstryxGlassView.mm: UIKit; android/…/material/
 * AstryxGlassView.kt). Lab code: not a support claim. A glass surface whose React children live inside the glass: on
 * iOS 26+ they mount into the contentView of a UIVisualEffectView with UIGlassEffect, so an interactive glass responds
 * to touches on the Pressables inside it (its gesture sees touches on its descendants), and the glass can materialize,
 * morph between shapes and spring to a new layout as UIKit glass does. Inside an AstryxGlassContainerView it groups
 * with its neighbours. Below iOS 26 the glass is a system UIBlurEffect material (`intensity`) with a hairline edge
 * behind the children. Android: a plain view around the children (the library paints the tonal fill; Android has no
 * backdrop blur). `AstryxMaterialView` stays as the leaf material for existing callers.
 *
 * Props:
 * - `variant`: `regular` | `clear` (UIGlassEffectStyle).
 * - `glassTint`: the glass's tint colour.
 * - `interactive`: the glass reacts to touches on its children (UIGlassEffect.isInteractive).
 * - `cornerRadius` (pt; continuous corners, at most half the short side); `shape: 'capsule'` or a negative radius is
 *   half the short side.
 * - `materialized` (default true): false removes the glass; a change animates the effect to or from nothing
 *   (UIKit's materialize / dematerialize). The children stay.
 * - `animatesLayout`: when a React Native commit moves or resizes the glass on screen (its own frame or a wrapper's),
 *   the glass springs from where it was to its new shape (the children are placed at once), so glass in a container
 *   morphs with its neighbours. Reduce Motion: no spring.
 * - `morphFrom` / `morphTo` ({x, y, width, height, cornerRadius} in the view's own points; a negative cornerRadius is
 *   half that rect's short side) with `progress` (0…1): the glass takes the interpolated shape inside the view, on the
 *   UI thread. Either rect with a size turns the morph on. `progress` can be driven by a native-driver `Animated`
 *   value (README "Glass view").
 * - `intensity`: the blur material below iOS 26 (ultra thin → chrome).
 * - `colorScheme`: the colour mode the material draws in: `unspecified` (default) follows the trait collection;
 *   `light` / `dark` pin it (the JS face sends the `ColorScheme`, `system` as `unspecified`).
 *
 * A touch on a child reaches the child (and the glass, when interactive). Where no child is: inside the shown glass's
 * shape the view is the target under `pointerEvents` auto (the glass responds), outside it the touch passes through;
 * `box-none` always passes through. Reduce Transparency: UIKit makes the glass opaque; the library paints its opaque surface instead.
 *
 * Owner: @astryxdesign/react-native. Platforms: iOS, Android. Since: 2026-11-10. Stability: lab.
 * Version history: 1 — initial.
 */
import {codegenNativeComponent} from 'react-native';
import type {
  CodegenTypes,
  ColorValue,
  HostComponent,
  ViewProps,
} from 'react-native';

export type GlassShapeRect = Readonly<{
  x: CodegenTypes.Float;
  y: CodegenTypes.Float;
  width: CodegenTypes.Float;
  height: CodegenTypes.Float;
  cornerRadius: CodegenTypes.Float;
}>;

export interface NativeProps extends ViewProps {
  variant?: CodegenTypes.WithDefault<'regular' | 'clear', 'regular'>;
  glassTint?: ColorValue;
  interactive?: CodegenTypes.WithDefault<boolean, false>;
  cornerRadius?: CodegenTypes.WithDefault<CodegenTypes.Float, 0>;
  shape?: CodegenTypes.WithDefault<'rect' | 'capsule', 'rect'>;
  materialized?: CodegenTypes.WithDefault<boolean, true>;
  animatesLayout?: CodegenTypes.WithDefault<boolean, false>;
  morphFrom?: GlassShapeRect;
  morphTo?: GlassShapeRect;
  progress?: CodegenTypes.WithDefault<CodegenTypes.Float, 0>;
  intensity?: CodegenTypes.WithDefault<
    'ultraThin' | 'thin' | 'regular' | 'thick' | 'chrome',
    'regular'
  >;
  colorScheme?: CodegenTypes.WithDefault<
    'unspecified' | 'light' | 'dark',
    'unspecified'
  >;
}

/** This view's behaviour revision: the latest entry of the version history above (contracts.json reads it; the native revision tables agree). */
export const REVISION = 1;

export default codegenNativeComponent<NativeProps>(
  'AstryxGlassView',
) as HostComponent<NativeProps>;
