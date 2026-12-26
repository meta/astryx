// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file index.ts
 * @input IconNext, glyph helpers, the starter glyphs and topoicon icon sets
 * @output Barrel exports for the IconNext Lab component
 * @position Lab IconNext entry; re-exported from packages/lab/src/index.ts
 */

export {IconNext, type IconNextProps, type TopoiconVariant} from './IconNext';
export type {TopoiconTextType} from './themeWeight';
export {topoiconGlyphs, isTopoiconGlyph, type TopoiconGlyph} from './glyphs';
export {topoiconStarterGlyphs} from './starterGlyphs';
export {
  define as defineTopoiconSet,
  withAxis as withTopoiconAxis,
  standard as topoiconStandardSet,
  mono as topoiconMonoSet,
} from '../topoicon/generate/iconSet';
export type {
  AxisDecl as TopoiconAxis,
  IconSet as TopoiconSet,
  PixelGrid as TopoiconPixelGrid,
} from '../topoicon/generate/glyphTypes';
