// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for TabBar (rn-library.md section 4). LIBRARY ADDITION: core has no
// app-drawn tab bar (lab TabBar is its web counterpart, whose API shape it takes); the contract beside it is hand-written
// from core TabList's vocabulary.
import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'TabBar',
  doc: null,
  contractFrom: 'packages/core/src/TabList/TabList.doc.mjs',
  /** The bar's root; `id` derives `<id>-tabs`, `<id>-tab-<value>`, `<id>-accessory` (the action) and `<id>-bottom-accessory`. */
  baseTarget: 'root',
  slots: {children: 'content', bottomAccessory: 'content'},
  callbacks: [
    'onChange',
    'onReselect',
    'onSelect',
    'onHeightChange',
    'onLongPress',
  ],
};
