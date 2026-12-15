// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/Layer/Layer.doc.mjs) with this library's additions (./LayerProvider.additions.ts).
// upstream commit 01b75141fcfb7a0e3c8dfa4dcc8c66b5eba38746 (core 0.7.17)
// web-only, not offered here:
//   inset (type "LayerInset" has no portable definition yet)
// diverges from upstream: none
// type overrides: none
// checkContract warnings: none
// forwarded handle: none
// Base props attach to the root.
import type * as React from 'react';
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';

export interface LayerToastConfig {
  /** Where the toast stack sits: the top or bottom edge, at the inline start or end, or horizontally centred ('top', 'bottom'; within the safe area, same width rules). Default 'bottomEnd'. */
  position?:
    'topEnd' | 'topStart' | 'bottomEnd' | 'bottomStart' | 'top' | 'bottom';
  /** How many toasts show at once (the newest); 0 shows every toast. Default 5. */
  maxVisible?: number;
  /** Extra distance in dp from each edge of the safe area for the toast stack (a bar floating over that edge). */
  inset?: {top?: number; bottom?: number; start?: number; end?: number};
}

/** LayerProvider core contract: shared by iOS and Android. */
export interface LayerProviderCoreProps extends AstryxSharedBaseProps {
  /** Application subtree that can use the shared layer context. */
  children: React.ReactNode;
  /** Toast viewport configuration. Controls position, maxVisible, and a toast-only inset that overrides the provider inset per edge for toasts shown through useToast. */
  toast?: LayerToastConfig;
}

export const LAYER_PROVIDER_CONTRACT: ContractData = {
  name: 'LayerProvider',
  baseTarget: 'root',
  core: {
    children: {kind: 'content', required: true},
    toast: {kind: 'named', required: false},
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: ['inset'],
  divergesFromUpstream: [],
  typeOverrides: [],
};
