// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file ChartContext.ts
 * @input The chart state and value-text context that Chart resolves
 * @output The contexts that connect Chart to the consumers inside it, and
 *   `useChart`
 * @position Shared runtime state: each context is registered through Core's
 *   shared-context helper, so a swizzled copy and the package read the same
 *   context
 */

import {createSharedContext} from '@astryxdesign/core/internal/shared-context';
import {useContext} from 'react';
import type {ChartContext} from './types';
import type {ValueTextContext} from './valueText';

const Ctx = createSharedContext<ChartContext | null>('ChartContext', 1, null);
export const ChartProvider = Ctx.Provider;

export function useChart(): ChartContext {
  const ctx = useContext(Ctx);
  if (!ctx) {
    throw new Error('Must be used inside <Chart>');
  }
  return ctx;
}

/**
 * The locale, calendar and "No data" text that Chart resolves for its value
 * text. ChartTooltip reads it, so the tooltip and the hidden data table of
 * one chart format with the same context. Package-private.
 */
export const ChartValueTextContext =
  createSharedContext<ValueTextContext | null>(
    'ChartValueTextContext',
    1,
    null,
  );
