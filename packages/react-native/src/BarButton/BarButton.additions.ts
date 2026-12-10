// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for BarButton (rn-library.md section 4). LIBRARY ADDITION: core has
// no bar button; the contract beside it is hand-written from core IconButton's vocabulary and the system bar item data.
import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'BarButton',
  doc: null,
  contractFrom: 'packages/core/src/IconButton/IconButton.doc.mjs',
  /** The press target (a menu's: `<id>` is the menu anchor and `<id>-trigger` the press target); `<id>-glass` its glass. */
  baseTarget: 'root',
  callbacks: ['onClick'],
};
