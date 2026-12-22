// Copyright (c) Meta Platforms, Inc. and affiliates.
/**
 * A stack screen's own `appearance`. The router does two things with it; the native screen
 * does the rest (its bar, status/navigation bars, the tab bar, the background, presented surfaces, inside the
 * transitions):
 * - its content (the screen's tree, its header slots, its drawn header, the modal routes it presents) draws in that
 *   mode: a nested theme scope (the provider's value in that mode and the platform appearance), which renders no view
 *   and keeps every other theme input. Every screen has the scope, with or without an appearance, so the tree keeps one
 *   shape: a screen whose appearance comes or goes (an app that sets it once its saved choice or a link is read) is
 *   updated in place, never remounted — a remount gave the native host a new screen for the same route and made it
 *   rebuild the stack;
 * - its options are resolved again inside that provider: an options function is called with the screen's theme
 *   (`({theme}) => …`, `themed(…)`), and the option sets of `useNavigationOptions()` given as they are are read in it, so
 *   every theme-derived value (the app's own included) takes the screen's mode. A plain value is the app's and is kept as
 *   given. In development a plain colour that is the other mode's theme colour is pointed out once: it stays in that
 *   mode, which is right only for a fixed colour.
 */
import React, {useMemo} from 'react';
import {StyleSheet} from 'react-native';
import {platformInfoHandle} from '../../../platform/src/platformInfo/handle';
import {
  hasContractFeature,
  warnMissingContractFeature,
} from '../../../platform/src/revisionEpoch';
import {isAndroid, isIOS} from '../../platform/constants';
import type {ColorValue} from 'react-native';
import {PlatformAppearanceBridge} from '../../platform/hosts/appearance';
import {useProviderValue} from '../../theme/AstryxProvider';
import {AstryxContext} from '../../theme/internal/state';
import {useAstryx} from '../../theme/useAstryx';
import type {Astryx} from '../../theme/useAstryx';
import {chromeAppearance} from '../chrome/color';
import {stackOptions} from '../chrome/options';
import type {StackOptions} from './options';

export type ScreenAppearance = 'light' | 'dark';

/** The screen's appearance option, or undefined for anything else (an unknown value follows the host). */
export function screenAppearanceOf(
  options: StackOptions,
): ScreenAppearance | undefined {
  return options.appearance === 'light' || options.appearance === 'dark'
    ? options.appearance
    : undefined;
}

/**
 * Whether this binary carries the screen appearance (the named contract feature `screen-appearance` of
 * AstryxStackScreen, platform/contracts/features.json). Without a platform info module (a test without one) it is taken
 * as carried.
 */
function screenAppearanceSupported(): boolean {
  if ((!isIOS() && !isAndroid()) || platformInfoHandle() === null) {
    return true;
  }
  return hasContractFeature('AstryxStackScreen', 'screen-appearance');
}

/**
 * The screen's appearance where this binary carries it. A binary without the feature gets today's behaviour — the option
 * is ignored, content and chrome follow the app — said once (never a dark page under light chrome).
 */
export function supportedScreenAppearance(
  options: StackOptions,
): ScreenAppearance | undefined {
  const appearance = screenAppearanceOf(options);
  if (appearance === undefined) {
    return undefined;
  }
  if (screenAppearanceSupported()) {
    return appearance;
  }
  warnMissingContractFeature(
    'AstryxStackScreen',
    'screen-appearance',
    "a screen's `appearance` is ignored: the screen and its chrome follow the app's mode",
  );
  return undefined;
}

/**
 * The style the native screen is given for a screen's `appearance`, in the theme the screen draws in (`theme`: the
 * provider's value in that appearance). iOS: the theme's chrome appearance (`chromeAppearance`, from its page fill), as
 * the host's own `colorScheme` already is — the screen controller's style is what its navigation bar, search field, the
 * tab bar that follows it, and the native controls in its content draw in, so a dark-page theme in light appearance
 * (Gothic) gets dark chrome and controls instead of UIKit's light ones over its dark page. Android: the appearance as
 * given (its bars draw the theme's own colours). Pure.
 */
export function nativeScreenAppearance(
  appearance: ScreenAppearance | undefined,
  theme: Astryx,
): ScreenAppearance | undefined {
  if (appearance === undefined) {
    return undefined;
  }
  return isIOS() ? chromeAppearance(theme) : appearance;
}

/** The options without `appearance` (a binary without the feature is never sent it). */
export function withoutAppearance(options: StackOptions): StackOptions {
  if (options.appearance === undefined) {
    return options;
  }
  const rest = {...options};
  delete rest.appearance;
  return rest;
}

function sameColor(
  a: ColorValue | undefined,
  b: ColorValue | undefined,
): boolean {
  return (
    a !== undefined &&
    b !== undefined &&
    String(a).toLowerCase() === String(b).toLowerCase()
  );
}

const fill = (style: StackOptions['contentStyle']): ColorValue | undefined =>
  StyleSheet.flatten(style)?.backgroundColor;

