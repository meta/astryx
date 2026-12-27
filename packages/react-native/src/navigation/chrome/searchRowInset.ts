// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The drawn header search row's height per stack screen (router-internal), for binaries whose stack screen takes it
 * natively (AstryxStackScreen revision 10, `searchRowInset`): the screen adds it to its top safe area, so the content
 * scroll view's inset (and with it UIKit's soft scroll edge) covers the bar and the row, as for a search field inside
 * the bar. The reported top inset then includes the row; the content is not padded for it a second time.
 */
import React, {useSyncExternalStore} from 'react';

let insets: ReadonlyMap<string, number> = new Map();
const listeners = new Set<() => void>();

function emit(): void {
  for (const listener of listeners) {
    listener();
  }
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Sets a route's row height (0 or less: none). */
export function setSearchRowInset(routeKey: string, height: number): void {
  const next = height > 0 ? Math.round(height * 100) / 100 : 0;
  if ((insets.get(routeKey) ?? 0) === next) {
    return;
  }
  const map = new Map(insets);
  if (next > 0) {
    map.set(routeKey, next);
  } else {
    map.delete(routeKey);
  }
  insets = map;
  emit();
}

export function searchRowInsetOf(routeKey: string): number {
  return insets.get(routeKey) ?? 0;
}

/** The row heights of `routeKeys` (a host re-renders only when one of its own routes changes). */
export function useSearchRowInsets(
  routeKeys: readonly string[],
): ReadonlyMap<string, number> {
  const read = () =>
    routeKeys
      .filter(key => insets.has(key))
      .map(key => `${key}\u0000${insets.get(key)}`)
      .join('\n');
  const joined = useSyncExternalStore(subscribe, read, read);
  return React.useMemo(
    () =>
      new Map(
        joined === ''
          ? []
          : joined.split('\n').map(item => {
              const [key, value] = item.split('\u0000');
              return [key!, Number(value)] as const;
            }),
      ),
    [joined],
  );
}

export function resetSearchRowInsetsForTesting(): void {
  insets = new Map();
  emit();
}
