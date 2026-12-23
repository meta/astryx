// Copyright (c) Meta Platforms, Inc. and affiliates.

// OverflowList's overflow renderer type (core `overflowRenderer`, offered here returning React Native content).
import type * as React from 'react';
import type {OverflowItem} from './OverflowList.contract';

/**
 * Draws the overflow indicator from the collapsed items (each with its element and index); React Native content. It is
 * also called once with every item for the hidden measuring copy, so keep it pure (no ids that must be unique, no mount
 * effects).
 */
export type OverflowRenderer = (
  overflowItems: ReadonlyArray<OverflowItem>,
) => React.ReactNode;
