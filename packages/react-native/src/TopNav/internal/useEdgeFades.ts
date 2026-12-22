// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/TopNav/internal/useEdgeFades.ts
 * @input The fade's width and the layout direction
 * @output The strip's `ref`, `scrollEventThrottle` and layout handlers, its overflow (how far it scrolls), and each edge
 *   fade's opacity style
 * @position Private to TopNav. The strip's offset is mapped natively onto a motion value (src/internal/motion) and each
 *   fade's opacity is derived from it natively (internal/edgeFade `edgeFadeRanges`), so scrolling the strip runs no
 *   JavaScript and renders nothing; only a layout change (the strip's or its content's width) re-derives the opacities.
 */
import React from 'react';
import type {LayoutChangeEvent} from 'react-native';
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
import {
  edgeFadeRanges,
  mapsLeftEdgeOffset,
  stripOverflow,
  type StripExtent,
} from './edgeFade';

/**
 * The engine's microtask queue: every JavaScript engine React Native runs on has it, but React Native's own types do not
 * declare it.
 */
declare function queueMicrotask(callback: () => void): void;

/** One native step (never a JavaScript write). */
const JUMP: MotionTransition = {type: 'jump'};

export interface EdgeFades {
  readonly ref: MotionScrollSource['ref'];
  readonly scrollEventThrottle: MotionScrollSource['scrollEventThrottle'];
  readonly onLayout: (event: LayoutChangeEvent) => void;
  readonly onContentSizeChange: (width: number) => void;
  /** How far the strip scrolls, from its widths; 0 when it fits (TopNav then draws no fade). */
  readonly overflow: number;
  readonly start: MotionBoundStyle;
  readonly end: MotionBoundStyle;
}

/**
 * The edge fades of a horizontal strip: spread `onLayout` and `onContentSizeChange` onto its scroll view with `ref`.
 * Each fade is clear while no item sits out of view at its edge and full once [distance] dp do. The widths are layout
 * (state); the offset is not.
 */
export function useEdgeFades(distance: number, isRTL: boolean): EdgeFades {
  const [extent, setExtent] = React.useState<StripExtent>({
    viewport: 0,
    content: 0,
  });
  const overflow = stripOverflow(extent);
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
  // mapping is live. So the value takes the overflow once, at the end of a layout pass. A strip that attaches after
  // layout gives it when the direction turns right to left. When the overflow changes, Android scrolls and the mapping
  // sees it. iOS sends no event. So the value reads its offset once and moves by the whole change since the read
  // started. Width changes during the read only move its target. An answer after the strip detaches is ignored, and
  // the next strip takes the resting step.
  const followsOverflowChange = fromLeftEdge && platform === 'ios';
  const extentNow = React.useRef(extent);
  const placedFor = React.useRef<number | null>(null);
  const firstPending = React.useRef(false);
  const readFrom = React.useRef<number | null>(null);
  const isAttached = React.useRef(false);
  const place = React.useCallback(
    (next: number) => {
      if (!fromLeftEdge || next <= 0) {
        return;
      }
      const previous = placedFor.current;
      if (previous === null) {
        // One layout pass gives the strip's width and its content's width as two events: the resting step waits for
        // the end of the pass and takes its final overflow.
        if (!firstPending.current) {
          firstPending.current = true;
          queueMicrotask(() => {
            firstPending.current = false;
            const overflow = stripOverflow(extentNow.current);
            if (
              !isAttached.current ||
              placedFor.current !== null ||
              overflow <= 0
            ) {
              return;
            }
            placedFor.current = overflow;
            animate(offset, overflow, JUMP);
          });
        }
        return;
      }
      placedFor.current = next;
      if (
        !followsOverflowChange ||
        previous === next ||
        readFrom.current !== null
      ) {
        return;
      }
      readFrom.current = previous;
      stopMotion(offset, current => {
        const from = readFrom.current;
        readFrom.current = null;
        if (!isAttached.current) {
          placedFor.current = null;
          return;
        }
        const target = placedFor.current;
        if (from === null || target === null) {
          return;
        }
        animate(
          offset,
          Math.min(target, Math.max(0, current + target - from)),
          JUMP,
        );
      });
    },
    [fromLeftEdge, followsOverflowChange, offset],
  );
  const setWidth = React.useCallback(
    (key: keyof StripExtent, value: number) => {
      const current = extentNow.current;
      if (current[key] === value) {
        return;
      }
      const next = {...current, [key]: value};
      extentNow.current = next;
      setExtent(next);
      place(stripOverflow(next));
    },
    [place],
  );
  const onLayout = React.useCallback(
    (event: LayoutChangeEvent) =>
      setWidth('viewport', event.nativeEvent.layout.width),
    [setWidth],
  );
  const onContentSizeChange = React.useCallback(
    (width: number) => setWidth('content', width),
    [setWidth],
  );
  const sourceRef = source.ref;
  const ref = React.useCallback(
    (node: unknown) => {
      const detach = sourceRef(node);
      isAttached.current = node !== null;
      if (node !== null) {
        place(stripOverflow(extentNow.current));
      }
      return () => {
        isAttached.current = false;
        detach();
      };
    },
    [sourceRef, place],
  );
  return React.useMemo(
    () => ({
      ref,
      scrollEventThrottle: source.scrollEventThrottle,
      onLayout,
      onContentSizeChange,
      overflow,
      start,
      end,
    }),
    [
      ref,
      source.scrollEventThrottle,
      onLayout,
      onContentSizeChange,
      overflow,
      start,
      end,
    ],
  );
}
