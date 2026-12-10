// Copyright (c) Meta Platforms, Inc. and affiliates.

// HAND-WRITTEN CONTRACT: no core .doc.mjs; reduced from packages/core/src/SizeContext/SizeContext.ts by A §1.2
// Core exports `SizeProvider = SizeContext.Provider`, with `SizeContext = createContext<ElementSize | null>(null)`
// and `ElementSize = 'sm' | 'md' | 'lg'` (vendored at the pinned
// commit). Its props are therefore React's Provider props: `value` (required; `null` means no container provides a
// size, so parts use their own default) and optional `children`. `useSize(sizeProp, default)` maps to B01's
// `useSlotSize(explicit, fallback)`: an explicit prop wins, then the provider, then the part default.
// web-only, not offered here: none (the core provider has no other props)
// diverges from upstream: none
// type overrides: none
// checkContract warnings: none (not run: hand-written)
// forwarded handle: none
// Base props attach to the root.
import type * as React from 'react';
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';

/** SizeProvider core contract: shared by iOS and Android. */
export interface SizeProviderCoreProps extends AstryxSharedBaseProps {
  /** The size unsized parts in this subtree draw at; `null` clears an outer provider. A part's explicit size still wins. */
  value: 'sm' | 'md' | 'lg' | null;
  /** The subtree that inherits the size. */
  children?: React.ReactNode;
}

export const SIZE_PROVIDER_CONTRACT: ContractData = {
  name: 'SizeProvider',
  baseTarget: 'root',
  core: {
    value: {kind: 'enum', required: true, values: ['sm', 'md', 'lg']},
    children: {kind: 'content', required: false},
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: [],
  divergesFromUpstream: [],
  typeOverrides: [],
};
