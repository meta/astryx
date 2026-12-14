// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file useMediaQuery.ts
 * @input Uses React use, useSyncExternalStore, useCallback, subscribeToQuery
 *   (utils/coarsePointer.ts) and ThemeReducesMotionContext
 *   (privateAttributes/reducedMotion.stylex.ts)
 * @output Exports useMediaQuery hook for responsive breakpoint detection
 * @position Core hook; used by consumers for responsive patterns
 *
 * SSR-safe media query hook that subscribes to window.matchMedia changes
 * via useSyncExternalStore — the canonical React pattern for external
 * browser state. Every caller of a query shares one watch.
 *
 * SYNC: When modified, update:
 * - /packages/core/src/hooks/index.ts
 */

import {use, useCallback, useSyncExternalStore} from 'react';
import {ThemeReducesMotionContext} from '../privateAttributes/reducedMotion.stylex';
import {subscribeToQuery} from '../utils/coarsePointer';

// A query about the Reduce Motion setting, spelled bare or with `reduce`,
// and its `no-preference` form.
const REDUCE_MOTION_FEATURE =
  /\(\s*prefers-reduced-motion\s*(?::\s*reduce\s*)?\)/gi;
const NO_PREFERENCE_FEATURE =
  /\(\s*prefers-reduced-motion\s*:\s*no-preference\s*\)/gi;
// Conditions that always and never match in a window. They stand in for the
// setting's answer inside a longer query.
const ALWAYS_MATCHES = '(min-width: 0px)';
const NEVER_MATCHES = '(not (min-width: 0px))';

/**
 * The query asked under a theme with `reducedMotion: 'always'`. The setting
 * counts as on: its `reduce` feature always matches and `no-preference` never
 * does. Every other feature in the query still decides.
 */
function withReduceMotionOn(query: string): string {
  return query
    .replace(NO_PREFERENCE_FEATURE, NEVER_MATCHES)
    .replace(REDUCE_MOTION_FEATURE, ALWAYS_MATCHES);
}

/**
 * SSR-safe media query hook.
 * Returns whether the given media query matches. Where the window has no
 * `matchMedia`, as in a test DOM, it returns `serverDefault`. All callers of
 * the same query share one listener.
 *
 * @param query - CSS media query string
 * @param serverDefault - Value to return during SSR. Pass a server-side hint
 *   (e.g. derived from User-Agent or client hints) to avoid a layout flash.
 *
 * @example
 * ```
 * const isMobile = useMediaQuery('(max-width: 768px)');
 * const isMobile = useMediaQuery('(max-width: 768px)', defaultIsMobile);
 * ```
 */
export function useMediaQuery(query: string, serverDefault = false): boolean {
  const reducesMotion = use(ThemeReducesMotionContext);
  const askedQuery = reducesMotion ? withReduceMotionOn(query) : query;
  // Under such a theme, a query that is exactly the `reduce` feature, the bare
  // feature or the `no-preference` feature has a fixed answer, on the server
  // too. Any other spelling keeps the server default there.
  const asked = askedQuery.trim();
  const fixedAnswer = !reducesMotion
    ? undefined
    : asked === ALWAYS_MATCHES
      ? true
      : asked === NEVER_MATCHES
        ? false
        : undefined;

  const subscribe = useCallback(
    (onStoreChange: () => void) => subscribeToQuery(askedQuery, onStoreChange),
    [askedQuery],
  );

  const getSnapshot = useCallback(
    () =>
      typeof window.matchMedia === 'function'
        ? window.matchMedia(askedQuery).matches
        : serverDefault,
    [askedQuery, serverDefault],
  );

  const getServerSnapshot = useCallback(
    () => fixedAnswer ?? serverDefault,
    [fixedAnswer, serverDefault],
  );

  const matches = useSyncExternalStore(
    subscribe,
    getSnapshot,
    getServerSnapshot,
  );
  return fixedAnswer ?? matches;
}
