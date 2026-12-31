// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Scroll-to-reveal above the software keyboard: how a field that opens a suggestions panel (Typeahead, Tokenizer,
 * PowerSearch's input, a searchable Selector — every anchored picker, Selector/internal/picker) gets itself and its
 * panel above the keyboard by scrolling the screen's scroll view first, before the panel is placed.
 *
 * - A scroll owner (the navigation tier's `ScreenScrollTarget` / `ScreenScroll`, or any app scroll view) installs a
 *   `RevealScroller` with `useRevealScroller()`: it spreads `scrollProps` (ref, onScroll) on its ScrollView, FlatList or
 *   SectionList (a list scrolls through the ScrollView under it, `getNativeScrollRef`) and provides
 *   `scroller` through `RevealScrollerProvider` around it. Without one nothing scrolls and the panel still fits above
 *   the keyboard (it flips or caps its height: Popover/internal/fit).
 * - `reveal(rect, below)` scrolls only when the field's window rect plus `below` (the panel's height and gap) reaches
 *   past the visible area's bottom — the keyboard's top or the scroll view's own bottom, whichever is higher — and never
 *   so far that the field's top passes the visible top (the scroll view's top plus `topInset`: the header under a
 *   transparent navigation bar). It resolves once the scroll has settled, so the caller can measure its field again.
 * - `reveal(rect, below, target)` with the field's view scrolls only when the field measures against this scroll view:
 *   a field outside its content leaves it alone. A modal surface clears the provider for its content
 *   (internal/pageScrollCleared), so a field there reaches no scroller of the page under it.
 * - Reduce Motion: the scroll jumps instead of animating.
 * Render-model facts; what UIKit and Android do with the offset is the platform's.
 */
import React from 'react';
import type {
  HostInstance,
  NativeScrollEvent,
  NativeSyntheticEvent,
} from 'react-native';
import {keyboardFrame} from './keyboard';
import {useMotion} from './useMotion';
import {scrollHostOf} from '../../platform/src/nativeEvent';
import {
  cancelRevealSettle,
  revealViewKey,
  readPageOffset,
  revealStillMissing,
  revealVisibleTop,
  setRevealAbove,
  settleOffset,
} from '../internal/revealAbove';

/** A rectangle in window coordinates: the platform's `Rect` (the safe-area module's, the same shape). */
import type {Rect} from '../../platform/src/safeArea/types';
export type {Rect};

export interface RevealScroller {
  /**
   * Scrolls so `rect` (window coordinates) and `below` dp under it sit above the keyboard; resolves true once a scroll
   * settled, false when none was needed or possible. With `target`, it scrolls only when the target measures against
   * this scroll view.
   */
  reveal(
    rect: Rect,
    below: number,
    target?: {
      /** The field's host view (a View's ref): React Native's `measureLayout`. */
      measureLayout(
        relativeToNativeNode: unknown,
        onSuccess: (
          x: number,
          y: number,
          width: number,
          height: number,
        ) => void,
        onFail?: () => void,
      ): void;
    },
  ): Promise<boolean>;
}

const RevealScrollerContext = React.createContext<RevealScroller | null>(null);
RevealScrollerContext.displayName = 'AstryxRevealScrollerContext';

export const RevealScrollerProvider = RevealScrollerContext.Provider;

/** The nearest scroll owner's scroller, or null. */
export function useRevealScrollerContext(): RevealScroller | null {
  return React.useContext(RevealScrollerContext);
}

/** Distance kept between the revealed content and the keyboard (and the visible top). */
export const REVEAL_MARGIN = 8;
/** How long a programmatic animated scroll is given to settle before the caller measures again. */
export const REVEAL_SETTLE_MS = 320;

/**
 * How far to scroll (dp, positive = content moves up) so `rect` plus `below` clears `visibleBottom`, without moving the
 * rect's top above `visibleTop`. Zero when it already clears.
 */
export function revealShift(
  rect: Rect,
  below: number,
  visibleTop: number,
  visibleBottom: number,
  margin: number = REVEAL_MARGIN,
): number {
  const need = rect.y + rect.height + below + margin - visibleBottom;
  if (need <= 0) {
    return 0;
  }
  const room = rect.y - (visibleTop + margin);
  return Math.max(0, Math.min(need, room));
}

