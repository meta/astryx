// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file reorder.ts
 * @input A reorderable object made by createReorderable
 * @output `reorderableOptions` and `adaptReorderable`, which read or adapt a
 *   reorderable object's options. `useListReorderScope` and
 *   `ListReorderScope` run List's reorder session over a Lab collection's
 *   rows. `mountReorderStarter` lets the object's `start(key)` reach a Lab
 *   collection that runs its own reorder mode, with the parts in
 *   internal/reorder-mode.ts. `isReorderHandle` tells the handle from a
 *   collection's own controls
 * @position `@astryxdesign/core/internal/reorder`: an internal entry for Core
 *   and Lab, outside the public API, versioned in lockstep with Core. It
 *   loads no reorder code: the engine comes with the owner's object
 */

import {
  REORDER_ENGINE,
  type ListReorderOptions,
  type ReorderableInternals,
  type ReorderStarter,
} from '../List/listReorderContext';
import type {
  Reorderable,
  ReorderableOptions,
} from '../reorderable/createReorderable';

/** The options `reorderable` was made with by `createReorderable`. */
export function reorderableOptions<TKey extends string | number, TTo>(
  reorderable: Reorderable<TKey, TTo>,
): ReorderableOptions<TKey, TTo> {
  return (reorderable as unknown as ReorderableInternals)
    .options as unknown as ReorderableOptions<TKey, TTo>;
}

/**
 * An object that reorders with `reorderable`'s engine but `options`' moves
 * and `isReorderable`: a Lab collection's adapter of the owner's object. The
 * owner's `start(key)` still finds the collection's list,
 * and its own `start` is the owner's.
 */
export function adaptReorderable<TKey extends string | number, TTo>(
  reorderable: Reorderable<TKey, TTo>,
  options: ReorderableOptions<TKey, TTo>,
): Reorderable<TKey, TTo> {
  const source = reorderable as unknown as ReorderableInternals;
  const adapted: ReorderableInternals = {
    options: {
      ...(options as unknown as ListReorderOptions),
      // An adapted list places its handles as the owner's list does.
      handle: options.handle ?? source.options.handle,
      startedBy: source.options.startedBy ?? source.options,
    },
    [REORDER_ENGINE]: source[REORDER_ENGINE],
    start: key => source.start(key),
  };
  return adapted as unknown as Reorderable<TKey, TTo>;
}

/**
 * Lets the object's `start(key)` start reorder mode in a collection that
 * runs its own, such as a Lab collection that reorders along the inline
 * axis. Returns the removal.
 */
export function mountReorderStarter<TKey extends string | number, TTo>(
  reorderable: Reorderable<TKey, TTo>,
  starter: ReorderStarter,
): () => void {
  const internals = reorderable as unknown as ReorderableInternals;
  return internals[REORDER_ENGINE].mountStarter(internals.options, starter);
}

export {ListReorderScope, useListReorderScope} from '../List/ListReorderScope';
export {isReorderHandle} from '../privateAttributes/listReorder.stylex';
export type {
  ListReorderContextValue,
  ListReorderHandleProps,
  ReorderStarter,
} from '../List/listReorderContext';
