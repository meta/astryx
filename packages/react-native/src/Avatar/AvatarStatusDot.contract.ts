// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/Avatar/AvatarStatusDot.doc.mjs) with this library's additions (./AvatarStatusDot.additions.ts).
// upstream commit 01b75141fcfb7a0e3c8dfa4dcc8c66b5eba38746 (core 0.7.17)
// web-only, not offered here:
//   icon (free-form content; a native icon needs the shared icon-name slot)
// diverges from upstream: none
// type overrides: none
// checkContract warnings: none
// forwarded handle: none
// Base props attach to the root.
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';

/** AvatarStatusDot core contract: shared by iOS and Android. */
export interface AvatarStatusDotCoreProps extends AstryxSharedBaseProps {
  /** Semantic variant pairing colour with a distinct shape: success = filled green dot, neutral = grey ring, error = red dot with a minus bar. */
  variant?: 'success' | 'neutral' | 'error';
  /** Accessible label describing the status. Inside an Avatar it is composed into the avatar's accessible name (e.g. "Jane Doe, Online"); the Avatar root is role="img", which prunes child semantics, so the composed name is how the status reaches assistive tech. Standalone dots expose role="img" with this label directly. */
  label?: string;
}

export const AVATAR_STATUS_DOT_CONTRACT: ContractData = {
  name: 'AvatarStatusDot',
  baseTarget: 'root',
  core: {
    variant: {
      kind: 'enum',
      required: false,
      values: ['success', 'neutral', 'error'],
      default: 'success',
    },
    label: {kind: 'string', required: false},
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: ['icon'],
  divergesFromUpstream: [],
  typeOverrides: [],
};