type ScrollViewLike = HostInstance & {
  scrollTo?: (options: {y: number; animated?: boolean}) => void;
  /** FlatList / SectionList / VirtualizedList: the ScrollView underneath. */
  getNativeScrollRef?: () => ScrollViewLike | null;
};

/** The view that measures and scrolls: the scroll view itself, or the one under a list (FlatList, SectionList). */
function scrollTarget(view: ScrollViewLike | null): ScrollViewLike | null {
  if (view == null) {
    return null;
  }
  if (
    typeof view.measureInWindow === 'function' &&
    typeof view.scrollTo === 'function'
  ) {
    return view;
  }
  const inner =
    typeof view.getNativeScrollRef === 'function'
      ? view.getNativeScrollRef()
      : null;
  return inner != null &&
    typeof inner.measureInWindow === 'function' &&
    typeof inner.scrollTo === 'function'
    ? inner
    : null;
}

export interface RevealScrollerOwner {
  readonly scroller: RevealScroller;
  readonly scrollProps: {
    ref: React.RefCallback<ScrollViewLike | null>;
    onScroll: (event: NativeSyntheticEvent<NativeScrollEvent>) => void;
    scrollEventThrottle: number;
  };
}

/**
 * For a scroll owner: the scroller to provide and the props for its ScrollView. `topInset` is the part of the scroll
 * view's top the page's chrome covers (a transparent header); `ownRef` and `onScroll` are the owner's own, composed.
 */
