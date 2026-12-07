// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file useTabListSelectedReveal.ts
 * @input The selected value, the strip's reveal callback, and the value whose
 *   focus revealed its tab
 * @output useTabListSelectedReveal, which reveals the selected tab when the
 *   selection moves without focus
 * @position Internal to TabList; its one governing hook
 */

import {useEffect, useRef, type RefObject} from 'react';

/**
 * The tab you are on has to be visible. Selection can move without focus: on
 * mount, or when the host sets `value` itself, and neither scrolls the strip
 * the way clicking or arrowing to a tab does. The mount is not a change here:
 * the strip's resize observation reveals the tab then, after the browser's
 * layout.
 */
export function useTabListSelectedReveal(
  value: string | null,
  revealSelectedTabRef: {readonly current: () => void},
  focusRevealedValueRef: RefObject<string | null>,
): void {
  const revealedValueRef = useRef<string | null>(value);
  // Effect: synchronizes the strip's scroll position with the `value` the host
  // commits. Not a callback, ref callback or CSS because a host can change
  // `value` with no event that TabList sees, and no element attaches when only
  // the selection moves.
  useEffect(() => {
    if (revealedValueRef.current === value) {
      return;
    }
    revealedValueRef.current = value;
    if (value != null && focusRevealedValueRef.current === value) {
      // A press or an arrow focused this tab first, and focusing it revealed
      // it. Measuring now would force the new selection's style and layout
      // inside the press, before it can paint. The next frame lays them out
      // anyway, so finish there: the selected weight can still widen the tab.
      const frame = requestAnimationFrame(() => revealSelectedTabRef.current());
      return () => cancelAnimationFrame(frame);
    }
    revealSelectedTabRef.current();
  }, [value, revealSelectedTabRef, focusRevealedValueRef]);
}
