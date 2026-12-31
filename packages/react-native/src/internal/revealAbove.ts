// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/internal/revealAbove.ts
 * @input a scroll owner (the RevealScroller of platform/keyboardReveal, or a chrome scroll source of
 *   platform/chromeScroll), the reveal-above it registers, and the room a chrome scroll source can add under its content
 * @output `RevealAbove`, `setRevealAbove`, `revealAboveOf`: scroll a window rect above a window line and give back the
 *   scroll it made; `RevealRoom`, `setRevealRoom`, `revealRoomOf`, `useRevealRoom`: temporary room under the content
 * @position A surface that covers the bottom of the page (the date fields' bottom sheet, internal/sheetReveal) knows
 *   its own top. It asks the page's scroll owner to move the field above that line, and to scroll back on close. Android's
 *   scroll view stops at the content's end, so a field near the end needs room under the content first: the screen's
 *   chrome scroll source holds that room, and the screen's content padding adds it (navigation/chrome/screen). The
 *   registrations stay internal: the public RevealScroller is unchanged.
 */
import React from 'react';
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
  const y = rect.y - scrolled;
  const top = revealVisibleTop(scrollView.y, nowTop);
  const bottom = Math.min(scrollView.y + scrollView.height, line);
  const need = y + rect.height + margin - bottom;
  if (need <= 0.5) {
    return 0;
  }
  return Math.max(0, Math.min(need, y - (top + margin)));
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
): void {
  cancelRevealSettle();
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
          // Still where the scroll left it: nobody else moved the page since.
          if (cancelled || second === null || Math.abs(second - first) > 0.5) {
            finish();
            return;
          }
          if (token?.closed === true) {
            finish();
            return;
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
  const timer = setTimeout(run, delay + SETTLE_FALLBACK_MS);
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
