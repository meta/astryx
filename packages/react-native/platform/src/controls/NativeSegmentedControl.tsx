// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The native segmented control for the library's presentation seam: maps NativeSegmentedControlProps onto the
 * AstryxSegmentedControl Fabric component (iOS: UISegmentedControl, ios/controls/AstryxSegmentedControl.mm; Android has
 * no host) and sizes the view with the control's reported fitting size.
 *
 * - Selection: controlled by `selectedIndex`; a tap reports its index through `onChange` (UIKit shows it at once). When
 *   the caller's value does not follow (an onChange that keeps the old value), nothing new reaches the view, so after
 *   each tap the wrapper renders once more and, if `selectedIndex` still differs from the tapped index, sends the
 *   `restoreSelectedIndex` command: the control snaps back to the caller's segment.
 * - Size: before the first report the view takes the size's height at the current text size (28 / 32 / 40 pt scaled by
 *   the font scale) and, with `layout: 'hug'`, a rough width; then the reported size. `fill` keeps the caller's width.
 *   `onFittingSize` hands the report on, so the library can draw its own segments when the titles do not fit.
 * - Accessibility: UIKit's segment elements (each a button with the Selected trait, named by its title or
 *   `accessibilityLabel`); the control's own `accessibilityLabel` names the group.
 */
import React from 'react';
import {PixelRatio, StyleSheet} from 'react-native';
import type {HostComponent, ViewStyle} from 'react-native';
import {AstryxPlatform} from '../index';
import type {NativeSegmentedControlProps} from '../index';
import {
  NATIVE_SEGMENTED_CONTROL_NAME,
  registerTestingReset,
  useNativeAppearance,
  useReportNoNativeView,
} from '../host';
import {controlsHandles} from './handles';

type HostInstance = React.ElementRef<HostComponent<SegmentedHostProps>>;

/** The view's command (the spec's `restoreSelectedIndex`). */
export interface NativeSegmentedControlCommands {
  restoreSelectedIndex(view: HostInstance, index: number): void;
}
import type {
  IntrinsicSizeEvent,
  NativeProps as SegmentedHostProps,
} from '../specs/controls/AstryxSegmentedControlNativeComponent';

/** Whether the native segmented control is linked here (iOS UISegmentedControl). */
export function isNativeSegmentedControlAvailable(): boolean {
  const handles = controlsHandles();
  return (
    (handles.NativeSegmentedControl ?? null) !== null &&
    (handles.NativeSegmentedControlCommands ?? null) !== null &&
    AstryxPlatform.isRegistered(NATIVE_SEGMENTED_CONTROL_NAME)
  );
}

/** The control's height at the default text size (the native file's AstryxSegmentedBaseHeight). */
const BASE_HEIGHT: Readonly<
  Record<NonNullable<NativeSegmentedControlProps['size']>, number>
> = {sm: 28, md: 32, lg: 40};

