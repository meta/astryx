// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file useSheetPresence.ts
 * @input Whether a sheet that renders nothing at rest is open
 * @output Whether its host keeps the sheet mounted, and the ref the host
 *   passes to BottomSheet
 * @position Shared by MenuBottomSheet and DateRangeInput's sheet
 *
 * The sheet mounts as it opens. After it closes it stays until its native
 * dialog has closed, which BottomSheet does when the exit ends, so the exit
 * plays out and focus returns to the trigger.
 */

import {useEffect, useRef, useState, type RefObject} from 'react';

export interface SheetPresence {
  /** False once the closed sheet's dialog has closed: render nothing. */
  readonly isMounted: boolean;
  /** Pass to BottomSheet's `ref`. */
  readonly panelRef: RefObject<HTMLDivElement | null>;
}

export function useSheetPresence(isOpen: boolean): SheetPresence {
  const [isMounted, setIsMounted] = useState(isOpen);
  if (isOpen && !isMounted) {
    setIsMounted(true);
  }
  const panelRef = useRef<HTMLDivElement | null>(null);
  // Synchronizes the mount with the native <dialog>: the sheet leaves on the
  // dialog's close event, which only the browser raises.
  useEffect(() => {
    if (isOpen || !isMounted) {
      return;
    }
    const dialog = panelRef.current?.closest('dialog');
    if (dialog == null || !dialog.open) {
      // eslint-disable-next-line @eslint-react/set-state-in-effect -- the native <dialog> has already closed, so the exit is over: unmount the sheet
      setIsMounted(false);
      return;
    }
    const handleClose = () => setIsMounted(false);
    dialog.addEventListener('close', handleClose);
    return () => dialog.removeEventListener('close', handleClose);
  }, [isMounted, isOpen]);
  return {isMounted, panelRef};
}
