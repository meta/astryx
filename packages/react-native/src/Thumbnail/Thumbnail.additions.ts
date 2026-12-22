// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for Thumbnail (rn-library.md section 4). The upstream object, packages/native/src/components/Thumbnail.ts
// (Copyright (c) Meta Platforms, Inc. and affiliates, MIT; see upstream/LICENSE), is copied unchanged.
// Its contract is the `.contract.ts` beside it.
import type {RNAdditions} from '../contract/additions';
import {
  ON_PRESS_PROP,
  ON_PRESS_REASON,
  ON_PRESS_SAME_MEANING,
} from '../internal/pressProps';

export const additions: RNAdditions = {
  name: 'Thumbnail',
  baseTarget: 'root',
  callbacks: ['onClick', 'onRemove'],
  sameMeaning: {
    onClick: 'a press, as in Compose',
    onPress: ON_PRESS_SAME_MEANING,
  },
  webOnly: {
    'data-testid': 'web test selector; native platforms use the base id',
  },
  divergesFromUpstream: {
    onPress: ON_PRESS_REASON,
    fileName:
      'With no image, a file tile for this name (the file glyph over its extension) in place of the picture placeholder',
  },
  libraryProps: {
    onPress: ON_PRESS_PROP,
    fileName: {
      type: {kind: 'string'},
      optional: true,
      doc: 'The attachment’s file name ("brief.pdf"). With no `src`, the thumbnail draws a file tile for it (the file glyph over its extension) instead of the picture placeholder.',
    },
  },
};
