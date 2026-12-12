// Copyright (c) Meta Platforms, Inc. and affiliates.

// The template's own icon masks.
// The Photo feed app's own icon masks: Lucide glyphs from lucide-react 1.68.0 (ISC; notice in ./LICENSE.lucide-react),
// rasterized at 24/48/72 px as alpha masks tinted at runtime. A hand-built stand-in for icons the library lacks.
import type {ImageSourcePropType} from 'react-native';

export const PHOTO_ICON_MASKS = {
  'photo:bookmarkFill': require('./bookmarkFill.png') as ImageSourcePropType,
  'photo:comment': require('./comment.png') as ImageSourcePropType,
  'photo:create': require('./create.png') as ImageSourcePropType,
  'photo:grid': require('./grid.png') as ImageSourcePropType,
  'photo:heartFill': require('./heartFill.png') as ImageSourcePropType,
  'photo:tagged': require('./tagged.png') as ImageSourcePropType,
} as const;
