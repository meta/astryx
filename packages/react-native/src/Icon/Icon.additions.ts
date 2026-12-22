// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for Icon (rn-library.md section 4). The upstream object, packages/native/src/components/Icon.ts
// (Copyright (c) Meta Platforms, Inc. and affiliates, MIT; see upstream/LICENSE), is copied unchanged. Library
// additions: `scalesWithText` (whether the glyph grows with the text size; default true) and `weight`, how heavy the vector glyph's strokes draw (the icons are vectors drawn by the platform's vector
// view; the theme's `native.iconWeight` is the default). Its contract is the `.contract.ts` beside it.
import type {LibraryPropSpec, RNAdditions} from '../contract/additions';

const weight: LibraryPropSpec = {
  type: {kind: 'enum', values: ['regular', 'medium', 'bold']},
  optional: true,
  doc: "How heavy the glyph's strokes draw: 'regular' is Lucide's stroke (2 in the 24-unit glyph box), 'medium' 2.5, 'bold' 3; strokes scale with the icon's size. Omitted: the theme's native.iconWeight, else regular. Filled glyphs and app-registered images ignore it.",
};

const scalesWithText: LibraryPropSpec = {
  type: {kind: 'boolean'},
  optional: true,
  doc: "Whether the glyph grows with the text size (default true). False: the glyph keeps its nominal size (xsm, sm, md, lg = 12, 16, 20, 24) at every text size. Use it only when the glyph sits in a fixed-size control that itself does not grow, like Apple Maps' floating map controls; otherwise let icons scale. The control holding the fixed glyph should keep or offer the Large Content Viewer (iOS accessibilityShowsLargeContentViewer + accessibilityLargeContentTitle, which the library's largeContentProps sets on its own fixed controls such as the floating AppHeader's buttons; wrapping the Icon in LargeContentGlyph makes its glyph the viewer's image), so a long press at accessibility text sizes shows the glyph and its label enlarged, as Apple Maps' fixed controls do. Inside an owner's fixed icon frame (a tab bar) the frame decides either way.",
};

export const additions: RNAdditions = {
  name: 'Icon',
  baseTarget: 'root',
  // A shared icon name, which every platform can resolve; an SVG component stays web-only.
  slots: {icon: 'icon'},
  // The semantic colors every platform draws; the palette colors stay on the
  // web.
  projections: {
    color: {
      primary: 'primary',
      secondary: 'secondary',
      tertiary: 'tertiary',
      disabled: 'disabled',
      accent: 'accent',
      info: 'info',
      success: 'success',
      error: 'error',
      warning: 'warning',
      inherit: 'inherit',
    },
  },
  libraryProps: {weight, scalesWithText},
  divergesFromUpstream: {
    weight:
      "vector icons: core's Icon has no weight; the glyphs are vectors, so the stroke is a parameter",
    scalesWithText:
      "fixed-size controls: core's Icon sizes follow the root font size; a glyph in a control that keeps its size at every text size (a floating map control) must keep its size too",
  },
};
