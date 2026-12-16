// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * AstryxProvider (rn-library.md section 3.3; proposal B §1.4) — the library's theme root. Renders no view.
 * @input theme (generated ThemeDefinition; default core defaults), mode, fonts, icons, nativeTheme, components, textScaleOverride
 * @output AstryxContext for useAstryx(), createStyles() and the catalog Theme/MediaTheme wrappers
 * @position app root; nestable — a nested provider inherits every prop it does not set
 *
 * The root reads the colour scheme (`mode="system"`), the window width (adaptation layers), the text scale
 * and the system accessibility settings once; nested providers reuse the root's settings and width. Status
 * bar, root background and safe-area insets stay the app's (InsetsProvider is app-fed).
 */
import React, {useContext, useMemo} from 'react';
import {I18nManager, useColorScheme, useWindowDimensions} from 'react-native';
import type {IconAssetRegistry, NativeTheme} from '../icons/registry';
import type {ThemeComponentOverrides} from './componentOverrideTypes';
import {IconSetPrefetch} from '../platform/capabilities/icons';
import {
  hasInspectChannel,
  PreviewInspectBridge,
} from '../platform/inspect/previewBridge';
import {useSystemSettings} from '../platform/useSystemSettings';
import {shellFontRegistry} from '../shell/fonts';
import type {FontRegistry} from './fonts';
import {hostFontRegistry} from './internal/hostFonts';
import {defaultTheme} from './generated/defaultTheme';
import type {ThemeDefinition} from './generated/Tokens';
import {withTokenOverrides, type ThemeTokenOverrides} from './tokenOverrides';
import {
  AstryxContext,
  resolvedThemes,
  type AstryxContextValue,
  type AstryxStem,
  type MediaSide,
  type ModePreference,
} from './internal/state';
import {SheetModalScope} from '../BottomSheet/internal/modalHost';
import {PlatformAppearanceBridge} from '../platform/hosts/appearance';

export interface AstryxProviderProps {
  /** Default: the parent provider's theme, else core's default theme. */
  theme?: ThemeDefinition;
  /**
   * LIBRARY ADDITION: token values laid over `theme` (or the inherited theme) per mode, at runtime: an accent, radii or
   * any colour (theme/tokenOverrides.ts; `tokenOverridesFromCssVariables` reads core custom-property names).
   */
  tokens?: ThemeTokenOverrides;
  /** Upstream native-theme data: its icons and its `components` override layer. */
  nativeTheme?: NativeTheme;
  /**
   * Component overrides applied over the theme's and the native theme's (rules in the generated shape; DECISIONS I13).
   * Default: the parent provider's.
   */
  components?: ThemeComponentOverrides;
  /** Default: the parent's mode, else 'system'. */
  mode?: ModePreference;
  /**
   * The faces the app registered, family → weight → PostScript name (`fonts.ts`). Default: the parent provider's, else the
   * table a host published in this runtime before the bundle ran (the host app's Preview prelude: a previewed project
   * needs no `fonts` prop), else none (system faces).
   */
  fonts?: FontRegistry;
  icons?: IconAssetRegistry;
  /**
   * Test and doc-site only: forces the text scale `scaled()` metrics use instead of reading useWindowDimensions().fontScale,
   * and multiplies type in `textStyle()` (`typeScale`), compounding with the system size React Native applies; no caps.
   */
  textScaleOverride?: number;
  children: React.ReactNode;
}

export interface ProviderOverrides {
  theme?: ThemeDefinition | undefined;
  mode?: ModePreference | undefined;
  media?: MediaSide | null | undefined;
  fonts?: FontRegistry | undefined;
  icons?: IconAssetRegistry | undefined;
  nativeTheme?: NativeTheme | undefined;
  components?: ThemeComponentOverrides | undefined;
  textScaleOverride?: number | undefined;
  /** The provider's `tokens` overrides (already laid over `theme`), for the token paths they touch. */
  tokens?: ThemeTokenOverrides | undefined;
}

/** The token paths an override object touches (`{color: {accent: '#…'}}` → `color.accent`), sorted, each once. */
export function tokenOverridePaths(
  tokens: ThemeTokenOverrides | undefined,
): readonly string[] {
  if (tokens === undefined) {
    return [];
  }
  const paths = new Set<string>();
  const walk = (value: unknown, prefix: string) => {
    if (typeof value !== 'object' || value === null || Array.isArray(value)) {
      if (value !== undefined) {
        paths.add(prefix);
      }
      return;
    }
    for (const [key, inner] of Object.entries(value)) {
      walk(inner, prefix === '' ? key : `${prefix}.${key}`);
    }
  };
  walk(tokens.light, '');
  walk(tokens.dark, '');
  return [...paths].sort();
}

