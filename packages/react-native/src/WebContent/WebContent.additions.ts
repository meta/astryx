// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for WebContent (rn-library.md section 4). LIBRARY ADDITION: core has
// no web content component; the contract beside it is hand-written.
import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'WebContent',
  doc: null,
  contractFrom: 'packages/core/src/ScrollableArea/ScrollableArea.doc.mjs',
  /** The content's root; `id`/`isHidden` land on it. */
  baseTarget: 'root',
  slots: {label: 'text'},
  callbacks: ['onMessage', 'onLoad', 'onError', 'onOpenExternal'],
};
