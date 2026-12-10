// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for FloatingTabBar (rn-library.md section 4). LIBRARY ADDITION: core has no
// app-drawn floating tab bar; the contract beside it is hand-written from core TabList's vocabulary.
import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'FloatingTabBar',
  doc: null,
  contractFrom: 'packages/core/src/TabList/TabList.doc.mjs',
  /** The bar's root (the group); `id` derives `<id>-tab-<key>` and `<id>-accessory`. */
  baseTarget: 'root',
  callbacks: ['onSelect', 'onHeightChange'],
};
