// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/internal/revealAbove.ts
 * @input a scroll owner (the RevealScroller of platform/keyboardReveal, or a chrome scroll source of
 *   platform/chromeScroll), the reveal-above it registers, and the room a chrome scroll source can add under its content
 * @output `RevealAbove`, `setRevealAbove`, `revealAboveOf`: scroll a window rect above a window line and give back the
 *   scroll it made; `runRevealAbove`: that one flow, which each owner runs through a small adapter; `RevealToken`: one
 *   opening; `RevealRoom`, `setRevealRoom`, `revealRoomOf`, `useRevealRoom`: temporary room under the content
 * @position A surface that covers the bottom of the page (the date fields' bottom sheet, internal/sheetReveal) knows
 *   its own top. It asks the page's scroll owner to move the field above that line, and to scroll back on close. Android's
 *   scroll view stops at the content's end, so a field near the end needs room under the content first: the screen's
 *   chrome scroll source holds that room, and the screen's content padding adds it (navigation/chrome/screen). The
 *   registrations stay internal: the public RevealScroller is unchanged.
 */
import React from 'react';
import {isIOS} from '../platform/constants';
import type {Rect} from '../platform/keyboardReveal';
import {scrollHostOf} from '../../platform/src/nativeEvent';

/** The view a reveal is for: it scrolls only when this view measures against the scroll view (React Native's `measureLayout`). */
export interface RevealTarget {
  measureLayout(
    relativeToNativeNode: unknown,
    onSuccess: (x: number, y: number, width: number, height: number) => void,
    onFail?: () => void,
  ): void;
}

/** A view that measures in the window (the scroll view's host). */
export interface RevealMeasurable {
  measureInWindow(
    callback: (x: number, y: number, width: number, height: number) => void,
  ): void;
}

const tops = new WeakMap<object, () => number>();

/**
 * Registers where the screen's top chrome (status bar, header, search row) ends now, as a window y in dp (the screen's
 * top inset less a drawn header's collapsed part: navigation/chrome/screen). A reveal keeps the whole field below it
 * and below the scroll view's own top.
 */
export function setRevealTop(owner: object, top: () => number): void {
  tops.set(owner, top);
}

const topListeners = new Set<() => void>();

/**
 * Tells pending reveals that a screen's top chrome line moved: a drawn header reports its collapse a few renders after
 * the scroll that collapsed it ended. Listeners run two frames later, once the screens have rendered the new line.
 */
export function notifyRevealTopMoved(): void {
  if (topListeners.size === 0) {
    return;
  }
  requestAnimationFrame(() =>
    requestAnimationFrame(() => {
      [...topListeners].forEach(listener => listener());
    }),
  );
}

function subscribeRevealTopMoved(listener: () => void): () => void {
  topListeners.add(listener);
  return () => {
    topListeners.delete(listener);
  };
}

/** The top chrome's bottom for `owner` (a window y in dp), or 0 when none was registered. */
export function revealTopOf(owner: object | null): number {
  const top = owner === null ? undefined : tops.get(owner)?.();
  return typeof top === 'number' && Number.isFinite(top) && top > 0 ? top : 0;
}

let warnedNoContentView = false;

/**
 * Reads the page's scroll offset from the page's own content view: the scroll view's window y less its content
 * container's window y. The container sits at offset 0 of the content, so this holds with any content inset (iOS rests
 * at a negative offset below its bars and large title) and whatever the content holds (a field inside a scrolled inner
 * area or a transform does not change it). `null` when the scroll view gives no content container; with `warn`, a dev
 * warning says so once (the caller then falls back to the scroll events' offset).
 */
export function readPageOffset(
  scrollView: unknown,
  frame: RevealMeasurable,
  callback: (offset: number | null) => void,
  warn = false,
): void {
  type WithInner = {
    getInnerViewRef?: () => unknown;
    getScrollResponder?: () => WithInner | null | undefined;
  };
  const own = scrollView as WithInner | null;
  // A FlatList or SectionList: the ScrollView under it holds the content view.
  const holder = own?.getInnerViewRef ? own : own?.getScrollResponder?.();
  const inner = holder?.getInnerViewRef?.() as
    Partial<RevealMeasurable> | null | undefined;
  if (typeof inner?.measureInWindow !== 'function') {
    if (warn && __DEV__ && !warnedNoContentView) {
      warnedNoContentView = true;
      console.warn(
        "Astryx: the page's scroll view gives no content view (getInnerViewRef), so a date sheet's reveal reads the page offset from scroll events, which can lag; spread the screen's scroll props on a ScrollView, FlatList or SectionList.",
      );
    }
    callback(null);
    return;
  }
  const measureInner = inner.measureInWindow.bind(inner);
  try {
    frame.measureInWindow((_x, frameY) =>
      measureInner((_ix, innerY) => {
        const offset = frameY - innerY;
        callback(Number.isFinite(offset) ? offset : null);
      }),
    );
  } catch {
    callback(null);
  }
}

/**
 * The top of the visible part of a scroll view, a window y: the scroll view's own top or the screen's top chrome
 * (status bar, header, search row; a window line), whichever is lower. A scroll view laid out below a drawn header
 * (Android) already starts under it; one that runs under the bars (iOS) starts at the window's top. Both scroll owners
 * (useRevealScroller, createChromeScroll) take it from here.
 */
export function revealVisibleTop(
  scrollViewTop: number,
  chromeTop: number,
): number {
  return Math.max(scrollViewTop, chromeTop);
}

/** How long after a scroll's planned end the check runs when no scroll-end report comes. */
const SETTLE_FALLBACK_MS = 150;
/** How close to its start a page counts as not having scrolled (a stopped scroll can leave it a few points in). */
const SETTLE_DROPPED_SLOP = 8;
/** The largest move iOS makes on its own around a large title (its collapse is 44 to 52 pt), with room to spare. */
const SETTLE_IOS_DRIFT_MAX = 64;
/** How many times a check that finds the page still moving looks again before it gives up. */
const SETTLE_MOVING_CHECKS = 3;
/** How long a check waits for the page's content to reach its target again (the bottom bar coming back) at most. */
const SETTLE_END_WAIT_MS = 1500;

/**
 * One opening of a surface that reveals a field (a bottom sheet): every scroll the opening starts checks `closed` right
 * before it scrolls, so nothing scrolls for an opening that has closed. Its close takes its one way back.
 */
export interface RevealToken {
  readonly id: number;
  closed: boolean;
}

/**
 * The key of a scroll view's pending check: its native scroll host (one per scroll view), else the view itself. A page
 * can have two owners for one scroll view (a ScreenScroll's RevealScroller and the route's chrome scroll source), and
 * either one's cancel must reach the check.
 */
export function revealViewKey(view: unknown): object | null {
  if (view === null || typeof view !== 'object') {
    return null;
  }
  return scrollHostOf(view) ?? view;
}

// The one pending check (settleOffset), its scroll view's key and the opening it serves: a person's scroll, another
// reveal, a newer check, the page's own scroll, the scroll view going away or the opening's close cancels it.
let pending: {
  key: object | null;
  token: RevealToken | undefined;
  cancel: () => void;
  ended: () => void;
} | null = null;

/**
 * Cancels the pending check: a finger on the page, a scroll it starts, or another reveal (keyboard, Popover, sheet).
 * With `scope`, only the check of that scroll view (its key: `revealViewKey`) or of that opening (its token).
 */
export function cancelRevealSettle(scope?: object | null): void {
  const current = pending;
  if (
    current === null ||
    scope === null ||
    (scope !== undefined && current.key !== scope && current.token !== scope)
  ) {
    return;
  }
  pending = null;
  current.cancel();
}

/** A scroll's end report (a programmatic scroll's animation ended): the pending check runs now. */
export function revealScrollEnded(): void {
  pending?.ended();
}

/**
 * What a reveal still has to scroll once its scroll is at rest, because the top chrome moved with it: a drawn header
 * that collapses as the page scrolls frees its room only after the scroll starts (at the start, the band between the
 * expanded header and the sheet can be too small for the field). `rect` is the field's window rect at the start, the page
 * has scrolled by `scrolled` since; `startTop` and `nowTop` are the chrome's bottom then and now (window y).
 */
export function revealStillMissing(
  rect: {y: number; height: number},
  scrolled: number,
  scrollView: {y: number; height: number},
  line: number,
  startTop: number,
  nowTop: number,
  margin: number,
): number {
  if (nowTop >= startTop - 0.5) {
    return 0;
  }
  const more = revealBoxShift(
    {y: rect.y - scrolled, height: rect.height},
    revealVisibleTop(scrollView.y, nowTop),
    Math.min(scrollView.y + scrollView.height, line),
    margin,
  );
  return more <= 0.5 ? 0 : more;
}

/**
 * How far a reveal scrolls the field's window `rect` up so it ends between `visibleTop` (the top chrome) and
 * `visibleBottom` (the sheet's top), `margin` from each. When the band holds the whole field but not both margins, the
 * field takes the band's middle (equal, smaller gaps), so the whole field still clears the sheet. When even the field
 * is taller than the band, its top sits `margin` under the top chrome.
 */
export function revealBoxShift(
  rect: {y: number; height: number},
  visibleTop: number,
  visibleBottom: number,
  margin: number,
): number {
  const need = rect.y + rect.height + margin - visibleBottom;
  if (need <= 0) {
    return 0;
  }
  const band = visibleBottom - visibleTop;
  if (rect.height + 2 * margin > band && rect.height <= band) {
    return Math.max(0, rect.y - (visibleTop + (band - rect.height) / 2));
  }
  return Math.max(0, Math.min(need, rect.y - (visibleTop + margin)));
}

/** What explains a page that is not where a reveal's scroll left it (`settleOffset`). */
export interface RevealDrift {
  /** The top chrome's line now (window y): a large title collapsing or expanding moves it and the offset. */
  topLine(): number;
  /** The page's longest offset now, when known (its content's end). */
  end?(): number | undefined;
}

/**
 * After a reveal's scroll ends, puts the page at offset `target` if the platform left it elsewhere: iOS moves the offset
 * on its own when a large title collapses or expands with the scroll (a close left the page one title height past its
 * top, and the next close twice that). The check runs two frames after the scroll's end report, or `delay` +
 * SETTLE_FALLBACK_MS after the scroll when none comes. It corrects only when the page is still where the scroll left it
 * (two readings a frame apart agree), with one jump and no animation. It never fights a person or another owner: a touch
 * or a scroll start on the page, or another reveal, cancels it (`cancelRevealSettle`); so does the page's own scroll,
 * the scroll view (`key`) going away, or the close of the opening it serves (`token`: a closed opening never scrolls). `onDone` runs once, after the check or a cancel (`cancelled`). With `waitEnd`, a page that stopped short waits for its
 * content to reach `target` (no timed retries) and corrects once; a fallback ends the wait if that never comes.
 */
export function settleOffset(
  key: object | null,
  read: (callback: (offset: number | null) => void) => void,
  target: number,
  delay: number,
  scrollTo: (y: number) => void,
  onDone?: (cancelled: boolean) => void,
  waitEnd?: (target: number, onReached: () => void) => () => void,
  token?: RevealToken,
  explain?: RevealDrift,
  origin?: number,
): void {
  cancelRevealSettle();
  // What the platform may change on its own after the scroll: the top chrome line (a large title collapsing or
  // expanding moves the offset by the same amount, the other way), and the content's end (Android: shorter for a
  // moment). Any other difference means someone else moved the page.
  const startLine = explain?.topLine();
  let cancelled = false;
  let started = false;
  let done = false;
  const frames = new Set<number>();
  const frame = (callback: () => void) => {
    const id = requestAnimationFrame(() => {
      frames.delete(id);
      callback();
    });
    frames.add(id);
  };
  const finish = () => {
    if (!done) {
      done = true;
      if (pending === entry) {
        pending = null;
      }
      onDone?.(cancelled);
    }
  };
  // The page can stop short of `target` because its content is shorter for a moment (Android: the bottom bar slid away
  // as the page scrolled down, and its room under the content with it; it comes back after the page scrolls up). Then
  // the check waits for the content to reach `target` again (`waitEnd`: its size report) and corrects once.
  let stopWait: (() => void) | null = null;
  const check = () => {
    read(first => {
      if (cancelled || first === null || Math.abs(first - target) <= 0.5) {
        finish();
        return;
      }
      frame(() =>
        read(second => {
          if (cancelled || second === null) {
            finish();
            return;
          }
          // Still moving: the check ran before the scroll ended (an earlier scroll's end report, or iOS moving the
          // offset as a large title expands). It checks again at the next end report, or a short while later; a touch
          // or another scroll owner's start still cancels it.
          const end = explain?.end?.();
          // Stopped at the content's end, short of the target (Android: the content is shorter for a moment).
          const clamped =
            end !== undefined && target > end && Math.abs(second - end) <= 1;
          if (Math.abs(second - first) > 0.5) {
            if (moving < SETTLE_MOVING_CHECKS) {
              moving += 1;
              started = false;
              timer = setTimeout(run, SETTLE_FALLBACK_MS);
              return;
            }
            finish();
            return;
          }
          if (token?.closed === true) {
            finish();
            return;
          }
          if (explain !== undefined && startLine !== undefined) {
            // Still where the scroll started: the platform dropped the scroll (Android: a newer animated scroll to
            // the same place while the first one is being stopped). The scroll is made again, as one jump.
            if (
              origin !== undefined &&
              Math.abs(origin - target) > SETTLE_DROPPED_SLOP &&
              Math.abs(second - origin) <= SETTLE_DROPPED_SLOP
            ) {
              scrollTo(target);
              finish();
              return;
            }
            const drift = startLine - explain.topLine();
            const off = second - target;
            // iOS also moves a short page by up to a large title's height without the bar reporting a new line (the
            // title area snapping as the page comes back to rest). That move only ever lands the page short of the
            // target (a smaller offset: the field lower on screen), so only that direction is corrected.
            const platformDrift =
              Math.abs(off - drift) <= 1 ||
              (isIOS() && off < 0 && -off <= SETTLE_IOS_DRIFT_MAX);
            if (platformDrift && !clamped) {
              scrollTo(target);
              finish();
              return;
            }
            if (!clamped) {
              // Not the platform's drift: the app (or another owner) moved the page. Stand down for good.
              finish();
              return;
            }
          }
          if (waitEnd === undefined) {
            scrollTo(target);
            finish();
            return;
          }
          const fallback = setTimeout(() => {
            stopWait?.();
            stopWait = null;
            finish();
          }, SETTLE_END_WAIT_MS);
          const stop = waitEnd(target, () => {
            clearTimeout(fallback);
            stopWait = null;
            if (!cancelled && token?.closed !== true) {
              scrollTo(target);
            }
            finish();
          });
          stopWait = () => {
            clearTimeout(fallback);
            stop();
          };
        }),
      );
    });
  };
  const run = () => {
    if (cancelled || started) {
      return;
    }
    started = true;
    clearTimeout(timer);
    frame(() => frame(check));
  };
  let moving = 0;
  let timer = setTimeout(run, delay + SETTLE_FALLBACK_MS);
  const entry = {
    key,
    token,
    cancel: () => {
      cancelled = true;
      clearTimeout(timer);
      stopWait?.();
      stopWait = null;
      frames.forEach(id => cancelAnimationFrame(id));
      frames.clear();
      finish();
    },
    ended: run,
  };
  pending = entry;
}

/**
 * Room under the page's content while a surface covers its bottom. `ensure(shift)` adds what a scroll by `shift` dp
 * needs past the content's end (none where the platform scrolls past it) and resolves once the content has grown, or
 * after a short wait. `clear()` removes it.
 */
export interface RevealRoom {
  /** `from`: the scroll offset the scroll starts at, when the caller measured it. */
  ensure(shift: number, from?: number): Promise<void>;
  clear(): void;
  /**
   * Removes the room once the page is back inside its own content (its offset, read with `read`, fits without the
   * room): at once when it fits, else when the page next comes to rest there. A newer `ensure` keeps it.
   */
  clearWhenBack(
    read?: (callback: (offset: number | null) => void) => void,
  ): void;
  /**
   * Calls `onReached` once the page's content reaches offset `target` (its size report: a bottom bar coming back, its
   * room with it), at once if it does now. Returns the stop.
   */
  whenEnd(target: number, onReached: () => void): () => void;
  /** The room now (dp), and its changes: for the content padding that draws it. */
  get(): number;
  subscribe(listener: () => void): () => void;
}

/**
 * Scrolls so `rect` (window coordinates) ends a margin above `line` (a window y), never moving the rect's top past the
 * visible top. With `room`, it first makes the content long enough for the scroll. Resolves the scroll back to where it
 * was (and the room removed once that scroll settles), or null when nothing scrolled (the rect already clears the line,
 * no room, or the target is outside the scroll view). `animated` false jumps (Reduce Motion).
 */
export type RevealAbove = (
  rect: Rect,
  line: number,
  animated: boolean,
  target?: RevealTarget,
  room?: RevealRoom | null,
  token?: RevealToken,
) => Promise<(() => void) | null>;

/**
 * What a scroll owner gives the shared reveal-above flow (`runRevealAbove`) for one reveal: its scroll view's host, how
 * it reads and scrolls its page, where its top chrome ends, and the key of its scroll view. A ScreenScroll's
 * RevealScroller and a screen's chrome scroll source differ only here.
 */
export interface RevealAboveAdapter {
  /** The scroll view's host, which measures in the window. */
  readonly host: RevealMeasurable;
  /** The node a field measures against (React Native's `measureLayout`). */
  readonly layoutHost: unknown;
  /** Reads the page's offset from its own content view (`readPageOffset`); `warn` at the reveal's start only. */
  read(callback: (offset: number | null) => void, warn?: boolean): void;
  /** The offset to start from when the content view gives none. */
  fallbackOffset(): number;
  /** The start offset the reveal scrolls from (`measured`: read from the content view). */
  started?(before: number, measured: boolean): void;
  /** Scrolls the page; false when nothing could scroll. */
  scrollTo(y: number, animated: boolean): boolean;
  /** Where the top chrome ends now, as a window y. */
  topLine(): number;
  /** The key of the scroll view's pending check (`revealViewKey`). */
  key(): object | null;
  /** The page's longest offset now, when the owner knows it (its content's end). */
  end?(): number | undefined;
}

/** The reveal's numbers, from platform/keyboardReveal (passed in: that module registers the owners). */
export interface RevealAboveMetrics {
  readonly margin: number;
  readonly settleMs: number;
}

/**
 * The one reveal-above flow for every scroll owner. It scrolls the field's window `rect` above window `line` (the
 * sheet's top) and below the top chrome; adds the room a field near the content's end needs first (Android); checks
 * the offset once the scroll is at rest (`settleOffset`); moves the field up by what is still missing when a header
 * collapsed with the scroll; and gives back the way back to the exact start offset. Every scroll it starts for an
 * opening checks `token` right before it scrolls, so nothing scrolls once the opening has closed. Only the way back
 * (and its own check) runs after the close.
 */
export function runRevealAbove(
  open: () => RevealAboveAdapter | null,
  metrics: RevealAboveMetrics,
  rect: Rect,
  line: number,
  animated: boolean,
  target?: RevealTarget,
  room?: RevealRoom | null,
  token?: RevealToken,
): Promise<(() => void) | null> {
  return new Promise<(() => void) | null>(resolve => {
    // The owner's scroll view at the reveal's start (none: nothing scrolls).
    const adapter = open();
    if (adapter === null) {
      resolve(null);
      return;
    }
    const host = adapter.host;
    const read = (callback: (at: number | null) => void) =>
      adapter.read(callback);
    // This reveal owns the page now: a pending check of an earlier one must not move it.
    cancelRevealSettle();
    const scroll = () =>
      host.measureInWindow((_x, y, _width, height) => {
        // The whole field stays below the screen's top chrome (a header taller at a large font size) and above the
        // sheet (revealBoxShift); only a field taller than the band between them has its top just under the chrome.
        const startTop = adapter.topLine();
        const shift = revealBoxShift(
          rect,
          revealVisibleTop(y, startTop),
          Math.min(y + height, line),
          metrics.margin,
        );
        if (shift <= 0) {
          resolve(null);
          return;
        }
        // The page's offset is read from its own content view when the reveal starts (an owner's own reading lags:
        // no scroll yet on a fresh screen, where iOS rests at its negative inset offset, or a scroll it did not see).
        // The page scrolls from it and comes back to exactly it. A missing content view warns once, here.
        adapter.read(measured => {
          const before = measured ?? adapter.fallbackOffset();
          adapter.started?.(before, measured !== null);
          const settle = animated ? metrics.settleMs : 0;
          const to = (at: number) => {
            adapter.scrollTo(at, false);
          };
          const key = adapter.key();
          const drift: RevealDrift = {
            topLine: () => adapter.topLine(),
            end: () => adapter.end?.(),
          };
          // Android stops at the content's end: the screen's room comes first.
          void (room?.ensure(shift, before) ?? Promise.resolve()).then(() => {
            if (token?.closed === true) {
              room?.clearWhenBack(read);
              resolve(null);
              return;
            }
            if (!adapter.scrollTo(before + shift, animated)) {
              room?.clear();
              resolve(null);
              return;
            }
            // Once the page is at rest, a header that collapsed with the scroll has freed room: the field moves up by
            // what is still missing.
            let stopTop: (() => void) | null = null;
            let following = false;
            const followUp = () => {
              if (token?.closed === true) {
                stopTop?.();
                stopTop = null;
                return;
              }
              if (following) {
                return;
              }
              following = true;
              read(at => {
                if (at === null || token?.closed === true) {
                  following = false;
                  return;
                }
                const more = revealStillMissing(
                  rect,
                  at - before,
                  {y, height},
                  line,
                  startTop,
                  adapter.topLine(),
                  metrics.margin,
                );
                if (more <= 0) {
                  following = false;
                  return;
                }
                void (room?.ensure(more, at) ?? Promise.resolve()).then(() => {
                  following = false;
                  if (token?.closed !== true) {
                    adapter.scrollTo(at + more, animated);
                  }
                });
              });
            };
            // iOS can move the offset on its own (a large title collapsing or expanding).
            settleOffset(
              key,
              read,
              before + shift,
              settle,
              to,
              cancelled => {
                if (cancelled || token?.closed === true) {
                  return;
                }
                followUp();
                // The header's collapse can be reported a few renders after the scroll ended: the field follows
                // the line when it moves, until the opening closes.
                stopTop = subscribeRevealTopMoved(followUp);
              },
              undefined,
              token,
              drift,
              before,
            );
            resolve(() => {
              stopTop?.();
              stopTop = null;
              adapter.scrollTo(before, animated);
              // The room goes only once the page is back inside its content (after the check, or later when a touch
              // or another reveal cancelled it): it cannot cut the scroll back short.
              settleOffset(
                key,
                read,
                before,
                settle,
                to,
                () => room?.clearWhenBack(read),
                room?.whenEnd,
                undefined,
                drift,
              );
            });
          });
        }, true);
      });
    if (target === undefined) {
      scroll();
      return;
    }
    // measureLayout fails for a target outside this scroll view's tree; then nothing scrolls.
    try {
      target.measureLayout(adapter.layoutHost, scroll, () => resolve(null));
    } catch {
      resolve(null);
    }
  });
}

const owners = new WeakMap<object, RevealAbove>();
const rooms = new WeakMap<object, RevealRoom>();

/** Registers `owner`'s reveal-above (useRevealScroller, createChromeScroll). */
export function setRevealAbove(owner: object, reveal: RevealAbove): void {
  owners.set(owner, reveal);
}

/** The reveal-above of `owner`, or null (no owner, or one the library did not make). */
export function revealAboveOf(owner: object | null): RevealAbove | null {
  return owner === null ? null : (owners.get(owner) ?? null);
}

/** Registers a chrome scroll source's room (createChromeScroll). */
export function setRevealRoom(owner: object, room: RevealRoom): void {
  rooms.set(owner, room);
}

/** The room of `owner`, or null. */
export function revealRoomOf(owner: object | null): RevealRoom | null {
  return owner === null ? null : (rooms.get(owner) ?? null);
}

const noRoom = () => () => undefined;
const zero = () => 0;

/** The room `owner` adds under its content now (dp), re-rendering when it changes; 0 without a room. */
export function useRevealRoom(owner: object | null): number {
  const room = revealRoomOf(owner);
  return React.useSyncExternalStore(
    room ? room.subscribe : noRoom,
    room ? room.get : zero,
    room ? room.get : zero,
  );
}
