// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/AvatarGroup/AvatarGroupOverflow.doc.mjs) with this library's additions (./AvatarGroupOverflow.additions.ts).
// upstream commit 01b75141fcfb7a0e3c8dfa4dcc8c66b5eba38746 (core 0.7.17)
// web-only, not offered here:
//   ref (web element reference)
//   xstyle (web styling input)
// diverges from upstream:
//   onPress (React Native's name for core's onClick, a full equivalent; when both are given onPress runs)
// library additions (core does not document them; offered on iOS and Android): onPress
// type overrides: none
// checkContract warnings: none
// forwarded handle: none
// Base props attach to the root.
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';

/** AvatarGroupOverflow core contract: shared by iOS and Android. */
export interface AvatarGroupOverflowCoreProps extends AstryxSharedBaseProps {
  /** The number of hidden avatars. Used for the default `+N` label and the accessible label. */
  count: number;
  /** Optional custom count text rendered inside the indicator. Omit to use the default `+N` label. */
  children?: string;
  /** Callback fired when the overflow indicator is clicked. When provided, the indicator renders as a focusable button. */
  onClick?: () => void;
  /** Called on a press: React Native's name for `onClick`, which it equals (use either). When both are given, `onPress` runs and `onClick` does not. */
  onPress?: () => void;
}

export const AVATAR_GROUP_OVERFLOW_CONTRACT: ContractData = {
  name: 'AvatarGroupOverflow',
  baseTarget: 'root',
  core: {
    count: {kind: 'number', required: true},
    children: {kind: 'string', required: false},
    onClick: {kind: 'fn', required: false},
    onPress: {kind: 'fn', required: false},
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: ['ref', 'xstyle'],
  divergesFromUpstream: ['onPress'],
  typeOverrides: [],
};
