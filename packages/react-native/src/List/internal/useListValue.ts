// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/List/internal/useListValue.ts
 * @input A list's density, dividers, edge (and core's legacy edgeCompensation), separator inset and row minimum height
 * @output The ListContext value its rows read, and the resolved edge
 * @position List's children mode and its data mode (internal/RecycledRows) read the same value, so rows look the same in both.
 */
import React from 'react';
import {useContainerInset} from '../../internal/containerInset';
import {useItemStyles} from '../../Item/Item.styles';
import {spaceValue} from '../../Stack/Stack.styles';
import {useAstryx} from '../../theme/useAstryx';
import {isIOS, MIN_TOUCH_TARGET} from '../../platform/constants';
import {
  inlineOffsetFor,
  type ListContextValue,
  type ListDensity,
  type ListEdge,
} from './context';
import type {ListSeparatorInset} from './separator';

/** iOS 26.2 Settings' inset-grouped row: 52 pt (a 53 pt pitch with the hairline), plain and icon rows alike. */
export const GROUPED_ROW_MIN_HEIGHT = 52;

export interface ListValueInput {
  density: ListDensity;
  hasDividers: boolean;
  edge: ListEdge | undefined;
  edgeCompensation?: 'inline' | undefined;
  separatorInset: ListSeparatorInset;
  separatorColor?: 'auto' | 'border';
  /** An inset-grouped card: square, gapless rows whatever the dividers (the card owns the corners). */
  isGrouped?: boolean;
  /** List `rowMinHeight`: the rows' minimum at the default text size (raised to the touch target; see rowMinHeightFor). */
  rowMinHeight?: number | undefined;
}

/**
 * The rows' minimum height at the default text size (each row grows it with the text size): an explicit `rowMinHeight`
 * raised to the platform's minimum touch target (44 pt iOS, 48 dp Android) so a row never becomes a smaller tap target,
 * else iOS insetGrouped's 52 pt, else none (the density decides).
 */
export function rowMinHeightFor(
  explicit: number | undefined,
  isGrouped: boolean,
): number | null {
  if (explicit !== undefined && Number.isFinite(explicit)) {
    return Math.max(explicit, MIN_TOUCH_TARGET);
  }
  return isGrouped && isIOS() ? GROUPED_ROW_MIN_HEIGHT : null;
}

export function useListValue({
  density,
  hasDividers,
  edge,
  edgeCompensation,
  separatorInset,
  separatorColor = 'auto',
  isGrouped = false,
  rowMinHeight: explicitRowMinHeight,
}: ListValueInput): {value: ListContextValue; resolvedEdge: ListEdge} {
  const a = useAstryx();
  const item = useItemStyles();
  const inset = useContainerInset();
  const resolvedEdge: ListEdge =
    edge ?? (edgeCompensation === 'inline' ? 'outset' : 'padded');
  const rowPadding = Number(item.density[density].paddingHorizontal ?? 0);
  const offset = inlineOffsetFor(
    resolvedEdge,
    rowPadding,
    inset === null ? null : spaceValue(a, inset),
  );
  const squareRows = hasDividers || resolvedEdge === 'bleed' || isGrouped;
  const rowGaps = !hasDividers && !isGrouped;
  const rowMinHeight = rowMinHeightFor(explicitRowMinHeight, isGrouped);
  const value = React.useMemo<ListContextValue>(
    () => ({
      density,
      hasDividers,
      inlineOffset: offset,
      squareRows,
      separatorInset,
      separatorColor,
      rowGaps,
      rowMinHeight,
    }),
    [
      density,
      hasDividers,
      offset,
      squareRows,
      separatorInset,
      separatorColor,
      rowGaps,
      rowMinHeight,
    ],
  );
  return {value, resolvedEdge};
}
