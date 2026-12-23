// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The provider's native-presentation state (no imports from the provider, so capabilities/context.tsx can hold it
 * without an import cycle).
 */
import type {ThemeNativePresentation} from '../../theme/themeNative';
import type {
  NativeControlName,
  NativePresentationPreference,
  SeamPresentation,
} from './controls';

/**
 * The provider's opt-ins after nesting: `every` from the nearest `'all'` (adaptive-native) or `'none'` (default), and
 * the named entries of every map below it (a child's entry wins over its parent's).
 */
export interface NativePresentationState {
  readonly every: 'adaptive-native' | 'default' | undefined;
  /** A control's entry: the provider's ControlPresentation, or a theme's date-family surface (SeamPresentation). */
  readonly named: Readonly<
    Partial<Record<NativeControlName, SeamPresentation>>
  >;
}

export const DEFAULT_NATIVE_PRESENTATION: NativePresentationState =
  Object.freeze({every: undefined, named: Object.freeze({})});

/** A nested provider's preference applied over its parent's state. */
export function mergeNativePresentation(
  parent: NativePresentationState,
  preference: NativePresentationPreference | undefined,
): NativePresentationState {
  if (preference === undefined) {
    return parent;
  }
  if (preference === 'all') {
    return {every: 'adaptive-native', named: {}};
  }
  if (preference === 'none') {
    return {every: 'default', named: {}};
  }
  return {every: parent.every, named: {...parent.named, ...preference}};
}

/**
 * A theme's own native-presentation default (ThemeDefinition `native.presentation`, iOS Default) under the provider's
 * state: the provider's `'all'`/`'none'` replaces the theme's choice outright, the provider's named entries win over the
 * theme's, and the theme fills in what the provider leaves unsaid.
 */
export function withThemeDefault(
  state: NativePresentationState,
  theme: ThemeNativePresentation | undefined,
): NativePresentationState {
  if (theme === undefined || state.every !== undefined) {
    return state;
  }
  if (theme === 'all') {
    return {every: 'adaptive-native', named: state.named};
  }
  if (theme === 'none') {
    return {every: 'default', named: state.named};
  }
  return {
    every: undefined,
    named: {
      ...(theme as Readonly<
        Partial<Record<NativeControlName, SeamPresentation>>
      >),
      ...state.named,
    },
  };
}

/** The provider's presentation for `control`, or undefined when the provider says nothing about it. */
export function providerPresentation(
  state: NativePresentationState,
  control: NativeControlName,
): SeamPresentation | undefined {
  return state.named[control] ?? state.every;
}
