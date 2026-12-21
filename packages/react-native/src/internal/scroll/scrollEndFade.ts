// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/internal/scroll/scrollEndFade.ts
 * @input The scroll view's end offset (how far it can scroll, from layout: content height minus its own height), the
 *   fade's own height, and the ref the caller keeps for the scroll view
 * @output The scroll view's `ref` and `scrollEventThrottle`, and the fade's opacity style: full while rows remain below,
 *   thinning to clear over the fade's own height as the content reaches its end
 * @position Library-internal. The bottom-edge fade of the drawn menus' rows (DropdownMenu internal/MenuViews) and the
 *   capped Popover body (Popover internal/cappedBody). The offset is mapped natively onto a motion value
 *   (src/internal/motion) and the opacity is derived from it natively, so scrolling runs no JavaScript and renders
 *   nothing; only a layout change (content or viewport height) re-derives the opacity.
 */
import React from 'react';
import {
  interpolate,
  useDerivedMotion,
  useMotionScroll,
  useMotionStyle,
  useMotionValue,
} from '../motion/motion';
import type {MotionBoundStyle} from '../motion/motion';
import {isAndroid} from '../../platform/constants';
import {flushNativeAnimatedOps} from '../../platform/internal/nativeAnimatedFlush';

/**
 * The offsets the fade thins over: from `distance` before the end to the end (clamped at both, so it is full above and
 * clear at the end). Never shorter than 1 dp, so the range always increases.
 */
export function scrollEndFadeRange(
  end: number,
  distance: number,
): readonly [number, number] {
  const from = Math.max(0, end - distance);
  return [from, Math.max(end, from + 1)];
}

export interface ScrollEndFade<T> {
  /** The scroll view's ref: sets the caller's ref and maps the view's offset natively (detached on change and unmount). */
  readonly ref: (node: T | null) => () => void;
  /** Every frame's offset reaches the native mapping (no JavaScript runs for it). */
  readonly scrollEventThrottle: 16;
  /** The fade's opacity, bound natively; the same object while [end] and [distance] stay the same. */
  readonly style: MotionBoundStyle;
}

/**
 * A bottom-edge fade over a vertical scroll view that thins natively as the content reaches its end. [end] is the
 * scroll view's end offset (0 or less when the content fits: the caller draws no fade then). [scrollRef] keeps the
 * scroll view for the caller's own use (flashScrollIndicators).
 */
export function useScrollEndFade<T>(
  end: number,
  distance: number,
  scrollRef: React.RefObject<T | null>,
): ScrollEndFade<T> {
  const offset = useMotionValue(0);
  const source = useMotionScroll({y: offset});
  const [from, to] = scrollEndFadeRange(end, distance);
  const opacity = useDerivedMotion(
    () => interpolate(offset, {inputRange: [from, to], outputRange: [1, 0]}),
    [offset, from, to],
  );
  const style = useMotionStyle(() => ({opacity}), [opacity]);
  const sourceRef = source.ref;
  const ref = React.useCallback(
    (node: T | null) => {
      scrollRef.current = node;
      const detach = sourceRef(node);
      // On Android without the C++ animated backend the mapping is a queued native operation, sent only at the next
      // animation boundary (elsewhere it is sent at once); send it now so the first scroll already moves the fade.
      if (node !== null && isAndroid()) {
        flushNativeAnimatedOps();
      }
      return () => {
        detach();
        if (scrollRef.current === node) {
          scrollRef.current = null;
        }
      };
    },
    [scrollRef, sourceRef],
  );
  return React.useMemo(
    () => ({ref, scrollEventThrottle: source.scrollEventThrottle, style}),
    [ref, source.scrollEventThrottle, style],
  );
}
