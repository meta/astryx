// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Hit-target padding (rn-library.md section 3.4; proposal B §5.3). `hitSlopFor` pads a frame to
 * MIN_TOUCH_TARGET on each axis, split evenly (the `(44 - side) / 2` arithmetic of the Swift HitArea).
 * `useHitSlop(ref)` measures the pressable after layout; `useHitSlopLayout()` does the same from `onLayout`
 * and also follows later size changes. Given the gap to adjacent tap targets (internal/neighbourGap.tsx), the padding
 * on each side stays within half that gap, so two padded controls never share touch area.
 */
import {useCallback, useLayoutEffect, useState} from 'react';
import type React from 'react';
import type {HostInstance, Insets, LayoutChangeEvent} from 'react-native';
import type {NeighbourGap} from '../internal/neighbourGap';
import {MIN_TOUCH_TARGET} from './constants';

const half = (deficit: number) => Math.ceil(Math.max(0, deficit) / 2);

// A control that pads at most half the gap on a side meets its neighbour's padding at the gap's middle, at worst.
const withinGap = (pad: number, gap: number | undefined) =>
  gap === undefined ? pad : Math.min(pad, Math.floor(Math.max(0, gap) / 2));

/**
 * Padding that brings a `width × height` frame up to the floor, each side at most half its `gap`; undefined when none is
 * needed.
 */
export function hitSlopFor(
  width: number,
  height: number,
  floor: number = MIN_TOUCH_TARGET,
  gap?: NeighbourGap,
): Insets | undefined {
  const horizontal = half(floor - width);
  const vertical = half(floor - height);
  const insets = {
    top: withinGap(vertical, gap?.top),
    bottom: withinGap(vertical, gap?.bottom),
    left: withinGap(horizontal, gap?.left),
    right: withinGap(horizontal, gap?.right),
  };
  if (Object.values(insets).every(side => side === 0)) {
    return undefined;
  }
  return insets;
}

const sameInsets = (a: Insets | undefined, b: Insets | undefined) =>
  a === b ||
  (a !== undefined &&
    b !== undefined &&
    a.top === b.top &&
    a.bottom === b.bottom &&
    a.left === b.left &&
    a.right === b.right);

/**
 * Measures `ref` once it is laid out and returns the padding it needs (undefined until measured or when none), within
 * half of `gap` per axis when given. The ref type is the one `useTargetAudit` and `useTooltipTrigger` take
 * (`React.RefObject<HostInstance | null>`, what `useRef<HostInstance>(null)` gives), so one ref on a Pressable serves
 * all three.
 */
export function useHitSlop(
  ref: React.RefObject<HostInstance | null>,
  gap?: NeighbourGap,
): Insets | undefined {
  const [slop, setSlop] = useState<Insets | undefined>(undefined);
  useLayoutEffect(() => {
    const node = ref.current;
    // The test renderer's host mocks may not implement measure.
    if (node === null || typeof node.measure !== 'function') {
      return;
    }
    node.measure((_x, _y, width, height) => {
      if (width > 0 || height > 0) {
        const next = hitSlopFor(width, height, MIN_TOUCH_TARGET, gap);
        setSlop(current => (sameInsets(current, next) ? current : next));
      }
    });
  });
  return slop;
}

/** `{hitSlop, onLayout}` for a pressable: pass both; the padding follows every layout. */
export function useHitSlopLayout(): {
  hitSlop: Insets | undefined;
  onLayout: (event: LayoutChangeEvent) => void;
} {
  const [slop, setSlop] = useState<Insets | undefined>(undefined);
  const onLayout = useCallback((event: LayoutChangeEvent) => {
    const {width, height} = event.nativeEvent.layout;
    const next = hitSlopFor(width, height);
    setSlop(current => (sameInsets(current, next) ? current : next));
  }, []);
  return {hitSlop: slop, onLayout};
}
