// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/internal/sheetReveal.ts
 * @input the field that opens a bottom sheet, the sheet's top in window coordinates (BottomSheet reports it through
 *   internal/sheetTopReport), the page's scroll owner (a RevealScrollerProvider, else the chrome scroll source) and
 *   Reduce Motion
 * @output `useSheetFieldReveal(field)` (`field` gives the field's host view): the report to provide around the sheet (SheetTopReportContext), and the close
 *   to call when the sheet closes
 * @position The date fields' bottom sheet (DateInput/internal/DateSegment) must never cover its field. When the sheet
 *   opens and reports its top, the page scrolls the field a margin above it, once per opening; on close the page scrolls
 *   back. Nothing moves when the field already clears the top, when the field does not measure against the page's
 *   scroll view, or in a modal surface (internal/pageScrollCleared clears both scroll owners there).
 */
import React from 'react';
import type {HostInstance} from 'react-native';
import {useProvidedChromeScroll} from '../platform/chromeScroll';
import {useRevealScrollerContext} from '../platform/keyboardReveal';
import {useMotion} from '../platform/useMotion';
import {revealAboveOf, revealRoomOf} from './revealAbove';

export interface SheetFieldReveal {
  /** Provide through SheetTopReportContext around the sheet (`null`: the sheet closes, by any route). */
  readonly onSheetTop: (top: number | null) => void;
  /** Call as the sheet closes: the page scrolls back. */
  readonly onSheetClose: () => void;
}

/** Keeps `field` above its own bottom sheet (see the file comment). */
export function useSheetFieldReveal(
  field: () => HostInstance | null,
): SheetFieldReveal {
  const provided = useRevealScrollerContext();
  const chromeSource = useProvidedChromeScroll();
  const reduced = useMotion().reduced;
  const owner = provided ?? chromeSource;
  // The screen's chrome scroll source holds the room a field near the content's end needs (Android).
  const room = revealRoomOf(chromeSource);
  const latest = React.useRef({owner, reduced, field, room});
  latest.current = {owner, reduced, field, room};
  // A sheet reports its top as it rises (its first reports can come before it has its full height). Each report whose
  // top is higher than the last one revealed for scrolls by what is still missing, one at a time: a report that comes
  // while a scroll runs waits for it, and only the highest waiting one counts. The page comes back to where it was before
  // the first scroll of the opening. `opening` counts openings, so a reveal that resolves after its sheet closed scrolls
  // back at once.
  const opening = React.useRef(0);
  const inFlight = React.useRef<number | null>(null);
  const restore = React.useRef<(() => void) | null>(null);
  const revealedTop = React.useRef<number | null>(null);
  const waitingTop = React.useRef<number | null>(null);

  const onSheetClose = React.useCallback(() => {
    opening.current += 1;
    inFlight.current = null;
    revealedTop.current = null;
    waitingTop.current = null;
    const back = restore.current;
    restore.current = null;
    back?.();
  }, []);

  const onSheetTop = React.useCallback(
    function onTop(top: number | null): void {
      if (top === null) {
        onSheetClose();
        return;
      }
      const at = opening.current;
      if (revealedTop.current !== null && top >= revealedTop.current - 0.5) {
        return;
      }
      if (inFlight.current === at) {
        waitingTop.current =
          waitingTop.current === null ? top : Math.min(waitingTop.current, top);
        return;
      }
      const node = latest.current.field();
      const reveal = revealAboveOf(latest.current.owner);
      if (node === null || reveal === null) {
        return;
      }
      inFlight.current = at;
      revealedTop.current = top;
      node.measureInWindow((x, y, width, height) => {
        void reveal(
          {x, y, width, height},
          top,
          !latest.current.reduced,
          node,
          latest.current.room,
        ).then(back => {
          if (opening.current !== at) {
            back?.();
            return;
          }
          inFlight.current = null;
          // The first scroll of the opening keeps its way back (to where the page was before it).
          if (back !== null && restore.current === null) {
            restore.current = back;
          }
          const next = waitingTop.current;
          waitingTop.current = null;
          if (next !== null) {
            onTop(next);
          }
        });
      });
    },
    [onSheetClose],
  );

  return React.useMemo(
    () => ({onSheetTop, onSheetClose}),
    [onSheetTop, onSheetClose],
  );
}
