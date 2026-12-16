// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/internal/neighbourGap.ts
 * @input The gap a container leaves between its children (Stack, HStack, VStack publish it)
 * @output NeighbourGapContext and `useNeighbourGap`, the gap around a control per axis
 * @position Read by Button and IconButton so their touch padding (platform/hitTarget.ts) stays within half the gap to
 *   their neighbours.
 */
import React from 'react';

/** The space between a control and its neighbours, per axis, in dp. */
export interface NeighbourGap {
  readonly horizontal: number;
  readonly vertical: number;
}

/**
 * The gap a container leaves between its children, per axis. An axis without a value has no known neighbour spacing;
 * the reader takes its own default there.
 */
export interface PublishedNeighbourGap {
  readonly horizontal?: number | undefined;
  readonly vertical?: number | undefined;
}

export const NeighbourGapContext =
  React.createContext<PublishedNeighbourGap | null>(null);
NeighbourGapContext.displayName = 'AstryxNeighbourGapContext';

/**
 * The gap around a control: what the nearest container publishes, and `fallback` on every axis it leaves open (the
 * container is then unknown, for example a plain View with margins).
 */
export function useNeighbourGap(fallback: number): NeighbourGap {
  const published = React.useContext(NeighbourGapContext);
  const horizontal = published?.horizontal ?? fallback;
  const vertical = published?.vertical ?? fallback;
  return React.useMemo(() => ({horizontal, vertical}), [horizontal, vertical]);
}
