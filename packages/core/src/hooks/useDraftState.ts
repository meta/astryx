// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file useDraftState.ts
 * @input A source value (a controlled value, an open state), how to make a
 *   draft from it, and how to compare two sources
 * @output A draft that edits locally, starts again when the source changes,
 *   and resets only when its caller asks
 * @position Core's one shared draft hook: a component that keeps state from
 *   its props keeps it here
 */
import {useCallback, useInsertionEffect, useRef, useState} from 'react';

type StoredDraft<S, T> = {
  readonly source: S;
  /** The source change count when the draft was edited. */
  readonly sourceChange: number;
  readonly value: T;
} | null;

export type DraftState<T> = readonly [
  value: T,
  setValue: (next: T | ((current: T) => T)) => void,
  reset: () => void,
];

function sameValue<S>(a: S, b: S): boolean {
  return Object.is(a, b);
}

function sourceAsDraft<S, T>(source: S): T {
  return source as unknown as T;
}

/**
 * A draft of `source`. The draft shows `initial(source)` until the caller
 * edits it. When the committed source changes, every earlier edit is
 * dropped, also when a later change brings the old source back. An edit
 * belongs to the source and source change count of the call that made it, so
 * an edit queued before a source change never survives it, and a setter kept
 * from an earlier source changes nothing. `reset` keeps one
 * identity; `setValue` changes identity only with `source`, `initial` and
 * `isEqual`, so callers pass stable `initial` and `isEqual` functions.
 */
export function useDraftState<S, T = S>(
  source: S,
  initial: (source: S) => T = sourceAsDraft,
  isEqual: (a: S, b: S) => boolean = sameValue,
): DraftState<T> {
  const [stored, setStored] = useState<StoredDraft<S, T>>(null);
  const committedSourceRef = useRef(source);
  const sourceChangeRef = useRef(0);
  const isCurrent =
    stored !== null &&
    stored.sourceChange === sourceChangeRef.current &&
    isEqual(stored.source, source);
  const value = isCurrent ? stored.value : initial(source);

  // Effect: synchronizes the source change count with the source React
  // commits. Not a callback, ref callback or CSS because a parent can change
  // the source with no event here. The insertion phase also runs for a hidden
  // Activity and before any layout Effect that edits the draft.
  useInsertionEffect(() => {
    if (!isEqual(committedSourceRef.current, source)) {
      committedSourceRef.current = source;
      sourceChangeRef.current += 1;
    }
  });

  const setValue = useCallback(
    (next: T | ((current: T) => T)) => {
      if (!isEqual(source, committedSourceRef.current)) {
        return;
      }
      const sourceChange = sourceChangeRef.current;
      setStored(previous => {
        const isPreviousCurrent =
          previous !== null &&
          previous.sourceChange === sourceChange &&
          isEqual(previous.source, source);
        const base = isPreviousCurrent ? previous.value : initial(source);
        const nextValue =
          typeof next === 'function' ? (next as (current: T) => T)(base) : next;
        if (isPreviousCurrent && Object.is(nextValue, base)) {
          return previous;
        }
        return {source, sourceChange, value: nextValue};
      });
    },
    [source, initial, isEqual],
  );
  const reset = useCallback(() => setStored(null), []);
  return [value, setValue, reset];
}
