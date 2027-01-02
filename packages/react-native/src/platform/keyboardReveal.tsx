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
  runRevealAbove,
  setRevealAbove,
} from '../internal/revealAbove';
import type {
  RevealAboveAdapter,
  RevealAboveMetrics,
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

/** The reveal-above flow's numbers (internal/revealAbove `runRevealAbove`). */
const REVEAL_METRICS: RevealAboveMetrics = {
  margin: REVEAL_MARGIN,
  settleMs: REVEAL_SETTLE_MS,
};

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
  const maxOffset = React.useRef<number | undefined>(undefined);
  const motion = useMotion();
  const settings = React.useRef({topInset, reduced: motion.reduced});
  settings.current = {topInset, reduced: motion.reduced};
  const own = React.useRef(ownRef);
  own.current = ownRef;
  const ownScroll = React.useRef(onScroll);
  ownScroll.current = onScroll;

  const scroller = React.useMemo<RevealScroller>(() => {
    // The page's offset, read from its own content view: the keyboard reveal and the reveal above a sheet share it
    // (scroll events lag: none yet on a fresh screen, or a scroll the page did not report).
    const readOffsetOf = (
      view: ScrollViewLike,
      callback: (offset: number | null) => void,
      warn = false,
    ) => readPageOffset(view, view, callback, warn);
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
              // From the page's own content view: the same read as the reveal above a sheet (the adapter below).
              readOffsetOf(view, measured => {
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
    // Library surfaces that cover the page's bottom (internal/sheetReveal) reveal above their own top and scroll back,
    // through the one shared flow (internal/revealAbove `runRevealAbove`).
    const openReveal = (): RevealAboveAdapter | null => {
      const view = scrollTarget(node.current);
      if (view == null) {
        return null;
      }
      return {
        host: view,
        layoutHost: scrollHostOf(view) ?? view,
        read: (callback, warn = false) => readOffsetOf(view, callback, warn),
        fallbackOffset: () => offset.current,
        started: before => {
          offset.current = before;
        },
        scrollTo: (y, animated) => {
          view.scrollTo?.({y, animated});
          return true;
        },
        // `topInset` is the chrome's bottom as a window line (the screen's top inset).
        topLine: () => settings.current.topInset,
        key: () => revealViewKey(view),
        end: () => maxOffset.current,
      };
    };
    setRevealAbove(made, (rect, line, animated, target, room, token) =>
      runRevealAbove(
        openReveal,
        REVEAL_METRICS,
        rect,
        line,
        animated,
        target,
        room,
        token,
      ),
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
      const {contentOffset, contentSize, layoutMeasurement} = event.nativeEvent;
      offset.current = contentOffset.y;
      // The page's longest offset as of this scroll (a sheet reveal's check tells a short content end from a move).
      if (
        contentSize !== undefined &&
        layoutMeasurement !== undefined &&
        contentSize.height > 0 &&
        layoutMeasurement.height > 0
      ) {
        maxOffset.current = Math.max(
          0,
          contentSize.height - layoutMeasurement.height,
        );
      }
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
