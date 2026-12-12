// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file useDraftState.ts
 * @input A source value (a controlled value, an open state), how to make a
 *   draft from it, and how to compare two sources
 * @output A draft that edits locally, starts again when the source changes,
 *   and resets only when its caller asks
 * @position Core's one shared draft hook: a component that keeps state from
 *   its props keeps each such draft here
 */
import {useCallback, useInsertionEffect, useRef, useState} from 'react';

type StoredDraft<S, T> = {
  readonly source: S;
  /** The source change count when the draft was edited. */
  readonly sourceChange: number;
  readonly value: T;
} | null;

/**
 * The hook's commit record: the source React last committed, how many times
 * it changed, and the source change count each setter was committed with.
 */
interface CommitRecord<S> {
  source: S;
  sourceChange: number;
  readonly setters: WeakMap<object, number>;
}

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
 * dropped, also when a later change brings the old source back. Inside a
 * hidden Activity, only a change the hidden tree renders counts. A setter
 * edits only the draft of the source it was committed with: a setter kept
 * from an earlier source changes nothing, even after that source comes back,
 * and an edit queued before a source change never survives it. A setter
 * called during render edits the draft while the source stays; in the render
 * where the source changes, the edit is dropped and the draft starts again. `reset` keeps
 * one identity; `setValue` changes identity with `source`, `initial` and
 * `isEqual`, so callers pass stable `initial` and `isEqual` functions.
 */
export function useDraftState<S, T = S>(
  source: S,
  initial: (source: S) => T = sourceAsDraft,
  isEqual: (a: S, b: S) => boolean = sameValue,
): DraftState<T> {
  const [stored, setStored] = useState<StoredDraft<S, T>>(null);
  const commitRef = useRef<CommitRecord<S>>({
    source,
    sourceChange: 0,
    setters: new WeakMap(),
  });
  const isCurrent =
    stored !== null &&
    stored.sourceChange === commitRef.current.sourceChange &&
    isEqual(stored.source, source);
  const value = isCurrent ? stored.value : initial(source);

  const setValue = useCallback(
    (next: T | ((current: T) => T)) => {
      const commit = commitRef.current;
      // A setter React has not committed yet comes from the render that is
      // running; it edits the committed draft only while its source is the
      // committed one.
      const committedWith = commit.setters.get(setValue);
      const sourceChange =
        committedWith ??
        (isEqual(source, commit.source) ? commit.sourceChange : undefined);
      if (sourceChange === undefined || sourceChange !== commit.sourceChange) {
        return;
      }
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

  // Effect: synchronizes the hook's commit record with the source React
  // commits. Not a callback, ref callback or CSS because a parent can change
  // the source with no event here. The insertion phase also runs for a hidden
  // Activity and before any layout Effect that edits the draft.
  useInsertionEffect(() => {
    const commit = commitRef.current;
    if (!isEqual(commit.source, source)) {
      commit.source = source;
      commit.sourceChange += 1;
    }
    commit.setters.set(setValue, commit.sourceChange);
  });

  const reset = useCallback(() => setStored(null), []);
  return [value, setValue, reset];
}
