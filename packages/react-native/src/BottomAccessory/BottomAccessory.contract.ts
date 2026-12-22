// Copyright (c) Meta Platforms, Inc. and affiliates.

// HAND-WRITTEN CONTRACT: no core .doc.mjs; reduced from packages/core/src/Toolbar/Toolbar.doc.mjs by A §1.2
// Core has no tab bar accessory. The content a tab bar carries
// above itself (a mini player, a running task), on the chrome glass, as iOS 26's UITabAccessory: a full-width glass
// capsule above the bar, moving inline beside the minimized bar (TabBar `minimize`). Its content reads the placement
// (`useBottomAccessoryPlacement`) to lay itself out for each. Core Toolbar's vocabulary names the parts.
// web-only, not offered here: none (no web counterpart)
// diverges from upstream: onPress (React Native's name for core's onClick, a full equivalent; when both are given onPress runs)
// type overrides: none
// checkContract warnings: none (not run: hand-written)
// forwarded handle: none
// Base props attach to the root.
import type * as React from 'react';
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';

/** BottomAccessory core contract: shared by iOS and Android. */
export interface BottomAccessoryCoreProps extends AstryxSharedBaseProps {
  /** The accessory's content (a mini player's artwork, title and play button). */
  children: React.ReactNode;
  /** Pressing the accessory (outside its own buttons): open what it stands for (the full player). */
  onClick?: () => void;
  /** Called on a press: React Native's name for `onClick`, which it equals (use either). When both are given, `onPress` runs and `onClick` does not. */
  onPress?: () => void;
  /** Its name for screen readers when it presses ("Now playing, Song title"). Needed with `onClick`. */
  label?: string;
}

export const BOTTOM_ACCESSORY_CONTRACT: ContractData = {
  name: 'BottomAccessory',
  baseTarget: 'root',
  core: {
    children: {kind: 'content', required: true},
    onClick: {kind: 'fn', required: false},
    onPress: {kind: 'fn', required: false},
    label: {kind: 'string', required: false},
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: [],
  divergesFromUpstream: ['onPress'],
  typeOverrides: [],
};
