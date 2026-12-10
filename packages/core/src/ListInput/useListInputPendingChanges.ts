// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file useListInputPendingChanges.ts
 * @input ListInput's value, its item key, the live region's `announce` and
 *   the records' focus targets
 * @output `useListInputPendingChanges`: the changes ListInput asked its owner
 *   for, `requestChange`, which adds one, and `recordChanged`, which a
 *   record's ref callback calls as the record attaches or detaches. Each
 *   change applies when the owner's value applies it: its announcement is
 *   made and focus moves.
 * @position Internal to ListInput. ListInput is controlled, so an add or a
 *   removal it asks for lands only when the owner commits a value. It holds
 *   no Effect: the records' ref callbacks start the pass, as Tokenizer's
 *   controls hand focus over in their ref callbacks.
 */

import {useCallback, useRef, type Key, type RefObject} from 'react';
import {useCommittedRef} from '../hooks/useCommittedRef';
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
  /** The element that takes focus, read once the change applies. */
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
  const isPassQueuedRef = useRef(false);
  const committedRef = useCommittedRef({
    value,
    getItemKey,
    announce,
    resolveFocus,
  });

  const requestChange = useCallback(
    (itemKey: string, change: PendingChange) => {
      const pendingChanges = pendingChangesRef.current;
      // A record keeps one request. The newest request is last in the map.
      pendingChanges.delete(itemKey);
      pendingChanges.set(itemKey, change);
    },
    [],
  );

  // An add applies when its record attaches, a removal when its record
  // detaches. One commit can attach and detach several records, and a removed
  // record detaches before the records that replace it attach. So the pass
  // runs once, in a microtask after the commit: it reads the committed value,
  // finds the requests that value applied, announces each, and moves focus
  // for the latest one.
  const recordChanged = useCallback(() => {
    if (pendingChangesRef.current.size === 0 || isPassQueuedRef.current) {
      return;
    }
    isPassQueuedRef.current = true;
    queueMicrotask(() => {
      isPassQueuedRef.current = false;
      const group = groupRef.current;
      // The list left the page with the commit.
      if (group == null) {
        return;
      }
      const {
        value: committedValue,
        getItemKey: keyOf,
        announce: announceNow,
        resolveFocus: focusTargetFor,
      } = committedRef.current;
      const pendingChanges = pendingChangesRef.current;
      const keys = committedValue.map(item => String(keyOf(item)));
      let latestApplied: PendingChange | null = null;
      for (const [itemKey, pendingChange] of pendingChanges) {
        if (keys.includes(itemKey) === (pendingChange.type === 'add')) {
          pendingChanges.delete(itemKey);
          announceNow(pendingChange.announcement(keys));
          latestApplied = pendingChange;
        }
      }
      const pendingFocus = latestApplied?.focus;
      if (latestApplied == null || pendingFocus == null) {
        return;
      }
      const doc = group.ownerDocument;
      // Focus that the user moved elsewhere in the list's document stays there.
      if (
        doc.activeElement !== latestApplied.focusedBefore &&
        !isFocusDetached(doc)
      ) {
        return;
      }
      focusTargetFor(pendingFocus, keys)?.focus();
    });
  }, [committedRef, groupRef]);

  return {pendingChangesRef, requestChange, recordChanged};
}
