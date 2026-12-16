// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/internal/neighbourGap.ts
 * @input The gap a container leaves between its children (Stack, HStack, VStack publish it)
 * @output NeighbourGapContext and `useNeighbourGap`, the gap to a control's known neighbours per axis
 * @position Read by Button and IconButton so their touch padding (platform/hitTarget.ts) stays within half the gap to
 *   their neighbours.
 */
import React from 'react';

/**
 * The gap a container leaves between its children, per axis, in dp. An axis without a value has no known neighbour on
 * that axis.
 */
export interface NeighbourGap {
  readonly horizontal?: number | undefined;
  readonly vertical?: number | undefined;
}

export const NeighbourGapContext = React.createContext<NeighbourGap | null>(
  null,
);
NeighbourGapContext.displayName = 'AstryxNeighbourGapContext';

/** The gap the nearest container publishes around a control; undefined outside one (no known neighbours). */
export function useNeighbourGap(): NeighbourGap | undefined {
  return React.useContext(NeighbourGapContext) ?? undefined;
}
