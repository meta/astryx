// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * `onDismissed` bookkeeping: one report per presentation,
 * once it is closed (not hidden, not retained) and its window is gone. Each presentation is its own record (a
 * generation), and a window-gone report goes to the presentation it belongs to: the one the person or the system took
 * away, else the oldest one still leaving (native dismissals finish in the order they were asked for). A late report
 * from a previous presentation after a quick reopen therefore settles that presentation, never the one on screen. A
 * report is never given while the surface is on screen or still leaving: a presentation that has gone while a later
 * one is up is reported once that one has gone too, in order, so close → reopen → close reports both closes, each once.
 */
import React from 'react';

type Showing = {
  closed: boolean;
  gone: boolean;
  reported: boolean;
  takenAway: boolean;
};

export type DismissedReport = {
  /** A presentation began (its window went up, or the surface showed). */
  presented: () => void;
  /** The presentation on screen began to leave: `closed` false for a hide; `reportsGone` false when nothing will report its window gone (it is gone now). */
  leaving: (closed: boolean, reportsGone: boolean) => void;
  /** The owner closed while nothing was on screen (a hidden surface closed). */
  closed: () => void;
  /** A window-gone report from the native side. */
  gone: () => void;
  /** The person or the system took the window on screen away; its gone report follows through `gone`. */
  takenAway: () => void;
};

export function useDismissedReport(
  onDismissed: (() => void) | undefined,
): DismissedReport {
  const callback = React.useRef(onDismissed);
  callback.current = onDismissed;
  const [report] = React.useState<DismissedReport>(() => {
    let current: Showing | null = null;
    let lastLeft: Showing | null = null;
    const leavingInOrder: Showing[] = [];
    const owed: Showing[] = [];
    const awaitingItsOwnReport = (showing: Showing | null) =>
      showing !== null && showing.takenAway && !showing.gone ? showing : null;
    // Nothing of this surface on screen or still leaving.
    const isAllGone = () =>
      current === null &&
      leavingInOrder.length === 0 &&
      awaitingItsOwnReport(lastLeft) === null;
    // A presentation closed and gone is owed its report; owed reports are given, in order, once all is gone.
    const settle = (showing: Showing) => {
      if (!showing.reported && showing.closed && showing.gone) {
        showing.reported = true;
        owed.push(showing);
      }
      if (owed.length === 0 || !isAllGone()) {
        return;
      }
      const count = owed.splice(0).length;
      for (let i = 0; i < count; i++) {
        callback.current?.();
      }
    };
    return {
      presented: () => {
        current = {
          closed: false,
          gone: false,
          reported: false,
          takenAway: false,
        };
        lastLeft = null;
      },
      leaving: (closed, reportsGone) => {
        const showing = current;
        if (showing === null) {
          return;
        }
        current = null;
        lastLeft = showing;
        showing.closed = closed;
        // Taken away: its own gone report is matched to it directly, never through the order of dismissals.
        if (!showing.gone && !showing.takenAway) {
          if (reportsGone) {
            leavingInOrder.push(showing);
          } else {
            showing.gone = true;
          }
        }
        settle(showing);
      },
      closed: () => {
        if (current !== null || lastLeft === null) {
          return;
        }
        lastLeft.closed = true;
        settle(lastLeft);
      },
      gone: () => {
        const showing =
          awaitingItsOwnReport(current) ??
          awaitingItsOwnReport(lastLeft) ??
          leavingInOrder.shift();
        if (showing === undefined) {
          return;
        }
        showing.gone = true;
        settle(showing);
      },
      takenAway: () => {
        if (current !== null) {
          current.takenAway = true;
        }
      },
    };
  });
  return report;
}

/**
 * Calls `presented` / `leaving` as `isPresented` changes (not on mount), and `closed` when the owner closes while nothing
 * is on screen. Layout effects: a leave is registered in the commit that starts it, before a window's gone report.
 * A window or host reports gone from a native event or a passive effect (a child's layout effect in the closing commit
 * would run before this one).
 */
export function useDismissedTransitions(
  report: DismissedReport,
  isPresented: boolean,
  isClosed: boolean,
  reportsGone: boolean,
): void {
  const was = React.useRef(false);
  React.useLayoutEffect(
    () => {
      if (isPresented === was.current) {
        return;
      }
      was.current = isPresented;
      if (isPresented) {
        report.presented();
      } else {
        report.leaving(isClosed, reportsGone);
      }
    }, // eslint-disable-next-line react-hooks/exhaustive-deps -- a transition of isPresented decides; the rest is read then
    [isPresented],
  );
  React.useLayoutEffect(() => {
    if (isClosed && !was.current) {
      report.closed();
    }
  }, [isClosed, report]);
}
