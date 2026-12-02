// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

import {createContext, useContext} from 'react';
import type {ChartContext} from './types';
import type {ValueTextContext} from './valueText';

const Ctx = createContext<ChartContext | null>(null);
Ctx.displayName = 'ChartContext';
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
export const ChartValueTextContext = createContext<ValueTextContext | null>(
  null,
);
ChartValueTextContext.displayName = 'ChartValueTextContext';
