// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file moveValue.ts
 * @input An ordered value array, the key to move, and its new index
 * @output moveValue, the array with that key at that index
 * @position TransferList-internal helper; TransferList's reorder and
 *   TransferListSelector's staged draft use it
 */

/** `value` with `key` moved to index `to`. */
export function moveValue<T>(value: ReadonlyArray<T>, key: T, to: number): T[] {
  const next = value.filter(item => item !== key);
  next.splice(to, 0, key);
  return next;
}
