// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file moveValue.ts
 * @input An ordered value array, the key to move, and its new index
 * @output moveValue, the array with that key at that index, and
 *   areOrderedValuesEqual, which compares two value arrays in order
 * @position TransferList-internal helpers; TransferList and
 *   TransferListSelector use them
 */

/** `value` with `key` moved to index `to`. */
export function moveValue<T>(value: ReadonlyArray<T>, key: T, to: number): T[] {
  const next = value.filter(item => item !== key);
  next.splice(to, 0, key);
  return next;
}

/** Whether two value arrays hold the same values in the same order. */
export function areOrderedValuesEqual<T>(
  first: ReadonlyArray<T>,
  second: ReadonlyArray<T>,
): boolean {
  return (
    first.length === second.length &&
    first.every((item, index) => item === second[index])
  );
}
