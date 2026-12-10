// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for IconBadge (rn-library.md section 4; A §1.2). LIBRARY ADDITION: core and lab have no anchored
// notification badge; the contract beside it is hand-written (core Badge's semantic variants and icon slot kept).
import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'IconBadge',
  doc: null,
  contractFrom: 'packages/core/src/Badge/Badge.doc.mjs',
  /** The anchor frame (a button with onClick); `id`/`isHidden` land on it. */
  baseTarget: 'root',
  slots: {
    /** The anchor: one Icon, Avatar or tab glyph. */
    children: 'content',
    /** One small glyph drawn in the badge. */
    glyph: 'icon',
  },
  callbacks: ['onClick'],
  sameMeaning: {
    children: "the component's content, as on the web",
    onClick: 'a press, as in Compose',
  },
};
