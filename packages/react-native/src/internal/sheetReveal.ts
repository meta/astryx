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
  // At most one scroll per opening. A report that needs no scroll (the sheet's first report can come before it has its
  // final height) leaves the next report free to scroll. `opening` counts openings, so a reveal that resolves after its
  // sheet closed scrolls back at once.
  const opening = React.useRef(0);
  const inFlight = React.useRef<number | null>(null);
  const restore = React.useRef<(() => void) | null>(null);

  const onSheetClose = React.useCallback(() => {
    opening.current += 1;
    inFlight.current = null;
    const back = restore.current;
    restore.current = null;
    back?.();
  }, []);

  const onSheetTop = React.useCallback(
    (top: number | null) => {
      if (top === null) {
        onSheetClose();
        return;
      }
      const node = latest.current.field();
      const reveal = revealAboveOf(latest.current.owner);
      const at = opening.current;
      if (
        node === null ||
        reveal === null ||
        inFlight.current === at ||
        restore.current !== null
      ) {
        return;
      }
      inFlight.current = at;
      node.measureInWindow((x, y, width, height) => {
        void reveal(
          {x, y, width, height},
          top,
          !latest.current.reduced,
          node,
          latest.current.room,
        ).then(back => {
          if (inFlight.current === at) {
            inFlight.current = null;
          }
          if (back === null) {
            return;
          }
          if (opening.current !== at) {
            back();
            return;
          }
          restore.current = back;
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
