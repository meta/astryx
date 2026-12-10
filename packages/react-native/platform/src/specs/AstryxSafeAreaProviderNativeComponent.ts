// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Codegen spec for the safe-area provider (ios/safeArea/AstryxSafeAreaProviderView.mm; android/…/safeArea/
 * AstryxSafeAreaProviderView.kt). A plain container that measures its own safe area — the part of its frame the
 * system's bars, notch / Dynamic Island, rounded corners and home indicator leave free — and reports it:
 * - to JavaScript, as `onInsetsChange` (`insets` relative to the provider's own frame, `frame` in its window), once it
 *   has a size and then whenever either changes by more than a pixel; `SafeAreaProvider` puts it in context;
 * - to the `AstryxSafeAreaView`s inside it, natively, so their shadow nodes take the new padding in the same commit.
 * iOS reads UIKit's `safeAreaInsets` (`safeAreaInsetsDidChange`); Android applies `WindowInsetsCompat`'s
 * `systemBars | displayCutout` (the keyboard, IME, excluded) to the view's position in its window, in dp.
 *
 * The provider is a normal flex child, not a root-kind node: its numbers never change its own layout, so it carries no
 * shadow-node state (the view that lays out from them, `AstryxSafeAreaView`, does).
 *
 * Owner: @astryxdesign/react-native. Platforms: iOS, Android. Since: 2026-11-10.
 * Stability: exploration.
 * Version history: 1 — initial.
 */
import {codegenNativeComponent} from 'react-native';
import type {CodegenTypes, HostComponent, ViewProps} from 'react-native';

export type SafeAreaInsetsChangeEvent = Readonly<{
  insets: Readonly<{
    top: CodegenTypes.Double;
    right: CodegenTypes.Double;
    bottom: CodegenTypes.Double;
    left: CodegenTypes.Double;
  }>;
  frame: Readonly<{
    x: CodegenTypes.Double;
    y: CodegenTypes.Double;
    width: CodegenTypes.Double;
    height: CodegenTypes.Double;
  }>;
}>;

export interface NativeProps extends ViewProps {
  /** The provider's safe area and frame: first once it has a size, then on every change. */
  onInsetsChange?: CodegenTypes.DirectEventHandler<SafeAreaInsetsChangeEvent>;
}

/** This view's behaviour revision: the latest entry of the version history above (contracts.json reads it; the native revision tables agree). */
export const REVISION = 1;

export default codegenNativeComponent<NativeProps>(
  'AstryxSafeAreaProvider',
) as HostComponent<NativeProps>;
