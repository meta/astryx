// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Codegen spec for the native Button (ios/controls/AstryxNativeButton.mm: UIButton with UIButton.Configuration;
 * android/…/controls/AstryxNativeButtonManager.kt: a Material 3 MaterialButton). The library's Button renders it when
 * its `presentation` resolves to native (src/controls/NativeButton.tsx maps the props).
 *
 * - `variant`/`size` are Astryx's; each platform maps them to its system styles (README "Native controls").
 * - `buttonStyle: glass` (a floating Button, `elevation` set): Liquid Glass on iOS 26+; standard elsewhere.
 * - `systemImage`: an SF Symbol name (iOS); Android draws no icon (the theme's masks are not reachable natively).
 * - `pressSlop`: the library's PRESS_SLOP; the iOS button stops tracking once the finger travels further (the press
 *   controller's `travel` rule).
 * - Android ignores (accepts and drops): `systemImage`, `pressSlop` (Android's click handling decides), and the `ax*`
 *   props (the MaterialButton is the host view, so it takes the standard view accessibility props instead). iOS ignores
 *   `destructiveTint` (the destructive variant is systemRed), so the wrapper sends it on Android only
 *   (src/theme/tokenReach.data.json).
 * - Accessibility (iOS: the UIButton is the element): `axAccessible`, `axLabel`, `axHint`, `axLink` (role link),
 *   `axSelected` (accessibilityState.selected), `axBusy`, `axValue` (accessibilityValue.text; the busy word comes from
 *   JavaScript), `axLanguage`; accessibilityActions are offered on the button. `checked`/`expanded` do not apply.
 * - `onIntrinsicSize`: the control's own fitting size, reported whenever its content changes; the wrapper sizes the
 *   view with it (a Fabric component without a C++ measure function has no intrinsic size of its own).
 *
 * Owner: @astryxdesign/react-native. Platforms: iOS, Android. Since: 2026-11-06. Stability:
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

/** `count`: activations so far (codegen events need a payload). */
export type NativePressEvent = Readonly<{count: CodegenTypes.Int32}>;
export type IntrinsicSizeEvent = Readonly<{
  width: CodegenTypes.Float;
  height: CodegenTypes.Float;
}>;

export interface NativeProps extends ViewProps {
  title?: string;
  /** Default `primary`, as the wrapper's and the docs' (a served component or engine stand-in reading the spec sees the same). */
  variant?: CodegenTypes.WithDefault<
    'primary' | 'secondary' | 'ghost' | 'destructive',
    'primary'
  >;
  size?: CodegenTypes.WithDefault<'sm' | 'md' | 'lg', 'md'>;
  buttonStyle?: CodegenTypes.WithDefault<'standard' | 'glass', 'standard'>;
  systemImage?: string;
  loading?: CodegenTypes.WithDefault<boolean, false>;
  enabled?: CodegenTypes.WithDefault<boolean, true>;
  /**
   * The Astryx appearance (README, "Appearance across the bridge"): the mode (`light`, `dark`; '' = not given), the
   * theme's name and the accent — the one token colour that crosses — plus the theme's element radius, a standard
   * button's fixed corner radius (glass keeps the capsule; 0 keeps the system's corners; README "Theme tokens that
   * reach the native views"). Native resolves its own chrome from them and prefers them, when `colorScheme` is set,
   * over the legacy colour props, which stay for an older JavaScript.
   */
  appearance?: Readonly<{
    colorScheme?: string;
    themeName?: string;
    accent?: ColorValue;
    radius?: CodegenTypes.Float;
  }>;
  tint?: ColorValue;
  /** The label colour on a filled (primary) button: the theme's `onAccent`. */
  tintForeground?: ColorValue;
  destructiveTint?: ColorValue;
  dark?: CodegenTypes.WithDefault<boolean, false>;
  pressSlop?: CodegenTypes.WithDefault<CodegenTypes.Float, 0>;
  /**
   * iOS: the UIButton is the accessibility element and takes these (Android's MaterialButton is the host view itself, so
   * React Native's standard accessibility props land on it and these are no-ops there). Revision 2 adds `axAccessible`
   * (`isAccessibilityElement`), `axSelected` (the Selected trait), `axValue` (`accessibilityValue`: the wrapper sends the
   * busy word while loading; '' none) and `axLanguage` (`accessibilityLanguage`; '' the app's).
   */
  axLabel?: string;
  axHint?: string;
  axLink?: CodegenTypes.WithDefault<boolean, false>;
  axBusy?: CodegenTypes.WithDefault<boolean, false>;
  axAccessible?: CodegenTypes.WithDefault<boolean, true>;
  axSelected?: CodegenTypes.WithDefault<boolean, false>;
  axValue?: CodegenTypes.WithDefault<string, ''>;
  axLanguage?: CodegenTypes.WithDefault<string, ''>;
  onNativePress?: CodegenTypes.DirectEventHandler<NativePressEvent>;
  onIntrinsicSize?: CodegenTypes.DirectEventHandler<IntrinsicSizeEvent>;
}

/** This view's behaviour revision: the latest entry of the version history above (contracts.json reads it; the native revision tables agree). */
export const REVISION = 1;

export default codegenNativeComponent<NativeProps>(
  'AstryxNativeButton',
) as HostComponent<NativeProps>;
