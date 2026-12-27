// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Icon names and registries (rn-library.md section 3.5; proposal B §4). An icon slot takes a shared
 * semantic name (`BuiltinIconName`) or a namespaced `<library>:<name>`. Built-in names draw vector glyphs through the
 * platform's vector view (src/icons/glyphs.ts; the PNG masks of the first releases are gone); an app registers images
 * for its own names; platform symbols (SF Symbols) are opt-in per theme.
 * The built-in names are core's 29 (`CORE_ICON_NAMES`, generated from core's IconName union) followed by the
 * library's addition names (`ADDITION_ICON_NAMES`, LIBRARY ADDITION, gap wave 2: everyday glyphs core does not
 * define, drawn from Lucide like core's theme registries; scripts/theme/icon-additions.mjs).
 */
import type {ImageSourcePropType} from 'react-native';
import type {ThemeComponentOverrides} from '../theme/componentOverrideTypes';
import type {IconGlyph} from './generated/iconPaths';
import {ADDITION_ICON_NAMES} from './generated/additionIconNames';
import {BUILTIN_ICON_NAMES as CORE_ICON_NAMES} from './generated/builtinIconNames';

export {ADDITION_ICON_NAMES, CORE_ICON_NAMES};
/** Core's semantic icon names (IconName of @astryxdesign/core). */
export type CoreIconName = (typeof CORE_ICON_NAMES)[number];
/** LIBRARY ADDITION: icon names core does not define (plus, reply, play, …); every theme's mask set draws them. */
export type AdditionIconName = (typeof ADDITION_ICON_NAMES)[number];
export type BuiltinIconName = CoreIconName | AdditionIconName;
/** Every built-in name: core's, then the library's additions. */
export const BUILTIN_ICON_NAMES: ReadonlyArray<BuiltinIconName> = [
  ...CORE_ICON_NAMES,
  ...ADDITION_ICON_NAMES,
];
export type IconName = BuiltinIconName | `${string}:${string}`;
/** App-registered images by asset name (or by icon name), passed to `AstryxProvider icons`. */
export type IconAssetRegistry = Readonly<Record<string, ImageSourcePropType>>;
/** A built-in name resolves to a vector glyph (the theme's, or the shared table's); an app-registered asset to an image. */
export type ResolvedIcon =
  | {readonly kind: 'glyph'; readonly glyph: IconGlyph}
  | {readonly kind: 'image'; readonly source: ImageSourcePropType};
export interface IconResolver {
  /** Provider asset → theme icon → undefined. The Icon component throws in development on undefined. */
  resolve(name: IconName): ResolvedIcon | undefined;
  /**
   * Every image this resolver can answer with (the provider's registered assets; the built-in glyphs are vectors and
   * need no prefetch), one list per resolver, for the icons engine's prefetch (platform/capabilities/icons.tsx).
   */
  sources(): ReadonlyArray<ImageSourcePropType>;
}

/** One platform-entry icon from upstream `defineNativeTheme` data. v1 reads `assetName` only; symbols are phase 2. */
export interface NativeIconEntry {
  readonly assetName?: string;
  readonly systemName?: string;
  readonly materialSymbol?: string;
}
/**
 * The part of an upstream native theme entry the library reads (rn-library.md D16): its icons and its component-override
 * layer (DECISIONS I13), applied after the theme's own overrides and before the provider's `components`. Typed structurally.
 */
export interface NativeTheme {
  readonly icons?: Readonly<Partial<Record<IconName, NativeIconEntry>>>;
  readonly components?: ThemeComponentOverrides;
}

export function isBuiltinIconName(name: string): name is BuiltinIconName {
  return (BUILTIN_ICON_NAMES as readonly string[]).includes(name);
}
