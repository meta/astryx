// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for Image (rn-library.md section 4; A §1.2). LIBRARY ADDITION: core and lab have no general image
// component (the web uses <img>; core Thumbnail is a fixed 48 px attachment preview). The contract beside it is
// hand-written; its prop names follow core Thumbnail (`src`, `alt`) and AspectRatio (`ratio`, `fit`).
import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'Image',
  doc: null,
  contractFrom: 'packages/core/src/Thumbnail/Thumbnail.doc.mjs',
  /** The frame View (sized by `ratio` or by its parent); `id`/`isHidden` land on it. */
  baseTarget: 'root',
  slots: {
    /** Drawn over the frame while the source loads (default: the theme's skeleton fill). */
    placeholder: 'content',
    /** Drawn in the frame when the source fails or is empty (default: a muted frame with a picture glyph). */
    fallback: 'content',
  },
  callbacks: ['onLoad', 'onError'],
};
