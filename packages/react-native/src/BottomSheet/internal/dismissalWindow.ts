// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/BottomSheet/internal/dismissalWindow.ts
 * @input Whether the sheet is open and whether it is still on the screen
 * @output useDismissalWindow: counts the sheet as open while it is, and holds system presentations back from its close
 *   until it has left the screen plus UIKit's settle time (platform/presentationSettle)
 * @position The drawn sheet (presented: its exit motion and Modal) and the native sheet (shown: until the host reports
 *   it dismissed) both call it.
 */
import React from 'react';
import {
  beginDismissal,
  DISMISS_SETTLE_MS,
  markSheetOpen,
} from '../../platform/presentationSettle';

/** Holds presentations back while a sheet that was open is leaving (see platform/presentationSettle). */
export function useDismissalWindow(
  isOpen: boolean,
  isPresented: boolean,
): void {
  const end = React.useRef<(() => void) | null>(null);
  const wasOpen = React.useRef(isOpen);
  React.useLayoutEffect(() => (isOpen ? markSheetOpen() : undefined), [isOpen]);
  // In the commit (a layout effect), so a presentation asked for in the same handler as the close sees it.
  React.useLayoutEffect(() => {
    if (wasOpen.current && !isOpen && end.current === null) {
      end.current = beginDismissal();
    }
    if (isOpen && end.current !== null) {
      end.current();
      end.current = null;
    }
    wasOpen.current = isOpen;
  }, [isOpen]);
  React.useEffect(() => {
    if (isPresented || end.current === null) {
      return undefined;
    }
    const finish = end.current;
    const timer = setTimeout(() => {
      finish();
      if (end.current === finish) {
        end.current = null;
      }
    }, DISMISS_SETTLE_MS);
    return () => clearTimeout(timer);
  }, [isPresented]);
  React.useEffect(
    () => () => {
      end.current?.();
    },
    [],
  );
}
