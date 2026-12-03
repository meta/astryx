// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file ChartContext.ts
 * @input The chart state and value-text context that Chart resolves
 * @output The contexts that connect Chart to the consumers inside it, and
 *   `useChart`
 * @position Shared runtime state: each context is registered under a Charts
 *   key, so a swizzled copy and the package read the same context
 */

import {createContext, useContext, type Context} from 'react';
import {chartsSlot} from './sharedSlot';
import type {ChartContext} from './types';
import type {ValueTextContext} from './valueText';

/**
 * The contexts registered under one key, by the React that made each. A copy
 * on another React keeps a context of its own: a context value from one React
 * never reaches the other.
 */
type ContextsByReact = WeakMap<typeof createContext, Context<unknown>>;

const newContextsByReact = (): ContextsByReact => new WeakMap();
const isContextsByReact = (value: unknown): value is ContextsByReact =>
  value instanceof WeakMap;

/** The context this React keeps under a registered key, made on first use. */
function contextOn<T>(
  byReact: ContextsByReact,
  displayName: string,
  defaultValue: T,
): Context<T> {
  const existing = byReact.get(createContext);
  if (existing != null) {
    return existing as Context<T>;
  }
  const context = createContext(defaultValue);
  context.displayName = displayName;
  byReact.set(createContext, context as Context<unknown>);
  return context;
}

const Ctx = contextOn<ChartContext | null>(
  chartsSlot('context/ChartContext', 1, newContextsByReact, isContextsByReact),
  'ChartContext',
  null,
);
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
export const ChartValueTextContext = contextOn<ValueTextContext | null>(
  chartsSlot(
    'context/ChartValueTextContext',
    1,
    newContextsByReact,
    isContextsByReact,
  ),
  'ChartValueTextContext',
  null,
);
