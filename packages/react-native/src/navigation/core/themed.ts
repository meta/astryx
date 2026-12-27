// Copyright (c) Meta Platforms, Inc. and affiliates.
/**
 * Navigation options read from the Astryx theme where they are used. An options input is a plain value (the app's,
 * never rewritten) or a function of `{route, navigation, theme}`; `theme` is the Astryx value of the scope the options
 * resolve in: the navigator's, or a stack screen's own `appearance` (the screen's nested provider). A function that reads
 * its colours from `theme` therefore gives a dark screen its dark values whatever the app's mode.
 *
 *   <Stack.Navigator screenOptions={({theme}) => ({headerStyle: {backgroundColor: theme.tokens.color.backgroundSurface}})}>
 *   <Stack.Navigator screenOptions={themed(stackOptions)}>
 *   <Stack.Navigator screenOptions={nav.stack}>                          // useNavigationOptions(): the same, memoised
 *   <Stack.Navigator screenOptions={nav.stack.with({headerShown: false})}> // the same, with the app's changes on top
 *
 * `themed(fromTheme)` is that function form for a helper that takes the theme first (`stackOptions`, `tabOptions`,
 * `sheetOptions`, or the app's own). The option sets `useNavigationOptions()` returns are theme option sets: used as an
 * input, they are read again in the scope they resolve in. To change some options, call `.with(changes)`: it returns a
 * theme option set too (the changes kept as given on top of the theme's options, read again in each scope). A spread
 * copy (`{...nav.stack, title}`) is a plain value, kept as given in every scope.
 */
import type {Astryx} from '../../theme/useAstryx';

const THEME_SOURCE = Symbol.for('astryx.navigation.themeSource');

type ThemeSource = {
  readonly fromTheme: (theme: Astryx) => object;
  readonly theme: Astryx;
};

/** Options read from the theme of the scope they resolve in (an options input: `screenOptions`, `options`). */
export function themed<Options extends object>(
  fromTheme: (theme: Astryx) => Options,
): (args: {theme: Astryx}) => Options {
  return ({theme}) => fromTheme(theme);
}

/**
 * Options read from the theme of the scope they resolve in, with the app's changes on top: `useNavigationOptions().stack`,
 * `.tabs` and `.sheet`. Used as an options input as it is, the set is read again in the scope it resolves in (a stack
 * screen's own `appearance` included). `with(changes)` returns such a set with `changes` on top (shallow, as a spread;
 * `changes` are plain values, kept as given in every scope). A spread copy is a plain value.
 */
export type ThemeOptionSet<Options extends object> = Options & {
  /** This set with `changes` on top: still read in the scope it resolves in (unlike a spread copy). */
  readonly with: (changes: Options) => ThemeOptionSet<Options>;
};

/**
 * @internal `value`, which `fromTheme(theme)` returned, as a theme option set: marked with its source and given `with`
 * (neither enumerable: a copy is a plain value). Pure apart from the properties on the object it returns.
 */
export function withThemeSource<Options extends object>(
  value: Options,
  fromTheme: (theme: Astryx) => Options,
  theme: Astryx,
): ThemeOptionSet<Options> {
  Object.defineProperty(value, THEME_SOURCE, {
    value: {fromTheme, theme} satisfies ThemeSource,
    enumerable: false,
    configurable: true,
  });
  const extend = (changes: Options): ThemeOptionSet<Options> => {
    const fromThemeWithChanges = (scope: Astryx): Options => ({
      ...fromTheme(scope),
      ...changes,
    });
    return withThemeSource(
      fromThemeWithChanges(theme),
      fromThemeWithChanges,
      theme,
    );
  };
  Object.defineProperty(value, 'with', {
    value: extend,
    enumerable: false,
    configurable: true,
  });
  return value as ThemeOptionSet<Options>;
}

function themeSourceOf(value: unknown): ThemeSource | undefined {
  if (value === null || typeof value !== 'object') {
    return undefined;
  }
  return (value as {[THEME_SOURCE]?: ThemeSource})[THEME_SOURCE];
}

/**
 * @internal A plain options input as it reads with `theme`: an option set carrying its source is read again from it when
 * `theme` is not the one it was made with; anything else is itself.
 */
export function inTheme<Options extends object>(
  value: Options,
  theme: Astryx,
): Options {
  const source = themeSourceOf(value);
  if (source === undefined || source.theme === theme) {
    return value;
  }
  return source.fromTheme(theme) as Options;
}