/**
 * The context value for a provider at this position: the parent's inputs (or the root's own reads) with the
 * given overrides. Shared by AstryxProvider, Theme and MediaTheme so every nesting behaves the same.
 */
export function useProviderValue(
  overrides: ProviderOverrides,
): AstryxContextValue {
  const parent = useContext(AstryxContext);
  const scheme = useColorScheme();
  const {width, fontScale} = useWindowDimensions();
  const settings = useSystemSettings(parent === null);
  // The parent's mode-independent inputs: the same object across the parent's mode changes, so a Light/Dark flip keeps this
  // provider's stem (and the values it resolved for each mode) too.
  const base = parent?.stem;
  const systemMode = scheme === 'dark' ? 'dark' : 'light';
  const modePreference =
    overrides.mode ?? parent?.inputs.modePreference ?? 'system';
  const textScaleOverride =
    overrides.textScaleOverride ?? base?.textScaleOverride;
  const stem = useMemo<AstryxStem>(
    () => ({
      theme: overrides.theme ?? base?.theme ?? defaultTheme,
      media:
        overrides.media !== undefined ? overrides.media : (base?.media ?? null),
      width: base?.width ?? width,
      textScale: textScaleOverride ?? fontScale,
      textScaleOverride,
      // No `fonts` anywhere up the tree: the table a host published before the bundle (the Preview prelude's), else the
      // registry the generated shell derived from the app's font files, when its pre-entry registered one
      // (src/shell/fonts.ts); undefined otherwise.
      fonts:
        overrides.fonts ??
        base?.fonts ??
        hostFontRegistry() ??
        shellFontRegistry(),
      icons: overrides.icons ?? base?.icons,
      nativeTheme: overrides.nativeTheme ?? base?.nativeTheme,
      components: overrides.components ?? base?.components,
      tokenOverridePaths:
        overrides.tokens === undefined
          ? (base?.tokenOverridePaths ?? [])
          : [
              ...new Set([
                ...(base?.tokenOverridePaths ?? []),
                ...tokenOverridePaths(overrides.tokens),
              ]),
            ],
      settings: base?.settings ?? settings,
      isRTL: base?.isRTL ?? I18nManager.isRTL,
    }),
    [
      overrides.theme,
      overrides.media,
      overrides.fonts,
      overrides.icons,
      overrides.nativeTheme,
      overrides.components,
      overrides.tokens,
      base,
      width,
      fontScale,
      textScaleOverride,
      settings,
    ],
  );
  // Both modes' values are kept per stem (state.ts `resolvedThemes`): a flip swaps a reference, and `useAstryx()` keeps
  // its identity per (theme inputs, mode).
  const resolved = useMemo(() => resolvedThemes(stem), [stem]);
  return resolved.value(modePreference, systemMode);
}

export function AstryxProvider({
  theme,
  tokens,
  nativeTheme,
  components,
  mode,
  fonts,
  icons,
  textScaleOverride,
  children,
}: AstryxProviderProps): React.JSX.Element {
  const parent = useContext(AstryxContext);
  const baseTheme = theme ?? parent?.inputs.theme ?? defaultTheme;
  const themed =
    tokens === undefined ? theme : withTokenOverrides(baseTheme, tokens);
  const value = useProviderValue({
    theme: themed,
    nativeTheme,
    components,
    mode,
    fonts,
    icons,
    textScaleOverride,
    tokens,
  });
  // Astryx Preview: inside a preview project whose host offers the inspector channel, the root provider records the
  // project's components for the host's inspector (platform/inspect/previewBridge). Never mounted in an ordinary app.
  // SheetModalScope: the drawn BottomSheets of this tree share one iOS window (BottomSheet/internal/modalHost).
  // The theme's icon masks go into the platform's icon cache as the theme is chosen, so a menu's icons are all in its
  // first frame (platform/capabilities/icons.tsx); nothing where the platform's icon view is not linked.
  return (
    <AstryxContext.Provider value={value}>
      <IconSetPrefetch sources={value.astryx.icons.sources()} />
      <PlatformAppearanceBridge>
        <SheetModalScope>
          {hasInspectChannel() ? (
            <PreviewInspectBridge>{children}</PreviewInspectBridge>
          ) : (
            children
          )}
        </SheetModalScope>
      </PlatformAppearanceBridge>
    </AstryxContext.Provider>
  );
}
