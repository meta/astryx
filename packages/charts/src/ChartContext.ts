// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

import {useContext} from 'react';
import {createSharedContext} from '@astryxdesign/core/internal/shared-context';
import type {ChartContext, ChartPointerEvent, SeriesDef} from './types';
import type {ValueTextContext} from './valueText';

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

/** A touch or pen-contact press, its lift, or its cancel, on the plot. */
export type ChartGesturePhase = 'down' | 'up' | 'cancel';

export type ChartGestureHandler = (
  event: ChartPointerEvent,
  phase: ChartGesturePhase,
) => void;

export interface ChartPointModeValue {
  /** The chart's own series, which decide whether the tooltip picks one dot. */
  readonly series: readonly SeriesDef[];
  /** Written by Chart before each dispatch; read by ChartTooltip's handler. */
  readonly inputRef: {current: ChartPointerInput | null};
  /**
   * Subscribes to touch and pen-contact presses, lifts and cancels on the
   * plot. Absent from a Chart that delivers none.
   */
  readonly onGesture?: (handler: ChartGestureHandler) => () => void;
  /** The plot's pointer layer: a press there is a press on the plot. */
  readonly plotRef?: {readonly current: Element | null};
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

export interface ChartBarShapeValue {
  /**
   * The theme's `--radius-inner` as the chart resolves it, in CSS pixels.
   * Bars cap it and round it down to a whole pixel.
   */
  readonly innerRadius: number;
}

export const ChartBarShapeContext = createSharedContext<ChartBarShapeValue>(
  'ChartBarShapeContext',
  1,
  {innerRadius: 0},
);
ChartBarShapeContext.displayName = 'ChartBarShapeContext';
