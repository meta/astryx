// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file useSheetPresence.ts
 * @input Whether a sheet that renders nothing at rest is open
 * @output Whether its host keeps the sheet mounted, and the ref callback the
 *   host passes to BottomSheet
 * @position Shared by MenuBottomSheet and DateRangeInput's sheet
 *
 * The sheet mounts as it opens. After it closes it stays until its native
 * dialog has closed, which BottomSheet does when the exit ends, so the exit
 * plays out and focus returns to the trigger. The ref callback listens for
 * that `close` event on the panel's dialog.
 */

import {useCallback, useState} from 'react';
import {useCommittedRef} from '../hooks/useCommittedRef';

export interface SheetPresence {
  /** False once the closed sheet's dialog has closed: render nothing. */
  readonly isMounted: boolean;
  /** Pass to BottomSheet's `ref`. */
  readonly panelRef: (panel: HTMLDivElement | null) => (() => void) | undefined;
}

export function useSheetPresence(isOpen: boolean): SheetPresence {
  const [isMounted, setIsMounted] = useState(isOpen);
  if (isOpen && !isMounted) {
    setIsMounted(true);
  }
  const isOpenRef = useCommittedRef(isOpen);
  const panelRef = useCallback(
    (panel: HTMLDivElement | null) => {
      const dialog = panel?.closest('dialog');
      if (dialog == null) {
        return undefined;
      }
      // A sheet that mounts closed never presents its dialog, so it leaves
      // at once.
      if (!isOpenRef.current && !dialog.open) {
        setIsMounted(false);
        return undefined;
      }
      // A re-present while open also closes the dialog, so only a close
      // while the sheet is closed ends the exit.
      const handleClose = () => {
        if (!isOpenRef.current) {
          setIsMounted(false);
        }
      };
      dialog.addEventListener('close', handleClose);
      return () => dialog.removeEventListener('close', handleClose);
    },
    [isOpenRef],
  );
  return {isMounted, panelRef};
}
