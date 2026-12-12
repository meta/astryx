// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for BottomAccessory (rn-library.md section 4). LIBRARY ADDITION: core
// has no tab bar accessory; the contract beside it is hand-written from core Toolbar's vocabulary.
import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'BottomAccessory',
  doc: null,
  contractFrom: 'packages/core/src/Toolbar/Toolbar.doc.mjs',
  /** The accessory's root (its glass capsule). */
  baseTarget: 'root',
  slots: {children: 'content'},
  callbacks: ['onClick'],
};
