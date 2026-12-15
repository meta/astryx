// Copyright (c) Meta Platforms, Inc. and affiliates.
/**
 * Icons for the native bars (tab items, bar items), platform-aware, through the same vocabulary as a symbol-drawn Icon
 * and the system menus (`SYMBOL_NAMES`):
 * - iOS: an Astryx glyph name with an SF Symbol goes as `{sf, glyph}` — the glyph stays as the fallback — unless the
 *   symbol needs a newer iOS than this device (`minIOS`), then `{glyph}` alone.
 * - Android: `{glyph}`, plus — when an icon set is given (`resolveIcon(icon, a.icons)`) — what the theme draws for that
 *   glyph: an app-registered image as `image` (the hosts load it as a tinted mask through core's icon cache, project
 *   boundary kept), or a built-in glyph's drawing as `scene` (its `VectorScene`, wire version 1, as JSON: the hosts draw
 *   it themselves through core's vector drawer at the bar's size — vector icons, no PNG masks; stack screen revision 8,
 *   tab screen revision 3; an older binary ignores it). The hosts fall back to the glyph name as an app drawable.
 * `{sf}` / `{image}` given by the app pass unchanged.
 */
import {Image, Platform} from 'react-native';
import {isIOS} from '../../platform/constants';
import {SYMBOL_NAMES} from '../../platform/capabilities/symbolNames';
import type {PlatformSymbolName} from '../../platform/capabilities/symbolNames';
import {ICON_MASK_PAINT, glyphScene} from '../../icons/glyphs';
import type {IconGlyph, IconWeight} from '../../icons/glyphs';
import type {NavigationIcon} from '../stack/options';

function iosMajor(): number | undefined {
  const version = Number.parseFloat(String(Platform.Version));
  return Number.isFinite(version) ? version : undefined;
}

/**
 * The theme's icon set (`useAstryx().icons`): what Android uses to turn a glyph name into what the native bar draws.
 * A resolved icon is an app-registered image (`kind: 'image'`, with a `source`: the bar loads it as a mask) or a built-in
 * vector glyph (`kind: 'glyph'`, with the `glyph`'s path data: the bar draws its scene).
 */
export type NavigationIconSet = {
  resolve: (
    name: never,
  ) => {kind?: string; source?: unknown; glyph?: unknown} | null | undefined;
};

type ResolvedThemeIcon =
  {kind?: string; source?: unknown; glyph?: unknown} | null | undefined;

/**
 * The scene JSON for a built-in glyph at a weight, serialised once per glyph object and weight: the bar tints the mask,
 * so the paint is the mask paint (`ICON_MASK_PAINT`); the weight is the theme's `native.iconWeight` (the hosts pass
 * it), else Lucide's regular, so a bold-icon theme's bar icons match its drawn chrome.
 */
const sceneJson = new WeakMap<IconGlyph, Map<IconWeight, string | undefined>>();
function glyphSceneJson(
  glyph: IconGlyph,
  weight: IconWeight,
): string | undefined {
  let byWeight = sceneJson.get(glyph);
  if (byWeight === undefined) {
    byWeight = new Map();
    sceneJson.set(glyph, byWeight);
  }
  if (byWeight.has(weight)) {
    return byWeight.get(weight);
  }
  const scene = glyphScene(glyph, ICON_MASK_PAINT, weight);
  const json = scene === null ? undefined : JSON.stringify(scene);
  byWeight.set(weight, json);
  return json;
}

/** Android: what the theme draws for the glyph — `{image}` for an app-registered image, `{scene}` for a built-in glyph — or nothing. */
function androidDrawing(
  glyph: string,
  icons: NavigationIconSet | undefined,
  weight: IconWeight,
): {image?: string; scene?: string} {
  if (!icons) {
    return {};
  }
  const resolved = (icons.resolve as (name: string) => ResolvedThemeIcon)(
    glyph,
  );
  if (!resolved) {
    return {};
  }
  if (resolved.kind === 'glyph') {
    const data = resolved.glyph as IconGlyph | undefined | null;
    const scene =
      data !== undefined && data !== null && Array.isArray(data.shapes)
        ? glyphSceneJson(data, weight)
        : undefined;
    return scene === undefined ? {} : {scene};
  }
  const source = resolved.source;
  if (source === undefined || source === null) {
    return {};
  }
  const image =
    Image.resolveAssetSource(
      source as Parameters<typeof Image.resolveAssetSource>[0],
    )?.uri || undefined;
  return image === undefined ? {} : {image};
}

/** The built-in glyph by its iOS symbol (`xmark` → `close`), built on first use; the first glyph wins a shared symbol. */
let glyphsBySymbol: Map<string, string> | undefined;

/** The built-in glyph whose iOS symbol is `sf`, for an icon given by its SF Symbol alone (the drawn chrome's too). */
export function glyphOfSymbol(sf: string): string | undefined {
  if (glyphsBySymbol === undefined) {
    glyphsBySymbol = new Map();
    for (const [glyph, names] of Object.entries(
      SYMBOL_NAMES as Readonly<Record<string, PlatformSymbolName | undefined>>,
    )) {
      const name = names?.ios?.name;
      if (name !== undefined && !glyphsBySymbol.has(name)) {
        glyphsBySymbol.set(name, glyph);
      }
    }
  }
  return glyphsBySymbol.get(sf);
}

/** `weight`: the theme's `native.iconWeight` for a built-in glyph's scene (Android); Lucide's regular when left out. */
export function resolveIcon(
  icon: NavigationIcon,
  icons?: NavigationIconSet,
  weight?: IconWeight,
): NavigationIcon;
export function resolveIcon(
  icon: NavigationIcon | undefined,
  icons?: NavigationIconSet,
  weight?: IconWeight,
): NavigationIcon | undefined;
export function resolveIcon(
  icon: NavigationIcon | undefined,
  icons?: NavigationIconSet,
  weight: IconWeight = 'regular',
): NavigationIcon | undefined {
  if (!icon || icon.image !== undefined) {
    return icon;
  }
  if (!isIOS()) {
    // Off iOS (Android; react-native-web tolerates it too): `sf` is iOS's, so an icon given as `{sf, glyph}` (or `{sf}`
    // alone, one of the built-in glyphs' symbols) draws the glyph: what the theme draws for it, when an icon set is given.
    // Before, an `sf` returned the icon untouched and Android drew nothing (the host app's address sheet: an invisible Cancel,
    // an "OPEN" text fallback).
    const glyph =
      icon.glyph ??
      (icon.sf !== undefined ? glyphOfSymbol(icon.sf) : undefined);
    if (glyph === undefined) {
      return icon;
    }
    return {
      ...(icon.sf !== undefined ? {sf: icon.sf} : null),
      glyph,
      ...androidDrawing(glyph, icons, weight),
    };
  }
  if (icon.sf !== undefined || icon.glyph === undefined) {
    return icon;
  }
  const symbols = SYMBOL_NAMES as Readonly<
    Record<string, PlatformSymbolName | undefined>
  >;
  const ios = Object.prototype.hasOwnProperty.call(symbols, icon.glyph)
    ? symbols[icon.glyph]?.ios
    : undefined;
  const version = iosMajor();
  if (!ios || (version !== undefined && ios.minIOS > version)) {
    return {glyph: icon.glyph};
  }
  return {sf: ios.name, glyph: icon.glyph};
}