export function createNativeSegmentedControl(
  Host: HostComponent<SegmentedHostProps>,
  commands: NativeSegmentedControlCommands,
): React.ComponentType<NativeSegmentedControlProps> {
  function NativeSegmentedControlInner({
    segments,
    selectedIndex,
    onChange,
    layout = 'hug',
    size = 'md',
    isDisabled = false,
    colorScheme,
    selectedTint,
    selectedForeground,
    accessibilityLabel,
    onFittingSize,
    testID,
    nativeID,
    style,
  }: NativeSegmentedControlProps): React.JSX.Element {
    const appearance = useNativeAppearance(colorScheme);
    const view = React.useRef<HostInstance>(null);
    // The index the last tap reported, until this render has seen whether the caller followed it.
    const tapped = React.useRef<number | null>(null);
    const [, rendered] = React.useReducer((count: number) => count + 1, 0);
    React.useLayoutEffect(() => {
      const index = tapped.current;
      tapped.current = null;
      if (index !== null && index !== selectedIndex && view.current !== null) {
        commands.restoreSelectedIndex(view.current, selectedIndex);
      }
    });
    const fontScale = PixelRatio.getFontScale();
    const [measured, setMeasured] = React.useState<{
      width: number;
      height: number;
    } | null>(null);
    const latest = React.useRef({onChange, onFittingSize});
    latest.current = {onChange, onFittingSize};
    const onIntrinsicSize = React.useCallback(
      (event: {nativeEvent: IntrinsicSizeEvent}) => {
        const {width, height} = event.nativeEvent;
        setMeasured(previous =>
          previous !== null &&
          previous.width === width &&
          previous.height === height
            ? previous
            : {width, height},
        );
        latest.current.onFittingSize?.({width, height});
      },
      [],
    );
    const estimate = Math.ceil(BASE_HEIGHT[size] * fontScale);
    // A first-frame estimate only (about 8 pt a character; CJK titles run nearly twice that): the report replaces it.
    const roughWidth = segments.reduce(
      (sum, segment) =>
        sum + 24 + (segment.isTitleHidden ? 20 : segment.title.length * 8),
      0,
    );
    const sizing: ViewStyle = {
      height: measured?.height ?? estimate,
      ...(layout === 'hug'
        ? {width: measured?.width ?? roughWidth, maxWidth: '100%'}
        : null),
    };
    const wireSegments = React.useMemo(
      () =>
        segments.map(segment => ({
          title: segment.title,
          titleHidden: segment.isTitleHidden === true,
          systemImage: segment.symbolName ?? '',
          enabled: segment.isDisabled !== true,
          axLabel: segment.accessibilityLabel ?? segment.title,
        })),
      [segments],
    );
    return (
      <Host
        style={StyleSheet.flatten([style, sizing])}
        {...(testID !== undefined ? {testID} : null)}
        {...(nativeID !== undefined ? {nativeID} : null)}
        segments={wireSegments}
        selectedIndex={selectedIndex}
        layout={layout}
        size={size}
        enabled={!isDisabled}
        ref={view}
        appearance={{colorScheme: appearance.colorScheme}}
        {...(selectedTint !== undefined ? {selectedTint} : null)}
        {...(selectedForeground !== undefined ? {selectedForeground} : null)}
        {...(accessibilityLabel !== undefined
          ? {axGroupLabel: accessibilityLabel}
          : null)}
        onNativeChange={event => {
          tapped.current = event.nativeEvent.index;
          latest.current.onChange(event.nativeEvent.index);
          rendered();
        }}
        onIntrinsicSize={onIntrinsicSize}
      />
    );
  }
  NativeSegmentedControlInner.displayName = 'AstryxSegmentedControl';
  return NativeSegmentedControlInner;
}

let ready: React.ComponentType<NativeSegmentedControlProps> | null | undefined;

/**
 * The native segmented control over this binary's host view. Where the view is absent (Android, the web, Jest, an app
 * without the package) it renders `fallback` (nothing by default) and reports `onError({reason: 'no-native-view'})` once;
 * `isNativeSegmentedControlAvailable()` says which, so the library draws its own segments instead.
 */
export function NativeSegmentedControl(
  props: NativeSegmentedControlProps,
): React.JSX.Element | null {
  if (ready === undefined) {
    const Host = controlsHandles().NativeSegmentedControl ?? null;
    const commands = controlsHandles().NativeSegmentedControlCommands ?? null;
    ready =
      Host === null || commands === null
        ? null
        : createNativeSegmentedControl(Host, commands);
  }
  const Component = ready;
  const isAbsent = Component === null || !isNativeSegmentedControlAvailable();
  useReportNoNativeView(
    isAbsent,
    props.onError,
    'segmented-control',
    undefined,
    'controls',
  );
  if (isAbsent) {
    return props.fallback === undefined ? null : <>{props.fallback}</>;
  }
  return <Component {...props} />;
}

/** @internal Forgets the built component (tests swap the host). */
export function resetNativeSegmentedControlForTesting(): void {
  ready = undefined;
}
registerTestingReset(
  'NativeSegmentedControl',
  resetNativeSegmentedControlForTesting,
);
