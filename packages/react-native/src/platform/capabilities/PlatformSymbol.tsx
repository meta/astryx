// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * PlatformSymbol and Icon's symbol path. PlatformSymbol draws an Astryx icon name with the platform's `SymbolView` (SF
 * Symbols on iOS, through `@astryxdesign/react-native`) and renders `fallback` wherever the view is
 * absent, the platform is off, or the name has no faithful symbol (`SYMBOL_NAMES`, with the iOS version that
 * introduced it). Icon uses `useIconSymbolName` so it draws a platform symbol only where the provider's icon source is
 * `platform` for the current theme (opt-in, so icon fidelity can be compared), or the theme itself asks for platform
 * icons (ThemeDefinition `native.iconSource`, iOS Default).
 * Under Bold Text the weight steps up one (as SF Symbols follow the text weight); under Reduce Motion `effect` is dropped.
 */
import React from 'react';
import {Platform} from 'react-native';
import type {ColorValue, StyleProp, ViewProps, ViewStyle} from 'react-native';
import {
  isSymbolViewAvailable,
  SymbolViewContent,
} from '../../../platform/src/symbols/SymbolView';
import {reportUnknownProps} from '../../../platform/src/warnings';
import type {
  SymbolEffect,
  SymbolViewProps,
  SymbolWeight,
} from '../../../platform/src/index';
import {useAstryxContextValue} from '../../theme/internal/state';
import {useAstryx} from '../../theme/useAstryx';
import {
  iconSourceFor,
  probe,
  useCapabilities,
  usePlatformEnabled,
} from './context';
import {platformSymbolName} from './symbolNames';

const BOLDER: Readonly<Record<SymbolWeight, SymbolWeight>> = {
  ultraLight: 'thin',
  thin: 'light',
  light: 'regular',
  regular: 'semibold',
  medium: 'semibold',
  semibold: 'bold',
  bold: 'heavy',
  heavy: 'black',
  black: 'black',
};

/** What the library hands the platform's symbol view: an Astryx icon name, drawn at a size in dp, tinted. */
export interface PlatformSymbolProps extends Omit<ViewProps, 'children'> {
  /** An Astryx icon name (built-in, e.g. `close`, `chevronRight`), resolved through `SYMBOL_NAMES`. */
  readonly icon: string;
  /** Side of the square in dp (already text-scaled by the library). */
  readonly size: number;
  readonly color: ColorValue;
  readonly weight?: SymbolWeight;
  readonly effect?: SymbolEffect;
  /** Mirror for right-to-left layouts (the library decides which icons mirror). */
  readonly mirrored?: boolean;
  readonly style?: StyleProp<ViewStyle>;
  /** Drawn where no platform symbol draws `icon` (default: nothing). */
  readonly fallback?: React.ReactNode;
}

/** The running iOS major version, or null where it cannot be read (Jest, a platform without one): no version gate then. */
function iosMajor(): number | null {
  if (Platform.OS !== 'ios') {
    return null;
  }
  const major = Number.parseFloat(String(Platform.Version));
  return Number.isFinite(major) && major > 0 ? major : null;
}

/**
 * The SF Symbol name the platform draws for `icon` on this device, or null (no symbol for the name, or too old an iOS).
 * An unknown iOS version (Jest's mock has none) does not gate — deliberate, not a bug: the gate is for a real device
 * whose version is known; where it is not, the platform's `SymbolView` availability probe is the only test.
 */
export function platformSymbolFor(icon: string): string | null {
  const ios = platformSymbolName(icon)?.ios;
  if (ios === null || ios === undefined) {
    return null;
  }
  const major = iosMajor();
  return major !== null && major < ios.minIOS ? null : ios.name;
}

/** The SF Symbol name to draw `icon` with in this subtree, regardless of the icon-source preference; null for the fallback. */
export function usePlatformSymbolName(icon: string): string | null {
  const isPlatformEnabled = usePlatformEnabled();
  if (!isPlatformEnabled || !probe(isSymbolViewAvailable)) {
    return null;
  }
  return platformSymbolFor(icon);
}

/** Icon's question: the SF Symbol name to draw `icon` with under the provider's icon source for this theme, else null (masks). */
export function useIconSymbolName(
  icon: string,
  themeName: string,
): string | null {
  const {isPlatformEnabled, iconSource} = useCapabilities();
  const themeIconSource =
    useAstryxContextValue().inputs.theme.native?.iconSource;
  if (!isPlatformEnabled) {
    return null;
  }
  if (
    themeIconSource !== 'platform' &&
    iconSourceFor(iconSource, themeName) !== 'platform'
  ) {
    return null;
  }
  if (!probe(isSymbolViewAvailable)) {
    return null;
  }
  return platformSymbolFor(icon);
}

/** The props the platform's symbol view receives after the library's settings (Bold Text, Reduce Motion) apply. */
export function useSymbolViewProps(
  {
    icon,
    weight = 'regular',
    effect,
    ...rest
  }: Omit<PlatformSymbolProps, 'fallback'>,
  symbolName: string = icon,
): SymbolViewProps {
  const a = useAstryx();
  return {
    ...rest,
    symbolName,
    weight: a.isBoldText ? BOLDER[weight] : weight,
    ...(effect !== undefined && !a.isReduceMotion ? {effect} : null),
  };
}

export function PlatformSymbol(
  allProps: PlatformSymbolProps,
): React.JSX.Element {
  // Checked under this component's name; the symbol view it renders skips the check.
  reportUnknownProps('PlatformSymbol', allProps);
  const {fallback = null, ...props} = allProps;
  const symbolName = usePlatformSymbolName(props.icon);
  const viewProps = useSymbolViewProps(props, symbolName ?? props.icon);
  if (symbolName === null) {
    return <>{fallback}</>;
  }
  return <SymbolViewContent {...viewProps} />;
}
