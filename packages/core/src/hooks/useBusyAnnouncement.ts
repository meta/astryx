// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file useBusyAnnouncement.ts
 * @input Whether the owning control is busy, the words to announce, a ref to
 *   an element inside the control, and whether another owner announces the
 *   busy start
 * @output Announces each busy start once, through the shared polite channel
 *   or a persistent region inside the open modal dialog holding the control
 * @position Core a11y hook for controls that show a decorative busy Spinner.
 *   It is a shared detail of the busy controls, so it is not in hooks/index.ts.
 */

// The busy Spinner is decorative, so the control announces its busy state,
// once for each busy start (AST-086). A re-render or a StrictMode replay does
// not repeat it, and the settle re-arms it. An owner calls the returned function
// when it announces the outcome. A busy start that is not yet announced is
// then dropped, so it never follows its own outcome. The same happens when
// another owner takes the busy start. The busy start then stays quiet until it
// ends. While a native modal is
// open, the page-body channel is not exposed. So a control in a modal
// announces through that dialog's polite region, also in a modal that an app
// renders without Astryx.

import {useCallback, useEffect, useRef, type RefObject} from 'react';
import {useIsomorphicLayoutEffect} from './useIsomorphicLayoutEffect';
import {
  announceInModal,
  enclosingModalDialog,
  takeJoinedAnnouncement,
  useAnnounce,
  withdrawPendingAnnouncement,
  type WithdrawAnnouncement,
} from './useAnnounce';

export function useBusyAnnouncement(
  isBusy: boolean,
  message: string,
  elementRef: RefObject<Element | null>,
  isAnnouncedElsewhere?: boolean,
): () => void {
  const announce = useAnnounce();
  const hasAnnouncedRef = useRef(false);
  const frameRef = useRef<number | null>(null);
  // This busy start's share of the shared channel's pending text, until it
  // settles.
  const channelMessageRef = useRef<object | null>(null);
  // Or how to take back its write inside a modal, wherever the modal moves
  // it, until it settles.
  const modalMessageRef = useRef<WithdrawAnnouncement | null>(null);
  // The busy start still beginning, until the task that commits it ends,
  // including updates the commit's layout effects cause. Null once it began.
  const startRef = useRef<object | null>({});
  // Effect: synchronizes the hand-off with the task that commits a busy start.
  // Not a callback, ref callback or CSS because only the commit's own task can
  // tell whether another owner was busy as the busy start began; its passive
  // Effect can run in a later task.
  useIsomorphicLayoutEffect(() => {
    if (!isBusy) {
      startRef.current = {};
      return;
    }
    const start = startRef.current;
    // Another owner busy as this busy start begins announces it, so it stays
    // quiet until it ends.
    if (isAnnouncedElsewhere && start != null) {
      hasAnnouncedRef.current = true;
    }
    // A busy start that ends within its task leaves the next one open.
    queueMicrotask(() => {
      if (startRef.current === start) {
        startRef.current = null;
      }
    });
  }, [isAnnouncedElsewhere, isBusy]);
  // Effect: synchronizes the polite live region with `isBusy`. Not a callback,
  // ref callback or CSS because the message waits a frame for a modal's
  // showModal(), and a hand-off cancels a frame still pending.
  useEffect(() => {
    if (!isBusy) {
      hasAnnouncedRef.current = false;
      channelMessageRef.current = null;
      modalMessageRef.current = null;
      return;
    }
    if (hasAnnouncedRef.current) {
      return;
    }
    // Choose the route a frame later: a Dialog opening in the same commit
    // calls showModal() in its own Effect, which runs after this one.
    const frame = requestAnimationFrame(() => {
      frameRef.current = null;
      hasAnnouncedRef.current = true;
      // The nearest open native modal around the control's element, Astryx or
      // app-rendered. Else the shared `useAnnounce` route, which follows the
      // nearest Astryx modal around this hook's caller.
      const dialog = enclosingModalDialog(elementRef.current);
      if (dialog != null) {
        modalMessageRef.current = announceInModal(dialog, message);
      } else {
        announce(message, 'polite');
        channelMessageRef.current = takeJoinedAnnouncement();
      }
    });
    frameRef.current = frame;
    return () => {
      cancelAnimationFrame(frame);
      frameRef.current = null;
    };
  }, [announce, elementRef, isAnnouncedElsewhere, isBusy, message]);

  return useCallback(() => {
    if (frameRef.current != null) {
      cancelAnimationFrame(frameRef.current);
      frameRef.current = null;
      // Still busy until the settled state commits; do not schedule again.
      hasAnnouncedRef.current = true;
    }
    // Written to the channel, or inside the modal, but not yet exposed:
    // withdraw it too.
    if (channelMessageRef.current != null) {
      withdrawPendingAnnouncement(channelMessageRef.current, 'polite');
      channelMessageRef.current = null;
    }
    if (modalMessageRef.current != null) {
      const withdraw = modalMessageRef.current;
      modalMessageRef.current = null;
      withdraw();
    }
  }, []);
}
