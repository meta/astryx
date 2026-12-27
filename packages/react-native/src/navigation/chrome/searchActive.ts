// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Which stack screens have a drawn header search field being edited (router-internal). The stack host passes
 * `searchActive` to those screens' native views (AstryxStackScreen revision 7): UIKit then hides the navigation bar,
 * animated, as it does for an active UISearchController, and the drawn row moves up into the freed space (it follows
 * the bar's reported edge). An older binary ignores the prop; the row then only collapses the large title.
 */
import React, {useSyncExternalStore} from 'react';

let active: ReadonlySet<string> = new Set();
const listeners = new Set<() => void>();

function emit(): void {
  for (const listener of listeners) {
    listener();
  }
}

/** Marks a route's search field as being edited, or not. */
export function setSearchActive(routeKey: string, isActive: boolean): void {
  if (active.has(routeKey) === isActive) {
    return;
  }
  const next = new Set(active);
  if (isActive) {
    next.add(routeKey);
  } else {
    next.delete(routeKey);
  }
  active = next;
  emit();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/**
 * Which of `routeKeys` have their search field being edited. A host re-renders only when one of its own routes changes
 * (the snapshot is the matching keys joined), never for another stack's search.
 */
export function useSearchActiveRoutes(
  routeKeys: readonly string[],
): ReadonlySet<string> {
  const read = () => routeKeys.filter(key => active.has(key)).join('\n');
  const joined = useSyncExternalStore(subscribe, read, read);
  return React.useMemo(
    () => new Set(joined === '' ? [] : joined.split('\n')),
    [joined],
  );
}

export function isSearchActive(routeKey: string): boolean {
  return active.has(routeKey);
}

export function resetSearchActiveForTesting(): void {
  active = new Set();
  emit();
}
