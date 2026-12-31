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
import {
  cancelRevealSettle,
  revealAboveOf,
  revealRoomOf,
  subscribeRevealTopMoved,
} from './revealAbove';
import type {RevealToken} from './revealAbove';

export interface SheetFieldReveal {
  /** Provide through SheetTopReportContext around the sheet (`null`: the sheet closes, by any route). */
  readonly onSheetTop: (top: number | null) => void;
  /** Call as the sheet closes: the page scrolls back. */
  readonly onSheetClose: () => void;
}

/**
 * One opening of the sheet. It owns the current sheet line (the latest top report), the one way back, and the
 * subscription to the top chrome line; every reveal reads the line from here when it computes.
 */
interface OpeningToken extends RevealToken {
  back: (() => void) | null;
  backTaken: boolean;
  /** A reveal of this opening runs (its scroll has not come to rest). */
  inFlight: boolean;
  line: number | null;
  /** A report came while a reveal ran: one recompute once it comes to rest. */
  pending: boolean;
  stopTop: (() => void) | null;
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
    line: null,
    pending: false,
    stopTop: null,
  };
}

/** The opening's way back, at most once: to where the page was before the opening's first scroll. */
function takeWayBack(opening: OpeningToken): void {
  opening.stopTop?.();
  opening.stopTop = null;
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
  // A sheet reports its top as it settles (its first reports can come before it has its final height: higher or lower),
  // and a drawn header reports its collapse after the scroll that collapsed it. Each report recomputes once through the
  // opening: what is still missing for the field against the opening's current sheet line and the current top chrome
  // line, at most one scroll, the field only ever moving up. A report that comes while a reveal's scroll runs waits for
  // it to come to rest (Android drops a new scroll to the same place while it stops a running one). Every scroll the
  // opening starts checks the token right before it scrolls (internal/revealAbove); a close marks it closed, drops the
  // subscription and takes the way back once. Nothing scrolls for a closed opening.
  const token = React.useRef<OpeningToken>(closedToken());

  const onSheetClose = React.useCallback(() => {
    const closed = token.current;
    closed.closed = true;
    closed.pending = false;
    closed.stopTop?.();
    closed.stopTop = null;
    cancelRevealSettle(closed);
    takeWayBack(closed);
  }, []);

  const recompute = React.useCallback(function run(at: OpeningToken): void {
    if (at.closed || at.line === null) {
      return;
    }
    if (at.inFlight) {
      at.pending = true;
      return;
    }
    const node = latest.current.field();
    const reveal = revealAboveOf(latest.current.owner);
    if (node === null || reveal === null) {
      return;
    }
    at.inFlight = true;
    // A cancelled scroll (a touch, the page's own scroll) drops the waiting recompute: the person has the page now.
    const rest = (cancelled = false) => {
      if (!at.inFlight) {
        return;
      }
      at.inFlight = false;
      at.settled = undefined;
      const again = at.pending;
      at.pending = false;
      if (again && !cancelled) {
        run(at);
      }
    };
    // A scroll that came to rest recomputes once: a header may have collapsed with it (the field moves into the room
    // it freed). Nothing missing means no scroll, so this ends.
    at.settled = cancelled => {
      if (!cancelled) {
        at.pending = true;
      }
      rest(cancelled);
    };
    // The opening hears the top chrome line until it closes; a field that went away (its screen unmounted with the
    // sheet open) drops the subscription at the next report.
    at.stopTop ??= subscribeRevealTopMoved(() => {
      if (at.closed || latest.current.field() === null) {
        at.stopTop?.();
        at.stopTop = null;
        return;
      }
      run(at);
    });
    const line = at.line;
    node.measureInWindow((x, y, width, height) => {
      if (at.closed) {
        at.inFlight = false;
        return;
      }
      void reveal(
        {x, y, width, height},
        line,
        !latest.current.reduced,
        node,
        latest.current.room,
        at,
      ).then(back => {
        // The first scroll of the opening keeps its way back (to where the page was before it).
        if (back !== null && at.back === null) {
          at.back = back;
        }
        if (at.closed) {
          at.inFlight = false;
          // A scroll that started before the close and resolved after it: the opening's way back, once.
          takeWayBack(at);
          return;
        }
        if (back === null) {
          rest();
        }
      });
    });
  }, []);

  const onSheetTop = React.useCallback(
    (top: number | null): void => {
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
      if (at.line !== null && Math.abs(top - at.line) <= 0.5) {
        return;
      }
      at.line = top;
      recompute(at);
    },
    [onSheetClose, recompute],
  );

  return React.useMemo(
    () => ({onSheetTop, onSheetClose}),
    [onSheetTop, onSheetClose],
  );
}
