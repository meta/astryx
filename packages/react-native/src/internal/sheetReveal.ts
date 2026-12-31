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

/** The token before the first opening: closed, so the first report starts an opening. */
function closedToken(): OpeningToken {
  return {...newToken(0), closed: true, backTaken: true};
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

/**
 * Keeps `field` above its own bottom sheet (see the file comment). `isOpen`: whether the sheet is open now. A report
 * that comes after a close and before the next open (a late layout or presentation report of the closing sheet) is
 * ignored. Without it, every report after a close starts a new opening.
 */
export function useSheetFieldReveal(
  field: () => HostInstance | null,
  isOpen?: boolean,
): SheetFieldReveal {
  const provided = useRevealScrollerContext();
  const chromeSource = useProvidedChromeScroll();
  const reduced = useMotion().reduced;
  const owner = provided ?? chromeSource;
  // The screen's chrome scroll source holds the room a field near the content's end needs (Android).
  const room = revealRoomOf(chromeSource);
  const latest = React.useRef({owner, reduced, field, room, isOpen});
  latest.current = {owner, reduced, field, room, isOpen};
  // Counts the sheet's openings (closed → open), so a report of an opening that has closed cannot start a new one.
  const openings = React.useRef(0);
  const wasOpen = React.useRef(false);
  if (isOpen === true && !wasOpen.current) {
    openings.current += 1;
  }
  wasOpen.current = isOpen === true;
  // A sheet reports its top as it settles (its first reports can come before it has its final height: higher or lower).
  // Each report of a new top scrolls by what is still missing for it, one at a time (a report that comes while a scroll
  // runs waits for it, and only the newest waiting one counts). The field only ever moves up: a lower top needs no
  // scroll unless the field was held under the top chrome, and then it moves into the room the lower top leaves. Each opening is one token with one way
  // back (the first scroll's, to where the page was before the opening). Every scroll the opening starts checks the
  // token right before it scrolls (internal/revealAbove); a close marks it closed, drops what waits for it and takes
  // the way back once. Nothing scrolls for a closed opening.
  const token = React.useRef<OpeningToken>(closedToken());

  const onSheetClose = React.useCallback(() => {
    const closed = token.current;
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
      const open = latest.current.isOpen;
      if (open === false) {
        return;
      }
      let at = token.current;
      if (at.closed) {
        // A new opening, unless the open sheet is still the one that closed (its late report).
        if (open === true && at.id === openings.current) {
          return;
        }
        at = newToken(open === true ? openings.current : at.id + 1);
        token.current = at;
      }
      if (at.revealedTop !== null && Math.abs(top - at.revealedTop) <= 0.5) {
        return;
      }
      if (at.inFlight) {
        at.waitingTop = top;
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