export function useRevealScroller({
  topInset = 0,
  ownRef,
  onScroll,
}: {
  topInset?: number;
  ownRef?: React.Ref<ScrollViewLike | null> | undefined;
  onScroll?:
    ((event: NativeSyntheticEvent<NativeScrollEvent>) => void) | undefined;
} = {}): RevealScrollerOwner {
  const node = React.useRef<ScrollViewLike | null>(null);
  const offset = React.useRef(0);
  const motion = useMotion();
  const settings = React.useRef({topInset, reduced: motion.reduced});
  settings.current = {topInset, reduced: motion.reduced};
  const own = React.useRef(ownRef);
  own.current = ownRef;
  const ownScroll = React.useRef(onScroll);
  ownScroll.current = onScroll;

  const scroller = React.useMemo<RevealScroller>(() => {
    const made: RevealScroller = {
      reveal: (rect, below, target) =>
        new Promise<boolean>(resolve => {
          // A pending check of a sheet's reveal must not undo this one (internal/revealAbove).
          cancelRevealSettle();
          const view = scrollTarget(node.current);
          const keyboardTop = keyboardFrame().top;
          if (view == null) {
            resolve(false);
            return;
          }
          const scroll = () =>
            view.measureInWindow((_x, y, _width, height) => {
              const visibleBottom =
                keyboardTop === null
                  ? y + height
                  : Math.min(y + height, keyboardTop);
              const shift = revealShift(
                rect,
                below,
                y + settings.current.topInset,
                visibleBottom,
              );
              if (shift <= 0) {
                resolve(false);
                return;
              }
              const animated = !settings.current.reduced;
              // From the page's own content view, as the reveal above a sheet reads it (scroll events can lag).
              readPageOffset(view, view, measured => {
                const from = measured ?? offset.current;
                offset.current = from;
                view.scrollTo?.({y: from + shift, animated});
                setTimeout(
                  () => resolve(true),
                  animated ? REVEAL_SETTLE_MS : 0,
                );
              });
            });
          if (target === undefined) {
            scroll();
            return;
          }
          // measureLayout fails for a target outside this scroll view's tree; then nothing scrolls.
          try {
            target.measureLayout(scrollHostOf(view) ?? view, scroll, () =>
              resolve(false),
            );
          } catch {
            resolve(false);
          }
        }),
    };
    // Library surfaces that cover the page's bottom (internal/sheetReveal) reveal above their own top and scroll back.
    setRevealAbove(
      made,
      (rect, line, animated, target, room, token) =>
        new Promise<(() => void) | null>(resolve => {
          const view = scrollTarget(node.current);
          if (view == null) {
            resolve(null);
            return;
          }
          // The page's offset is read from its own content view when the reveal starts (`offset` follows scroll events
          // only: none yet on a fresh screen, where iOS rests at its negative inset offset, or stale after a scroll it
          // did not see). The page scrolls from it and comes back to exactly it.
          // A missing content view warns once, at the reveal's start; the checks after it read quietly.
          const read = (callback: (at: number | null) => void, warn = false) =>
            readPageOffset(view, view, callback, warn);
          const readStart = (callback: (at: number | null) => void) =>
            read(callback, true);
          // This reveal owns the page now: a pending check of an earlier one must not move it.
          cancelRevealSettle();
          const scroll = () =>
            view.measureInWindow((_x, y, _width, height) => {
              // `topInset` is the chrome's bottom as a window line (the screen's top inset).
              const startTop = settings.current.topInset;
              const shift = revealShift(
                rect,
                0,
                revealVisibleTop(y, startTop),
                Math.min(y + height, line),
              );
              if (shift <= 0) {
                resolve(null);
                return;
              }
              readStart(measured => {
                const before = measured ?? offset.current;
                offset.current = before;
                const settle = animated ? REVEAL_SETTLE_MS : 0;
                const to = (at: number) =>
                  view.scrollTo?.({y: at, animated: false});
                const key = revealViewKey(view);
                // Android stops at the content's end: the screen's room comes first (internal/revealAbove).
                void (room?.ensure(shift, before) ?? Promise.resolve()).then(
                  () => {
                    // Nothing scrolls for an opening that has closed.
                    if (token?.closed === true) {
                      room?.clearWhenBack(read);
                      resolve(null);
                      return;
                    }
                    view.scrollTo?.({y: before + shift, animated});
                    // iOS can move the offset on its own (a large title collapsing or expanding). Once the page is
                    // at rest, a header that collapsed with the scroll has freed room: the field moves up by what is
                    // still missing (the way back stays `before`).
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
                        read(at => {
                          if (at === null) {
                            return;
                          }
                          const more = revealStillMissing(
                            rect,
                            at - before,
                            {y, height},
                            line,
                            startTop,
                            settings.current.topInset,
                            REVEAL_MARGIN,
                          );
                          if (more > 0) {
                            void (
                              room?.ensure(more, at) ?? Promise.resolve()
                            ).then(() => {
                              if (token?.closed !== true) {
                                view.scrollTo?.({y: at + more, animated});
                              }
                            });
                          }
                        });
                      },
                      undefined,
                      token,
                    );
                    resolve(() => {
                      view.scrollTo?.({y: before, animated});
                      // The room goes only once the page is back inside its content (after the check, or later when a
                      // touch or another reveal cancelled it): it cannot cut the scroll back short.
                      settleOffset(
                        key,
                        read,
                        before,
                        settle,
                        to,
                        () => room?.clearWhenBack(read),
                        room?.whenEnd,
                      );
                    });
                  },
                );
              });
            });
          if (target === undefined) {
            scroll();
            return;
          }
          try {
            target.measureLayout(scrollHostOf(view) ?? view, scroll, () =>
              resolve(null),
            );
          } catch {
            resolve(null);
          }
        }),
    );
    return made;
  }, []);

  const ref = React.useCallback<React.RefCallback<ScrollViewLike | null>>(
    instance => {
      // A sheet reveal's pending check belongs to the scroll view it scrolled: it must not touch a view that went away.
      if (instance !== node.current) {
        cancelRevealSettle(revealViewKey(scrollTarget(node.current)));
      }
      node.current = instance;
      const outer = own.current;
      if (typeof outer === 'function') {
        outer(instance);
      } else if (outer != null) {
        (outer as React.MutableRefObject<ScrollViewLike | null>).current =
          instance;
      }
    },
    [],
  );
  const handleScroll = React.useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      offset.current = event.nativeEvent.contentOffset.y;
      ownScroll.current?.(event);
    },
    [],
  );
  return React.useMemo(
    () => ({
      scroller,
      scrollProps: {ref, onScroll: handleScroll, scrollEventThrottle: 16},
    }),
    [scroller, ref, handleScroll],
  );
}
