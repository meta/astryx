// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Codegen spec for the safe-area view (ios/safeArea/AstryxSafeAreaView.mm; android/…/safeArea/AstryxSafeAreaView.kt).
 * Its shadow node (hand-written, shared by both platforms: common/cpp/AstryxSafeArea/, so `interfaceOnly`) applies the
 * nearest `AstryxSafeAreaProvider`'s insets as padding or margin on the chosen edges during layout — no one-frame-late
 * padding from a JavaScript round trip:
 * - `mode`: `padding` (default) or `margin`.
 * - `edges`: per physical edge, `additive` (the inset plus the style's own padding/margin for that edge), `maximum` (the
 *   larger of the two) or `off` (the edge is left as the style has it). An unknown or empty value is `off`. The style's
 *   own value is the one Yoga resolves for the physical edge (Start/End included), read as points (a percentage or `auto`
 *   is 0); the rule is common/cpp/AstryxSafeArea/AstryxSafeAreaEdges.h.
 * - `isRTL`, `swapLeftAndRightInRTL`: I18nManager's `isRTL` and `doLeftAndRightSwapInRTL` (fixed until a reload), so a
 *   physical inset stays on its physical side under React Native's left/right swap.
 * - `initialInsets`: the insets the shadow node starts from before the native view has read its provider — the
 *   JavaScript context's value when the view first renders (the provider's first numbers, from
 *   `initialWindowMetrics`), so the first layout is already padded. Read once, when the node is created; afterwards the
 *   native view's state (the provider's live insets) wins.
 *
 * Owner: @astryxdesign/react-native. Platforms: iOS, Android. Since: 2026-11-10.
 * Stability: exploration.
 * Version history: 1 — initial.
 */
import {codegenNativeComponent} from 'react-native';
import type {CodegenTypes, HostComponent, ViewProps} from 'react-native';

export interface NativeProps extends ViewProps {
  mode?: CodegenTypes.WithDefault<'padding' | 'margin', 'padding'>;
  edges?: Readonly<{top: string; right: string; bottom: string; left: string}>;
  initialInsets?: Readonly<{
    top: CodegenTypes.Float;
    right: CodegenTypes.Float;
    bottom: CodegenTypes.Float;
    left: CodegenTypes.Float;
  }>;
  isRTL?: CodegenTypes.WithDefault<boolean, false>;
  swapLeftAndRightInRTL?: CodegenTypes.WithDefault<boolean, false>;
}

/** This view's behaviour revision: the latest entry of the version history above (contracts.json reads it; the native revision tables agree). */
export const REVISION = 1;

export default codegenNativeComponent<NativeProps>('AstryxSafeAreaView', {
  interfaceOnly: true,
}) as HostComponent<NativeProps>;
