// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file TableScrollContainerContext.ts
 * @input Layer-scoped shared context
 * @output TableScrollContainerContext: where a Table's rows scroll, when its
 *   `scrollContainer` prop sets it
 * @position Internal to Table; the package does not export it, so it adds
 *   nothing to the public table types
 */

import {createLayerScopedContext} from '../Layer/layerScopedContext';

export const TableScrollContainerContext = createLayerScopedContext<
  'table' | 'page' | undefined
>('TableScrollContainerContext', 1, undefined);
TableScrollContainerContext.displayName = 'TableScrollContainerContext';
