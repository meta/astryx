// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Icon resolution (rn-library.md section 3.5). Order:
 *   1. the provider's `icons[assetName]`, where `assetName` comes from the native theme's icon entry;
 *   2. the provider's `icons[name]`;
 *   3. the glyph table (src/icons/glyphs.ts): the theme's own glyph where it differs, else the shared Lucide table —
 *      every built-in name, for every theme (the shared table is the icon set of a theme that declares none; a theme
 *      replaces single glyphs through `THEME_ICON_GLYPHS`, generated from its icon registry);
 *   4. undefined — the Icon component throws `Astryx has no icon named "<name>"` in development and renders
 *      nothing in release. Never a web icon.
 *
 * `default` (core token defaults: the internal base layer with no provider) and `iosDefault` (the library's own iOS theme,
 * which draws SF Symbols through the Symbols engine where a name has one) read the shared table like every theme.
 */
import type {ImageSourcePropType} from 'react-native';
import {themeGlyph} from './glyphs';
import type {
  IconAssetRegistry,
  IconName,
  IconResolver,
  NativeTheme,
  ResolvedIcon,
} from './registry';

export interface IconResolverInput {
  readonly icons?: IconAssetRegistry | undefined;
  readonly nativeTheme?: NativeTheme | undefined;
  readonly themeName: string;
}

const image = (source: ImageSourcePropType): ResolvedIcon => ({
  kind: 'image',
  source,
});

export function createIconResolver({
  icons,
  nativeTheme,
  themeName,
}: IconResolverInput): IconResolver {
  // One list per resolver (a stable identity, so the prefetch effect runs once per registry change).
  let sources: ReadonlyArray<ImageSourcePropType> | undefined;
  return {
    resolve(name: IconName): ResolvedIcon | undefined {
      const entry = nativeTheme?.icons?.[name];
      if (entry?.assetName !== undefined) {
        const asset = icons?.[entry.assetName];
        // A native entry naming an unregistered asset behaves like a missing icon.
        return asset === undefined ? undefined : image(asset);
      }
      const registered = icons?.[name];
      if (registered !== undefined) {
        return image(registered);
      }
      const glyph = themeGlyph(name, themeName);
      return glyph === undefined ? undefined : {kind: 'glyph', glyph};
    },
    sources() {
      if (sources === undefined) {
        sources = Object.values(icons ?? {});
      }
      return sources;
    },
  };
}

/** The development-build message for an unresolved icon, shared so every caller words it the same. */
export function missingIconMessage(
  name: string,
  nativeTheme?: NativeTheme,
): string {
  const asset = nativeTheme?.icons?.[name as IconName]?.assetName;
  return asset === undefined
    ? `Astryx has no icon named "${name}"`
    : `Astryx has no icon asset named "${asset}" (for icon "${name}")`;
}
