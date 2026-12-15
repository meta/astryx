// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/Markdown/internal/targets.ts
 * @input Each top-level block's view as it mounts (a BlockFrame's View; for a native selectable run, the run's view
 *   under every block it covers), keyed by the block's index in the document
 * @output The view to measure for `scrollToBlock(index)` (Markdown's handle): exact for a block drawn in its own
 *   frame, the run's top for a block inside a native selectable run
 * @position Private to Markdown; a context so the registry reaches blocks through the windowed groups.
 */
import React from 'react';
import type {ChromeScrollMeasurable} from '../../platform/chromeScroll';

export interface BlockTargets {
  /** Records (or with null forgets) the view that stands for block `index`. */
  readonly register: (
    index: number,
    node: ChromeScrollMeasurable | null,
  ) => void;
  /** The view recorded for block `index`, if it is mounted. */
  readonly get: (index: number) => ChromeScrollMeasurable | null;
}

export const BlockTargetContext = React.createContext<BlockTargets | null>(
  null,
);
BlockTargetContext.displayName = 'AstryxMarkdownBlockTargets';

/** A registry for one Markdown (stable for its life). */
export function useBlockTargets(): BlockTargets {
  const map = React.useRef(new Map<number, ChromeScrollMeasurable>());
  return React.useMemo<BlockTargets>(
    () => ({
      register: (index, node) => {
        if (node === null) {
          map.current.delete(index);
        } else {
          map.current.set(index, node);
        }
      },
      get: index => map.current.get(index) ?? null,
    }),
    [],
  );
}

/**
 * A callback ref that records `node` for blocks `[first, last]` (React calls it with null on unmount, which forgets
 * them); a no-op without a registry or for a negative `first` (blocks nested inside another block).
 */
export function blockTargetRef(
  targets: BlockTargets | null,
  first: number,
  last: number,
): ((node: ChromeScrollMeasurable | null) => void) | undefined {
  if (targets === null || first < 0 || last < first) {
    return undefined;
  }
  return node => {
    for (let index = first; index <= last; index++) {
      targets.register(index, node);
    }
  };
}
