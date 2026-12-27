// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The native slider for the library's Slider (native presentation) and MediaScrubber: maps NativeSliderProps onto the
 * AstryxNativeSlider Fabric component (iOS: UISlider, ios/controls/AstryxNativeSlider.mm; Android: none yet) and sizes
 * the view's height with the control's reported fitting height.
 *
 * - Values: `onChange` hears the platform's throttled value (≤ 1 per `changeInterval` ms) while the thumb moves,
 *   `onChangeEnd` the committed value; the thumb itself never waits for JavaScript.
 * - Controlled: when the caller's `value` does not follow a commit, nothing new reaches the view, so after each commit the
 *   wrapper renders once more and, if `value` still differs from the committed value, sends `restoreValue`.
 * - RTL: `isRTL` sends `layoutDirection: 'rtl'` (UIKit mirrors the slider).
 */
import React from 'react';
import {StyleSheet} from 'react-native';
import type {HostComponent, ViewStyle} from 'react-native';
import {AstryxPlatform} from '../index';
import type {NativeSliderProps} from '../index';
import {
  NATIVE_SLIDER_NAME,
  registerTestingReset,
  useNativeAppearance,
  useReportNoNativeView,
} from '../host';
import {controlsHandles} from './handles';
import type {
  IntrinsicSizeEvent,
  NativeProps as SliderHostProps,
  SliderValueEvent,
} from '../specs/controls/AstryxNativeSliderNativeComponent';

type HostInstance = React.ElementRef<HostComponent<SliderHostProps>>;

/** The view's command (the spec's `restoreValue`). */
export interface NativeSliderCommands {
  restoreValue(view: HostInstance, value: number): void;
}

/** Whether the native slider is linked here (iOS UISlider). */
export function isNativeSliderAvailable(): boolean {
  const handles = controlsHandles();
  return (
    (handles.NativeSlider ?? null) !== null &&
    (handles.NativeSliderCommands ?? null) !== null &&
    AstryxPlatform.isRegistered(NATIVE_SLIDER_NAME)
  );
}

/** UISlider's fitting height (iOS 26: 31 pt with the default thumb), the view's height before the first report. */
const ESTIMATED_HEIGHT = 31;

export function createNativeSlider(
  Host: HostComponent<SliderHostProps>,
  commands: NativeSliderCommands,
): React.ComponentType<NativeSliderProps> {
  function NativeSliderInner({
    value,
    min = 0,
    max = 1,
    step = 0,
    onChange,
    onChangeEnd,
    onSlidingChange,
    changeInterval = 100,
    isDisabled = false,
    isRTL = false,
    showsValueIndicator = false,
    colorScheme,
    minimumTrackTint,
    maximumTrackTint,
    thumbTint,
    accessibilityLabel,
    accessibilityHint,
    accessibilityValueText,
    accessibilityStep,
    testID,
    nativeID,
    style,
  }: NativeSliderProps): React.JSX.Element {
    const appearance = useNativeAppearance(colorScheme);
    const view = React.useRef<HostInstance>(null);
    const latest = React.useRef({onChange, onChangeEnd, onSlidingChange});
    latest.current = {onChange, onChangeEnd, onSlidingChange};
    // The value the last commit reported, until this render has seen whether the caller followed it.
    const committed = React.useRef<number | null>(null);
    const [, rendered] = React.useReducer((count: number) => count + 1, 0);
    React.useLayoutEffect(() => {
      const at = committed.current;
      committed.current = null;
      if (at !== null && at !== value && view.current !== null) {
        commands.restoreValue(view.current, value);
      }
    });
    const [height, setHeight] = React.useState<number | null>(null);
    const onIntrinsicSize = React.useCallback(
      (event: {nativeEvent: IntrinsicSizeEvent}) => {
        const next = event.nativeEvent.height;
        setHeight(previous => (previous === next ? previous : next));
      },
      [],
    );
    const sizing: ViewStyle = {height: height ?? ESTIMATED_HEIGHT};
    return (
      <Host
        ref={view}
        style={StyleSheet.flatten([style, sizing])}
        {...(testID !== undefined ? {testID} : null)}
        {...(nativeID !== undefined ? {nativeID} : null)}
        value={value}
        minimumValue={min}
        maximumValue={max}
        step={step}
        changeInterval={changeInterval}
        enabled={!isDisabled}
        layoutDirection={isRTL ? 'rtl' : 'ltr'}
        showsValueIndicator={showsValueIndicator}
        appearance={{colorScheme: appearance.colorScheme}}
        {...(minimumTrackTint !== undefined ? {minimumTrackTint} : null)}
        {...(maximumTrackTint !== undefined ? {maximumTrackTint} : null)}
        {...(thumbTint !== undefined ? {thumbTint} : null)}
        {...(accessibilityLabel !== undefined
          ? {axLabel: accessibilityLabel}
          : null)}
        {...(accessibilityHint !== undefined
          ? {axHint: accessibilityHint}
          : null)}
        {...(accessibilityValueText !== undefined
          ? {axValueText: accessibilityValueText}
          : null)}
        {...(accessibilityStep !== undefined && accessibilityStep > 0
          ? {axStep: accessibilityStep}
          : null)}
        onValueChange={(event: {nativeEvent: SliderValueEvent}) =>
          latest.current.onChange?.(event.nativeEvent.value)
        }
        onValueCommit={(event: {nativeEvent: SliderValueEvent}) => {
          committed.current = event.nativeEvent.value;
          latest.current.onChangeEnd?.(event.nativeEvent.value);
          rendered();
        }}
        onSlidingChange={event =>
          latest.current.onSlidingChange?.(event.nativeEvent.sliding)
        }
        onIntrinsicSize={onIntrinsicSize}
      />
    );
  }
  NativeSliderInner.displayName = 'AstryxNativeSlider';
  return NativeSliderInner;
}

let ready: React.ComponentType<NativeSliderProps> | null | undefined;

/**
 * The native slider over this binary's host view. Where the view is absent (Android today, the web, Jest, an app without
 * the package) it renders `fallback` (nothing by default) and reports `onError({reason: 'no-native-view'})` once;
 * `isNativeSliderAvailable()` says which, so the library draws its own slider instead.
 */
export function NativeSlider(
  props: NativeSliderProps,
): React.JSX.Element | null {
  if (ready === undefined) {
    const Host = controlsHandles().NativeSlider ?? null;
    const commands = controlsHandles().NativeSliderCommands ?? null;
    ready =
      Host === null || commands === null
        ? null
        : createNativeSlider(Host, commands);
  }
  const Component = ready;
  const isAbsent = Component === null || !isNativeSliderAvailable();
  useReportNoNativeView(
    isAbsent,
    props.onError,
    'slider',
    undefined,
    'controls',
  );
  if (isAbsent) {
    return props.fallback === undefined ? null : <>{props.fallback}</>;
  }
  return <Component {...props} />;
}

/** @internal Forgets the built component (tests swap the host). */
export function resetNativeSliderForTesting(): void {
  ready = undefined;
}
registerTestingReset('NativeSlider', resetNativeSliderForTesting);
