// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

import {useContext} from 'react';
import {createSharedContext} from '@astryxdesign/core/internal/shared-context';
import type {ChartContext, SeriesDef} from './types';
import type {ValueTextContext} from './valueText';
import type {TimeBarGroup} from './timeBars';

// Each context is registered under a versioned name, so a swizzled copy of
// Chart or ChartTooltip and the package reach each other's providers.
const Ctx = createSharedContext<ChartContext | null>('ChartContext', 1, null);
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
export const ChartValueTextContext =
  createSharedContext<ValueTextContext | null>(
    'ChartValueTextContext',
    1,
    null,
  );
ChartValueTextContext.displayName = 'ChartValueTextContext';

/** The input behind the pointer move Chart is dispatching. */
export interface ChartPointerInput {
  readonly pointerType: string;
  readonly buttons: number;
  /**
   * Above 0 while a pen's tip touches the surface. A hovering pen reports 0,
   * or 0.5 with a barrel button held on hardware without pressure support.
   */
  readonly pressure: number;
}

export interface ChartPointModeValue {
  /** The chart's own series, which decide whether the tooltip picks one dot. */
  readonly series: readonly SeriesDef[];
  /** Written by Chart before each dispatch; read by ChartTooltip's handler. */
  readonly inputRef: {current: ChartPointerInput | null};
  /** A time axis's bar groups, from Chart's layout; absent on any other chart. */
  readonly timeBarGroups?: readonly TimeBarGroup[] | null;
}

/**
 * What point mode needs from Chart beyond the public context: the chart's own
 * series and the input type of each move. Package-private.
 */
export const ChartPointModeContext =
  createSharedContext<ChartPointModeValue | null>(
    'ChartPointModeContext',
    1,
    null,
  );
ChartPointModeContext.displayName = 'ChartPointModeContext';

export interface ChartThemeCornerValue {
  /** The theme radius that `corner` applies; undefined until a bar reads it. */
  readonly radius?: number;
  /**
   * The bars' theme corner for a box of this size, once a bar series has read
   * the theme's inner radius; undefined until then.
   */
  readonly corner: ((width: number, height: number) => number) | undefined;
  /** Called by a bar series with each theme radius it reads, and its rule. */
  readonly report: (
    radius: number,
    corner: (width: number, height: number) => number,
  ) => void;
}

/**
 * The bars' theme corner, for the tooltip's hover band, which reads no probe
 * of its own. A bar series reports each radius it reads; only the consumers
 * re-render, and only when the radius changes. Package-private.
 */
export const ChartThemeCornerContext =
  createSharedContext<ChartThemeCornerValue | null>(
    'ChartThemeCornerContext',
    1,
    null,
  );
ChartThemeCornerContext.displayName = 'ChartThemeCornerContext';
