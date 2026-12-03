// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file useFocusLeavingChange.ts
 * @input A state whose change can remove or hide focused content, how to note
 *   the focus before the change, and how to move it after
 * @output A before-change callback for `LayoutChangeSnapshot`, and the move,
 *   run from a layout effect of the same commit. With `settle`, the callback
 *   also starts a commit, so a change the owner refuses drops its note there
 * @position Internal hook, not exported from the package: the one sequence a
 *   disclosure or a list runs so focus leaves content its change takes away
 *   (`component:SideNav` AR3, `component:Collapsible` AR4). It pairs with
 *   `noteFocusWithin` and `moveFocusLeftBehind` in `focusReturn.ts`, which
 *   stays free of React so `isFocusDetached` remains server-safe.
 */

import {useCallback, useLayoutEffect, useRef, useState} from 'react';

/** Opt-in: settle each note in the commit that follows it. */
export interface FocusLeavingChangeSettle {
  /** The owner is still applying the change: keep the note until `value` changes or this turns false. */
  readonly isWaiting: boolean;
}

/**
 * Notes focus in the commit before `value`'s change touches the DOM, and
 * moves it from a layout effect of the same commit.
 *
 * Pass the returned callback as `LayoutChangeSnapshot`'s `onBeforeChange`
 * (with `value` as its `value`). `note` receives the value being left and
 * returns what `move` needs, or `null` when there is nothing to move; `move`
 * receives that and the new value once the change has committed. `move` is
 * the latest render's. `note` runs before this commit's effects, so it is the
 * previous committed render's: read refs or the DOM in it, not props.
 *
 * With `settle`, a component that asks its owner for a change calls the
 * callback with its current `value` before it asks. The callback starts a
 * commit. When `value` is still the noted one in that commit, the owner
 * refused the change and the note is dropped, unless `settle.isWaiting`
 * holds it until `value` changes or the wait ends.
 */
export function useFocusLeavingChange<V, N>(
  value: V,
  note: (previous: V) => N | null,
  move: (noted: N, value: V) => void,
  settle?: FocusLeavingChangeSettle,
): (previous: V) => void {
  const noteRef = useRef(note);
  const moveRef = useRef(move);
  const pendingRef = useRef<N | null>(null);
  const isSettling = settle != null;
  const isSettlingRef = useRef(isSettling);
  useLayoutEffect(() => {
    noteRef.current = note;
    moveRef.current = move;
    isSettlingRef.current = isSettling;
  });
  useLayoutEffect(() => {
    const noted = pendingRef.current;
    pendingRef.current = null;
    if (noted != null) {
      moveRef.current(noted, value);
    }
  }, [value]);

  const isWaiting = settle?.isWaiting ?? false;
  const notedValueRef = useRef<{readonly value: V} | null>(null);
  const [requests, setRequests] = useState(0);
  useLayoutEffect(() => {
    if (
      pendingRef.current != null &&
      notedValueRef.current != null &&
      Object.is(notedValueRef.current.value, value) &&
      !isWaiting
    ) {
      pendingRef.current = null;
    }
    notedValueRef.current = null;
    if (isWaiting && pendingRef.current != null) {
      notedValueRef.current = {value};
    }
  }, [isWaiting, requests, value]);

  return useCallback((previous: V) => {
    pendingRef.current = noteRef.current(previous);
    if (isSettlingRef.current && pendingRef.current != null) {
      notedValueRef.current = {value: previous};
      setRequests(count => count + 1);
    }
  }, []);
}
