// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file sharedMediaQuery.ts
 * @input watchMediaQuery (utils/coarsePointer.ts)
 * @output subscribeToQuery: one shared watch per media query, for
 *   useSyncExternalStore readers
 * @position Internal; useMediaQuery and useReducesMotion
 *   (privateAttributes/reducedMotion.stylex.ts) subscribe through it, so every
 *   reader of a query shares one listener
 */

import {watchMediaQuery} from './coarsePointer';

interface SharedWatch {
  readers: Set<() => void>;
  stop: () => void;
}

const watches = new Map<string, SharedWatch>();

/** Subscribes `reader` to `query`'s changes. Returns the stop. */
export function subscribeToQuery(
  query: string,
  reader: () => void,
): () => void {
  // A DOM without `matchMedia`, such as a test DOM, has nothing to watch.
  if (typeof window.matchMedia !== 'function') {
    return () => {};
  }
  let watch = watches.get(query);
  if (watch == null) {
    const readers = new Set<() => void>();
    const stop = watchMediaQuery(window, query, () => {
      for (const each of Array.from(readers)) {
        each();
      }
    });
    watch = {readers, stop};
    watches.set(query, watch);
  }
  const entry = watch;
  entry.readers.add(reader);
  return () => {
    entry.readers.delete(reader);
    if (entry.readers.size === 0 && watches.get(query) === entry) {
      entry.stop();
      watches.delete(query);
    }
  };
}
