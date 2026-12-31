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
import {cancelRevealSettle, revealAboveOf, revealRoomOf} from './revealAbove';
import type {RevealToken} from './revealAbove';

export interface SheetFieldReveal {
  /** Provide through SheetTopReportContext around the sheet (`null`: the sheet closes, by any route). */
  readonly onSheetTop: (top: number | null) => void;
  /** Call as the sheet closes: the page scrolls back. */
  readonly onSheetClose: () => void;
}

/** One opening of the sheet: the reveal token every scroll checks, its one way back and its reveal state. */
interface OpeningToken extends RevealToken {
  back: (() => void) | null;
  backTaken: boolean;
  inFlight: boolean;
  revealedTop: number | null;
  waitingTop: number | null;
}

function newToken(id: number): OpeningToken {
  return {
    id,
    closed: false,
    back: null,
    backTaken: false,
    inFlight: false,
    revealedTop: null,
    waitingTop: null,
  };
}

/** The opening's way back, at most once: to where the page was before the opening's first scroll. */
function takeWayBack(opening: OpeningToken): void {
  if (opening.back === null || opening.backTaken) {
    return;
  }
  opening.backTaken = true;
  opening.back();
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
  // while a scroll runs waits for it, and only the highest waiting one counts. Each opening is one token with one way
  // back (the first scroll's, to where the page was before the opening). Every scroll the opening starts checks the
  // token right before it scrolls (internal/revealAbove); a close marks it closed, drops what waits for it and takes
  // the way back once. Nothing scrolls for a closed opening.
  const token = React.useRef<OpeningToken>(newToken(0));

  const onSheetClose = React.useCallback(() => {
    const closed = token.current;
    token.current = newToken(closed.id + 1);
    closed.closed = true;
    closed.waitingTop = null;
    cancelRevealSettle(closed);
    takeWayBack(closed);
  }, []);

  const onSheetTop = React.useCallback(
    function onTop(top: number | null): void {
      if (top === null) {
        onSheetClose();
        return;
      }
      const at = token.current;
      if (at.revealedTop !== null && top >= at.revealedTop - 0.5) {
        return;
      }
      if (at.inFlight) {
        at.waitingTop =
          at.waitingTop === null ? top : Math.min(at.waitingTop, top);
        return;
      }
      const node = latest.current.field();
      const reveal = revealAboveOf(latest.current.owner);
      if (node === null || reveal === null) {
        return;
      }
      at.inFlight = true;
      at.revealedTop = top;
      node.measureInWindow((x, y, width, height) => {
        if (at.closed) {
          return;
        }
        void reveal(
          {x, y, width, height},
          top,
          !latest.current.reduced,
          node,
          latest.current.room,
          at,
        ).then(back => {
          at.inFlight = false;
          // The first scroll of the opening keeps its way back (to where the page was before it).
          if (back !== null && at.back === null) {
            at.back = back;
          }
          if (at.closed) {
            // A scroll that started before the close and resolved after it: the opening's way back, once.
            takeWayBack(at);
            return;
          }
          const next = at.waitingTop;
          at.waitingTop = null;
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
