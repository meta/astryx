// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for DockedBar (rn-library.md section 4). LIBRARY ADDITION: core has no
// docked accessory; the contract beside it is hand-written (core Toolbar's `label` names the region).
import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'DockedBar',
  doc: null,
  contractFrom: 'packages/core/src/Toolbar/Toolbar.doc.mjs',
  /** The bar's root; `id`/`isHidden` land on it. */
  baseTarget: 'root',
  slots: {children: 'content', label: 'text'},
  callbacks: ['onHeightChange'],
};
