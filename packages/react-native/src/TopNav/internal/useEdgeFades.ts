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
  // mapping is live, so the value takes the overflow once: from the layout handler that first gives it, or when a
  // strip attaches (a new strip, or the direction turning right to left) with the overflow known. When the overflow
  // changes, Android scrolls and the mapping sees it. iOS sends no event, so the value reads its offset and moves by
  // the change. A read can answer after the strip detaches; the answer is then ignored.
  const followsOverflowChange = fromLeftEdge && platform === 'ios';
  const placedFor = React.useRef<number | null>(null);
  const isAttached = React.useRef(false);
  const place = React.useCallback(
    (next: number) => {
      if (!fromLeftEdge) {
        placedFor.current = null;
        return;
      }
      if (next <= 0) {
        return;
      }
      const previous = placedFor.current;
      placedFor.current = next;
      if (previous === null) {
        animate(offset, next, JUMP);
        return;
      }
      if (!followsOverflowChange || previous === next) {
        return;
      }
      stopMotion(offset, current => {
        if (!isAttached.current) {
          return;
        }
        animate(
          offset,
          Math.min(next, Math.max(0, current + next - previous)),
          JUMP,
        );
      });
    },
    [fromLeftEdge, followsOverflowChange, offset],
  );
  const extentNow = React.useRef(extent);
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
  // The strip and direction the value was last placed for: the same strip attached again in the same direction (a
  // re-render that hands React a new callback, a StrictMode replay) keeps its place.
  const placedAs = React.useRef<{
    readonly node: unknown;
    readonly fromLeftEdge: boolean;
  } | null>(null);
  const sourceRef = source.ref;
  const ref = React.useCallback(
    (node: unknown) => {
      const detach = sourceRef(node);
      isAttached.current = node !== null;
      const last = placedAs.current;
      if (
        node !== null &&
        (last === null ||
          last.node !== node ||
          last.fromLeftEdge !== fromLeftEdge)
      ) {
        placedAs.current = {node, fromLeftEdge};
        placedFor.current = null;
        place(stripOverflow(extentNow.current));
      }
      return () => {
        isAttached.current = false;
        detach();
      };
    },
    [sourceRef, place, fromLeftEdge],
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
