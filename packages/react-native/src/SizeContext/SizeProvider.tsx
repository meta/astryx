// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * SizeProvider — the size cascade for unsized parts in a subtree (core SizeContext's provider).
 * @input value ('sm' | 'md' | 'lg' | null, as core's SizeContext.Provider), children; id/isHidden
 * @output SlotSizeContext, read by parts through `useSlotSize(explicit, fallback)`
 * @position around a slot or a region whose icons and other sized parts should follow one size (A §2.3)
 * RN/system control: none fits — a context boundary with no view (React Native has no size cascade).
 * Composition: React context over B01's SlotSizeContext; the nearest provider wins and a part's explicit
 * size wins over it. Base props land on B02's provider boundary View, rendered only when given.
 */
import React from 'react';
import type {RNBaseProps} from '../contract/base';
import {SlotSizeContext} from '../internal/size';
import {ProviderBoundary} from '../theme/internal/base';
import type {SizeProviderCoreProps} from './SizeProvider.contract';
import {useInspectable} from '../platform/inspect/InspectProvider';
import {INSPECT_NO_HOST} from '../platform/inspect/registry';

export type SizeProviderProps = SizeProviderCoreProps & RNBaseProps;

export function SizeProvider({
  value,
  children,
  id,
  isHidden,
}: SizeProviderProps): React.JSX.Element {
  // A context provider: no view of its own to outline.
  useInspectable('SizeProvider', INSPECT_NO_HOST);
  return (
    <SlotSizeContext.Provider value={value}>
      <ProviderBoundary
        {...(id !== undefined ? {id} : null)}
        {...(isHidden !== undefined ? {isHidden} : null)}>
        {children}
      </ProviderBoundary>
    </SlotSizeContext.Provider>
  );
}
