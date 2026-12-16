// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The bars' side of the theme's platform rules (docs/architecture/proposals/neutral-mobile-sizing.md). On iOS and
 * Android, Neutral's control heights are sm/md/lg 28/36/44, Button's md is 34.333 on iOS (40 on Android), and its text
 * roles take the theme's touch values at every width (the `{when: {platform}}` adaptations the theme generator resolves from
 * scripts/theme/platform-rules.mjs); the header and the tab bar keep the theme's shared phone
 * values either way. The drawn AppHeader, the stack's search row and the tab bars' bottom accessories render inside
 * `CoreSizeScope`, so what a bar holds (its titles, an app's buttons and search field in it) draws at the theme's phone
 * sizes and type without the platform rule, at every width (a wide iPad's bars keep the phone values too).
 * `CoreSizeScope` is public (package root and `./theme`) for bars an app draws itself.
 */
import React, {useContext, useMemo} from 'react';
import {useProviderValue} from '../theme/AstryxProvider';
import type {ThemeDefinition, TokenAdaptation} from '../theme/generated/Tokens';
import {
  AstryxContext,
  adaptationPlatform,
  type AdaptationPlatform,
} from '../theme/internal/state';

const stripped = new WeakMap<ThemeDefinition, ThemeDefinition>();

/** `theme` without its platform rules (a token-overridden copy keeps the rules, and loses them here); the same theme when it has none. */
export function withoutPlatformAdaptations(
  theme: ThemeDefinition,
): ThemeDefinition {
  if (!theme.adaptations.some(rule => rule.when.platform !== undefined)) {
    return theme;
  }
  const cached = stripped.get(theme);
  if (cached) {
    return cached;
  }
  const out: ThemeDefinition = {
    ...theme,
    adaptations: theme.adaptations.filter(
      rule => rule.when.platform === undefined,
    ),
  };
  stripped.set(theme, out);
  return out;
}

/** A rule's condition without its width bound (every other field kept). */
function withoutWidth(when: TokenAdaptation['when']): TokenAdaptation['when'] {
  return {
    ...(when.pointer !== undefined ? {pointer: when.pointer} : null),
    ...(when.platform !== undefined ? {platform: when.platform} : null),
  };
}

const barThemes = new WeakMap<
  ThemeDefinition,
  Map<AdaptationPlatform, ThemeDefinition>
>();

/**
 * The theme the bars draw with on `platform`: the same theme when it has no platform rule; otherwise without its platform
 * rules, and, when one of them names `platform` (it holds there at every width), with the width bounds of the other rules
 * lifted, so the bars keep the theme's phone values at every width as the platform rule does (an iPad wider than the
 * phone rule's bound does not fall back to the desktop sizes).
 */
export function barScopeTheme(
  theme: ThemeDefinition,
  platform: AdaptationPlatform = adaptationPlatform(),
): ThemeDefinition {
  const core = withoutPlatformAdaptations(theme);
  if (
    core === theme ||
    !theme.adaptations.some(rule => rule.when.platform === platform)
  ) {
    return core;
  }
  let byPlatform = barThemes.get(theme);
  const cached = byPlatform?.get(platform);
  if (cached) {
    return cached;
  }
  const out: ThemeDefinition = {
    ...core,
    adaptations: core.adaptations.map(rule =>
      rule.when.widthBelow === undefined
        ? rule
        : {...rule, when: withoutWidth(rule.when)},
    ),
  };
  if (byPlatform === undefined) {
    byPlatform = new Map();
    barThemes.set(theme, byPlatform);
  }
  byPlatform.set(platform, out);
  return out;
}

function CoreSizes({
  theme,
  children,
}: {
  theme: ThemeDefinition;
  children: React.ReactNode;
}): React.JSX.Element {
  const value = useProviderValue({theme});
  return (
    <AstryxContext.Provider value={value}>{children}</AstryxContext.Provider>
  );
}

/**
 * Its subtree draws at the theme's phone sizes and type without the platform rules, at every width (everything else, the
 * mode and the app's token overrides included, is inherited). Renders its children as they are when the theme has no
 * platform rule. Wrap a header, tab bar or toolbar the app draws itself to keep the size the library's own bars keep:
 * `<CoreSizeScope><MyTabBar /></CoreSizeScope>`.
 */
export function CoreSizeScope({
  children,
}: {
  children: React.ReactNode;
}): React.JSX.Element {
  const theme = useContext(AstryxContext)?.inputs.theme;
  const bars = useMemo(
    () => (theme === undefined ? undefined : barScopeTheme(theme)),
    [theme],
  );
  if (theme === undefined || bars === undefined || bars === theme) {
    return <>{children}</>;
  }
  return <CoreSizes theme={bars}>{children}</CoreSizes>;
}
