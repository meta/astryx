// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The system paste control for the library's PasteButton: maps NativePasteControlProps onto the AstryxPasteControl
 * Fabric component (iOS 16+: UIPasteControl, ios/controls/AstryxPasteControl.mm; Android and older iOS: none) and sizes
 * the view with the control's reported fitting size (its width and height while none is styled).
 * - The fitting size is also the view's minimum, whatever the caller styles: UIKit treats a UIPasteControl laid out
 *   smaller than it as an invalid secure control (no words or glyph, an empty tinted rectangle, taps ignored), so a
 *   shorter token height (a `size="sm"` button's) gives way to the control's own height. Larger sizes are kept.
 * - The fitting size depends on `displayMode` (the word-only control is narrower): only a report measured for the mode
 *   asked for counts (a revision 1 binary's report names no mode: it is that binary's real size, since it ignores the
 *   mode); until one arrives the view takes the mode's estimate (its default-text-size fitting size).
 *
 * - The person taps the system's own control, so iOS pastes without its prompt; the content arrives only as `onPaste`
 *   (`text`, `url` or `image`), never through a read call.
 * - Availability: the view is linked, registered and the system is iOS 16 or later (UIPasteControl's first release).
 */
import React from 'react';
import {Platform, StyleSheet} from 'react-native';
import type {HostComponent, ViewStyle} from 'react-native';
import {AstryxPlatform} from '../index';
import type {NativePasteControlProps, NativePasteValue} from '../index';
import type {NativePasteDisplayMode} from './types';
import {
  NATIVE_PASTE_CONTROL_NAME,
  registerTestingReset,
  useNativeAppearance,
  useReportNoNativeView,
} from '../host';
import {controlsHandles} from './handles';
import type {
  IntrinsicSizeEvent,
  NativeProps as PasteControlHostProps,
  PasteEvent,
} from '../specs/controls/AstryxPasteControlNativeComponent';

/** UIPasteControl's first release. */
const MINIMUM_IOS_MAJOR = 16;

function systemSupportsPasteControl(): boolean {
  if (Platform.OS !== 'ios') {
    return false;
  }
  const major = Number.parseInt(String(Platform.Version), 10);
  return Number.isFinite(major) && major >= MINIMUM_IOS_MAJOR;
}

/** Whether the system paste control is linked here (iOS 16+ UIPasteControl). */
export function isNativePasteControlAvailable(): boolean {
  return (
    (controlsHandles().NativePasteControl ?? null) !== null &&
    systemSupportsPasteControl() &&
    AstryxPlatform.isRegistered(NATIVE_PASTE_CONTROL_NAME)
  );
}

/** The event's value, or null for a kind this binary sent that JavaScript does not know. */
export function pasteValueOf(event: PasteEvent): NativePasteValue | null {
  if (event.type === 'text') {
    return {type: 'text', text: event.text};
  }
  if (event.type === 'url' && event.text !== '') {
    return {type: 'url', url: event.text};
  }
  if (event.type === 'image' && event.uri !== '') {
    return {
      type: 'image',
      uri: event.uri,
      width: event.width,
      height: event.height,
    };
  }
  return null;
}

/**
 * UIPasteControl's fitting size per display mode at the default text size (iOS 26.2–27, rounded up: 87.33 × 34.33 pt
 * with icon and label, 67 × 35 pt with the label only), the view's size and minimum before the first report for the
 * mode asked for. A larger text size reports a larger size moments after mounting.
 */
const ESTIMATED_SIZE: Readonly<
  Record<NativePasteDisplayMode, {width: number; height: number}>
> = {
  iconAndLabel: {width: 88, height: 35},
  label: {width: 67, height: 35},
};

interface FittingReport {
  readonly width: number;
  readonly height: number;
  /** The mode the size was measured for; '' from a revision 1 binary (which draws icon and label whatever is asked). */
  readonly displayMode: string;
}

/** The size to floor the view at: the report when it was measured for `mode` (or by a binary that ignores the mode). */
export function pasteControlFitting(
  report: FittingReport | null,
  mode: NativePasteDisplayMode,
): {width: number; height: number} {
  if (
    report !== null &&
    (report.displayMode === mode || report.displayMode === '')
  ) {
    return {width: report.width, height: report.height};
  }
  return ESTIMATED_SIZE[mode];
}

export function createNativePasteControl(
  Host: HostComponent<PasteControlHostProps>,
): React.ComponentType<NativePasteControlProps> {
  function NativePasteControlInner({
    onPaste,
    acceptedTypes,
    isDisabled = false,
    foregroundTint,
    backgroundTint,
    cornerRadius,
    displayMode = 'iconAndLabel',
    colorScheme,
    accessibilityHint,
    testID,
    nativeID,
    style,
  }: NativePasteControlProps): React.JSX.Element {
    const appearance = useNativeAppearance(colorScheme);
    const latest = React.useRef(onPaste);
    latest.current = onPaste;
    const [report, setReport] = React.useState<FittingReport | null>(null);
    const onIntrinsicSize = React.useCallback(
      (event: {nativeEvent: IntrinsicSizeEvent}) => {
        const {width, height} = event.nativeEvent;
        // A revision 1 binary's event has no displayMode.
        const sent: unknown = event.nativeEvent.displayMode;
        const mode = typeof sent === 'string' ? sent : '';
        setReport(previous =>
          previous !== null &&
          previous.width === width &&
          previous.height === height &&
          previous.displayMode === mode
            ? previous
            : {width, height, displayMode: mode},
        );
      },
      [],
    );
    const flat = StyleSheet.flatten(style) ?? {};
    const fitting = pasteControlFitting(report, displayMode);
    // The control's own size, unless the caller styled it (a fill width, a token height); never smaller than it (UIKit
    // refuses a paste control laid out below its fitting size).
    const sizing: ViewStyle = {
      ...(flat.width === undefined &&
      flat.flexGrow === undefined &&
      flat.alignSelf !== 'stretch'
        ? {width: fitting.width}
        : null),
      ...(flat.height === undefined ? {height: fitting.height} : null),
      minWidth:
        typeof flat.minWidth === 'number'
          ? Math.max(flat.minWidth, fitting.width)
          : fitting.width,
      minHeight:
        typeof flat.minHeight === 'number'
          ? Math.max(flat.minHeight, fitting.height)
          : fitting.height,
    };
    return (
      <Host
        style={StyleSheet.flatten([style, sizing])}
        {...(testID !== undefined ? {testID} : null)}
        {...(nativeID !== undefined ? {nativeID} : null)}
        acceptedTypes={
          acceptedTypes !== undefined && acceptedTypes.length > 0
            ? [...acceptedTypes]
            : ['text']
        }
        enabled={!isDisabled}
        {...(foregroundTint !== undefined ? {foregroundTint} : null)}
        {...(backgroundTint !== undefined ? {backgroundTint} : null)}
        cornerRadius={
          cornerRadius !== undefined && cornerRadius >= 0 ? cornerRadius : -1
        }
        displayMode={displayMode}
        appearance={{colorScheme: appearance.colorScheme}}
        {...(accessibilityHint !== undefined
          ? {axHint: accessibilityHint}
          : null)}
        onPaste={(event: {nativeEvent: PasteEvent}) => {
          const value = pasteValueOf(event.nativeEvent);
          if (value !== null) {
            latest.current(value);
          }
        }}
        onIntrinsicSize={onIntrinsicSize}
      />
    );
  }
  NativePasteControlInner.displayName = 'AstryxPasteControl';
  return NativePasteControlInner;
}

let ready: React.ComponentType<NativePasteControlProps> | null | undefined;

/**
 * The system paste control over this binary's host view. Where the view is absent (Android, iOS before 16, the web,
 * Jest, an app without the package) it renders `fallback` (nothing by default) and reports
 * `onError({reason: 'no-native-view'})` once; `isNativePasteControlAvailable()` says which, so the library draws its own
 * button instead.
 */
export function NativePasteControl(
  props: NativePasteControlProps,
): React.JSX.Element | null {
  if (ready === undefined) {
    const Host = controlsHandles().NativePasteControl ?? null;
    ready = Host === null ? null : createNativePasteControl(Host);
  }
  const Component = ready;
  const isAbsent = Component === null || !isNativePasteControlAvailable();
  useReportNoNativeView(
    isAbsent,
    props.onError,
    'paste control',
    undefined,
    'controls',
  );
  if (isAbsent) {
    return props.fallback === undefined ? null : <>{props.fallback}</>;
  }
  return <Component {...props} />;
}

/** @internal Forgets the built component (tests swap the host). */
export function resetNativePasteControlForTesting(): void {
  ready = undefined;
}
registerTestingReset('NativePasteControl', resetNativePasteControlForTesting);
