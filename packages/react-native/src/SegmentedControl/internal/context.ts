// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/SegmentedControl/internal/context.ts
 * @input What a SegmentedControl shares with its segments: the selected value, the select call, the size, the layout,
 *   whether the track wraps (large text) and the whole-control disabled reason
 * @output `SegmentedControlContext` and `useSegmentedControl()`
 * @position Read only by SegmentedControlItem (this batch, B10). The control's disabled state and orientation reach the
 *   segments through B01's ConnectedGroupContext, their place through PositionContext.
 */
import React from 'react';

export interface SegmentedControlContextValue {
  readonly value: string;
  readonly select: (value: string) => void;
  readonly size: 'sm' | 'md' | 'lg';
  readonly layout: 'hug' | 'fill';
  /** Large text, or a label that would break inside a word: the track wraps, so segments keep their words' width and grow to fill their row. */
  readonly wraps: boolean;
  /** A segment's label broke inside a word (its segment is narrower than a word): the track switches to wrapping. */
  readonly reportWordBreak: () => void;
  /**
   * A wrapping track's segment reports the width its icon, words and padding take on one line (`index` = its place among
   * the track's children): the track balances its rows from these widths.
   */
  readonly reportNaturalWidth?: (index: number, width: number) => void;
  readonly disabledMessage: string | undefined;
  /** The theme prefers platform controls (iOS Default): the drawn track and pill take iOS 26's capsule shape. */
  readonly platformShape?: boolean;
}

export const SegmentedControlContext =
  React.createContext<SegmentedControlContextValue | null>(null);
SegmentedControlContext.displayName = 'AstryxSegmentedControlContext';

export function useSegmentedControl(): SegmentedControlContextValue | null {
  return React.useContext(SegmentedControlContext);
}
