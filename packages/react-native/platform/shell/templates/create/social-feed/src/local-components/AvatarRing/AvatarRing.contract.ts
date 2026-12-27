// Copyright (c) Meta Platforms, Inc. and affiliates.

// Added here: core Avatar has no ring — its only
// adornment is the availability `status` dot — so the story ring is a small wrapper around an Avatar rather than an
// Avatar prop. `children` (the Avatar) and `variant` follow core's names; `unseen` and `seen` are the ledger's states.
// web-only, not offered here: none (no web counterpart)
// diverges from upstream: none (no upstream contract)
// type overrides: none
// checkContract warnings: none (not run: hand-written)
// forwarded handle: none
// Base props attach to the root.
import type * as React from 'react';
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';

/** AvatarRing core contract: shared by iOS and Android. */
export interface AvatarRingCoreProps extends AstryxSharedBaseProps {
  /** The Avatar the ring goes around. The ring sizes itself from it: no size of its own. */
  children: React.ReactNode;
  /** `unseen`: a gradient ring through the theme's yellow, orange, pink and purple icon colours (a new story); `seen`: a thin muted ring. */
  variant?: 'unseen' | 'seen';
}

export const AVATAR_RING_CONTRACT: ContractData = {
  name: 'AvatarRing',
  baseTarget: 'root',
  core: {
    children: {kind: 'content', required: true},
    variant: {
      kind: 'enum',
      required: false,
      values: ['unseen', 'seen'],
      default: 'unseen',
    },
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: [],
  divergesFromUpstream: [],
  typeOverrides: [],
};
