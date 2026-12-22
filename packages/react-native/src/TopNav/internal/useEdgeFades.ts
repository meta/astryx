// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/TopNav/internal/useEdgeFades.ts
 * @input The start strip's overflow (how far it scrolls, from layout), the fade's width and the layout direction
 * @output The strip's `ref` and `scrollEventThrottle`, and each edge fade's opacity style
 * @position Private to TopNav. The strip's offset is mapped natively onto a motion value (src/internal/motion) and each
 *   fade's opacity is derived from it natively (internal/edgeFade `edgeFadeRanges`), so scrolling the strip runs no
 *   JavaScript and renders nothing; only a layout change (the strip's or its content's width) re-derives the opacities.
 */
import React from 'react';
import {
  animate,
  interpolate,
  nativeAnimationsReadFabricEvents,
  stopMotion,
  useDerivedMotion,
  useMotionScroll,
  useMotionStyle,
  useMotionValue,
} from '../../internal/motion/motion';
import type {
  MotionBoundStyle,
  MotionScrollSource,
  MotionTransition,
} from '../../internal/motion/motion';
import {isIOS} from '../../platform/constants';
import {edgeFadeRanges, mapsLeftEdgeOffset} from './edgeFade';

/** One native step (never a JavaScript write). */
const JUMP: MotionTransition = {type: 'jump'};

export interface EdgeFades {
  readonly ref: MotionScrollSource['ref'];
  readonly scrollEventThrottle: MotionScrollSource['scrollEventThrottle'];
  readonly start: MotionBoundStyle;
  readonly end: MotionBoundStyle;
}

/**
 * The edge fades of a horizontal strip that scrolls [overflow] dp (0 when it fits: TopNav then draws no fade). Each fade
 * is clear while no item sits out of view at its edge and full once [distance] dp do.
 */
export function useEdgeFades(
  overflow: number,
  distance: number,
  isRTL: boolean,
): EdgeFades {
  // The offset the native mapping sees (internal/edgeFade): right to left, from the content's left edge on Android and
  // with React Native's C++ Animated backend, else logical.
  const platform = isIOS() ? 'ios' : 'android';
  const fromLeftEdge = mapsLeftEdgeOffset(
    isRTL,
    platform,
    nativeAnimationsReadFabricEvents(),
  );
  const offset = useMotionValue(0);
  const source = useMotionScroll({x: offset});
  const ranges = edgeFadeRanges(overflow, distance, fromLeftEdge);
  const [startFrom, startTo] = ranges.start.inputRange;
  const [startA, startB] = ranges.start.outputRange;
  const [endFrom, endTo] = ranges.end.inputRange;
  const [endA, endB] = ranges.end.outputRange;
  const startOpacity = useDerivedMotion(
    () =>
      interpolate(offset, {
        inputRange: [startFrom, startTo],
        outputRange: [startA, startB],
      }),
    [offset, startFrom, startTo, startA, startB],
  );
  const endOpacity = useDerivedMotion(
    () =>
      interpolate(offset, {
        inputRange: [endFrom, endTo],
        outputRange: [endA, endB],
      }),
    [offset, endFrom, endTo, endA, endB],
  );
  const start = useMotionStyle(() => ({opacity: startOpacity}), [startOpacity]);
  const end = useMotionStyle(() => ({opacity: endOpacity}), [endOpacity]);
  // Right to left, a strip at rest sits at the overflow from the left edge. Its scroll event can come before the
  // mapping is live, so the value takes the overflow once. When the overflow changes, Android scrolls and the mapping
  // sees it. iOS sends no event, so the value reads its offset and moves by the change. A read can answer after the
  // strip unmounts; the answer is then ignored, because the value is released.
  const placedFor = React.useRef<number | null>(null);
  const isMounted = React.useRef(false);
  React.useLayoutEffect(() => {
    isMounted.current = true;
    return () => {
      isMounted.current = false;
    };
  }, []);
  const restsAtOverflow = fromLeftEdge && overflow > 0;
  const followsOverflowChange = fromLeftEdge && platform === 'ios';
  React.useLayoutEffect(() => {
    if (!restsAtOverflow) {
      return;
    }
    const previous = placedFor.current;
    placedFor.current = overflow;
    if (previous === null) {
      animate(offset, overflow, JUMP);
      return;
    }
    if (!followsOverflowChange || previous === overflow) {
      return;
    }
    stopMotion(offset, current => {
      if (!isMounted.current) {
        return;
      }
      const moved = Math.min(
        overflow,
        Math.max(0, current + overflow - previous),
      );
      animate(offset, moved, JUMP);
    });
  }, [restsAtOverflow, followsOverflowChange, overflow, offset]);
  return React.useMemo(
    () => ({
      ref: source.ref,
      scrollEventThrottle: source.scrollEventThrottle,
      start,
      end,
    }),
    [source, start, end],
  );
}
