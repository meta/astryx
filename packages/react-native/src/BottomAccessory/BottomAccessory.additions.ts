// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for BottomAccessory (rn-library.md section 4). LIBRARY ADDITION: core
// has no tab bar accessory; the contract beside it is hand-written from core Toolbar's vocabulary.
// Fit at large text sizes: the drawn surface has a minimum height and grows to its content, so it adds no prop. The
// system tab accessory (UITabAccessory on iOS 26; the tabs host's docked view elsewhere) is sized by the platform at
// every text size and has no web counterpart, so the router's `useDockedBar` reports a clipped bar with
// `onOverflowChange`: web core OverflowList's name and report-on-change rule. Its argument is a flag, not core's list of
// collapsed items, because the bar is one region that the platform clips, not a row of items that collapse.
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
