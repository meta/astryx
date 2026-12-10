// Copyright (c) Meta Platforms, Inc. and affiliates.

// Root-barrel exports of src/icons (rn-library.md section 3.5): the names and the types an app needs to
// register icons, and — since the icons became vectors — what an app needs to draw a resolved glyph itself
// (`useAstryx().icons.resolve(name)` → `{kind: 'glyph', glyph}` → `glyphScene(glyph, color, weight)` →
// `<NativeVectorView scene={…}>`), for a stand-in at a size or colour `Icon` does not take. The Icon component is B03's.
export {glyphScene, ICON_WEIGHT_STROKE, ICON_WEIGHTS} from './glyphs';
export type {IconGlyph, IconGlyphShape, IconWeight} from './glyphs';
export {
  ADDITION_ICON_NAMES,
  BUILTIN_ICON_NAMES,
  CORE_ICON_NAMES,
} from './registry';
export type {
  AdditionIconName,
  BuiltinIconName,
  CoreIconName,
  IconAssetRegistry,
  IconName,
  IconResolver,
  NativeIconEntry,
  NativeTheme,
  ResolvedIcon,
} from './registry';
