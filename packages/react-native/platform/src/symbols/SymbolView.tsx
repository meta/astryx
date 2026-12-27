// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * `SymbolView`: an SF Symbol drawn by UIKit (`ios/symbols/AstryxSymbolView.mm`), for direct use with a symbol
 * name, point size, weight, colour and an optional symbol effect. The Astryx icon vocabulary (icon name → symbol name
 * and its minimum iOS) is the library's (`PlatformSymbol`); this view takes the symbol name itself.
 *
 * iOS only: Android has no symbol view (the library keeps its theme masks there), and `isSymbolViewAvailable()` is
 * false off iOS. Engine: the view is simulated and draws the symbol's name as a glyph placeholder. @platform ios
 */
import React from 'react';
import {Platform} from 'react-native';
import type {ColorValue, StyleProp, ViewProps, ViewStyle} from 'react-native';
import {AstryxPlatform} from '../platform';
import {handles} from '../nativeHandles';
import {useReportNoNativeView, type AbsentViewProps} from '../absentView';
import {reportUnknownProps} from '../warnings';

export const SYMBOL_VIEW_NAME = 'AstryxSymbolView';

export type SymbolWeight =
  | 'ultraLight'
  | 'thin'
  | 'light'
  | 'regular'
  | 'medium'
  | 'semibold'
  | 'bold'
  | 'heavy'
  | 'black';

/** Symbol effects (iOS 17: bounce, pulse, variableColor, scale; iOS 18: wiggle, rotate, breathe; iOS 26: drawOn, drawOff). */
export type SymbolEffectKind =
  | 'bounce'
  | 'pulse'
  | 'variableColor'
  | 'scale'
  | 'wiggle'
  | 'rotate'
  | 'breathe'
  | 'drawOn'
  | 'drawOff';

export interface SymbolEffect {
  readonly kind: SymbolEffectKind;
  /** Plays once each time this value changes (a counter or a toggled boolean). */
  readonly trigger?: number | boolean;
  /** Repeats while mounted instead of playing once. */
  readonly repeat?: boolean;
}

export interface SymbolViewProps
  extends Omit<ViewProps, 'children'>, AbsentViewProps {
  /** The SF Symbol name (`checkmark.circle.fill`). */
  readonly symbolName: string;
  /** The point size (the icon's side). */
  readonly size: number;
  readonly color: ColorValue;
  readonly weight?: SymbolWeight;
  readonly effect?: SymbolEffect;
  /**
   * Flips the glyph for right-to-left (for symbols with a direction). A view prop, so it keeps React Native's
   * verb-phrase spelling (`is*` is for result fields, hook state and module methods).
   */
  readonly mirrored?: boolean;
  readonly style?: StyleProp<ViewStyle>;
}

/** Counts changes of a discrete effect trigger, so the native view sees a new Int32 each time it should play. */
export function useTriggerCount(trigger: number | boolean | undefined): number {
  const state = React.useRef({last: trigger, count: 0});
  if (state.current.last !== trigger) {
    state.current.last = trigger;
    state.current.count += 1;
  }
  return state.current.count;
}

/** Whether the symbol view is linked here (iOS with the pod). */
export function isSymbolViewAvailable(): boolean {
  return Platform.OS === 'ios' && AstryxPlatform.isRegistered(SYMBOL_VIEW_NAME);
}

/** The running iOS major version (0 elsewhere), for a symbol's minimum. */
export function iosMajorVersion(): number {
  return Platform.OS === 'ios'
    ? Number.parseFloat(String(Platform.Version)) || 0
    : 0;
}

/**
 * The symbol. Where the view is absent (Android, the web, Jest, an app without the pod) it renders `fallback` (nothing by
 * default) and reports `onError({reason: 'no-native-view'})` once (the absent-view contract, src/result.ts).
 */
export function SymbolView(props: SymbolViewProps): React.JSX.Element | null {
  if (__DEV__) {
    reportUnknownProps('SymbolView', props);
  }
  return SymbolViewContent(props);
}

/** @internal SymbolView without the unknown-props check: for a library entry that checked its own props first. */
export function SymbolViewContent(
  props: SymbolViewProps,
): React.JSX.Element | null {
  const {
    symbolName,
    size,
    color,
    weight = 'regular',
    effect,
    mirrored: mirroredProp,
    fallback,
    onError,
    ...rest
  } = props;
  let mirrored = mirroredProp;
  const count = useTriggerCount(effect?.trigger);
  const Host = handles().SymbolView;
  const isAbsent = Host === null || !isSymbolViewAvailable();
  useReportNoNativeView(isAbsent, onError, 'symbol view');
  if (isAbsent) {
    return fallback === undefined ? null : <>{fallback}</>;
  }
  return (
    <Host
      {...rest}
      systemName={symbolName}
      pointSize={size}
      weight={weight}
      symbolColor={color}
      mirrored={mirrored === true}
      effect={effect?.kind ?? 'none'}
      effectTrigger={count}
      effectRepeat={effect?.repeat === true}
    />
  );
}
