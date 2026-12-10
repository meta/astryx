// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Codegen spec for the iOS symbol view (ios/symbols/AstryxSymbolView.mm): a UIImageView drawing the SF Symbol
 * `systemName` at `pointSize` with `weight`, tinted `symbolColor`, mirrored for right-to-left icons, and playing
 * `effect` (addSymbolEffect, behind iOS version checks) each time `effectTrigger` changes, or continuously while
 * `effectRepeat` is set. iOS only; Android keeps the theme masks (see the README).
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
  systemName?: string;
  pointSize?: CodegenTypes.WithDefault<CodegenTypes.Float, 17>;
  weight?: CodegenTypes.WithDefault<
    | 'ultraLight'
    | 'thin'
    | 'light'
    | 'regular'
    | 'medium'
    | 'semibold'
    | 'bold'
    | 'heavy'
    | 'black',
    'regular'
  >;
  symbolColor?: ColorValue;
  mirrored?: CodegenTypes.WithDefault<boolean, false>;
  effect?: CodegenTypes.WithDefault<
    | 'none'
    | 'bounce'
    | 'pulse'
    | 'variableColor'
    | 'scale'
    | 'wiggle'
    | 'rotate'
    | 'breathe'
    | 'drawOn'
    | 'drawOff',
    'none'
  >;
  effectTrigger?: CodegenTypes.WithDefault<CodegenTypes.Int32, 0>;
  effectRepeat?: CodegenTypes.WithDefault<boolean, false>;
}

/** This view's behaviour revision: the latest entry of the version history above (contracts.json reads it; the native revision tables agree). */
export const REVISION = 1;

export default codegenNativeComponent<NativeProps>(
  'AstryxSymbolView',
) as HostComponent<NativeProps>;
