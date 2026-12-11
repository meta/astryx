// Copyright (c) Meta Platforms, Inc. and affiliates.

// HAND-WRITTEN CONTRACT: no core .doc.mjs; reduced from packages/core/src/IconButton/IconButton.doc.mjs by A §1.2
// Core has no bar title capsule. A navigation bar's title drawn as
// a chrome-glass capsule with an optional leading picture before one line of words, as Messages draws a conversation's
// contact (iOS 26): it sits in an AppHeader's title position (`titleContent`), keeps the bar title's fixed size at every text
// size, and with a press opens what it names (contact details). Core IconButton's vocabulary names the parts (a label,
// an accessibility label, a press by `onClick` or `onPress`).
// web-only, not offered here: none (no web counterpart)
// diverges from upstream: none (no upstream contract)
// type overrides: none
// checkContract warnings: none (not run: hand-written)
// forwarded handle: none
// Base props attach to the root.
import type * as React from 'react';
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';

/**
 * BarTitleCapsule core contract: shared by iOS and Android.
 * @deprecated BarTitleCapsule is becoming AppHeader's internal capsule title, not a public component. Removed in 0.8.0.
 */
export interface BarTitleCapsuleCoreProps extends AstryxSharedBaseProps {
  /** The title's words, on one line, truncated at the end; also the spoken name unless `accessibilityLabel` is given. */
  label: string;
  /** Before the words, at its own fixed size (an Avatar at `xsm`, a glyph): decorative, so name it in `label`. */
  leading?: React.ReactNode;
  /** The spoken name when the words alone are not enough (default `label`). */
  accessibilityLabel?: string;
  /** What a press does, for a screen reader ("Shows contact details"); only with a press. */
  accessibilityHint?: string;
  /** Called on a press (opens what the title names). Without a press the capsule is the screen's heading. */
  onClick?: () => void;
  /** Called on a press: React Native's name for `onClick`, which it equals (use either). When both are given, `onPress` runs and `onClick` does not. */
  onPress?: () => void;
}

/** @deprecated BarTitleCapsule is becoming AppHeader's internal capsule title, not a public component: pass it as AppHeader `titleContent` until the AppHeader title option replaces it. Removed in 0.8.0. */
export const BAR_TITLE_CAPSULE_CONTRACT: ContractData = {
  name: 'BarTitleCapsule',
  baseTarget: 'root',
  core: {
    label: {kind: 'string', required: true},
    leading: {kind: 'content', required: false},
    accessibilityLabel: {kind: 'string', required: false},
    accessibilityHint: {kind: 'string', required: false},
    onClick: {kind: 'fn', required: false},
    onPress: {kind: 'fn', required: false},
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: [],
  divergesFromUpstream: [],
  typeOverrides: [],
};
