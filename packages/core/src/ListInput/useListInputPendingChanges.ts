// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file useListInputPendingChanges.ts
 * @input ListInput's value, its item key, the live region's `announce` and
 *   the records' focus targets
 * @output `useListInputPendingChanges`: the changes ListInput asked its owner
 *   for, and `requestChange`, which adds one. Each change applies when the
 *   owner's value applies it: its announcement is made and focus moves.
 * @position Internal to ListInput. ListInput is controlled, so an add or a
 *   removal it asks for lands only when the owner commits a value.
 */

import {
  useCallback,
  useLayoutEffect,
  useRef,
  type Key,
  type RefObject,
} from 'react';
import {isFocusDetached} from '../utils/isFocusDetached';

/** Where focus goes when a change applies. */
export type PendingFocus =
  | {target: 'add'}
  | {target: 'first-field'; itemKey: string}
  | {target: 'remove'; itemKey: string; removedIndex: number};

/** A change that ListInput asked its owner for, until a value applies it. */
export interface PendingChange {
  type: 'add' | 'remove';
  announcement: (keys: string[]) => string;
  focusedBefore: Element | null;
  /** Null when the Add anchor moved it. */
  focus: PendingFocus | null;
}

export interface UseListInputPendingChangesOptions<T> {
  value: ReadonlyArray<T>;
  getItemKey: (item: T) => Key;
  announce: (message: string) => void;
  groupRef: RefObject<HTMLElement | null>;
  /**
   * The element that takes focus, read once the change applies. Keep it
   * stable: a new function runs the sync again.
   */
  resolveFocus: (focus: PendingFocus, keys: string[]) => HTMLElement | null;
}

export function useListInputPendingChanges<T>({
  value,
  getItemKey,
  announce,
  groupRef,
  resolveFocus,
}: UseListInputPendingChangesOptions<T>) {
  const pendingChangesRef = useRef(new Map<string, PendingChange>());

  const requestChange = useCallback(
    (itemKey: string, change: PendingChange) => {
      const pendingChanges = pendingChangesRef.current;
      // A record keeps one request. The newest request is last in the map.
      pendingChanges.delete(itemKey);
      pendingChanges.set(itemKey, change);
    },
    [],
  );

  // Effect: synchronizes focus and the live region with the value the owner
  // commits. Not a callback, ref callback or CSS because the owner applies a
  // change in its own commit, later and in any order, maybe with other
  // changes: only a pass over the committed value can tell which requests it
  // applied and which one was the latest, and a removed record's ref detaches
  // before the records that replace it attach.
  useLayoutEffect(() => {
    const pendingChanges = pendingChangesRef.current;
    if (pendingChanges.size === 0) {
      return;
    }
    const keys = value.map(item => String(getItemKey(item)));
    let latestApplied: PendingChange | null = null;
    for (const [itemKey, pendingChange] of pendingChanges) {
      if (keys.includes(itemKey) === (pendingChange.type === 'add')) {
        pendingChanges.delete(itemKey);
        announce(pendingChange.announcement(keys));
        latestApplied = pendingChange;
      }
    }
    const pendingFocus = latestApplied?.focus;
    if (latestApplied == null || pendingFocus == null) {
      return;
    }
    const doc = groupRef.current?.ownerDocument ?? document;
    // Focus that the user moved elsewhere in the list's document stays there.
    if (
      doc.activeElement !== latestApplied.focusedBefore &&
      !isFocusDetached(doc)
    ) {
      return;
    }
    resolveFocus(pendingFocus, keys)?.focus();
  }, [announce, getItemKey, groupRef, resolveFocus, value]);

  return {pendingChangesRef, requestChange};
}
