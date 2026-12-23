// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * usePresentation: how a control resolves its `presentation` prop against the provider's `nativePresentation` default
 * and the platform's native controls (controls.ts explains the seam and the vocabulary; hosts/controls.tsx reads the
 * controls capability).
 *
 *   const presentation = usePresentation('Button', props.presentation);   // 'native' | 'default'
 *   const NativeButton = useNativeControl('Button');                      // the platform's control, mapped (native only)
 *
 * The effective value is the prop, else the provider's entry for the control, else its `'all'`/`'none'`, else the
 * theme's own default (ThemeDefinition `native.presentation`: iOS Default asks for `'all'`), else the component's own default (`componentDefault`, e.g. the date family's library default `adaptive-bottom-sheet`), else `default`. Then:
 *   `native`           → native where the platform has a host for the control here; else default + one development warning;
 *   `adaptive-native`  → native where supported; else default, silently;
 *   anything else      → default (the component's own surface: `default`, `popover`, `bottom-sheet`, …).
 * Under the provider's `isPlatformEnabled={false}` every control is default (`fallback: 'off'`).
 */
import React from 'react';
import {useCapabilities} from '../capabilities/context';
import {isNativeControlAvailable, nativeControl} from '../hosts/controls';
import type {
  NativeControlName,
  NativeControlPropsMap,
  ResolvedPresentation,
  SeamPresentation,
} from './controls';
import {NATIVE_CONTROL_NAMES} from './controls';
import {useAstryxContextValue} from '../../theme/internal/state';
import {
  providerPresentation,
  withThemeDefault,
  type NativePresentationState,
} from './state';

export {isNativeControlAvailable} from '../hosts/controls';

/**
 * Why a control that asked for native draws: `off` (the provider's `isPlatformEnabled={false}`), `unavailable` (no
 * native host for the control here: the controls package is not installed, its view is not registered — Jest, the web,
 * an older binary — or the OS has no equivalent).
 */
export type PresentationFallback = 'none' | 'off' | 'unavailable';

export interface PresentationResolution {
  readonly presentation: ResolvedPresentation;
  /** The effective value after the prop, the provider and the component default. */
  readonly effective: SeamPresentation;
  /** The effective value asks for the OS control (`native` or `adaptive-native`). */
  readonly wantsNative: boolean;
  /** Set when native was asked for and could not be met. */
  readonly fallback: PresentationFallback;
  /** The fallback deserves a development warning (`native`, never `adaptive-native`). */
  readonly warns: boolean;
}

export interface ResolvePresentationOptions {
  /** The provider's `isPlatformEnabled` (default true). */
  readonly isPlatformEnabled?: boolean;
  /** The component's own default for an omitted prop and provider entry (default `default`). */
  readonly componentDefault?: SeamPresentation;
}

/** The pure resolution behind usePresentation (tests and the doc site's status rows use it directly). */
export function resolvePresentation(
  control: NativeControlName,
  presentation: SeamPresentation | undefined,
  state: NativePresentationState,
  {
    isPlatformEnabled = true,
    componentDefault = 'default',
  }: ResolvePresentationOptions = {},
): PresentationResolution {
  const effective: SeamPresentation =
    presentation ?? providerPresentation(state, control) ?? componentDefault;
  if (effective !== 'native' && effective !== 'adaptive-native') {
    return {
      presentation: 'default',
      effective,
      wantsNative: false,
      fallback: 'none',
      warns: false,
    };
  }
  if (!isPlatformEnabled) {
    return {
      presentation: 'default',
      effective,
      wantsNative: true,
      fallback: 'off',
      warns: effective === 'native',
    };
  }
  if (isNativeControlAvailable(control)) {
    return {
      presentation: 'native',
      effective,
      wantsNative: true,
      fallback: 'none',
      warns: false,
    };
  }
  return {
    presentation: 'default',
    effective,
    wantsNative: true,
    fallback: 'unavailable',
    warns: effective === 'native',
  };
}

const warned = new Set<NativeControlName>();

/** Test seam: let every control warn again. */
export function resetPresentationWarnings(): void {
  warned.clear();
}

function warnOnce(
  control: NativeControlName,
  fallback: PresentationFallback,
): void {
  if (!__DEV__ || warned.has(control)) {
    return;
  }
  warned.add(control);
  const why =
    fallback === 'off'
      ? 'the platform is off (AstryxCapabilitiesProvider isPlatformEnabled={false})'
      : 'the platform has no native host for it here (the controls package is not installed, its view is not registered — Jest, the web, an older binary — or this OS has no equivalent)';
  console.warn(
    `Astryx: ${control} asked for presentation 'native', but ${why}; showing the default Astryx ${control}. Opt in the platform's controls capability (@astryxdesign/react-native) and render AstryxAppRoot (or NativeHostsProvider) to get the OS control.`,
  );
}

/** The provider's native-presentation state with the current theme's own default under it. */
export function useNativePresentationState(): NativePresentationState {
  const {nativePresentation} = useCapabilities();
  const theme = useAstryxContextValue().inputs.theme.native?.presentation;
  return React.useMemo(
    () => withThemeDefault(nativePresentation, theme),
    [nativePresentation, theme],
  );
}

/** `'native'` or `'default'` for `control` in this subtree (see the file comment). */
export function usePresentation(
  control: NativeControlName,
  presentation?: SeamPresentation,
  componentDefault?: SeamPresentation,
): ResolvedPresentation {
  const {isPlatformEnabled} = useCapabilities();
  const nativePresentation = useNativePresentationState();
  const resolution = resolvePresentation(
    control,
    presentation,
    nativePresentation,
    {
      isPlatformEnabled,
      ...(componentDefault !== undefined ? {componentDefault} : null),
    },
  );
  React.useEffect(() => {
    if (resolution.warns) {
      warnOnce(control, resolution.fallback);
    }
  }, [control, resolution.warns, resolution.fallback]);
  return resolution.presentation;
}

/** The library's component over the platform's native control for `control`, or null (platform off, no package, or no host for it). */
export function useNativeControl<K extends keyof NativeControlPropsMap>(
  control: K,
): React.ComponentType<NativeControlPropsMap[K]> | null {
  const {isPlatformEnabled} = useCapabilities();
  if (!isPlatformEnabled) {
    return null;
  }
  return nativeControl(control);
}

/** One control's state in this subtree, for status rows (the doc site's Labs → Presentation). */
export interface NativeControlStatus {
  readonly control: NativeControlName;
  /** The provider's (or the theme's) presentation for an omitted prop (undefined: the component's own default). */
  readonly provider: SeamPresentation | undefined;
  /** A native host exists here now (and the platform is on). */
  readonly available: boolean;
}

/** Every control's provider presentation and availability in this subtree. */
export function useNativePresentationStatus(): readonly NativeControlStatus[] {
  const {isPlatformEnabled} = useCapabilities();
  const nativePresentation = useNativePresentationState();
  return React.useMemo(
    () =>
      NATIVE_CONTROL_NAMES.map(control => ({
        control,
        provider: providerPresentation(nativePresentation, control),
        available: isPlatformEnabled && isNativeControlAvailable(control),
      })),
    [isPlatformEnabled, nativePresentation],
  );
}