/** The colour options a theme gives a stack (`stackOptions`), by the name a warning shows. Pure. */
function themeColors(
  options: StackOptions,
): ReadonlyArray<readonly [string, ColorValue | undefined]> {
  return [
    ['headerTintColor', options.headerTintColor],
    ['headerTitleStyle.color', options.headerTitleStyle?.color],
    ['headerLargeTitleStyle.color', options.headerLargeTitleStyle?.color],
    ['contentStyle.backgroundColor', fill(options.contentStyle)],
    ['headerStyle.backgroundColor', options.headerStyle?.backgroundColor],
    [
      'headerStyle.scrolledBackgroundColor',
      options.headerStyle?.scrolledBackgroundColor,
    ],
    [
      'headerStyle.scrolledBorderColor',
      options.headerStyle?.scrolledBorderColor,
    ],
  ];
}

/**
 * The colour options of `shown` (a screen's options resolved in its appearance) that still equal the outer theme's
 * `stackOptions` colour (`outer`) where the screen's theme gives another (`scoped`): plain values that stay in the other
 * mode. [] when none. Pure.
 */
export function otherModeColors(
  shown: StackOptions,
  outer: StackOptions,
  scoped: StackOptions,
): string[] {
  const outerColors = new Map(themeColors(outer));
  const scopedColors = new Map(themeColors(scoped));
  return themeColors(shown)
    .filter(
      ([name, value]) =>
        sameColor(value, outerColors.get(name)) &&
        !sameColor(outerColors.get(name), scopedColors.get(name)),
    )
    .map(([name]) => name);
}

const warnedColors = new Set<string>();

function warnOtherModeColors(
  routeName: string,
  appearance: ScreenAppearance,
  names: readonly string[],
): void {
  const fresh = names.filter(name => !warnedColors.has(`${routeName}:${name}`));
  if (fresh.length === 0) {
    return;
  }
  for (const name of fresh) {
    warnedColors.add(`${routeName}:${name}`);
  }
  const other = appearance === 'dark' ? 'light' : 'dark';
  console.warn(
    `[astryx] The stack screen "${routeName}" has appearance '${appearance}', but ${fresh.join(', ')} ${fresh.length === 1 ? 'is a plain value equal to' : 'are plain values equal to'} the ${other} theme's colour, so ${fresh.length === 1 ? 'it stays' : 'they stay'} ${other}. If ${fresh.length === 1 ? 'it comes' : 'they come'} from the theme, give the options as a function of the theme (options={({theme}) => …} or themed(…)) or as useNavigationOptions()'s set with your changes (nav.stack.with({…}) rather than a spread copy) so they are read in the screen's appearance.`,
  );
}

/** Tests: forget the warnings already given. */
export function resetScreenAppearanceWarningsForTesting(): void {
  warnedColors.clear();
}

/** The theme's `stackOptions` in the current provider's mode (memoised on the Astryx value). */
function useThemeStackOptions(): StackOptions {
  const a = useAstryx();
  return useMemo(() => stackOptions(a), [a]);
}

type ScopeProps = {
  appearance: ScreenAppearance | undefined;
  /** The screen's options as the navigator resolved them. */
  options: StackOptions;
  /** The screen's options resolved with another theme (Descriptor.optionsIn, or optionsNow for a leaving screen). */
  resolve: (theme: Astryx) => StackOptions;
  /** The outer theme's `stackOptions` (what the development check compares with). */
  outer: StackOptions;
  routeName: string;
  /** `theme`: the theme the screen draws in (the scope's: the screen's appearance, else the navigator's). */
  children: (shown: StackOptions, theme: Astryx) => React.ReactNode;
};

function Scoped({
  appearance,
  options,
  resolve,
  outer,
  routeName,
  children,
}: ScopeProps): React.JSX.Element {
  const theme = useAstryx();
  const scoped = useThemeStackOptions();
  if (appearance === undefined) {
    return <>{children(withoutAppearance(options), theme)}</>;
  }
  const shown = resolve(theme);
  if (__DEV__) {
    const names = otherModeColors(shown, outer, scoped);
    if (names.length > 0) {
      warnOtherModeColors(routeName, appearance, names);
    }
  }
  return <>{children(shown, theme)}</>;
}

/**
 * Renders `children` with the options the native screen and the content are given: in the screen's appearance (the
 * scope's theme in that mode; the options resolved in it), or as the navigator resolved them without one (the scope
 * inherits every input; no `appearance` key: a binary without the feature is never sent it). The scope is there in
 * both cases, so a change of appearance never changes the tree's shape (a different parent element would remount the
 * native screen under it).
 */
export function ScreenAppearanceScope(props: ScopeProps): React.JSX.Element {
  const value = useProviderValue({mode: props.appearance});
  return (
    <AstryxContext.Provider value={value}>
      <PlatformAppearanceBridge>
        <Scoped {...props} />
      </PlatformAppearanceBridge>
    </AstryxContext.Provider>
  );
}

/** The outer theme's `stackOptions` (what the development check of a screen with its own appearance compares with). */
export function useOuterStackOptions(): StackOptions {
  return useThemeStackOptions();
}
