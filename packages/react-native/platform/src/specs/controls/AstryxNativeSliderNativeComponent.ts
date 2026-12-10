// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Codegen spec for the native slider (ios/controls/AstryxNativeSlider.mm: a UISlider). The library's Slider renders it
 * when its presentation resolves to native, and MediaScrubber wherever the view exists (src/controls/NativeSlider.tsx
 * maps the props). The thumb is the platform's: JavaScript hears a throttled value while it moves and the value on
 * release, and never drives the thumb per frame.
 *
 * - `value` within `minimumValue`…`maximumValue`; `step` > 0 snaps the thumb to that grid as it moves (0: continuous).
 *   A `value` that arrives while the thumb is held is kept and applied on release (the finger owns the thumb).
 * - Events: `onValueChange` while the thumb moves, at most once per `changeInterval` ms (default 100; the last value of
 *   a move is always sent before the commit); `onValueCommit` when the finger lifts (or the touch is cancelled) and for
 *   each accessibility increment or decrement; `onSlidingChange` when a drag starts (`true`) and ends (`false`).
 * - Command `restoreValue(value)`: the caller's value did not follow a commit (a controlled value kept), so the props did
 *   not change: the thumb goes back to it.
 * - `layoutDirection`: `rtl` mirrors the slider (semanticContentAttribute forceRightToLeft): the minimum sits at the right
 *   edge and the track fills from the right, as a right-to-left layout reads it.
 * - Appearance: `appearance.colorScheme` (`light`, `dark`; '' the system's) as overrideUserInterfaceStyle; the tracks and
 *   the thumb keep UIKit's colours unless `minimumTrackTint` / `maximumTrackTint` / `thumbTint` are sent.
 * - `enabled`: UIKit's disabled look; no drag, no adjustment.
 * - `showsValueIndicator`: Android draws Material's value indicator (the floating label while dragging, `labelBehavior`)
 *   with `axValueText`; iOS has none and ignores it (UISlider shows no value bubble).
 * - Accessibility: the slider is the element (adjustable): `axLabel`, `axHint`, `axValueText` (the value's words; ''
 *   UIKit's percentage), `axStep` (one increment or decrement; 0: `step`, else a tenth of the range). The host view is not
 *   an element.
 * - `onIntrinsicSize`: the control's fitting height (and width), reported whenever it changes.
 *
 * Owner: @astryxdesign/react-native. Platforms: iOS. Since: 2026-11-12.
 * Stability: exploration.
 * Version history: 1 — initial.
 */
import type React from 'react';
import {codegenNativeCommands, codegenNativeComponent} from 'react-native';
import type {
  CodegenTypes,
  ColorValue,
  HostComponent,
  ViewProps,
} from 'react-native';

export type SliderValueEvent = Readonly<{value: CodegenTypes.Double}>;
export type SlidingChangeEvent = Readonly<{sliding: boolean}>;
export type IntrinsicSizeEvent = Readonly<{
  width: CodegenTypes.Float;
  height: CodegenTypes.Float;
}>;

export interface NativeProps extends ViewProps {
  value?: CodegenTypes.WithDefault<CodegenTypes.Double, 0>;
  minimumValue?: CodegenTypes.WithDefault<CodegenTypes.Double, 0>;
  maximumValue?: CodegenTypes.WithDefault<CodegenTypes.Double, 1>;
  step?: CodegenTypes.WithDefault<CodegenTypes.Double, 0>;
  changeInterval?: CodegenTypes.WithDefault<CodegenTypes.Int32, 100>;
  enabled?: CodegenTypes.WithDefault<boolean, true>;
  showsValueIndicator?: CodegenTypes.WithDefault<boolean, false>;
  layoutDirection?: CodegenTypes.WithDefault<'ltr' | 'rtl', 'ltr'>;
  appearance?: Readonly<{
    colorScheme?: string;
  }>;
  minimumTrackTint?: ColorValue;
  maximumTrackTint?: ColorValue;
  thumbTint?: ColorValue;
  axLabel?: string;
  axHint?: string;
  axValueText?: string;
  axStep?: CodegenTypes.WithDefault<CodegenTypes.Double, 0>;
  onValueChange?: CodegenTypes.DirectEventHandler<SliderValueEvent>;
  onValueCommit?: CodegenTypes.DirectEventHandler<SliderValueEvent>;
  onSlidingChange?: CodegenTypes.DirectEventHandler<SlidingChangeEvent>;
  onIntrinsicSize?: CodegenTypes.DirectEventHandler<IntrinsicSizeEvent>;
}

/** This view's behaviour revision: the latest entry of the version history above (contracts.json reads it; the native revision tables agree). */
export const REVISION = 1;

type NativeSliderType = HostComponent<NativeProps>;

interface NativeCommands {
  restoreValue: (
    viewRef: React.ElementRef<NativeSliderType>,
    value: CodegenTypes.Double,
  ) => void;
}

export const Commands: NativeCommands = codegenNativeCommands<NativeCommands>({
  supportedCommands: ['restoreValue'],
});

export default codegenNativeComponent<NativeProps>(
  'AstryxNativeSlider',
) as NativeSliderType;
