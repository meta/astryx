// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * A library entry that hands an app's value on to another reported entry checks the value under its own name, and the
 * inner entry does not check it again. The app's value is handed on as it is (no copy), so it behaves exactly as the
 * app made it.
 *
 * - In the React tree: the outer component renders the inner one under `HandedOnContext` naming the inner entry and the
 *   value; the inner skips its check only for that value, only under that provider.
 * - In a call: `withoutCheck(inner, run)` skips `inner`'s check for the synchronous part of `run`.
 */
import React from 'react';

/** The value a library component hands on, by the inner entry it goes to; null outside a hand-off. */
export interface HandedOn {
  readonly inner: string;
  readonly value: unknown;
}

export const HandedOnContext = React.createContext<HandedOn | null>(null);

/** Whether `value` reaching `inner` was handed on by a library component that checked it. */
export function isHandedOn(
  handedOn: HandedOn | null,
  inner: string,
  value: unknown,
): boolean {
  return (
    handedOn !== null && handedOn.inner === inner && handedOn.value === value
  );
}
